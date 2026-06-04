/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum Language {
  ENGLISH = 'en',
  SPANISH = 'es',
  PORTUGUESE = 'pt',
  FRENCH = 'fr',
  GERMAN = 'de'
}

export enum GraphicsQuality {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high'
}

export interface PlayerStats {
  runsPlayed: number;
  totalCoins: number;
  totalGems: number;
  totalDistance: number; // in meters
  highestScore: number;
  highestDistance: number;
  currentLevel: number;
  currentXP: number;
  nextLevelXP: number;
}

export interface PowerUpUpgrade {
  id: string; // 'magnet' | 'double' | 'shield' | 'boost' | 'hoverboard'
  name: string;
  description: string;
  currentLevel: number; // 0 (not upgraded) to 5 (max)
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  durationBonusPerLevel: number; // in seconds
  baseDuration: number; // in seconds
}

export interface GameCharacter {
  id: string;
  name: string;
  cost: number;
  currency: 'coins' | 'gems' | 'free';
  unlocked: boolean;
  color: string; // Hex color code for character model rendering
  accentColor: string;
  stats: {
    speedBoost: number; // factor e.g. +5%
    magnetCapacity: number; // multiplier
    jumpHeight: number; // factor
  };
  assetType: 'classic' | 'neon' | 'cyber' | 'astronaut' | 'ninja' | 'punk';
  description: string;
}

export interface DailyMission {
  id: string;
  description: string;
  target: number;
  current: number;
  type: 'coins_single_run' | 'distance_single_run' | 'jump_count' | 'slide_count' | 'gems_total' | 'collect_magnet';
  completed: boolean;
  claimed: boolean;
  rewardType: 'coins' | 'gems';
  rewardAmount: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  target: number;
  current: number;
  completed: boolean;
  claimed: boolean;
  rewardType: 'coins' | 'gems';
  rewardAmount: number;
  progressPercent: number;
}

export interface UserProgress {
  coins: number;
  gems: number;
  stats: PlayerStats;
  selectedCharacterId: string;
  unlockedCharacterIds: string[];
  upgrades: PowerUpUpgrade[];
  lastLoginDate: string; // YYYY-MM-DD
  dailyStreak: number;
  lastClaimedDailyRewardDate: string; // YYYY-MM-DD
  missions: DailyMission[];
  achievements: Achievement[];
  leaderboards: {
    local: Array<{ name: string; score: number; date: string; character: string }>;
    global: Array<{ name: string; score: number; rank: number; region: string; character: string }>;
  };
}

export interface GameSettings {
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  graphicsQuality: GraphicsQuality;
  showFPSId: boolean;
  vibrationEnabled: boolean;
  dayNightMode: 'day' | 'night' | 'cycle';
  language: Language;
}

// Runtime active state interface
export interface ActivePowerUp {
  id: string; // 'magnet', etc.
  timeLeft: number; // seconds remaining
  duration: number; // total duration
}
