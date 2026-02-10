express = require('express')
multer = require('multer')
path = require('path')
fs = require('fs')
const cors = require('cors')
const { stat } = require('fs')
const { Authentication, addUser, getUser } = require('./test')

app = express()
app.use(cors({origin: "*"}))

const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use("/static",express.static(uploadDir))
// app.use(express.json())
// app.use(express.urlencoded({extended:true}))


const uploadMiddleware = multer({})

// const storage = multer.diskStorage({
//     destination: function (req, file, cb) {
//         cb(null, uploadDir)
//     },
//     filename: function (req, file, cb) {
//         splitFileName = file.originalname.split(".")
//         ext = splitFileName.pop()
//         cb(null, req.body.filename + "." + ext)
//     }
// })
// const upload = multer({ storage: storage })

function authenticateAndUpload(req, res, next) {
    if(Authentication(req.body.name, req.body.pass)){
        req.auth = true
        console.log(req.files)
        ext = req.file.originalname.split(".").pop()
        fs.writeFile(path.join(uploadDir, req.body.filename + "." + ext), req.file.buffer, (err)=>{
            if (err) {
                console.log(err)
            }
        })
    }
    else{
        req.auth = false
    }
    next();
}


app.get("/test", (req,res)=>{
    console.log(Authentication("JohnDoe", "password123"))
    res.send(Authentication("John Doeseph", "securePassword123"))
})

app.post("/upload", uploadMiddleware.single("image"), authenticateAndUpload, (req,res)=>{
    if (req.auth==false){
        res.status(401).json({
            success: false,
            message: "Authentication Failed"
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

app.get("/viewuploads/:filename", (req,res)=>{
    res.sendFile(path.join(uploadDir,req.params.filename))
})

app.post("/adduser", express.json(), (req,res)=>{
    const {name, email, pass} = req.body
    addUser(name, email, pass)
    if (!fs.existsSync(path.join(uploadDir, name))) {
        fs.mkdirSync(path.join(uploadDir, name), { recursive: true });
    }
    res.status(200).json({
        success: true,
        message: "User added successfully"
    })
})

app.post("/login", express.json(), (req,res)=>{
    const {name, pass} = req.body
    if (Authentication(name, pass)){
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

app.get("/availableFiles", (req,res)=>{
    fs.readdir(uploadDir, (err,files)=>{
        if (err){
            console.log(err)
            return
        }
        res.send(files)
    })
})

app.get("/availableFiles/:dir", (req,res)=>{
    reqDir = path.join(uploadDir, req.params.dir) 
    fs.readdir(reqDir, (err,files)=>{
        if (err){
            console.log(err)
            return
        }
        res.send(files)
    })
})

app.listen(3000, ()=>{
    console.log("listening on port 3000")
})