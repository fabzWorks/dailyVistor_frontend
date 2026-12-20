'use client';

import { useState } from "react";

import axios from '@/lib/axios';

import './page.css';

function TestPage() {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleLogin = async () => {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const user = await axios.post('/auth/login', { email: email.trim(), password });
      setResult({ userId: user.userId, name: user.name, email: user.email, role: user.role });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-test-page">
      <div className="login-test-card">
        <h1 className="login-test-title">Login</h1>

        <label className="login-test-label">Email</label>
        <input
          className="login-test-input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
        />

        <label className="login-test-label">Password</label>
        <input
          className="login-test-input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
        />

        <button
          className="login-test-button"
          onClick={handleLogin}
          disabled={loading}
        >
          {loading ? "Login ho raha hai..." : "Login"}
        </button>

        {error && <p className="login-test-error-box">{error}</p>}

        {result && (
          <>
            <p className="login-test-success">Login kamyab</p>
            <pre className="login-test-output">{JSON.stringify(result, null, 2)}</pre>
          </>
        )}
      </div>
    </div>
  );
}

export default TestPage;
