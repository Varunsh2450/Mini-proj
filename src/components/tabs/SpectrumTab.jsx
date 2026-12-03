import React, { useState } from 'react';

function getColor(val) {
  if (val > 0.7) return '#10b981';
  if (val > 0.4) return '#f59e0b';
  return '#f43f5e';
}

function getResultColor(result) {
  if (result === 'HIT') return '#10b981';
  if (result === 'FALSE_ALARM') return '#f59e0b';
  if (result === 'MISS') return '#f43f5e';
  return '#64748b';
}

export default function SpectrumTab({ state, onSelectBand }) {
  const { bands, current_decision, slot } = state;
  const [hoveredBand, setHoveredBand] = useState(null);

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-xl" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-mono font-bold text-white">SPECTRUM ACTIVITY MAP</h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Real-time channel activity belief states — height = activity probability
            </p>
          </div>
          <div className="flex items-center gap-4 text-[10px] font-mono text-slate-400">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm inline-block" style={{ background: '#10b981' }} /> HIT</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm inline-block" style={{ background: '#f43f5e' }} /> MISS</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm inline-block" style={{ background: '#f59e0b' }} /> FALSE ALARM</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm inline-block" style={{ background: '#00f0ff' }} /> ACTIVE SCAN</span>
          </div>
        </div>

        {/* Spectrum bars */}
        <div className="relative h-52 flex items-end gap-1" style={{ borderBottom: '1px solid #1f2d4a' }}>
          {(bands || []).map(band => {
            const isActive = current_decision?.band_id === band.band_id;
            const activity = band.activity_prob;
            const barColor = isActive ? '#00f0ff' :
              band.last_observed_state === 'HIT' ? '#10b981' :
              band.last_observed_state === 'MISS' ? '#f43f5e' : '#1f2d4a';

            return (
              <div key={band.band_id}
                className="flex-1 relative cursor-pointer group"
                style={{ minWidth: 0 }}
                onClick={() => onSelectBand(band)}
                onMouseEnter={() => setHoveredBand(band)}
                onMouseLeave={() => setHoveredBand(null)}>
                {/* Activity bar */}
                <div className="absolute bottom-0 left-0.5 right-0.5 rounded-t transition-all duration-300"
                  style={{
                    height: `${Math.max(4, activity * 100)}%`,
                    background: barColor,
                    opacity: isActive ? 1 : 0.7,
                    boxShadow: isActive ? `0 0 12px ${barColor}` : 'none',
                  }} />
                {/* Priority indicator dot */}
                <div className="absolute w-1.5 h-1.5 rounded-full"
                  style={{
                    bottom: `${Math.max(4, activity * 100) + 2}%`,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: '#f59e0b',
                    opacity: band.priority_score > 0.6 ? 1 : 0,
                  }} />
              </div>
            );
          })}
        </div>

        {/* Frequency labels */}
        <div className="flex gap-1 mt-1">
          {(bands || []).map(band => (
            <div key={band.band_id} className="flex-1 text-center">
              <span className="text-[9px] font-mono text-slate-500" style={{ display: 'block', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                {band.center_freq_mhz}
              </span>
            </div>
          ))}
        </div>
        <div className="text-center mt-1">
          <span className="text-[10px] font-mono text-slate-500">Frequency (MHz)</span>
        </div>

        {/* Hovered band tooltip */}
        {hoveredBand && (
          <div className="mt-3 p-3 rounded-lg text-xs font-mono flex flex-wrap gap-4"
            style={{ background: '#0a1628', border: '1px solid rgba(0,240,255,0.3)' }}>
            <span style={{ color: '#00f0ff' }}>{hoveredBand.band_id}</span>
            <span className="text-slate-300">{hoveredBand.center_freq_mhz} MHz</span>
            <span>Activity: <span style={{ color: '#10b981' }}>{(hoveredBand.activity_prob * 100).toFixed(1)}%</span></span>
            <span>Priority: <span style={{ color: '#f59e0b' }}>{(hoveredBand.priority_score * 100).toFixed(0)}%</span></span>
            <span>Uncertainty: <span style={{ color: '#a855f7' }}>{hoveredBand.uncertainty.toFixed(2)} bits</span></span>
            <span>Last: <span style={{ color: getResultColor(hoveredBand.last_observed_state) }}>{hoveredBand.last_observed_state}</span></span>
          </div>
        )}
      </div>

      {/* Scan history waterfall */}
      <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <div className="px-4 py-3" style={{ borderBottom: '1px solid #1f2d4a' }}>
          <h3 className="text-xs font-mono font-bold text-white">SCAN HISTORY WATERFALL</h3>
          <p className="text-[10px] text-slate-400 font-mono mt-0.5">Each column = one time slot, each row = one channel</p>
        </div>
        <div className="p-4 overflow-x-auto">
          <div className="flex gap-0.5 min-w-0">
            {(state.history || []).slice(-30).map((h, i) => (
              <div key={i} className="flex flex-col gap-0.5" style={{ minWidth: 16 }}>
                {(bands || []).map(band => {
                  const isScan = h.band_id === band.band_id;
                  return (
                    <div key={band.band_id}
                      className="h-3 rounded-sm"
                      style={{
                        background: isScan
                          ? h.result === 'HIT' ? '#10b981'
                          : h.result === 'FALSE_ALARM' ? '#f59e0b'
                          : '#f43f5e'
                          : '#1f2d4a',
                        opacity: isScan ? 1 : 0.3,
                      }} />
                  );
                })}
                <span className="text-[8px] font-mono text-slate-600 text-center">{h.slot}</span>
              </div>
            ))}
            {(!state.history || state.history.length === 0) && (
              <span className="text-slate-500 text-xs font-mono py-4">No scan data yet</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
