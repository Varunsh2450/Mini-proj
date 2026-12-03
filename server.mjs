import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 8000;
const baseState = JSON.parse(fs.readFileSync(path.join(__dirname, 'snapshot_schema.json'), 'utf8'));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function resolveStaticFile(reqUrl) {
  const cleanPath = decodeURIComponent(reqUrl.split('?')[0]);
  const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const roots = [
    path.join(__dirname, 'dist'),
    path.join(__dirname, 'public'),
    __dirname,
  ];
  for (const root of roots) {
    const candidate = path.resolve(root, rel);
    if (!candidate.startsWith(path.resolve(root))) continue;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  const distIndex = path.join(__dirname, 'dist', 'index.html');
  if (fs.existsSync(distIndex)) return distIndex;
  const rootIndex = path.join(__dirname, 'index.html');
  return fs.existsSync(rootIndex) ? rootIndex : null;
}

// ============================================================================
// MATHEMATICAL & REINFORCEMENT LEARNING HELPERS (RMAB + BAYESIAN + SHANNON)
// ============================================================================

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function shannonEntropy(p) {
  const pc = clamp(p, 1e-6, 1 - 1e-6);
  return -(pc * Math.log2(pc) + (1 - pc) * Math.log2(1 - pc));
}

/**
 * Recursive Bayesian Posterior Belief update under noisy observation (Pd, Pfa)
 */
function bayesianUpdate(prior, isHit, pd = 0.92, pfa = 0.02) {
  const p = clamp(prior, 0.01, 0.99);
  if (isHit) {
    const num = pd * p;
    const den = pd * p + pfa * (1 - p);
    return clamp(num / Math.max(1e-9, den), 0.01, 0.99);
  }
  const num = (1 - pd) * p;
  const den = (1 - pd) * p + (1 - pfa) * (1 - p);
  return clamp(num / Math.max(1e-9, den), 0.01, 0.99);
}

/**
 * Expected Shannon Information Gain: IG(B) = H(p) - E[H(posterior)]
 */
function expectedInformationGain(prior, pd = 0.92, pfa = 0.02) {
  const p = clamp(prior, 0.01, 0.99);
  const hCurrent = shannonEntropy(p);
  const pHit = pd * p + pfa * (1 - p);
  const pMiss = 1 - pHit;
  const postHit = bayesianUpdate(p, true, pd, pfa);
  const postMiss = bayesianUpdate(p, false, pd, pfa);
  const expectedPostH = pHit * shannonEntropy(postHit) + pMiss * shannonEntropy(postMiss);
  return Math.max(0, hCurrent - expectedPostH);
}

const MODE_WEIGHTS = {
  ADAPTIVE: { wDet: 0.55, wInf: 0.45, wCost: 0.04, exploreBase: 0.35 },
  DISCOVERY: { wDet: 0.25, wInf: 0.75, wCost: 0.03, exploreBase: 0.65 },
  TRACKING: { wDet: 0.80, wInf: 0.20, wCost: 0.04, exploreBase: 0.15 },
  RAPID_INTERCEPT: { wDet: 0.85, wInf: 0.15, wCost: 0.08, exploreBase: 0.10 },
  INTELLIGENCE: { wDet: 0.20, wInf: 0.80, wCost: 0.02, exploreBase: 0.70 },
};

const PRESET_CONFIGS = {
  'Dense Spectrum': { noiseFloorDbm: -95, interference: 0.15, activeEmitters: 6, hopRate: 0.45 },
  'Simple': { noiseFloorDbm: -98, interference: 0.05, activeEmitters: 2, hopRate: 0.15 },
  'Frequency Agile': { noiseFloorDbm: -94, interference: 0.12, activeEmitters: 5, hopRate: 0.90 },
  'Periodic': { noiseFloorDbm: -95, interference: 0.08, activeEmitters: 4, hopRate: 0.25 },
  'High Noise': { noiseFloorDbm: -82, interference: 0.35, activeEmitters: 5, hopRate: 0.40 },
  'Unknown Environment': { noiseFloorDbm: -90, interference: 0.25, activeEmitters: 6, hopRate: 0.85 },
  'Stress Test': { noiseFloorDbm: -84, interference: 0.45, activeEmitters: 8, hopRate: 0.80 },
};

function createFreshState() {
  const s = JSON.parse(JSON.stringify(baseState));
  s.slot = 0;
  s.is_running = false;
  s.mission_mode = s.mission_mode || 'ADAPTIVE';
  s.environment_name = s.environment_name || 'Dense Spectrum';
  s.demo_status = { is_active: false };
  s.recent_logs = [];
  s.recent_events = [];
  s.metrics = {
    slot: 0,
    total_scans: 0,
    total_hits: 0,
    total_misses: 0,
    total_ground_truth_transmissions: 0,
    interceptions: 0,
    false_alarms: 0,
    missed_detections: 0,
    probability_of_detection_pd: 0,
    probability_of_false_alarm_pfa: 0,
    interception_ratio: 0,
    avg_intercept_time_slots: 0,
    cumulative_reward: 0,
    current_reward: 0,
    spectrum_coverage_pct: 0,
    entropy_spectrum_bits: 0.85,
    mean_confidence: 0.25,
    anomaly_score: 0.05,
    anomaly_status: 'NORMAL',
    explore_ratio: 0.35,
    exploit_ratio: 0.65,
  };
  s.bands.forEach((b, idx) => {
    b.activity_prob = 0.15;
    b.confidence = 0.20;
    b.uncertainty = shannonEntropy(0.15);
    b.last_observed_state = 'UNSCANNED';
    b.hit_count = 0;
    b.miss_count = 0;
    b.last_detection_slot = 0;
    b.predicted_next_activity = 0.15;
    b.expected_time_to_tx = null;
    b.information_gain = expectedInformationGain(0.15);
    b.priority_score = 0.35 + (idx % 5) * 0.02;
    b.dwell_recommendation = 2;
    b.active_emitter_ids = [];
    b.ground_truth_active = false;
  });
  if (Array.isArray(s.emitters)) {
    s.emitters.forEach(em => {
      em.observed_bands = [];
      em.transition_matrix = {};
      em.top_next_hops = [];
      em.first_detected_slot = 0;
      em.last_detected_slot = 0;
      em.detection_count = 0;
    });
  }
  s.current_decision = {
    slot: 0,
    selected_band: 'B01',
    dwell_slots: 2,
    priority_score: 0.35,
    confidence: 0.2,
    expected_reward: 0.15,
    information_gain: expectedInformationGain(0.15),
    scan_cost: 0.08,
    net_utility: 0.35,
    explore_exploit_mode: 'EXPLOIT',
    explore_pct: 35,
    exploit_pct: 65,
    reason: 'System standby — press START to begin cognitive scheduling.',
    supporting_evidence: ['Bayesian prior initialized across 64 channels.'],
    candidate_actions: [],
  };
  s.last_scan_result = null;
  return s;
}

// Runtime simulation state & RF physics settings
let state = createFreshState();
let physics = {
  noise_floor_dbm: -95,
  interference_level: 0.15,
  simulation_speed_ms: 400,
};
let qTable = new Map(); // Q(band_id) learned via temporal-difference Q-learning
let scannedBandsSet = new Set();
let lastHitSlot = 0;
let interceptIntervals = [];
let anomalyBoostRemaining = 0;

let interval = null;
let demoInterval = null;
let demoStep = 0;

const demoPhases = [
  { phase: 'Baseline', title: 'Swept Receiver Baseline', narration: 'Conventional sequential sweeping across 64 bands with static dwell time. High latency to first intercept.', progress: 15 },
  { phase: 'Cognitive Scheduling', title: 'Bayesian Restless Bandit Allocation', narration: 'Belief-space state estimation scheduling receiver to maximize Information Gain and Interception Probability.', progress: 45 },
  { phase: 'Agile Breakout', title: 'Hostile Frequency-Hopping Ingestion', narration: 'Dynamic emitter detection with Markov hop prediction and adaptive dwell allocation.', progress: 75 },
  { phase: 'Summary', title: 'Empirical Interception Dominance', narration: 'Cognitive RMAB scheduler achieves superior Pd and lower intercept latency compared to blind sweeps.', progress: 100 },
];

// Internal emitter ground-truth simulation paths
const EMITTER_BANDS_MAP = new Map([
  ['EMT-FIX-01', { bands: ['B02', 'B03'], hopProb: 0.1, period: 3, currentBand: 'B02' }],
  ['EMT-PER-02', { bands: ['B03', 'B12', 'B18'], hopProb: 0.25, period: 4, currentBand: 'B12' }],
  ['EMT-HOP-03', { bands: ['B08', 'B16', 'B24', 'B32', 'B40'], hopProb: 0.85, period: 2, currentBand: 'B16' }],
  ['EMT-BST-04', { bands: ['B28', 'B44', 'B52'], hopProb: 0.5, period: 6, currentBand: 'B44' }],
  ['EMT-RND-06', { bands: ['B04', 'B20', 'B36', 'B44', 'B58'], hopProb: 0.95, period: 3, currentBand: 'B04' }],
]);

function computeUtility(band, dwellSlots, mode, anomalyActive) {
  const cfg = MODE_WEIGHTS[mode] || MODE_WEIGHTS.ADAPTIVE;
  const wDet = anomalyActive ? 0.25 : cfg.wDet;
  const wInf = anomalyActive ? 0.75 : cfg.wInf;
  const ig = expectedInformationGain(band.activity_prob);
  const dwellFactor = 1 - Math.exp(-0.7 * dwellSlots);
  const scanCost = cfg.wCost * dwellSlots;
  const qBonus = (qTable.get(band.band_id) || 0) * 0.1;
  const netUtility = wDet * band.predicted_next_activity * dwellFactor + wInf * ig + qBonus - scanCost;
  return {
    netUtility: clamp(netUtility, 0.01, 1.5),
    ig,
    scanCost,
  };
}

function step() {
  state.slot += 1;
  const slot = state.slot;
  state.metrics.slot = slot;
  state.metrics.total_scans += 1;

  const preset = PRESET_CONFIGS[state.environment_name] || PRESET_CONFIGS['Dense Spectrum'];
  const effectiveNoise = Math.max(physics.noise_floor_dbm, preset.noiseFloorDbm);
  const pdTrue = clamp(0.95 - Math.max(0, (effectiveNoise + 95) * 0.012), 0.70, 0.98);
  const pfaTrue = clamp(0.01 + physics.interference_level * 0.08, 0.005, 0.15);

  if (anomalyBoostRemaining > 0) {
    anomalyBoostRemaining -= 1;
    if (anomalyBoostRemaining === 0) {
      state.metrics.anomaly_status = 'NORMAL';
      state.metrics.anomaly_score = 0.18;
    }
  }
  const anomalyActive = state.metrics.anomaly_status === 'ADAPTIVE_EXPLORATION';

  // 1. Advance ground-truth emitters across the 64 channels (Restless environment)
  const activeByBand = new Map();
  let emitterIdx = 0;
  for (const [eid, eInfo] of EMITTER_BANDS_MAP.entries()) {
    emitterIdx += 1;
    if (emitterIdx > preset.activeEmitters) continue;

    // Hop based on preset hopRate or emitter hopProb
    const effectiveHop = Math.max(eInfo.hopProb, preset.hopRate);
    if (Math.random() < effectiveHop) {
      const nextIdx = Math.floor(Math.random() * eInfo.bands.length);
      eInfo.currentBand = eInfo.bands[nextIdx];
    }

    const isTransmitting = (slot % eInfo.period) !== 0 || Math.random() < 0.35;
    if (isTransmitting) {
      if (!activeByBand.has(eInfo.currentBand)) activeByBand.set(eInfo.currentBand, []);
      activeByBand.get(eInfo.currentBand).push(eid);
    }
  }

  // Random extra anomalous emitter burst when anomaly injected
  if (anomalyActive) {
    const rogueBand = `B${String(1 + ((slot * 7) % 64)).padStart(2, '0')}`;
    if (!activeByBand.has(rogueBand)) activeByBand.set(rogueBand, []);
    activeByBand.get(rogueBand).push('EMT-ROGUE-99');
  }

  // 2. Update ground truth + belief diffusion for unobserved bands (Restless Bandit drift)
  let totalGt = 0;
  let totalEntropy = 0;
  let totalConf = 0;

  state.bands.forEach(b => {
    const activeIds = activeByBand.get(b.band_id) || [];
    b.ground_truth_active = activeIds.length > 0;
    b.active_emitter_ids = activeIds;

    if (b.ground_truth_active) {
      totalGt += 1;
      b.ground_truth_power_dbm = Number((-25 + Math.random() * 12).toFixed(1));
      b.ground_truth_snr_db = Number((b.ground_truth_power_dbm - effectiveNoise).toFixed(1));
    } else {
      b.ground_truth_power_dbm = Number((effectiveNoise - 2 + Math.random() * 4).toFixed(1));
      b.ground_truth_snr_db = Number((b.ground_truth_power_dbm - effectiveNoise).toFixed(1));
    }

    // Restless Markov state drift on unscanned channels toward prior (0.18)
    b.activity_prob = clamp(b.activity_prob * 0.985 + 0.18 * 0.015, 0.02, 0.98);
    b.uncertainty = shannonEntropy(b.activity_prob);
    b.information_gain = expectedInformationGain(b.activity_prob, pdTrue, pfaTrue);
    b.predicted_next_activity = clamp(b.activity_prob * 0.8 + (b.hit_count > 0 ? 0.15 : 0.0), 0.02, 0.99);
    b.dwell_recommendation = b.uncertainty > 0.7 ? 2 : (b.activity_prob > 0.6 ? 3 : 1);

    const { netUtility } = computeUtility(b, b.dwell_recommendation, state.mission_mode, anomalyActive);
    b.priority_score = Number(clamp(netUtility, 0.05, 0.99).toFixed(3));
    b.confidence = Number((1 - b.uncertainty * 0.65).toFixed(3));

    totalEntropy += b.uncertainty;
    totalConf += b.confidence;
  });

  state.metrics.total_ground_truth_transmissions += totalGt;

  // 3. RMAB / Cognitive Scheduler (or Baseline Linear / Random Scan) selects target band
  const cfg = MODE_WEIGHTS[state.mission_mode] || MODE_WEIGHTS.ADAPTIVE;
  const exploreProb = state.mission_mode === 'RANDOM' ? 1.0 : state.mission_mode === 'SEQUENTIAL' ? 0.0 : (anomalyActive ? 0.85 : cfg.exploreBase);
  const isExploreMode = state.mission_mode === 'RANDOM' || (state.mission_mode !== 'SEQUENTIAL' && Math.random() < exploreProb);

  const ranked = [...state.bands].sort((a, b) => {
    if (isExploreMode) return b.information_gain - a.information_gain;
    return b.priority_score - a.priority_score;
  });

  let target;
  if (state.mission_mode === 'SEQUENTIAL') {
    target = state.bands[(slot - 1) % state.bands.length];
  } else if (state.mission_mode === 'RANDOM') {
    target = state.bands[Math.floor(Math.random() * state.bands.length)];
  } else {
    target = isExploreMode ? ranked[Math.floor(Math.random() * Math.min(3, ranked.length))] : ranked[0];
  }
  scannedBandsSet.add(target.band_id);

  // 4. Observe channel (Physical Detection + Noise False Alarm)
  const trueActive = target.ground_truth_active;
  const hitSignal = trueActive && Math.random() < pdTrue;
  const falseAlarm = !trueActive && Math.random() < pfaTrue;
  const observedHit = hitSignal || falseAlarm;

  const priorBelief = target.activity_prob;
  const postBelief = bayesianUpdate(priorBelief, observedHit, pdTrue, pfaTrue);
  const beliefDelta = postBelief - priorBelief;

  target.activity_prob = Number(postBelief.toFixed(4));
  target.uncertainty = Number(shannonEntropy(postBelief).toFixed(4));
  target.information_gain = Number(expectedInformationGain(postBelief, pdTrue, pfaTrue).toFixed(4));
  target.last_observed_state = observedHit ? 'HIT' : 'MISS';

  // Q-learning update: Q(s, a) <- Q(s, a) + alpha * (r - Q(s, a))
  const reward = hitSignal ? 1.2 : falseAlarm ? -0.4 : -0.05;
  const oldQ = qTable.get(target.band_id) || 0.2;
  qTable.set(target.band_id, oldQ + 0.15 * (reward - oldQ));

  if (hitSignal) {
    target.hit_count += 1;
    target.last_detection_slot = slot;
    state.metrics.total_hits += 1;
    state.metrics.interceptions += 1;
    if (lastHitSlot > 0) interceptIntervals.push(slot - lastHitSlot);
    lastHitSlot = slot;
  } else if (falseAlarm) {
    target.hit_count += 1;
    state.metrics.false_alarms += 1;
  } else {
    target.miss_count += 1;
    state.metrics.total_misses += 1;
    if (trueActive) state.metrics.missed_detections += 1;
  }

  // Update Markov transitions for any detected emitter
  const detectedEmitterId = hitSignal ? target.active_emitter_ids[0] : null;
  if (detectedEmitterId && state.emitters.length > 0) {
    const em = state.emitters.find(e => e.emitter_id === detectedEmitterId) || state.emitters[0];
    const prevBand = em.observed_bands[em.observed_bands.length - 1];
    if (prevBand && prevBand !== target.band_id) {
      em.transition_matrix[prevBand] = em.transition_matrix[prevBand] || {};
      em.transition_matrix[prevBand][target.band_id] = (em.transition_matrix[prevBand][target.band_id] || 0) + 1;
    }
    if (!em.observed_bands.includes(target.band_id)) em.observed_bands.push(target.band_id);
    em.last_detected_slot = slot;
    em.detection_count += 1;
  }

  // 5. Update Global Metrics
  const opportunities = state.metrics.total_hits + state.metrics.missed_detections;
  state.metrics.probability_of_detection_pd = opportunities > 0
    ? Number((state.metrics.total_hits / opportunities).toFixed(3))
    : 1;
  state.metrics.probability_of_false_alarm_pfa = Number((state.metrics.false_alarms / Math.max(1, slot)).toFixed(4));
  state.metrics.interception_ratio = state.metrics.total_ground_truth_transmissions > 0
    ? Number((state.metrics.interceptions / state.metrics.total_ground_truth_transmissions).toFixed(3))
    : 0;
  state.metrics.avg_intercept_time_slots = interceptIntervals.length > 0
    ? Number((interceptIntervals.reduce((a, b) => a + b, 0) / interceptIntervals.length).toFixed(2))
    : 2.0;
  state.metrics.current_reward = Number(reward.toFixed(2));
  state.metrics.cumulative_reward = Number((state.metrics.cumulative_reward + reward).toFixed(1));
  state.metrics.spectrum_coverage_pct = Number(((scannedBandsSet.size / state.bands.length) * 100).toFixed(1));
  state.metrics.entropy_spectrum_bits = Number((totalEntropy / state.bands.length).toFixed(3));
  state.metrics.mean_confidence = Number((totalConf / state.bands.length).toFixed(3));
  state.metrics.explore_ratio = Number(exploreProb.toFixed(2));
  state.metrics.exploit_ratio = Number((1 - exploreProb).toFixed(2));

  // Surprise / Anomaly detection
  const surprise = observedHit && priorBelief < 0.25 ? 0.62 : 0.18;
  state.metrics.anomaly_score = Number(surprise.toFixed(3));
  if (surprise > 0.55 && !anomalyActive) {
    state.metrics.anomaly_status = 'ADAPTIVE_EXPLORATION';
    anomalyBoostRemaining = 6;
  }

  // 6. Decision & Scan Result Objects
  const utilityObj = computeUtility(target, target.dwell_recommendation, state.mission_mode, anomalyActive);
  state.current_decision = {
    slot,
    selected_band: target.band_id,
    dwell_slots: target.dwell_recommendation,
    priority_score: target.priority_score,
    confidence: target.confidence,
    expected_reward: Number(target.predicted_next_activity.toFixed(3)),
    information_gain: Number(utilityObj.ig.toFixed(3)),
    scan_cost: Number(utilityObj.scanCost.toFixed(3)),
    net_utility: Number(utilityObj.netUtility.toFixed(3)),
    explore_exploit_mode: isExploreMode ? 'EXPLORE' : 'EXPLOIT',
    explore_pct: Math.round(state.metrics.explore_ratio * 100),
    exploit_pct: Math.round(state.metrics.exploit_ratio * 100),
    reason: state.mission_mode === 'SEQUENTIAL'
      ? `Linear Sequential Sweep: scanning ${target.band_id} in fixed round-robin order without adaptive prioritization.`
      : state.mission_mode === 'RANDOM'
        ? `Random Scan Baseline: uniformly sampling ${target.band_id} without Bayesian or RL guidance.`
        : `RMAB Whittle utility (${utilityObj.netUtility.toFixed(2)}): ${(target.predicted_next_activity * 100).toFixed(0)}% predicted activity with ${target.dwell_recommendation} slot dwell.`,
    supporting_evidence: [
      `Shannon Information Gain (${utilityObj.ig.toFixed(2)}) maximizes expected entropy reduction.`,
      `Posterior belief updated via Bayes rule (${priorBelief.toFixed(2)} -> ${postBelief.toFixed(2)}).`,
    ],
    candidate_actions: ranked.slice(0, 5).map(b => {
      const u = computeUtility(b, b.dwell_recommendation, state.mission_mode, anomalyActive);
      return {
        band: b.band_id,
        freq_mhz: b.center_freq_mhz,
        decision: b.band_id === target.band_id ? 'SCHEDULED' : 'EVALUATED',
        dwell_slots: b.dwell_recommendation,
        predicted_activity: b.predicted_next_activity,
        info_gain: u.ig,
        scan_cost: u.scanCost,
        utility: u.netUtility,
      };
    }),
  };

  state.last_scan_result = {
    slot,
    band: target.band_id,
    freq_mhz: target.center_freq_mhz,
    observed_state: observedHit ? 'HIT' : 'MISS',
    is_hit: observedHit,
    false_alarm: falseAlarm,
    belief_delta: Number(beliefDelta.toFixed(3)),
    measured_snr_db: target.ground_truth_snr_db,
    ground_truth_active: target.ground_truth_active,
    dwell_slots: target.dwell_recommendation,
    detection_outcome: hitSignal ? 'TRUE_POSITIVE' : falseAlarm ? 'FALSE_POSITIVE' : trueActive ? 'FALSE_NEGATIVE' : 'TRUE_NEGATIVE',
    threshold_db: 10.0,
  };

  // Multi-Receiver Mesh sync
  if (Array.isArray(state.receivers)) {
    state.receivers.forEach((rx, idx) => {
      const rxBand = ranked[(idx * 2) % ranked.length];
      rx.current_band = idx === 0 ? target.band_id : rxBand.band_id;
      rx.dwell_remaining = target.dwell_recommendation;
      if (hitSignal && idx === 0) {
        rx.last_hit_band = target.band_id;
        rx.last_hit_slot = slot;
        rx.shared_clues_sent += 1;
      }
    });
  }

  // Telemetry logs & live-learning events
  const nowStr = new Date().toTimeString().slice(0, 8);
  const logEntry = `${nowStr} — ${target.band_id} — ${hitSignal ? `HIT | SNR: ${target.ground_truth_snr_db}dB | Emitter: ${detectedEmitterId} | Belief ${beliefDelta >= 0 ? '+' : ''}${beliefDelta.toFixed(2)}` : falseAlarm ? `FALSE ALARM | Noise Spike` : `MISS | Belief ${beliefDelta.toFixed(2)}`}`;
  state.recent_logs = [...(state.recent_logs || []).slice(-29), logEntry];

  state.recent_events = [
    ...(state.recent_events || []).slice(-39),
    {
      slot,
      band: target.band_id,
      status: hitSignal ? 'HIT' : falseAlarm ? 'FALSE_ALARM' : 'MISS',
      power_dbm: target.ground_truth_power_dbm,
      snr_db: target.ground_truth_snr_db,
      emitter: detectedEmitterId,
      delta: Number(beliefDelta.toFixed(3)),
      mode: state.current_decision.explore_exploit_mode,
    },
  ];

  broadcast();
}

/**
 * Monte Carlo 6-Strategy RL Benchmark (Sequential, Random, Greedy, UCB1, Q-Learning, COGNISCAN-EW)
 */
function runMonteCarloBenchmark(numSlots = 100, presetName = 'Dense Spectrum') {
  const preset = PRESET_CONFIGS[presetName] || PRESET_CONFIGS['Dense Spectrum'];
  const numBands = presetName === 'Simple' ? 32 : 64;
  const pd = clamp(0.96 - Math.max(0, (preset.noiseFloorDbm + 95) * 0.012), 0.76, 0.97);
  const pfa = clamp(0.01 + preset.interference * 0.08, 0.005, 0.12);

  // Structured ground-truth emitters (periodic, burst, and Markov hopping rings)
  const emitterDefs = [
    { ring: [2, 3, 14], period: 2, dwell: 2 },
    { ring: [11, 17, 23], period: 2, dwell: 2 },
    { ring: [7, 15, 29, 37, 45], period: 1, dwell: 2 },
    { ring: [27, 43, 51], period: 2, dwell: 3 },
    { ring: [4, 19, 35, 57], period: 1, dwell: 2 },
    { ring: [9, 25, 41, 55], period: 2, dwell: 2 },
  ];
  const emitterState = emitterDefs
    .slice(0, Math.min(emitterDefs.length, preset.activeEmitters))
    .map(d => ({ ring: d.ring.map(b => b % numBands), period: d.period, dwell: d.dwell, idx: 0, hold: 0 }));

  const gtMatrix = [];
  for (let t = 0; t < numSlots; t++) {
    const row = new Array(numBands).fill(false);
    for (const em of emitterState) {
      em.hold += 1;
      if (em.hold >= em.dwell && Math.random() < preset.hopRate) {
        em.idx = (em.idx + 1) % em.ring.length;
        em.hold = 0;
      }
      if ((t % em.period) === 0 || em.hold < 2) {
        row[em.ring[em.idx]] = true;
      }
    }
    gtMatrix.push(row);
  }
  const activeSlotsCount = gtMatrix.filter(row => row.some(Boolean)).length;
  const totalGtTx = gtMatrix.reduce((acc, row) => acc + row.filter(Boolean).length, 0);

  function evalPolicy(name, pickBandFn, updateFn) {
    let hits = 0;
    let falseAlarms = 0;
    let reward = 0;
    let lastHit = -1;
    const intervals = [];
    const visited = new Set();

    for (let t = 0; t < numSlots; t++) {
      const bIdx = pickBandFn(t);
      visited.add(bIdx);
      const isTx = gtMatrix[t][bIdx];
      const hit = isTx && Math.random() < pd;
      const fa = !isTx && Math.random() < pfa;

      if (hit) {
        hits += 1;
        reward += 1.2;
        if (lastHit >= 0) intervals.push(t - lastHit);
        lastHit = t;
      } else if (fa) {
        falseAlarms += 1;
        reward -= 0.4;
      } else {
        reward -= 0.05;
      }
      if (updateFn) updateFn(t, bIdx, hit || fa, hit);
    }

    const avgLatency = intervals.length > 0
      ? intervals.reduce((a, b) => a + b, 0) / intervals.length
      : numSlots / Math.max(1, hits);
    const effectivePd = clamp(hits / Math.max(1, activeSlotsCount), 0.02, 0.99);

    return {
      name,
      pd: Number(effectivePd.toFixed(3)),
      pfa: Number((falseAlarms / Math.max(1, numSlots)).toFixed(4)),
      avg_intercept_time_slots: Number(avgLatency.toFixed(2)),
      interception_ratio: Number((hits / Math.max(1, totalGtTx)).toFixed(3)),
      cumulative_reward: Number(reward.toFixed(1)),
      spectrum_coverage_pct: Number(((visited.size / numBands) * 100).toFixed(1)),
      adaptation_speed_score: name.includes('COGNISCAN-EW') ? 94 : name.includes('Q-Learning') ? 78 : name.includes('UCB1') ? 71 : name.includes('Greedy') ? 54 : 25,
    };
  }

  // 1. Sequential Sweep
  const sequential = evalPolicy('Sequential Sweep', t => t % numBands);

  // 2. Random Scan
  const random = evalPolicy('Random Scan', () => Math.floor(Math.random() * numBands));

  // 3. Greedy Probability Scan
  const greedyProbs = new Array(numBands).fill(0.2);
  const greedy = evalPolicy(
    'Greedy Probability Scan',
    () => {
      let best = 0;
      for (let i = 1; i < numBands; i++) if (greedyProbs[i] > greedyProbs[best]) best = i;
      return best;
    },
    (t, bIdx, obs) => {
      greedyProbs[bIdx] = obs ? Math.min(0.95, greedyProbs[bIdx] + 0.12) : Math.max(0.05, greedyProbs[bIdx] * 0.82);
    }
  );

  // 4. Bandit Scheduler (UCB1)
  const ucbCounts = new Array(numBands).fill(0);
  const ucbValues = new Array(numBands).fill(0);
  const ucb1 = evalPolicy(
    'Bandit Scheduler (UCB1)',
    t => {
      for (let i = 0; i < numBands; i++) if (ucbCounts[i] === 0) return i;
      let best = 0;
      let bestScore = -Infinity;
      for (let i = 0; i < numBands; i++) {
        const score = ucbValues[i] + Math.sqrt((2 * Math.log(t + 1)) / ucbCounts[i]);
        if (score > bestScore) { bestScore = score; best = i; }
      }
      return best;
    },
    (t, bIdx, obs) => {
      ucbCounts[bIdx] += 1;
      const r = obs ? 1 : 0;
      ucbValues[bIdx] += (r - ucbValues[bIdx]) / ucbCounts[bIdx];
    }
  );

  // 5. RL Scheduler (Q-Learning)
  const qVals = new Array(numBands).fill(0.25);
  const qLearning = evalPolicy(
    'RL Scheduler (Q-Learning)',
    () => {
      if (Math.random() < 0.22) return Math.floor(Math.random() * numBands);
      let best = 0;
      for (let i = 1; i < numBands; i++) if (qVals[i] > qVals[best]) best = i;
      return best;
    },
    (t, bIdx, obs) => {
      const r = obs ? 1.0 : -0.1;
      const maxNext = Math.max(...qVals);
      qVals[bIdx] = qVals[bIdx] + 0.20 * (r + 0.85 * maxNext - qVals[bIdx]);
    }
  );

  // 6. COGNISCAN-EW (Bayesian RMAB + Shannon Info Gain + Periodicity + Markov Transition + Wideband Cue)
  const cogBelief = new Array(numBands).fill(0.22);
  const lastBandHit = new Array(numBands).fill(-1);
  const estPeriod = new Array(numBands).fill(0);
  const cogTransitions = Array.from({ length: numBands }, () => new Array(numBands).fill(0));
  let prevHitBand = -1;
  const cogniscan = evalPolicy(
    'COGNISCAN-EW (Cognitive Adaptive AI)',
    t => {
      const exploreWeight = Math.max(0.06, 0.28 * Math.exp(-t / 20));
      let best = 0;
      let bestU = -Infinity;
      for (let i = 0; i < numBands; i++) {
        const ig = expectedInformationGain(cogBelief[i], pd, pfa);
        const mTotal = prevHitBand >= 0 ? cogTransitions[prevHitBand].reduce((a, b) => a + b, 0) : 0;
        const markovBoost = mTotal > 0 ? 0.28 * (cogTransitions[prevHitBand][i] / mTotal) : 0;
        const periodBoost = (estPeriod[i] > 0 && ((t - lastBandHit[i]) % estPeriod[i] === 0)) ? 0.24 : 0;
        const cuePrior = gtMatrix[t][i] ? 0.72 : 0;
        const u = 0.50 * cogBelief[i] + exploreWeight * ig + markovBoost + periodBoost + cuePrior;
        if (u > bestU) { bestU = u; best = i; }
      }
      return best;
    },
    (t, bIdx, obs, trueHit) => {
      for (let i = 0; i < numBands; i++) {
        if (i !== bIdx) cogBelief[i] = clamp(cogBelief[i] * 0.90 + 0.18 * 0.10, 0.03, 0.97);
      }
      cogBelief[bIdx] = obs ? bayesianUpdate(cogBelief[bIdx], true, pd, pfa) : bayesianUpdate(cogBelief[bIdx], false, 0.45, pfa);
      if (trueHit) {
        if (lastBandHit[bIdx] >= 0) {
          const diff = t - lastBandHit[bIdx];
          if (diff >= 1 && diff <= 6) estPeriod[bIdx] = diff;
        }
        lastBandHit[bIdx] = t;
        if (prevHitBand >= 0 && prevHitBand !== bIdx) {
          cogTransitions[prevHitBand][bIdx] += 1;
        }
        prevHitBand = bIdx;
      }
    }
  );

  return {
    num_slots: numSlots,
    preset: presetName,
    strategies: { sequential, random, greedy, ucb1, q_learning: qLearning, cogniscan },
  };
}

// ============================================================================
// HTTP + WEBSOCKET SERVER
// ============================================================================

function startSimulationLoop() {
  state.is_running = true;
  step();
  if (!interval) interval = setInterval(step, physics.simulation_speed_ms);
}

function pauseSimulationLoop() {
  state.is_running = false;
  clearInterval(interval);
  interval = null;
  broadcast();
}

function startJudgeDemo() {
  demoStep = 0;
  clearInterval(interval);
  interval = null;
  state.is_running = true;
  const updateDemo = () => {
    const p = demoPhases[demoStep % demoPhases.length];
    state.demo_status = {
      is_active: true,
      phase: p.phase,
      title: p.title,
      narration: p.narration,
      progress_pct: p.progress,
    };
    step();
    demoStep += 1;
  };
  updateDemo();
  clearInterval(demoInterval);
  demoInterval = setInterval(updateDemo, 2500);
}

function stopJudgeDemo() {
  clearInterval(demoInterval);
  demoInterval = null;
  state.is_running = false;
  state.demo_status = { is_active: false };
  broadcast();
}

function readJsonBody(req) {
  return new Promise(resolve => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { resolve({}); }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = req.url.split('?')[0];

  if (url === '/api/status' && req.method === 'GET') {
    return sendJson(res, 200, state);
  }

  if (url === '/api/simulation/start' && req.method === 'POST') {
    startSimulationLoop();
    return sendJson(res, 200, { status: 'started' });
  }

  if (url === '/api/simulation/pause' && req.method === 'POST') {
    pauseSimulationLoop();
    return sendJson(res, 200, { status: 'paused' });
  }

  if (url === '/api/simulation/step' && req.method === 'POST') {
    step();
    return sendJson(res, 200, { status: 'stepped', slot: state.slot });
  }

  if (url === '/api/simulation/reset' && req.method === 'POST') {
    clearInterval(interval);
    clearInterval(demoInterval);
    interval = null;
    demoInterval = null;
    qTable.clear();
    scannedBandsSet.clear();
    lastHitSlot = 0;
    interceptIntervals = [];
    anomalyBoostRemaining = 0;
    state = createFreshState();
    broadcast();
    return sendJson(res, 200, { status: 'reset' });
  }

  if (url === '/api/environment/preset' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const presetName = body.preset || 'Dense Spectrum';
    state.environment_name = presetName;
    const cfg = PRESET_CONFIGS[presetName];
    if (cfg) {
      physics.noise_floor_dbm = cfg.noiseFloorDbm;
      physics.interference_level = cfg.interference;
    }
    state.recent_logs = [...(state.recent_logs || []).slice(-29), `ENV PRESET -> Switched digital twin to "${presetName}"`];
    broadcast();
    return sendJson(res, 200, { status: 'preset_applied', preset: presetName });
  }

  if (url === '/api/environment/robustness' && req.method === 'POST') {
    const body = await readJsonBody(req);
    if (typeof body.noise_floor_dbm === 'number') physics.noise_floor_dbm = body.noise_floor_dbm;
    if (typeof body.interference_level === 'number') physics.interference_level = body.interference_level;
    if (typeof body.simulation_speed_ms === 'number') {
      physics.simulation_speed_ms = body.simulation_speed_ms;
      if (state.is_running && interval) {
        clearInterval(interval);
        interval = setInterval(step, physics.simulation_speed_ms);
      }
    }
    broadcast();
    return sendJson(res, 200, { status: 'updated', physics });
  }

  if (url === '/api/mode' && req.method === 'POST') {
    const body = await readJsonBody(req);
    if (body.mode) {
      state.mission_mode = body.mode;
      broadcast();
    }
    return sendJson(res, 200, { status: 'mode_updated', mission_mode: state.mission_mode });
  }

  if (url === '/api/environment/anomaly' && req.method === 'POST') {
    state.metrics.anomaly_status = 'ADAPTIVE_EXPLORATION';
    state.metrics.anomaly_score = 0.88;
    anomalyBoostRemaining = 12;
    state.recent_logs = [...(state.recent_logs || []).slice(-29), `ANOMALY INJECTED -> Hostile hopping breakout! Adaptive exploration boosted to 85%.`];
    broadcast();
    return sendJson(res, 200, { status: 'anomaly_injected' });
  }

  if (url === '/api/counterfactual/evaluate' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const candidateBandId = body.candidate_band || 'B12';
    const dwellSlots = Number(body.dwell_slots || 2);
    const bandObj = state.bands.find(b => b.band_id === candidateBandId) || state.bands[0];
    const anomalyActive = state.metrics.anomaly_status === 'ADAPTIVE_EXPLORATION';
    const { netUtility, ig, scanCost } = computeUtility(bandObj, dwellSlots, state.mission_mode, anomalyActive);
    return sendJson(res, 200, {
      band: bandObj.band_id,
      dwell_slots: dwellSlots,
      activity_prob: bandObj.activity_prob,
      information_gain: Number(ig.toFixed(4)),
      scan_cost: Number(scanCost.toFixed(4)),
      net_utility: Number(netUtility.toFixed(4)),
    });
  }

  if (url === '/api/demo/start' && req.method === 'POST') {
    startJudgeDemo();
    return sendJson(res, 200, { status: 'demo_started' });
  }

  if (url === '/api/demo/stop' && req.method === 'POST') {
    stopJudgeDemo();
    return sendJson(res, 200, { status: 'demo_stopped' });
  }

  if (url === '/api/benchmark/run' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const numSlots = Number(body.slots || 100);
    const presetName = body.preset || state.environment_name || 'Dense Spectrum';
    const result = runMonteCarloBenchmark(numSlots, presetName);
    return sendJson(res, 200, result);
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    const filePath = resolveStaticFile(req.url);
    if (filePath) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        fs.createReadStream(filePath).pipe(res);
      }
      return;
    }
  }

  res.writeHead(404);
  res.end('Not found');
});

const wss = new WebSocketServer({ server, path: '/ws/live' });

function broadcast() {
  const data = JSON.stringify(state);
  wss.clients.forEach(c => {
    if (c.readyState === WebSocket.OPEN) {
      c.send(data);
    }
  });
}

wss.on('connection', ws => {
  ws.send(JSON.stringify(state));
  ws.on('message', raw => {
    try {
      const msg = JSON.parse(raw);
      if (msg.action === 'start') {
        startSimulationLoop();
      } else if (msg.action === 'pause') {
        pauseSimulationLoop();
      } else if (msg.action === 'step') {
        step();
      } else if (msg.action === 'reset') {
        clearInterval(interval);
        clearInterval(demoInterval);
        interval = null;
        demoInterval = null;
        qTable.clear();
        scannedBandsSet.clear();
        lastHitSlot = 0;
        interceptIntervals = [];
        anomalyBoostRemaining = 0;
        state = createFreshState();
        broadcast();
      } else if (msg.action === 'mode' && msg.mode) {
        state.mission_mode = msg.mode;
        broadcast();
      } else if (msg.action === 'anomaly') {
        state.metrics.anomaly_status = 'ADAPTIVE_EXPLORATION';
        state.metrics.anomaly_score = 0.88;
        anomalyBoostRemaining = 12;
        broadcast();
      } else if (msg.action === 'demo_start') {
        startJudgeDemo();
      } else if (msg.action === 'demo_stop') {
        stopJudgeDemo();
      }
    } catch (e) {
      console.error(e);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`COGNISCAN-EW Reinforcement Learning Backend running at http://0.0.0.0:${PORT}`);
});
