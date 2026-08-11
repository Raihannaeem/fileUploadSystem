const { MongoClient } = require("mongodb");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/fileuploader";
const client = new MongoClient(uri);

let db = null;

async function connectDB() {
    if (db) return db;
    try {
        await client.connect();
        db = client.db();
        console.log("Connected successfully to MongoDB");

        // Users indexes
        const users = db.collection("users");
        await users.createIndex({ userId: 1 }, { unique: true, sparse: true });
        await users.createIndex({ name: 1 }, { unique: true });
        await users.createIndex({ email: 1 }, { unique: true, sparse: true });
        await users.createIndex({ "apiKeys.key": 1 });

        // Metadata indexes
        const metadata = db.collection("metadata");
        await metadata.createIndex({ userId: 1 });
        await metadata.createIndex({ storedName: 1 });
        await metadata.createIndex({ isPublic: 1 });
        await metadata.createIndex({ uploadedAt: -1 });

        return db;
    } catch (err) {
        console.error("Failed to connect to MongoDB:", err.message);
        throw err;
    }
}

function getDb() {
    if (!db) throw new Error("Database not initialized. Call connectDB() first.");
    return db;
}

const getUsersCollection = () => getDb().collection("users");
const getMetadataCollection = () => getDb().collection("metadata");

module.exports = {
    connectDB,
    getDb,
    getUsersCollection,
    getMetadataCollection,
    client
};
