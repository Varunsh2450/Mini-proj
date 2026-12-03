import React from 'react';
import { Radio, AlertTriangle, TrendingUp, Clock, Activity, Target } from 'lucide-react';

function MetricCard({ label, value, unit, sub, color, icon: Icon }) {
  return (
    <div className="p-3.5 rounded-xl transition-all cursor-default"
      style={{ background: '#0f1f3a', border: `1px solid #1f2d4a` }}
      onMouseEnter={e => e.currentTarget.style.borderColor = color + '66'}
      onMouseLeave={e => e.currentTarget.style.borderColor = '#1f2d4a'}>
      <div className="flex items-center justify-between text-slate-400 text-xs font-mono mb-1">
        <span>{label}</span>
        {Icon && <Icon className="w-3.5 h-3.5" style={{ color }} />}
      </div>
      <div className="text-2xl font-mono font-bold text-white tracking-tight">
        {value}<span className="text-sm font-normal" style={{ color }}>{unit}</span>
      </div>
      {sub && <span className="text-[10px] text-slate-400 font-mono mt-1 block">{sub}</span>}
    </div>
  );
}

export default function OverviewTab({ state, onSelectBand, onNavigateTab }) {
  const { metrics, current_decision, last_scan_result, bands } = state;
  const m = metrics;

  const pd = m ? (m.probability_of_detection_pd * 100).toFixed(1) : '0.0';
  const pfa = m ? (m.probability_of_false_alarm_pfa * 100).toFixed(2) : '0.00';
  const ir = m ? (m.interception_ratio * 100).toFixed(1) : '0.0';
  const avt = m ? m.avg_intercept_time_slots.toFixed(1) : '0.0';

  const exploreRatio = m?.explore_ratio ?? 0.35;
  const exploitRatio = m?.exploit_ratio ?? 0.65;

  const topBands = [...(bands || [])].sort((a, b) => b.priority_score - a.priority_score).slice(0, 6);

  return (
    <div className="space-y-5">
      {/* Engine Banner */}
      <div className="p-4 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        style={{ background: 'linear-gradient(to right, #0f1f3a, #0a1628, #0f1f3a)', border: '1px solid #1f2d4a' }}>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg" style={{ background: 'rgba(0,240,255,0.15)', border: '1px solid rgba(0,240,255,0.3)', color: '#00f0ff' }}>
            <Activity className="w-6 h-6 animate-pulse" style={{ color: '#00f0ff' }} />
          </div>
          <div>
            <h2 className="text-sm font-mono font-bold text-white tracking-wide">COGNITIVE RECURSIVE SCANNING ENGINE</h2>
            <p className="text-xs text-slate-300 font-sans mt-0.5">
              Continuously balances{' '}
              <strong style={{ color: '#00f0ff' }}>Information Gain</strong>,{' '}
              <strong style={{ color: '#10b981' }}>Interception Probability</strong>, and{' '}
              <strong style={{ color: '#a855f7' }}>Adaptive Dwell</strong> without blind sweeping.
            </p>
          </div>
        </div>
        {/* Explore/Exploit bar */}
        <div className="flex items-center gap-3 px-4 py-2 rounded-lg"
          style={{ background: 'rgba(6,13,26,0.8)', border: '1px solid #1f2d4a' }}>
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-400">EXPLORE</span>
            <span className="text-xs font-mono font-bold" style={{ color: '#f59e0b' }}>
              {(exploreRatio * 100).toFixed(0)}%
            </span>
          </div>
          <div className="w-24 h-2 rounded-full overflow-hidden flex"
            style={{ background: '#060d1a', border: '1px solid #1f2d4a' }}>
            <div className="h-full transition-all duration-300" style={{ width: `${exploreRatio * 100}%`, background: '#f59e0b' }} />
            <div className="h-full transition-all duration-300" style={{ width: `${exploitRatio * 100}%`, background: '#00f0ff' }} />
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-400">EXPLOIT</span>
            <span className="text-xs font-mono font-bold" style={{ color: '#00f0ff' }}>
              {(exploitRatio * 100).toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <MetricCard label="Pd (DETECTION)" value={pd} unit="%" color="#00f0ff" icon={Target}
          sub={`${m?.total_hits ?? 0} hits / ${(m?.total_hits ?? 0) + (m?.missed_detections ?? 0)} signals`} />
        <MetricCard label="Pfa (FALSE ALARM)" value={pfa} unit="%" color="#f43f5e" icon={AlertTriangle}
          sub={`${m?.false_alarms ?? 0} false triggers`} />
        <MetricCard label="INTERCEPT RATIO" value={ir} unit="%" color="#10b981" icon={TrendingUp}
          sub={`Vs ${m?.total_ground_truth_transmissions ?? 0} ground-truth tx`} />
        <MetricCard label="AVG INTERCEPT TIME" value={avt} unit=" slots" color="#a855f7" icon={Clock}
          sub="Per successful intercept" />
        <MetricCard label="TOTAL HITS" value={m?.total_hits ?? 0} unit="" color="#00f0ff"
          sub={`${m?.missed_detections ?? 0} missed detections`} />
        <MetricCard label="FALSE ALARMS" value={m?.false_alarms ?? 0} unit="" color="#f59e0b"
          sub="Out-of-band noise events" />
      </div>

      {/* Current Decision + Top Bands */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Current Decision */}
        <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
          <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid #1f2d4a' }}>
            <Target className="w-4 h-4" style={{ color: '#00f0ff' }} />
            <span className="text-xs font-mono font-bold text-white tracking-wide">CURRENT DECISION</span>
          </div>
          <div className="p-4 space-y-3">
            {current_decision ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-mono">Target Band</span>
                  <span className="font-mono font-bold text-white">{current_decision.band_id}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-mono">Frequency</span>
                  <span className="font-mono font-bold" style={{ color: '#00f0ff' }}>{current_decision.freq_mhz} MHz</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-mono">Priority</span>
                  <span className="font-mono font-bold" style={{ color: '#f59e0b' }}>{(current_decision.priority * 100).toFixed(0)}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-mono">Result</span>
                  <span className="font-mono font-bold text-xs px-2 py-0.5 rounded"
                    style={{
                      background: current_decision.action === 'HIT' ? 'rgba(16,185,129,0.2)' :
                        current_decision.action === 'FALSE_ALARM' ? 'rgba(245,158,11,0.2)' : 'rgba(244,63,94,0.2)',
                      color: current_decision.action === 'HIT' ? '#10b981' :
                        current_decision.action === 'FALSE_ALARM' ? '#f59e0b' : '#f43f5e',
                      border: `1px solid ${current_decision.action === 'HIT' ? '#10b981' :
                        current_decision.action === 'FALSE_ALARM' ? '#f59e0b' : '#f43f5e'}40`,
                    }}>
                    {current_decision.rationale}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-mono">Dwell</span>
                  <span className="font-mono text-white">{current_decision.dwell_slots} slots</span>
                </div>
              </>
            ) : (
              <div className="text-center py-4 text-slate-500 text-xs font-mono">
                No scan executed yet — press START
              </div>
            )}
          </div>
        </div>

        {/* Top Priority Bands */}
        <div className="lg:col-span-2 rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
          <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #1f2d4a' }}>
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4" style={{ color: '#00f0ff' }} />
              <span className="text-xs font-mono font-bold text-white tracking-wide">TOP PRIORITY CHANNELS</span>
            </div>
            <button onClick={() => onNavigateTab('band_intel')}
              className="text-[10px] font-mono transition-all px-2 py-0.5 rounded"
              style={{ color: '#00f0ff', border: '1px solid rgba(0,240,255,0.3)' }}>
              View All →
            </button>
          </div>
          <div className="p-4 space-y-2">
            {topBands.map(band => (
              <div key={band.band_id}
                className="flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-all"
                style={{ background: '#0a1628', border: '1px solid rgba(31,45,74,0.5)' }}
                onClick={() => onSelectBand(band)}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(0,240,255,0.3)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(31,45,74,0.5)'}>
                <div className="w-10 text-center">
                  <span className="text-xs font-mono font-bold" style={{ color: '#00f0ff' }}>{band.band_id}</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono text-slate-300">{band.center_freq_mhz} MHz</span>
                    <span className="text-[10px] font-mono text-slate-400">
                      Priority: <span style={{ color: '#f59e0b' }}>{(band.priority_score * 100).toFixed(0)}%</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: '#060d1a' }}>
                    <div className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${band.activity_prob * 100}%`, background: 'linear-gradient(to right, #00f0ff, #10b981)' }} />
                  </div>
                </div>
                <div className="w-14 text-right">
                  <span className="text-[10px] font-mono"
                    style={{ color: band.last_observed_state === 'HIT' ? '#10b981' : band.last_observed_state === 'MISS' ? '#f43f5e' : '#64748b' }}>
                    {band.last_observed_state}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scan History Log */}
      <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid #1f2d4a' }}>
          <Clock className="w-4 h-4" style={{ color: '#00f0ff' }} />
          <span className="text-xs font-mono font-bold text-white tracking-wide">SCAN LOG (Last 20)</span>
        </div>
        <div className="p-4 overflow-x-auto">
          <div className="flex gap-1.5 flex-wrap">
            {(state.history || []).slice(-20).reverse().map((h, i) => (
              <div key={i} className="px-2 py-1 rounded text-[10px] font-mono flex items-center gap-1.5"
                style={{
                  background: h.result === 'HIT' ? 'rgba(16,185,129,0.15)' :
                    h.result === 'FALSE_ALARM' ? 'rgba(245,158,11,0.15)' : 'rgba(244,63,94,0.1)',
                  border: `1px solid ${h.result === 'HIT' ? 'rgba(16,185,129,0.4)' :
                    h.result === 'FALSE_ALARM' ? 'rgba(245,158,11,0.4)' : 'rgba(244,63,94,0.3)'}`,
                }}>
                <span className="text-slate-500">T+{h.slot}</span>
                <span style={{ color: '#00f0ff' }}>{h.band_id}</span>
                <span style={{ color: h.result === 'HIT' ? '#10b981' : h.result === 'FALSE_ALARM' ? '#f59e0b' : '#f43f5e' }}>
                  {h.result}
                </span>
              </div>
            ))}
            {(!state.history || state.history.length === 0) && (
              <span className="text-slate-500 text-xs font-mono">No scans yet — press START</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
