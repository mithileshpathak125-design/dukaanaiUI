# DukaanAI Desk

A React + TypeScript web app for the existing DukaanAI Spring Boot API. The suggested product name is **DukaanAI Desk**: it keeps the existing DukaanAI brand while making the web workspace easy to distinguish from the backend.

## Requirements

- Node.js 20+
- DukaanAI backend running at `http://localhost:8080` (see the backend repository for its database setup)

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The Vite development server proxies `/api` and `/actuator` to `http://localhost:8080`, avoiding a CORS change to the backend for local development. Set `DUKAANAI_API_PROXY` if your backend listens elsewhere:

```sh
DUKAANAI_API_PROXY=http://localhost:8081 npm run dev
```

To configure a different API origin, copy `.env.example` to `.env` and set `VITE_API_BASE_URL`. A cross-origin production deployment must allow the frontend origin in backend CORS settings; a same-origin reverse proxy is another option.

## Included workflows

- Login and workspace registration using the backend authentication endpoints
- Overview dashboard with current-month sales, purchases, receivables, payables, stock, and recent invoices
- Sales and purchase invoice creation and posting
- Product and customer/supplier management
- Inventory overview and quantity adjustments
- Payment receipts and outgoing payments (recorded as advances)
- Reports and authenticated PDF exports
- PWA install metadata and an offline app shell; API responses are never cached

The app stores the opaque access token and expiry in browser local storage and sends it as a bearer token. Signing out calls the backend logout endpoint and clears the local session.

## Open-source stack

React (MIT), TypeScript (Apache-2.0), Tailwind CSS (MIT), Vite (MIT), vite-plugin-pwa (MIT), and lucide-react (ISC).

## Build

```sh
npm run build
npm run preview
```
