const ServerPort = 3333;
const serverURL = `http://144.24.100.167:${ServerPort}`;

async function getUser(username, mail) {
  return fetch(`${serverURL}/getuser/${username}/${mail}`).then(res => res.json());
}

async function createUser({ username, email, password }) {
  return fetch(`${serverURL}/adduser`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: username, email: email, pass: password }),
  });
}

async function loginUser(username, password) {
  return fetch(`${serverURL}/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: username, pass: password }),
  }).then(res => res.json())
  .then(data => data.success)
  .catch(err => {
    console.error("Login error:", err);
    return false;
  });
}

async function uploadFile(username, file, filename, apiKey) {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("filename", filename);
  
  return fetch(`${serverURL}/upload`, {
    method: "POST",
    headers: { "x-api-key": apiKey },
    body: formData,
  });
}

async function getfiles(username, apiKey) {
  return fetch(`${serverURL}/getFiles`, {
    headers: { "x-api-key": apiKey }
  }).then(res => res.json())
  .then(data => data.files);
}

async function deleteFile(filename, apiKey) {
  return fetch(`${serverURL}/deletefile`, {
    method: "POST",
    headers: { 
      "Content-Type": "application/json",
      "x-api-key": apiKey
    },
    body: JSON.stringify({ filename: filename })
  }).then(res => res.json())
  .then(data => data.success);
}

async function getApiKeys() {
  return fetch(`${serverURL}/api/keys`, { credentials: "include" })
    .then(res => res.json());
}

async function createApiKey(name) {
  return fetch(`${serverURL}/api/keys`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name })
  }).then(res => res.json());
}

async function deleteApiKey(key) {
  return fetch(`${serverURL}/api/keys/${key}`, {
    method: "DELETE",
    credentials: "include"
  }).then(res => res.json());
}

export {
  getUser,
  createUser,
  loginUser,
  uploadFile,
  getfiles,
  deleteFile,
  getApiKeys,
  createApiKey,
  deleteApiKey
}