/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameCharacter, GameSettings, PowerUpUpgrade, UserProgress } from '../types';
import { TRANSLATIONS } from '../utils/translations';
import { INITIAL_CHARACTERS } from '../utils/storage';
import { X, Sparkles, Coins, Zap, ShieldCheck, Heart, ArrowUpCircle, Info } from 'lucide-react';
import { audioSystem } from '../utils/audio';

interface ShopModalProps {
  progress: UserProgress;
  settings: GameSettings;
  onClose: () => void;
  onUpdateProgress: (updated: UserProgress) => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ progress, settings, onClose, onUpdateProgress }) => {
  const t = TRANSLATIONS[settings.language];
  const [activeTab, setActiveTab] = useState<'runners' | 'upgrades'>('runners');
  const [selectedCharacter, setSelectedCharacter] = useState<GameCharacter>(() => {
    return INITIAL_CHARACTERS.find(c => c.id === progress.selectedCharacterId) || INITIAL_CHARACTERS[0];
  });

  const allCharacters = INITIAL_CHARACTERS.map(c => ({
    ...c,
    unlocked: progress.unlockedCharacterIds.includes(c.id)
  }));

  const activeCharInList = allCharacters.find(c => c.id === selectedCharacter.id) || selectedCharacter;

  // Track error or notification states
  const [errorText, setErrorText] = useState<string | null>(null);

  const purchaseCharacter = (char: GameCharacter) => {
    setErrorText(null);
    let updatedCoins = progress.coins;
    let updatedGems = progress.gems;

    if (char.currency === 'coins') {
      if (progress.coins < char.cost) {
        setErrorText(settings.language === 'en' ? 'Insufficient coins!' : '¡Monedas insuficientes!');
        return;
      }
      updatedCoins -= char.cost;
    } else if (char.currency === 'gems') {
      if (progress.gems < char.cost) {
        setErrorText(settings.language === 'en' ? 'Insufficient gems!' : '¡Gemas insuficientes!');
        return;
      }
      updatedGems -= char.cost;
    }

    // Purchase completes
    const updatedUnlocked = [...progress.unlockedCharacterIds, char.id];
    const updatedProgress: UserProgress = {
      ...progress,
      coins: updatedCoins,
      gems: updatedGems,
      unlockedCharacterIds: updatedUnlocked,
      selectedCharacterId: char.id
    };

    onUpdateProgress(updatedProgress);
    audioSystem.playUpgrade();
  };

  const equipCharacter = (char: GameCharacter) => {
    setErrorText(null);
    const updatedProgress: UserProgress = {
      ...progress,
      selectedCharacterId: char.id
    };
    onUpdateProgress(updatedProgress);
    audioSystem.playClick();
  };

  const upgradePowerUp = (upgrade: PowerUpUpgrade) => {
    setErrorText(null);
    if (upgrade.currentLevel >= upgrade.maxLevel) return;

    // cost of next level
    const nextLevel = upgrade.currentLevel + 1;
    const upgradeCost = Math.round(upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.currentLevel - 1));

    if (progress.coins < upgradeCost) {
      setErrorText(settings.language === 'en' ? 'Insufficient coins!' : '¡Monedas insuficientes!');
      return;
    }

    // apply upgrade
    const updatedUpgrades = progress.upgrades.map(u => {
      if (u.id === upgrade.id) {
        return { ...u, currentLevel: nextLevel };
      }
      return u;
    });

    const updatedProgress: UserProgress = {
      ...progress,
      coins: progress.coins - upgradeCost,
      upgrades: updatedUpgrades
    };

    onUpdateProgress(updatedProgress);
    audioSystem.playUpgrade();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm select-none" id="shop_modal_mask">
      <div 
        className="w-full max-w-2xl bg-slate-900 border-4 border-emerald-500 rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(16,185,129,0.4)] flex flex-col h-[85vh]"
        id="shop_modal_container"
      >
        {/* Floating Top Header */}
        <div className="flex items-center justify-between p-4 bg-slate-950 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400 animate-pulse" />
            <h2 className="text-xl font-sans font-bold text-white tracking-tight">{t.shop}</h2>
          </div>
          
          {/* Currencies stats */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-500/20 px-2.5 py-1 rounded-full text-yellow-400 font-mono text-sm">
              <Coins className="w-4 h-4" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-full text-cyan-400 font-mono text-sm">
              <Sparkles className="w-4 h-4" />
              <span>{progress.gems.toLocaleString()}</span>
            </div>
            <button 
              onClick={() => { audioSystem.playClick(); onClose(); }}
              className="p-1 rounded bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              id="shop_close_btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-white/5 bg-slate-950 shrink-0">
          <button
            onClick={() => { audioSystem.playClick(); setActiveTab('runners'); }}
            className={`flex-1 py-3 text-sm font-sans font-bold transition-all text-center border-b-2 ${
              activeTab === 'runners' 
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5' 
                : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            🏃 {t.characters}
          </button>
          <button
            onClick={() => { audioSystem.playClick(); setActiveTab('upgrades'); }}
            className={`flex-1 py-3 text-sm font-sans font-bold transition-all text-center border-b-2 ${
              activeTab === 'upgrades' 
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5' 
                : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            ⚡ {t.upgradeShop}
          </button>
        </div>

        {/* Dynamic Inner Body Scroll lists */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row bg-slate-900/40">
          
          {activeTab === 'runners' ? (
            <>
              {/* Left sidebar: Characters checklist */}
              <div className="w-full md:w-1/2 overflow-y-auto p-4 border-b md:border-b-0 md:border-r border-white/5 space-y-2 scrollbar-thin">
                {allCharacters.map((char) => {
                  const isSelected = selectedCharacter.id === char.id;
                  const isCurrentSelection = progress.selectedCharacterId === char.id;
                  return (
                    <button
                      key={char.id}
                      onClick={() => { audioSystem.playClick(); setSelectedCharacter(char); }}
                      className={`w-full flex items-center justify-between p-3.5 rounded-xl border transition-all hover:bg-slate-950/40 ${
                        isSelected 
                          ? 'border-emerald-500 bg-emerald-500/10 shadow-[0_4px_12px_rgba(16,185,129,0.15)]' 
                          : 'border-white/5 bg-slate-950/20'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* Circle badge representing runner main skin color */}
                        <div 
                          className="w-10 h-10 rounded-full border-2 border-white/20 flex items-center justify-center font-bold text-white shadow-inner"
                          style={{ backgroundColor: char.color }}
                        >
                          {char.name[0]}
                        </div>
                        <div className="text-left">
                          <h4 className="font-sans font-bold text-white text-sm flex items-center gap-1.5">
                            {char.name}
                            {isCurrentSelection && (
                              <span className="text-3xs font-mono uppercase bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded">Selected</span>
                            )}
                          </h4>
                          <p className="text-xs text-slate-400 font-mono capitalize">{char.assetType} Skin</p>
                        </div>
                      </div>

                      {/* Currency values badge */}
                      <div>
                        {char.unlocked ? (
                          <span className="text-xs font-sans text-emerald-400 font-bold bg-emerald-500/10 px-2 py-1 rounded">Unlocked</span>
                        ) : (
                          <div className="flex items-center gap-1 text-xs font-mono font-bold bg-slate-950 px-2.5 py-1.5 rounded-lg border border-white/10">
                            {char.currency === 'coins' ? <Coins className="w-3.5 h-3.5 text-yellow-500" /> : <Sparkles className="w-3.5 h-3.5 text-cyan-500" />}
                            <span>{char.cost}</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right side: Selected char details, stats & transaction buttons */}
              <div className="flex-1 p-5 flex flex-col justify-between overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    {/* Centered Large preview representation */}
                    <div 
                      className="w-20 h-20 rounded-2xl border-4 border-slate-950 flex flex-col items-center justify-center shadow-lg relative overflow-hidden"
                      style={{ backgroundColor: selectedCharacter.color }}
                    >
                      <span className="text-2xl font-black text-slate-950">{selectedCharacter.name[0]}</span>
                      <div className="absolute bottom-0 inset-x-0 h-4" style={{ backgroundColor: selectedCharacter.accentColor }} />
                    </div>

                    <div>
                      <h3 className="text-xl font-bold font-sans text-white">{selectedCharacter.name}</h3>
                      <p className="text-xs text-slate-400 max-w-xs leading-relaxed mt-1 italic">
                        "{selectedCharacter.description}"
                      </p>
                    </div>
                  </div>

                  {/* Character visual scale perks */}
                  <div className="space-y-3 bg-slate-950/60 p-4 rounded-xl border border-white/5">
                    <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-400" /> {t.characterPower}
                    </h4>

                    {/* Speed Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-sans">{t.speedMult}</span>
                        <span className="text-emerald-400 font-mono">+{selectedCharacter.stats.speedBoost}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 transition-all duration-300" 
                          style={{ width: `${Math.min(selectedCharacter.stats.speedBoost * 6, 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Magnet Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-sans">{t.magMult}</span>
                        <span className="text-orange-400 font-mono">{selectedCharacter.stats.magnetCapacity}X Radius</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-orange-500 transition-all duration-300" 
                          style={{ width: `${Math.min(selectedCharacter.stats.magnetCapacity * 40, 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Jump Bonus bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-sans">{t.jumpBonus}</span>
                        <span className="text-pink-400 font-mono">+{Math.round(selectedCharacter.stats.jumpHeight * 100)}% arc</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-pink-500 transition-all duration-300" 
                          style={{ width: `${Math.min(selectedCharacter.stats.jumpHeight * 500, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer transactions area */}
                <div className="space-y-3 pt-4">
                  {errorText && (
                    <div className="p-2.5 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-xs font-mono text-center">
                      ⚠️ {errorText}
                    </div>
                  )}

                  {activeCharInList.unlocked ? (
                    <button
                      disabled={progress.selectedCharacterId === selectedCharacter.id}
                      onClick={() => equipCharacter(selectedCharacter)}
                      className={`w-full py-3 px-4 font-sans font-bold rounded-xl transition-all cursor-pointer ${
                        progress.selectedCharacterId === selectedCharacter.id
                          ? 'bg-slate-800 text-slate-500'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 hover:shadow-[0_4px_15px_rgba(16,185,129,0.3)]'
                      }`}
                    >
                      {progress.selectedCharacterId === selectedCharacter.id ? t.unlocked : t.equip}
                    </button>
                  ) : (
                    <button
                      onClick={() => purchaseCharacter(selectedCharacter)}
                      className="w-full py-3 px-4 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-sans font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer hover:shadow-[0_4px_15px_rgba(234,179,8,0.3)]"
                    >
                      <span>{t.buy}</span>
                      {selectedCharacter.currency === 'coins' ? <Coins className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                      <span className="font-mono">{selectedCharacter.cost}</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* Tab: PowerUp upgrades */
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
              {progress.upgrades.map((upgrade) => {
                const nextLevel = upgrade.currentLevel + 1;
                const isMaxed = upgrade.currentLevel >= upgrade.maxLevel;
                const costOfUpgrade = isMaxed 
                  ? 0 
                  : Math.round(upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.currentLevel - 1));
                
                // Active duration representation
                const durationSeconds = upgrade.baseDuration + (upgrade.currentLevel - 1) * upgrade.durationBonusPerLevel;

                let iconColor = 'text-red-400';
                if (upgrade.id === 'magnet') iconColor = 'text-red-400';
                else if (upgrade.id === 'double') iconColor = 'text-yellow-400';
                else if (upgrade.id === 'shield') iconColor = 'text-cyan-400';
                else if (upgrade.id === 'boost') iconColor = 'text-orange-400';
                else if (upgrade.id === 'hoverboard') iconColor = 'text-emerald-400';

                return (
                  <div 
                    key={upgrade.id}
                    className="w-full flex flex-col md:flex-row md:items-center justify-between p-4 bg-slate-950/40 rounded-xl border border-white/5 hover:border-white/10 transition-all gap-4"
                  >
                    <div className="flex items-start gap-3.5 max-w-md">
                      <div className={`p-2.5 rounded-lg bg-slate-950 border border-white/10 ${iconColor}`}>
                        {upgrade.id === 'magnet' && <Zap className="w-5 h-5" />}
                        {upgrade.id === 'double' && <Coins className="w-5 h-5" />}
                        {upgrade.id === 'shield' && <ShieldCheck className="w-5 h-5" />}
                        {upgrade.id === 'boost' && <ArrowUpCircle className="w-5 h-5" />}
                        {upgrade.id === 'hoverboard' && <Heart className="w-5 h-5" />}
                      </div>

                      <div className="space-y-1 text-left">
                        <div className="flex items-center gap-2">
                          <h4 className="font-sans font-bold text-white text-sm">{upgrade.name}</h4>
                          <span className="text-3xs font-mono bg-white/10 text-white px-1.5 py-0.5 rounded">
                            {t.level} {upgrade.currentLevel}/{upgrade.maxLevel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 font-sans leading-tight">
                          {upgrade.id === 'magnet' && t.magnetDesc}
                          {upgrade.id === 'double' && t.doubleDesc}
                          {upgrade.id === 'shield' && t.shieldDesc}
                          {upgrade.id === 'boost' && t.boostDesc}
                          {upgrade.id === 'hoverboard' && t.hoverboardDesc}
                        </p>
                        <div className="flex items-center gap-1 pt-1">
                          <Info className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-2xs font-mono text-slate-500">Active Duration: <b className="text-slate-300">{durationSeconds}s</b></span>
                        </div>
                      </div>
                    </div>

                    {/* Level progress bar and upgrade action buttons */}
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="hidden md:flex flex-col items-end gap-1.5">
                        {/* Dots mapping active levels */}
                        <div className="flex items-center gap-1">
                          {Array.from({ length: upgrade.maxLevel }).map((_, idx) => (
                            <div 
                              key={idx}
                              className={`w-3 h-1.5 rounded-full transition-all ${
                                idx < upgrade.currentLevel ? 'bg-emerald-500' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {isMaxed ? (
                        <div className="text-xs font-mono bg-emerald-500/20 text-emerald-400 font-bold px-3 py-2 rounded-lg border border-emerald-500/30">
                          {t.maxed}
                        </div>
                      ) : (
                        <button
                          onClick={() => upgradePowerUp(upgrade)}
                          className="py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-sans font-bold text-xs rounded-lg flex items-center gap-1 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 font-mono transition-all hover:shadow-[0_2px_8px_rgba(16,185,129,0.3)] cursor-pointer"
                        >
                          <span>{t.upgrade} (${costOfUpgrade})</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>

        {/* Info panel */}
        <div className="p-3 bg-slate-950 border-t border-white/5 text-center shrink-0">
          <p className="text-2xs font-mono text-slate-500">All character stats and upgraded booster timings are saved onto your local memory engine.</p>
        </div>
      </div>
    </div>
  );
};
