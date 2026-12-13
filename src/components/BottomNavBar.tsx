import React from 'react';
import {
  ScanLine,
  LayoutGrid,
  FileText,
  Settings,
  HelpCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppTab } from '../types';

interface NavItem {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const BottomNavBar: React.FC = () => {
  const { activeTab, setActiveTab, t, scannedPages, currentTheme } = useApp();

  const items: NavItem[] = [
    {
      id: 'scanner',
      label: t.nav.scanner,
      icon: ScanLine,
      badge: scannedPages.length > 0 ? scannedPages.length : undefined,
    },
    {
      id: 'pdf-studio',
      label: t.nav.pdf,
      icon: FileText,
    },
    {
      id: 'qr-studio',
      label: t.nav.qrStudio,
      icon: LayoutGrid,
    },
    {
      id: 'settings',
      label: t.nav.settings,
      icon: Settings,
    },
    {
      id: 'help',
      label: t.nav.help,
      icon: HelpCircle,
    },
  ];

  const isItemActive = (id: AppTab) => {
    if (
      id === 'pdf-studio' &&
      (activeTab === 'pdf-studio' ||
        activeTab === 'viewer' ||
        activeTab === 'images-to-pdf' ||
        activeTab === 'creator' ||
        activeTab === 'ai-creator')
    ) {
      return true;
    }
    return activeTab === id;
  };

  return (
    <nav
      aria-label="التنقل السفلي"
      className={`no-print fixed bottom-0 inset-x-0 z-40 border-t ${currentTheme.borderClass} ${currentTheme.cardBgClass} shadow-[0_-8px_24px_rgba(0,0,0,0.2)] transition-colors duration-200`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between px-1 sm:px-3">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex-1 min-w-0 py-2 px-1 flex flex-col items-center justify-center gap-1 transition-all ${
                active
                  ? currentTheme.accentTextClass
                  : `${currentTheme.textMutedClass} hover:opacity-90`
              }`}
            >
              {/* Top active accent line */}
              {active && (
                <span className={`absolute top-0 inset-x-2 sm:inset-x-4 h-[2.5px] rounded-b-full ${currentTheme.accentBarClass}`} />
              )}

              <div className="relative flex items-center justify-center">
                <Icon className={`w-5 h-5 ${active ? 'scale-105' : ''} transition-transform`} />
                {item.badge !== undefined && (
                  <span className={`absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full ${currentTheme.accentClass} text-[9px] font-mono font-bold flex items-center justify-center`}>
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              <span className={`text-[10px] sm:text-[11px] whitespace-nowrap truncate max-w-full ${active ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
