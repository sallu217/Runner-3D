/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Achievement, DailyMission, GameCharacter, GameSettings, Language, GraphicsQuality, UserProgress } from '../types';

const STORAGE_KEY_PROGRESS = 'subway_runner_3d_user_progress';
const STORAGE_KEY_SETTINGS = 'subway_runner_3d_user_settings';

export const INITIAL_CHARACTERS: GameCharacter[] = [
  {
    id: 'classic_jake',
    name: 'Jake',
    cost: 0,
    currency: 'free',
    unlocked: true,
    color: '#00ccaa',
    accentColor: '#ffbb00',
    stats: { speedBoost: 0, magnetCapacity: 1.0, jumpHeight: 0 },
    assetType: 'classic',
    description: 'The streetwise pioneer. All-around balanced and energetic.'
  },
  {
    id: 'neon_tricky',
    name: 'Tricky',
    cost: 1500,
    currency: 'coins',
    unlocked: false,
    color: '#ff3366',
    accentColor: '#00ffff',
    stats: { speedBoost: 5, magnetCapacity: 1.2, jumpHeight: 0.05 },
    assetType: 'neon',
    description: 'Agile roller girl. Faster lane transitions and extra jump reach.'
  },
  {
    id: 'cyber_fresh',
    name: 'Fresh',
    cost: 3000,
    currency: 'coins',
    unlocked: false,
    color: '#bf15ff',
    accentColor: '#00ff33',
    stats: { speedBoost: 8, magnetCapacity: 1.5, jumpHeight: 0.1 },
    assetType: 'cyber',
    description: 'Digital beat surfer. Huge coin vacuum magnet range and speed boost.'
  },
  {
    id: 'astronaut_yutani',
    name: 'Yutani',
    cost: 15,
    currency: 'gems',
    unlocked: false,
    color: '#00e1ff',
    accentColor: '#ffffff',
    stats: { speedBoost: 12, magnetCapacity: 1.8, jumpHeight: 0.12 },
    assetType: 'astronaut',
    description: 'Galactic extra-terrestrial. Superior anti-gravity jump thresholds.'
  },
  {
    id: 'punk_spike',
    name: 'Spike',
    cost: 30,
    currency: 'gems',
    unlocked: false,
    color: '#e63946',
    accentColor: '#1d3557',
    stats: { speedBoost: 15, magnetCapacity: 2.0, jumpHeight: 0.15 },
    assetType: 'cyber',
    description: 'Anarchy street runner. Max top velocities and magnetic fields.'
  }
];

export const INITIAL_UPGRADES = [
  { id: 'magnet', name: 'Coin Magnet', description: 'Attract gold coins from adjacent rail lanes.', currentLevel: 1, maxLevel: 5, baseCost: 400, costMultiplier: 1.8, durationBonusPerLevel: 2.0, baseDuration: 8.0 },
  { id: 'double', name: 'Double Coins', description: 'Multiplies points value of gathered coins by 2X.', currentLevel: 1, maxLevel: 5, baseCost: 500, costMultiplier: 2.0, durationBonusPerLevel: 2.5, baseDuration: 8.0 },
  { id: 'shield', name: 'Safety Shield', description: 'Bubble shield. Survives a roadblock collision.', currentLevel: 1, maxLevel: 5, baseCost: 300, costMultiplier: 1.5, durationBonusPerLevel: 3.0, baseDuration: 6.0 },
  { id: 'boost', name: 'Rocket Boost', description: 'Dash above the railways at terminal speeds.', currentLevel: 1, maxLevel: 5, baseCost: 800, costMultiplier: 2.2, durationBonusPerLevel: 1.5, baseDuration: 5.0 },
  { id: 'hoverboard', name: 'Hoverboard', description: 'Durable slide-board supporting dual-collides.', currentLevel: 1, maxLevel: 5, baseCost: 600, costMultiplier: 1.9, durationBonusPerLevel: 2.0, baseDuration: 10.0 }
];

const DEFAULT_MISSIONS: DailyMission[] = [
  { id: 'dm_coins', description: 'Collect 150 total coins in a single active run.', target: 150, current: 0, type: 'coins_single_run', completed: false, claimed: false, rewardType: 'coins', rewardAmount: 200 },
  { id: 'dm_distance', description: 'Run over 800 meters in a single continuous dash.', target: 800, current: 0, type: 'distance_single_run', completed: false, claimed: false, rewardType: 'gems', rewardAmount: 3 },
  { id: 'dm_jump', description: 'Perform 20 vertical track jumps.', target: 20, current: 0, type: 'jump_count', completed: false, claimed: false, rewardType: 'coins', rewardAmount: 150 },
  { id: 'dm_slide', description: 'Slide / Roll under hurdles 15 times.', target: 15, current: 0, type: 'slide_count', completed: false, claimed: false, rewardType: 'coins', rewardAmount: 120 }
];

const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  { id: 'ach_gold_hoarder', name: 'Gold Rush King', description: 'Gather a total of 2,000 coins across all runs.', target: 2000, current: 0, completed: false, claimed: false, rewardType: 'coins', rewardAmount: 500, progressPercent: 0 },
  { id: 'ach_gem_miner', name: 'Gem Plunderer', description: 'Collect 10 rare glowing turquoise gems.', target: 10, current: 0, completed: false, claimed: false, rewardType: 'gems', rewardAmount: 10, progressPercent: 0 },
  { id: 'ach_total_runs', name: 'Tireless Dasher', description: 'Complete 15 games from main menu.', target: 15, current: 0, completed: false, claimed: false, rewardType: 'coins', rewardAmount: 350, progressPercent: 0 },
  { id: 'ach_distance_hero', name: 'Horizon Surfer', description: 'Accumulate an overall distance of 10,000 meters.', target: 10000, current: 0, completed: false, claimed: false, rewardType: 'gems', rewardAmount: 18, progressPercent: 0 }
];

// Seed World Challenger entries for realistic competition stats
const SEED_GLOBAL_LEADERBOARD = [
  { name: 'X_Blade', score: 285400, rank: 1, region: 'Tokyo, JP', character: 'cyber_fresh' },
  { name: 'GigaDodge', score: 241900, rank: 2, region: 'Munich, DE', character: 'classic_jake' },
  { name: 'TrickyRoll', score: 198000, rank: 3, region: 'Sao Paulo, BR', character: 'neon_tricky' },
  { name: 'RailRacer', score: 155000, rank: 4, region: 'Sydney, AU', character: 'classic_jake' },
  { name: 'Galaxy_Surfer', score: 121000, rank: 5, region: 'Pasadena, US', character: 'astronaut_yutani' },
  { name: 'NeonAnarchy', score: 98400, rank: 6, region: 'London, UK', character: 'punk_spike' },
  { name: 'MiloSpeed', score: 85000, rank: 7, region: 'Berlin, DE', character: 'neon_tricky' },
  { name: 'PioneerX', score: 62000, rank: 8, region: 'Seoul, KR', character: 'classic_jake' }
];

export const loadUserProgress = (): UserProgress => {
  if (typeof window === 'undefined') return fallbackProgress();
  
  const saved = localStorage.getItem(STORAGE_KEY_PROGRESS);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      // Ensure migrations exist if anything gets added
      if (!parsed.missions || parsed.missions.length === 0) parsed.missions = DEFAULT_MISSIONS;
      if (!parsed.achievements || parsed.achievements.length === 0) parsed.achievements = DEFAULT_ACHIEVEMENTS;
      if (!parsed.leaderboards) {
        parsed.leaderboards = {
          local: [],
          global: SEED_GLOBAL_LEADERBOARD
        };
      }
      return parsed;
    } catch (e) {
      console.error("Failed to parse progress, reverting", e);
    }
  }
  
  const initial = fallbackProgress();
  saveUserProgress(initial);
  return initial;
};

const fallbackProgress = (): UserProgress => {
  return {
    coins: 200, // starts with some pocket change to make trial run shop possible immediately
    gems: 3,
    stats: {
      runsPlayed: 0,
      totalCoins: 0,
      totalGems: 0,
      totalDistance: 0,
      highestScore: 0,
      highestDistance: 0,
      currentLevel: 1,
      currentXP: 0,
      nextLevelXP: 1000
    },
    selectedCharacterId: 'classic_jake',
    unlockedCharacterIds: ['classic_jake'],
    upgrades: INITIAL_UPGRADES,
    lastLoginDate: getTodayString(),
    dailyStreak: 1,
    lastClaimedDailyRewardDate: '',
    missions: DEFAULT_MISSIONS,
    achievements: DEFAULT_ACHIEVEMENTS,
    leaderboards: {
      local: [
        { name: 'Local Hero', score: 15400, date: '2026-05-30', character: 'classic_jake' },
        { name: 'Rookie Run', score: 8200, date: '2026-05-29', character: 'classic_jake' }
      ],
      global: SEED_GLOBAL_LEADERBOARD
    }
  };
};

export const saveUserProgress = (progress: UserProgress) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(progress));
  }
};

export const loadGameSettings = (): GameSettings => {
  if (typeof window === 'undefined') return defaultSettings();

  const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // fallback
    }
  }
  return defaultSettings();
};

const defaultSettings = (): GameSettings => ({
  musicVolume: 0.35,
  sfxVolume: 0.5,
  graphicsQuality: GraphicsQuality.HIGH,
  showFPSId: true,
  vibrationEnabled: true,
  dayNightMode: 'cycle',
  language: Language.ENGLISH
});

export const saveGameSettings = (settings: GameSettings) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  }
};

export function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}

// Compute level-up XP thresholds
export const getXpNeededForLevel = (level: number): number => {
  return level * 1000;
};
