/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Achievement, DailyMission, GameSettings, UserProgress } from '../types';
import { TRANSLATIONS } from '../utils/translations';
import { X, Trophy, Key, Coins, Check, Zap, Target } from 'lucide-react';
import { audioSystem } from '../utils/audio';

interface MissionsModalProps {
  progress: UserProgress;
  settings: GameSettings;
  onClose: () => void;
  onUpdateProgress: (updated: UserProgress) => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({ progress, settings, onClose, onUpdateProgress }) => {
  const t = TRANSLATIONS[settings.language];
  const [activeTab, setActiveTab] = useState<'daily' | 'achievements'>('daily');

  const claimDailyMission = (missionId: string) => {
    const mission = progress.missions.find(m => m.id === missionId);
    if (!mission || !mission.completed || mission.claimed) return;

    // Give rewards
    let coinsBonus = progress.coins;
    let gemsBonus = progress.gems;

    if (mission.rewardType === 'coins') {
      coinsBonus += mission.rewardAmount;
    } else if (mission.rewardType === 'gems') {
      gemsBonus += mission.rewardAmount;
    }

    const updatedMissions = progress.missions.map(m => {
      if (m.id === missionId) return { ...m, claimed: true };
      return m;
    });

    const updatedProgress: UserProgress = {
      ...progress,
      coins: coinsBonus,
      gems: gemsBonus,
      missions: updatedMissions
    };

    onUpdateProgress(updatedProgress);
    audioSystem.playUpgrade();
  };

  const claimAchievement = (achId: string) => {
    const ach = progress.achievements.find(a => a.id === achId);
    if (!ach || !ach.completed || ach.claimed) return;

    // Give rewards
    let coinsBonus = progress.coins;
    let gemsBonus = progress.gems;

    if (ach.rewardType === 'coins') {
      coinsBonus += ach.rewardAmount;
    } else if (ach.rewardType === 'gems') {
      gemsBonus += ach.rewardAmount;
    }

    const updatedAchievements = progress.achievements.map(a => {
      if (a.id === achId) return { ...a, claimed: true };
      return a;
    });

    const updatedProgress: UserProgress = {
      ...progress,
      coins: coinsBonus,
      gems: gemsBonus,
      achievements: updatedAchievements
    };

    onUpdateProgress(updatedProgress);
    audioSystem.playUpgrade();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm select-none" id="missions_modal_mask">
      <div 
        className="w-full max-w-xl bg-slate-900 border-4 border-yellow-500 rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(234,179,8,0.4)] flex flex-col h-[80vh]"
        id="missions_modal_container"
      >
        {/* Header Section */}
        <div className="flex items-center justify-between p-4 bg-slate-950 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500 animate-bounce-slow" />
            <h2 className="text-xl font-sans font-bold text-white tracking-tight">{t.missions} & {t.achievements}</h2>
          </div>
          <button 
            onClick={() => { audioSystem.playClick(); onClose(); }}
            className="p-1 rounded bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            id="missions_close_btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-white/5 bg-slate-950 shrink-0">
          <button
            onClick={() => { audioSystem.playClick(); setActiveTab('daily'); }}
            className={`flex-1 py-3 text-sm font-sans font-bold transition-all text-center border-b-2 ${
              activeTab === 'daily' 
                ? 'border-yellow-500 text-yellow-400 bg-yellow-500/5' 
                : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            📅 {t.dailyMissionHeader}
          </button>
          <button
            onClick={() => { audioSystem.playClick(); setActiveTab('achievements'); }}
            className={`flex-1 py-3 text-sm font-sans font-bold transition-all text-center border-b-2 ${
              activeTab === 'achievements' 
                ? 'border-yellow-500 text-yellow-500 bg-yellow-500/5' 
                : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            🎖️ {t.achievementsHeader}
          </button>
        </div>

        {/* Scrollable container list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-900/50 scrollbar-thin">
          {activeTab === 'daily' ? (
            progress.missions.map((mission) => {
              const progressPercent = Math.min((mission.current / mission.target) * 100, 100);
              return (
                <div 
                  key={mission.id}
                  className="p-4 bg-slate-950/55 rounded-xl border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 rounded bg-yellow-500/10 text-yellow-400 border border-yellow-500/10 mt-0.5">
                        <Target className="w-4 h-4" />
                      </div>
                      <div className="space-y-1 text-left">
                        <p className="text-sm text-slate-100 font-sans font-bold leading-tight">
                          {mission.description}
                        </p>
                        <p className="text-xs text-slate-400 font-mono">
                          Progress: <b className="text-yellow-400">{mission.current}</b> / {mission.target}
                        </p>
                      </div>
                    </div>

                    {/* Progress slider bar */}
                    <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-yellow-500 transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions & Rewards column */}
                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 border-t md:border-t-0 border-white/5 pt-2 md:pt-0">
                    {/* Core reward descriptor */}
                    <div className="flex items-center gap-1 bg-slate-900 border border-white/5 rounded-lg px-2.5 py-1.5 text-xs font-mono">
                      <span>Prize:</span>
                      {mission.rewardType === 'coins' ? (
                        <span className="text-yellow-400 flex items-center gap-0.5"><Coins className="w-3.5 h-3.5" /> {mission.rewardAmount}</span>
                      ) : (
                        <span className="text-cyan-400 flex items-center gap-0.5"><Trophy className="w-3.5 h-3.5" /> {mission.rewardAmount}</span>
                      )}
                    </div>

                    {/* Claim action */}
                    {mission.claimed ? (
                      <span className="text-xs text-slate-500 font-bold px-3 py-2 bg-slate-900 border border-white/5 rounded-lg flex items-center gap-1 select-none">
                        <Check className="w-3.5 h-3.5 text-slate-500" /> {t.claimed}
                      </span>
                    ) : mission.completed ? (
                      <button
                        onClick={() => claimDailyMission(mission.id)}
                        className="text-xs text-slate-950 font-bold px-4 py-2 bg-yellow-500 hover:bg-yellow-400 rounded-lg transition-all flex items-center gap-1 cursor-pointer animate-pulse shrink-0"
                      >
                        ⚡ {t.claim}
                      </button>
                    ) : (
                      <span className="text-xs font-mono text-slate-400 px-3 py-2 bg-slate-950/40 rounded-lg border border-white/5 select-none">
                        {t.inProgress}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            // Tab: Achievements milestones
            progress.achievements.map((ach) => {
              const percentage = Math.min((ach.current / ach.target) * 100, 100);
              return (
                <div 
                  key={ach.id}
                  className="p-4 bg-slate-950/55 rounded-xl border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/10 mt-0.5">
                        <Trophy className="w-4 h-4" />
                      </div>
                      <div className="space-y-1 text-left">
                        <h4 className="font-sans font-bold text-white text-sm">{ach.name}</h4>
                        <p className="text-xs text-slate-300 leading-tight font-sans">
                          {ach.description}
                        </p>
                        <p className="text-xs text-slate-400 font-mono">
                          Target: <b className="text-yellow-400">{ach.current}</b> / {ach.target}
                        </p>
                      </div>
                    </div>

                    {/* Progress Slider Bar */}
                    <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-amber-500 transition-all duration-300"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>

                  {/* Rewards actions Column */}
                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 border-t md:border-t-0 border-white/5 pt-2 md:pt-0">
                    {/* Reward descriptor */}
                    <div className="flex items-center gap-1 bg-slate-900 border border-white/5 rounded-lg px-2.5 py-1.5 text-xs font-mono">
                      <span>Bonus:</span>
                      {ach.rewardType === 'coins' ? (
                        <span className="text-yellow-400 flex items-center gap-0.5"><Coins className="w-3.5 h-3.5" /> {ach.rewardAmount}</span>
                      ) : (
                        <span className="text-cyan-400 flex items-center gap-0.5"><Trophy className="w-3.5 h-3.5" /> {ach.rewardAmount}</span>
                      )}
                    </div>

                    {/* Claim buttons */}
                    {ach.claimed ? (
                      <span className="text-slate-500 font-bold text-xs px-3 py-2 bg-slate-900 border border-white/5 rounded-lg flex items-center gap-1 select-none">
                        <Check className="w-3.5 h-3.5" /> {t.claimed}
                      </span>
                    ) : ach.completed ? (
                      <button
                        onClick={() => claimAchievement(ach.id)}
                        className="text-slate-950 font-bold text-xs px-4 py-2 bg-yellow-500 hover:bg-yellow-400 rounded-lg transition-all flex items-center gap-1 cursor-pointer animate-pulse shrink-0"
                      >
                        🏆 {t.claim}
                      </button>
                    ) : (
                      <span className="text-xs font-mono text-slate-400 px-3 py-2 bg-slate-950/40 rounded-lg border border-white/5 select-none">
                        {t.inProgress}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Info label */}
        <div className="p-3 bg-slate-950 border-t border-white/5 text-center shrink-0">
          <p className="text-2xs font-mono text-slate-500 font-semibold text-slate-400">Complete missions during gameplay runs to unlock items rapidly!</p>
        </div>
      </div>
    </div>
  );
};
