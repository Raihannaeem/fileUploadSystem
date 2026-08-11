const fs = require("fs");
const bcrypt = require("bcrypt");
const path = require("path");
const crypto = require("crypto");
const { getUsersCollection, getMetadataCollection } = require("./db");

const uploadDir = process.env.UPLOAD_DIR 
    ? path.resolve(__dirname, process.env.UPLOAD_DIR) 
    : path.join(__dirname, "uploads");

function makedir(username) {
    const userDir = path.join(uploadDir, username);
    if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
    }
}

async function addUser(name, email, password) {
    const passHash = await bcrypt.hash(password, 10);
    const users = getUsersCollection();
    const userId = "user_" + crypto.randomBytes(8).toString("hex");

    const newUser = {
        userId,
        name,
        email,
        passHash,
        apiKeys: [],
        createdAt: new Date()
    };

    await users.insertOne(newUser);
    makedir(name);
    return newUser;
}

async function getUser(name = "", email = "") {
    const users = getUsersCollection();
    const query = [];
    if (name) query.push({ name });
    if (email) query.push({ email });
    if (query.length === 0) return null;
    return await users.findOne({ $or: query });
}

async function getUserById(userId) {
    if (!userId) return null;
    return await getUsersCollection().findOne({ userId });
}

async function getUserByApiKey(apiKey) {
    if (!apiKey) return null;
    return await getUsersCollection().findOne({ "apiKeys.key": apiKey });
}

async function Authentication(nameOrEmail, pswd) {
    const user = await getUser(nameOrEmail, nameOrEmail);
    if (!user || !user.passHash) return false;
    const isMatch = await bcrypt.compare(pswd, user.passHash);
    return isMatch ? user : false;
}

async function generateApiKey(username, keyName) {
    const trimmedName = (keyName || "").trim();
    if (!trimmedName) throw new Error("API Key name cannot be blank");

    const users = getUsersCollection();
    const user = await users.findOne({ name: username });
    if (!user) return null;

    const exists = (user.apiKeys || []).some(k => k.name.toLowerCase() === trimmedName.toLowerCase());
    if (exists) throw new Error("An API Key with this name already exists");

    const newKey = {
        key: "ak_" + crypto.randomBytes(16).toString("hex"),
        name: trimmedName,
        createdAt: new Date().toISOString()
    };

    await users.updateOne({ name: username }, { $push: { apiKeys: newKey } });
    return newKey;
}

async function revokeApiKey(username, keyString) {
    const result = await getUsersCollection().updateOne(
        { name: username },
        { $pull: { apiKeys: { key: keyString } } }
    );
    return result.modifiedCount > 0;
}

async function getApiKeys(username) {
    const user = await getUsersCollection().findOne({ name: username }, { projection: { apiKeys: 1 } });
    return user?.apiKeys || [];
}

// --- Metadata Collection Helpers ---

async function saveFileMetadata({ userId, originalName, storedName, mimeType, size, storagePath, isPublic, accessPin }) {
    const metadata = getMetadataCollection();
    const metadataDoc = {
        _id: "file_" + crypto.randomBytes(8).toString("hex"),
        userId,
        originalName,
        storedName,
        mimeType: mimeType || "application/octet-stream",
        size: Number(size) || 0,
        uploadedAt: new Date().toISOString(),
        storagePath,
        isPublic: Boolean(isPublic),
        accessPin: !Boolean(isPublic) && accessPin ? String(accessPin).trim() : null
    };

    await metadata.replaceOne(
        { userId, storedName },
        metadataDoc,
        { upsert: true }
    );

    return metadataDoc;
}

async function getUserFilesMetadata(userId) {
    if (!userId) return [];
    return await getMetadataCollection().find({ userId }).sort({ uploadedAt: -1 }).toArray();
}

async function deleteFileMetadata(fileId) {
    if (!fileId) return false;
    const result = await getMetadataCollection().deleteOne({
        $or: [{ _id: fileId }, { storedName: fileId }]
    });
    return result.deletedCount > 0;
}


async function getFileMetadataById(fileId) {
    if (!fileId) return null;
    const metadata = getMetadataCollection();
    return (await metadata.findOne({ _id: fileId })) || (await metadata.findOne({ storedName: fileId }));
}

async function getFileMetadataByUserAndStoredName(username, storedName) {
    const user = await getUser(username);
    if (!user?.userId) return null;
    return await getMetadataCollection().findOne({ userId: user.userId, storedName });
}

module.exports = {
    getUser,
    getUserByApiKey,
    addUser,
    Authentication,
    makedir,
    generateApiKey,
    revokeApiKey,
    getApiKeys,
    saveFileMetadata,
    getUserFilesMetadata,
    deleteFileMetadata,
    getFileMetadataById
};