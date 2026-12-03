import React from 'react';
import { Info, Cpu, Radio, GitBranch, FlaskConical } from 'lucide-react';

export default function AboutTab() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Hero */}
      <div className="p-8 rounded-xl text-center"
        style={{ background: 'linear-gradient(135deg, #0f1f3a 0%, #0a1628 50%, #0f1f3a 100%)', border: '1px solid #1f2d4a' }}>
        <div className="flex justify-center mb-4">
          <div className="p-4 rounded-2xl" style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.3)' }}>
            <Cpu className="w-10 h-10" style={{ color: '#00f0ff' }} />
          </div>
        </div>
        <h1 className="text-2xl font-mono font-black text-white tracking-wider mb-2">COGNISCAN-EW</h1>
        <div className="inline-block px-3 py-1 rounded-full text-xs font-mono mb-4"
          style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.3)', color: '#00f0ff' }}>
          Research v2.0 — Cognitive Electronic Warfare Scanner
        </div>
        <p className="text-sm text-slate-300 font-sans leading-relaxed max-w-2xl mx-auto">
          <strong style={{ color: '#00f0ff' }}>COGNISCAN-EW</strong> does not blindly sweep the spectrum. It continuously learns emitter behaviour, predicts <strong style={{ color: '#10b981' }}>WHERE</strong> and <strong style={{ color: '#f59e0b' }}>WHEN</strong> transmissions are likely to occur, and dynamically schedules the receiver's next frequency and dwell time using interception probability, information gain, uncertainty, and scan cost.
        </p>
      </div>

      {/* Key concepts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[
          {
            icon: Radio, color: '#00f0ff',
            title: 'Cognitive Spectrum Scanning',
            desc: 'Unlike traditional swept receivers, COGNISCAN-EW uses a Bayesian belief state over each frequency band to decide where to look next. Each scan updates the posterior probability of emitter activity.',
          },
          {
            icon: GitBranch, color: '#a855f7',
            title: 'Adaptive Mission Modes',
            desc: 'Five mission modes — ADAPTIVE, DISCOVERY, TRACKING, RAPID INTERCEPT, and INTELLIGENCE — each tune the explore/exploit balance of the scheduling algorithm to match operational goals.',
          },
          {
            icon: FlaskConical, color: '#f59e0b',
            title: 'Counterfactual Analysis',
            desc: 'The What-If Lab allows analysts to simulate alternate scanning decisions: "What if we had scanned Band X under TRACKING mode instead?" — evaluating predicted Pd, IG, and dwell time.',
          },
          {
            icon: Cpu, color: '#10b981',
            title: 'Digital Twin Ground Truth',
            desc: 'A synthetic emitter environment simulates frequency-hopping emitters with configurable hop periods. The digital twin provides ground truth for evaluating the scanner\'s detection accuracy.',
          },
        ].map(item => (
          <div key={item.title} className="p-5 rounded-xl"
            style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg"
                style={{ background: `${item.color}18`, border: `1px solid ${item.color}40` }}>
                <item.icon className="w-5 h-5" style={{ color: item.color }} />
              </div>
              <h3 className="text-sm font-mono font-bold text-white">{item.title}</h3>
            </div>
            <p className="text-xs text-slate-400 font-sans leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* Metrics explained */}
      <div className="p-5 rounded-xl" style={{ background: '#0f1f3a', border: '1px solid #1f2d4a' }}>
        <h3 className="text-sm font-mono font-bold text-white mb-4">KEY METRICS EXPLAINED</h3>
        <div className="space-y-3">
          {[
            ['Pd — Probability of Detection', 'Fraction of true transmissions that the scanner successfully intercepts. High Pd = effective detection.', '#00f0ff'],
            ['Pfa — Probability of False Alarm', 'Rate at which the scanner reports a signal when none exists. Lower is better.', '#f43f5e'],
            ['Interception Ratio', 'Total hits divided by total ground-truth transmissions. The primary mission effectiveness metric.', '#10b981'],
            ['Information Gain', 'Reduction in entropy per scan. High IG means the scan revealed significant new information about emitter state.', '#a855f7'],
            ['Uncertainty (Entropy)', 'Shannon entropy of the channel\'s belief distribution. High uncertainty = unknown band state = exploration target.', '#f59e0b'],
          ].map(([title, desc, color]) => (
            <div key={title} className="flex gap-3 pb-3" style={{ borderBottom: '1px solid rgba(31,45,74,0.5)' }}>
              <div className="w-1 rounded-full flex-shrink-0 self-stretch" style={{ background: color }} />
              <div>
                <span className="text-xs font-mono font-bold" style={{ color }}>{title}</span>
                <p className="text-xs text-slate-400 font-sans mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="text-center py-4">
        <p className="text-xs text-slate-500 font-mono">COGNISCAN-EW © 2024 — Electronic Warfare Research Platform</p>
      </div>
    </div>
  );
}
