import { useState , useEffect } from "react";
import { getUser, createUser, deleteFile, loginUser, uploadFile, getfiles } from "./functions";
import "./App.css";
const ServerPort = 3333;
const ServerURL = `http://localhost:${ServerPort}`;

export default function App() {
  const [page, setPage] = useState("login");
  const [currentUser, setCurrentUser] = useState(null);
  
  function checkSession() {
    fetch(`${ServerURL}/checksession`, {
      method: "GET",
      credentials: "include"
    }).then(res => res.json())
    .then(data => {
      if (data.success) {
        setCurrentUser(data.user.name);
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
      }
    });
  }

  useEffect(checkSession, []);

  return (
    <div className="container">
      <div className="card">
        {!currentUser && page === "login" && (
          <Login onLogin={checkSession} goSignup={() => setPage("signup")} />
        )}

        {!currentUser && page === "signup" && (
          <Signup goLogin={() => setPage("login")} />
        )}

        {currentUser && (
          <Dashboard user={currentUser} onLogout={LogOut} />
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
    const existingUser = await getUser(form.username, form.email);
    console.log(existingUser)
    if (existingUser.userFound !== false){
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

    await createUser(form);
    setSuccess(true);
    if(success){
      setInterval(() => {
        goLogin();
        setSuccess(false);
      }, 2000);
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
function Dashboard({ user, onLogout }) {
  const [filename, setFilename] = useState("");
  const [file, setFile] = useState(null);
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");
  const [fileExt, setFileExt] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadFiles() {
      const data = await getfiles(user);
      setFiles(data || []);
    }
    loadFiles();
  }, [user]);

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
      if (!filename) setFilename(droppedFile.name);
      setFileExt(droppedFile.name.split(".").pop());
    }
  };

  const handleUpload = async () => {
    setError("");
    if (!file || !filename) return;
    if (files.includes(filename+"." + fileExt)) {
      setError("Filename already exists. Please choose a different name.");
      return;
    }
    else if (filename.includes(".") || filename.includes("/") || filename.includes("\\") || filename.length > 50) {
      setError("Filename is too long or contains invalid characters");
      return;
    }

    await uploadFile(user, file, filename);

    setFiles(prev => [...prev, filename]);
    setFile(null);
    setFilename("");
  };

  const getFileType = (name) => {
    const ext = name.split(".").pop();
    return ext ? ext.toUpperCase() : "UNKNOWN";
  };

  async function deleteClicked(filename) {
    //make popup to confirm deletion
    if (window.confirm(`Are you sure you want to delete the file "${filename}"?`)) {
      const deleted = await deleteFile(filename);
      if (!deleted) {
        window.alert("Failed to delete file. Please try again later. Try refreshing the page.");
        return;
      }
      setFiles(prev => prev.filter(f => f !== filename));
      setSuccess("File deleted successfully!");
      setTimeout(() => {setSuccess("")}, 5000);
    }
  }

  return (
    <div>
      <div className="header-row">
        <h2>Welcome, {user}</h2>
        <button className="logout" onClick={onLogout}>Logout</button>
      </div>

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
              if (!filename) setFilename(chosen.name);
            }
          }}/>
      </div>

      <button className="btn" onClick={handleUpload}>Upload File</button>
      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}
      <div className="file-section">
        <h3>Your Files</h3>

        {files.length === 0 ? (<p className="no-files">No files available</p>) : 
          (<ul className="file-list">
            {files.map((f, i) => {
              const url = `${ServerURL}/viewuploads/${user}/${f}`;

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
    </div>
  );
}
