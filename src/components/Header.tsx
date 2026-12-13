import React from 'react';
import { 
  ScanLine, 
  FolderOpen, 
  Settings, 
  HelpCircle, 
  LayoutGrid
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Header: React.FC<{ onTriggerScan?: () => void }> = () => {
  const { activeTab, setActiveTab, currentTheme, t } = useApp();
  const isLight = currentTheme.mode === 'light';
  const idleHover = isLight ? 'hover:bg-black/5' : 'hover:bg-white/5';

  return (
    <header className={`sticky top-0 z-40 w-full border-b ${currentTheme.borderClass} ${currentTheme.cardBgClass} transition-colors duration-200`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark (fully follows active theme) */}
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
            <span className={`${currentTheme.accentTextClass} font-light mx-1`}>·</span>
            <span className={`text-xs uppercase font-mono tracking-wider ${currentTheme.accentTextClass}`}>PDF Studio</span>
          </button>
        </div>

        {/* Zone 2: Navigation Links (Single-line controls) */}
        <nav className="hidden lg:flex items-center gap-1 xl:gap-2 text-sm font-medium overflow-x-auto">
          <button
            onClick={() => setActiveTab('scanner')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'scanner'
                ? `${currentTheme.accentSoftBgClass} font-semibold`
                : `${currentTheme.textMutedClass} ${idleHover}`
            }`}
          >
            <ScanLine className="w-4 h-4" />
            <span>{t.nav.scanner}</span>
          </button>

          <button
            onClick={() => setActiveTab('qr-studio')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'qr-studio'
                ? `${currentTheme.accentSoftBgClass} font-semibold`
                : `${currentTheme.textMutedClass} ${idleHover}`
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>{t.nav.qrStudio}</span>
          </button>

          <button
            onClick={() => setActiveTab('pdf-studio')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'pdf-studio' || activeTab === 'viewer' || activeTab === 'images-to-pdf' || activeTab === 'creator' || activeTab === 'ai-creator'
                ? `${currentTheme.accentSoftBgClass} font-semibold shadow-sm`
                : `${currentTheme.textMutedClass} ${idleHover}`
            }`}
          >
            <FolderOpen className={`w-4 h-4 ${currentTheme.accentTextClass}`} />
            <span>استوديو ومحرر PDF الشامل</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'settings'
                ? `${currentTheme.accentSoftBgClass} font-semibold`
                : `${currentTheme.textMutedClass} ${idleHover}`
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>{t.nav.settings}</span>
          </button>

          <button
            onClick={() => setActiveTab('help')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'help'
                ? `${currentTheme.accentSoftBgClass} font-semibold`
                : `${currentTheme.textMutedClass} ${idleHover}`
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>{t.nav.help}</span>
          </button>
        </nav>

        {/* Zone 3: Offline Status Badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div 
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} ${currentTheme.textMutedClass}`}
            title="التطبيق يعمل بالكامل بدون إنترنت 100%، وتتطلب ميزات الذكاء الاصطناعي فقط اتصالاً"
          >
            <span>⚡ بدون نت 100%</span>
          </div>
        </div>
      </div>
    </header>
  );
};
