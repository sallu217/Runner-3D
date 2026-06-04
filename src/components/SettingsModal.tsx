/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { GameSettings, Language, GraphicsQuality } from '../types';
import { TRANSLATIONS } from '../utils/translations';
import { X, Volume2, Music, ShieldAlert, Languages, Layers, Eye, RefreshCw } from 'lucide-react';
import { audioSystem } from '../utils/audio';

interface SettingsModalProps {
  settings: GameSettings;
  onClose: () => void;
  onUpdateSettings: (settings: GameSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onClose, onUpdateSettings }) => {
  const t = TRANSLATIONS[settings.language];

  const updateField = <K extends keyof GameSettings>(field: K, value: GameSettings[K]) => {
    const updated = { ...settings, [field]: value };
    onUpdateSettings(updated);
    audioSystem.playClick();
  };

  const cycleLanguage = () => {
    const langs = Object.values(Language);
    const currIdx = langs.indexOf(settings.language);
    const nextIdx = (currIdx + 1) % langs.length;
    updateField('language', langs[nextIdx]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm select-none" id="settings_modal_mask">
      <div 
        className="w-full max-w-md bg-slate-900 border-4 border-yellow-500 rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(234,179,8,0.4)] flex flex-col max-h-[90vh]"
        id="settings_modal_container"
      >
        {/* Header bar */}
        <div className="flex items-center justify-between p-4 bg-slate-950 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-yellow-500" />
            <h2 className="text-xl font-sans font-bold text-white tracking-tight">{t.settings}</h2>
          </div>
          <button 
            onClick={() => { audioSystem.playClick(); onClose(); }}
            className="p-1 rounded bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            id="settings_close_btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-6 scrollbar-thin">
          
          {/* Sounds and Volume Grid */}
          <div className="space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Music className="w-3.5 h-3.5 text-slate-500" /> Audio Controllers
            </h3>
            
            <div className="space-y-3 bg-slate-950/60 p-3 rounded-lg border border-white/5">
              {/* Music slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-sm text-slate-300">
                  <span className="flex items-center gap-1.5 font-sans"><Music className="w-4 h-4 text-emerald-400" /> {t.music}</span>
                  <span className="font-mono">{Math.round(settings.musicVolume * 100)}%</span>
                </div>
                <input 
                  type="range"
                  min="0"
                  max="1.0"
                  step="0.05"
                  value={settings.musicVolume}
                  onChange={(e) => updateField('musicVolume', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
              </div>

              {/* SFX slider */}
              <div className="space-y-1 pt-2">
                <div className="flex justify-between text-sm text-slate-300">
                  <span className="flex items-center gap-1.5 font-sans"><Volume2 className="w-4 h-4 text-amber-400" /> {t.sfx}</span>
                  <span className="font-mono">{Math.round(settings.sfxVolume * 100)}%</span>
                </div>
                <input 
                  type="range"
                  min="0"
                  max="1.0"
                  step="0.05"
                  value={settings.sfxVolume}
                  onChange={(e) => updateField('sfxVolume', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Language Selector */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Languages className="w-3.5 h-3.5 text-slate-500" /> {t.language}
            </h3>
            <button 
              onClick={cycleLanguage}
              className="w-full flex items-center justify-between p-3.5 bg-slate-950 hover:bg-slate-950/80 rounded-xl border border-white/10 hover:border-yellow-500/40 text-left text-white font-sans text-sm transition-all"
              id="language_dropdown_toggle"
            >
              <span className="font-semibold flex items-center gap-2">
                {settings.language === Language.ENGLISH && '🇺🇸 English'}
                {settings.language === Language.SPANISH && '🇪🇸 Español'}
                {settings.language === Language.PORTUGUESE && '🇧🇷 Português'}
                {settings.language === Language.FRENCH && '🇫🇷 Français'}
                {settings.language === Language.GERMAN && '🇩🇪 Deutsch'}
              </span>
              <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
                Cycle <RefreshCw className="w-3 h-3 animate-spin-slow" />
              </span>
            </button>
          </div>

          {/* Graphics quality selections */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-slate-500" /> {t.quality}
            </h3>
            <div className="grid grid-cols-3 gap-2 bg-slate-950 p-1.5 rounded-xl border border-white/5">
              {[GraphicsQuality.LOW, GraphicsQuality.MEDIUM, GraphicsQuality.HIGH].map((qual) => {
                const isActive = settings.graphicsQuality === qual;
                return (
                  <button
                    key={qual}
                    onClick={() => updateField('graphicsQuality', qual)}
                    className={`p-2.5 text-xs font-sans font-bold rounded-lg transition-all capitalize ${
                      isActive 
                        ? 'bg-yellow-500 text-slate-950 shadow-[0_2px_8px_rgba(234,179,8,0.3)]' 
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {qual === GraphicsQuality.LOW ? t.low : qual === GraphicsQuality.MEDIUM ? t.medium : t.high}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sky Atmosphere presets */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Eye className="w-3.5 h-3.5 text-slate-500" /> {t.theme}
            </h3>
            <div className="grid grid-cols-3 gap-2 bg-slate-950 p-1.5 rounded-xl border border-white/5">
              {['day', 'night', 'cycle'].map((themeName) => {
                const isActive = settings.dayNightMode === themeName;
                return (
                  <button
                    key={themeName}
                    onClick={() => updateField('dayNightMode', themeName as any)}
                    className={`p-2 text-xs font-sans font-semibold rounded-lg transition-all ${
                      isActive 
                        ? 'bg-yellow-500 text-slate-950 shadow-[0_2px_8px_rgba(234,179,8,0.3)]' 
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {themeName === 'day' ? t.day : themeName === 'night' ? t.night : t.cycle}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Performance Switches */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5 text-slate-500" /> Diagnostic Toggles
            </h3>
            <div className="space-y-2">
              {/* FPS Toggle */}
              <label className="flex items-center justify-between p-3 bg-slate-950/40 rounded-xl border border-white/5 cursor-pointer hover:bg-slate-950/60 transition-colors">
                <span className="text-sm font-sans text-slate-200">{t.fps}</span>
                <input 
                  type="checkbox"
                  checked={settings.showFPSId}
                  onChange={(e) => updateField('showFPSId', e.target.checked)}
                  className="w-4 h-4 rounded text-yellow-500 focus:ring-yellow-500 border-slate-700 bg-slate-800 cursor-pointer"
                />
              </label>

              {/* Vibration Toggle */}
              <label className="flex items-center justify-between p-3 bg-slate-950/40 rounded-xl border border-white/5 cursor-pointer hover:bg-slate-950/60 transition-colors">
                <span className="text-sm font-sans text-slate-200">{t.vibration}</span>
                <input 
                  type="checkbox"
                  checked={settings.vibrationEnabled}
                  onChange={(e) => updateField('vibrationEnabled', e.target.checked)}
                  className="w-4 h-4 rounded text-yellow-500 focus:ring-yellow-500 border-slate-700 bg-slate-800 cursor-pointer"
                />
              </label>
            </div>
          </div>

        </div>

        {/* Footer info */}
        <div className="p-4 bg-slate-950 border-t border-white/5 text-center">
          <p className="text-2xs font-mono text-slate-500">Subway Runner 3D Engine • Rev: 1.2.0 • 60 FPS Optimized</p>
        </div>
      </div>
    </div>
  );
};
