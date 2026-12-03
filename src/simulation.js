// Cognitive Spectrum Scanner Reinforcement Learning Engine
// Implements: Restless Multi-Armed Bandit (RMAB) + Recursive Bayesian Filter +
//             Shannon Information Gain + Q-Learning & Markov Hop Transition Matrix

const NUM_BANDS = 16;
const BAND_FREQS = Array.from({ length: NUM_BANDS }, (_, i) => 400 + i * 50); // 400–1150 MHz

const MODE_WEIGHTS = {
  ADAPTIVE: { wDet: 0.55, wInf: 0.45, wCost: 0.04, exploreBase: 0.35 },
  DISCOVERY: { wDet: 0.25, wInf: 0.75, wCost: 0.03, exploreBase: 0.65 },
  TRACKING: { wDet: 0.80, wInf: 0.20, wCost: 0.04, exploreBase: 0.15 },
  RAPID_INTERCEPT: { wDet: 0.85, wInf: 0.15, wCost: 0.08, exploreBase: 0.10 },
  INTELLIGENCE: { wDet: 0.20, wInf: 0.80, wCost: 0.02, exploreBase: 0.70 },
};

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function randomBetween(a, b) {
  return a + Math.random() * (b - a);
}

/**
 * Binary Shannon Entropy H(p) in bits
 */
function shannonEntropy(p) {
  const pc = clamp(p, 1e-6, 1 - 1e-6);
  return -(pc * Math.log2(pc) + (1 - pc) * Math.log2(1 - pc));
}

/**
 * Recursive Bayesian Posterior Belief Update:
 * P(Active | Hit)  = (Pd * P) / (Pd * P + Pfa * (1 - P))
 * P(Active | Miss) = ((1 - Pd) * P) / ((1 - Pd) * P + (1 - Pfa) * (1 - P))
 */
function bayesianUpdate(prior, observedHit, pd = 0.90, pfa = 0.03) {
  const p = clamp(prior, 0.01, 0.99);
  if (observedHit) {
    const num = pd * p;
    const den = pd * p + pfa * (1 - p);
    return clamp(num / Math.max(1e-9, den), 0.01, 0.99);
  }
  const num = (1 - pd) * p;
  const den = (1 - pd) * p + (1 - pfa) * (1 - p);
  return clamp(num / Math.max(1e-9, den), 0.01, 0.99);
}

/**
 * Expected Shannon Information Gain: IG(Band) = H(Current) - E[H(Posterior)]
 */
function expectedInformationGain(prior, pd = 0.90, pfa = 0.03) {
  const p = clamp(prior, 0.01, 0.99);
  const hCur = shannonEntropy(p);
  const pHit = pd * p + pfa * (1 - p);
  const pMiss = 1 - pHit;
  const postHit = bayesianUpdate(p, true, pd, pfa);
  const postMiss = bayesianUpdate(p, false, pd, pfa);
  return Math.max(0, hCur - (pHit * shannonEntropy(postHit) + pMiss * shannonEntropy(postMiss)));
}

export function createInitialState() {
  const bands = BAND_FREQS.map((freq, idx) => {
    const initProb = 0.18;
    const initEnt = shannonEntropy(initProb);
    const initIg = expectedInformationGain(initProb);
    return {
      band_id: `CH${String(idx + 1).padStart(2, '0')}`,
      center_freq_mhz: freq,
      activity_prob: initProb,
      uncertainty: initEnt,
      priority_score: clamp(0.55 * initProb + 0.45 * initIg, 0.01, 1.0),
      q_value: 0.2,
      hit_count: 0,
      miss_count: 0,
      last_observed_state: 'UNSCANNED',
      last_detection_slot: 0,
      information_gain: initIg,
      dwell_recommendation: 2,
      expected_time_to_tx: null,
      predicted_next_activity: initProb,
      ground_truth_active: false,
      ground_truth_snr_db: randomBetween(-5, 25),
      active_emitter_ids: [],
      scan_history: [],
      // internal restless emitter parameters
      _hop_period: Math.floor(randomBetween(3, 10)),
      _last_hop: 0,
      _is_emitter: Math.random() > 0.45,
      _emitter_id: `E${idx + 1}`,
    };
  });

  return {
    slot: 0,
    running: false,
    missionMode: 'ADAPTIVE',
    anomaly: false,
    bands,
    markov_transitions: {},
    last_hit_band: null,
    current_decision: null,
    last_scan_result: null,
    metrics: {
      total_hits: 0,
      missed_detections: 0,
      false_alarms: 0,
      total_ground_truth_transmissions: 0,
      probability_of_detection_pd: 0,
      probability_of_false_alarm_pfa: 0,
      interception_ratio: 0,
      avg_intercept_time_slots: 0,
      cumulative_reward: 0,
      explore_ratio: 0.35,
      exploit_ratio: 0.65,
    },
    history: [],
    benchmarkResults: null,
    whatIfBandId: null,
  };
}

/**
 * RMAB Whittle Index Utility:
 * U(B_i, d) = w_det * P_pred(B_i) + w_inf * IG(B_i) + alpha * Q(B_i) + MarkovBoost - w_cost * d
 */
function computePriorityScore(band, mode, anomaly, markovTransitions, lastHitBand) {
  const cfg = MODE_WEIGHTS[mode] || MODE_WEIGHTS.ADAPTIVE;
  const wDet = anomaly ? 0.25 : cfg.wDet;
  const wInf = anomaly ? 0.75 : cfg.wInf;

  const ig = expectedInformationGain(band.activity_prob);
  band.information_gain = ig;

  let markovBoost = 0;
  if (lastHitBand && markovTransitions[lastHitBand]) {
    const row = markovTransitions[lastHitBand];
    const total = Object.values(row).reduce((s, c) => s + c, 0);
    if (total > 0 && row[band.band_id]) {
      markovBoost = 0.2 * (row[band.band_id] / total);
    }
  }

  const dwellCost = cfg.wCost * band.dwell_recommendation;
  const qBonus = (band.q_value || 0) * 0.15;
  const utility = wDet * band.predicted_next_activity + wInf * ig + qBonus + markovBoost - dwellCost;
  return clamp(utility, 0.01, 1.0);
}

function selectNextBand(bands, mode, anomaly, markovTransitions, lastHitBand) {
  bands.forEach(b => {
    b.priority_score = computePriorityScore(b, mode, anomaly, markovTransitions, lastHitBand);
  });

  const cfg = MODE_WEIGHTS[mode] || MODE_WEIGHTS.ADAPTIVE;
  const exploreProb = anomaly ? 0.85 : cfg.exploreBase;
  const isExplore = Math.random() < exploreProb;

  if (isExplore) {
    // Active Exploration: choose channel maximizing Shannon Information Gain
    const sortedByIg = [...bands].sort((a, b) => b.information_gain - a.information_gain);
    return { band: sortedByIg[Math.floor(Math.random() * Math.min(3, sortedByIg.length))], isExplore: true };
  }

  // Exploitation: choose channel maximizing RMAB Whittle Utility
  const best = bands.reduce((acc, b) => (b.priority_score > acc.priority_score ? b : acc), bands[0]);
  return { band: best, isExplore: false };
}

function simulateGroundTruth(band, slot, anomaly) {
  if (!band._is_emitter) {
    if (anomaly && Math.random() < 0.2) return { active: true, snr: randomBetween(8, 22) };
    return { active: false, snr: randomBetween(-15, -2) };
  }
  const phase = (slot - band._last_hop) % band._hop_period;
  const active = phase < 2;
  const snr = active ? randomBetween(8, 26) : randomBetween(-15, 0);
  return { active, snr };
}

export function stepSimulation(state) {
  const newState = JSON.parse(JSON.stringify(state));
  newState.slot += 1;
  const slot = newState.slot;

  const pd = 0.90;
  const pfa = 0.03;

  // 1. Ground truth evolution + Restless belief diffusion
  newState.bands.forEach(band => {
    const gt = simulateGroundTruth(band, slot, newState.anomaly);
    band.ground_truth_active = gt.active;
    band.ground_truth_snr_db = gt.snr;
    band.active_emitter_ids = gt.active ? [band._emitter_id] : [];
    if (gt.active) newState.metrics.total_ground_truth_transmissions += 1;

    // Unobserved Restless Markov drift toward prior
    band.activity_prob = clamp(band.activity_prob * 0.985 + 0.18 * 0.015, 0.02, 0.98);
    band.uncertainty = shannonEntropy(band.activity_prob);
    band.information_gain = expectedInformationGain(band.activity_prob, pd, pfa);
    band.predicted_next_activity = band.activity_prob;
    band.dwell_recommendation = Math.round(1 + (1 - band.uncertainty) * 2 + (band.activity_prob > 0.6 ? 1 : 0));
  });

  // 2. RMAB + Information Gain Action Selection
  const { band: targetBand, isExplore } = selectNextBand(
    newState.bands,
    newState.missionMode,
    newState.anomaly,
    newState.markov_transitions,
    newState.last_hit_band
  );

  // 3. Observation & Bayesian Belief Update
  const isActive = targetBand.ground_truth_active;
  const detected = isActive && Math.random() < pd;
  const falseAlarm = !isActive && Math.random() < pfa;
  const observedHit = detected || falseAlarm;
  const result = detected ? 'HIT' : falseAlarm ? 'FALSE_ALARM' : 'MISS';

  const band = newState.bands.find(b => b.band_id === targetBand.band_id);
  band.activity_prob = bayesianUpdate(band.activity_prob, observedHit, pd, pfa);
  band.uncertainty = shannonEntropy(band.activity_prob);
  band.information_gain = expectedInformationGain(band.activity_prob, pd, pfa);
  band.predicted_next_activity = band.activity_prob;
  band.last_observed_state = observedHit ? 'HIT' : 'MISS';

  // Q-Learning Temporal Difference Update: Q <- Q + alpha * (r + gamma * maxQ - Q)
  const reward = detected ? 1.2 : falseAlarm ? -0.4 : -0.05;
  const maxQ = Math.max(...newState.bands.map(b => b.q_value || 0));
  band.q_value = (band.q_value || 0) + 0.15 * (reward + 0.85 * maxQ - (band.q_value || 0));
  newState.metrics.cumulative_reward = (newState.metrics.cumulative_reward || 0) + reward;

  if (detected) {
    band.hit_count += 1;
    band.last_detection_slot = slot;
    newState.metrics.total_hits += 1;
    if (newState.last_hit_band && newState.last_hit_band !== band.band_id) {
      const prev = newState.last_hit_band;
      newState.markov_transitions[prev] = newState.markov_transitions[prev] || {};
      newState.markov_transitions[prev][band.band_id] = (newState.markov_transitions[prev][band.band_id] || 0) + 1;
    }
    newState.last_hit_band = band.band_id;
  } else if (falseAlarm) {
    newState.metrics.false_alarms += 1;
  } else {
    band.miss_count += 1;
    if (isActive) newState.metrics.missed_detections += 1;
  }

  band.expected_time_to_tx = band._is_emitter
    ? Math.max(0, band._hop_period - ((slot - band._last_hop) % band._hop_period))
    : null;
  band.scan_history = [...(band.scan_history || []).slice(-20), { slot, result }];

  // 4. Metrics
  const opportunities = newState.metrics.total_hits + newState.metrics.missed_detections;
  const totalGT = newState.metrics.total_ground_truth_transmissions;
  newState.metrics.probability_of_detection_pd = opportunities > 0 ? newState.metrics.total_hits / opportunities : 0;
  newState.metrics.probability_of_false_alarm_pfa = slot > 0 ? newState.metrics.false_alarms / slot : 0;
  newState.metrics.interception_ratio = totalGT > 0 ? newState.metrics.total_hits / totalGT : 0;
  newState.metrics.avg_intercept_time_slots = newState.metrics.total_hits > 0 ? slot / newState.metrics.total_hits : 0;

  const cfg = MODE_WEIGHTS[newState.missionMode] || MODE_WEIGHTS.ADAPTIVE;
  newState.metrics.explore_ratio = newState.anomaly ? 0.85 : cfg.exploreBase;
  newState.metrics.exploit_ratio = 1 - newState.metrics.explore_ratio;

  newState.current_decision = {
    band_id: band.band_id,
    freq_mhz: band.center_freq_mhz,
    priority: band.priority_score,
    rationale: `${isExplore ? 'EXPLORE (Info Gain)' : 'EXPLOIT (RMAB)'} — ${result}`,
    action: result,
    dwell_slots: band.dwell_recommendation,
  };
  newState.last_scan_result = {
    band_id: band.band_id,
    result,
    snr_db: band.ground_truth_snr_db,
    slot,
  };
  newState.history = [...(newState.history || []).slice(-100), {
    slot,
    band_id: band.band_id,
    result,
    freq: band.center_freq_mhz,
  }];

  return newState;
}

export function runBenchmark() {
  const modes = ['ADAPTIVE', 'DISCOVERY', 'TRACKING', 'RAPID_INTERCEPT', 'INTELLIGENCE'];
  const results = {};

  modes.forEach(mode => {
    let s = createInitialState();
    s.missionMode = mode;
    for (let i = 0; i < 200; i++) {
      s = stepSimulation(s);
    }
    results[mode] = {
      pd: s.metrics.probability_of_detection_pd,
      pfa: s.metrics.probability_of_false_alarm_pfa,
      intercept_ratio: s.metrics.interception_ratio,
      avg_time: s.metrics.avg_intercept_time_slots,
      total_hits: s.metrics.total_hits,
    };
  });

  return results;
}
