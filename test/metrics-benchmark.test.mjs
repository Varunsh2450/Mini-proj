import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMetrics,
  explorationProbability,
  recordEpisodeCapture,
  transitionPrediction,
} from '../public/metrics.mjs';
import {
  createBenchmarkScenario,
  evaluatePolicyOnScenario,
  runMonteCarloBenchmark,
} from '../public/benchmark-core.mjs';

test('metrics use scanned active and inactive opportunities and episode latency', () => {
  const metrics = calculateMetrics({
    trueDetections: 3,
    activeScannedBandOpportunities: 5,
    falseAlarms: 2,
    inactiveScannedBandOpportunities: 10,
    activeBandTimeCells: 12,
    totalEmitterEpisodes: 4,
    capturedEmitterEpisodes: 2,
    detectionLatencies: [1, 3],
  });

  assert.equal(metrics.empirical_pd, 0.6);
  assert.equal(metrics.empirical_pfa, 0.2);
  assert.equal(metrics.spectrum_activity_interception_ratio, 0.25);
  assert.equal(metrics.emitter_episode_capture_rate, 0.5);
  assert.equal(metrics.mean_detection_latency_slots, 2);
  assert.equal(metrics.avg_intercept_time_slots, 2);
});

test('metrics return finite zero rates and no latency when there are no observations', () => {
  const metrics = calculateMetrics({});
  assert.equal(metrics.empirical_pd, 0);
  assert.equal(metrics.empirical_pfa, 0);
  assert.equal(metrics.mean_detection_latency_slots, null);
});

test('episode captures are counted once and latency is retained once', () => {
  const captured = new Set();
  const latencies = [];
  assert.equal(recordEpisodeCapture(captured, latencies, 'episode-1', 4), true);
  assert.equal(recordEpisodeCapture(captured, latencies, 'episode-1', 8), false);
  assert.deepEqual(latencies, [4]);
});

test('transition prediction and exploration schedule are based on observed data', () => {
  const counts = { B01: { B03: 3, B04: 1 } };
  const prediction = transitionPrediction(counts, 'B01', 'B03', 4);
  assert.ok(prediction.probability > 0);
  assert.ok(prediction.confidence > 0);
  assert.equal(transitionPrediction(counts, 'B02', 'B03', 4).confidence, 0);
  assert.ok(explorationProbability(0.35, 100, 64, 64) < 0.35);
});

test('benchmark scenario generation is seeded and validates inputs', () => {
  const first = createBenchmarkScenario({ slots: 25, preset: 'Simple', seed: 42 });
  const second = createBenchmarkScenario({ slots: 25, preset: 'Simple', seed: 42 });
  assert.equal(first.fingerprint, second.fingerprint);
  assert.throws(() => createBenchmarkScenario({ slots: 0 }), RangeError);
});

test('policy evaluation gives selectors no ground-truth arguments', () => {
  const scenario = createBenchmarkScenario({ slots: 4, seed: 7 });
  const selectorArguments = [];
  const result = evaluatePolicyOnScenario(scenario, {
    choose(...args) {
      selectorArguments.push(args);
      return 0;
    },
    observe() {},
  });
  assert.deepEqual(selectorArguments, [[0], [1], [2], [3]]);
  assert.equal(result.scans, 4);
});

test('Monte Carlo comparison is reproducible and reports matched-trial variability', () => {
  const first = runMonteCarloBenchmark(30, 'Simple', { seed: 123, trials: 3 });
  const second = runMonteCarloBenchmark(30, 'Simple', { seed: 123, trials: 3 });
  assert.deepEqual(first, second);
  assert.equal(first.scenario_fingerprints.length, 3);
  assert.equal(first.strategies.cogniscan.trial_count, 3);
  assert.equal(typeof first.strategies.cogniscan.pd_stddev, 'number');
  assert.equal('adaptation_speed_score' in first.strategies.cogniscan, false);
});
