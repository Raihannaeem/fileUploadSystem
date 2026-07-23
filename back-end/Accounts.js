const fs = require("fs")
const bcrypt = require("bcrypt")
const path = require("path")

const uploadDir = path.join(__dirname, "uploads");

function makedir(username){
    const userDir = path.join(uploadDir, username);
    if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
    }
}

function getUsers() {
    if (!fs.existsSync("users.json")) {
        fs.writeFileSync("users.json", "[]");
    }
    return JSON.parse(fs.readFileSync("users.json", "utf8"))
}

function addUser(name, email, password) {
    const saltRounds = 10;
    const passHash = bcrypt.hashSync(password, saltRounds);
    const user = {
        name: name,
        email: email,
        passHash: passHash
    }

    let users = getUsers();
    console.log(users)
    users.push(user);
    fs.writeFile("users.json", JSON.stringify(users, null, 2), (writeErr) => {
        if (writeErr) {
            console.error("Error writing users file:", writeErr);
        }
            console.log("User " + user.name + " added successfully!");
        });    
}

function getUser(name="", email="") {
    const users = getUsers();
    for (let user of users) {
        if (user.name === name || user.email === email) {
            return user;
        }
    }
    return null;
}

function Authentication(name, pswd) {
    let user = getUser(name, name)
    if (user == null) {
        return false
    }
    return bcrypt.compareSync(pswd, user.passHash);
}

function deleteUser(name) {
    let users = getUsers();
    const filteredUsers = users.filter(user => user.name !== name);
    
    fs.writeFile("users.json", JSON.stringify(filteredUsers, null, 2), (writeErr) => {
        if (writeErr) {
            console.error("Error writing users file:", writeErr);
        } else {
            console.log("User " + name + " deleted successfully!");
        }
    });
}

const crypto = require("crypto")

function generateApiKey(username, keyName) {
    const users = getUsers()
    const user = users.find(u => u.name === username)
    if (!user) return null

    const trimmedName = (keyName || "").trim()
    if (!trimmedName) {
        throw new Error("API Key name cannot be blank")
    }

    if (!user.apiKeys) {
        user.apiKeys = []
    }

    const nameExists = user.apiKeys.some(k => k.name.toLowerCase() === trimmedName.toLowerCase())
    if (nameExists) {
        throw new Error("An API Key with this name already exists")
    }

    const newKey = {
        key: "ak_" + crypto.randomBytes(16).toString("hex"),
        name: trimmedName,
        createdAt: new Date().toISOString()
    }

    user.apiKeys.push(newKey)
    fs.writeFileSync("users.json", JSON.stringify(users, null, 2))
    return newKey
}

function revokeApiKey(username, keyString) {
    const users = getUsers()
    const user = users.find(u => u.name === username)
    if (!user || !user.apiKeys) return false

    const originalLength = user.apiKeys.length
    user.apiKeys = user.apiKeys.filter(k => k.key !== keyString)

    if (user.apiKeys.length !== originalLength) {
        fs.writeFileSync("users.json", JSON.stringify(users, null, 2))
        return true
    }
    return false
}

function getApiKeys(username) {
    const users = getUsers()
    const user = users.find(u => u.name === username)
    if (!user || !user.apiKeys) return []
    return user.apiKeys
}

function getUserByApiKey(apiKey) {
    const users = getUsers()
    for (let user of users) {
        const allKeys = [...(user.apiKeys || [])]
        if (user.systemApiKey) {
            allKeys.push({ key: user.systemApiKey, name: "System Key" })
        }
        if (allKeys.some(k => k.key === apiKey)) {
            return user
        }
    }
    return null
}

function getSystemApiKey(username) {
    const users = getUsers()
    const user = users.find(u => u.name === username)
    if (!user) return null

    if (!user.systemApiKey) {
        user.systemApiKey = "ak_sys_" + crypto.randomBytes(16).toString("hex")
        fs.writeFileSync("users.json", JSON.stringify(users, null, 2))
    }
    return user.systemApiKey
}

module.exports = {
    getUser,
    addUser,
    Authentication,
    deleteUser,
    makedir,
    generateApiKey,
    revokeApiKey,
    getApiKeys,
    getUserByApiKey,
    getSystemApiKey
}