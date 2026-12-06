'use client';

import { useState } from "react";

// Apne backend ka URL yahan set karein.
// Phone/emulator se test karna ho to localhost ki jagah PC ka IP use karein (jaise 192.168.0.103).
const API_BASE = "http://localhost:5298";

function TestPage() {
  const [email, setEmail] = useState("jahanzaib.resident@gmail.com");
  const [password, setPassword] = useState("Password123!");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleLogin = async () => {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      // Response JSON ho ya plain text, dono handle karein
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }

      if (!res.ok) {
        const msg =
          (data && data.message) ||
          (typeof data === "string" && data) ||
          `Login fail hua (${res.status})`;
        throw new Error(msg);
      }

      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Login</h1>

        <label style={styles.label}>Email</label>
        <input
          style={styles.input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
        />

        <label style={styles.label}>Password</label>
        <input
          style={styles.input}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
        />

        <button
          style={{ ...styles.button, opacity: loading ? 0.6 : 1 }}
          onClick={handleLogin}
          disabled={loading}
        >
          {loading ? "Login ho raha hai..." : "Login"}
        </button>

        {error && <p style={styles.errorBox}>{error}</p>}

        {result && (
          <>
            <p style={styles.success}>Login kamyab</p>
            <pre style={styles.output}>{JSON.stringify(result, null, 2)}</pre>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f3f4f6",
    fontFamily: "system-ui, sans-serif",
    padding: 16,
  },
  card: {
    background: "#fff",
    borderRadius: 12,
    padding: 28,
    width: "100%",
    maxWidth: 400,
    boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
    boxSizing: "border-box",
  },
  title: { margin: "0 0 20px", fontSize: 24 },
  label: { display: "block", fontSize: 14, marginBottom: 6, color: "#374151" },
  input: {
    width: "100%",
    padding: "10px 12px",
    marginBottom: 16,
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 15,
    boxSizing: "border-box",
  },
  button: {
    width: "100%",
    padding: "12px 16px",
    border: "none",
    borderRadius: 8,
    background: "#1d4ed8",
    color: "#fff",
    fontSize: 16,
    cursor: "pointer",
  },
  success: { color: "#15803d", fontWeight: 600, marginTop: 16, marginBottom: 0 },
  output: {
    marginTop: 8,
    padding: 12,
    background: "#f3f4f6",
    borderRadius: 8,
    fontSize: 13,
    overflowX: "auto",
  },
  errorBox: {
    marginTop: 16,
    padding: 12,
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: 8,
    fontSize: 14,
  },
};

export default TestPage;
