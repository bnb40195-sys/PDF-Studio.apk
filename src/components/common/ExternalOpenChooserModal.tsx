import React, { useEffect, useState } from 'react';
import {
  FileText,
  ScanLine,
  QrCode,
  ExternalLink,
  Copy,
  Check,
  FolderOpen,
  Share2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ExternalOpenPreference } from '../../types';
import { isSafeExternalUrl } from '../../utils/externalIntent';

type ChooserTab = 'files' | 'qr';

export const ExternalOpenChooserModal: React.FC = () => {
  const {
    pendingExternalPayload,
    setPendingExternalPayload,
    dispatchExternalPayload,
    updateSettings,
    currentTheme,
    showToast,
  } = useApp();

  const [activeChooserTab, setActiveChooserTab] = useState<ChooserTab>('files');
  const [rememberChoice, setRememberChoice] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!pendingExternalPayload) return;
    setRememberChoice(false);
    setCopied(false);
    if (
      pendingExternalPayload.primaryKind === 'qr-text' ||
      pendingExternalPayload.primaryKind === 'qr-image'
    ) {
      setActiveChooserTab('qr');
    } else {
      setActiveChooserTab('files');
    }
  }, [pendingExternalPayload]);

  if (!pendingExternalPayload) return null;

  const isLight = currentTheme.mode === 'light';
  const payload = pendingExternalPayload;
  const firstFile = payload.files[0];
  const qrData = payload.detectedQr?.data || payload.url || payload.text || '';
  const hasSafeUrl = qrData ? isSafeExternalUrl(qrData) : false;

  const handleSelectTarget = async (target: Exclude<ExternalOpenPreference, 'ask'>) => {
    if (rememberChoice) {
      updateSettings({ externalOpenPreference: target });
    }
    await dispatchExternalPayload(payload, target);
  };

  const handleCopyPayload = async () => {
    if (!qrData) return;
    try {
      await navigator.clipboard.writeText(qrData);
      setCopied(true);
      showToast('تم نسخ المحتوى بنجاح', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('تعذر النسخ إلى الحافظة', 'warning');
    }
  };

  const fileTargets = [
    {
      id: 'viewer' as const,
      label: payload.primaryKind === 'office' ? 'مركز الملفات' : 'عارض PDF',
      sub: payload.primaryKind === 'office' ? 'فتح وتنظيم المستند' : 'قراءة وتحرير PDF',
      icon: payload.primaryKind === 'office' ? FolderOpen : FileText,
      iconBg: 'bg-sky-500/15 border-sky-500/30 text-sky-500',
    },
    {
      id: 'scanner' as const,
      label: 'الماسح الضوئي',
      sub: 'تحسين وفحص وOCR',
      icon: ScanLine,
      iconBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500',
    },
    {
      id: 'qr' as const,
      label: 'استوديو QR',
      sub: 'قراءة وتوليد الرمز',
      icon: QrCode,
      iconBg: 'bg-teal-500/15 border-teal-500/30 text-teal-500',
    },
  ];

  const sourceLabel =
    payload.source === 'android'
      ? 'نظام الهاتف'
      : payload.source === 'share-target'
      ? 'مشاركة خارجية'
      : payload.source === 'launch-queue'
      ? 'فتح ملف مباشر'
      : payload.source === 'url'
      ? 'رابط خارجي'
      : 'مصدر خارجي';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={() => setPendingExternalPayload(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} shadow-2xl overflow-hidden`}
      >
        {/* Top Title (Matches Android "فتح باستخدام" sheet) */}
        <div className="pt-5 pb-3 px-6 text-center">
          <div className="w-10 h-1 rounded-full bg-slate-500/40 mx-auto mb-3 sm:hidden" />
          <h2 className={`text-lg font-bold ${currentTheme.textPrimaryClass}`}>
            فتح باستخدام
          </h2>
          <p className={`text-[11px] mt-0.5 ${currentTheme.textMutedClass}`}>
            مصدر الإدخال: {sourceLabel}
          </p>
        </div>

        {/* Two-tab switcher bar with active underline */}
        <div className={`grid grid-cols-2 border-b ${currentTheme.borderClass}`}>
          <button
            type="button"
            onClick={() => setActiveChooserTab('files')}
            className={`relative py-3 text-sm font-bold transition-colors ${
              activeChooserTab === 'files'
                ? currentTheme.textPrimaryClass
                : currentTheme.textMutedClass
            }`}
          >
            <span>الملفات</span>
            {activeChooserTab === 'files' && (
              <span className={`absolute bottom-0 inset-x-0 h-[3px] ${currentTheme.accentBarClass}`} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveChooserTab('qr')}
            className={`relative py-3 text-sm font-bold transition-colors ${
              activeChooserTab === 'qr'
                ? currentTheme.textPrimaryClass
                : currentTheme.textMutedClass
            }`}
          >
            <span>QR والماسح</span>
            {activeChooserTab === 'qr' && (
              <span className={`absolute bottom-0 inset-x-0 h-[3px] ${currentTheme.accentBarClass}`} />
            )}
          </button>
        </div>

        {/* Incoming item preview */}
        <div className={`mx-5 mt-4 p-3 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} flex items-center justify-between gap-3`}>
          <div className="min-w-0 flex-1">
            {firstFile ? (
              <>
                <p className={`text-xs font-bold truncate ${currentTheme.textPrimaryClass}`}>
                  {payload.files.length > 1
                    ? `${firstFile.name} (+${payload.files.length - 1})`
                    : firstFile.name}
                </p>
                <span className={`text-[11px] font-mono ${currentTheme.textMutedClass}`}>
                  {(firstFile.size / 1024).toFixed(1)} KB
                  {payload.detectedQr ? ' · تم اكتشاف رمز QR' : ''}
                </span>
              </>
            ) : (
              <>
                <p className={`text-xs font-bold truncate font-mono ${currentTheme.textPrimaryClass}`}>
                  {qrData}
                </p>
                <span className={`text-[11px] ${currentTheme.accentTextClass}`}>
                  {payload.detectedQr ? `محتوى ${payload.detectedQr.type.toUpperCase()}` : 'رابط أو نص خارجي'}
                </span>
              </>
            )}
          </div>

          {qrData && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyPayload}
                className={`p-2 rounded-xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} hover:opacity-85`}
                title="نسخ المحتوى"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
              {hasSafeUrl && (
                <a
                  href={qrData}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`p-2 rounded-xl ${currentTheme.accentClass}`}
                  title="فتح الرابط"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* App Target Grid */}
        {activeChooserTab === 'files' ? (
          <div className="grid grid-cols-3 gap-3 px-5 py-6">
            {fileTargets.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTarget(item.id)}
                  className="flex flex-col items-center gap-2 p-2 rounded-2xl transition-transform active:scale-95 group"
                >
                  <div
                    className={`w-16 h-16 rounded-2xl border flex items-center justify-center shadow-md group-hover:scale-105 transition-transform ${item.iconBg}`}
                  >
                    <Icon className="w-8 h-8" />
                  </div>
                  <span className={`text-xs font-bold text-center leading-tight ${currentTheme.textPrimaryClass}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 px-5 py-6">
            <button
              type="button"
              onClick={() => handleSelectTarget('qr')}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl transition-transform active:scale-95 group"
            >
              <div className="w-16 h-16 rounded-2xl border bg-teal-500/15 border-teal-500/30 text-teal-500 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                <QrCode className="w-8 h-8" />
              </div>
              <span className={`text-xs font-bold text-center leading-tight ${currentTheme.textPrimaryClass}`}>
                فتح كرمز QR
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTarget('scanner')}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl transition-transform active:scale-95 group"
            >
              <div className="w-16 h-16 rounded-2xl border bg-emerald-500/15 border-emerald-500/30 text-emerald-500 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                <ScanLine className="w-8 h-8" />
              </div>
              <span className={`text-xs font-bold text-center leading-tight ${currentTheme.textPrimaryClass}`}>
                فحص بالماسح
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (qrData) {
                  void handleCopyPayload();
                } else {
                  void handleSelectTarget('viewer');
                }
              }}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl transition-transform active:scale-95 group"
            >
              <div className="w-16 h-16 rounded-2xl border bg-sky-500/15 border-sky-500/30 text-sky-500 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                {qrData ? <Share2 className="w-8 h-8" /> : <FileText className="w-8 h-8" />}
              </div>
              <span className={`text-xs font-bold text-center leading-tight ${currentTheme.textPrimaryClass}`}>
                {qrData ? 'نسخ المحتوى' : 'عارض PDF'}
              </span>
            </button>
          </div>
        )}

        {/* "تذكر اختياري" Radio Row */}
        <div className="px-6 pb-4 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setRememberChoice((prev) => !prev)}
            className="flex items-center gap-3 text-sm font-medium transition-opacity hover:opacity-90"
            role="checkbox"
            aria-checked={rememberChoice}
          >
            <span className={currentTheme.textPrimaryClass}>تذكر اختياري</span>
            <span
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                rememberChoice
                  ? `${currentTheme.accentBorderClass} ${currentTheme.accentSoftBgClass}`
                  : isLight
                  ? 'border-slate-400'
                  : 'border-slate-500'
              }`}
            >
              {rememberChoice && (
                <span className={`w-3 h-3 rounded-full ${currentTheme.accentBarClass}`} />
              )}
            </span>
          </button>
        </div>

        {/* Full-width Pill Cancel Button */}
        <div className="px-5 pb-6 pt-1">
          <button
            type="button"
            onClick={() => setPendingExternalPayload(null)}
            className={`w-full py-3.5 rounded-full text-sm font-bold border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass} ${
              isLight ? 'hover:bg-black/10' : 'hover:bg-white/10'
            } transition-colors active:scale-[0.99]`}
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
};
