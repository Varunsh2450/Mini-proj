# COGNISCAN-EW

> **Cognitive Adaptive Spectrum Scanning & Intelligent Interception Scheduler**
> Exact 1:1 Recreation of [cogniscan-ew.onrender.com](https://cogniscan-ew.onrender.com/)

---

## 🛰️ Overview

**COGNISCAN-EW** is a cognitive electronic warfare and radar spectrum monitoring platform. Rather than blindly sweeping frequency bands, it uses a **Restless Multi-Armed Bandit (RMAB)** and **Bayesian Beta-Bernoulli** belief state to dynamically schedule the receiver's center frequency and dwell time.

### 🌟 All 12 Operational Tabs Included:
1. **Command Center**: Real-time KPI deck (Pd, Pfa, Interception Ratio, Avg Intercept Slots, Explore/Exploit balance, Ground truth feed).
2. **Spectrum Intelligence**: Interactive 64-channel spectrum heatmap, activity probability distributions, and scan waterfall.
3. **Emitter Intelligence**: Detailed transmitter state-space models, agile hopping transition matrices, SNR, and tracking.
4. **Cognitive Scheduler**: Multi-objective utility breakdown (Information Gain vs. Interception Probability vs. Dwell Cost).
5. **Simulation Lab**: Multi-preset RF simulation environment (Dense Spectrum, Radar Agility, Covert Burst).
6. **Multi-Receiver**: Coordinated dual-receiver antenna diversity scheduling.
7. **What-If Lab**: Counterfactual evaluator ("What if we scanned Band X under different modes?").
8. **Live Learning**: Real-time Bayesian posterior belief convergence graphs.
9. **Benchmark Arena**: Head-to-head empirical comparison across 5 scheduling modes.
10. **Unseen Environment**: Zero-shot generalization tests against hostile hopping breakouts.
11. **Analytics**: Cumulative ROC curves, entropy reduction curves, and regret metrics.
12. **Architecture & Tech**: Mathematical formulation, technology stack disclosure, and academic disclosures.

---

## 🚀 How to Run

### Mode 1: Live Mode (Connected to Cloud Backend)
Runs the frontend locally while streaming live telemetry and executing actions against the cloud simulation engine:
```bash
npm run dev
```
Open **[http://localhost:5173/](http://localhost:5173/)** in your browser.

---

### Mode 2: Offline Mode (Local Simulation Engine)
If you are presenting offline without internet access:
```bash
# Terminal 1: Start local backend
npm run server

# Terminal 2: Start frontend in offline mode
$env:USE_LOCAL="true"; npm run dev
```

---

## 🛠️ Tech Stack
- **Frontend**: React 18/19, Tailwind CSS, Lucide Icons, Vite
- **Streaming**: WebSockets (`/ws/live` streaming 64-channel telemetry)
- **Backend / Telemetry**: FastAPI / Node.js state-machine simulator
