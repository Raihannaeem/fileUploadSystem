express = require('express')
multer = require('multer')
path = require('path')
fs = require('fs')
const cors = require('cors')
const { stat } = require('fs')
const { Authentication, addUser, getUser, makedir } = require('./Accounts')
const session = require('express-session')

app = express()
app.use(cors({origin: "http://localhost:3001", credentials: true}))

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


const uploadMiddleware = multer({})

function upload(req, res, next) {
    if(req.session.user){
        console.log(req.files)
        ext = req.file.originalname.split(".").pop()
        fs.writeFile(path.join(uploadDir, req.session.user.name, req.body.filename + "." + ext), req.file.buffer, (err)=>{
            if (err) {
                console.log(err)
                req.upload = false
                return;
            }
        })
        req.upload = true
    }
    else{
        req.upload = false
    }
    next();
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

app.post("/upload", uploadMiddleware.single("image"), upload, (req,res)=>{
    makedir(req.session.user.name)
    if (req.upload==false){
        res.status(401).json({
            success: false,
            message: "Upload Failed"
        })
        return
    }

    res.status(200).json({
        status: "success",
        body: {
            message: "file Uploaded successfully",
            file: req.file.filename
        }
    })
})

app.get("/viewuploads/:username/:filename", (req,res)=>{
    const userDir = path.join(uploadDir, req.params.username)
    const filePath = path.join(userDir, req.params.filename)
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
    makedir(name)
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
            message: "Login successful"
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

app.get("/getFiles", (req,res)=>{
    if (!req.session.user) {
        res.status(401).json({
            success: false,
            message: "Unauthorized"
        })
        return
    }
    reqDir = path.join(uploadDir, req.session.user.name) 
    fs.readdir(reqDir, (err,files)=>{
        if (err){
            console.log(err)
            return
        }
        res.json({files: files})
    })
})

app.get("/checksession", (req,res)=>{
    if (req.session.user) {
        res.status(200).json({
            success: true,
            user: req.session.user
        })
    } else {
        res.status(401).json({
            success: false,
            message: "Not logged in"
        })
    }
})

app.post("/deletefile", (req,res)=>{
    if (!req.session.user) {
        res.status(401).json({
            success: false,
            message: "Unauthorized"
        })
        return
    }
    const filename = req.body.filename
    const userDir = path.join(uploadDir, req.session.user.name)
    const filePath = path.join(userDir, filename)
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

app.listen(3000, ()=>{
    console.log("listening on port 3000")
})