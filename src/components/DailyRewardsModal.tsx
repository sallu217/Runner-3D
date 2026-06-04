/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { GameSettings, UserProgress } from '../types';
import { TRANSLATIONS } from '../utils/translations';
import { X, Calendar, Gift, Lock, CheckCircle2, Coins, Sparkles, Award } from 'lucide-react';
import { getTodayString } from '../utils/storage';
import { audioSystem } from '../utils/audio';

interface DailyRewardsModalProps {
  progress: UserProgress;
  settings: GameSettings;
  onClose: () => void;
  onUpdateProgress: (updatedProgress: UserProgress) => void;
}

const DAILY_REWARD_ITEMS = [
  { day: 1, type: 'coins', amount: 150, name: 'Small Satchel' },
  { day: 2, type: 'coins', amount: 350, name: 'Strainer Bag' },
  { day: 3, type: 'gems', amount: 5, name: 'Turquoise Gem' },
  { day: 4, type: 'coins', amount: 600, name: 'Vault Stash' },
  { day: 5, type: 'gems', amount: 10, name: 'Gem Cluster' },
  { day: 6, type: 'coins', amount: 1200, name: 'Grand Loot' },
  { day: 7, type: 'gems', amount: 30, name: 'King Diamond' }
];

export const DailyRewardsModal: React.FC<DailyRewardsModalProps> = ({ progress, settings, onClose, onUpdateProgress }) => {
  const t = TRANSLATIONS[settings.language];
  const todayStr = getTodayString();

  // Streak calculation & claim status
  const currentStreak = progress.dailyStreak;
  const lastClaimedRewardDate = progress.lastClaimedDailyRewardDate;
  
  const hasClaimedToday = lastClaimedRewardDate === todayStr;

  // determine current reward index based on streak count (1 to 7 modulo cycle)
  const currentClaimDay = ((currentStreak - 1) % 7) + 1;

  const claimTodayReward = () => {
    if (hasClaimedToday) return;

    const rewardItem = DAILY_REWARD_ITEMS.find(item => item.day === currentClaimDay) || DAILY_REWARD_ITEMS[0];
    
    let updatedCoins = progress.coins;
    let updatedGems = progress.gems;

    if (rewardItem.type === 'coins') {
      updatedCoins += rewardItem.amount;
    } else if (rewardItem.type === 'gems') {
      updatedGems += rewardItem.amount;
    }

    // update progress state
    const updatedProgress: UserProgress = {
      ...progress,
      coins: updatedCoins,
      gems: updatedGems,
      lastClaimedDailyRewardDate: todayStr,
      // increase streak for tomorrow
      dailyStreak: progress.dailyStreak + 1
    };

    onUpdateProgress(updatedProgress);
    audioSystem.playUpgrade();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm select-none" id="rewards_modal_mask">
      <div 
        className="w-full max-w-lg bg-slate-900 border-4 border-emerald-500 rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(16,185,129,0.4)] flex flex-col max-h-[90vh]"
        id="rewards_modal_container"
      >
        {/* Header toolbar */}
        <div className="flex items-center justify-between p-4 bg-slate-950 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-emerald-400 animate-pulse" />
            <h2 className="text-xl font-sans font-bold text-white tracking-tight">{t.dailyRewards}</h2>
          </div>
          <button 
            onClick={() => { audioSystem.playClick(); onClose(); }}
            className="p-1 rounded bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            id="rewards_close_btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Calendar Body List */}
        <div className="p-5 flex-1 overflow-y-auto space-y-6 scrollbar-thin">
          
          {/* Daily Streak Highlight details */}
          <div className="flex items-center justify-between p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <div className="space-y-1 text-left">
              <span className="text-xs font-mono uppercase text-emerald-400 flex items-center gap-1">
                <Award className="w-3.5 h-3.5" /> Retention Streak Meter
              </span>
              <h3 className="text-base font-sans font-bold text-white text-md">
                Streak Bonus: <b className="text-emerald-400 text-lg">{currentStreak}</b> {t.streak}
              </h3>
            </div>
            
            <CheckCircle2 className={`w-8 h-8 ${hasClaimedToday ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
          </div>

          {/* 7 Days Grid items */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {DAILY_REWARD_ITEMS.map((item) => {
              const isTodayGift = item.day === currentClaimDay;
              const isClaimedPast = item.day < currentClaimDay || (item.day === currentClaimDay && hasClaimedToday);
              const isLockedFuture = item.day > currentClaimDay;

              let cardBgBorder = 'border-white/5 bg-slate-950/20 opacity-60';
              let badgeIcon = <Lock className="w-4 h-4 text-slate-500" />;

              if (isTodayGift && !hasClaimedToday) {
                cardBgBorder = 'border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/40 relative animate-pulse-slow';
                badgeIcon = <Gift className="w-4 h-4 text-emerald-400" />;
              } else if (isClaimedPast) {
                cardBgBorder = 'border-white/10 bg-slate-950/40 border-slate-500/20';
                badgeIcon = <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
              }

              return (
                <div 
                  key={item.day}
                  className={`p-3.5 rounded-xl border flex flex-col items-center justify-between text-center min-h-[145px] transition-all ${cardBgBorder}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-2xs font-mono font-bold text-slate-400">Day {item.day}</span>
                    {badgeIcon}
                  </div>

                  {/* Icon content indicator */}
                  <div className="my-2 flex flex-col items-center">
                    {item.type === 'coins' ? (
                      <Coins className={`w-8 h-8 ${isClaimedPast ? 'text-yellow-600' : 'text-yellow-400'}`} />
                    ) : (
                      <Sparkles className={`w-8 h-8 ${isClaimedPast ? 'text-cyan-600' : 'text-cyan-400'}`} />
                    )}
                    <span className="mt-1 text-xs font-mono font-bold text-white block">
                      +{item.amount}
                    </span>
                  </div>

                  {/* Small Label tag representing naming */}
                  <span className="text-3xs font-mono text-slate-500 truncate w-full">{item.name}</span>
                </div>
              );
            })}
          </div>

          {/* Action trigger button */}
          <div className="pt-2">
            {hasClaimedToday ? (
              <div className="w-full py-3 px-4 bg-slate-950 border border-white/5 rounded-xl font-sans font-semibold text-sm text-slate-400 text-center">
                🎁 Reward already claimed! Return tomorrow for Day {currentClaimDay === 7 ? 1 : currentClaimDay + 1}.
              </div>
            ) : (
              <button
                onClick={claimTodayReward}
                className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-sans font-bold text-sm rounded-xl transition-all shadow-[0_4px_15px_rgba(16,185,129,0.3)] cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
                id="claim_rewards_btn"
              >
                Claim Today's Gift 🎁 +{DAILY_REWARD_ITEMS.find(item => item.day === currentClaimDay)?.amount} {DAILY_REWARD_ITEMS.find(item => item.day === currentClaimDay)?.type === 'coins' ? t.coins : t.gems}
              </button>
            )}
          </div>

        </div>

        {/* Footer info banner */}
        <div className="p-3 bg-slate-950 border-t border-white/5 text-center shrink-0">
          <p className="text-2xs font-mono text-slate-500">Every consecutive login expands your currency vaults automatically.</p>
        </div>
      </div>
    </div>
  );
};
