import React, { useState } from 'react';
import { FlaskConical, Play } from 'lucide-react';

export default function WhatIfTab({ state }) {
  const { bands } = state;
  const [selectedBandId, setSelectedBandId] = useState('');
  const [altMode, setAltMode] = useState('DISCOVERY');
  const [result, setResult] = useState(null);

  const handleEvaluate = () => {
    const band = bands.find(b => b.band_id === selectedBandId);
    if (!band) return;

    // Simulate: what if we scanned this band with different mode?
    const modeBoosts = {
      ADAPTIVE: 1.0, DISCOVERY: 0.9, TRACKING: 1.1, RAPID_INTERCEPT: 1.2, INTELLIGENCE: 0.95
    };

    const boost = modeBoosts[altMode] || 1.0;
    const simulatedPd = Math.min(0.99, band.activity_prob * boost * 1.3);
    const simulatedPfa = Math.max(0, band.uncertainty * 0.05);
    const simulatedIG = band.uncertainty * boost * 0.4;
    const dwell = Math.round(1 + (1 - band.uncertainty) * 3 / (boost));

    setResult({
      band,
      altMode,
      simulatedPd,
      simulatedPfa,
      simulatedIG,
      dwell,
      verdict: simulatedPd > band.activity_prob * 1.1 ? 'IMPROVEMENT' : 'DEGRADATION',
    });
  };

  return (
    <div className="space-y-5">
      {/* Title */}
      <div className="p-5 rounded-xl" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg" style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.3)' }}>
            <FlaskConical className="w-5 h-5" style={{ color: '#00f0ff' }} />
          </div>
          <div>
            <h2 className="text-sm font-mono font-bold text-white">WHAT IF WE SCANNED AN ALTERNATIVE BAND?</h2>
            <p className="text-xs text-slate-400 font-sans mt-0.5">
              Evaluate Counterfactual — predict outcomes under alternate scanning strategies
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-400 font-sans leading-relaxed mt-3">
          <span style={{ color: '#00f0ff' }} className="font-mono font-bold">COGNISCAN-EW</span> does not blindly sweep the spectrum. It continuously learns emitter behaviour, predicts WHERE and WHEN transmissions are likely to occur, and dynamically schedules the receiver's next frequency and dwell time using interception probability, information gain, uncertainty, and scan cost.
        </p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl space-y-4" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
          <h3 className="text-xs font-mono font-bold text-white">CONFIGURE COUNTERFACTUAL</h3>

          <div>
            <label className="text-[10px] font-mono text-slate-400 uppercase block mb-1.5">Select Target Channel</label>
            <select
              value={selectedBandId}
              onChange={e => setSelectedBandId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs font-mono outline-none"
              style={{ background: '#0a1628', border: '1px solid #1f2d4a', color: '#e2e8f0' }}>
              <option value="">— Choose a channel —</option>
              {(bands || []).map(b => (
                <option key={b.band_id} value={b.band_id} style={{ background: '#0f1f3a' }}>
                  {b.band_id} — {b.center_freq_mhz} MHz (Activity: {(b.activity_prob * 100).toFixed(0)}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-mono text-slate-400 uppercase block mb-1.5">Alternative Mission Mode</label>
            <select
              value={altMode}
              onChange={e => setAltMode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs font-mono outline-none"
              style={{ background: '#0a1628', border: '1px solid #1f2d4a', color: '#e2e8f0' }}>
              {['ADAPTIVE', 'DISCOVERY', 'TRACKING', 'RAPID_INTERCEPT', 'INTELLIGENCE'].map(m => (
                <option key={m} value={m} style={{ background: '#0f1f3a' }}>{m}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleEvaluate}
            disabled={!selectedBandId}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg font-mono text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: 'rgba(0,240,255,0.2)', border: '1px solid rgba(0,240,255,0.4)', color: '#00f0ff' }}>
            <Play className="w-3.5 h-3.5" />
            Evaluate Counterfactual
          </button>
        </div>

        {/* Results */}
        <div className="p-5 rounded-xl" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
          <h3 className="text-xs font-mono font-bold text-white mb-4">COUNTERFACTUAL RESULTS</h3>
          {result ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <span className="px-2 py-1 rounded font-mono text-xs font-bold"
                  style={{
                    background: result.verdict === 'IMPROVEMENT' ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)',
                    color: result.verdict === 'IMPROVEMENT' ? '#10b981' : '#f43f5e',
                    border: `1px solid ${result.verdict === 'IMPROVEMENT' ? '#10b98140' : '#f43f5e40'}`,
                  }}>
                  {result.verdict}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {result.band.band_id} under {result.altMode}
                </span>
              </div>
              {[
                ['Simulated Pd', `${(result.simulatedPd * 100).toFixed(1)}%`, '#10b981'],
                ['Simulated Pfa', `${(result.simulatedPfa * 100).toFixed(2)}%`, '#f43f5e'],
                ['Predicted Info Gain', result.simulatedIG.toFixed(3), '#00f0ff'],
                ['Optimal Dwell Time', `${result.dwell} slots`, '#a855f7'],
                ['Current Activity Belief', `${(result.band.activity_prob * 100).toFixed(1)}%`, '#f59e0b'],
              ].map(([label, val, color]) => (
                <div key={label} className="flex justify-between py-1.5"
                  style={{ borderBottom: '1px solid rgba(31,45,74,0.5)' }}>
                  <span className="text-xs text-slate-400 font-mono">{label}</span>
                  <span className="text-xs font-mono font-bold" style={{ color }}>{val}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-40 text-slate-500">
              <FlaskConical className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-xs font-mono">Select a channel and mode, then evaluate</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
