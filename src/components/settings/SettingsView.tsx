import React from 'react';
import {
  Globe,
  Palette,
  FileCheck,
  RotateCcw,
  Check,
  Smartphone,
  FolderOpen,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Language, BackgroundThemeId } from '../../types';
import { backgroundThemes } from '../../utils/themes';
import { ExternalPathPickerModal } from '../common/ExternalPathPickerModal';

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, currentTheme, t, showToast } = useApp();

  const [showPhonePathModal, setShowPhonePathModal] = React.useState(false);
  const [phonePath, setPhonePath] = React.useState<string>(() => {
    try {
      return localStorage.getItem('docuscan_default_phone_path') || '';
    } catch {
      return '';
    }
  });

  const inputSurface = currentTheme.inputBgClass;
  const idleTileSurface = `${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} hover:opacity-90`;

  const handleLanguageChange = (lang: Language) => {
    updateSettings({ language: lang });
    showToast(t.settings.settingsSaved, 'success');
  };

  const handleThemeChange = (themeId: BackgroundThemeId) => {
    updateSettings({ themeId });
    showToast(t.settings.settingsSaved, 'success');
  };

  const handleReset = () => {
    updateSettings({
      language: 'ar',
      themeId: 'dark-obsidian',
      defaultPageSize: 'a4',
      defaultOrientation: 'portrait',
      pdfQuality: 'high',
      autoEnhanceScans: true,
      includeTimestampWatermark: true,
    });
    showToast('تمت استعادة الإعدادات الافتراضية بنجاح', 'info');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Title */}
      <div>
        <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${currentTheme.textPrimaryClass}`}>
          {t.settings.title}
        </h1>
        <p className={`mt-1 text-xs sm:text-sm ${currentTheme.textMutedClass}`}>
          {t.settings.subtitle}
        </p>
      </div>

      {/* 1. Language Settings */}
      <div className={`p-6 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} space-y-4`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className={`text-base font-bold ${currentTheme.textPrimaryClass}`}>
              {t.settings.languageSection}
            </h2>
            <p className={`text-xs ${currentTheme.textMutedClass}`}>
              {t.settings.languageDesc}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          {[
            { id: 'ar', label: 'العربية', sub: 'Arabic (RTL)', flag: '🇸🇦' },
            { id: 'en', label: 'English', sub: 'English (LTR)', flag: '🇬🇧' },
            { id: 'fr', label: 'Français', sub: 'French (LTR)', flag: '🇫🇷' },
            { id: 'es', label: 'Español', sub: 'Spanish (LTR)', flag: '🇪🇸' },
          ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLanguageChange(item.id as Language)}
                className={`p-3.5 rounded-xl border text-right flex items-center justify-between transition-all ${
                  settings.language === item.id
                    ? `${currentTheme.accentBorderClass} ${currentTheme.accentSoftBgClass} ring-2`
                    : idleTileSurface
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl shrink-0">{item.flag}</span>
                  <div className="min-w-0">
                    <p className={`text-sm font-bold truncate ${currentTheme.textPrimaryClass}`}>
                      {item.label}
                    </p>
                    <span className={`text-[11px] block truncate ${currentTheme.textMutedClass}`}>
                      {item.sub}
                    </span>
                  </div>
                </div>
                {settings.language === item.id && (
                  <Check className={`w-4 h-4 ${currentTheme.accentTextClass} shrink-0`} />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Unified Single-Color Theme & Background Palette */}
        <div className={`p-6 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} space-y-4`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${currentTheme.accentSoftBgClass} flex items-center justify-center`}>
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-base font-bold ${currentTheme.textPrimaryClass}`}>
                مظهر وخلفية التطبيق (لون موحد)
              </h2>
              <p className={`text-xs ${currentTheme.textMutedClass}`}>
                اختر لوناً موحداً للخلفية والقوائم والبطاقات في كامل التطبيق
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {backgroundThemes.map((theme) => {
              const isSelected = settings.themeId === theme.id;
              const themeName = theme.name[settings.language] || theme.name.ar;

              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleThemeChange(theme.id)}
                  className={`p-3.5 rounded-xl border text-right flex items-center justify-between gap-3 transition-all ${
                    isSelected
                      ? `${currentTheme.accentBorderClass} ${currentTheme.accentSoftBgClass} ring-2`
                      : idleTileSurface
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border shrink-0 shadow-sm ${
                        theme.mode === 'light' ? 'border-black/15' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: theme.previewColor }}
                    />
                    <div className="min-w-0">
                      <p className={`text-xs sm:text-sm font-bold truncate ${currentTheme.textPrimaryClass}`}>
                        {themeName}
                      </p>
                      <span className={`text-[11px] ${currentTheme.textMutedClass}`}>
                        {theme.mode === 'dark' ? 'لون داكن موحد' : 'لون فاتح موحد'}
                      </span>
                    </div>
                  </div>

                  {isSelected && (
                    <Check className={`w-4 h-4 ${currentTheme.accentTextClass} shrink-0`} />
                  )}
                </button>
              );
            })}
          </div>
      </div>

      {/* 3. PDF Export Preferences */}
      <div className={`p-6 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} space-y-4`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
            <FileCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className={`text-base font-bold ${currentTheme.textPrimaryClass}`}>
              {t.settings.exportSection}
            </h2>
            <p className={`text-xs ${currentTheme.textMutedClass}`}>
              {t.settings.exportDesc}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className={`text-xs font-semibold ${currentTheme.textMutedClass}`}>
              {t.settings.defaultPaperSize}
            </label>
            <select
              value={settings.defaultPageSize}
              onChange={(e) => updateSettings({ defaultPageSize: e.target.value as 'a4' | 'letter' | 'legal' })}
              className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none focus:border-emerald-500 ${inputSurface}`}
            >
              <option value="a4">A4 (210 × 297 mm) - القياس القياسي</option>
              <option value="letter">US Letter (8.5 × 11 in)</option>
              <option value="legal">US Legal (8.5 × 14 in)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={`text-xs font-semibold ${currentTheme.textMutedClass}`}>
              {t.settings.defaultQuality}
            </label>
            <select
              value={settings.pdfQuality}
              onChange={(e) => updateSettings({ pdfQuality: e.target.value as 'high' | 'medium' | 'compact' })}
              className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none focus:border-emerald-500 ${inputSurface}`}
            >
              <option value="high">{t.settings.qualityHigh}</option>
              <option value="medium">{t.settings.qualityMedium}</option>
              <option value="compact">{t.settings.qualityCompact}</option>
            </select>
          </div>
        </div>

        <div className="pt-2 space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoEnhanceScans}
              onChange={(e) => updateSettings({ autoEnhanceScans: e.target.checked })}
              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span className={`text-xs sm:text-sm ${currentTheme.textPrimaryClass}`}>
              تطبيق فلتر التنقية الذكية تلقائياً عند المسح
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.includeTimestampWatermark}
              onChange={(e) => updateSettings({ includeTimestampWatermark: e.target.checked })}
              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span className={`text-xs sm:text-sm ${currentTheme.textPrimaryClass}`}>
              {t.settings.includeWatermarkToggle}
            </span>
          </label>
        </div>
      </div>

      {/* 4. Phone File Manager Path Selection (Exclusive to Settings) */}
      <div className={`p-6 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${currentTheme.accentSoftBgClass} flex items-center justify-center shrink-0`}>
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-base font-bold ${currentTheme.textPrimaryClass}`}>
                إختيار مسار الملفات من الهاتف
              </h2>
              <p className={`text-xs ${currentTheme.textMutedClass}`}>
                تحديد مجلد أو مسار ملفات الهاتف مباشرة من مدير الملفات
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPhonePathModal(true)}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 shrink-0 ${currentTheme.accentClass}`}
          >
            <FolderOpen className="w-4 h-4" />
            <span>إختيار مسار من الهاتف</span>
          </button>
        </div>

        {phonePath && (
          <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${inputSurface}`}>
            <span className={`${currentTheme.textMutedClass} shrink-0`}>المسار المحدد:</span>
            <span className={`font-mono ${currentTheme.accentTextClass} truncate`}>{phonePath}</span>
          </div>
        )}
      </div>

      {/* Footer Reset */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={handleReset}
          className={`px-4 py-2 text-xs font-medium ${currentTheme.textMutedClass} hover:text-amber-400 transition-colors flex items-center gap-2`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t.settings.resetDefaults}</span>
        </button>

        <span className={`text-xs font-mono ${currentTheme.textMutedClass}`}>
          DocuScan Studio · 100% Client-Side
        </span>
      </div>

      <ExternalPathPickerModal
        isOpen={showPhonePathModal}
        onClose={() => setShowPhonePathModal(false)}
        onPathSaved={(path) => setPhonePath(path)}
      />
    </div>
  );
};
