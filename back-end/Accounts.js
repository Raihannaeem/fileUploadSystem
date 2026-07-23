const fs = require("fs")
const bcrypt = require("bcrypt")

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

module.exports = {
    getUser,
    addUser,
    Authentication,
    deleteUser,
    makedir
}

// addUser("John Doeseph", "johndoe@example.com", "securePassword123");