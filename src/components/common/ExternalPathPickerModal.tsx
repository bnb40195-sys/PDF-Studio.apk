import React, { useState, useRef } from 'react';
import {
  X,
  HardDrive,
  Smartphone,
  FolderTree,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ExternalPathPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPathSaved?: (path: string) => void;
}

export const ExternalPathPickerModal: React.FC<ExternalPathPickerModalProps> = ({
  isOpen,
  onClose,
  onPathSaved,
}) => {
  const { currentTheme, showToast } = useApp();

  const folderInputRef = useRef<HTMLInputElement>(null);

  const [selectedFolderPath, setSelectedFolderPath] = useState<string>(() => {
    try {
      return localStorage.getItem('docuscan_default_phone_path') || '';
    } catch {
      return '';
    }
  });

  const saveSelectedFolderPath = (path: string) => {
    setSelectedFolderPath(path);
    try {
      if (path) {
        localStorage.setItem('docuscan_default_phone_path', path);
      } else {
        localStorage.removeItem('docuscan_default_phone_path');
      }
    } catch {
      // ignore
    }
    onPathSaved?.(path);
  };

  // Pick folder path strictly from Phone File Manager and save immediately
  const handlePickFromPhoneFileManager = async () => {
    const win = window as Window & {
      showDirectoryPicker?: () => Promise<{ name: string }>;
    };

    if (typeof win.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await win.showDirectoryPicker();
        const resolvedPath = `/storage/emulated/0/${dirHandle.name}/`;
        saveSelectedFolderPath(resolvedPath);
        showToast(`تم تحديد المسار من الهاتف: ${resolvedPath}`, 'success');
        onClose();
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    folderInputRef.current?.click();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`relative w-full max-w-md rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden`}>
        {/* Header */}
        <div className={`flex items-center justify-between pb-4 border-b ${currentTheme.borderClass}`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl ${currentTheme.accentSoftBgClass} border ${currentTheme.accentBorderClass} flex items-center justify-center`}>
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-base font-bold ${currentTheme.textPrimaryClass}`}>
                إختيار مسار الملفات من الهاتف
              </h2>
              <p className={`text-xs ${currentTheme.textMutedClass}`}>
                تحديد مجلد الحفظ مباشرة من مدير ملفات الهاتف
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg ${currentTheme.textMutedClass} hover:opacity-80`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden native phone folder input */}
        <input
          type="file"
          ref={folderInputRef}
          webkitdirectory=""
          multiple
          className="hidden"
          onChange={(e) => {
            const first = e.target.files?.[0];
            if (first) {
              const rel = (first as File & { webkitRelativePath?: string }).webkitRelativePath || first.name;
              const topFolder = rel.includes('/') ? rel.split('/')[0] : 'Download';
              const resolvedPath = `/storage/emulated/0/${topFolder}/`;
              saveSelectedFolderPath(resolvedPath);
              showToast(`تم اختيار المسار من الهاتف: ${resolvedPath}`, 'success');
              onClose();
            }
          }}
        />

        {/* Body */}
        <div className="py-5 space-y-4">
          <div className={`p-5 rounded-xl border border-dashed ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} flex flex-col items-center text-center gap-4`}>
            <div className={`w-12 h-12 rounded-2xl ${currentTheme.accentSoftBgClass} border ${currentTheme.accentBorderClass} flex items-center justify-center`}>
              <HardDrive className="w-6 h-6" />
            </div>
            <div>
              <h4 className={`text-sm font-bold ${currentTheme.textPrimaryClass}`}>
                اختر مجلد الحفظ من ذاكرة الهاتف
              </h4>
              <p className={`text-xs mt-1 ${currentTheme.textMutedClass}`}>
                يفتح مدير الملفات في هاتفك لاختيار المجلد المطلوب مباشرة
              </p>
            </div>

            <button
              type="button"
              onClick={handlePickFromPhoneFileManager}
              className={`w-full px-4 py-3 text-xs sm:text-sm font-bold rounded-xl ${currentTheme.accentClass} shadow-sm flex items-center justify-center gap-2 transition-all active:scale-95`}
            >
              <FolderTree className="w-4 h-4" />
              <span>تحديد مجلد من الهاتف</span>
            </button>
          </div>

          {selectedFolderPath && (
            <div className={`p-3.5 rounded-xl ${currentTheme.accentSoftBgClass} border ${currentTheme.accentBorderClass} flex items-center justify-between gap-2`}>
              <div className="min-w-0">
                <span className={`text-xs font-bold ${currentTheme.accentTextClass} block`}>مسار الهاتف المحدد حالياً:</span>
                <p className={`font-mono text-xs break-all mt-0.5 ${currentTheme.textPrimaryClass}`}>
                  {selectedFolderPath}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  saveSelectedFolderPath('');
                  showToast('تم مسح مسار الهاتف المحفوظ', 'info');
                }}
                className="p-2 rounded-lg text-amber-500 hover:bg-amber-500/15 shrink-0"
                title="مسح المسار"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`pt-3 border-t ${currentTheme.borderClass} flex items-center justify-end`}>
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl ${currentTheme.textMutedClass} hover:opacity-80`}
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
