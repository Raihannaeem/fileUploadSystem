import { useState } from "react";
import "./App.css";

// ---- Mock backend helpers (replace with real API calls) ----
const usersDB = {};
const filesDB = {};

function getUser(username) {
  return usersDB[username] || null;
}

function createUser({ username, email, password }) {
  usersDB[username] = { username, email, password };
  filesDB[username] = [];
}

function loginUser(username, password) {
  const user = getUser(username);
  if (!user) return false;
  return user.password === password;
}

function uploadFile(username, file) {
  filesDB[username].push(file.name);
}

// ---- App ----
export default function App() {
  const [page, setPage] = useState("login");
  const [currentUser, setCurrentUser] = useState(null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-6 rounded-2xl shadow w-full max-w-md">
        {!currentUser && page === "login" && (
          <Login onLogin={setCurrentUser} goSignup={() => setPage("signup")} />
        )}

        {!currentUser && page === "signup" && (
          <Signup goLogin={() => setPage("login")} />
        )}

        {currentUser && (
          <Dashboard user={currentUser} onLogout={() => setCurrentUser(null)} />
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
  const [error, setError] = useState("");

  const submit = () => {
    if (getUser(form.username)) {
      setError("Username already exists");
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

    createUser(form);
    goLogin();
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Create Account</h2>

      <input className="input" placeholder="Username" onChange={(e) => setForm({ ...form, username: e.target.value })} />
      <input className="input" placeholder="Email" onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input className="input" type="password" placeholder="Password" onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <input className="input" type="password" placeholder="Confirm Password" onChange={(e) => setForm({ ...form, confirm: e.target.value })} />

      {error && <p className="text-red-500 text-sm">{error}</p>}

      <button className="btn" onClick={submit}>Sign Up</button>
      <button className="text-sm underline" onClick={goLogin}>Back to login</button>
    </div>
  );
}

// ---- Login ----
function Login({ onLogin, goSignup }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    if (!loginUser(username, password)) {
      setError("Invalid credentials");
      return;
    }
    onLogin(username);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Login</h2>

      <input className="input" placeholder="Username" onChange={(e) => setUsername(e.target.value)} />
      <input className="input" type="password" placeholder="Password" onChange={(e) => setPassword(e.target.value)} />

      {error && <p className="text-red-500 text-sm">{error}</p>}

      <button className="btn" onClick={submit}>Login</button>
      <button className="text-sm underline" onClick={goSignup}>Create account</button>
    </div>
  );
}

// ---- Dashboard ----
function Dashboard({ user, onLogout }) {
  const [, setRefresh] = useState(0);
  const files = filesDB[user] || [];

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    uploadFile(user, file);
    setRefresh((r) => r + 1);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">Welcome, {user}</h2>
        <button className="text-sm underline" onClick={onLogout}>Logout</button>
      </div>

      <input type="file" onChange={handleUpload} />

      <div>
        <h3 className="font-medium">Your Files</h3>
        {files.length === 0 ? (
          <p className="text-sm text-gray-500">No files available</p>
        ) : (
          <ul className="list-disc ml-5">
            {files.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ---- Small styles (Tailwind assumed) ----
// input => border p-2 rounded w-full
// btn => bg-black text-white p-2 rounded w-full
