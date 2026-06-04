/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameSettings, UserProgress } from '../types';
import { TRANSLATIONS } from '../utils/translations';
import { X, Trophy, Medal, Map, User, Calendar, Coins } from 'lucide-react';
import { audioSystem } from '../utils/audio';

interface LeaderboardModalProps {
  progress: UserProgress;
  settings: GameSettings;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ progress, settings, onClose }) => {
  const t = TRANSLATIONS[settings.language];
  const [boardTab, setBoardTab] = useState<'local' | 'global'>('local');

  // sort local entries descending
  const sortedLocalEntries = [...progress.leaderboards.local].sort((a, b) => b.score - a.score);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm select-none" id="leaderboards_modal_mask">
      <div 
        className="w-full max-w-lg bg-slate-900 border-4 border-cyan-500 rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(6,182,212,0.4)] flex flex-col h-[75vh]"
        id="leaderboard_modal_container"
      >
        {/* Header line */}
        <div className="flex items-center justify-between p-4 bg-slate-950 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-cyan-400 animate-pulse" />
            <h2 className="text-xl font-sans font-bold text-white tracking-tight">{t.leaderboard}</h2>
          </div>
          <button 
            onClick={() => { audioSystem.playClick(); onClose(); }}
            className="p-1 rounded bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            id="leaderboards_close_btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Board Tabs */}
        <div className="flex border-b border-white/5 bg-slate-950 shrink-0">
          <button
            onClick={() => { audioSystem.playClick(); setBoardTab('local'); }}
            className={`flex-1 py-3 text-sm font-sans font-bold transition-all text-center border-b-2 ${
              boardTab === 'local' 
                ? 'border-cyan-500 text-cyan-400 bg-cyan-500/5' 
                : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            🏠 {t.leaderboardLocal}
          </button>
          <button
            onClick={() => { audioSystem.playClick(); setBoardTab('global'); }}
            className={`flex-1 py-3 text-sm font-sans font-bold transition-all text-center border-b-2 ${
              boardTab === 'global' 
                ? 'border-cyan-500 text-cyan-500 bg-cyan-500/5' 
                : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            🌍 {t.leaderboardGlobal}
          </button>
        </div>

        {/* Leaderboard Table List Scroll */}
        <div className="flex-1 overflow-y-auto p-4 bg-slate-900/40 space-y-2 scrollbar-thin">
          
          {/* Table Headers */}
          <div className="grid grid-cols-12 px-3 py-1 text-3xs font-mono uppercase tracking-widest text-slate-500 font-bold">
            <div className="col-span-2">{t.rank}</div>
            <div className="col-span-4 flex items-center gap-1"><User className="w-3 h-3" /> {t.name}</div>
            <div className="col-span-3 text-right">Character</div>
            <div className="col-span-3 text-right"><Coins className="w-3 h-3 inline mr-0.5" /> {t.score}</div>
          </div>

          <div className="space-y-1.5 pt-1">
            {boardTab === 'local' ? (
              sortedLocalEntries.length > 0 ? (
                sortedLocalEntries.map((row, idx) => {
                  const place = idx + 1;
                  let bgBorderColor = 'border-white/5 bg-slate-950/20';
                  let medalColor = 'text-slate-400';
                  
                  if (place === 1) {
                    bgBorderColor = 'border-yellow-500/40 bg-yellow-500/5';
                    medalColor = 'text-yellow-400';
                  } else if (place === 2) {
                    bgBorderColor = 'border-slate-300/40 bg-slate-300/5';
                    medalColor = 'text-slate-300';
                  } else if (place === 3) {
                    bgBorderColor = 'border-amber-600/40 bg-amber-600/5';
                    medalColor = 'text-amber-500';
                  }

                  return (
                    <div 
                      key={idx}
                      className={`grid grid-cols-12 items-center px-4 py-3 rounded-xl border text-sm font-sans text-slate-200 transition-all ${bgBorderColor}`}
                    >
                      {/* Rank Column */}
                      <div className="col-span-2 font-mono font-bold flex items-center gap-1">
                        {place <= 3 ? <Medal className={`w-4 h-4 ${medalColor}`} /> : `#${place}`}
                      </div>

                      {/* Name Column */}
                      <div className="col-span-4 font-semibold text-white truncate pr-2">
                        {row.name}
                        <span className="block text-3xs font-mono text-slate-500 font-normal flex items-center gap-0.5 mt-0.5">
                          <Calendar className="w-2.5 h-2.5" /> {row.date}
                        </span>
                      </div>

                      {/* Character used column */}
                      <div className="col-span-3 text-right truncate text-xs text-slate-400 capitalize">
                        {row.character.split('_')[1] || row.character}
                      </div>

                      {/* Score Value Column */}
                      <div className="col-span-3 text-right font-mono font-bold text-cyan-400">
                        {row.score.toLocaleString()}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center p-8 text-slate-500 text-xs font-mono italic">
                  No scores logged yet! Blast off your running gears and write down record score lines.
                </div>
              )
            ) : (
              /* Global entries list mapping SEED values */
              progress.leaderboards.global.map((row) => {
                const place = row.rank;
                let bgBorderColor = 'border-white/5 bg-slate-950/20';
                let medalColor = 'text-slate-400';
                
                if (place === 1) {
                  bgBorderColor = 'border-yellow-500/40 bg-yellow-500/5 shadow-[0_2px_8px_rgba(234,179,8,0.06)]';
                  medalColor = 'text-yellow-400';
                } else if (place === 2) {
                  bgBorderColor = 'border-slate-300/40 bg-slate-300/5';
                  medalColor = 'text-slate-300';
                } else if (place === 3) {
                  bgBorderColor = 'border-amber-600/40 bg-amber-600/5';
                  medalColor = 'text-amber-500';
                }

                return (
                  <div 
                    key={place}
                    className={`grid grid-cols-12 items-center px-4 py-3 rounded-xl border text-sm font-sans text-slate-200 transition-all ${bgBorderColor}`}
                  >
                    {/* Rank Column */}
                    <div className="col-span-2 font-mono font-bold flex items-center gap-1">
                      {place <= 3 ? <Medal className={`w-4 h-4 ${medalColor}`} /> : `#${place}`}
                    </div>

                    {/* Name Column */}
                    <div className="col-span-4 font-semibold text-white truncate pr-2">
                      {row.name}
                      <span className="block text-3xs font-mono text-slate-500 font-normal flex items-center gap-0.5 mt-0.5">
                        <Map className="w-2.5 h-2.5 text-slate-500" /> {row.region}
                      </span>
                    </div>

                    {/* Character used column */}
                    <div className="col-span-3 text-right truncate text-xs text-slate-400 capitalize">
                      {row.character.split('_')[1] || row.character}
                    </div>

                    {/* Score Value Column */}
                    <div className="col-span-3 text-right font-mono font-bold text-cyan-400">
                      {row.score.toLocaleString()}
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* Info label footer */}
        <div className="p-3 bg-slate-950 border-t border-white/5 text-center shrink-0">
          <p className="text-2xs font-mono text-slate-500">Championship score thresholds automatically sync over localized runs.</p>
        </div>
      </div>
    </div>
  );
};
