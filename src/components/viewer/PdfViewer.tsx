import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Layers,
  Stamp,
  RefreshCw,
  ScanLine,
  Share2,
  Search,
  RotateCw,
  Columns2,
  MoreVertical,
  Pencil,
  FileDown,
  X,
  FilePlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { createSampleDemoPdf, watermarkExternalPdf } from '../../utils/pdfGenerator';
import { ScannedPage } from '../../types';

declare global {
  interface Window {
    pdfjsLib?: any;
  }
}

interface PdfViewerProps {
  onBack?: () => void;
  onEditInCreator?: () => void;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({ onBack, onEditInCreator }) => {
  const {
    openedPdf,
    setOpenedPdf,
    currentTheme,
    t,
    showToast,
    addScannedPages,
    setActiveTab,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null);

  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.2);
  const [rotation, setRotation] = useState<number>(0);
  const [fitWidth, setFitWidth] = useState<boolean>(true);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});

  const [showSearchBar, setShowSearchBar] = useState<boolean>(false);
  const [jumpPageInput, setJumpPageInput] = useState<string>('1');
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const [showEditSheet, setShowEditSheet] = useState<boolean>(false);
  const [showWatermarkModal, setShowWatermarkModal] = useState<boolean>(false);
  const [watermarkInput, setWatermarkInput] = useState<string>('ORIGINAL COPY');
  const [isImportingAll, setIsImportingAll] = useState<boolean>(false);

  const handleFileChange = async (file: File) => {
    if (!file || file.type !== 'application/pdf') {
      showToast('يرجى اختيار ملف بصيغة PDF صالحة', 'warning');
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      setOpenedPdf({
        name: file.name,
        size: file.size,
        url,
        arrayBuffer,
      });

      setCurrentPage(1);
      setRotation(0);
      showToast(`تم فتح الملف: ${file.name}`, 'success');
    } catch (err) {
      console.error('Failed reading PDF file', err);
      showToast(t.common.error, 'error');
    }
  };

  const handleLoadDemoPdf = async () => {
    try {
      const { blob, url } = await createSampleDemoPdf();
      const arrayBuffer = await blob.arrayBuffer();
      setOpenedPdf({
        name: 'User_Guide.pdf',
        size: blob.size,
        url,
        arrayBuffer,
      });
      setCurrentPage(1);
      setRotation(0);
    } catch (err) {
      console.error(err);
      showToast(t.common.error, 'error');
    }
  };

  useEffect(() => {
    if (!openedPdf) {
      handleLoadDemoPdf();
    }
  }, []);

  // Initialize PDF.js document when openedPdf changes (with Arabic CMap & standard fonts)
  useEffect(() => {
    if (!openedPdf?.url && !openedPdf?.arrayBuffer) {
      setPdfDoc(null);
      setTotalPages(1);
      setThumbnails({});
      return;
    }

    let isCancelled = false;
    let loadingTask: any = null;
    setThumbnails({});

    if (window.pdfjsLib) {
      const source = openedPdf.arrayBuffer
        ? { data: new Uint8Array(openedPdf.arrayBuffer.slice(0)) }
        : { url: openedPdf.url };

      loadingTask = window.pdfjsLib.getDocument({
        ...source,
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: false,
        isEvalSupported: false,
      });

      loadingTask.promise
        .then((loadedPdf: any) => {
          if (isCancelled) return;
          setPdfDoc(loadedPdf);
          setTotalPages(loadedPdf.numPages);
          setCurrentPage(1);
          setJumpPageInput('1');
        })
        .catch((err: any) => {
          if (!isCancelled) {
            console.warn('PDF.js render error, fallback to iframe viewer', err);
          }
        });
    }

    return () => {
      isCancelled = true;
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [openedPdf]);

  // Generate page thumbnails progressively for bottom strip
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;

    const renderThumbs = async () => {
      const maxThumbs = Math.min(pdfDoc.numPages, 40);
      for (let p = 1; p <= maxThumbs; p++) {
        if (cancelled) break;
        try {
          const page = await pdfDoc.getPage(p);
          const viewport = page.getViewport({ scale: 0.25 });
          const offscreen = document.createElement('canvas');
          offscreen.dir = 'ltr';
          offscreen.width = viewport.width;
          offscreen.height = viewport.height;
          const ctx = offscreen.getContext('2d');
          if (ctx) {
            ctx.direction = 'ltr';
            await page.render({ canvasContext: ctx, viewport }).promise;
            const thumbUrl = offscreen.toDataURL('image/jpeg', 0.72);
            if (!cancelled) {
              setThumbnails((prev) => ({ ...prev, [p]: thumbUrl }));
            }
          }
        } catch (err) {
          console.warn('Thumbnail render skip', p, err);
        }
      }
    };

    renderThumbs();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc]);

  // Render active page onto main canvas (with explicit LTR context + HiDPI)
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let isCancelled = false;
    setIsRendering(true);
    setJumpPageInput(String(currentPage));

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore cancel error
      }
      renderTaskRef.current = null;
    }

    pdfDoc.getPage(currentPage).then((page: any) => {
      if (isCancelled) return;

      const outputScale = Math.min(window.devicePixelRatio || 1, 2.5);
      const viewport = page.getViewport({ scale, rotation });
      const canvas = canvasRef.current;
      if (!canvas) return;

      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.dir = 'ltr';
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;

      context.setTransform(1, 0, 0, 1, 0, 0);
      context.direction = 'ltr';
      context.textAlign = 'left';

      const transform =
        outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

      const renderTask = page.render({
        canvasContext: context,
        transform,
        viewport,
      });
      renderTaskRef.current = renderTask;

      renderTask.promise
        .then(() => {
          if (!isCancelled) setIsRendering(false);
        })
        .catch((err: any) => {
          if (err?.name !== 'RenderingCancelledException' && !isCancelled) {
            console.warn('Page render error', err);
            setIsRendering(false);
          }
        });
    });

    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, currentPage, scale, rotation]);

  const handleSavePageAsImage = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${openedPdf?.name || 'document'}_page_${currentPage}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('تم حفظ الصفحة كصورة عالية الدقة', 'success');
    setShowMoreMenu(false);
  };

  const handleDownloadPdf = () => {
    if (!openedPdf?.url) return;
    const a = document.createElement('a');
    a.href = openedPdf.url;
    a.download = openedPdf.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('تم بدء تنزيل الملف', 'success');
    setShowMoreMenu(false);
  };

  const handleSharePdf = async () => {
    if (!openedPdf) return;
    try {
      if (navigator.share && openedPdf.arrayBuffer) {
        const file = new File([openedPdf.arrayBuffer], openedPdf.name, {
          type: 'application/pdf',
        });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: openedPdf.name,
            files: [file],
          });
          return;
        }
      }
      handleDownloadPdf();
    } catch (err) {
      console.warn('Share cancelled or unavailable', err);
    }
  };

  const handleSendToScanner = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.95);

    const newScannedPage: ScannedPage = {
      id: `pdf_import_${Date.now()}`,
      originalDataUrl: dataUrl,
      enhancedDataUrl: dataUrl,
      filter: 'original',
      category: 'document',
      rotation: 0,
      width: canvasRef.current.width,
      height: canvasRef.current.height,
      createdAt: Date.now(),
      title: `${openedPdf?.name || 'PDF'} - ص ${currentPage}`,
    };

    addScannedPages([newScannedPage]);
    showToast('تم إرسال الصفحة للماسح الضوئي للتنقية والتعديل', 'success');
    setShowEditSheet(false);
    setShowMoreMenu(false);
    setActiveTab('scanner');
  };

  const handleImportAllPages = async () => {
    if (!pdfDoc) return;
    setIsImportingAll(true);
    showToast('جاري استخراج كافة صفحات الـ PDF للماسح...', 'info');

    try {
      const importedList: ScannedPage[] = [];

      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const page = await pdfDoc.getPage(p);
        const viewport = page.getViewport({ scale: 1.5 });
        const offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.dir = 'ltr';
        offscreenCanvas.width = viewport.width;
        offscreenCanvas.height = viewport.height;
        const ctx = offscreenCanvas.getContext('2d');
        if (ctx) {
          ctx.direction = 'ltr';
          await page.render({ canvasContext: ctx, viewport }).promise;
          const dataUrl = offscreenCanvas.toDataURL('image/jpeg', 0.92);
          importedList.push({
            id: `pdf_bulk_${Date.now()}_${p}`,
            originalDataUrl: dataUrl,
            enhancedDataUrl: dataUrl,
            filter: 'original',
            category: 'document',
            rotation: 0,
            width: viewport.width,
            height: viewport.height,
            createdAt: Date.now() + p,
            title: `${openedPdf?.name || 'PDF'} - ص ${p}`,
          });
        }
      }

      addScannedPages(importedList);
      showToast(`تم استيراد كافة الصفحات (${importedList.length} صفحة) إلى الماسح الضوئي!`, 'success');
      setShowEditSheet(false);
      setShowMoreMenu(false);
      setActiveTab('scanner');
    } catch (err) {
      console.error('Failed importing all pages', err);
      showToast('تعذر استيراد كافة الصفحات', 'error');
    } finally {
      setIsImportingAll(false);
    }
  };

  const handleApplyWatermark = async () => {
    if (!openedPdf?.arrayBuffer) return;
    try {
      const { blob, url } = await watermarkExternalPdf(openedPdf.arrayBuffer, watermarkInput);
      const updatedBuffer = await blob.arrayBuffer();
      setOpenedPdf({
        name: `watermarked_${openedPdf.name}`,
        size: blob.size,
        url,
        arrayBuffer: updatedBuffer,
      });

      const a = document.createElement('a');
      a.href = url;
      a.download = `watermarked_${openedPdf.name}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setShowWatermarkModal(false);
      showToast('تم تطبيق العلامة المائية وتنزيل ملف PDF بنجاح', 'success');
    } catch (err) {
      console.error(err);
      showToast(t.common.error, 'error');
    }
  };

  const handleJumpPageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(jumpPageInput, 10);
    if (!isNaN(num)) {
      const clamped = Math.max(1, Math.min(totalPages, num));
      setCurrentPage(clamped);
    }
  };

  const progressPercent = totalPages > 0 ? Math.min(100, Math.max(5, (currentPage / totalPages) * 100)) : 100;
  const isLightMode = currentTheme.mode === 'light';

  return (
    <div className={`flex flex-col min-h-[calc(100vh-8.5rem)] rounded-2xl overflow-hidden border ${currentTheme.borderClass} ${currentTheme.bgClass} ${currentTheme.textPrimaryClass}`}>
      <input
        type="file"
        ref={fileInputRef}
        accept="application/pdf"
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.[0]) handleFileChange(e.target.files[0]);
          e.target.value = '';
        }}
      />

      {/* Top Reader Toolbar */}
      <div className={`flex items-center justify-between px-3 sm:px-5 py-3 border-b ${currentTheme.cardBgClass} ${currentTheme.borderClass} ${currentTheme.textPrimaryClass}`}>
        {/* Right side in RTL: Back arrow + Doc title */}
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-full hover:bg-slate-500/15 flex items-center justify-center transition-colors shrink-0"
              title="رجوع"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold truncate max-w-[160px] sm:max-w-xs">
              {openedPdf?.name || 'document.pdf'}
            </p>
            <p className={`text-[10px] ${currentTheme.textMutedClass}`}>
              {currentPage} / {totalPages} {t.common.pages}
            </p>
          </div>
        </div>

        {/* Left side in RTL: Share, Search, Rotate, Fit/Layout, More (⋮) */}
        <div className="flex items-center gap-1 sm:gap-2 relative">
          <button
            type="button"
            onClick={handleSharePdf}
            className="w-9 h-9 rounded-full hover:bg-slate-500/15 flex items-center justify-center transition-colors"
            title="مشاركة"
          >
            <Share2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setShowSearchBar((prev) => !prev)}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
              showSearchBar ? currentTheme.accentSoftBgClass : 'hover:bg-slate-500/15'
            }`}
            title="الانتقال إلى صفحة وتكبير"
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setRotation((prev) => (prev + 90) % 360)}
            className="w-9 h-9 rounded-full hover:bg-slate-500/15 flex items-center justify-center transition-colors"
            title="تدوير الصفحة 90 درجة"
          >
            <RotateCw className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setFitWidth((prev) => !prev);
              setScale((prev) => (prev > 1.1 ? 1.0 : 1.35));
            }}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
              !fitWidth ? currentTheme.accentSoftBgClass : 'hover:bg-slate-500/15'
            }`}
            title="تبديل ملاءمة العرض"
          >
            <Columns2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setShowMoreMenu((prev) => !prev)}
            className="w-9 h-9 rounded-full hover:bg-slate-500/15 flex items-center justify-center transition-colors"
            title="خيارات إضافية"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {/* More Dropdown */}
          {showMoreMenu && (
            <div
              className={`absolute left-0 top-11 z-40 w-56 rounded-2xl border shadow-2xl p-1.5 space-y-0.5 ${currentTheme.cardBgClass} ${currentTheme.borderClass} ${currentTheme.textPrimaryClass}`}
            >
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  fileInputRef.current?.click();
                }}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl hover:bg-slate-500/15 flex items-center gap-2.5 text-right"
              >
                <Upload className="w-4 h-4 text-blue-500" />
                <span>فتح ملف PDF آخر</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  setShowWatermarkModal(true);
                }}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl hover:bg-slate-500/15 flex items-center gap-2.5 text-right"
              >
                <Stamp className="w-4 h-4 text-teal-500" />
                <span>إضافة علامة مائية</span>
              </button>
              <button
                type="button"
                onClick={handleSavePageAsImage}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl hover:bg-slate-500/15 flex items-center gap-2.5 text-right"
              >
                <Download className="w-4 h-4 text-emerald-500" />
                <span>حفظ الصفحة كصورة</span>
              </button>
              <button
                type="button"
                onClick={handleSendToScanner}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl hover:bg-slate-500/15 flex items-center gap-2.5 text-right"
              >
                <ScanLine className="w-4 h-4 text-sky-500" />
                <span>إرسال الصفحة للماسح</span>
              </button>
              {totalPages > 1 && (
                <button
                  type="button"
                  onClick={handleImportAllPages}
                  disabled={isImportingAll}
                  className="w-full px-3 py-2.5 text-xs font-medium rounded-xl hover:bg-slate-500/15 flex items-center gap-2.5 text-right disabled:opacity-50"
                >
                  <Layers className="w-4 h-4 text-amber-500" />
                  <span>{isImportingAll ? 'جاري الاستيراد...' : `استيراد كل الصفحات (${totalPages})`}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl hover:bg-slate-500/15 flex items-center gap-2.5 text-right"
              >
                <FileDown className="w-4 h-4 text-blue-500" />
                <span>تنزيل ملف PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  if (openedPdf?.url) window.print();
                }}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl hover:bg-slate-500/15 flex items-center gap-2.5 text-right"
              >
                <Printer className="w-4 h-4 text-slate-400" />
                <span>طباعة</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expandable Jump-to-page & Zoom Bar */}
      {showSearchBar && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b text-xs ${currentTheme.surfaceMutedClass} ${currentTheme.borderClass}`}
        >
          <form onSubmit={handleJumpPageSubmit} className="flex items-center gap-2">
            <span className={currentTheme.textMutedClass}>صفحة:</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpPageInput}
              onChange={(e) => setJumpPageInput(e.target.value)}
              className={`w-16 px-2 py-1 rounded-lg border text-center font-mono ${currentTheme.inputBgClass}`}
            />
            <button
              type="submit"
              className={`px-3 py-1 rounded-lg font-semibold ${currentTheme.accentClass}`}
            >
              انتقال
            </button>
          </form>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScale((prev) => Math.max(0.5, Number((prev - 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg border border-slate-500/30 hover:bg-slate-500/15"
              title={t.viewer.zoomOut}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono w-12 text-center">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              onClick={() => setScale((prev) => Math.min(2.6, Number((prev + 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg border border-slate-500/30 hover:bg-slate-500/15"
              title={t.viewer.zoomIn}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Canvas Viewport */}
      <div
        className={`relative flex-1 min-h-[420px] sm:min-h-[540px] flex items-center justify-center p-4 sm:p-6 overflow-auto ${currentTheme.bgClass}`}
        onClick={() => showMoreMenu && setShowMoreMenu(false)}
      >
        {/* Previous / Next Page Floating Arrows */}
        {totalPages > 1 && (
          <>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="fixed sm:absolute right-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/40 text-white hover:bg-black/65 flex items-center justify-center disabled:opacity-20 transition-all"
              title={t.viewer.previousPage}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="fixed sm:absolute left-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/40 text-white hover:bg-black/65 flex items-center justify-center disabled:opacity-20 transition-all"
              title={t.viewer.nextPage}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </>
        )}

        {openedPdf && pdfDoc ? (
          <div dir="ltr" className="relative shadow-2xl rounded-sm overflow-hidden bg-white">
            <canvas
              ref={canvasRef}
              dir="ltr"
              style={{ direction: 'ltr' }}
              className="block max-w-full h-auto"
            />
            {isRendering && (
              <div className="absolute inset-0 bg-black/25 backdrop-blur-xs flex items-center justify-center">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-900/90 rounded-lg text-xs text-white">
                  <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                  <span>{t.viewer.renderingPage}</span>
                </div>
              </div>
            )}
          </div>
        ) : openedPdf ? (
          <iframe
            src={`${openedPdf.url}#page=${currentPage}&zoom=${Math.round(scale * 100)}`}
            className="w-full h-[520px] rounded-lg border-0 bg-white"
            title={openedPdf.name}
          />
        ) : null}

        {/* Floating Circular Edit FAB */}
        <button
          type="button"
          onClick={() => setShowEditSheet(true)}
          className={`absolute bottom-5 left-5 sm:left-7 z-20 w-14 h-14 rounded-full ${currentTheme.accentClass} shadow-2xl flex items-center justify-center transition-transform active:scale-95`}
          title="تحرير PDF"
        >
          <Pencil className="w-6 h-6" />
        </button>
      </div>

      {/* Reading Progress Bar */}
      <div className={`w-full h-1 ${currentTheme.surfaceMutedClass}`}>
        <div
          className={`h-full ${currentTheme.accentBarClass} transition-all duration-300`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Bottom Horizontal Numbered Page Thumbnail Strip */}
      <div
        className={`px-3 py-3 border-t overflow-x-auto no-scrollbar ${currentTheme.cardBgClass} ${currentTheme.borderClass}`}
      >
        <div className="flex items-center gap-2.5 min-w-max">
          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
            const isActive = pageNum === currentPage;
            const thumb = thumbnails[pageNum];

            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`relative w-14 h-20 rounded-md overflow-hidden shrink-0 bg-white transition-all ${
                  isActive
                    ? `ring-2 border ${currentTheme.accentBorderClass} scale-105 shadow-md`
                    : `border ${currentTheme.borderClass} opacity-85 hover:opacity-100`
                }`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={`Page ${pageNum}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[11px] font-bold text-slate-400 bg-slate-50">
                    {pageNum}
                  </div>
                )}

                {/* Corner Page Badge */}
                <span
                  className={`absolute top-0 right-0 min-w-[20px] h-5 px-1 text-[10px] font-bold flex items-center justify-center rounded-bl-md ${
                    isActive ? currentTheme.accentClass : 'bg-slate-600/85 text-white'
                  }`}
                >
                  {pageNum}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Edit Quick Actions Modal Sheet */}
      {showEditSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className={`w-full max-w-md rounded-2xl ${currentTheme.cardBgClass} border ${currentTheme.borderClass} ${currentTheme.textPrimaryClass} p-5 space-y-3 shadow-2xl`}>
            <div className={`flex items-center justify-between border-b ${currentTheme.borderClass} pb-3`}>
              <div className="flex items-center gap-2">
                <Pencil className={`w-5 h-5 ${currentTheme.accentTextClass}`} />
                <h3 className="font-bold text-sm">أدوات تحرير الصفحة والمستند</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditSheet(false)}
                className={`p-1 ${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowEditSheet(false);
                  setShowWatermarkModal(true);
                }}
                className={`w-full p-3 rounded-xl ${currentTheme.surfaceMutedClass} border ${currentTheme.borderClass} flex items-center gap-3 text-right transition-colors`}
              >
                <Stamp className="w-5 h-5 text-teal-400 shrink-0" />
                <div>
                  <p className="text-xs font-bold">إضافة علامة مائية على الملف</p>
                  <p className={`text-[11px] ${currentTheme.textMutedClass}`}>ختم نص مائل على جميع الصفحات وحفظه</p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleSendToScanner}
                className={`w-full p-3 rounded-xl ${currentTheme.surfaceMutedClass} border ${currentTheme.borderClass} flex items-center gap-3 text-right transition-colors`}
              >
                <ScanLine className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <p className="text-xs font-bold">إرسال الصفحة الحالية للماسح</p>
                  <p className={`text-[11px] ${currentTheme.textMutedClass}`}>تطبيق الفلاتر، القص، وتحسين جودة الصفحة</p>
                </div>
              </button>

              {onEditInCreator && (
                <button
                  type="button"
                  onClick={() => {
                    setShowEditSheet(false);
                    onEditInCreator();
                  }}
                  className={`w-full p-3 rounded-xl ${currentTheme.surfaceMutedClass} border ${currentTheme.borderClass} flex items-center gap-3 text-right transition-colors`}
                >
                  <FilePlus className="w-5 h-5 text-sky-400 shrink-0" />
                  <div>
                    <p className="text-xs font-bold">إنشاء أو تصميم مستند PDF جديد</p>
                    <p className={`text-[11px] ${currentTheme.textMutedClass}`}>فتح استوديو تصميم العقود والفواتير والشهادات</p>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Watermark Dialog */}
      {showWatermarkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className={`relative w-full max-w-md rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} shadow-2xl p-6 space-y-4`}>
            <div className={`flex items-center justify-between border-b ${currentTheme.borderClass} pb-3`}>
              <div className="flex items-center gap-2">
                <Stamp className={`w-5 h-5 ${currentTheme.accentTextClass}`} />
                <h3 className="font-bold text-base">إضافة علامة مائية على الـ PDF</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWatermarkModal(false)}
                className={`${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className={`text-xs ${currentTheme.textMutedClass}`}>نص العلامة المائية:</label>
              <input
                type="text"
                value={watermarkInput}
                onChange={(e) => setWatermarkInput(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none ${currentTheme.inputBgClass}`}
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowWatermarkModal(false)}
                className={`px-4 py-2 text-xs ${currentTheme.textMutedClass} hover:${currentTheme.textPrimaryClass}`}
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleApplyWatermark}
                className={`px-4 py-2 text-xs font-semibold rounded-lg ${currentTheme.accentClass} shadow-sm flex items-center gap-2`}
              >
                <span>تطبيق وتحميل النسخة المائية</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
