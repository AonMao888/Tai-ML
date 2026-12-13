import React, { useCallback, useEffect, useRef, useState } from 'react';
import './styles/moba.css';
import HeroSelectModal from './components/ui/HeroSelectModal';
import MobaHud from './components/ui/MobaHud';
import MatchEndModal from './components/ui/MatchEndModal';
import BattleSimulation3D from './components/three/BattleSimulation3D';
import { DEFAULT_HERO_ID, getHeroById } from './data/heroesData';
import { DEFAULT_ARENA_ID, getArenaTheme } from './data/arenaThemes';
import {
  loadMatchStats,
  loadSelectedArena,
  loadSelectedHero,
  loadSettings,
  resetArenaProgress,
  saveSelectedArena,
  saveSelectedHero,
  saveSettings,
  recordMatchResult,
} from './utils/storage';
import { soundEffects } from './utils/soundEffects';

const PHASE = {
  HERO_SELECT: 'HERO_SELECT',
  IN_MATCH: 'IN_MATCH',
  MATCH_END: 'MATCH_END',
};

function App() {
  const [phase, setPhase] = useState(PHASE.HERO_SELECT);
  const [selectedHeroId, setSelectedHeroId] = useState(() => {
    const stored = loadSelectedHero();
    return stored ? getHeroById(stored).id : DEFAULT_HERO_ID;
  });
  const [selectedArenaId, setSelectedArenaId] = useState(() => {
    const stored = loadSelectedArena();
    return stored ? getArenaTheme(stored).id : DEFAULT_ARENA_ID;
  });
  const [settings, setSettings] = useState(() => loadSettings());
  const [matchStats, setMatchStats] = useState(() => loadMatchStats());
  const [matchId, setMatchId] = useState(0);
  const [result, setResult] = useState(null);
  const simRef = useRef(null);

  useEffect(() => {
    saveSettings(settings);
    soundEffects.setMuted(Boolean(settings.muted));
  }, [settings]);

  const updateSettings = useCallback((partial) => {
    setSettings((current) => ({ ...current, ...partial }));
  }, []);

  const selectHero = useCallback((heroId) => {
    setSelectedHeroId(heroId);
    saveSelectedHero(heroId);
  }, []);

  const selectArena = useCallback((arenaId) => {
    const resolved = getArenaTheme(arenaId).id;
    setSelectedArenaId(resolved);
    saveSelectedArena(resolved);
  }, []);

  const startMatch = useCallback(() => {
    soundEffects.init();
    setResult(null);
    setMatchId((value) => value + 1);
    setPhase(PHASE.IN_MATCH);
  }, []);

  const handleMatchEnd = useCallback((matchResult) => {
    setResult(matchResult);
    setPhase(PHASE.MATCH_END);
    const nextStats = recordMatchResult(matchResult);
    setMatchStats(nextStats);
    saveSelectedHero(matchResult.heroId);
  }, []);

  const playAgain = useCallback(() => {
    setResult(null);
    setMatchId((value) => value + 1);
    setPhase(PHASE.IN_MATCH);
  }, []);

  const changeHero = useCallback(() => {
    setResult(null);
    setPhase(PHASE.HERO_SELECT);
  }, []);

  const restartMatch = useCallback(() => {
    setResult(null);
    setMatchId((value) => value + 1);
    setPhase(PHASE.IN_MATCH);
  }, []);

  const toggleMute = useCallback(() => {
    soundEffects.init();
    updateSettings({ muted: !settings.muted });
  }, [settings.muted, updateSettings]);

  const resetProgress = useCallback(() => {
    const confirmed = window.confirm(
      'Reset match history, wins, and hero preference? Audio and camera settings will be kept.',
    );
    if (!confirmed) return;
    resetArenaProgress();
    setMatchStats(loadMatchStats());
    setSelectedHeroId(DEFAULT_HERO_ID);
    saveSelectedHero(DEFAULT_HERO_ID);
  }, []);

  return (
    <div className="app-shell">
      {phase === PHASE.HERO_SELECT && (
        <HeroSelectModal
          selectedHeroId={selectedHeroId}
          onSelectHero={selectHero}
          selectedArenaId={selectedArenaId}
          onSelectArena={selectArena}
          onStart={startMatch}
          matchStats={matchStats}
          settings={settings}
          onToggleMute={toggleMute}
          onResetProgress={resetProgress}
        />
      )}

      {phase !== PHASE.HERO_SELECT && (
        <div className="battle-stage">
          <BattleSimulation3D
            key={matchId}
            hero={getHeroById(selectedHeroId)}
            matchId={matchId}
            arenaId={selectedArenaId}
            simRef={simRef}
            onMatchEnd={handleMatchEnd}
            settings={settings}
            onSettingsChange={updateSettings}
          />
          {phase === PHASE.IN_MATCH && (
            <MobaHud
              key={`hud-${matchId}`}
              simRef={simRef}
              arenaId={selectedArenaId}
              settings={settings}
              onSettingsChange={updateSettings}
              onRestart={restartMatch}
            />
          )}
          {phase === PHASE.MATCH_END && result && (
            <MatchEndModal
              result={result}
              matchStats={matchStats}
              onPlayAgain={playAgain}
              onChangeHero={changeHero}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default App;
