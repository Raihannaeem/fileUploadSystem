const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '.env') })
const express = require('express')
const multer = require('multer')
const fs = require('fs')
const cors = require('cors')
const session = require('express-session')
const { connectDB } = require('./db')
const { 
    Authentication, 
    addUser, 
    getUser, 
    generateApiKey, 
    revokeApiKey, 
    getApiKeys, 
    getUserByApiKey, 
    saveFileMetadata, 
    getUserFilesMetadata, 
    deleteFileMetadata,
    getFileMetadataById
} = require('./Accounts')


const app = express()
const uploadDir = process.env.UPLOAD_DIR 
    ? path.resolve(__dirname, process.env.UPLOAD_DIR) 
    : path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(cors({ origin: process.env.FRONT_END_URL || "http://localhost:3000", credentials: true }))
app.use(session({
  secret: process.env.SESSION_SECRET || "keyboard cat",
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60,
    httpOnly: true,
    secure: false,
    sameSite: "lax"
  }
}))
app.use("/static", express.static(uploadDir))
app.use(express.json())

// Authentication Middleware
async function authenticate(req, res, next) {
    try {
        const apiKey = req.headers['x-api-key'] || req.query.apiKey
        if (apiKey) {
            const user = await getUserByApiKey(apiKey)
            if (user) {
                req.apiUser = user
                return next()
            }
            return res.status(401).json({ success: false, message: "Invalid API Key" })
        }

        if (req.session?.user) {
            req.apiUser = req.session.user
            return next()
        }

        return res.status(401).json({ success: false, message: "Unauthorized" })
    } catch (err) {
        console.error("Auth middleware error:", err)
        return res.status(500).json({ success: false, message: "Internal server error" })
    }
}

const uploadMiddleware = multer({})

function renderPinUnlockPage(fileId, filename, errorMessage = "") {
    try {
        const template = fs.readFileSync(path.join(__dirname, "pinunlock.html"), "utf-8");
        const errorHtml = errorMessage ? `<div class="error" id="errorBox">${errorMessage}</div>` : "";
        return template
            .replace(/\{\{FILENAME\}\}/g, filename || "File")
            .replace(/\{\{FILE_ID\}\}/g, encodeURIComponent(fileId))
            .replace(/\{\{ERROR\}\}/g, errorHtml);
    } catch (err) {
        console.error("Error loading pinunlock.html:", err);
        return `<h3>Enter PIN for ${filename}</h3><form method="GET" action="/viewuploads/${encodeURIComponent(fileId)}"><input type="text" name="pin" maxlength="4" /><button type="submit">Unlock</button></form>`;
    }
}

// ---- File Routes ----

app.post("/upload", authenticate, uploadMiddleware.single("image"), async (req, res) => {
    if (!req.file || !req.body.filename) {
        return res.status(400).json({ success: false, message: "Missing file or filename" })
    }

    const ext = req.file.originalname.split(".").pop()
    const userDir = path.join(uploadDir, req.apiUser.name)
    const storedName = `${req.body.filename}.${ext}`
    const filePath = path.join(userDir, storedName)
    const storagePath = `${req.apiUser.name}/${storedName}`
    const isPublic = req.body.isPublic === "true" || req.body.isPublic === true
    const accessPin = !isPublic && req.body.accessPin ? String(req.body.accessPin).trim() : null

    try {
        if (!fs.existsSync(userDir)) {
            fs.mkdirSync(userDir, { recursive: true })
        }
        fs.writeFileSync(filePath, req.file.buffer)

        const metadataDoc = await saveFileMetadata({
            userId: req.apiUser.userId,
            originalName: req.file.originalname,
            storedName,
            mimeType: req.file.mimetype || "application/octet-stream",
            size: req.file.size || req.file.buffer.length,
            storagePath,
            isPublic,
            accessPin
        })

        console.log(`File ${storedName} uploaded by ${req.apiUser.userId} (${req.apiUser.name}) at ${new Date().toISOString()}`);
        res.status(200).json({
            status: "success",
            body: {
                message: "File uploaded successfully",
                file: storedName,
                metadata: metadataDoc
            }
        })
    } catch (err) {
        console.error("Upload error:", err)
        res.status(500).json({ success: false, message: "Failed to save file" })
    }
})

app.get("/viewuploads/:fileId", async (req, res) => {
    try {
        const { fileId } = req.params;
        const metadata = await getFileMetadataById(fileId);

        if (!metadata) {
            return res.status(404).json({ success: false, message: "File not found" });
        }

        const filePath = path.resolve(uploadDir, metadata.storagePath);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: "File not found on disk" });
        }

        // 1. Public file
        if (metadata.isPublic === true){
            console.log(`Public file ${metadata.storedName} accessed at ${new Date().toISOString()}`);
            return res.sendFile(filePath);
        } 

        // 2. Active Session
        if (req.session?.user?.userId === metadata.userId){
            console.log(`File ${metadata.storedName} accessed by active session ${req.session.user.name} at ${new Date().toISOString()}`);
            return res.sendFile(filePath);
        }

        // 3. API Key
        const apiKey = req.headers['x-api-key'] || req.query.apiKey;
        if (apiKey) {
            const keyUser = await getUserByApiKey(apiKey);
            if (keyUser?.userId === metadata.userId) {
                console.log(`File ${metadata.storedName} accessed by API key user ${keyUser.userId}(${keyUser.name}) at ${new Date().toISOString()}`);
                return res.sendFile(filePath);
            }
        }

        // 4. Access PIN
        const providedPin = (req.query.pin || "").trim();
        if (metadata.accessPin && providedPin && providedPin.toLowerCase() === metadata.accessPin.toLowerCase()) {
            console.log(`File ${metadata.storedName} accessed by PIN at ${new Date().toISOString()}`);
            return res.sendFile(filePath);
        }

        // 5. Unauthorized -> PIN Prompt
        const displayName = metadata.storedName;
        const errorMsg = providedPin ? "Incorrect PIN. Please try again." : "";
        return res.status(401).send(renderPinUnlockPage(metadata._id, displayName, errorMsg));
    } catch (err) {
        console.error("viewuploads error:", err);
        return res.status(500).json({ success: false, message: "Error accessing file" });
    }
})

app.get("/getFiles", authenticate, async (req, res) => {
    try {
        const files = await getUserFilesMetadata(req.apiUser.userId);
        res.json({ files });
    } catch (err) {
        console.error("getFiles error:", err);
        res.status(500).json({ success: false, message: "Failed to retrieve files" });
    }
})

app.post("/deletefile", authenticate, async (req, res) => {
    const fileId = req.body.fileId;
    if (!fileId) {
        return res.status(400).json({ success: false, message: "Missing file ID" });
    }

    try {
        const metadata = await getFileMetadataById(fileId);
        if (!metadata) {
            return res.status(404).json({ success: false, message: "File not found" });
        }

        if (metadata.userId !== req.apiUser.userId) {
            return res.status(403).json({ success: false, message: "Forbidden" });
        }

        const filePath = path.resolve(uploadDir, metadata.storagePath);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        await deleteFileMetadata(metadata._id);
        console.log(`File ${metadata.storedName} deleted by ${req.apiUser.userId} (${req.apiUser.name}) at ${new Date().toISOString()}`)
        res.status(200).json({ success: true, message: "File deleted successfully" });
    } catch (err) {
        console.error("deletefile error:", err);
        res.status(500).json({ success: false, message: "Failed to delete file" });
    }
})


// ---- Auth Routes ----

app.post("/adduser", async (req, res) => {
    const { name, email, pass } = req.body;
    try {
        const existing = await getUser(name, email);
        if (existing) {
            return res.status(400).json({ success: false, message: "User with this name or email already exists" });
        }
        const newUser = await addUser(name, email, pass);
        console.log(`User ${newUser.userId} (${newUser.name}) created at ${new Date().toISOString()}`)
        res.status(200).json({ success: true, message: "User added successfully", userId: newUser.userId });
    } catch (err) {
        console.error("addUser error:", err);
        res.status(500).json({ success: false, message: err.message || "Failed to create user" });
    }
})

app.post("/login", async (req, res) => {
    const { name, pass } = req.body;
    try {
        const authUser = await Authentication(name, pass);
        if (authUser) {
            req.session.user = authUser;
            req.session.save();
            console.log(`User ${authUser.userId} (${authUser.name}) logged in at ${new Date().toISOString()}`)
            res.status(200).json({ success: true, message: "Login successful", user: authUser.name, userId: authUser.userId });
        } else {
            res.status(401).json({ success: false, message: "Invalid credentials" });
        }
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ success: false, message: "Login error" });
    }
})

app.post("/logout", (req, res) => {
    req.session.destroy((err) => {
        if (err) return res.status(500).json({ success: false, message: "Logout failed" });
        console.log(`User ${req.session.user.userId} (${req.session.user.name}) logged out at ${new Date().toISOString()}`)
        res.status(200).json({ success: true, message: "Logout successful" });
    })
})

app.get("/checksession", (req, res) => {
    if (req.session?.user) {
        res.status(200).json({ success: true, user: req.session.user.name, userId: req.session.user.userId });
    } else {
        res.status(401).json({ success: false, message: "Not logged in" });
    }
})

// ---- API Keys Routes ----

app.get("/api/keys", authenticate, async (req, res) => {
    try {
        const keys = await getApiKeys(req.apiUser.name);
        res.json({ success: true, keys });
    } catch (err) {
        res.status(500).json({ success: false, message: "Failed to fetch API keys" });
    }
})

app.post("/api/keys", authenticate, async (req, res) => {
    try {
        const key = await generateApiKey(req.apiUser.name, req.body.name);
        res.json({ success: true, key });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
})

app.delete("/api/keys/:key", authenticate, async (req, res) => {
    try {
        const success = await revokeApiKey(req.apiUser.name, req.params.key);
        res.json({ success, message: success ? "Key revoked successfully" : "Key not found" });
    } catch (err) {
        res.status(500).json({ success: false, message: "Failed to revoke API key" });
    }
})

const PORT = process.env.PORT || 3333;

connectDB()
    .then(() => {
        app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
    })
    .catch((err) => {
        console.error("Could not start server. Database connection failed:", err.message);
    })