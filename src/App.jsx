import React, { useState, useEffect, useRef, useCallback } from 'react';
import './index.css';
import { createInitialState, stepSimulation, runBenchmark } from './simulation';
import Header from './components/Header';
import NavTabs from './components/NavTabs';
import OverviewTab from './components/tabs/OverviewTab';
import SpectrumTab from './components/tabs/SpectrumTab';
import BandIntelTab from './components/tabs/BandIntelTab';
import DecisionTab from './components/tabs/DecisionTab';
import WhatIfTab from './components/tabs/WhatIfTab';
import BenchmarkTab from './components/tabs/BenchmarkTab';
import AboutTab from './components/tabs/AboutTab';
import BandModal from './components/BandModal';

export default function App() {
  const [state, setState] = useState(createInitialState());
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedBand, setSelectedBand] = useState(null);
  const [benchmarkData, setBenchmarkData] = useState(null);
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const intervalRef = useRef(null);

  const isRunning = state.running;

  const handleStart = useCallback(() => {
    setState(s => ({ ...s, running: true }));
  }, []);

  const handlePause = useCallback(() => {
    setState(s => ({ ...s, running: false }));
  }, []);

  const handleStep = useCallback(() => {
    setState(s => stepSimulation({ ...s, running: false }));
  }, []);

  const handleReset = useCallback(() => {
    setState(createInitialState());
    setBenchmarkData(null);
  }, []);

  const handleModeChange = useCallback((mode) => {
    setState(s => ({ ...s, missionMode: mode }));
  }, []);

  const handleInjectAnomaly = useCallback(() => {
    setState(s => ({ ...s, anomaly: true }));
    setTimeout(() => setState(s => ({ ...s, anomaly: false })), 8000);
  }, []);

  const handleBenchmark = useCallback(() => {
    setIsBenchmarking(true);
    setTimeout(() => {
      const results = runBenchmark();
      setBenchmarkData(results);
      setIsBenchmarking(false);
      setActiveTab('benchmark');
    }, 1200);
  }, []);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setState(s => stepSimulation(s));
      }, 600);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [isRunning]);

  const renderTab = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewTab state={state} onSelectBand={setSelectedBand} onNavigateTab={setActiveTab} />;
      case 'spectrum':
        return <SpectrumTab state={state} onSelectBand={setSelectedBand} />;
      case 'band_intel':
        return <BandIntelTab state={state} onSelectBand={setSelectedBand} />;
      case 'decision':
        return <DecisionTab state={state} />;
      case 'whatif':
        return <WhatIfTab state={state} />;
      case 'benchmark':
        return <BenchmarkTab benchmarkData={benchmarkData} isBenchmarking={isBenchmarking} onRun={handleBenchmark} />;
      case 'about':
        return <AboutTab />;
      default:
        return <OverviewTab state={state} onSelectBand={setSelectedBand} onNavigateTab={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen" style={{ background: '#060d1a' }}>
      <div className="scanline" />
      <Header
        state={state}
        isRunning={isRunning}
        onStart={handleStart}
        onPause={handlePause}
        onStep={handleStep}
        onReset={handleReset}
        onModeChange={handleModeChange}
        onInjectAnomaly={handleInjectAnomaly}
      />
      <NavTabs activeTab={activeTab} onTabChange={setActiveTab} onBenchmark={handleBenchmark} />
      <main className="max-w-[1720px] mx-auto px-4 py-5">
        {renderTab()}
      </main>
      {selectedBand && (
        <BandModal
          band={selectedBand}
          onClose={() => setSelectedBand(null)}
          onWhatIf={(bandId) => { setActiveTab('whatif'); setSelectedBand(null); }}
        />
      )}
    </div>
  );
}
