# QuickCut — URL Shortening Service

Full-stack URL shortener with click analytics, built with React, Node.js,
Express and MongoDB.

## Features
- Create short links with optional custom alias
- URL validation and rate limiting on the API
- Redirect endpoint that records every click
- Analytics: total clicks and recent click history per link
- React frontend to create links and view stats

## Tech stack
React (Vite), Node.js, Express, MongoDB (Mongoose), REST APIs

## Run locally
Backend:
```bash
cd backend
npm install
cp .env.example .env   # set MONGODB_URI
npm start
```
Frontend:
```bash
cd frontend
npm install
npm run dev
```

## API
- `POST /api/shorten` — body `{ "url": "https://example.com", "alias": "optional" }`
- `GET /:code` — redirect to the original URL (counts a click)
- `GET /api/stats/:code` — click analytics for a short code

## Author
Aditya Kamble — B.Tech, IIIT Delhi
