import React, { useEffect, useId, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Settings,
  RefreshCw,
  Flashlight,
  Image as ImageIcon,
  X,
  ZoomIn,
  ZoomOut,
  Camera,
  Copy,
  ExternalLink,
  CheckCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { QrScanResult, ScanCategory } from '../../types';

interface LiveScannerViewProps {
  selectedCategory: ScanCategory;
  onCaptureImage: (dataUrl: string, category: ScanCategory, qrResult?: QrScanResult) => void;
  onPickFromGallery: (files: File[]) => void | Promise<void>;
  autoStart?: boolean;
}

export const LiveScannerView: React.FC<LiveScannerViewProps> = ({
  selectedCategory,
  onCaptureImage,
  onPickFromGallery,
  autoStart = true,
}) => {
  const { setActiveTab, showToast, currentTheme } = useApp();

  const mediaInputId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [showTips, setShowTips] = useState(true);
  const [detectedQr, setDetectedQr] = useState<QrScanResult | null>(null);
  const [isFlashEffect, setIsFlashEffect] = useState(false);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);

  const isLight = currentTheme.mode === 'light';

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setTorchOn(false);
  };

  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
      }
      setIsCameraActive(true);
    } catch {
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        streamRef.current = fallbackStream;
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
          await videoRef.current.play();
        }
        setIsCameraActive(true);
      } catch {
        setIsCameraActive(false);
      }
    }
  };

  useEffect(() => {
    if (autoStart) {
      startCamera(facingMode);
    }
    return () => {
      stopCamera();
    };
  }, [autoStart]);

  // Continuous QR detection loop when camera is active
  useEffect(() => {
    if (!isCameraActive) return;

    let animId: number;
    let lastScanTime = 0;

    const scanFrame = (ts: number) => {
      if (ts - lastScanTime > 180) {
        lastScanTime = ts;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = 480;
          canvas.height = Math.round((video.videoHeight / (video.videoWidth || 1)) * 480);
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'attemptBoth',
            });

            if (code && code.data) {
              let type: QrScanResult['type'] = 'text';
              if (/^https?:\/\//i.test(code.data)) type = 'url';
              else if (/^WIFI:/i.test(code.data)) type = 'wifi';
              else if (/^mailto:/i.test(code.data)) type = 'email';
              else if (/^tel:/i.test(code.data)) type = 'phone';

              setDetectedQr((prev) => {
                if (prev && prev.data === code.data) return prev;
                const result: QrScanResult = {
                  data: code.data,
                  type,
                  timestamp: Date.now(),
                };
                showToast('تم قراءة رمز الاستجابة السريعة بنجاح', 'success');
                return result;
              });
            }
          }
        }
      }
      animId = requestAnimationFrame(scanFrame);
    };

    animId = requestAnimationFrame(scanFrame);
    return () => cancelAnimationFrame(animId);
  }, [isCameraActive]);

  const handleZoomChange = async (nextZoom: number) => {
    const clamped = Math.min(4, Math.max(1, Number(nextZoom.toFixed(1))));
    setZoom(clamped);

    const track = streamRef.current?.getVideoTracks()?.[0];
    if (track) {
      try {
        const capabilities = track.getCapabilities?.() as MediaTrackCapabilities & {
          zoom?: { min: number; max: number };
        };
        if (capabilities?.zoom) {
          const hwZoom = Math.min(capabilities.zoom.max, Math.max(capabilities.zoom.min, clamped));
          await track.applyConstraints({
            advanced: [{ zoom: hwZoom } as MediaTrackConstraintSet],
          });
        }
      } catch {
        // Fallback to CSS scale transform
      }
    }
  };

  const handleToggleTorch = async () => {
    const nextTorch = !torchOn;
    const track = streamRef.current?.getVideoTracks()?.[0];

    if (!track) {
      setTorchOn(nextTorch);
      return;
    }

    try {
      const capabilities = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
      if (capabilities && 'torch' in capabilities && capabilities.torch) {
        await track.applyConstraints({
          advanced: [{ torch: nextTorch } as MediaTrackConstraintSet],
        });
        setTorchOn(nextTorch);
      } else {
        setTorchOn(nextTorch);
      }
    } catch {
      setTorchOn(nextTorch);
    }
  };

  const handleFlipCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    if (isCameraActive) {
      startCamera(nextMode);
    }
  };

  const handleSnap = () => {
    if (!videoRef.current || !canvasRef.current || !isCameraActive) {
      startCamera(facingMode);
      return;
    }

    setIsFlashEffect(true);
    setTimeout(() => setIsFlashEffect(false), 140);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    const cat = selectedCategory === 'all' ? 'document' : selectedCategory;

    onCaptureImage(dataUrl, cat, detectedQr || undefined);
  };

  const handleMediaInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const pickedFiles = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (pickedFiles.length === 0) return;

    setIsProcessingMedia(true);
    try {
      await onPickFromGallery(pickedFiles);
    } finally {
      setIsProcessingMedia(false);
    }
  };

  return (
    <div className={`relative w-full min-h-[calc(100vh-8rem)] ${currentTheme.bgClass} ${currentTheme.textPrimaryClass} flex flex-col justify-between overflow-hidden transition-colors duration-300`}>
      {/* Accessible sr-only media input (works natively via label across Android WebView, iOS & Desktop) */}
      <input
        id={mediaInputId}
        ref={galleryInputRef}
        type="file"
        accept="image/*,.pdf,application/pdf"
        multiple
        className="sr-only"
        onChange={handleMediaInputChange}
      />
      <canvas ref={canvasRef} className="hidden" />

      {/* 1. Top Control Bar (Media Picker, Flashlight, Flip Camera, Settings) */}
      <div className="relative z-20 flex items-center justify-between px-5 sm:px-8 pt-4 pb-2 max-w-3xl w-full mx-auto">
        <label
          htmlFor={mediaInputId}
          className={`w-10 h-10 rounded-full border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} hover:opacity-85 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-sm`}
          title="اختيار الوسائط (صور أو PDF)"
          aria-label="اختيار الوسائط"
        >
          <ImageIcon className="w-5 h-5" />
        </label>

        <div className="flex items-center gap-10 sm:gap-16">
          <button
            type="button"
            onClick={handleToggleTorch}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-95 ${
              torchOn
                ? `${currentTheme.accentSoftBgClass}`
                : `${currentTheme.textMutedClass} hover:opacity-80`
            }`}
            title="الفلاش / الإضاءة"
          >
            <Flashlight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleFlipCamera}
            className={`w-10 h-10 rounded-full ${currentTheme.textPrimaryClass} hover:opacity-80 flex items-center justify-center transition-all active:scale-95`}
            title="تبديل الكاميرا"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`w-10 h-10 rounded-full border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} hover:opacity-85 flex items-center justify-center transition-all active:scale-95 shadow-sm`}
          title="الإعدادات"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* 2. Clean Centered Square Viewfinder */}
      <div className="relative flex-1 flex flex-col items-center justify-center px-4 py-6">
        <div
          onClick={() => {
            if (!isCameraActive) startCamera(facingMode);
          }}
          className={`relative w-64 h-64 sm:w-72 sm:h-72 ${currentTheme.cardBgClass} border ${currentTheme.borderClass} overflow-hidden flex items-center justify-center shadow-2xl ${
            !isCameraActive ? 'cursor-pointer' : ''
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ transform: `scale(${zoom})` }}
            className={`w-full h-full object-cover transition-transform duration-150 ${
              isCameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />

          {isFlashEffect && <div className="absolute inset-0 bg-white z-30 pointer-events-none" />}

          {/* 4 Theme-Colored Corner Brackets */}
          <div className={`absolute top-0 left-0 w-7 h-7 border-t-[4px] border-l-[4px] ${currentTheme.accentBorderClass} rounded-tl-md pointer-events-none z-20`} />
          <div className={`absolute top-0 right-0 w-7 h-7 border-t-[4px] border-r-[4px] ${currentTheme.accentBorderClass} rounded-tr-md pointer-events-none z-20`} />
          <div className={`absolute bottom-0 left-0 w-7 h-7 border-b-[4px] border-l-[4px] ${currentTheme.accentBorderClass} rounded-bl-md pointer-events-none z-20`} />
          <div className={`absolute bottom-0 right-0 w-7 h-7 border-b-[4px] border-r-[4px] ${currentTheme.accentBorderClass} rounded-br-md pointer-events-none z-20`} />

          {/* Sweeping Laser Line */}
          <div className={`absolute inset-x-3 h-[2.5px] rounded-full ${currentTheme.accentBarClass} opacity-90 shadow-lg animate-scan-laser pointer-events-none z-20`} />
        </div>

        {/* Direct Action Row: Pick Media / Camera Snap */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <label
            htmlFor={mediaInputId}
            className={`px-4 py-2 rounded-full border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} hover:opacity-90 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer`}
          >
            <ImageIcon className={`w-4 h-4 ${currentTheme.accentTextClass}`} />
            <span>{isProcessingMedia ? 'جاري تحميل الوسائط...' : 'إختيار الوسائط (صور / PDF)'}</span>
          </label>

          {isCameraActive ? (
            <button
              type="button"
              onClick={handleSnap}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 ${currentTheme.accentClass}`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>التقاط وحفظ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startCamera(facingMode)}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 ${currentTheme.accentClass}`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>تشغيل الكاميرا</span>
            </button>
          )}
        </div>

        {/* Live QR Result Banner */}
        {detectedQr && (
          <div className={`mt-4 w-full max-w-md rounded-2xl ${currentTheme.cardBgClass} border ${currentTheme.accentBorderClass} p-3 flex items-center justify-between gap-3 shadow-lg`}>
            <div className="min-w-0 flex-1">
              <span className={`text-[11px] font-bold ${currentTheme.accentTextClass} flex items-center gap-1`}>
                <CheckCircle className="w-3.5 h-3.5" />
                <span>تم فك التشفير ({detectedQr.type.toUpperCase()})</span>
              </span>
              <p className={`text-xs ${currentTheme.textPrimaryClass} font-mono truncate mt-0.5 select-all`}>
                {detectedQr.data}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {detectedQr.type === 'url' && (
                <a
                  href={detectedQr.data}
                  target="_blank"
                  rel="noreferrer"
                  className={`p-2 rounded-lg ${currentTheme.accentClass}`}
                  title="فتح الرابط"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(detectedQr.data);
                  showToast('تم نسخ البيانات', 'success');
                }}
                className={`p-2 rounded-lg border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass}`}
                title="نسخ"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDetectedQr(null)}
                className={`p-1.5 ${currentTheme.textMutedClass} hover:opacity-80`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Dismissible Tips + Zoom Control Slider */}
      <div className="relative z-20 px-5 sm:px-8 pb-5 space-y-4 max-w-2xl w-full mx-auto">
        {showTips && (
          <div className="relative flex items-start justify-center gap-3 text-center px-6">
            <button
              type="button"
              onClick={() => setShowTips(false)}
              className={`absolute left-0 top-0.5 p-1 ${currentTheme.textMutedClass} hover:opacity-80 transition-colors`}
              aria-label="إغلاق النصيحة"
            >
              <X className="w-4 h-4" />
            </button>
            <p className={`text-xs ${currentTheme.textMutedClass} leading-relaxed`}>
              💡 نصائح: ١. تجنب وضع الكاميرا بشكل قريب جدًا. ٢. تأكد من أن رمز الاستجابة السريعة أو الباركود معروضًا داخل الإطار.
            </p>
          </div>
        )}

        {/* Zoom Slider Row */}
        <div className="flex items-center justify-center gap-4 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => handleZoomChange(zoom + 0.25)}
            className={`p-1.5 ${currentTheme.textPrimaryClass} hover:opacity-80 transition-colors`}
            title="تكبير"
          >
            <ZoomIn className="w-5 h-5" />
          </button>

          <input
            type="range"
            min="1"
            max="4"
            step="0.1"
            value={zoom}
            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            className={`flex-1 h-1.5 rounded-full ${isLight ? 'bg-slate-300 accent-slate-800' : 'bg-white/20 accent-white'} cursor-pointer`}
            aria-label="مستوى التكبير"
          />

          <button
            type="button"
            onClick={() => handleZoomChange(zoom - 0.25)}
            className={`p-1.5 ${currentTheme.textPrimaryClass} hover:opacity-80 transition-colors`}
            title="تصغير"
          >
            <ZoomOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
