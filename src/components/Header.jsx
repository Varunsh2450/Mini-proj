import React from 'react';
import { Radio, Pause, Play, SkipForward, RotateCcw, Zap, Cpu } from 'lucide-react';

export default function Header({ state, isRunning, onStart, onPause, onStep, onReset, onModeChange, onInjectAnomaly }) {
  const { slot, missionMode, anomaly, metrics } = state;
  const isConnected = slot > 0 || isRunning;

  return (
    <header style={{ background: '#0a1628', borderBottom: '1px solid #1f2d4a' }} className="sticky top-0 z-40">
      <div className="max-w-[1720px] mx-auto px-4">
        <div className="flex items-center justify-between gap-3 h-14">
          {/* Logo */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="relative p-2 rounded-lg" style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.3)' }}>
              <Cpu className="w-5 h-5 text-ew-cyan animate-pulse" style={{ color: '#00f0ff' }} />
              <div className="absolute inset-0 rounded-lg border border-ew-cyan/30 animate-ping opacity-20 pointer-events-none"
                style={{ borderColor: 'rgba(0,240,255,0.3)' }} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-lg tracking-wider text-white">COGNISCAN-EW</span>
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded"
                  style={{ background: '#0f1f3a', border: '1px solid #1f2d4a', color: '#00f0ff' }}>
                  Research v2.0
                </span>
                <div className="flex items-center gap-1.5 ml-1">
                  <span className={`w-2 h-2 rounded-full ${isConnected ? 'animate-pulse' : ''}`}
                    style={{
                      background: isConnected ? '#10b981' : '#f43f5e',
                      boxShadow: isConnected ? '0 0 8px #10b981' : 'none'
                    }} />
                  <span className="text-[11px] font-mono text-slate-400">
                    {isConnected ? 'LIVE FEED' : 'STANDBY'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 font-sans tracking-wide">
                Cognitive Adaptive Spectrum Scanning &amp; Intelligent Interception Scheduler
              </p>
            </div>
          </div>

          {/* Mission mode + controls */}
          <div className="hidden lg:flex items-center gap-3">
            {/* Mission Mode */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg"
              style={{ background: 'rgba(6,13,26,0.8)', border: '1px solid #1f2d4a' }}>
              <span className="text-xs text-slate-400 font-mono">MISSION MODE:</span>
              <select
                value={missionMode}
                onChange={e => onModeChange(e.target.value)}
                className="bg-transparent text-xs font-mono font-semibold outline-none cursor-pointer"
                style={{ color: '#00f0ff' }}
              >
                <option value="ADAPTIVE" style={{ background: '#0f1f3a', color: 'white' }}>ADAPTIVE (Balanced)</option>
                <option value="DISCOVERY" style={{ background: '#0f1f3a', color: 'white' }}>DISCOVERY (High Explore)</option>
                <option value="TRACKING" style={{ background: '#0f1f3a', color: 'white' }}>TRACKING (Learned Emitters)</option>
                <option value="RAPID_INTERCEPT" style={{ background: '#0f1f3a', color: 'white' }}>RAPID INTERCEPT (Min Time)</option>
                <option value="INTELLIGENCE" style={{ background: '#0f1f3a', color: 'white' }}>INTELLIGENCE (Max Info Gain)</option>
              </select>
            </div>

            {/* Anomaly */}
            {anomaly ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg animate-pulse text-xs font-mono font-bold"
                style={{ background: 'rgba(244,63,94,0.2)', border: '1px solid #f43f5e', color: '#f43f5e' }}>
                <Zap className="w-3.5 h-3.5" />
                SPECTRUM ANOMALY: ADAPTIVE EXPLORATION
              </div>
            ) : (
              <button
                onClick={onInjectAnomaly}
                title="Simulates unexpected hostile hopping breakout"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono transition-all hover:border-ew-amber/60"
                style={{ background: '#0f1f3a', border: '1px solid #1f2d4a', color: '#d1d5db' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(245,158,11,0.6)'; e.currentTarget.style.color = '#f59e0b'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#1f2d4a'; e.currentTarget.style.color = '#d1d5db'; }}
              >
                <Zap className="w-3.5 h-3.5" style={{ color: '#f59e0b' }} />
                Inject Anomaly
              </button>
            )}
          </div>

          {/* Time slot + action buttons */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex flex-col items-end pr-2 font-mono">
              <span className="text-[10px] text-slate-400">TIME SLOT</span>
              <span className="text-sm font-bold text-white tracking-wider">T+{slot}</span>
            </div>

            <div className="flex items-center rounded-lg p-0.5"
              style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
              {isRunning ? (
                <button onClick={onPause} title="Pause"
                  className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold transition-all"
                  style={{ background: 'rgba(245,158,11,0.2)', color: '#f59e0b' }}>
                  <Pause className="w-3.5 h-3.5" />
                  <span>PAUSE</span>
                </button>
              ) : (
                <button onClick={onStart} title="Start Autonomous Scanning"
                  className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold transition-all"
                  style={{ background: 'rgba(16,185,129,0.2)', color: '#10b981' }}>
                  <Play className="w-3.5 h-3.5" />
                  <span>START</span>
                </button>
              )}
              <button onClick={onStep} disabled={isRunning} title="Step Single Slot"
                className="p-1.5 rounded transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                style={{ color: '#d1d5db' }}>
                <SkipForward className="w-4 h-4" />
              </button>
              <button onClick={onReset} title="Reset Environment"
                className="p-1.5 rounded transition-all"
                style={{ color: '#d1d5db' }}
                onMouseEnter={e => e.currentTarget.style.color = '#f43f5e'}
                onMouseLeave={e => e.currentTarget.style.color = '#d1d5db'}>
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
