/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ThreeGameCanvas } from './components/ThreeGameCanvas';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { MissionsModal } from './components/MissionsModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { DailyRewardsModal } from './components/DailyRewardsModal';
import { ActivePowerUp, GameCharacter, GameSettings, Language, UserProgress } from './types';
import { loadUserProgress, saveUserProgress, loadGameSettings, saveGameSettings, INITIAL_CHARACTERS, getTodayString, getXpNeededForLevel } from './utils/storage';
import { TRANSLATIONS } from './utils/translations';
import { audioSystem } from './utils/audio';
import { 
  Coins, Sparkles, Trophy, Award, Settings, ShoppingBag, Play, Pause, X, RotateCcw, 
  Home, User, Gift, Clock, HelpCircle, ArrowRight, Check, Shield, Volume2,
  Magnet, Zap, Flame
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Load local state
  const [progress, setProgress] = useState<UserProgress>(() => loadUserProgress());
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());

  // Game active runs states
  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'gameover'>('idle');
  const [score, setScore] = useState(0);
  const [distance, setDistance] = useState(0);
  const [coinsGathered, setCoinsGathered] = useState(0);
  const [gemsGathered, setGemsGathered] = useState(0);

  const [activePowerUps, setActivePowerUps] = useState<ActivePowerUp[]>([]);
  const [difficultyMultiplier, setDifficultyMultiplier] = useState(1.0);

  // Modal displays toggle
  const [showSettings, setShowSettings] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showDailyRewards, setShowDailyRewards] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // High score registry form trigger
  const [showRecordClaim, setShowRecordClaim] = useState(false);
  const [recordName, setRecordName] = useState('Jake');

  // Level Up announcement popup
  const [levelUpToast, setLevelUpToast] = useState<{ show: boolean; level: number }>({ show: false, level: 1 });

  const activeChar = INITIAL_CHARACTERS.find(c => c.id === progress.selectedCharacterId) || INITIAL_CHARACTERS[0];
  const t = TRANSLATIONS[settings.language];

  // Auto-save adjustments
  const handleUpdateProgress = (updatedProgress: UserProgress) => {
    setProgress(updatedProgress);
    saveUserProgress(updatedProgress);
  };

  const handleUpdateSettings = (updatedSettings: GameSettings) => {
    setSettings(updatedSettings);
    saveGameSettings(updatedSettings);
    // sync visual volumes instantly
    audioSystem.setVolumes(updatedSettings.musicVolume, updatedSettings.sfxVolume);
  };

  // --- AUDIO CYCLE CONTROLLER ---
  // Start or halt system music depending on ongoing run state
  useEffect(() => {
    if (status === 'running' && settings.musicVolume > 0) {
      audioSystem.startMusic();
    } else {
      audioSystem.stopMusic();
    }
  }, [status, settings.musicVolume]);

  // Clean-up music on unmount
  useEffect(() => {
    return () => {
      audioSystem.stopMusic();
    };
  }, []);

  // --- LIVE POWERUP COUNTDOWNS ---
  useEffect(() => {
    if (status !== 'running') return;

    const interval = setInterval(() => {
      setActivePowerUps(prev => {
        const next = prev
          .map(p => ({ ...p, timeLeft: p.timeLeft - 0.1 }))
          .filter(p => p.timeLeft > 0);
        return next;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [status]);

  // --- PROGRESSIVE SPEED / DIFFICULTY MULTIPLIER ---
  useEffect(() => {
    if (status !== 'running') {
      setDifficultyMultiplier(1.0);
      return;
    }

    const interval = setInterval(() => {
      setDifficultyMultiplier(curr => {
        // increase current speed factor by 2% other 2.5 seconds, cap at 2.4X top speed
        const next = curr + 0.02;
        return next > 2.45 ? 2.45 : next;
      });
    }, 2500);

    return () => clearInterval(interval);
  }, [status]);

  // --- DECOUPLED GESTURES AND POWERUP ACTION EVENT BINDINGS ---
  useEffect(() => {
    const handleJumpEvent = () => {
      setProgress(p => {
        const updatedMissions = p.missions.map(m => {
          if (m.type === 'jump_count') {
            const nextVal = m.current + 1;
            return { ...m, current: nextVal, completed: nextVal >= m.target };
          }
          return m;
        });
        const nextProgress = { ...p, missions: updatedMissions };
        saveUserProgress(nextProgress);
        return nextProgress;
      });
    };

    const handleSlideEvent = () => {
      setProgress(p => {
        const updatedMissions = p.missions.map(m => {
          if (m.type === 'slide_count') {
            const nextVal = m.current + 1;
            return { ...m, current: nextVal, completed: nextVal >= m.target };
          }
          return m;
        });
        const nextProgress = { ...p, missions: updatedMissions };
        saveUserProgress(nextProgress);
        return nextProgress;
      });
    };

    const handlePowerUpCollected = (e: Event) => {
      const pId = (e as CustomEvent).detail;
      // Fetch user upgrade timings
      const matchedUpgrade = progress.upgrades.find(u => u.id === pId);
      const lvl = matchedUpgrade ? matchedUpgrade.currentLevel : 1;
      const baseDur = matchedUpgrade ? matchedUpgrade.baseDuration : 8;
      const bonus = matchedUpgrade ? matchedUpgrade.durationBonusPerLevel : 2;
      const calculatedDuration = baseDur + (lvl - 1) * bonus;

      setActivePowerUps(prev => {
        const filtered = prev.filter(p => p.id !== pId);
        return [...filtered, { id: pId, timeLeft: calculatedDuration, duration: calculatedDuration }];
      });
    };

    window.addEventListener('gesture_jump', handleJumpEvent);
    window.addEventListener('gesture_slide', handleSlideEvent);
    window.addEventListener('powerup_collected', handlePowerUpCollected);

    return () => {
      window.removeEventListener('gesture_jump', handleJumpEvent);
      window.removeEventListener('gesture_slide', handleSlideEvent);
      window.removeEventListener('powerup_collected', handlePowerUpCollected);
    };
  }, [progress.upgrades]);

  // --- BUTTON CLICKS INTEGRATIONS ---
  const launchActiveRun = () => {
    audioSystem.playClick();
    
    // reset active metrics
    setScore(0);
    setDistance(0);
    setCoinsGathered(0);
    setGemsGathered(0);
    setActivePowerUps([]);
    setStatus('running');
  };

  const handlePauseToggle = () => {
    audioSystem.playClick();
    if (status === 'running') {
      setStatus('paused');
    } else if (status === 'paused') {
      setStatus('running');
    }
  };

  const handleRestartRun = () => {
    audioSystem.playClick();
    launchActiveRun();
  };

  const handleGoHome = () => {
    audioSystem.playClick();
    setStatus('idle');
  };

  // --- GAME OVER COMPUTATION SYSTEMS ---
  const handleGameCrashOver = (
    finalScore: number, 
    finalCoins: number, 
    finalGems: number, 
    finalDistance: number
  ) => {
    // Process game results statistics
    const statsCopy = { ...progress.stats };
    statsCopy.runsPlayed += 1;
    statsCopy.totalCoins += finalCoins;
    statsCopy.totalGems += finalGems;
    statsCopy.totalDistance += finalDistance;

    if (finalScore > statsCopy.highestScore) {
      statsCopy.highestScore = finalScore;
    }
    if (finalDistance > statsCopy.highestDistance) {
      statsCopy.highestDistance = finalDistance;
    }

    // XP calculation: (Score / 5) + (Distance * 2) + (CoinsCollected * 10)
    const gainedXp = Math.floor(finalScore / 5 + finalDistance * 2 + finalCoins * 10);
    let cumulativeXp = statsCopy.currentXP + gainedXp;
    let currentLvl = statsCopy.currentLevel;
    let nextThresholdMax = statsCopy.nextLevelXP;

    let leveledUp = false;

    while (cumulativeXp >= nextThresholdMax) {
      cumulativeXp -= nextThresholdMax;
      currentLvl += 1;
      nextThresholdMax = getXpNeededForLevel(currentLvl);
      leveledUp = true;
    }

    statsCopy.currentXP = cumulativeXp;
    statsCopy.currentLevel = currentLvl;
    statsCopy.nextLevelXP = nextThresholdMax;

    if (leveledUp) {
      setLevelUpToast({ show: true, level: currentLvl });
      audioSystem.playUpgrade();
      setTimeout(() => {
        setLevelUpToast({ show: false, level: 1 });
      }, 3500);
    }

    // Upgrade daily missions metrics
    const updatedMissions = progress.missions.map((m) => {
      let valueToAdd = 0;
      if (m.type === 'coins_single_run') {
        // checks single highest bounds
        if (finalCoins > m.current) valueToAdd = finalCoins - m.current;
      } else if (m.type === 'distance_single_run') {
        if (finalDistance > m.current) valueToAdd = finalDistance - m.current;
      } else if (m.type === 'gems_total') {
        valueToAdd = finalGems;
      } else if (m.type === 'collect_magnet') {
        const collectedMagnet = activePowerUps.some(act => act.id === 'magnet');
        if (collectedMagnet) valueToAdd = 1;
      }
      
      const newAmt = m.current + valueToAdd;
      return {
        ...m,
        current: newAmt,
        completed: m.completed || newAmt >= m.target
      };
    });

    // Update Achievement numbers
    const updatedAchievements = progress.achievements.map((ach) => {
      let addVal = 0;
      if (ach.id === 'ach_gold_hoarder') {
        addVal = finalCoins;
      } else if (ach.id === 'ach_gem_miner') {
        addVal = finalGems;
      } else if (ach.id === 'ach_total_runs') {
        addVal = 1;
      } else if (ach.id === 'ach_distance_hero') {
        addVal = finalDistance;
      }

      const nextVal = ach.current + addVal;
      return {
        ...ach,
        current: nextVal,
        completed: ach.completed || nextVal >= ach.target,
        progressPercent: Math.min((nextVal / ach.target) * 100, 100)
      };
    });

    // Save wallet changes
    const updatedProgress = {
      ...progress,
      coins: progress.coins + finalCoins,
      gems: progress.gems + finalGems,
      stats: statsCopy,
      missions: updatedMissions,
      achievements: updatedAchievements
    };

    setProgress(updatedProgress);
    saveUserProgress(updatedProgress);

    // Set interactive highscore claims if scores exceed any in top 10 local lists
    const minHighScore = progress.leaderboards.local.length >= 10 
      ? Math.min(...progress.leaderboards.local.map(row => row.score))
      : -1;

    if (finalScore > minHighScore || progress.leaderboards.local.length < 10) {
      setRecordName(progress.leaderboards.local[0]?.name || 'Jake');
      setShowRecordClaim(true);
    }

    setStatus('gameover');
  };

  const registerRecordClassification = () => {
    audioSystem.playUpgrade();
    const cleanTag = recordName.trim() || 'Guest';
    
    const newEntry = {
      name: cleanTag,
      score: score,
      date: getTodayString(),
      character: progress.selectedCharacterId
    };

    const updatedLocal = [...progress.leaderboards.local, newEntry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10); // cap to top 10 scores
    
    const nextProgress = {
      ...progress,
      leaderboards: {
        ...progress.leaderboards,
        local: updatedLocal
      }
    };

    setProgress(nextProgress);
    saveUserProgress(nextProgress);
    setShowRecordClaim(false);
  };

  return (
    <div className="w-full h-full bg-slate-950 font-sans relative flex items-center justify-center text-white overflow-hidden select-none" id="subway_app_main">
      
      {/* 1. THREE.JS GAME VIEW GRID */}
      <ThreeGameCanvas 
        status={status}
        score={score}
        distance={distance}
        coins={coinsGathered}
        gems={gemsGathered}
        character={activeChar}
        activePowerUps={activePowerUps}
        settings={settings}
        onCoinsCollected={(c) => setCoinsGathered(prev => prev + c)}
        onGemsCollected={(g) => setGemsGathered(prev => prev + g)}
        onDistanceUpdated={(m) => setDistance(m)}
        onScoreUpdated={(s) => setScore(s)}
        onShieldDestroyed={() => {
          setActivePowerUps(prev => prev.filter(p => p.id !== 'shield'));
        }}
        onHoverboardDestroyed={() => {
          setActivePowerUps(prev => prev.filter(p => p.id !== 'hoverboard'));
        }}
        onGameOver={handleGameCrashOver}
        difficultyMultiplier={difficultyMultiplier}
      />

      {/* 2. MAIN HUB OVERLAYS (Shown when idle in menu) */}
      {status === 'idle' && (
        <div 
          className="absolute inset-0 z-40 flex flex-col justify-between p-6 bg-gradient-to-b from-blue-400 to-blue-200 overflow-hidden"
          id="idle_welcome_hud"
        >
          {/* Skyline Cityscape Background Layer (from Design HTML style parameters) */}
          <div className="absolute bottom-[200px] inset-x-0 flex justify-around items-end opacity-20 px-8 pointer-events-none select-none -z-10">
            <div className="w-16 h-64 bg-slate-800 rounded-t-xl" />
            <div className="w-24 h-[340px] bg-slate-700 rounded-t-xl" />
            <div className="w-16 h-48 bg-slate-900 rounded-t-xl" />
            <div className="w-20 h-72 bg-slate-800 rounded-t-xl" />
            <div className="w-28 h-[390px] bg-slate-700 rounded-t-xl" />
            <div className="w-16 h-[260px] bg-slate-900 rounded-t-xl" />
          </div>

          {/* Top Status and Currency Bar */}
          <div className="flex items-center justify-between w-full pointer-events-auto">
            {/* Level & XP Gauge */}
            <div className="flex items-center gap-3 bg-black/45 p-2 px-3 border-2 border-white/20 rounded-full shadow-lg backdrop-blur-md">
              <div className="w-8 h-8 bg-pink-500 rounded-full flex items-center justify-center font-black text-white text-xs border-2 border-white shadow-md italic">
                {progress.stats.currentLevel}
              </div>
              <div className="text-left w-20">
                <p className="text-[9px] font-black uppercase tracking-wider text-pink-300">Level Rank</p>
                <div className="h-1.5 w-full bg-slate-950/50 rounded-full overflow-hidden mt-0.5 border border-white/10">
                  <div 
                    className="h-full bg-pink-500"
                    style={{ width: `${(progress.stats.currentXP / progress.stats.nextLevelXP) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Currency wallets in high density theme */}
            <div className="flex items-center gap-2.5">
              {/* Gold Coins wallet */}
              <div className="flex items-center gap-2 bg-black/45 pl-3 pr-4.5 py-1.5 rounded-full border-2 border-white/20 text-yellow-300 font-sans font-black italic text-sm shadow-lg backdrop-blur-md">
                <div className="w-4 h-4 bg-yellow-400 rounded-full border border-yellow-700 animate-spin-slow" />
                <span>{progress.coins.toLocaleString()}</span>
              </div>
              
              {/* Turquoise Gems wallet */}
              <div className="flex items-center gap-2 bg-black/45 pl-3 pr-4.5 py-1.5 rounded-full border-2 border-white/20 text-emerald-300 font-sans font-black italic text-sm shadow-lg backdrop-blur-md">
                <div className="w-4 h-4 bg-emerald-405 border border-emerald-700 rotate-45 rounded-sm" />
                <span>{progress.gems.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Centered App title branding */}
          <div className="text-center my-auto space-y-4 pointer-events-auto">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="space-y-1.5"
            >
              <h1 className="text-5xl sm:text-7xl font-sans font-black tracking-tighter uppercase text-white italic drop-shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
                SUBWAY <span className="text-pink-500 drop-shadow-[0_0_8px_rgba(236,72,153,0.5)]">RUNNER</span>
              </h1>
              <div className="inline-block px-4 py-1 bg-indigo-600 rounded-full border-2 border-white/30 shadow-md">
                <span className="text-3xs font-sans font-black uppercase tracking-widest text-indigo-100">
                  🎮 3D WebGL Arcade Dashboard 🎮
                </span>
              </div>
            </motion.div>

            {/* Quick Tutorial info details */}
            <div className="max-w-xs mx-auto p-4 bg-black/50 rounded-2xl border-2 border-white/15 space-y-1 text-center shadow-2xl backdrop-blur-md">
              <span className="text-3xs font-mono uppercase tracking-widest text-[#00ffcc] font-black flex items-center justify-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Runner Controls
              </span>
              <p className="text-xs text-slate-100 font-sans font-medium">{t.tutorialSwipes}</p>
              <p className="text-[10px] text-slate-400 font-sans">{t.tutorialSpace}</p>
            </div>

            {/* Swipe up interaction indicator overlay */}
            <div className="pointer-events-none opacity-40 flex flex-col items-center justify-center gap-1.5 pt-2">
              <div className="w-12 h-12 border-4 border-dashed border-white rounded-full flex items-center justify-center animate-spin-slow">
                <ArrowRight className="w-5 h-5 text-white -rotate-90 animate-bounce" />
              </div>
              <div className="text-center font-black italic text-[9px] tracking-widest text-white uppercase">SWIPE UP TO JUMP</div>
            </div>
          </div>

          {/* Bottom Dock Menu controls based on High Density Layout (Tactile physical cockpit) */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 w-full max-w-2xl mx-auto bg-black/45 p-4 rounded-[32px] border-2 border-white/20 shadow-2xl shrink-0 backdrop-blur-md relative pointer-events-auto">
            
            {/* Left Wing Dock: Shop, Missions, Gifts */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Runner Shop button */}
              <button
                onClick={() => { audioSystem.playClick(); setShowShop(true); }}
                className="flex flex-col items-center group cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                title={t.shop}
              >
                <div className="w-12 h-12 bg-indigo-600/80 rounded-2xl border-2 border-white/30 flex items-center justify-center shadow-lg">
                  <ShoppingBag className="w-5.5 h-5.5 text-white" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-tighter text-indigo-200 mt-1">{t.shop}</span>
              </button>

              {/* Missions button */}
              <button
                onClick={() => { audioSystem.playClick(); setShowMissions(true); }}
                className="flex flex-col items-center group cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                title={t.missions}
              >
                <div className="w-12 h-12 bg-amber-500/80 rounded-2xl border-2 border-white/30 flex items-center justify-center shadow-lg">
                  <Trophy className="w-5.5 h-5.5 text-slate-950" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-tighter text-amber-200 mt-1">{t.missions}</span>
              </button>

              {/* Gifts (Daily Calendar) button */}
              <button
                onClick={() => { audioSystem.playClick(); setShowDailyRewards(true); }}
                className="flex flex-col items-center group cursor-pointer relative hover:scale-105 active:scale-95 transition-transform"
                title={t.dailyRewards}
              >
                {progress.lastClaimedDailyRewardDate !== getTodayString() && (
                  <div className="absolute top-0 right-1 w-2.5 h-2.5 rounded-full bg-pink-500 animate-ping z-10" />
                )}
                <div className="w-12 h-12 bg-pink-500/80 rounded-2xl border-2 border-white/30 flex items-center justify-center shadow-lg">
                  <Gift className="w-5.5 h-5.5 text-white animate-pulse" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-tighter text-pink-200 mt-1">Gifts</span>
              </button>
            </div>

            {/* Giant Physical Tactile PLAY button from Design specifications page */}
            <button 
              onClick={launchActiveRun}
              className="px-10 sm:px-14 py-4.5 bg-gradient-to-b from-green-400 to-green-600 rounded-[36px] border-b-8 border-green-800 shadow-[0_8px_20px_rgba(0,0,0,0.4)] hover:brightness-110 active:translate-y-[4px] active:border-b-0 transition-all cursor-pointer text-center select-none"
              id="tap_to_play_cta"
            >
              <span className="text-3xl sm:text-4xl font-sans font-black italic uppercase tracking-tighter text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                PLAY
              </span>
            </button>

            {/* Right Wing Dock: Leaderboards, Settings, stats specs */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Leaderboard button */}
              <button
                onClick={() => { audioSystem.playClick(); setShowLeaderboard(true); }}
                className="flex flex-col items-center group cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                title={t.leaderboard}
              >
                <div className="w-12 h-12 bg-cyan-600/80 rounded-2xl border-2 border-white/30 flex items-center justify-center shadow-lg">
                  <Award className="w-5.5 h-5.5 text-white" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-tighter text-cyan-200 mt-1">Ranks</span>
              </button>

              {/* Game Setup options button */}
              <button
                onClick={() => { audioSystem.playClick(); setShowSettings(true); }}
                className="flex flex-col items-center group cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                title={t.settings}
              >
                <div className="w-12 h-12 bg-slate-800 rounded-2xl border-2 border-white/30 flex items-center justify-center shadow-lg">
                  <Settings className="w-5.5 h-5.5 text-white" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-tighter text-slate-300 mt-1">Setup</span>
              </button>

              {/* Stats / Help modal panel button */}
              <button
                onClick={() => { audioSystem.playClick(); setShowHelp(true); }}
                className="flex flex-col items-center group cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                title="Help"
              >
                <div className="w-12 h-12 bg-purple-600/80 rounded-2xl border-2 border-white/30 flex items-center justify-center shadow-lg">
                  <HelpCircle className="w-5.5 h-5.5 text-white" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-tighter text-purple-200 mt-1">Stats</span>
              </button>
            </div>

          </div>
        </div>
      )}


      {/* 3. ACTIVE GAMEPLAY DASHBOARD HEADS-UP OVERLAYS */}
      {status === 'running' && (
        <div 
          className="absolute inset-0 z-30 pointer-events-none p-6 flex flex-col justify-between"
          id="active_gameplay_hud"
        >
          {/* Top Row elements: Score/Multipliers (Left), Distance meter (Center), Collectibles (Right) */}
          <div className="flex items-start justify-between w-full">
            
            {/* Left Score Block from Design HTML styling */}
            <div className="flex flex-col gap-1.5 pointer-events-auto">
              <div className="flex items-baseline gap-3 bg-black/50 px-5 py-2 rounded-full border-2 border-white/20 shadow-lg backdrop-blur-sm">
                <span className="text-3xs font-black text-blue-300 uppercase tracking-tighter italic">Score</span>
                <span className="text-3xl font-black italic text-white tracking-widest">{String(score).padStart(6, '0')}</span>
                <span className="text-base font-black text-pink-500 italic">x{Math.floor(difficultyMultiplier * 10)}</span>
              </div>
              <div className="flex items-baseline gap-2 bg-black/50 px-4 py-1.5 rounded-full border-2 border-white/20 w-fit shadow-md">
                <span className="text-3xs font-black text-yellow-300 uppercase tracking-tighter italic">Best</span>
                <span className="text-sm font-bold italic text-yellow-100">{progress.stats.highestScore.toLocaleString()}</span>
              </div>
            </div>

            {/* Center Distance tracker from Design HTML styling */}
            <div className="absolute top-6 left-1/2 -translate-x-1/2 pointer-events-none select-none">
              <div className="bg-black/55 px-6 py-2 rounded-full border-2 border-white/15 flex items-center gap-3 shadow-2xl backdrop-blur-xs">
                <div className="w-2.5 h-2.5 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-xs font-black tracking-widest text-slate-200 uppercase italic whitespace-nowrap">
                  {distance}m RUN
                </span>
                <div className="w-20 h-1 bg-slate-850 rounded-full overflow-hidden hidden sm:block border border-white/5">
                  <div 
                    className="h-full bg-green-400 rounded-full"
                    style={{ width: `${Math.min((distance / 1200) * 100, 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right Collectibles block & Pause button from Design HTML styling */}
            <div className="flex items-center gap-3 pointer-events-auto">
              <div className="flex flex-col gap-1.5 items-end select-none">
                <div className="flex items-center gap-2.5 bg-black/50 pl-3.5 pr-5 py-1.5 rounded-full border-2 border-white/25 shadow-lg backdrop-blur-sm">
                  <div className="w-5.5 h-5.5 bg-yellow-400 rounded-full border-2 border-yellow-700 shadow-sm animate-spin-slow" />
                  <span className="text-xl font-black italic text-white tracking-wide">{coinsGathered}</span>
                </div>
                {gemsGathered > 0 && (
                  <div className="flex items-center gap-2.5 bg-black/50 pl-3.5 pr-5 py-1.5 rounded-full border-2 border-white/25 shadow-lg animate-bounce-short backdrop-blur-sm">
                    <div className="w-5.5 h-5.5 bg-emerald-400 border-2 border-emerald-700 rotate-45 rounded-sm" />
                    <span className="text-xl font-black italic text-white tracking-wide">{gemsGathered}</span>
                  </div>
                )}
              </div>

              {/* Pause Trigger Button Styled matching High Density */}
              <button 
                onClick={handlePauseToggle}
                className="w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-2xl border-2 border-white/30 flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer outline-none"
                id="hud_pause_btn"
                title="Pause Match"
              >
                <Pause className="w-5 h-5 text-white" />
              </button>
            </div>

          </div>

          {/* Bottom Left: Power-ups progression with tactile layout */}
          <div className="absolute bottom-6 left-6 flex flex-col gap-3 pointer-events-none select-none max-w-xs">
            {activePowerUps.map((p) => {
              let pColor = 'bg-blue-400 shadow-[0_0_10px_#60a5fa]';
              let bgBox = 'bg-blue-650/90';
              let powerLabel = 'Magnet';
              let PIcon = Magnet;

              if (p.id === 'magnet') {
                pColor = 'bg-red-400 shadow-[0_0_10px_#f87171]';
                bgBox = 'bg-red-600/95';
                powerLabel = 'Magnet';
                PIcon = Magnet;
              } else if (p.id === 'double') {
                pColor = 'bg-yellow-405 shadow-[0_0_10px_#facc15]';
                bgBox = 'bg-yellow-600/95';
                powerLabel = '2X Coins';
                PIcon = Zap;
              } else if (p.id === 'shield') {
                pColor = 'bg-cyan-400 shadow-[0_0_10px_#22d3ee]';
                bgBox = 'bg-cyan-600/95';
                powerLabel = 'Shield';
                PIcon = Shield;
              } else if (p.id === 'boost') {
                pColor = 'bg-orange-400 shadow-[0_0_10px_#fb923c]';
                bgBox = 'bg-orange-600/95';
                powerLabel = 'Mega Boost';
                PIcon = Flame;
              } else if (p.id === 'hoverboard') {
                pColor = 'bg-emerald-400 shadow-[0_0_10px_#34d399]';
                bgBox = 'bg-emerald-600/95';
                powerLabel = 'Hoverboard';
                PIcon = Award; 
              }

              const progressPct = Math.min((p.timeLeft / p.duration) * 100, 100);

              return (
                <div key={p.id} className="relative flex items-center gap-3 pointer-events-auto">
                  <div className={`w-11 h-11 ${bgBox} rounded-[14px] border-2 border-white/40 shadow-xl flex items-center justify-center overflow-hidden shrink-0`}>
                    <PIcon className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-white italic drop-shadow-sm">
                      {powerLabel} ({p.timeLeft.toFixed(1)}s)
                    </span>
                    <div className="h-2 w-32 bg-black/40 rounded-full overflow-hidden border border-white/10">
                      <div 
                        className={`h-full ${pColor}`} 
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      )}


      {/* 4. PAUSE MODAL CONTAINER INACTIVE CODES */}
      {status === 'paused' && (
        <div 
          className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          id="pause_modal_frame"
        >
          <div className="w-full max-w-sm bg-slate-900 border-2 border-yellow-500 rounded-2xl p-6 text-center space-y-6 shadow-2xl animate-scale-in">
            <h2 className="text-2xl font-bold font-sans text-yellow-400 uppercase tracking-wide">{t.pause}</h2>
            
            {/* Quick score recap */}
            <div className="grid grid-cols-2 gap-2.5 max-w-xs mx-auto text-center font-mono">
              <div className="bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                <span className="text-4xs text-slate-500 block uppercase">Points</span>
                <span className="text-yellow-400 font-bold text-xs">{score.toLocaleString()}</span>
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                <span className="text-4xs text-slate-500 block uppercase">Distance</span>
                <span className="text-emerald-400 font-bold text-xs">{distance}m</span>
              </div>
            </div>

            {/* Control buttons */}
            <div className="flex flex-col gap-2 pt-2">
              <button 
                onClick={handlePauseToggle}
                className="w-full py-3 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold font-sans rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
                id="pause_resume_btn"
              >
                <Play className="w-4.5 h-4.5" />
                <span>{t.resume}</span>
              </button>

              <button 
                onClick={handleRestartRun}
                className="w-full py-3 bg-slate-850 hover:bg-slate-800 text-white font-bold font-sans rounded-xl transition-all border border-white/10 cursor-pointer flex items-center justify-center gap-1"
                id="pause_restart_btn"
              >
                <RotateCcw className="w-4.5 h-3.5" />
                <span>{t.restart}</span>
              </button>

              <button 
                onClick={handleGoHome}
                className="w-full py-3 bg-slate-950 hover:bg-slate-900 text-slate-400 hover:text-white font-bold font-sans rounded-xl transition-all border border-white/5 cursor-pointer flex items-center justify-center gap-1"
                id="pause_home_btn"
              >
                <Home className="w-4.5 h-3.5" />
                <span>{t.home}</span>
              </button>
            </div>
          </div>
        </div>
      )}


      {/* 5. GAME OVER MODAL SHEET */}
      {status === 'gameover' && (
        <div 
          className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
          id="failed_crash_modal"
        >
          <div className="w-full max-w-sm bg-slate-900 border-2 border-red-500 rounded-2xl p-6 text-center space-y-5 shadow-[0_0_25px_rgba(239,68,68,0.25)] relative">
            
            <h2 className="text-3xl font-black font-sans text-red-500 uppercase tracking-tight">{t.gameOver}</h2>
            
            {/* Running results statistics blocks */}
            <div className="space-y-2 max-w-xs mx-auto">
              <div className="bg-slate-950/70 p-3 rounded-lg border border-white/5 flex items-center justify-between font-sans">
                <span className="text-xs text-slate-400 flex items-center gap-1"><Trophy className="w-3.5 h-3.5" /> {t.score}</span>
                <span className="text-yellow-400 font-mono font-bold text-sm">{score.toLocaleString()}</span>
              </div>

              <div className="bg-slate-950/70 p-3 rounded-lg border border-white/5 flex items-center justify-between font-sans">
                <span className="text-xs text-slate-400 flex items-center gap-1"><Award className="w-3.5 h-3.5" /> {t.distance}</span>
                <span className="text-emerald-400 font-mono font-bold text-sm">{distance}m</span>
              </div>

              <div className="bg-slate-950/70 p-3 rounded-lg border border-white/5 flex items-center justify-between font-sans">
                <span className="text-xs text-slate-400 flex items-center gap-1"><Coins className="w-3.5 h-3.5" /> {t.coins}</span>
                <span className="text-yellow-400 font-mono font-bold text-sm">+{coinsGathered}</span>
              </div>

              {gemsGathered > 0 && (
                <div className="bg-slate-950/70 p-3 rounded-lg border border-white/5 flex items-center justify-between font-sans">
                  <span className="text-xs text-slate-400 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> {t.gems}</span>
                  <span className="text-cyan-400 font-mono font-bold text-sm">+{gemsGathered}</span>
                </div>
              )}
            </div>

            {/* High Score Claim registry prompt */}
            {showRecordClaim ? (
              <div className="p-4 bg-slate-950 border border-yellow-500/40 rounded-xl space-y-3">
                <div className="space-y-1">
                  <span className="text-3xs font-mono uppercase text-yellow-400 animate-pulse font-extrabold flex items-center justify-center gap-1">🏆 Champion Classification achieved 🏆</span>
                  <label className="text-xxs font-sans text-slate-300">Enter Runner Tag to rank the leaderboard:</label>
                </div>
                
                <div className="flex gap-2">
                  <input 
                    type="text"
                    maxLength={10}
                    value={recordName}
                    onChange={(e) => setRecordName(e.target.value)}
                    placeholder="TAG"
                    className="flex-1 bg-slate-900 border border-white/10 rounded px-2.5 py-1.5 text-sm font-sans focus:outline-none focus:border-yellow-500 text-center uppercase tracking-wider text-yellow-300 font-bold"
                  />
                  <button 
                    onClick={registerRecordClassification}
                    className="p-2 py-1 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold text-xs rounded transition-colors font-sans cursor-pointer"
                  >
                    Register
                  </button>
                </div>
              </div>
            ) : null}

            {/* Control buttons */}
            <div className="flex flex-col gap-2 pt-1 font-sans">
              <button 
                onClick={launchActiveRun}
                className="w-full py-3.5 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black rounded-xl tracking-wider transition-all flex items-center justify-center gap-1 cursor-pointer font-semibold shadow-[0_4px_12px_rgba(234,179,8,0.25)]"
                id="gameover_replay_btn"
              >
                <RotateCcw className="w-4.5 h-3.5" />
                <span>Replay / Try Again</span>
              </button>

              <button 
                onClick={handleGoHome}
                className="w-full py-3.5 bg-slate-950 hover:bg-slate-900 text-slate-300 font-bold rounded-xl transition-all border border-white/5 flex items-center justify-center gap-1 cursor-pointer"
                id="gameover_home_btn"
              >
                <Home className="w-4.5 h-3.5" />
                <span>{t.home}</span>
              </button>
            </div>
          </div>
        </div>
      )}


      {/* 6. SECONDARY HUD MODALS MODULARS */}
      {showSettings && (
        <SettingsModal 
          settings={settings}
          onClose={() => setShowSettings(false)}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {showShop && (
        <ShopModal 
          progress={progress}
          settings={settings}
          onClose={() => setShowShop(false)}
          onUpdateProgress={handleUpdateProgress}
        />
      )}

      {showMissions && (
        <MissionsModal 
          progress={progress}
          settings={settings}
          onClose={() => setShowMissions(false)}
          onUpdateProgress={handleUpdateProgress}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal 
          progress={progress}
          settings={settings}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {showDailyRewards && (
        <DailyRewardsModal 
          progress={progress}
          settings={settings}
          onClose={() => setShowDailyRewards(false)}
          onUpdateProgress={handleUpdateProgress}
        />
      )}

      {/* Helper character statistics dialogue panel */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm" id="help_modal_sheet">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-purple-500 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-[70vh]">
            <div className="flex items-center justify-between p-4 bg-slate-950 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-purple-400" />
                <h2 className="text-xl font-sans font-bold text-white uppercase tracking-tight">{t.totalStats}</h2>
              </div>
              <button 
                onClick={() => { audioSystem.playClick(); setShowHelp(false); }}
                className="p-1 rounded bg-white/5 text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stats body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1 font-sans">
              <div className="p-3 bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xxs font-mono rounded-lg leading-relaxed uppercase select-none">
                📊 Career milestones logged across your local memory sandbox:
              </div>

              <div className="space-y-2 font-sans">
                <div className="flex justify-between border-b border-white/5 py-2">
                  <span className="text-xs text-slate-400">{t.runsPlayed}</span>
                  <span className="font-mono text-sm font-bold">{progress.stats.runsPlayed}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 py-2">
                  <span className="text-xs text-slate-400">{t.totalDistance}</span>
                  <span className="font-mono text-sm font-bold text-emerald-400">{progress.stats.totalDistance.toLocaleString()}m</span>
                </div>
                <div className="flex justify-between border-b border-white/5 py-2">
                  <span className="text-xs text-slate-400">Total Monedas Collected</span>
                  <span className="font-mono text-sm font-bold text-yellow-400">{progress.stats.totalCoins.toLocaleString()}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 py-2">
                  <span className="text-xs text-slate-400">Total Gems Collected</span>
                  <span className="font-mono text-sm font-bold text-cyan-400">{progress.stats.totalGems.toLocaleString()}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 py-2">
                  <span className="text-xs text-slate-400">{t.highScore}</span>
                  <span className="font-mono text-sm font-bold text-yellow-500">{progress.stats.highestScore.toLocaleString()}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 py-2">
                  <span className="text-xs text-slate-400">Longest Dash Meter</span>
                  <span className="font-mono text-sm font-bold text-emerald-500">{progress.stats.highestDistance.toLocaleString()}m</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* 7. PORTABLE LEVEL UP ANNOUNCER TOAST */}
      <AnimatePresence>
        {levelUpToast.show && (
          <motion.div 
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 20, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            className="absolute top-20 z-50 bg-gradient-to-r from-yellow-500 to-amber-500 border-2 border-white/30 text-slate-950 font-sans p-3 px-6 rounded-full font-black flex items-center gap-2 shadow-2xl pointer-events-none select-none"
            id="toast_level_up"
          >
            <Trophy className="w-5 h-5 fill-slate-950 animate-bounce" />
            <span className="uppercase tracking-wide font-extrabold font-sans">LEVEL UP! REACHED LEVEL {levelUpToast.level} 🚀</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
