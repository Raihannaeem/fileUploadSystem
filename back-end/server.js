const express = require('express')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const cors = require('cors')
const { stat } = require('fs')
const { Authentication, addUser, getUser, makedir, generateApiKey, revokeApiKey, getApiKeys, getUserByApiKey, getSystemApiKey } = require('./Accounts')
const session = require('express-session')

const app = express()
app.use(cors({origin: "http://localhost:3000", credentials: true}))

app.use(session({
  secret: "keyboard cat",
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60, // 1 hour
    httpOnly: true,
    secure: false, // TRUE only if HTTPS
    sameSite: "lax"
  }
}));

const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use("/static",express.static(uploadDir))
app.use(express.json())
// app.use(express.urlencoded({extended:true}))

function authenticateAPI(req, res, next) {
    const apiKey = req.headers['x-api-key'] || req.query.apiKey
    if (apiKey) {
        const user = getUserByApiKey(apiKey)
        if (user) {
            req.apiUser = user
            return next()
        }
        return res.status(401).json({ success: false, message: "Invalid API Key" })
    }

    if (req.session && req.session.user) {
        req.apiUser = req.session.user
        return next()
    }

    return res.status(401).json({ success: false, message: "Unauthorized: Missing API Key or Session" })
}

const uploadMiddleware = multer({})

function upload(req, res, next) {
    if(req.apiUser){
        if (!req.file) {
            req.upload = false
            return next()
        }
        console.log(req.file)
        const ext = req.file.originalname.split(".").pop()
        const userDir = path.join(uploadDir, req.apiUser.name)
        
        fs.mkdir(userDir, { recursive: true }, (dirErr) => {
            if (dirErr) {
                console.error(dirErr)
                req.upload = false
                return next()
            }
            
            const filePath = path.join(userDir, req.body.filename + "." + ext)
            fs.writeFile(filePath, req.file.buffer, (err)=>{
                if (err) {
                    console.error(err)
                    req.upload = false
                } else {
                    req.upload = true
                }
                next()
            })
        })
    }
    else{
        req.upload = false
        next()
    }
}

app.post("/test", (req,res)=>{
    const {name, email, pass} = req.body
    console.log(name, email, pass)
    res.status(200).json({
        success: true,
        message: "Test successful"
      })
})

app.get("/getuser/:name/:mail", (req,res)=>{
    const user = getUser(req.params.name, req.params.mail)
    if (user) {
        res.json(user)
    } else {
        res.json({ userFound: false })
    }
})

app.post("/upload", authenticateAPI, uploadMiddleware.single("image"), upload, (req,res)=>{
    if (!req.apiUser) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized"
        })
    }
    if (req.upload==false){
        return res.status(400).json({
            success: false,
            message: "Upload Failed"
        })
    }

    const ext = req.file.originalname.split(".").pop()
    res.status(200).json({
        status: "success",
        body: {
            message: "file Uploaded successfully",
            file: req.body.filename + "." + ext
        }
    })
})

app.get("/viewuploads/:username/:filename", authenticateAPI, (req,res)=>{
    if (!req.apiUser || req.apiUser.name !== req.params.username) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized"
        })
    }
    const userDir = path.resolve(uploadDir, req.params.username)
    const filePath = path.resolve(userDir, req.params.filename)
    if (!filePath.startsWith(userDir)) {
        return res.status(400).json({
            success: false,
            message: "Invalid path"
        })
    }
    if(fs.existsSync(filePath)){
        res.sendFile(filePath)
    }
    else{
        res.status(404).json({
            success: false,
            message: "File not found"
        })
    }
})

app.post("/adduser", express.json(), (req,res)=>{
    const {name, email, pass} = req.body
    addUser(name, email, pass)
    res.status(200).json({
        success: true,
        message: "User added successfully"
    })
})

app.post("/login", (req,res)=>{
    const {name, pass} = req.body
    if (Authentication(name, pass)){
        req.session.user = getUser(name, name)
        req.session.save()
        console.log("User " + name + " logged in successfully!")
        res.status(200).json({
            success: true,
            message: "Login successful",
            systemApiKey: getSystemApiKey(req.session.user.name)
        })
    }
    else{
        res.status(401).json({
            success: false,
            message: "Invalid credentials"
        })
    }
})

app.post("/logout", (req,res)=>{
    req.session.destroy((err)=>{
        if (err) {
            console.log(err)
            res.status(500).json({
                success: false,
                message: "Logout failed"
            })
        }
        else{
            res.status(200).json({
                success: true,
                message: "Logout successful"
            })
        }
    })
})

app.get("/getFiles", authenticateAPI, (req,res)=>{
    if (!req.apiUser) {
        res.status(401).json({
            success: false,
            message: "Unauthorized"
        })
        return
    }
    const reqDir = path.join(uploadDir, req.apiUser.name) 
    if (!fs.existsSync(reqDir)) {
        return res.json({ files: [] })
    }
    fs.readdir(reqDir, (err,files)=>{
        if (err){
            console.error(err)
            return res.status(500).json({
                success: false,
                message: "Failed to read directory"
            })
        }
        res.json({files: files})
    })
})

app.get("/checksession", (req,res)=>{
    if (req.session.user) {
        res.status(200).json({
            success: true,
            user: req.session.user,
            systemApiKey: getSystemApiKey(req.session.user.name)
        })
    } else {
        res.status(401).json({
            success: false,
            message: "Not logged in"
        })
    }
})

app.post("/deletefile", authenticateAPI, (req,res)=>{
    if (!req.apiUser) {
        res.status(401).json({
            success: false,
            message: "Unauthorized"
        })
        return
    }
    const filename = req.body.filename
    const userDir = path.resolve(uploadDir, req.apiUser.name)
    const filePath = path.resolve(userDir, filename)
    if (!filePath.startsWith(userDir)) {
        return res.status(400).json({
            success: false,
            message: "Invalid path"
        })
    }
    fs.unlink(filePath, (err) => {
        if (err) {
            console.log(err)
            res.status(500).json({
                success: false,
                message: "Failed to delete file"
            })
        } else {
            res.status(200).json({
                success: true,
                message: "File deleted successfully"
            })
        }
    })
})

// --- API Keys Management Endpoints ---
app.get("/api/keys", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: "Unauthorized" })
    }
    const keys = getApiKeys(req.session.user.name)
    res.json({ success: true, keys })
})

app.post("/api/keys", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: "Unauthorized" })
    }
    const { name } = req.body
    try {
        const newKey = generateApiKey(req.session.user.name, name)
        res.json({ success: true, key: newKey })
    } catch (err) {
        res.status(400).json({ success: false, message: err.message })
    }
})

app.delete("/api/keys/:key", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: "Unauthorized" })
    }
    const success = revokeApiKey(req.session.user.name, req.params.key)
    if (success) {
        res.json({ success: true, message: "Key revoked successfully" })
    } else {
        res.status(404).json({ success: false, message: "Key not found" })
    }
})

app.listen(3333, ()=>{
    console.log("listening on port 3333")
})