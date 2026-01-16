express = require('express')
multer = require('multer')
path = require('path')
fs = require('fs')

app = express()

const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use("/static",express.static(uploadDir))
app.use(express.json())

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir)
  },
  filename: function (req, file, cb) {
    splitFileName = file.originalname.split(".")
    ext = splitFileName[splitFileName.length-1]
    cb(null, "test2." + ext)
  }
})

const upload = multer({ storage: storage })

app.post("/upload", upload.single("Image"), (req,res)=>{
    console.log(req.body.username)
    res.json({
        message: "uploaded successfully",
        file: req.file.filename
    })
})

app.get("/viewuploads/:filename", (req,res)=>{
    res.sendFile(path.join(uploadDir,req.params.filename))
})

app.listen(3000, ()=>{
    console.log("listening on port 3000")
})