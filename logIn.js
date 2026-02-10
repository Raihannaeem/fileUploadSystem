import bcrypt from "bcrypt";
import mongo from "mongodb";

const MongoClient = mongo.MongoClient;
const url = "mongodb://localhost:27017";
const dbName = "myDatabase";

async function connectToDatabase() {
    return MongoClient.connect(url, { useNewUrlParser: true, useUnifiedTopology: true })
        .then(client => {
            console.log("Connected to database");  
            return client.db(dbName);
        })
        .catch(err => {
            console.error("Database connection error:", err);
            throw err;
        });
}

async function getUserByMail(email) { 
    const db = await connectToDatabase();
    return db.collection("users").findOne({ email: email });
}

async function getUser(name) {
    const db = await connectToDatabase();
    return db.collection("users").findOne({ name: name });
}

async function Authentication(name, pswd) {
    const user = await getUser(name)
    if (user == null) {
        return false
    }
    return bcrypt.compareSync(pswd, user.passHash)
}

async function addUser(name, email, password) {
    const saltRounds = 10;
    const passHash = bcrypt.hashSync(password, saltRounds);
    user = {
        name: name,
        email: email,
        passHash: passHash
    }
    const db = await connectToDatabase();
    return db.collection("users").insertOne(user)
}

// console.log(Authentication("John Doe", "password123")) // Should return true
// console.log(Authentication("John Doe", "wrongpassword")) // Should return false