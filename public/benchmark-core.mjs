import { calculateMetrics, transitionPrediction } from './metrics.mjs';

export const BENCHMARK_PRESETS = {
  'Dense Spectrum': { noiseFloorDbm: -95, interference: 0.15, activeEmitters: 6, hopRate: 0.45 },
  Simple: { noiseFloorDbm: -98, interference: 0.05, activeEmitters: 2, hopRate: 0.15 },
  'Frequency Agile': { noiseFloorDbm: -94, interference: 0.12, activeEmitters: 5, hopRate: 0.9 },
  Periodic: { noiseFloorDbm: -95, interference: 0.08, activeEmitters: 4, hopRate: 0.25 },
  'Periodic Radar': { noiseFloorDbm: -95, interference: 0.08, activeEmitters: 4, hopRate: 0.25 },
  'High Noise': { noiseFloorDbm: -82, interference: 0.35, activeEmitters: 5, hopRate: 0.4 },
  'Unknown Environment': { noiseFloorDbm: -90, interference: 0.25, activeEmitters: 6, hopRate: 0.85 },
  'Stress Test': { noiseFloorDbm: -84, interference: 0.45, activeEmitters: 8, hopRate: 0.8 },
};

const EMITTERS = [
  { ring: [2, 3, 14], period: 7, activeSlots: 2, silentSlots: 3, hopRate: 0.1 },
  { ring: [11, 17, 23], period: 9, activeSlots: 2, silentSlots: 4, hopRate: 0.25 },
  { ring: [7, 15, 29, 37, 45], period: 5, activeSlots: 2, silentSlots: 2, hopRate: 0.85 },
  { ring: [27, 43, 51], period: 11, activeSlots: 3, silentSlots: 4, hopRate: 0.5 },
  { ring: [4, 19, 35, 57], period: 6, activeSlots: 2, silentSlots: 3, hopRate: 0.95 },
  { ring: [9, 25, 41, 55], period: 8, activeSlots: 2, silentSlots: 3, hopRate: 0.2 },
  { ring: [5, 21, 33, 49], period: 10, activeSlots: 3, silentSlots: 4, hopRate: 0.6 },
  { ring: [1, 13, 31, 47, 63], period: 7, activeSlots: 1, silentSlots: 3, hopRate: 0.75 },
];

const STRATEGIES = [
  ['sequential', 'Sequential Sweep'],
  ['random', 'Random Scan'],
  ['greedy', 'Greedy Probability Scan'],
  ['ucb1', 'Bandit Scheduler (UCB1)'],
  ['q_learning', 'RL Scheduler (Q-Learning)'],
  ['cogniscan', 'COGNISCAN-EW (Cognitive Adaptive AI)'],
];

function makeRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deriveSeed(seed, trial, stream) {
  return (seed + Math.imul(trial + 1, 0x9e3779b1) + Math.imul(stream + 1, 0x85ebca6b)) >>> 0;
}

function entropy(probability) {
  const p = Math.min(0.99, Math.max(0.01, probability));
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

function bayesianUpdate(prior, detected, pd, pfa) {
  const p = Math.min(0.99, Math.max(0.01, prior));
  const numerator = detected ? pd * p : (1 - pd) * p;
  const denominator = detected
    ? pd * p + pfa * (1 - p)
    : (1 - pd) * p + (1 - pfa) * (1 - p);
  return Math.min(0.99, Math.max(0.01, numerator / Math.max(1e-12, denominator)));
}

function expectedInformationGain(prior, pd, pfa) {
  const p = Math.min(0.99, Math.max(0.01, prior));
  const pDetected = pd * p + pfa * (1 - p);
  const posteriorOnDetection = bayesianUpdate(p, true, pd, pfa);
  const posteriorOnMiss = bayesianUpdate(p, false, pd, pfa);
  return Math.max(
    0,
    entropy(p) -
      pDetected * entropy(posteriorOnDetection) -
      (1 - pDetected) * entropy(posteriorOnMiss),
  );
}

function fingerprint(frames) {
  let hash = 2166136261;
  for (const frame of frames) {
    for (let band = 0; band < frame.episodesByBand.length; band += 1) {
      for (const episode of frame.episodesByBand[band]) {
        const text = `${band}:${episode.episodeId}:${episode.startSlot}|`;
        for (let i = 0; i < text.length; i += 1) {
          hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
        }
      }
    }
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createBenchmarkScenario({
  slots = 100,
  preset = 'Dense Spectrum',
  seed = 2026,
} = {}) {
  if (!Number.isInteger(slots) || slots < 1 || slots > 1000) {
    throw new RangeError('Benchmark slots must be an integer from 1 to 1000.');
  }
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('Benchmark seed must be an unsigned 32-bit integer.');
  }

  const config = BENCHMARK_PRESETS[preset] || BENCHMARK_PRESETS['Dense Spectrum'];
  const pd = Math.min(0.97, Math.max(0.76, 0.96 - Math.max(0, (config.noiseFloorDbm + 95) * 0.012)));
  const pfa = Math.min(0.12, Math.max(0.005, 0.01 + config.interference * 0.08));
  const random = makeRandom(deriveSeed(seed, 0, 0));
  const detectionRandom = makeRandom(deriveSeed(seed, 0, 1));
  const falseAlarmRandom = makeRandom(deriveSeed(seed, 0, 2));
  const emitterStates = EMITTERS.slice(0, config.activeEmitters).map(definition => ({
    ...definition,
    index: 0,
    phase: Math.floor(random() * (definition.activeSlots + definition.silentSlots)),
    previousActive: false,
    activeEpisodeId: null,
    episodeStartSlot: null,
  }));
  const frames = [];
  let totalEmitterEpisodes = 0;
  let activeBandTimeCells = 0;

  for (let slot = 0; slot < slots; slot += 1) {
    const episodesByBand = Array.from({ length: 64 }, () => []);
    for (const emitter of emitterStates) {
      if (slot > 0 && random() < Math.max(config.hopRate, emitter.hopRate)) {
        emitter.index = (emitter.index + 1) % emitter.ring.length;
      }
      const cycle = emitter.activeSlots + emitter.silentSlots;
      const isActive = ((slot + emitter.phase) % cycle) < emitter.activeSlots;

      if (!isActive) {
        emitter.previousActive = false;
        emitter.activeEpisodeId = null;
        emitter.episodeStartSlot = null;
        continue;
      }

      if (!emitter.previousActive) {
        totalEmitterEpisodes += 1;
        emitter.activeEpisodeId = `${emitterStates.indexOf(emitter) + 1}:${totalEmitterEpisodes}`;
        emitter.episodeStartSlot = slot;
      }
      emitter.previousActive = true;
      const bandIndex = emitter.ring[emitter.index] % 64;
      episodesByBand[bandIndex].push({
        episodeId: emitter.activeEpisodeId,
        emitterIndex: emitterStates.indexOf(emitter),
        startSlot: emitter.episodeStartSlot,
      });
    }

    activeBandTimeCells += episodesByBand.reduce((sum, episodes) => sum + (episodes.length > 0 ? 1 : 0), 0);
    frames.push({ episodesByBand });
  }

  return {
    slots,
    numBands: 64,
    preset,
    seed,
    pd,
    pfa,
    frames,
    activeBandTimeCells,
    totalEmitterEpisodes,
    detectionDraws: Array.from({ length: slots }, detectionRandom),
    falseAlarmDraws: Array.from({ length: slots }, falseAlarmRandom),
    fingerprint: fingerprint(frames),
  };
}

function chooseBest(values) {
  let bestIndex = 0;
  for (let index = 1; index < values.length; index += 1) {
    if (values[index] > values[bestIndex]) bestIndex = index;
  }
  return bestIndex;
}

function createPolicy(key, numBands, seed, pd, pfa, totalSlots) {
  const random = makeRandom(seed);
  const beliefs = new Array(numBands).fill(0.18);
  const greedyScores = new Array(numBands).fill(0.18);
  const ucbCounts = new Array(numBands).fill(0);
  const ucbValues = new Array(numBands).fill(0);
  const qValues = new Array(numBands).fill(0.1);
  const transitionCounts = {};
  const observedBands = new Set();
  let previousDetectionBand = null;
  let scans = 0;

  function chooseCognitiveBand() {
    const informationGain = beliefs.map(value => expectedInformationGain(value, pd, pfa));
    const explorationReadiness = Math.min(1, observedBands.size / numBands) *
      Math.min(1, scans / (numBands * 2));
    const exploreProbability = 0.35 * (1 - 0.75 * explorationReadiness);
    const explorationRank = [...Array(numBands).keys()]
      .sort((a, b) => informationGain[b] - informationGain[a]);

    if (random() < exploreProbability) {
      return explorationRank[Math.floor(random() * Math.min(3, numBands))];
    }

    const scores = beliefs.map((belief, index) => {
      const transition = previousDetectionBand === null
        ? { probability: 0, confidence: 0 }
        : transitionPrediction(transitionCounts, String(previousDetectionBand), String(index), numBands);
      const transitionBoost = 0.3 * transition.confidence * transition.probability * numBands;
      return 0.55 * belief + 0.45 * informationGain[index] + transitionBoost;
    });
    return chooseBest(scores);
  }

  return {
    choose(slot) {
      if (key === 'sequential') return slot % numBands;
      if (key === 'random') return Math.floor(random() * numBands);
      if (key === 'greedy') return chooseBest(greedyScores);
      if (key === 'ucb1') {
        const unvisited = ucbCounts.findIndex(count => count === 0);
        if (unvisited >= 0) return unvisited;
        return chooseBest(ucbValues.map((value, index) =>
          value + Math.sqrt((2 * Math.log(slot + 1)) / ucbCounts[index]),
        ));
      }
      if (key === 'q_learning') {
        return random() < 0.22 ? Math.floor(random() * numBands) : chooseBest(qValues);
      }
      return chooseCognitiveBand();
    },
    observe(bandIndex, detected) {
      scans += 1;
      observedBands.add(bandIndex);
      const positiveObservation = Boolean(detected);
      if (key === 'greedy') {
        greedyScores[bandIndex] = bayesianUpdate(greedyScores[bandIndex], positiveObservation, pd, pfa);
      } else if (key === 'ucb1') {
        ucbCounts[bandIndex] += 1;
        const reward = positiveObservation ? 1 : 0;
        ucbValues[bandIndex] += (reward - ucbValues[bandIndex]) / ucbCounts[bandIndex];
      } else if (key === 'q_learning') {
        const maxNext = Math.max(...qValues);
        const reward = positiveObservation ? 1 : -0.1;
        qValues[bandIndex] += 0.2 * (reward + 0.85 * maxNext - qValues[bandIndex]);
      } else if (key === 'cogniscan') {
        for (let index = 0; index < numBands; index += 1) {
          if (index !== bandIndex) beliefs[index] = beliefs[index] * 0.9 + 0.18 * 0.1;
        }
        beliefs[bandIndex] = bayesianUpdate(beliefs[bandIndex], positiveObservation, pd, pfa);

        if (positiveObservation) {
          if (previousDetectionBand !== null && previousDetectionBand !== bandIndex) {
            const from = String(previousDetectionBand);
            transitionCounts[from] ||= {};
            transitionCounts[from][String(bandIndex)] = (transitionCounts[from][String(bandIndex)] || 0) + 1;
          }
          previousDetectionBand = bandIndex;
        }
      }
    },
  };
}

export function evaluatePolicyOnScenario(scenario, policy) {
  const {
    slots,
    numBands,
    frames,
    pd,
    pfa,
    detectionDraws,
    falseAlarmDraws,
    activeBandTimeCells,
    totalEmitterEpisodes,
  } = scenario;
  const capturedEpisodeIds = new Set();
  const detectionLatencies = [];
  const visited = new Set();
  let trueDetections = 0;
  let falseAlarms = 0;
  let activeScannedBandOpportunities = 0;
  let inactiveScannedBandOpportunities = 0;
  let reward = 0;

  for (let slot = 0; slot < slots; slot += 1) {
    const bandIndex = policy.choose(slot);
    if (!Number.isInteger(bandIndex) || bandIndex < 0 || bandIndex >= numBands) {
      throw new RangeError('Policy selected a band outside the benchmark spectrum.');
    }
    visited.add(bandIndex);

    const activeEpisodes = frames[slot].episodesByBand[bandIndex];
    const isActive = activeEpisodes.length > 0;
    let detected = false;
    let wasTrueDetection = false;

    if (isActive) {
      activeScannedBandOpportunities += 1;
      wasTrueDetection = detectionDraws[slot] < pd;
      detected = wasTrueDetection;
      if (wasTrueDetection) {
        trueDetections += 1;
        reward += 1.2;
        for (const episode of activeEpisodes) {
          if (!capturedEpisodeIds.has(episode.episodeId)) {
            capturedEpisodeIds.add(episode.episodeId);
            detectionLatencies.push(slot - episode.startSlot + 1);
          }
        }
      } else {
        reward -= 0.05;
      }
    } else {
      inactiveScannedBandOpportunities += 1;
      const falseAlarm = falseAlarmDraws[slot] < pfa;
      detected = falseAlarm;
      if (falseAlarm) {
        falseAlarms += 1;
        reward -= 0.4;
      } else {
        reward -= 0.05;
      }
    }

    policy.observe(bandIndex, detected);
  }

  const metrics = calculateMetrics({
    trueDetections,
    activeScannedBandOpportunities,
    falseAlarms,
    inactiveScannedBandOpportunities,
    activeBandTimeCells,
    totalEmitterEpisodes,
    capturedEmitterEpisodes: capturedEpisodeIds.size,
    detectionLatencies,
    configuredPd: pd,
    configuredPfa: pfa,
    scannedBands: visited.size,
    totalBands: numBands,
  });

  return {
    ...metrics,
    true_detections: trueDetections,
    false_alarms: falseAlarms,
    cumulative_reward: reward,
    scans: slots,
  };
}

function summarizeTrials(name, trialResults) {
  const metricNames = [
    'empirical_pd',
    'empirical_pfa',
    'spectrum_activity_interception_ratio',
    'emitter_episode_capture_rate',
    'mean_detection_latency_slots',
    'spectrum_coverage_pct',
    'cumulative_reward',
  ];
  const means = {};
  const deviations = {};

  for (const metricName of metricNames) {
    const values = trialResults
      .map(result => result[metricName])
      .filter(value => typeof value === 'number' && Number.isFinite(value));
    if (values.length === 0) {
      means[metricName] = null;
      deviations[metricName] = null;
      continue;
    }
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    means[metricName] = mean;
    deviations[metricName] = Math.sqrt(
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
    );
  }

  const first = trialResults[0];
  const meanHits = trialResults.reduce((sum, result) => sum + result.true_detections, 0) / trialResults.length;
  const meanActiveCells = trialResults.reduce((sum, result) => sum + result.active_band_time_cells, 0) / trialResults.length;
  const meanEpisodes = trialResults.reduce((sum, result) => sum + result.total_emitter_episodes, 0) / trialResults.length;
  const meanCapturedEpisodes = trialResults.reduce((sum, result) => sum + result.captured_emitter_episodes, 0) / trialResults.length;
  const standardDeviation = values => {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
  };
  return {
    name,
    ...means,
    pd: means.empirical_pd,
    pfa: means.empirical_pfa,
    interception_ratio: means.spectrum_activity_interception_ratio,
    avg_intercept_time_slots: means.mean_detection_latency_slots,
    avg_time: means.mean_detection_latency_slots,
    total_hits: meanHits,
    standard_deviation: deviations,
    pd_stddev: deviations.empirical_pd,
    pfa_stddev: deviations.empirical_pfa,
    interception_ratio_stddev: deviations.spectrum_activity_interception_ratio,
    emitter_episode_capture_rate_stddev: deviations.emitter_episode_capture_rate,
    mean_detection_latency_slots_stddev: deviations.mean_detection_latency_slots,
    spectrum_coverage_pct_stddev: deviations.spectrum_coverage_pct,
    cumulative_reward_stddev: deviations.cumulative_reward,
    active_band_time_cells: meanActiveCells,
    active_band_time_cells_stddev: standardDeviation(trialResults.map(result => result.active_band_time_cells)),
    total_emitter_episodes: meanEpisodes,
    total_emitter_episodes_stddev: standardDeviation(trialResults.map(result => result.total_emitter_episodes)),
    captured_emitter_episodes: meanCapturedEpisodes,
    captured_emitter_episodes_stddev: standardDeviation(trialResults.map(result => result.captured_emitter_episodes)),
    configured_pd: first.configured_pd,
    configured_pfa: first.configured_pfa,
    trial_count: trialResults.length,
    dwell_slots: 1,
  };
}

export function runMonteCarloBenchmark(
  numSlots = 100,
  presetName = 'Dense Spectrum',
  { seed = 2026, trials = 20 } = {},
) {
  if (!Number.isInteger(trials) || trials < 1 || trials > 100) {
    throw new RangeError('Benchmark trials must be an integer from 1 to 100.');
  }
  if (!Number.isInteger(numSlots) || numSlots < 1 || numSlots > 1000) {
    throw new RangeError('Benchmark slots must be an integer from 1 to 1000.');
  }
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('Benchmark seed must be an unsigned 32-bit integer.');
  }

  const trialResults = Object.fromEntries(STRATEGIES.map(([key]) => [key, []]));
  const scenarioFingerprints = [];

  for (let trial = 0; trial < trials; trial += 1) {
    const trialSeed = deriveSeed(seed, trial, 3);
    const scenario = createBenchmarkScenario({ slots: numSlots, preset: presetName, seed: trialSeed });
    scenarioFingerprints.push(scenario.fingerprint);

    STRATEGIES.forEach(([key, name], strategyIndex) => {
      const policy = createPolicy(
        key,
        scenario.numBands,
        deriveSeed(seed, trial, strategyIndex + 10),
        scenario.pd,
        scenario.pfa,
        numSlots,
      );
      trialResults[key].push(evaluatePolicyOnScenario(scenario, policy));
    });
  }

  const strategies = Object.fromEntries(
    STRATEGIES.map(([key, name]) => [key, summarizeTrials(name, trialResults[key])]),
  );
  return {
    num_slots: numSlots,
    preset: BENCHMARK_PRESETS[presetName] ? presetName : 'Dense Spectrum',
    seed,
    trials,
    dwell_slots: 1,
    scenario_fingerprints: scenarioFingerprints,
    detection_randomness: 'Matched by slot within each trial',
    strategies,
  };
}
