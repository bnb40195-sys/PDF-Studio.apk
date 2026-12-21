import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useApp } from '../../context/AppContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { currentTheme, showToast } = useApp();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const ok = await install();
          if (ok) {
            showToast('تم تثبيت التطبيق بنجاح — سيظهر الآن في قائمة "فتح باستخدام"', 'success');
          }
        }}
        className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 ${currentTheme.accentClass}`}
      >
        <Download className="w-4 h-4" />
        <span>تثبيت التطبيق لتفعيل "فتح باستخدام"</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass} flex items-center justify-center gap-2 hover:opacity-90 transition-all`}
        >
          <Smartphone className="w-4 h-4" />
          <span>طريقة التثبيت على iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className={`w-full max-w-sm rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} p-6 shadow-2xl space-y-4`}>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">تثبيت التطبيق على iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className={`p-1 rounded-lg ${currentTheme.textMutedClass}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className={`text-xs leading-relaxed ${currentTheme.textMutedClass}`}>
                1. اضغط على زر <strong>مشاركة (Share)</strong> في شريط متصفح Safari.<br />
                2. مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold ${currentTheme.accentClass}`}
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
