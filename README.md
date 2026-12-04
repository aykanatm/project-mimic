# Mimic

Mimic is a lightweight, self-hosted HTTP request inspector and mock server for developers
and QA engineers. It simulates API behavior and verifies outgoing requests without an
external service or a fully implemented backend.

All data is stored in a local SQLite database. Mimic is intended for local and
private-internal deployment and does not require authentication.

---

## AI full disclosure
This software is developed with strong assistance from AI coding agents and with humans leading the ideas, testing, and debugging. This is stated openly because it shaped how the project was built. If you are not happy with AI-developed code, this software is not for you.

---

## Features

- **Request capture** — each generated "bin" (a unique endpoint) automatically logs every
  incoming request, including HTTP method, headers, body, query parameters, and timestamp.
- **Response mocking** — configure a fixed mock response per bin (HTTP status code, JSON
  payload, custom headers).
- **File download simulation** — return a binary payload of a configurable size in one of
  two modes:
  - **Buffered** — the full payload is allocated in memory and sent at once (suitable for
    small files).
  - **Streaming** — delivered in 64 KB chunks using chunked transfer, avoiding memory
    exhaustion for large files.
- **Near real-time inspection** — the BinInspector polls for new captured requests every
  3 seconds.
- **Debounced search** — filter bins by description with a 300 ms debounce.
- **Paginated browsing** — browse bins 10 per page with previous/next controls.
- **Self-hosted and private** — deploy locally or on a private internal server; all data
  stays in the local SQLite database.

---

## Technology Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| Runtime | Node.js (TypeScript) | Fast development; excellent JSON handling |
| Framework | Express | Minimal, mature web framework |
| Database | SQLite (`better-sqlite3`) | Zero-config, single-file storage |
| Frontend | React + Tailwind CSS + Vite | Responsive dashboard and UI |
| HTTP client | Axios | Frontend HTTP client |
| Icons | Lucide React | Lightweight icon set |
| Proxy | Nginx | Reverse proxy (SPA + API + capture) |
| Deployment | Docker Compose | One-command startup across environments |

---

## Quick Start (Docker)

### Prerequisites

- Docker (e.g., Docker Desktop) — https://www.docker.com/products/docker-desktop/
- Docker Compose (bundled with Docker CLI; or the standalone `docker-compose`)

### Step 1 — Clone the repository

```bash
git clone <repository-url> mimic
cd mimic
```

Replace `<repository-url>` with the actual repository URL.

### Step 2 — Start the stack

```bash
docker compose up -d
```

If using the standalone Compose binary, use `docker-compose up -d` instead.

The first start builds the backend and frontend images, which can take a few minutes.
Wait for the containers to be up (the proxy waits for the backend and frontend before
exposing port `4000`). To wait for readiness automatically, use:

```bash
docker compose up -d --wait
```

### Step 3 — Verify it is running

Open `http://localhost:4000` in a browser, or verify the API from the command line:

```bash
# List bins (an empty list is normal on first start)
curl http://localhost:4000/api/bins
# Expected: {"data":[],"total":0,"page":1,"limit":10}

# Create a bin
curl -X POST http://localhost:4000/api/bins \
  -H 'Content-Type: application/json' \
  -d '{"description":"My bin"}'
# Expected: {"id":"<uuid>"}

# Send a request to the capture route (use the id returned above)
curl http://localhost:4000/bin/<bin_id>/request
# Expected: {"message":"Success"} with HTTP 200
```

The application is served on port `4000`.

### Step 4 — Stop the stack

```bash
docker compose down
```

Data persists in the `mimic_data` volume across restarts. To remove the data volume as
well, use `docker compose down -v`.

---

## Using Mimic

1. **Create a bin** — click "Create New Bin" on the dashboard, give it a description, and
   optionally configure a mock response (status code, JSON body, headers, or file
   download settings).
2. **Send a request** — copy the sample `curl` command from the bin's action menu
   (Terminal icon), or send any HTTP request to
   `http://localhost:4000/bin/{bin_id}/request`.
3. **Inspect** — click a bin row to open the Inspector. Captured requests are shown with
   method, URL, headers, query parameters, and body; the list refreshes every 3 seconds.
4. **Manage** — use the Settings icon to reconfigure the mock, the Trash icon to delete a
   bin, and the Clear All button inside the Inspector to remove captured requests.

---

## Configuration and Persistence

### Ports

| Service | Port |
| :--- | :--- |
| External (Nginx proxy) | `4000` |
| Backend (internal, container network only) | `3000` |
| Frontend (internal) | `80` |

### Database location

- Default: `<working directory>/data/mimic.db`.
- Override: set the `MIMIC_DB_PATH` environment variable to an absolute path.
- Docker Compose sets `MIMIC_DB_PATH=/usr/src/app/data/mimic.db` and mounts a named volume
  (`mimic_data`) at `/usr/src/app/data`, so data survives container restarts and rebuilds.

### Architecture

- **Backend** (`mimic-backend`) — Express application on internal port `3000`.
- **Frontend** (`mimic-frontend`) — compiled React build served by Nginx with SPA
  `try_files` fallback.
- **Proxy** (`mimic-proxy`) — Nginx entry point on port `4000`, routing `/api/` and
  `/bin/*/request` to the backend and everything else to the frontend.

---

## Local Development (without Docker)

To run the application locally for development:

```bash
# Backend (port 3000)
cd backend
npm ci
npm run dev

# Frontend (port 5173) — in a second terminal
cd frontend
npm ci
npm run dev
```

The Vite dev server proxies `/api` to the backend on `http://localhost:3000`, so the SPA
works in development without the Nginx stack. Open `http://localhost:5173`.

---

## Security and Supply-Chain Management

Mimic follows these practices to reduce the risk of dependency drift and supply-chain
issues:

### Version pinning

- Dependencies in `package.json` are pinned to exact versions (no `^` or `~`).
- Lockfiles (`package-lock.json`) are committed to version control.

### Secure installation

- Dockerfiles use `npm ci` instead of `npm install`, ensuring exact lockfile versions and
  failing on mismatch.

### Runtime security

- Minimal base image (`node:alpine`) reduces the attack surface.
- The backend container drops privileges from root to the `node` user via `su-exec`
  before starting the application (principle of least privilege).

### Controls summary

| Risk | Mitigation | Method |
| :--- | :--- | :--- |
| Malicious update | Exact version pinning | Remove `^` and `~` from `package.json` |
| Dependency drift | Lockfile integrity | Commit lockfile + `npm ci` |
| Known vulnerabilities | Periodic scanning | `npm audit` |
| Container escape | Least privilege | Non-root via `su-exec` + Alpine |

---

## Security Note

Mimic is designed for local development and internal testing. It does not include
authentication by default. Deploy it within a secure network environment.

---

## Troubleshooting

- **`localhost:4000` does not respond** — confirm the containers are running
  (`docker compose ps`) and that the proxy has started; retry after a few seconds, or use
  `docker compose up -d --wait`.
- **`502 Bad Gateway`** — the proxy resolves the backend/frontend via Docker DNS; ensure
  all services are up (`docker compose ps`).
- **Data appears reset after a restart** — confirm the `mimic_data` volume is mounted
  (do not use `docker compose down -v` unless you intend to delete data).
