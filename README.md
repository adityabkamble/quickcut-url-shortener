# QuickCut — URL Shortener

[![CI](https://github.com/adityabkamble/quickcut-url-shortener/actions/workflows/ci.yml/badge.svg)](https://github.com/adityabkamble/quickcut-url-shortener/actions/workflows/ci.yml)

Full-stack URL shortener: React + Vite front end, Express API, MongoDB via Mongoose. Shorten links, choose a custom alias and expiry, share a QR code, and manage your links in a JWT-authenticated dashboard with click analytics.

## Live demo
https://quickcut-adityabkamble.onrender.com/ (free tier may take a short time to wake; health: `/api/health`)

## Screenshots
![QuickCut on desktop](docs/screenshots/home-desktop.png)

<img src="docs/screenshots/home-mobile.png" alt="QuickCut on mobile" width="320">

## Features
- Generated 7-character codes or custom aliases (3–30 characters: letters, numbers, `-`, `_`); only `http://`/`https://` destinations
- Optional link expiry in days (blank = no expiry, `0` = expires immediately; expired links return `410`)
- QR code display with same-origin PNG download (`GET /api/qr/:code`)
- JWT register/login, owner-only dashboard listing and deleting your links
- Click analytics: total clicks, referrer and user-agent per click, stats endpoint/UI
- In-memory redirect cache, per-IP rate limiting, Helmet headers, configurable CORS, optional API key for shorten
- Health endpoint `GET /api/health` reporting storage mode

Live-verified 2026-12-29: register/login, custom alias, redirect, stats, QR download, zero-day expiry returning the expired response, dashboard delete, and a 390×844 mobile-viewport pass.

## Tech stack
React 19 + Vite, Node.js + Express 5, MongoDB + Mongoose, `nanoid`, `express-rate-limit`, `helmet`, `cors`, `dotenv`.

## Run locally
```bash
npm install
cp backend/.env.example backend/.env   # set MONGODB_URI, JWT_SECRET, BASE_URL
npm run build
npm start
```
Without `MONGODB_URI` (or if MongoDB is unreachable) the server falls back to in-memory storage, which resets on restart; the live demo uses MongoDB.

## API
| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | `{ status, storage }` |
| `POST` | `/api/auth/register` / `/api/auth/login` | JWT auth |
| `POST` | `/api/shorten` | `{ url, customAlias?, expiresInDays? }` → `201` |
| `GET` | `/:code` | Redirect and record click; `410` if expired, `404` if missing |
| `GET` | `/api/stats/:code` | Click analytics |
| `GET` | `/api/qr/:code` | QR PNG download |
| `GET`/`DELETE` | `/api/links` / `/api/links/:code` | Owner dashboard (JWT) |

## Tests
Node API/unit tests in `backend/test/` covering shortening, aliases, expiry `410`, auth, stats and validation, run in CI.

## Limitations
Portfolio/learning project, not a production link service: free-tier hosting can sleep, analytics are basic (no charts/geo), and there is no email verification or password reset.
