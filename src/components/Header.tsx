import React, { useState } from 'react';
import { 
  ScanLine, 
  FolderOpen, 
  Settings, 
  HelpCircle, 
  Camera,
  LayoutGrid
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Header: React.FC<{ onTriggerScan?: () => void }> = ({ onTriggerScan }) => {
  const { activeTab, setActiveTab, currentTheme, t } = useApp();

  return (
    <header className={`sticky top-0 z-40 w-full border-b ${currentTheme.borderClass} ${currentTheme.cardBgClass} transition-colors duration-200`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <img
            src="/app-logo.svg"
            alt="DocuScan & PDF Studio Logo"
            className="w-9 h-9 rounded-lg shadow-sm shrink-0 object-cover"
          />
          <button 
            onClick={() => setActiveTab('scanner')} 
            className="text-left font-bold text-lg tracking-tight whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            <span className={currentTheme.textPrimaryClass}>DocuScan</span>
            <span className="text-emerald-500 font-light mx-1">·</span>
            <span className="text-xs uppercase font-mono tracking-wider text-emerald-400">PDF Studio</span>
          </button>
        </div>

        {/* Zone 2: Navigation Links (Single-line controls) */}
        <nav className="hidden lg:flex items-center gap-1 xl:gap-2 text-sm font-medium overflow-x-auto">
          <button
            onClick={() => setActiveTab('scanner')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'scanner'
                ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                : `${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass} hover:bg-white/5`
            }`}
          >
            <ScanLine className="w-4 h-4" />
            <span>{t.nav.scanner}</span>
          </button>

          <button
            onClick={() => setActiveTab('qr-studio')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'qr-studio'
                ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                : `${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass} hover:bg-white/5`
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>{t.nav.qrStudio}</span>
          </button>

          <button
            onClick={() => setActiveTab('pdf-studio')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'pdf-studio' || activeTab === 'viewer' || activeTab === 'images-to-pdf' || activeTab === 'creator' || activeTab === 'ai-creator'
                ? 'bg-emerald-500/15 text-emerald-400 font-semibold shadow-sm'
                : `${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass} hover:bg-white/5`
            }`}
          >
            <FolderOpen className="w-4 h-4 text-emerald-400" />
            <span>استوديو ومحرر PDF الشامل</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'settings'
                ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                : `${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass} hover:bg-white/5`
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>{t.nav.settings}</span>
          </button>

          <button
            onClick={() => setActiveTab('help')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'help'
                ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                : `${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass} hover:bg-white/5`
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>{t.nav.help}</span>
          </button>
        </nav>

        {/* Zone 3: Offline Status Badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div 
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border ${currentTheme.borderClass} ${currentTheme.textMutedClass}`}
            title="التطبيق يعمل بالكامل بدون إنترنت 100%، وتتطلب ميزات الذكاء الاصطناعي فقط اتصالاً"
          >
            <span>⚡ بدون نت 100%</span>
          </div>
        </div>
      </div>
    </header>
  );
};
