# QuickCut — URL Shortener

[![CI](https://github.com/adityabkamble/quickcut-url-shortener/actions/workflows/ci.yml/badge.svg)](https://github.com/adityabkamble/quickcut-url-shortener/actions/workflows/ci.yml)

![React](https://img.shields.io/badge/React-61DAFB?style=flat&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=flat&logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat&logo=mongodb&logoColor=white)

QuickCut is a full-stack URL shortener. A React + Vite front end talks to an Express API backed by MongoDB (via Mongoose). Paste a long URL, optionally choose your own alias, and get back a short link that redirects to the original address while recording basic click information.

## Screenshots

![QuickCut on desktop](docs/screenshots/home-desktop.png)

<img src="docs/screenshots/home-mobile.png" alt="QuickCut on mobile" width="320">

Regenerate with `npm run screenshots` (front-end build, Playwright Chromium and MongoDB required).

## Features

- Shorten a URL with a generated 7-character code, or supply a custom alias (3-30 characters: letters, numbers, `-`, `_`)
- Only `http://` and `https://` destinations are accepted
- Redirects record a click each time a short link is followed, storing the timestamp, referrer and user-agent string
- Duplicate-alias and invalid-input handling with clear error messages in the UI
- Per-IP rate limiting on the shorten endpoint (30 requests per minute)
- Helmet security headers and configurable CORS
- Health-check endpoint at `GET /health`

> **Scope note:** click data is stored in MongoDB, but there is no analytics dashboard in the current UI, and links do not expire. Treat this as a portfolio/learning project, not a production link service.

## Tech stack

| Layer | Technology |
| --- | --- |
| Front end | React 19, Vite |
| Back end | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Other | `nanoid` for short codes, `express-rate-limit`, `helmet`, `cors`, `dotenv` |

## Project structure

```text
quickcut-url-shortener/
├── frontend/            # React + Vite app
│   └── src/App.jsx      # Shorten form and result display
└── backend/
    └── src/
        ├── server.js    # Express app, routes and redirect handling
        ├── config/db.js # MongoDB connection
        └── models/Url.js# Mongoose model (code, clicks, timestamps)
```

## API

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns `{ "ok": true }` |
| `POST` | `/api/shorten` | Body: `{ "url": "https://…", "customAlias": "optional" }`. Returns `201` with the short code and URL, `400` for invalid input, or `409` if the alias is taken |
| `GET` | `/:code` | Records a click and redirects (302) to the original URL; `404` JSON if the code is unknown |

Example:

```bash
curl -X POST http://localhost:5000/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/a/very/long/path", "customAlias": "example"}'
```

## Run locally

Prerequisites: Node.js 18+ and a MongoDB instance (local or Atlas).

```bash
git clone https://github.com/adityabkamble/quickcut-url-shortener.git
cd quickcut-url-shortener
```

**Back end** (terminal 1):

```bash
cd backend
npm install
cp .env.example .env   # set MONGODB_URI, and BASE_URL if needed
npm run dev            # or: npm start
```

**Front end** (terminal 2):

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL (usually http://localhost:5173). The front end calls `VITE_API_URL` if set, otherwise `http://localhost:5000`.

### Environment variables

Back end (`backend/.env`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `PORT` | No | API port (default `5000`) |
| `BASE_URL` | No | Public base used to build short URLs (default `http://localhost:5000`) |
| `CORS_ORIGIN` | No | Allowed front-end origin (default `http://localhost:5173`) |

Front end (`frontend/.env`): `VITE_API_URL` — base URL of the API.

## Deployment notes

Deploy the front end as a static Vite build (`npm run build` in `frontend/`) on any static host, and the back end on a Node host with `MONGODB_URI`, `BASE_URL` (your public API domain) and `CORS_ORIGIN` (your front-end domain) set. Short links resolve on the back-end domain, so `BASE_URL` must point there.

## Tests

```bash
docker compose up -d mongo
cd backend && MONGODB_URI=mongodb://127.0.0.1:27017/quickcut_test npm test
```

Covers validation, custom and duplicate aliases, redirects, click recording, stats, generated codes and, with `MONGODB_URI` set, persistence across a full server restart. GitHub Actions runs the suite against a MongoDB service and builds the front end on every push and pull request.

## Possible improvements

- An analytics view over the stored click records
- Optional link expiry and user accounts with link management

## Author

Built by [Aditya Kamble](https://github.com/adityabkamble).
## Live demo

**▶ https://quickcut-adityabkamble.onrender.com/** (Render free tier — first load may take ~50 seconds while the service wakes).

The demo stores links in MongoDB Atlas, so they persist across restarts and sleep. Production requires `MONGODB_URI` and the server refuses to start without it; `GET /health` reports `storage: "mongodb"` and `persistent: true`. Deployment is defined in `render.yaml`; Express serves the built React frontend and the API from one service.


## Auth, cache and analytics
- Optional API-key auth: set API_KEY on the server; POST /api/shorten and GET /api/analytics/:code then require header x-api-key. Unset means open demo mode.
- Redirect lookups use a 60-second in-memory TTL cache (backend/src/features.js).
- GET /api/analytics/:code returns total clicks plus clicks by day and referrer.
- Rate limiting: 30 requests/minute/IP on /api/ (existing middleware).

## Architecture

`React (Vite) client → Express REST API (API-key auth, rate limiting, TTL cache) → MongoDB (links + click events) → redirect handler records clicks and returns 302`

## Differentiator

Backend/API engineering rather than AI: authentication, caching, rate limiting, analytics and database modelling in a full-stack JavaScript app.

## Limitations

- Free-tier hosting can cold-start, so the first request may be slow.
- Analytics are basic click counts; there is no user account system, link expiry UI or abuse/malware scanning.
- The MongoDB integration test is skipped in CI unless `TEST_MONGO_URI` is configured.

## Tests

5 Node tests in `backend/test/api.test.mjs` (one integration test skipped without `TEST_MONGO_URI`), run in CI.
