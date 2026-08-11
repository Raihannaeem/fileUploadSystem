const ServerPort = 3333;
const serverURL = `http://localhost:${ServerPort}`;

async function api(endpoint, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData ? (options.headers || {}) : { "Content-Type": "application/json", ...(options.headers || {}) };
  
  const res = await fetch(`${serverURL}${endpoint}`, {
    credentials: "include",
    ...options,
    headers
  });
  return res;
}

async function createUser({ username, email, password }) {
  return api("/adduser", {
    method: "POST",
    body: JSON.stringify({ name: username, email, pass: password })
  });
}

async function loginUser(username, password) {
  try {
    const res = await api("/login", {
      method: "POST",
      body: JSON.stringify({ name: username, pass: password })
    });
    const data = await res.json();
    return data.success;
  } catch (err) {
    console.error("Login error:", err);
    return false;
  }
}

async function uploadFile(file, filename, isPublic = true, accessPin = "") {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("filename", filename);
  formData.append("isPublic", isPublic);
  if (!isPublic && accessPin) {
    formData.append("accessPin", accessPin);
  }
  return api("/upload", { method: "POST", body: formData });
}

async function getfiles() {
  const res = await api("/getFiles");
  const data = await res.json();
  return data.files || [];
}

async function deleteFile(fileId) {
  const res = await api("/deletefile", {
    method: "POST",
    body: JSON.stringify({ fileId })
  });
  const data = await res.json();
  return data.success;
}


async function getApiKeys() {
  const res = await api("/api/keys");
  return res.json();
}

async function createApiKey(name) {
  const res = await api("/api/keys", {
    method: "POST",
    body: JSON.stringify({ name })
  });
  return res.json();
}

async function deleteApiKey(key) {
  const res = await api(`/api/keys/${key}`, { method: "DELETE" });
  return res.json();
}

export {
  createUser,
  loginUser,
  uploadFile,
  getfiles,
  deleteFile,
  getApiKeys,
  createApiKey,
  deleteApiKey,
  serverURL
};