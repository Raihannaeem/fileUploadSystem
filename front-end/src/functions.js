const ServerPort = 3333;
const serverURL = `http://localhost:${ServerPort}`;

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

async function uploadFile(username, file, filename) {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("filename", filename);
  
  return fetch(`${serverURL}/upload`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });
}

async function getfiles(username) {
  return fetch(`${serverURL}/getFiles`, {credentials: "include"}).then(res => res.json())
  .then(data => data.files);
}

async function deleteFile(filename) {
  return fetch(`${serverURL}/deleteFile`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: filename })
  }).then(res => res.json())
  .then(data => data.success);
}

export {
  getUser,
  createUser,
  loginUser,
  uploadFile,
  getfiles,
  deleteFile
}