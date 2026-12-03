import React from 'react';
import { LayoutDashboard, Radio, Layers, GitBranch, FlaskConical, BarChart2, Info } from 'lucide-react';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'spectrum', label: 'Spectrum Map', icon: Radio },
  { id: 'band_intel', label: 'Band Intelligence', icon: Layers },
  { id: 'decision', label: 'Decision Engine', icon: GitBranch },
  { id: 'whatif', label: 'What-If Lab', icon: FlaskConical },
  { id: 'benchmark', label: 'Benchmark', icon: BarChart2 },
  { id: 'about', label: 'About', icon: Info },
];

export default function NavTabs({ activeTab, onTabChange }) {
  return (
    <div style={{ background: '#0a1628', borderBottom: '1px solid #1f2d4a' }}
      className="sticky top-14 z-30">
      <div className="max-w-[1720px] mx-auto px-4 overflow-x-auto no-scrollbar">
        <nav className="flex items-center gap-1 py-1">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-medium whitespace-nowrap transition-all"
                style={active ? {
                  background: 'rgba(0,240,255,0.15)',
                  color: '#00f0ff',
                  border: '1px solid rgba(0,240,255,0.4)',
                  boxShadow: '0 0 10px rgba(0,240,255,0.15)',
                } : {
                  color: '#94a3b8',
                  border: '1px solid transparent',
                }}
                onMouseEnter={e => { if (!active) { e.currentTarget.style.color = '#e2e8f0'; e.currentTarget.style.background = 'rgba(15,31,58,0.6)'; } }}
                onMouseLeave={e => { if (!active) { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'transparent'; } }}
              >
                <Icon className="w-3.5 h-3.5" style={{ color: active ? '#00f0ff' : '#64748b' }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
