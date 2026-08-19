import { useState, useEffect } from "react";
import { createUser, deleteFile, loginUser, uploadFile, getfiles, getApiKeys, createApiKey, deleteApiKey, serverURL } from "./functions";
import "./App.css";

const backEndURL = "http://144.24.100.167:3333"

export default function App() {
  const [page, setPage] = useState("login");
  const [currentUser, setCurrentUser] = useState(null);
  
  async function checkSession() {
    try {
      const res = await fetch(`${serverURL}/checksession`, { credentials: "include" });
      const data = await res.json();
      if (data.success) setCurrentUser(data.user);
    } catch (err) {
      console.error("Session check error:", err);
    }
  }

  async function logOut() {
    try {
      const res = await fetch(`${serverURL}/logout`, { method: "POST", credentials: "include" });
      const data = await res.json();
      if (data.success) setCurrentUser(null);
    } catch (err) {
      console.error("Logout error:", err);
    }
  }

  useEffect(() => { checkSession(); }, []);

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
          <Dashboard user={currentUser} onLogout={logOut} />
        )}
      </div>
    </div>
  );
}

// ---- Signup ----
function Signup({ goLogin }) {
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    if (!form.username.trim() || !form.email.trim() || !form.password || !form.confirm) {
      return setError("All fields are required");
    }
    if (form.password.length < 8) {
      return setError("Password must be at least 8 characters");
    }
    if (form.password !== form.confirm) {
      return setError("Passwords do not match");
    }

    try {
      const res = await createUser(form);
      if (res.ok) {
        setSuccess(true);
        setTimeout(() => { goLogin(); setSuccess(false); }, 2000);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Failed to create account. Please try again.");
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.");
    }
  };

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
      return setError("Invalid credentials");
    }
    onLogin();
  };

  return (
    <div>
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
function Dashboard({ user, onLogout }) {
  const username = typeof user === "object" ? (user?.name || "") : (user || "");
  const [filename, setFilename] = useState("");
  const [file, setFile] = useState(null);
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [accessPin, setAccessPin] = useState("");
  const [revealedPins, setRevealedPins] = useState({});
  const [error, setError] = useState("");
  const [fileExt, setFileExt] = useState("");
  const [success, setSuccess] = useState("");

  const [apiKeys, setApiKeys] = useState([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [revealedKeys, setRevealedKeys] = useState({});
  const [view, setView] = useState("files");
  const [showInfoModal, setShowInfoModal] = useState(false);

  const showMsg = (msg, isErr = false) => {
    if (isErr) { setError(msg); setSuccess(""); }
    else { setSuccess(msg); setError(""); setTimeout(() => setSuccess(""), 4000); }
  };

  async function loadApiKeys() {
    try {
      const data = await getApiKeys();
      if (data.success) setApiKeys(data.keys);
    } catch (err) {
      showMsg("Failed to load API keys.", true);
    }
  }

  async function loadFiles() {
    try {
      const data = await getfiles();
      setFiles(data);
    } catch (err) {
      showMsg("Failed to load files.", true);
    }
  }

  useEffect(() => { loadApiKeys(); }, [user]);
  useEffect(() => { loadFiles(); }, [user]);
  useEffect(() => { setError(""); setSuccess(""); }, [view]);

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

  const formatFileSize = (bytes) => {
    if (!bytes || isNaN(bytes)) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const handleUpload = async () => {
    if (!file || !filename) return;
    const trimmed = filename.trim();
    if (!trimmed) return showMsg("Filename cannot be empty", true);

    if (!isPublic && (!accessPin || accessPin.trim().length !== 4)) {
      return showMsg("Please enter a 4-character PIN for private file protection", true);
    }

    const existingNames = files.map(f => typeof f === "string" ? f : f.storedName);
    if (existingNames.includes(trimmed + "." + fileExt)) {
      return showMsg("Filename already exists. Please choose a different name.", true);
    }
    if (trimmed.includes(".") || trimmed.includes("/") || trimmed.includes("\\") || trimmed.length > 50) {
      return showMsg("Filename is too long or contains invalid characters", true);
    }

    try {
      const res = await uploadFile(file, trimmed, isPublic, accessPin.trim());
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === "success") {
        setFiles(prev => [data.body?.metadata, ...prev]);
        setFile(null);
        setFilename("");
        setFileExt("");
        setAccessPin("");
        setIsPublic(true);
        showMsg("File uploaded successfully!");
      } else {
        showMsg(data.message || "Upload failed", true);
      }
    } catch (err) {
      showMsg("An error occurred during upload. Please try again.", true);
    }
  };

  const handleCreateKey = async () => {
    const name = newKeyName.trim();
    if (!name) return showMsg("API Key name cannot be blank", true);
    if (apiKeys.some(k => k.name.toLowerCase() === name.toLowerCase())) {
      return showMsg("An API Key with this name already exists", true);
    }

    try {
      const res = await createApiKey(name);
      if (res.success) {
        setNewKeyName("");
        loadApiKeys();
        showMsg("New API key generated successfully!");
      } else {
        showMsg(res.message || "Failed to generate API Key", true);
      }
    } catch (err) {
      showMsg("Failed to create API key", true);
    }
  };

  const handleDeleteKey = async (keyString) => {
    if (!window.confirm("Are you sure you want to revoke this API key?")) return;
    try {
      const res = await deleteApiKey(keyString);
      if (res.success) {
        loadApiKeys();
        showMsg("API Key revoked successfully.");
      } else {
        showMsg(res.message || "Failed to revoke API key", true);
      }
    } catch (err) {
      showMsg("Failed to revoke API key", true);
    }
  };

  const handleCopyKey = (keyString) => {
    navigator.clipboard.writeText(keyString);
    showMsg("API Key copied to clipboard!");
  };

  async function deleteClicked(fileItem) {
    const fileId = typeof fileItem === "string" ? fileItem : (fileItem._id || fileItem.storedName);
    const displayName = typeof fileItem === "string" ? fileItem : (fileItem.storedName || fileItem.originalName);
    if (window.confirm(`Are you sure you want to delete the file "${displayName}"?`)) {
      const deleted = await deleteFile(fileId);
      if (deleted) {
        setFiles(prev => prev.filter(f => (typeof f === "string" ? f : (f._id || f.storedName)) !== fileId));
        showMsg("File deleted successfully!");
      } else {
        showMsg("Failed to delete file. Please try again.", true);
      }
    }
  }


  const isUploadDisabled = !file || !filename.trim() || (!isPublic && accessPin.trim().length !== 4);

  return (
    <div>
      <div className="header-row">
        <h2>{view === "files" ? `Welcome, ${username.toLowerCase()}` : "API Keys"}</h2>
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
          <h3>Upload & View Files</h3>
          <p style={{ marginBottom: "12px", fontSize: "0.8rem" }}>Upload files and view your uploads.</p>
          
          <div className="filename-row">
            <input className="input" placeholder="File name" value={filename} onChange={(e) => setFilename(e.target.value)}/>
            {fileExt && <span style={{ marginLeft: "8px", paddingBottom: "10px", color: "#6b7280" }}>.{fileExt.toUpperCase()}</span>}
          </div>

          <div
            className={`dropzone ${dragActive ? "active" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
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

          <div className="access-options">
            <button 
              type="button" 
              className={`access-btn ${!isPublic ? "active" : ""}`}
              onClick={() => setIsPublic(false)}
            >
              🔒 Private
            </button>
            <button 
              type="button" 
              className={`access-btn ${isPublic ? "active" : ""}`}
              onClick={() => setIsPublic(true)}
            >
              🌐 Public
            </button>
          </div>

          {!isPublic && (
            <div className="pin-row">
              <input 
                className="pin-field"
                type="number"
                placeholder="Enter 4-character Access PIN"
                maxLength={4}
                value={accessPin}
                onChange={(e) => setAccessPin(e.target.value)}
              />
            </div>
          )}


          <button className="btn" disabled={isUploadDisabled} onClick={handleUpload}>Upload File</button>

          {error && <p className="error" style={{ marginTop: "8px" }}>{error}</p>}
          {success && <p className="success" style={{ marginTop: "8px" }}>{success}</p>}

          <div className="file-section">
            <h3>Your Files</h3>
            {files.length === 0 ? (<p className="no-files">No files available</p>) : (
              <ul className="file-list">
                {files.map((f, i) => {
                  const fileId = typeof f === "string" ? f : (f._id || f.storedName);
                  const storedName = typeof f === "string" ? f : f.storedName;
                  const originalName = typeof f === "string" ? f : (f.originalName || f.storedName);
                  const fileSize = typeof f === "string" ? null : f.size;
                  const fileIsPublic = typeof f === "string" ? false : Boolean(f.isPublic);
                  const filePin = typeof f === "string" ? null : f.accessPin;
                  const isPinRevealed = Boolean(revealedPins[storedName]);
                  const url = `${serverURL}/viewuploads/${fileId}`;
                  const ext = storedName.split(".").pop().toUpperCase();

                  return (
                    <li key={i} className="file-item">
                      <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                        <img src={url} alt={storedName} className="inner-image" crossOrigin="use-credentials" onError={(e) => {e.target.style.display = "none";}}/>
                        <div style={{ flex: 1, minWidth: 0, paddingRight: "8px" }}>
                          <a className="file-link" href={url} target="_blank" rel="noopener noreferrer">
                            <strong>{storedName}</strong>
                          </a>
                          {originalName && originalName !== storedName && (
                            <p style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Orig: {originalName}</p>
                          )}
                          <div className="file-meta-row">
                            <span>{ext}</span>
                            {fileSize && <span>• {formatFileSize(fileSize)}</span>}
                            <span className={`badge ${fileIsPublic ? "badge-public" : "badge-private"}`}>
                              {fileIsPublic ? "Public" : "Private"}
                            </span>
                            {!fileIsPublic && filePin && (
                              <div className="pin-display-wrapper">
                                <span>PIN: {isPinRevealed ? filePin : "••••"}</span>
                                <button 
                                  type="button" 
                                  className="eye-btn" 
                                  title={isPinRevealed ? "Hide PIN" : "Show PIN"}
                                  onClick={() => setRevealedPins(p => ({ ...p, [storedName]: !p[storedName] }))}
                                >
                                  {isPinRevealed ? "👁️‍🗨️" : "👁️"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        <button className="delete-btn" onClick={() => deleteClicked(f)}>Delete</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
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
                  const displayValue = isRevealed ? k.key : (k.key.slice(0, 7) + "••••••••" + k.key.slice(-4));
                  return (
                    <li key={k.key} style={{ padding: "10px", border: "1px solid #f1f5f9", borderRadius: "10px", background: "#fdfdfd", marginBottom: "8px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ fontSize: "0.85rem", color: "#334155" }}>{k.name}</strong>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", marginTop: "6px", fontFamily: "monospace", fontSize: "0.8rem", color: "#64748b" }}>
                        <span style={{ wordBreak: "break-all" }}>{displayValue}</span>
                      </div>
                      <div style={{ display: "flex", gap: "8px", marginTop: "8px", justifyContent: "flex-end" }}>
                        <button className="logout" style={{ padding: "4px 8px", fontSize: "0.7rem" }} onClick={() => setRevealedKeys(p => ({ ...p, [k.key]: !p[k.key] }))}>{isRevealed ? "Hide" : "Show"}</button>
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
              <pre className="code-block">{backEndURL}</pre>

              <h4>Authentication</h4>
              <p>Pass your API key in the request headers:</p>
              <pre className="code-block">x-api-key: YOUR_API_KEY</pre>

              <h4>Endpoints & Actions</h4>
              
              <h5>1. Upload File</h5>
              <p className="endpoint-desc"><span className="method post">POST</span> <code>/upload</code></p>
              <p>Upload a file using multi-part form data. Set <code>isPublic=true</code> or provide <code>accessPin=1234</code> for private files.</p>
              <pre className="code-block">
{`curl -X POST ${backEndURL}/upload \\
  -H "x-api-key: YOUR_API_KEY" \\
  -F "filename=my-image" \\
  -F "isPublic=false" \\
  -F "accessPin=1234" \\
  -F "image=@/path/to/file.jpg"`}
              </pre>

              <h5>2. Get Files List</h5>
              <p className="endpoint-desc"><span className="method get">GET</span> <code>/getFiles</code></p>
              <p>Retrieve a list of all your uploaded files with their metadata.</p>
              <pre className="code-block">
{`curl -X GET ${backEndURL}/getFiles \\
  -H "x-api-key: YOUR_API_KEY"`}
              </pre>

              <h5>3. View File</h5>
              <p className="endpoint-desc"><span className="method get">GET</span> <code>/viewuploads/:fileId</code></p>
              <p>Access an uploaded file using its unique file ID. If public, no auth needed. If private, authenticate via Session, API Key (<code>?apiKey=</code>), or PIN (<code>?pin=1234</code>).</p>
              <pre className="code-block">
{backEndURL+`/viewuploads/file_12345678?pin=1234`}
              </pre>

              <h5>4. Delete File</h5>
              <p className="endpoint-desc"><span className="method post">POST</span> <code>/deletefile</code></p>
              <p>Delete an uploaded file. Send the unique file ID in the JSON payload.</p>
              <pre className="code-block">
{`curl -X POST ${backEndURL}/deletefile \\
  -H "x-api-key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"fileId": "file_12345678"}'`}
              </pre>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
