import React from 'react';
import { X, TrendingUp, AlertTriangle, Clock, Info, Target } from 'lucide-react';

export default function BandModal({ band, onClose, onWhatIf }) {
  if (!band) return null;

  const priorityPct = (band.priority_score * 100).toFixed(0);
  const activityPct = (band.activity_prob * 100).toFixed(1);
  const uncertaintyBits = band.uncertainty.toFixed(2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-lg overflow-hidden rounded-xl shadow-2xl"
        style={{ background: '#0a1628', border: '1px solid #1f2d4a' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5"
          style={{ borderBottom: '1px solid #1f2d4a', background: 'rgba(15,31,58,0.5)' }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-sm"
              style={{ background: 'rgba(0,240,255,0.2)', border: '1px solid rgba(0,240,255,0.4)', color: '#00f0ff' }}>
              {band.band_id.replace('CH', '')}
            </div>
            <div>
              <h3 className="font-mono font-bold text-white text-base">Channel Intelligence Deep Dive</h3>
              <p className="text-xs text-slate-400 font-mono">
                Center Freq: <span style={{ color: '#00f0ff' }}>{band.center_freq_mhz.toFixed(1)} MHz</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg transition-all"
            style={{ color: '#94a3b8' }}
            onMouseEnter={e => { e.currentTarget.style.background = '#1f2d4a'; e.currentTarget.style.color = 'white'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94a3b8'; }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Score cards */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Priority Score', value: `${priorityPct}%`, color: '#00f0ff', pct: priorityPct },
              { label: 'Activity Belief', value: `${activityPct}%`, color: '#10b981', pct: activityPct },
              { label: 'Uncertainty (Entropy)', value: `${uncertaintyBits} bits`, color: '#f59e0b', pct: Math.min(100, band.uncertainty * 100) },
            ].map(item => (
              <div key={item.label} className="p-3 rounded-lg text-center"
                style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
                <span className="text-[10px] text-slate-400 font-mono uppercase block">{item.label}</span>
                <span className="text-xl font-mono font-bold" style={{ color: item.color }}>{item.value}</span>
                <div className="w-full h-1 rounded-full mt-1.5 overflow-hidden" style={{ background: '#060d1a' }}>
                  <div className="h-full rounded-full" style={{ width: `${item.pct}%`, background: item.color }} />
                </div>
              </div>
            ))}
          </div>

          {/* Scan History */}
          <div className="rounded-lg p-3.5 space-y-2"
            style={{ background: 'rgba(15,31,58,0.4)', border: '1px solid #1f2d4a' }}>
            <h4 className="text-xs font-mono text-slate-300 font-bold flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" style={{ color: '#00f0ff' }} />
              Scan History &amp; State-Space Parameters
            </h4>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs font-mono">
              {[
                ['Last Observation:', band.last_observed_state,
                  band.last_observed_state === 'HIT' ? '#10b981' : band.last_observed_state === 'MISS' ? '#f43f5e' : '#64748b'],
                ['Total Intercepts:', `${band.hit_count} hits`, 'white'],
                ['Missed Scans:', `${band.miss_count} misses`, 'white'],
                ['Last Detection Slot:', band.last_detection_slot > 0 ? `T+${band.last_detection_slot}` : 'Never', 'white'],
                ['Information Gain:', band.information_gain.toFixed(3), '#00f0ff'],
                ['Optimal Dwell:', `${band.dwell_recommendation} slots`, '#a855f7'],
              ].map(([label, value, color]) => (
                <div key={label} className="flex justify-between pb-1"
                  style={{ borderBottom: '1px solid rgba(31,45,74,0.5)' }}>
                  <span className="text-slate-400">{label}</span>
                  <span className="font-bold" style={{ color }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* WHERE + WHEN Forecast */}
          <div className="rounded-lg p-3.5 space-y-1"
            style={{ background: 'rgba(15,31,58,0.4)', border: '1px solid #1f2d4a' }}>
            <h4 className="text-xs font-mono text-slate-300 font-bold flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" style={{ color: '#f59e0b' }} />
              WHERE + WHEN Forecast
            </h4>
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Next Expected Transmission:</span>
              <span className="text-white font-bold">
                {band.expected_time_to_tx === null ? 'Aperiodic / Unknown' : `T + ${band.expected_time_to_tx} slots`}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Predicted Next Probability:</span>
              <span className="font-bold" style={{ color: '#00f0ff' }}>{(band.predicted_next_activity * 100).toFixed(1)}%</span>
            </div>
          </div>

          {/* Ground Truth */}
          <div className="rounded-lg p-3 text-xs font-mono"
            style={{ border: '1px dashed rgba(31,45,74,0.8)', background: 'rgba(6,13,26,0.5)' }}>
            <span className="text-[10px] text-slate-500 uppercase tracking-wider block mb-1">[Digital Twin Ground Truth]</span>
            <div className="flex justify-between text-slate-400">
              <span>Active Emitters:</span>
              <span className="font-bold" style={{ color: band.active_emitter_ids.length > 0 ? '#10b981' : '#64748b' }}>
                {band.active_emitter_ids.length > 0 ? band.active_emitter_ids.join(', ') : 'None (Silent)'}
              </span>
            </div>
            <div className="flex justify-between text-slate-400 mt-1">
              <span>Ground Truth SNR:</span>
              <span className="text-white">{band.ground_truth_snr_db.toFixed(1)} dB</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 flex justify-end gap-2"
          style={{ borderTop: '1px solid #1f2d4a', background: 'rgba(15,31,58,0.3)' }}>
          {onWhatIf && (
            <button onClick={() => { onWhatIf(band.band_id); onClose(); }}
              className="px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-all"
              style={{ background: 'rgba(0,240,255,0.2)', border: '1px solid rgba(0,240,255,0.4)', color: '#00f0ff' }}>
              Analyze in What-If Lab
            </button>
          )}
          <button onClick={onClose}
            className="px-3 py-1.5 rounded-lg font-mono text-xs transition-all"
            style={{ background: '#0f1f3a', border: '1px solid #1f2d4a', color: '#d1d5db' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
