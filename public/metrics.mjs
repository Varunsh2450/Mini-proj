function ratio(numerator, denominator) {
  return denominator > 0 ? numerator / denominator : 0;
}

export function calculateMetrics({
  trueDetections = 0,
  activeScannedBandOpportunities = 0,
  falseAlarms = 0,
  inactiveScannedBandOpportunities = 0,
  activeBandTimeCells = 0,
  totalEmitterEpisodes = 0,
  capturedEmitterEpisodes = 0,
  detectionLatencies = [],
  detectionLatencySum = null,
  detectionLatencyCount = null,
  configuredPd = 0,
  configuredPfa = 0,
  scannedBands = 0,
  totalBands = 64,
}) {
  const empiricalPd = ratio(trueDetections, activeScannedBandOpportunities);
  const empiricalPfa = ratio(falseAlarms, inactiveScannedBandOpportunities);
  const activityInterceptionRatio = ratio(trueDetections, activeBandTimeCells);
  const episodeCaptureRate = ratio(capturedEmitterEpisodes, totalEmitterEpisodes);
  const latencyCount = detectionLatencyCount ?? detectionLatencies.length;
  const latencySum = detectionLatencySum ?? detectionLatencies.reduce((sum, latency) => sum + latency, 0);
  const meanLatency = latencyCount > 0
    ? latencySum / latencyCount
    : null;

  return {
    empirical_pd: empiricalPd,
    configured_pd: configuredPd,
    probability_of_detection_pd: empiricalPd,
    active_scanned_band_opportunities: activeScannedBandOpportunities,
    empirical_pfa: empiricalPfa,
    configured_pfa: configuredPfa,
    probability_of_false_alarm_pfa: empiricalPfa,
    inactive_scanned_band_opportunities: inactiveScannedBandOpportunities,
    active_band_time_cells: activeBandTimeCells,
    total_ground_truth_transmissions: activeBandTimeCells,
    spectrum_activity_interception_ratio: activityInterceptionRatio,
    interception_ratio: activityInterceptionRatio,
    total_emitter_episodes: totalEmitterEpisodes,
    captured_emitter_episodes: capturedEmitterEpisodes,
    emitter_episode_capture_rate: episodeCaptureRate,
    mean_detection_latency_slots: meanLatency,
    avg_intercept_time_slots: meanLatency,
    detection_latency_episode_count: latencyCount,
    spectrum_coverage_pct: totalBands > 0 ? (scannedBands / totalBands) * 100 : 0,
  };
}

export function recordEpisodeCapture(capturedEpisodeIds, detectionLatencies, episodeId, latencySlots) {
  if (capturedEpisodeIds.has(episodeId)) return false;
  capturedEpisodeIds.add(episodeId);
  detectionLatencies.push(Math.max(0, latencySlots));
  return true;
}

export function transitionPrediction(counts, fromBand, toBand, bandCount, alpha = 1) {
  const row = counts?.[fromBand] || {};
  const total = Object.values(row).reduce((sum, count) => sum + count, 0);
  if (total === 0 || bandCount <= 0) return { probability: 0, confidence: 0 };

  const probability = ((row[toBand] || 0) + alpha) / (total + alpha * bandCount);
  const confidence = total / (total + alpha * bandCount);
  return { probability, confidence };
}

export function explorationProbability(baseProbability, totalScans, scannedBandCount, bandCount) {
  if (bandCount <= 0) return baseProbability;
  const coverageReadiness = Math.min(1, scannedBandCount / bandCount);
  const observationReadiness = Math.min(1, totalScans / (bandCount * 2));
  const readiness = coverageReadiness * observationReadiness;
  return baseProbability * (1 - 0.75 * readiness);
}
