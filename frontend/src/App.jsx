import { useState } from "react";

// Same origin in production (Express serves this build); local API in dev.
const API =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "");

export default function App() {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function shorten(e) {
    e.preventDefault();
    setError("");
    setStats(null);
    setCopied(false);
    try {
      const res = await fetch(`${API}/api/shorten`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, alias: alias.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Something went wrong");
      setResult(data);
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }

  async function loadStats() {
    if (!result) return;
    const res = await fetch(`${API}/api/stats/${result.code}`);
    if (res.ok) setStats(await res.json());
  }

  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 640, margin: "4rem auto", padding: "0 1rem" }}>
      <h1>QuickCut</h1>
      <p>Shorten a long URL, optionally with a custom alias, and track its clicks.</p>
      <form onSubmit={shorten} style={{ display: "grid", gap: 12 }}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/very/long/url" required />
        <input value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Custom alias (optional, 3-30 chars)" />
        <button type="submit">Shorten</button>
      </form>
      {error && <p role="alert" style={{ color: "crimson" }}>{error}</p>}
      {result && (
        <div style={{ marginTop: 24 }}>
          <p>
            Your short link:{" "}
            <a href={result.shortUrl} target="_blank" rel="noreferrer">{result.shortUrl}</a>
          </p>
          <button onClick={() => { navigator.clipboard.writeText(result.shortUrl); setCopied(true); }}>
            {copied ? "Copied!" : "Copy link"}
          </button>{" "}
          <button onClick={loadStats}>View click stats</button>
          {stats && <p>{stats.clicks} click(s) so far.</p>}
        </div>
      )}
      <footer style={{ marginTop: 48, color: "#666", fontSize: 14 }}>
        Built by Aditya Kamble ·{" "}
        <a href="https://github.com/adityabkamble/quickcut-url-shortener">Source on GitHub</a>
      </footer>
    </main>
  );
}
