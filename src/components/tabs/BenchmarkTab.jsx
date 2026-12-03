import React from 'react';
import { BarChart2, Play, Trophy } from 'lucide-react';

const MODE_COLORS = {
  ADAPTIVE: '#00f0ff',
  DISCOVERY: '#a855f7',
  TRACKING: '#10b981',
  RAPID_INTERCEPT: '#f43f5e',
  INTELLIGENCE: '#f59e0b',
};

function Bar({ value, max, color }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-4 rounded overflow-hidden" style={{ background: '#060d1a' }}>
        <div className="h-full rounded transition-all duration-700"
          style={{ width: `${pct}%`, background: color, opacity: 0.85 }} />
      </div>
      <span className="text-xs font-mono text-slate-300 w-14 text-right">{(value * 100).toFixed(1)}%</span>
    </div>
  );
}

export default function BenchmarkTab({ benchmarkData, isBenchmarking, onRun }) {
  const modes = benchmarkData ? Object.keys(benchmarkData) : [];
  const maxPd = benchmarkData ? Math.max(...modes.map(m => benchmarkData[m].pd)) : 1;
  const maxIr = benchmarkData ? Math.max(...modes.map(m => benchmarkData[m].intercept_ratio)) : 1;
  const bestMode = benchmarkData
    ? modes.reduce((best, m) => benchmarkData[m].pd > benchmarkData[best].pd ? m : best, modes[0])
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="p-5 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)' }}>
            <BarChart2 className="w-5 h-5" style={{ color: '#f59e0b' }} />
          </div>
          <div>
            <h2 className="text-sm font-mono font-bold text-white">ALGORITHM BENCHMARK</h2>
            <p className="text-xs text-slate-400 font-sans mt-0.5">
              Run 200 slots for each mission mode and compare Pd, Pfa, Intercept Ratio
            </p>
          </div>
        </div>
        <button
          onClick={onRun}
          disabled={isBenchmarking}
          className="flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ background: 'rgba(245,158,11,0.2)', border: '1px solid rgba(245,158,11,0.5)', color: '#f59e0b' }}>
          {isBenchmarking ? (
            <><span className="animate-spin">⟳</span> BENCHMARKING...</>
          ) : (
            <><Play className="w-4 h-4" /> RUN BENCHMARK</>
          )}
        </button>
      </div>

      {benchmarkData ? (
        <>
          {/* Best mode banner */}
          {bestMode && (
            <div className="p-4 rounded-xl flex items-center gap-3"
              style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)' }}>
              <Trophy className="w-6 h-6" style={{ color: '#f59e0b' }} />
              <div>
                <span className="text-xs text-slate-400 font-mono block">BEST PERFORMING MODE (by Pd)</span>
                <span className="text-lg font-mono font-bold" style={{ color: MODE_COLORS[bestMode] || '#f59e0b' }}>
                  {bestMode}
                </span>
                <span className="text-xs text-slate-400 font-mono ml-2">
                  Pd = {(benchmarkData[bestMode].pd * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          )}

          {/* Results table */}
          <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
            <div className="px-4 py-3" style={{ borderBottom: '1px solid #1f2d4a' }}>
              <h3 className="text-xs font-mono font-bold text-white">COMPARATIVE RESULTS (200-slot simulation)</h3>
            </div>
            <div className="p-5 space-y-6">
              {modes.map(mode => {
                const d = benchmarkData[mode];
                const color = MODE_COLORS[mode] || '#00f0ff';
                return (
                  <div key={mode}>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xs font-mono font-bold w-36" style={{ color }}>{mode}</span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {d.total_hits} hits · avg {d.avg_time.toFixed(1)} slots/intercept
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] font-mono text-slate-500 block mb-1">Probability of Detection (Pd)</span>
                        <Bar value={d.pd} max={1} color={color} />
                      </div>
                      <div>
                        <span className="text-[10px] font-mono text-slate-500 block mb-1">Interception Ratio</span>
                        <Bar value={d.intercept_ratio} max={1} color={color} />
                      </div>
                      <div>
                        <span className="text-[10px] font-mono text-slate-500 block mb-1">False Alarm Rate (Pfa)</span>
                        <Bar value={d.pfa} max={0.1} color="#f43f5e" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary table */}
          <div className="rounded-xl overflow-hidden" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
            <div className="px-4 py-3" style={{ borderBottom: '1px solid #1f2d4a' }}>
              <h3 className="text-xs font-mono font-bold text-white">NUMERIC SUMMARY</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    {['Mode', 'Pd (%)', 'Pfa (%)', 'Intercept Ratio (%)', 'Avg Time (slots)', 'Total Hits'].map(h => (
                      <th key={h} className="px-4 py-2 text-left text-[10px] font-mono text-slate-400 uppercase"
                        style={{ borderBottom: '1px solid #1f2d4a' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {modes.map((mode, i) => {
                    const d = benchmarkData[mode];
                    const color = MODE_COLORS[mode] || '#00f0ff';
                    return (
                      <tr key={mode} style={{ background: i % 2 === 0 ? 'transparent' : 'rgba(15,31,58,0.3)' }}>
                        <td className="px-4 py-2.5 font-mono font-bold" style={{ color }}>{mode}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{(d.pd * 100).toFixed(1)}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{(d.pfa * 100).toFixed(2)}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{(d.intercept_ratio * 100).toFixed(1)}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{d.avg_time.toFixed(1)}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{d.total_hits}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          {isBenchmarking ? (
            <>
              <div className="text-4xl mb-4 animate-spin">⟳</div>
              <p className="font-mono text-sm">Running 5 × 200-slot simulations...</p>
            </>
          ) : (
            <>
              <BarChart2 className="w-12 h-12 mb-4 opacity-20" />
              <p className="font-mono text-sm">Click RUN BENCHMARK to compare all mission modes</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
