import React from 'react';
import { GitBranch, Target, Zap, Clock } from 'lucide-react';

export default function DecisionTab({ state }) {
  const { current_decision, bands, slot, missionMode, metrics, history } = state;
  const cd = current_decision;

  const recentDecisions = (history || []).slice(-10).reverse();

  return (
    <div className="space-y-5">
      {/* Engine explanation */}
      <div className="p-5 rounded-xl" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg" style={{ background: 'rgba(168,85,247,0.15)', border: '1px solid rgba(168,85,247,0.3)' }}>
            <GitBranch className="w-5 h-5" style={{ color: '#a855f7' }} />
          </div>
          <div>
            <h2 className="text-sm font-mono font-bold text-white">DECISION ENGINE INTERNALS</h2>
            <p className="text-xs text-slate-400 mt-0.5 font-sans">
              How the cognitive scanner selects its next target
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-lg" style={{ background: '#0a1628', border: '1px solid #1f2d4a' }}>
            <h3 className="text-xs font-mono font-bold mb-2" style={{ color: '#00f0ff' }}>INFORMATION GAIN (IG)</h3>
            <p className="text-xs text-slate-400 font-sans leading-relaxed">
              Measures reduction in entropy after scanning. High IG bands are uncertain and worth probing.
              Formula: <span className="font-mono" style={{ color: '#00f0ff' }}>IG = H(before) − H(after)</span>
            </p>
          </div>
          <div className="p-4 rounded-lg" style={{ background: '#0a1628', border: '1px solid #1f2d4a' }}>
            <h3 className="text-xs font-mono font-bold mb-2" style={{ color: '#10b981' }}>INTERCEPTION PROBABILITY</h3>
            <p className="text-xs text-slate-400 font-sans leading-relaxed">
              Bayesian belief update over emitter activity. Updated after each scan via Bayes' theorem.
              Formula: <span className="font-mono" style={{ color: '#10b981' }}>P(active|obs)</span>
            </p>
          </div>
          <div className="p-4 rounded-lg" style={{ background: '#0a1628', border: '1px solid #1f2d4a' }}>
            <h3 className="text-xs font-mono font-bold mb-2" style={{ color: '#f59e0b' }}>ADAPTIVE DWELL</h3>
            <p className="text-xs text-slate-400 font-sans leading-relaxed">
              Dynamic dwell time based on channel confidence. High uncertainty → longer dwell. Formula:
              <span className="font-mono" style={{ color: '#f59e0b' }}> d = 1 + (1−H)×3</span>
            </p>
          </div>
        </div>
      </div>

      {/* Current decision state */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
          <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid #1f2d4a' }}>
            <Target className="w-4 h-4" style={{ color: '#00f0ff' }} />
            <span className="text-xs font-mono font-bold text-white">LATEST SCAN DECISION — T+{slot}</span>
          </div>
          <div className="p-4 space-y-3">
            {cd ? (
              <>
                {[
                  ['Selected Channel', cd.band_id, '#00f0ff'],
                  ['Center Frequency', `${cd.freq_mhz} MHz`, '#00f0ff'],
                  ['Channel Priority Score', `${(cd.priority * 100).toFixed(0)}%`, '#f59e0b'],
                  ['Scheduled Dwell', `${cd.dwell_slots} time slots`, '#a855f7'],
                  ['Scan Outcome', cd.action, cd.action === 'HIT' ? '#10b981' : cd.action === 'FALSE_ALARM' ? '#f59e0b' : '#f43f5e'],
                  ['Mission Mode', missionMode, '#00f0ff'],
                ].map(([label, val, color]) => (
                  <div key={label} className="flex justify-between items-center py-1.5"
                    style={{ borderBottom: '1px solid rgba(31,45,74,0.5)' }}>
                    <span className="text-xs text-slate-400 font-mono">{label}</span>
                    <span className="text-xs font-mono font-bold" style={{ color }}>{val}</span>
                  </div>
                ))}
              </>
            ) : (
              <div className="text-center py-8 text-slate-500 text-xs font-mono">
                Start the simulation to see decision outputs
              </div>
            )}
          </div>
        </div>

        {/* Priority score breakdown */}
        <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
          <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid #1f2d4a' }}>
            <Zap className="w-4 h-4" style={{ color: '#f59e0b' }} />
            <span className="text-xs font-mono font-bold text-white">TOP 5 CHANNELS BY PRIORITY</span>
          </div>
          <div className="p-4 space-y-3">
            {[...(bands || [])].sort((a, b) => b.priority_score - a.priority_score).slice(0, 5).map((band, i) => (
              <div key={band.band_id}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono" style={{ color: '#00f0ff' }}>#{i + 1} {band.band_id}</span>
                  <span className="text-xs font-mono text-slate-400">{band.center_freq_mhz} MHz</span>
                  <span className="text-xs font-mono font-bold" style={{ color: '#f59e0b' }}>
                    {(band.priority_score * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: '#060d1a' }}>
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${band.priority_score * 100}%`, background: 'linear-gradient(to right, #00f0ff, #a855f7)' }} />
                </div>
              </div>
            ))}
            {(!bands || bands.length === 0) && (
              <span className="text-slate-500 text-xs font-mono">No bands available</span>
            )}
          </div>
        </div>
      </div>

      {/* Recent decision log */}
      <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid #1f2d4a' }}>
          <Clock className="w-4 h-4" style={{ color: '#00f0ff' }} />
          <span className="text-xs font-mono font-bold text-white">RECENT SCAN DECISIONS</span>
        </div>
        <div className="p-4">
          {recentDecisions.length > 0 ? (
            <div className="space-y-1.5">
              {recentDecisions.map((h, i) => (
                <div key={i} className="flex items-center gap-4 px-3 py-2 rounded-lg text-xs font-mono"
                  style={{ background: '#0a1628', border: '1px solid rgba(31,45,74,0.5)' }}>
                  <span className="text-slate-500 w-10">T+{h.slot}</span>
                  <span style={{ color: '#00f0ff' }} className="w-12">{h.band_id}</span>
                  <span className="text-slate-400">{h.freq} MHz</span>
                  <span className="ml-auto font-bold"
                    style={{ color: h.result === 'HIT' ? '#10b981' : h.result === 'FALSE_ALARM' ? '#f59e0b' : '#f43f5e' }}>
                    {h.result}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-slate-500 text-xs font-mono">No decision history yet</div>
          )}
        </div>
      </div>
    </div>
  );
}
