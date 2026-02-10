async function getUser(username, mail) {
  return fetch(`http://localhost:3000/getuser/${username}/${mail}`).then(res => res.json());
}

async function createUser({ username, email, password }) {
  return fetch("http://localhost:3000/adduser", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: username, email: email, pass: password }),
  });
}

async function loginUser(username, password) {
  return fetch("http://localhost:3000/login", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: username, pass: password }),
  }).then(res => res.json())
  .then(data => data.success);
}

async function uploadFile(username, file, filename) {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("filename", filename);
  
  return fetch("http://localhost:3000/upload", {
    method: "POST",
    credentials: "include",
    body: formData,
  });
}

async function getfiles(username) {
  return fetch('http://localhost:3000/getFiles', {credentials: "include"}).then(res => res.json())
  .then(data => data.files);
}

async function deleteFile(filename) {
  return fetch('http://localhost:3000/deleteFile', {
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