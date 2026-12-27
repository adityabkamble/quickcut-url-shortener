import { useEffect, useRef, useState } from "react"

const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:5000' : ''); export default function App() {
  const [url, setUrl] = useState("")
  const [alias, setAlias] = useState("")
  const [result, setResult] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [statsLoading, setStatsLoading] = useState(false)
  const resultRef = useRef(null)

  async function loadStats(code) {
    setStatsLoading(true)
    try {
      const res = await fetch(`${API}/api/stats/${encodeURIComponent(code)}`)
      if (res.ok) setStats(await res.json())
    } catch { /* keep last known stats */ } finally { setStatsLoading(false) }
  }

  useEffect(() => {
    if (!result?.code) return undefined
    const refresh = () => { if (!document.hidden) loadStats(result.code) }
    document.addEventListener("visibilitychange", refresh)
    window.addEventListener("focus", refresh)
    return () => { document.removeEventListener("visibilitychange", refresh); window.removeEventListener("focus", refresh) }
  }, [result?.code])

  useEffect(() => { if (result) resultRef.current?.focus() }, [result])

  async function shorten(e) {
    e.preventDefault()
    setError(""); setCopied(false)
    let parsed
    try { parsed = new URL(url.trim()) } catch { setError("Please paste a valid URL, starting with https:// or http://"); return }
    if (!["http:", "https:"].includes(parsed.protocol)) { setError("Only http:// and https:// links can be shortened."); return }
    const cleanAlias = alias.trim()
    if (cleanAlias && !/^[A-Za-z0-9_-]{3,30}$/.test(cleanAlias)) { setError("Alias must be 3-30 characters: letters, numbers, hyphens or underscores."); return }
    setLoading(true)
    try {
      const res = await fetch(`${API}/api/shorten`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: parsed.href, ...(cleanAlias ? { alias: cleanAlias } : {}) }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.")
      setResult(data); setStats(null); loadStats(data.code)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(result.shortUrl) } catch {
      const input = document.getElementById("short-url")
      input?.select(); document.execCommand("copy")
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  function reset() { setUrl(""); setAlias(""); setResult(null); setStats(null); setError(""); setCopied(false); document.getElementById("long-url")?.focus() }

  return (
    <div className="page">
      <a className="skip" href="#shorten">Skip to the shortener</a>
      <header className="nav"><span className="brand"><span className="mark" aria-hidden="true">✂</span> QuickCut</span><span className="nav-note">Free link shortener</span></header>
      <main className="wrap">
        <section className="hero">
          <p className="eyebrow">Short links, in seconds</p>
          <h1>Make long links<br />easy to share.</h1>
          <p className="sub">Paste a long URL, add a custom alias if you like, and get a short link you can copy anywhere. Every click is counted.</p>
        </section>
        <section className="card" id="shorten" aria-label="Create a short link">
          <form onSubmit={shorten} noValidate>
            <label htmlFor="long-url">Long URL</label>
            <input id="long-url" type="url" inputMode="url" autoComplete="url" placeholder="https://example.com/very/long/url" value={url} onChange={(e) => setUrl(e.target.value)} aria-describedby="url-hint" required />
            <p className="hint" id="url-hint">The full link you want to shorten.</p>
            <label htmlFor="alias">Custom alias <span className="optional">(optional)</span></label>
            <input id="alias" type="text" autoComplete="off" autoCapitalize="none" spellCheck="false" placeholder="Custom alias (optional, 3-30 chars)" value={alias} onChange={(e) => setAlias(e.target.value)} aria-describedby="alias-hint" maxLength={30} />
            <p className="hint" id="alias-hint">3-30 letters, numbers, hyphens or underscores. Leave blank and we will generate one.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" type="submit" disabled={loading} aria-busy={loading}>{loading ? "Shortening…" : "Shorten"}</button>
          </form>
          {result && (
            <div className="result" ref={resultRef} tabIndex="-1" aria-live="polite">
              <p className="success">✓ Your short link:</p>
              <div className="result-row">
                <input id="short-url" readOnly value={result.shortUrl} aria-label="Your short link" onFocus={(e) => e.target.select()} />
                <button type="button" className="copy" onClick={copy}>{copied ? "Copied!" : "Copy"}</button>
              </div>
              <p className="original">Goes to: <span>{result.originalUrl || url}</span></p>
              <div className="stats" aria-label="Click stats">
                <div><strong>{stats ? stats.clicks : "—"}</strong><span>{stats?.clicks === 1 ? "click" : "clicks"} so far</span></div>
                <div><strong>{stats?.clickHistory?.length ? new Date(stats.clickHistory[stats.clickHistory.length-1].at).toLocaleString() : "Not yet"}</strong><span>last clicked</span></div>
                <button type="button" className="ghost" onClick={() => loadStats(result.code)} disabled={statsLoading}>{statsLoading ? "Refreshing…" : "Refresh stats"}</button>
              </div>
              <p className="result-actions"><a href={result.shortUrl} target="_blank" rel="noreferrer">Open short link ↗</a><button type="button" className="linklike" onClick={reset}>Shorten another</button></p>
            </div>
          )}
        </section>
        <ul className="features">
          <li><strong>Custom alias</strong><span>Pick a memorable ending, or let QuickCut generate one.</span></li>
          <li><strong>Click count</strong><span>See how many times your short link has been opened.</span></li>
          <li><strong>Saved links</strong><span>Links are stored in MongoDB, so they keep working.</span></li>
        </ul>
      </main>
      <footer>QuickCut — paste, shorten, share. Built by Aditya Kamble · <a href="https://github.com/adityabkamble/quickcut-url-shortener">Source on GitHub</a></footer>
    </div>
  )
}
