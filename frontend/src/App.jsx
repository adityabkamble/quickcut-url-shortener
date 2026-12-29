import { useEffect, useState } from "react";
const API = import.meta.env.VITE_API_URL ?? "";
const box = { maxWidth: 760, margin: "40px auto", padding: 24, fontFamily: "system-ui", color: "#172033", overflowWrap: "anywhere", boxSizing: "border-box" };
const input = { width: "100%", padding: 12, margin: "6px 0", borderRadius: 8, border: "1px solid #444", background: "#ffffff", color: "#172033", boxSizing: "border-box" };
const btn = { padding: "10px 18px", borderRadius: 8, border: 0, background: "#2f81f7", color: "#fff", cursor: "pointer", marginRight: 8 };
export default function App() {
  const [url, setUrl] = useState(""); const [alias, setAlias] = useState(""); const [days, setDays] = useState("");
  const [result, setResult] = useState(null); const [error, setError] = useState(""); const [stats, setStats] = useState(null);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [token, setToken] = useState(localStorage.getItem("quickcut-token") || "");
  const [user, setUser] = useState(localStorage.getItem("quickcut-user") || ""); const [links, setLinks] = useState([]);
  const authHeaders = token ? { Authorization: "Bearer " + token } : {};
  async function loadLinks() { if (!token) return; const r = await fetch(API + "/api/my/links", { headers: authHeaders }); if (r.ok) setLinks((await r.json()).links || []); }
  useEffect(() => { loadLinks(); }, [token]);
  async function auth(mode) { setError(""); const r = await fetch(API + "/api/auth/" + mode, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }); const d = await r.json(); if (!r.ok) return setError(d.error || "Auth failed"); setToken(d.token); setUser(d.email); localStorage.setItem("quickcut-token", d.token); localStorage.setItem("quickcut-user", d.email); }
  function logout() { setToken(""); setUser(""); setLinks([]); localStorage.removeItem("quickcut-token"); localStorage.removeItem("quickcut-user"); }
  async function shorten(e) { e.preventDefault(); setError(""); const r = await fetch(API + "/api/shorten", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders }, body: JSON.stringify({ url, alias: alias || undefined, expiresInDays: days ? Number(days) : undefined }) }); const d = await r.json(); if (!r.ok) return setError(d.error || "Failed"); setResult(d); loadLinks(); }
  async function loadStats(code) { const r = await fetch(API + "/api/stats/" + code); if (r.ok) setStats(await r.json()); }
  async function remove(code) { await fetch(API + "/api/my/links/" + code, { method: "DELETE", headers: authHeaders }); loadLinks(); }
  return (<main style={box}><h1>⚡ QuickCut</h1><p>Shorten links, set an expiry, share a QR code, and manage your links in a dashboard.</p>
    {error && <p style={{ color: "#ff7b72" }}>{error}</p>}
    <form onSubmit={shorten}><input style={input} placeholder="https://example.com/long-url" value={url} onChange={(e) => setUrl(e.target.value)} required />
    <input style={input} placeholder="Custom alias (optional)" value={alias} onChange={(e) => setAlias(e.target.value)} />
    <input style={input} type="number" min="0" max="365" step="any" placeholder="Expires in days (optional, 0 = immediately)" value={days} onChange={(e) => setDays(e.target.value)} />
    <button style={btn}>Shorten</button></form>
    {result && <section><h2>Your short link</h2><a href={result.shortUrl}>{result.shortUrl}</a>{result.expiresAt && <p>Expires: {new Date(result.expiresAt).toLocaleString()}</p>}<div><img alt="QR code for short link" src={result.qrImageUrl} width="220" height="220" /></div><p><a href={API + "/api/qr/" + result.code} download>Download QR</a> · <button style={btn} onClick={() => loadStats(result.code)}>View stats</button></p></section>}
    {stats && <section><h2>Stats</h2><p>{stats.code}: {stats.clicks} clicks{stats.expired ? " (expired)" : ""}</p></section>}
    <hr /><h2>Dashboard</h2>{user ? <><p>Signed in as {user} <button style={btn} onClick={logout}>Log out</button></p>{links.length === 0 ? <p>No links yet — shorten one while signed in.</p> : <ul>{links.map((l) => <li key={l.code}><a href={l.shortUrl}>{l.shortUrl}</a> → {l.url} · {l.clicks} clicks{l.expiresAt ? " · expires " + new Date(l.expiresAt).toLocaleDateString() : ""} <button style={btn} onClick={() => remove(l.code)}>Delete</button></li>)}</ul>}</> : <><input style={input} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} /><input style={input} type="password" placeholder="Password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} /><button style={btn} onClick={() => auth("login")}>Log in</button><button style={btn} onClick={() => auth("register")}>Register</button><p>Accounts are stored in MongoDB when configured; in in-memory mode they reset on restart.</p></>}
  </main>);
}
