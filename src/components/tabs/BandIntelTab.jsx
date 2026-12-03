import React, { useState } from 'react';

export default function BandIntelTab({ state, onSelectBand }) {
  const { bands } = state;
  const [sortKey, setSortKey] = useState('priority_score');
  const [sortDir, setSortDir] = useState('desc');

  const sorted = [...(bands || [])].sort((a, b) =>
    sortDir === 'desc' ? b[sortKey] - a[sortKey] : a[sortKey] - b[sortKey]
  );

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'desc' ? 'asc' : 'desc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const TH = ({ label, k }) => (
    <th className="px-3 py-2 text-left text-[10px] font-mono text-slate-400 uppercase cursor-pointer whitespace-nowrap"
      onClick={() => handleSort(k)}
      style={{ borderBottom: '1px solid #1f2d4a' }}>
      {label} {sortKey === k ? (sortDir === 'desc' ? '↓' : '↑') : ''}
    </th>
  );

  const Bar = ({ val, color }) => (
    <div className="flex items-center gap-2">
      <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: '#060d1a' }}>
        <div className="h-full rounded-full" style={{ width: `${val * 100}%`, background: color }} />
      </div>
      <span className="text-[10px] font-mono text-slate-300">{(val * 100).toFixed(1)}%</span>
    </div>
  );

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
      <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #1f2d4a' }}>
        <div>
          <h2 className="text-sm font-mono font-bold text-white">BAND INTELLIGENCE TABLE</h2>
          <p className="text-[10px] text-slate-400 font-mono mt-0.5">Click a row for deep-dive modal · Click headers to sort</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              <TH label="Channel" k="band_id" />
              <TH label="Freq (MHz)" k="center_freq_mhz" />
              <TH label="Priority" k="priority_score" />
              <TH label="Activity Prob" k="activity_prob" />
              <TH label="Uncertainty" k="uncertainty" />
              <TH label="Info Gain" k="information_gain" />
              <TH label="Hits" k="hit_count" />
              <TH label="Misses" k="miss_count" />
              <th className="px-3 py-2 text-left text-[10px] font-mono text-slate-400 uppercase" style={{ borderBottom: '1px solid #1f2d4a' }}>Last Obs</th>
              <th className="px-3 py-2 text-left text-[10px] font-mono text-slate-400 uppercase" style={{ borderBottom: '1px solid #1f2d4a' }}>Ground Truth</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((band, i) => (
              <tr key={band.band_id}
                className="cursor-pointer transition-all"
                style={{ background: i % 2 === 0 ? 'transparent' : 'rgba(15,31,58,0.3)' }}
                onClick={() => onSelectBand(band)}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,240,255,0.05)'}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'transparent' : 'rgba(15,31,58,0.3)'}>
                <td className="px-3 py-2.5 font-mono font-bold" style={{ color: '#00f0ff' }}>{band.band_id}</td>
                <td className="px-3 py-2.5 font-mono text-slate-300">{band.center_freq_mhz}</td>
                <td className="px-3 py-2.5"><Bar val={band.priority_score} color="#f59e0b" /></td>
                <td className="px-3 py-2.5"><Bar val={band.activity_prob} color="#10b981" /></td>
                <td className="px-3 py-2.5"><Bar val={Math.min(1, band.uncertainty)} color="#a855f7" /></td>
                <td className="px-3 py-2.5 font-mono text-slate-300">{band.information_gain.toFixed(3)}</td>
                <td className="px-3 py-2.5 font-mono font-bold" style={{ color: '#10b981' }}>{band.hit_count}</td>
                <td className="px-3 py-2.5 font-mono font-bold" style={{ color: '#f43f5e' }}>{band.miss_count}</td>
                <td className="px-3 py-2.5">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                    style={{
                      background: band.last_observed_state === 'HIT' ? 'rgba(16,185,129,0.2)' :
                        band.last_observed_state === 'MISS' ? 'rgba(244,63,94,0.15)' : 'rgba(100,116,139,0.2)',
                      color: band.last_observed_state === 'HIT' ? '#10b981' :
                        band.last_observed_state === 'MISS' ? '#f43f5e' : '#64748b',
                    }}>
                    {band.last_observed_state}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  {band.ground_truth_active ? (
                    <span className="font-mono text-[10px] font-bold" style={{ color: '#10b981' }}>ACTIVE ({band.active_emitter_ids.join(',')})</span>
                  ) : (
                    <span className="font-mono text-[10px] text-slate-500">SILENT</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
