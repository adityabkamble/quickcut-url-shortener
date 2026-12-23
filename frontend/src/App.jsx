import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function App() {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function shorten(e) {
    e.preventDefault();
    setError("");
    const res = await fetch(`${API}/api/shorten`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, alias: alias || undefined }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Something went wrong");
    setResult(data);
  }

  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 560, margin: "4rem auto", padding: 16 }}>
      <h1>QuickCut</h1>
      <p>Shorten a long URL and track its clicks.</p>
      <form onSubmit={shorten}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/very/long/url" required style={{ width: "100%", padding: 10 }} />
        <input value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Custom alias (optional)" style={{ width: "100%", padding: 10, marginTop: 8 }} />
        <button style={{ marginTop: 12, padding: "10px 18px" }}>Shorten</button>
      </form>
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {result && <p>Short link: <a href={result.shortUrl}>{result.shortUrl}</a></p>}
    </main>
  );
}
