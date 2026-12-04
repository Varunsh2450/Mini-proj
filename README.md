# COGNISCAN-EW

**Cognitive Adaptive Spectrum Scanning & Intelligent Interception Scheduler**

COGNISCAN-EW is a browser-based research prototype for cognitive spectrum scanning. Its software simulation models 64 RF channels across 2–6 GHz and demonstrates adaptive channel selection using Bayesian belief updates, information gain, and a restless multi-armed bandit (RMAB) scheduler.

> **Simulation only:** The spectrum, emitters, telemetry, and scan results are generated in software. This project does not control RF hardware.

## Website views

The site has six views, available from the left-hand Subsystems menu:

| View | What it contains |
|---|---|
| **Command Overview** | Mission summary, live spectrum scope, mission profiles, and subsystem links |
| **Command Center** | Detection and interception metrics, scan waterfall, active channel and scheduler rationale, 64-band attention grid, emitter profiles, and live log |
| **Spectrum & Emitters** | Searchable, filterable channel map and emitter behavior profiles |
| **Live Learning** | Live scan outcomes, Bayesian belief updates, and telemetry log |
| **Benchmark Arena** | Simulation benchmarks comparing scanning strategies |
| **About** | System architecture, algorithms, and research information |

In the Command Center, use **Start**, **Pause**, **Step**, and **Reset** to control the simulation. The mission-mode selector offers Adaptive, Discovery, Tracking, Rapid Intercept, and Intelligence. You can inject a simulated anomaly, select a band for channel details, and export telemetry as CSV or JSON.

## Simulation metrics and benchmark

- **Empirical Pd** is true detections divided by active band scans; **empirical Pfa** is false alarms divided by inactive band scans.
- **Activity interception ratio** is true detections divided by active band-time cells. Emitter episode capture and mean first-detection latency are tracked separately.
- A selected dwell advances the simulation by that many slots and counts each resulting scan opportunity.
- The six-strategy benchmark uses 20 seeded trials by default, matched scenarios and per-slot detection randomness, and reports means with standard deviations. The API accepts optional `slots`, `trials`, and `seed` values.

## Run locally

Requirements: Node.js and npm.

```powershell
npm install
npm test
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). By default, Vite uses the local simulation server on port `8000`; it starts `server.mjs` if no server is already listening there. The Vite dev server proxies API requests and the live WebSocket connection to that server.

To use the hosted backend instead, set `USE_REMOTE` before starting Vite:

```powershell
$env:USE_REMOTE = "true"
npm run dev
```

In Bash, use `USE_REMOTE=true npm run dev`.

## Build and serve

```powershell
npm run build
npm start
```

`npm start` runs the Node.js server (`server.mjs`), which serves the static site and simulation API. The server listens on port `8000` by default; set `PORT` to change it.

## Technology

- React 19, Vite, Tailwind CSS, and Lucide icons
- Node.js simulation/API server
- WebSocket telemetry at `/ws/live`
- REST endpoints under `/api/`

## Frontend entrypoint note

The root [index.html](./index.html) currently loads the checked-in frontend bundle and stylesheet from `public/assets/`. It does not import `src/main.jsx`, so edits to the React files under `src/` will not affect the current website unless the entrypoint is wired to that source.

For detailed architecture, algorithm notes, view guides, and API details, see [DOCUMENTATION.md](./DOCUMENTATION.md).
