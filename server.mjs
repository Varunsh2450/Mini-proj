import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { calculateMetrics, explorationProbability, transitionPrediction } from './public/metrics.mjs';
import { runMonteCarloBenchmark } from './public/benchmark-core.mjs';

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
    active_band_time_cells: 0,
    active_scanned_band_opportunities: 0,
    inactive_scanned_band_opportunities: 0,
    interceptions: 0,
    false_alarms: 0,
    missed_detections: 0,
    probability_of_detection_pd: 0,
    probability_of_false_alarm_pfa: 0,
    empirical_pd: 0,
    configured_pd: 0,
    empirical_pfa: 0,
    configured_pfa: 0,
    interception_ratio: 0,
    spectrum_activity_interception_ratio: 0,
    total_emitter_episodes: 0,
    captured_emitter_episodes: 0,
    emitter_episode_capture_rate: 0,
    mean_detection_latency_slots: null,
    detection_latency_episode_count: 0,
    avg_intercept_time_slots: null,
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
const DEFAULT_PHYSICS = {
  noise_floor_dbm: -95,
  interference_level: 0.15,
  simulation_speed_ms: 400,
};
let physics = { ...DEFAULT_PHYSICS };
let qTable = new Map(); // Q(band_id) learned via temporal-difference Q-learning
let scannedBandsSet = new Set();
let episodeSequence = 0;
let activeEmitterEpisodes = new Map();
let detectionLatencySum = 0;
let detectionLatencyCount = 0;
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
const INITIAL_EMITTER_BANDS = new Map(
  [...EMITTER_BANDS_MAP].map(([emitterId, emitter]) => [emitterId, emitter.currentBand]),
);

function computeUtility(band, dwellSlots, mode, anomalyActive) {
  const cfg = MODE_WEIGHTS[mode] || MODE_WEIGHTS.ADAPTIVE;
  const wDet = anomalyActive ? 0.25 : cfg.wDet;
  const wInf = anomalyActive ? 0.75 : cfg.wInf;
  const ig = expectedInformationGain(band.activity_prob);
  const dwellFactor = 1 - Math.exp(-0.7 * dwellSlots);
  const scanCost = cfg.wCost * dwellSlots;
  const qBonus = (qTable.get(band.band_id) || 0) * 0.1;
  const transitionScores = (state.emitters || []).map(emitter => {
    const observedBands = emitter.observed_bands || [];
    const lastBand = observedBands[observedBands.length - 1];
    if (!lastBand) return 0;
    const prediction = transitionPrediction(
      emitter.transition_matrix,
      lastBand,
      band.band_id,
      state.bands.length,
    );
    return prediction.probability * prediction.confidence * state.bands.length;
  });
  const learnedTransitionBoost = transitionScores.length > 0
    ? Math.max(...transitionScores) * 0.08
    : 0;
  const netUtility = wDet * band.predicted_next_activity * dwellFactor +
    wInf * ig + qBonus + learnedTransitionBoost - scanCost;
  return {
    netUtility: clamp(netUtility, 0.01, 1.5),
    ig,
    scanCost,
    learnedTransitionBoost,
  };
}

function stepSlot(forcedBandId = null) {
  state.slot += 1;
  const slot = state.slot;
  state.metrics.slot = slot;
  state.metrics.total_scans += 1;

  const preset = PRESET_CONFIGS[state.environment_name] || PRESET_CONFIGS['Dense Spectrum'];
  const effectiveNoise = Math.max(physics.noise_floor_dbm, preset.noiseFloorDbm);
  const pdTrue = clamp(0.95 - Math.max(0, (effectiveNoise + 95) * 0.012), 0.70, 0.98);
  const pfaTrue = clamp(0.01 + physics.interference_level * 0.08, 0.005, 0.15);
  state.metrics.configured_pd = pdTrue;
  state.metrics.configured_pfa = pfaTrue;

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
    if (emitterIdx > preset.activeEmitters) {
      activeEmitterEpisodes.delete(eid);
      continue;
    }

    // Hop based on preset hopRate or emitter hopProb
    const effectiveHop = Math.max(eInfo.hopProb, preset.hopRate);
    if (Math.random() < effectiveHop) {
      const nextIdx = Math.floor(Math.random() * eInfo.bands.length);
      eInfo.currentBand = eInfo.bands[nextIdx];
    }

    const isTransmitting = (slot % eInfo.period) !== 0 || Math.random() < 0.35;
    if (isTransmitting) {
      if (!activeEmitterEpisodes.has(eid)) {
        episodeSequence += 1;
        const episode = { episodeId: `${eid}:${episodeSequence}`, startSlot: slot };
        activeEmitterEpisodes.set(eid, episode);
        state.metrics.total_emitter_episodes += 1;
      }
      if (!activeByBand.has(eInfo.currentBand)) activeByBand.set(eInfo.currentBand, []);
      activeByBand.get(eInfo.currentBand).push(eid);
    } else {
      activeEmitterEpisodes.delete(eid);
    }
  }

  // Random extra anomalous emitter burst when anomaly injected
  if (anomalyActive) {
    if (!activeEmitterEpisodes.has('EMT-ROGUE-99')) {
      episodeSequence += 1;
      activeEmitterEpisodes.set('EMT-ROGUE-99', {
        episodeId: `EMT-ROGUE-99:${episodeSequence}`,
        startSlot: slot,
      });
      state.metrics.total_emitter_episodes += 1;
    }
    const rogueBand = `B${String(1 + ((slot * 7) % 64)).padStart(2, '0')}`;
    if (!activeByBand.has(rogueBand)) activeByBand.set(rogueBand, []);
    activeByBand.get(rogueBand).push('EMT-ROGUE-99');
  } else {
    activeEmitterEpisodes.delete('EMT-ROGUE-99');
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

  state.metrics.active_band_time_cells += totalGt;
  state.metrics.total_ground_truth_transmissions = state.metrics.active_band_time_cells;

  // 3. RMAB / Cognitive Scheduler (or Baseline Linear / Random Scan) selects target band
  const cfg = MODE_WEIGHTS[state.mission_mode] || MODE_WEIGHTS.ADAPTIVE;
  const exploreProb = state.mission_mode === 'RANDOM'
    ? 1.0
    : state.mission_mode === 'SEQUENTIAL'
      ? 0.0
      : explorationProbability(
        anomalyActive ? 0.85 : cfg.exploreBase,
        state.metrics.total_scans,
        scannedBandsSet.size,
        state.bands.length,
      );
  const isExploreMode = state.mission_mode === 'RANDOM' || (state.mission_mode !== 'SEQUENTIAL' && Math.random() < exploreProb);

  const ranked = [...state.bands].sort((a, b) => {
    if (isExploreMode) return b.information_gain - a.information_gain;
    return b.priority_score - a.priority_score;
  });

  let target;
  if (forcedBandId) {
    target = state.bands.find(band => band.band_id === forcedBandId) || state.bands[0];
  } else if (state.mission_mode === 'SEQUENTIAL') {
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
  if (trueActive) state.metrics.active_scanned_band_opportunities += 1;
  else state.metrics.inactive_scanned_band_opportunities += 1;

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
    for (const emitterId of target.active_emitter_ids) {
      const episode = activeEmitterEpisodes.get(emitterId);
      if (episode && !episode.captured) {
        episode.captured = true;
        state.metrics.captured_emitter_episodes += 1;
        const latency = slot - episode.startSlot + 1;
        detectionLatencySum += latency;
        detectionLatencyCount += 1;
      }
    }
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
  Object.assign(state.metrics, calculateMetrics({
    trueDetections: state.metrics.total_hits,
    activeScannedBandOpportunities: state.metrics.active_scanned_band_opportunities,
    falseAlarms: state.metrics.false_alarms,
    inactiveScannedBandOpportunities: state.metrics.inactive_scanned_band_opportunities,
    activeBandTimeCells: state.metrics.active_band_time_cells,
    totalEmitterEpisodes: state.metrics.total_emitter_episodes,
    capturedEmitterEpisodes: state.metrics.captured_emitter_episodes,
    detectionLatencySum,
    detectionLatencyCount,
    configuredPd: pdTrue,
    configuredPfa: pfaTrue,
    scannedBands: scannedBandsSet.size,
    totalBands: state.bands.length,
  }));
  state.metrics.current_reward = Number(reward.toFixed(2));
  state.metrics.cumulative_reward = Number((state.metrics.cumulative_reward + reward).toFixed(1));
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

function step() {
  stepSlot();
  const dwellSlots = Math.max(1, state.current_decision?.dwell_slots || 1);
  const selectedBand = state.current_decision?.selected_band;
  for (let dwellIndex = 1; dwellIndex < dwellSlots; dwellIndex += 1) {
    stepSlot(selectedBand);
  }
  if (state.current_decision) state.current_decision.dwell_slots = dwellSlots;
  if (state.last_scan_result) state.last_scan_result.dwell_slots = dwellSlots;
}

// ============================================================================
// HTTP + WEBSOCKET SERVER
// ============================================================================

function scheduleSimulationStep() {
  if (!state.is_running) return;
  const dwellSlots = Math.max(1, state.current_decision?.dwell_slots || 1);
  interval = setTimeout(() => {
    if (!state.is_running) return;
    try { step(); } catch (err) { console.error('Simulation step error:', err); }
    scheduleSimulationStep();
  }, physics.simulation_speed_ms * dwellSlots);
}

function startSimulationLoop() {
  state.is_running = true;
  try { step(); } catch (err) { console.error('Simulation step error:', err); }
  if (!interval) {
    scheduleSimulationStep();
  }
}

function pauseSimulationLoop() {
  state.is_running = false;
  clearTimeout(interval);
  interval = null;
  broadcast();
}

function startJudgeDemo() {
  demoStep = 0;
  clearTimeout(interval);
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

function resetSimulationState() {
  clearTimeout(interval);
  clearInterval(demoInterval);
  interval = null;
  demoInterval = null;
  demoStep = 0;
  qTable.clear();
  scannedBandsSet.clear();
  episodeSequence = 0;
  activeEmitterEpisodes.clear();
  detectionLatencySum = 0;
  detectionLatencyCount = 0;
  anomalyBoostRemaining = 0;
  physics = { ...DEFAULT_PHYSICS };
  for (const [emitterId, emitter] of EMITTER_BANDS_MAP) {
    emitter.currentBand = INITIAL_EMITTER_BANDS.get(emitterId);
  }
  state = createFreshState();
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
    resetSimulationState();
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
        clearTimeout(interval);
        interval = null;
        scheduleSimulationStep();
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
    const numSlots = body.slots === undefined ? 100 : Number(body.slots);
    const presetName = body.preset || state.environment_name || 'Dense Spectrum';
    const trials = body.trials === undefined ? 20 : Number(body.trials);
    const seed = body.seed === undefined ? 2026 : Number(body.seed);
    let result;
    try {
      result = runMonteCarloBenchmark(numSlots, presetName, { trials, seed });
    } catch (error) {
      if (error instanceof RangeError) return sendJson(res, 400, { error: error.message });
      throw error;
    }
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
      try {
        c.send(data);
      } catch (err) {
        console.error('WebSocket send error:', err?.message || err);
      }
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
        resetSimulationState();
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
