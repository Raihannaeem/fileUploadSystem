import { useState, useEffect } from "react";
import { getUser, createUser, deleteFile, loginUser, uploadFile, getfiles, getApiKeys, createApiKey, deleteApiKey } from "./functions";
import "./App.css";
const ServerPort = 3333;
const ServerURL = `http://localhost:${ServerPort}`;

export default function App() {
  const [page, setPage] = useState("login");
  const [currentUser, setCurrentUser] = useState(null);
  const [systemApiKey, setSystemApiKey] = useState("");
  
  function checkSession() {
    fetch(`${ServerURL}/checksession`, {
      method: "GET",
      credentials: "include"
    }).then(res => res.json())
    .then(data => {
      if (data.success) {
        setCurrentUser(data.user.name);
        setSystemApiKey(data.systemApiKey);
      }
    })
    .catch(err => {
      console.log("Session check error:", err);
    });
  }

  function LogOut() {
    fetch(`${ServerURL}/logout`, {
      method: "POST",
      credentials: "include"
    }).then(res => res.json())
    .then(data => {
      if (data.success) {
        setCurrentUser(null);
        setSystemApiKey("");
      }
    });
  }

  useEffect(checkSession, []);

  return (
    <div className="container">
      <div className={currentUser ? "card dashboard-card" : "card"}>
        {!currentUser && page === "login" && (
          <Login onLogin={checkSession} goSignup={() => setPage("signup")} />
        )}

        {!currentUser && page === "signup" && (
          <Signup goLogin={() => setPage("login")} />
        )}

        {currentUser && (
          <Dashboard user={currentUser} systemApiKey={systemApiKey} onLogout={LogOut} />
        )}
      </div>
    </div>
  );
 }


// ---- Signup ----
function Signup({ goLogin }) {
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    if (!form.username.trim() || !form.email.trim() || !form.password || !form.confirm) {
      setError("All fields are required");
      return;
    }

    try {
      const existingUser = await getUser(form.username, form.email);
      console.log(existingUser)
      if (existingUser && existingUser.userFound !== false){
        setError("Account with same username or email already exists.");
        return;
      }

      if (form.password.length < 8) {
        setError("Password must be at least 8 characters");
        return;
      }

      if (form.password !== form.confirm) {
        setError("Passwords do not match");
        return;
      }

      const res = await createUser(form);
      if (res.ok) {
        setSuccess(true);
        setTimeout(() => {
          goLogin();
          setSuccess(false);
        }, 2000);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Failed to create account. Please try again.");
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred. Please try again.");
    }
  }


  return (
    <div>
      <h2 className="text-xl font-semibold">Create Account</h2>

      <input className="input" placeholder="Username" onChange={(e) => setForm({ ...form, username: e.target.value })} />
      <input className="input" placeholder="Email" onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input className="input" type="password" placeholder="Password" onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <input className="input" type="password" placeholder="Confirm Password" onChange={(e) => setForm({ ...form, confirm: e.target.value })} />

      {error && <p className="error">{error}</p>}
      {success && <p className="success">Account created successfully!</p>}

      <button className="btn" onClick={submit}>Sign Up</button>
      <button className="link" onClick={goLogin}>Back to login</button>
    </div>
  );
}

// ---- Login ----
function Login({ onLogin, goSignup }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async () => {
    const success = await loginUser(username, password);
    if (!success) {
      setError("Invalid credentials");
      return;
    }
    onLogin();
  };

  return (
    <div className="">
      <h2 className="text-xl font-semibold">Login</h2>

      <input className="input" placeholder="Username or Email" onChange={(e) => setUsername(e.target.value)} />
      <input className="input" type="password" placeholder="Password" onChange={(e) => setPassword(e.target.value)} />

      {error && <p className="error">{error}</p>}

      <button className="btn" onClick={submit}>Login</button>
      <button className="link" onClick={goSignup}>Create account</button>
    </div>
  );
}

// ---- Dashboard ----
function Dashboard({ user, systemApiKey, onLogout }) {
  const [filename, setFilename] = useState("");
  const [file, setFile] = useState(null);
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");
  const [fileExt, setFileExt] = useState("");
  const [success, setSuccess] = useState("");

  const [apiKeys, setApiKeys] = useState([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [revealedKeys, setRevealedKeys] = useState({});
  const [view, setView] = useState("files");
  const [showInfoModal, setShowInfoModal] = useState(false);

  useEffect(() => {
    async function loadApiKeys() {
      try {
        const data = await getApiKeys();
        if (data.success) {
          setApiKeys(data.keys);
        }
      } catch (err) {
        console.error("Failed to load API keys:", err);
        setError("Failed to load API keys. Please try refreshing.");
      }
    }
    loadApiKeys();
  }, [user]);

  useEffect(() => {
    if (!systemApiKey) {
      setFiles([]);
      return;
    }
    async function loadFiles() {
      try {
        const data = await getfiles(user, systemApiKey);
        setFiles(data || []);
      } catch (err) {
        console.error("Failed to load files:", err);
        setError("Failed to load files using system API key.");
      }
    }
    loadFiles();
  }, [user, systemApiKey]);

  useEffect(() => {
    setError("");
    setSuccess("");
  }, [view]);

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = () => {
    setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      const nameWithoutExt = droppedFile.name.split(".").slice(0, -1).join(".");
      if (!filename) setFilename(nameWithoutExt);
      setFileExt(droppedFile.name.split(".").pop());
    }
  };

  const handleUpload = async () => {
    setError("");
    setSuccess("");
    if (!systemApiKey) {
      setError("No active API Key selected");
      return;
    }
    if (!file || !filename) return;

    const trimmedFilename = filename.trim();
    if (!trimmedFilename) {
      setError("Filename cannot be empty");
      return;
    }

    if (files.includes(trimmedFilename + "." + fileExt)) {
      setError("Filename already exists. Please choose a different name.");
      return;
    }
    else if (trimmedFilename.includes(".") || trimmedFilename.includes("/") || trimmedFilename.includes("\\") || trimmedFilename.length > 50) {
      setError("Filename is too long or contains invalid characters");
      return;
    }

    try {
      const res = await uploadFile(user, file, trimmedFilename, systemApiKey);
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.status === "success") {
          setFiles(prev => [...prev, trimmedFilename + "." + fileExt]);
          setFile(null);
          setFilename("");
          setFileExt("");
          setSuccess("File uploaded successfully!");
          setTimeout(() => {setSuccess("")}, 5000);
        } else {
          setError(data.message || "Upload failed");
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Upload failed");
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred during upload. Please try again.");
    }
  };

  const handleCreateKey = async () => {
    setError("");
    setSuccess("");
    const name = newKeyName.trim();
    if (!name) {
      setError("API Key name cannot be blank");
      return;
    }
    const nameExists = apiKeys.some(k => k.name.toLowerCase() === name.toLowerCase());
    if (nameExists) {
      setError("An API Key with this name already exists");
      return;
    }
    try {
      const res = await createApiKey(name);
      if (res.success) {
        setNewKeyName("");
        const updated = await getApiKeys();
        if (updated.success) {
          setApiKeys(updated.keys);
          setSuccess("New API key generated successfully!");
          setTimeout(() => setSuccess(""), 5000);
        }
      } else {
        setError(res.message || "Failed to generate API Key");
      }
    } catch (err) {
      console.error(err);
      setError("Failed to create API key");
    }
  };

  const handleDeleteKey = async (keyString) => {
    if (!window.confirm("Are you sure you want to revoke this API key? Any applications using it will lose access.")) return;
    setError("");
    setSuccess("");
    try {
      const res = await deleteApiKey(keyString);
      if (res.success) {
        const updated = await getApiKeys();
        if (updated.success) {
          setApiKeys(updated.keys);
          setSuccess("API Key revoked successfully.");
          setTimeout(() => setSuccess(""), 5000);
        }
      } else {
        setError(res.message || "Failed to revoke API key");
      }
    } catch (err) {
      console.error(err);
      setError("Failed to revoke API key");
    }
  };

  const handleCopyKey = (keyString) => {
    navigator.clipboard.writeText(keyString);
    setSuccess("API Key copied to clipboard!");
    setTimeout(() => setSuccess(""), 3000);
  };

  const toggleReveal = (key) => {
    setRevealedKeys(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const maskKey = (key) => {
    if (!key) return "";
    return key.slice(0, 7) + "••••••••" + key.slice(-4);
  };

  const getFileType = (name) => {
    const ext = name.split(".").pop();
    return ext ? ext.toUpperCase() : "UNKNOWN";
  };

  async function deleteClicked(filenameToDelete) {
    if (!systemApiKey) {
      window.alert("No active API Key selected");
      return;
    }
    if (window.confirm(`Are you sure you want to delete the file "${filenameToDelete}"?`)) {
      const deleted = await deleteFile(filenameToDelete, systemApiKey);
      if (!deleted) {
        window.alert("Failed to delete file. Please try again later. Try refreshing the page.");
        return;
      }
      setFiles(prev => prev.filter(f => f !== filenameToDelete));
      setSuccess("File deleted successfully!");
      setTimeout(() => {setSuccess("")}, 5000);
    }
  }

  return (
    <div>
      <div className="header-row">
        <h2>{view === "files" ? `Welcome, ${user}` : "API Keys"}</h2>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          {view === "files" ? (
            <>
              <button className="nav-btn" onClick={() => setView("apikeys")}>Manage API Keys</button>
              <button className="logout" onClick={onLogout}>Logout</button>
            </>
          ) : (
            <>
              <button className="nav-btn" onClick={() => setView("files")}>Back to Home</button>
              <button className="info-btn" onClick={() => setShowInfoModal(true)} title="API Reference">ⓘ</button>
            </>
          )}
        </div>
      </div>

      {view === "files" ? (
        <div className="view-container">
          {!systemApiKey ? (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <p style={{ color: "#ef4444", fontWeight: "600", fontSize: "1.1rem", marginBottom: "16px" }}>add an api key first</p>
              <button className="nav-btn" onClick={() => setView("apikeys")}>Go to API Keys</button>
            </div>
          ) : (
            <>
              <h3>Upload & View Files</h3>
              <p style={{ marginBottom: "12px", fontSize: "0.8rem" }}>Upload files and view your uploads.</p>
              
              <div className="filename-row">
                <input className="input" placeholder="File name" value={filename} onChange={(e) => setFilename(e.target.value)}/>
                {fileExt && <span style={{ marginLeft: "8px", paddingBottom: "10px", color: "#6b7280" }}>.{fileExt.toUpperCase()}</span>}
              </div>

              {/* Drag & Drop */}
              <div
                className={`dropzone ${dragActive ? "active" : ""}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => document.getElementById("fileInput").click()}
              >
                {file ? (
                  <>
                    <p><strong>Selected:</strong> {file.name}</p>
                    <span>Click or drop another to replace</span>
                  </>
                ) : (
                  <>
                    <p>Drag & drop your file here</p>
                    <span>or click to browse</span>
                  </>
                )}

                <input id="fileInput" type="file" className="file-input"
                  onChange={(e) => {
                    const chosen = e.target.files[0];
                    if (chosen) {
                      setFile(chosen);
                      setFileExt(chosen.name.split(".").pop());
                      const nameWithoutExt = chosen.name.split(".").slice(0, -1).join(".");
                      if (!filename) setFilename(nameWithoutExt);
                    }
                  }}/>
              </div>

              <button className="btn" onClick={handleUpload}>Upload File</button>
              
              {error && <p className="error" style={{ marginTop: "8px" }}>{error}</p>}
              {success && <p className="success" style={{ marginTop: "8px" }}>{success}</p>}

              <div className="file-section">
                <h3>Your Files</h3>

                {files.length === 0 ? (<p className="no-files">No files available</p>) : 
                  (<ul className="file-list">
                    {files.map((f, i) => {
                      const url = `${ServerURL}/viewuploads/${user}/${f}?apiKey=${systemApiKey}`;

                      return (
                        <li key={i} className="file-item">
                          <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                            <img src={url} alt={f} className="inner-image" onError={(e) => {e.target.style.display = "none";}}/>
                            <div>
                              <a className="file-link" href={url} target="_blank" rel="noopener noreferrer">
                                <strong>{f}</strong>
                              </a>
                              <p style={{ fontSize: "0.8rem", color: "#6b7280" }}>Type: {getFileType(f)}</p>
                            </div>
                            <button className="delete-btn" onClick={() => deleteClicked(f)}>Delete</button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>)
                }
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="view-container">
          <h3>API Keys Management</h3>
          <p style={{ marginBottom: "12px", fontSize: "0.8rem" }}>Generate and revoke API keys to access this account programmatically.</p>
          
          <div className="api-key-form" style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
            <input className="input" style={{ marginBottom: 0 }} placeholder="Key name (e.g. Backup script)" value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)}/>
            <button className="btn" style={{ marginTop: 0, width: "auto", whiteSpace: "nowrap", padding: "10px 14px" }} onClick={handleCreateKey}>Generate</button>
          </div>

          {error && <p className="error" style={{ marginBottom: "8px" }}>{error}</p>}
          {success && <p className="success" style={{ marginBottom: "8px" }}>{success}</p>}

          <div className="api-keys-list" style={{ maxHeight: "320px", overflowY: "auto" }}>
            {apiKeys.length === 0 ? <p className="no-files">No API keys generated</p> : (
              <ul style={{ listStyle: "none", padding: 0 }}>
                {apiKeys.map((k) => {
                  const isRevealed = revealedKeys[k.key];
                  const displayValue = isRevealed ? k.key : maskKey(k.key);
                  return (
                    <li key={k.key} style={{ padding: "10px", border: "1px solid #f1f5f9", borderRadius: "10px", background: "#fdfdfd", marginBottom: "8px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ fontSize: "0.85rem", color: "#334155" }}>{k.name}</strong>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", marginTop: "6px", fontFamily: "monospace", fontSize: "0.8rem", color: "#64748b" }}>
                        <span style={{ wordBreak: "break-all" }}>{displayValue}</span>
                      </div>
                      <div style={{ display: "flex", gap: "8px", marginTop: "8px", justifyContent: "flex-end" }}>
                        <button className="logout" style={{ padding: "4px 8px", fontSize: "0.7rem" }} onClick={() => toggleReveal(k.key)}>{isRevealed ? "Hide" : "Show"}</button>
                        <button className="logout" style={{ padding: "4px 8px", fontSize: "0.7rem" }} onClick={() => handleCopyKey(k.key)}>Copy</button>
                        <button className="logout" style={{ padding: "4px 8px", fontSize: "0.7rem", color: "#ef4444" }} onClick={() => handleDeleteKey(k.key)}>Revoke</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {showInfoModal && (
        <div className="modal-overlay" onClick={() => setShowInfoModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>API Integration Reference</h3>
              <button className="modal-close" onClick={() => setShowInfoModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <p>You can use your API keys to upload, view, or delete files programmatically without the web UI.</p>
              
              <h4>Base URL</h4>
              <pre className="code-block">http://127.0.0.1:3333</pre>

              <h4>Authentication</h4>
              <p>Pass your API key in the request headers:</p>
              <pre className="code-block">x-api-key: YOUR_API_KEY</pre>

              <h4>Endpoints & Actions</h4>
              
              <h5>1. Upload File</h5>
              <p className="endpoint-desc"><span className="method post">POST</span> <code>/upload</code></p>
              <p>Upload a file using multi-part form data.</p>
              <pre className="code-block">
{`curl -X POST http://127.0.0.1:3333/upload \\
  -H "x-api-key: YOUR_API_KEY" \\
  -F "filename=my-image" \\
  -F "image=@/path/to/file.jpg"`}
              </pre>

              <h5>2. Get Files List</h5>
              <p className="endpoint-desc"><span className="method get">GET</span> <code>/getFiles</code></p>
              <p>Retrieve a list of all your uploaded files.</p>
              <pre className="code-block">
{`curl -X GET http://127.0.0.1:3333/getFiles \\
  -H "x-api-key: YOUR_API_KEY"`}
              </pre>

              <h5>3. View File</h5>
              <p className="endpoint-desc"><span className="method get">GET</span> <code>/viewuploads/:username/:filename</code></p>
              <p>Access or view an uploaded file. Can authenticate via the header or the <code>apiKey</code> query parameter.</p>
              <pre className="code-block">
{`http://127.0.0.1:3333/viewuploads/YOUR_USERNAME/filename.jpg?apiKey=YOUR_API_KEY`}
              </pre>

              <h5>4. Delete File</h5>
              <p className="endpoint-desc"><span className="method post">POST</span> <code>/deletefile</code></p>
              <p>Delete an uploaded file. Send the filename in the JSON payload.</p>
              <pre className="code-block">
{`curl -X POST http://127.0.0.1:3333/deletefile \\
  -H "x-api-key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"filename": "my-image.jpg"}'`}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
