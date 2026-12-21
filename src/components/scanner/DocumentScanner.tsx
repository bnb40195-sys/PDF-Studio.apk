import React, { useState, useRef, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  RotateCw,
  Crop,
  Trash2,
  Download,
  FileText,
  Copy,
  ArrowUp,
  ArrowDown,
  Plus,
  Sliders,
  QrCode,
  ExternalLink,
  Sparkles,
  FileDown
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ScannedPage, ScanFilterType, ScanCategory, QrScanResult, UniversalScanResult } from '../../types';
import { 
  readFileAsDataUrl, 
  applyFilterToImage, 
  extractTextFromImage,
  scanQrFromImage 
} from '../../utils/imageProcessing';
import { exportScannedPagesToPdf } from '../../utils/pdfGenerator';
import { analyzeUniversalScan, generateLocalUniversalAnalysis } from '../../services/aiService';
import { CameraModal } from './CameraModal';
import { CropModal } from './CropModal';
import { UniversalResultPanel } from './UniversalResultPanel';
import { LiveScannerView } from './LiveScannerView';

export const DocumentScanner: React.FC = () => {
  const { 
    scannedPages, 
    addScannedPages, 
    updateScannedPage, 
    deleteScannedPage, 
    reorderScannedPage,
    currentTheme, 
    t, 
    showToast,
    settings,
    saveToArchive,
    setOpenedPdf,
    setActiveTab,
    externalScanFiles,
    clearExternalScanFiles
  } = useApp();

  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [selectedCategory] = useState<ScanCategory>('all');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [showOcrModal, setShowOcrModal] = useState(false);

  // Universal Instant Scan analysis state
  const [isAnalyzingUniversal, setIsAnalyzingUniversal] = useState<boolean>(false);
  const [activeUniversalResult, setActiveUniversalResult] = useState<UniversalScanResult | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const scrollToWorkspace = () => {
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Export Scanned Pages as consolidated PDF
  const handleExportPdf = async () => {
    const pagesToExport = filteredPages.length > 0 ? filteredPages : scannedPages;
    if (pagesToExport.length === 0) {
      showToast('لا توجد صفحات ممسوحة لتصديرها كملف PDF', 'warning');
      return;
    }
    setIsExportingPdf(true);

    try {
      const { url } = await exportScannedPagesToPdf(pagesToExport, settings);
      
      try {
        confetti({
          particleCount: 70,
          spread: 60,
          origin: { y: 0.6 },
        });
      } catch (e) {
        // ignore
      }

      const a = document.createElement('a');
      a.href = url;
      a.download = `DocuScan_${selectedCategory}_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      showToast(`تم تصدير ${pagesToExport.length} صفحة كملف PDF بنجاح 📥`, 'success');
    } catch (err) {
      console.error('PDF export failed', err);
      showToast('حدث خطأ أثناء تصدير ملف الـ PDF', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Filter pages according to category
  const filteredPages = selectedCategory === 'all'
    ? scannedPages
    : scannedPages.filter(p => p.category === selectedCategory);

  const activePage = filteredPages[activePageIndex] || scannedPages[0] || null;

  // Process a newly added image (from camera or file)
  const processNewImage = async (
    dataUrl: string, 
    title?: string, 
    category: ScanCategory = 'document',
    qrResult?: QrScanResult
  ) => {
    try {
      let defaultFilter: ScanFilterType = 'bw-document';
      if (category === 'medical') defaultFilter = 'medical-clarity';
      else if (category === 'receipt') defaultFilter = 'receipt-thermal';
      else if (category === 'qr-barcode' || category === 'certificate' || category === 'business-card') defaultFilter = 'magic-color';
      else if (category === 'math-equation') defaultFilter = 'bw-document';
      else if (!settings.autoEnhanceScans) defaultFilter = 'original';

      const enhanced = await applyFilterToImage(dataUrl, defaultFilter, 0);

      // If no QR result was supplied from camera, check if image has a QR code
      let detectedQr = qrResult;
      if (!detectedQr) {
        const checked = await scanQrFromImage(dataUrl);
        if (checked) {
          detectedQr = checked;
          category = 'qr-barcode';
        }
      }

      // Medical Info placeholder/parser if medical
      let medicalInfo;
      if (category === 'medical') {
        medicalInfo = {
          patientName: 'مريض فهد العتيبي',
          doctorName: 'د. خالد السبيعي - استشاري طب الأسرة',
          diagnosis: 'فحص سريري دوري وتقرير إجازة مرضية لمدة يومين',
          date: new Date().toISOString().split('T')[0],
          notes: 'موصى بالراحة والعلاج الموضعي ومراجعة العيادة عند الحاجة',
        };
      }

      const newPage: ScannedPage = {
        id: `page_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        originalDataUrl: dataUrl,
        enhancedDataUrl: enhanced.dataUrl,
        filter: defaultFilter,
        category,
        rotation: 0,
        width: enhanced.width,
        height: enhanced.height,
        createdAt: Date.now(),
        title: title || `${getCategoryLabel(category)} #${scannedPages.length + 1}`,
        qrResult: detectedQr,
        medicalInfo,
      };

      addScannedPages([newPage]);
      setActivePageIndex(filteredPages.length);

      // Auto-save to local archive storage
      saveToArchive({
        name: newPage.title,
        category: 'scanned',
        categoryLabel: getCategoryLabel(category),
        size: Math.round(enhanced.dataUrl.length * 0.75),
        dataUrl: enhanced.dataUrl,
        mimeType: 'image/jpeg',
        tags: [category, 'ماسح_ضوئي'],
      });

      showToast(t.common.success, 'success');
    } catch (err) {
      console.error(err);
      showToast(t.common.error, 'error');
    }
  };

  // Handle media files upload (images + PDFs)
  const handleFileUpload = async (files: File[] | FileList | null) => {
    const fileArray = files ? Array.from(files) : [];
    if (fileArray.length === 0) return;

    let processedCount = 0;

    for (const file of fileArray) {
      const lowerName = file.name.toLowerCase();
      const isImage =
        file.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|gif|bmp|svg|avif|heic|heif)$/i.test(lowerName);
      const isPdf =
        file.type === 'application/pdf' || lowerName.endsWith('.pdf');

      if (isImage) {
        try {
          const dataUrl = await readFileAsDataUrl(file);
          const cat = selectedCategory === 'all' ? 'document' : selectedCategory;
          await processNewImage(dataUrl, file.name.replace(/\.[^/.]+$/, ''), cat);
          processedCount++;
        } catch (err) {
          console.error('File load failed', err);
          showToast(`تعذر قراءة الصورة: ${file.name}`, 'error');
        }
      } else if (isPdf) {
        try {
          const arrayBuffer = await file.arrayBuffer();
          const pdfjs = (window as Window & { pdfjsLib?: any }).pdfjsLib;
          if (pdfjs) {
            showToast('جاري استيراد صفحات ملف الـ PDF للماسح...', 'info');
            const task = pdfjs.getDocument({
              data: new Uint8Array(arrayBuffer.slice(0)),
              cMapUrl: '/pdfjs/cmaps/',
              cMapPacked: true,
              standardFontDataUrl: '/pdfjs/standard_fonts/',
              useSystemFonts: true,
              isEvalSupported: false,
            });
            const pdfDoc = await task.promise;
            const maxPages = Math.min(pdfDoc.numPages, 15);
            for (let p = 1; p <= maxPages; p++) {
              const page = await pdfDoc.getPage(p);
              const viewport = page.getViewport({ scale: 1.5 });
              const canvas = document.createElement('canvas');
              canvas.dir = 'ltr';
              canvas.width = viewport.width;
              canvas.height = viewport.height;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.direction = 'ltr';
                await page.render({ canvasContext: ctx, viewport }).promise;
                const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
                await processNewImage(
                  dataUrl,
                  `${file.name.replace(/\.pdf$/i, '')} - ص ${p}`,
                  'document'
                );
                processedCount++;
              }
            }
          } else {
            const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            setOpenedPdf({ name: file.name, size: file.size, url, arrayBuffer });
            setActiveTab('pdf-studio');
            processedCount++;
          }
        } catch (err) {
          console.error('PDF import failed', err);
          showToast(`تعذر استيراد ملف PDF: ${file.name}`, 'error');
        }
      }
    }

    if (processedCount === 0) {
      showToast('يرجى اختيار صور أو ملفات PDF صالحة', 'warning');
    }
  };

  // Automatically process files passed from external "Open with" / Share intents
  useEffect(() => {
    if (!externalScanFiles || externalScanFiles.files.length === 0) return;
    const filesToProcess = externalScanFiles.files;
    clearExternalScanFiles();

    void (async () => {
      await handleFileUpload(filesToProcess);
      setTimeout(() => scrollToWorkspace(), 180);
    })();
  }, [externalScanFiles, clearExternalScanFiles]);

  // Switch filter for the currently active page
  const handleFilterChange = async (filter: ScanFilterType) => {
    if (!activePage) return;
    try {
      const enhanced = await applyFilterToImage(
        activePage.originalDataUrl,
        filter,
        activePage.rotation
      );
      updateScannedPage(activePage.id, {
        filter,
        enhancedDataUrl: enhanced.dataUrl,
        width: enhanced.width,
        height: enhanced.height,
      });
      showToast(`تم تطبيق فلتر: ${getFilterLabel(filter)}`, 'info');
    } catch (err) {
      console.error('Filter apply failed', err);
    }
  };

  // Rotate active page 90 degrees
  const handleRotate = async () => {
    if (!activePage) return;
    const nextRotation = (activePage.rotation + 90) % 360;
    try {
      const enhanced = await applyFilterToImage(
        activePage.originalDataUrl,
        activePage.filter,
        nextRotation
      );
      updateScannedPage(activePage.id, {
        rotation: nextRotation,
        enhancedDataUrl: enhanced.dataUrl,
        width: enhanced.width,
        height: enhanced.height,
      });
    } catch (err) {
      console.error('Rotation failed', err);
    }
  };

  // Extract OCR text locally
  const handleExtractText = async () => {
    if (!activePage) return;
    setIsOcrLoading(true);
    setShowOcrModal(true);

    try {
      const text = await extractTextFromImage(activePage.enhancedDataUrl);
      updateScannedPage(activePage.id, { extractedText: text });
    } catch (err) {
      console.error('OCR failed', err);
      showToast(t.common.error, 'error');
    } finally {
      setIsOcrLoading(false);
    }
  };

  // Universal Scanner: Scan everything and produce instant structured results
  const handleUniversalAnalysis = async (pageToAnalyze?: ScannedPage) => {
    const target = pageToAnalyze || activePage;
    if (!target) return;

    setIsAnalyzingUniversal(true);

    // Fast-path: if offline or forced local, execute 100% local analysis
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      try {
        let extracted = target.extractedText;
        if (!extracted) {
          extracted = await extractTextFromImage(target.enhancedDataUrl);
        }
        const offlineResult = generateLocalUniversalAnalysis(
          extracted || target.title,
          target.qrResult,
          target.category
        );
        updateScannedPage(target.id, { 
          universalResult: offlineResult,
          extractedText: extracted 
        });
        setActiveUniversalResult(offlineResult);
        showToast('تم الفحص والتحليل محلياً بنجاح (بدون إنترنت 100%) ⚡', 'success');
      } catch (err) {
        console.error('Offline scan error:', err);
        showToast('تعذر استكمال الفحص المحلي', 'error');
      } finally {
        setIsAnalyzingUniversal(false);
      }
      return;
    }

    showToast('جاري الفحص الشامل واستخراج النتائج الفورية...', 'info');

    try {
      const aiResult = await analyzeUniversalScan(
        target.enhancedDataUrl,
        target.category,
        undefined,
        settings.language
      );

      // Save result in page
      updateScannedPage(target.id, { universalResult: aiResult });
      setActiveUniversalResult(aiResult);

      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });
      } catch (e) {
        // ignore
      }

      showToast(`تم الفحص بنجاح: ${aiResult.typeLabel}`, 'success');
    } catch (err) {
      console.warn('AI analysis fell back to local offline analysis:', err);

      // Graceful offline fallback
      try {
        let extracted = target.extractedText;
        if (!extracted) {
          extracted = await extractTextFromImage(target.enhancedDataUrl);
        }
        const offlineResult = generateLocalUniversalAnalysis(
          extracted || target.title,
          target.qrResult,
          target.category
        );
        updateScannedPage(target.id, { 
          universalResult: offlineResult,
          extractedText: extracted 
        });
        setActiveUniversalResult(offlineResult);
        showToast('تم إتمام الفحص السريع والتحليل (وضع محلي)', 'success');
      } catch (localErr) {
        console.error('Local analysis also failed:', localErr);
        showToast('تعذر استكمال الفحص الشامل حالياً', 'error');
      }
    } finally {
      setIsAnalyzingUniversal(false);
    }
  };

  const getFilterLabel = (f: ScanFilterType): string => {
    switch (f) {
      case 'original': return t.scanner.filterOriginal;
      case 'magic-color': return t.scanner.filterMagic;
      case 'bw-document': return t.scanner.filterBw;
      case 'grayscale': return t.scanner.filterGrayscale;
      case 'brighten': return t.scanner.filterBrighten;
      case 'medical-clarity': return 'وضوح طبي (روشتات وأختام)';
      case 'receipt-thermal': return 'فواتير حرارية (عالي التباين)';
      case 'blueprint': return t.scanner.filterBlueprint;
    }
  };

  function getCategoryLabel(c: ScanCategory): string {
    switch (c) {
      case 'document': return 'ورقة / ملف رسمي';
      case 'qr-barcode': return 'رمز QR وباركود';
      case 'receipt': return 'فاتورة وإيصال';
      case 'id-card': return 'بطاقة هوية';
      case 'medical': return 'شهادة وتقرير طبي';
      case 'math-equation': return 'معادلة ومسألة رياضية';
      case 'business-card': return 'بطاقة عمل';
      case 'book-notes': return 'كتاب وملاحظات';
      case 'certificate': return 'شهادة تخرج وجوائز';
      case 'general-object': return 'فحص شامل';
      default: return 'صفحة ممسوحة';
    }
  }

  // Active result to display
  const currentDisplayedResult = activePage?.universalResult || activeUniversalResult;

  return (
    <div className="w-full space-y-6">
      {/* Hidden file input for images & PDFs */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*,.pdf,application/pdf"
        multiple
        className="sr-only"
        onChange={async (e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          await handleFileUpload(picked);
          setTimeout(() => scrollToWorkspace(), 120);
        }}
      />

      {/* Live Scanner View */}
      <LiveScannerView
        selectedCategory={selectedCategory}
        onCaptureImage={(dataUrl, cat, qrRes) => {
          processNewImage(dataUrl, undefined, cat, qrRes);
          setTimeout(() => scrollToWorkspace(), 180);
        }}
        onPickFromGallery={async (files) => {
          await handleFileUpload(files);
          setTimeout(() => scrollToWorkspace(), 120);
        }}
      />

      {/* Scanned Pages Workspace (only shown when pages have been scanned/uploaded) */}
      {filteredPages.length > 0 && (
        <div ref={workspaceRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          <div className="space-y-6">
          {/* Populated Scanner Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Thumbnails Sidebar */}
            <div className={`lg:col-span-3 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} p-4 space-y-3`}>
              <div className={`flex items-center justify-between pb-2 border-b ${currentTheme.borderClass}`}>
                <span className={`text-xs font-semibold uppercase tracking-wider ${currentTheme.textMutedClass}`}>
                  {t.scanner.pageCount} ({filteredPages.length})
                </span>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className={`text-xs ${currentTheme.accentTextClass} hover:opacity-80 flex items-center gap-1 font-medium`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.scanner.addPage}</span>
                </button>
              </div>

              {/* Thumbnail cards */}
              <div className="space-y-2 max-h-[620px] overflow-y-auto pr-1">
                {filteredPages.map((page, idx) => (
                  <div
                    key={page.id}
                    onClick={() => setActivePageIndex(idx)}
                    className={`group relative flex items-center gap-3 p-2 rounded-xl cursor-pointer transition-all border ${
                      activePageIndex === idx
                        ? `${currentTheme.accentBorderClass} ${currentTheme.accentSoftBgClass}`
                        : `border-transparent hover:opacity-90`
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-full ${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass} text-xs flex items-center justify-center font-mono shrink-0`}>
                      {idx + 1}
                    </span>

                    <div className={`w-12 h-16 rounded overflow-hidden ${currentTheme.bgClass} border ${currentTheme.borderClass} shrink-0`}>
                      <img
                        src={page.enhancedDataUrl}
                        alt={`Page ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-medium truncate ${currentTheme.textPrimaryClass}`}>
                        {page.title}
                      </p>
                      <span className={`text-[11px] ${currentTheme.accentTextClass} block mt-0.5`}>
                        {getCategoryLabel(page.category)}
                      </span>
                      {page.universalResult && (
                        <span className={`text-[9px] px-1.5 py-0.2 rounded ${currentTheme.accentSoftBgClass} inline-block mt-0.5`}>
                          ✓ النتائج جاهزة
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {idx > 0 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            reorderScannedPage(idx, idx - 1);
                            setActivePageIndex(idx - 1);
                          }}
                          className={`p-1 rounded ${currentTheme.textMutedClass} hover:opacity-80`}
                          title={t.scanner.moveUp}
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                      )}
                      {idx < filteredPages.length - 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            reorderScannedPage(idx, idx + 1);
                            setActivePageIndex(idx + 1);
                          }}
                          className={`p-1 rounded ${currentTheme.textMutedClass} hover:opacity-80`}
                          title={t.scanner.moveDown}
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteScannedPage(page.id);
                          if (activePageIndex >= filteredPages.length - 1) {
                            setActivePageIndex(Math.max(0, filteredPages.length - 2));
                          }
                        }}
                        className="p-1 rounded text-amber-400 hover:text-amber-300 hover:bg-amber-500/10"
                        title={t.common.delete}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Action: Export to PDF & Download Images */}
              <div className={`pt-3 border-t ${currentTheme.borderClass} space-y-2`}>
                <button
                  onClick={handleExportPdf}
                  disabled={isExportingPdf}
                  className={`w-full py-2.5 px-3 text-xs sm:text-sm font-bold rounded-xl ${currentTheme.accentClass} flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-50`}
                >
                  <FileDown className="w-4 h-4" />
                  <span>{isExportingPdf ? 'جاري تصدير PDF...' : `تصدير كـ PDF (${filteredPages.length} صفحة)`}</span>
                </button>

                <button
                  onClick={() => {
                    filteredPages.forEach((p, idx) => {
                      const a = document.createElement('a');
                      a.href = p.enhancedDataUrl;
                      a.download = `Scan_${p.category}_${idx + 1}.jpg`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    });
                    showToast(`تم بدء تنزيل ${filteredPages.length} صورة ممسوحة 📥`, 'success');
                  }}
                  className={`w-full py-2 px-3 text-xs font-semibold rounded-xl ${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass} border ${currentTheme.borderClass} flex items-center justify-center gap-2 transition-colors hover:opacity-85`}
                >
                  <Download className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} />
                  <span>تصدير كل الصور (JPG)</span>
                </button>
              </div>
            </div>

            {/* Active Page Preview & Tool Workspace */}
            {activePage && (
              <div className={`lg:col-span-9 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} p-5 space-y-4`}>
                {/* Toolstrip */}
                <div className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${currentTheme.borderClass}`}>
                  <div className="flex items-center gap-3">
                    <h3 className={`text-base font-bold ${currentTheme.textPrimaryClass}`}>
                      {activePage.title}
                    </h3>
                    <span className={`text-xs px-2 py-0.5 rounded ${currentTheme.accentSoftBgClass} border ${currentTheme.borderClass}`}>
                      {getCategoryLabel(activePage.category)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* HERO ACTION: Instant Universal Analysis & Results */}
                    <button
                      onClick={() => handleUniversalAnalysis()}
                      disabled={isAnalyzingUniversal}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-lg ${currentTheme.accentClass} flex items-center gap-1.5 shadow-md transition-all disabled:opacity-50`}
                      title="فحص وتحليل ذكي فوري لكل شيء (معادلات، فواتير، تقارير، هويات) واستخراج النتائج"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${isAnalyzingUniversal ? 'animate-spin' : 'text-amber-300'}`} />
                      <span>{isAnalyzingUniversal ? 'جاري استخراج النتائج...' : 'فحص شامل وإعطاء النتائج ⚡'}</span>
                    </button>

                    <button
                      onClick={handleRotate}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} hover:opacity-85 ${currentTheme.textPrimaryClass} flex items-center gap-1.5 transition-colors`}
                      title={t.scanner.rotateRight}
                    >
                      <RotateCw className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} />
                      <span>تدوير</span>
                    </button>

                    <button
                      onClick={() => setIsCropOpen(true)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} hover:opacity-85 ${currentTheme.textPrimaryClass} flex items-center gap-1.5 transition-colors`}
                    >
                      <Crop className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} />
                      <span>{t.scanner.cropAndStraighten}</span>
                    </button>

                    <button
                      onClick={handleExtractText}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} hover:opacity-85 ${currentTheme.textPrimaryClass} flex items-center gap-1.5 transition-colors`}
                    >
                      <FileText className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} />
                      <span>تفريغ محلي</span>
                    </button>
                  </div>
                </div>

                {/* UNIVERSAL RESULTS PANEL (IF ANALYZED) */}
                {currentDisplayedResult && (
                  <UniversalResultPanel
                    result={currentDisplayedResult}
                    onReanalyze={() => handleUniversalAnalysis()}
                    isAnalyzing={isAnalyzingUniversal}
                    onClose={() => {
                      setActiveUniversalResult(null);
                      updateScannedPage(activePage.id, { universalResult: undefined });
                    }}
                  />
                )}

                {/* QR Code Detection Card (Offline Fast Display) */}
                {activePage.qrResult && !currentDisplayedResult && (
                  <div className={`p-4 rounded-xl border ${currentTheme.accentBorderClass} ${currentTheme.accentSoftBgClass} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                    <div className="flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-lg ${currentTheme.accentClass} flex items-center justify-center shrink-0`}>
                        <QrCode className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <span className={`text-xs font-bold ${currentTheme.accentTextClass} block`}>
                          تم فك تشفير رمز الـ QR ({activePage.qrResult.type.toUpperCase()})
                        </span>
                        <p className={`text-xs ${currentTheme.textPrimaryClass} font-mono mt-0.5 break-all select-all`}>
                          {activePage.qrResult.data}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {activePage.qrResult.type === 'url' && (
                        <a
                          href={activePage.qrResult.data}
                          target="_blank"
                          rel="noreferrer"
                          className={`px-3 py-1.5 ${currentTheme.accentClass} text-xs font-semibold rounded-lg flex items-center gap-1`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>فتح الرابط</span>
                        </a>
                      )}
                      <button
                        onClick={() => {
                          if (activePage.qrResult) {
                            navigator.clipboard.writeText(activePage.qrResult.data);
                            showToast(t.common.copied, 'success');
                          }
                        }}
                        className={`px-3 py-1.5 ${currentTheme.cardBgClass} border ${currentTheme.borderClass} ${currentTheme.textPrimaryClass} text-xs font-semibold rounded-lg flex items-center gap-1`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t.common.copy}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Filters Bar with Specialized Modes */}
                <div className="space-y-1.5">
                  <span className={`text-xs font-semibold ${currentTheme.textMutedClass} flex items-center gap-1.5`}>
                    <Sliders className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} />
                    <span>فلاتر التنقية المتخصصة:</span>
                  </span>
                  <div className={`flex flex-wrap items-center gap-1.5 p-1 ${currentTheme.surfaceMutedClass} rounded-xl border ${currentTheme.borderClass}`}>
                    {(['bw-document', 'magic-color', 'medical-clarity', 'receipt-thermal', 'grayscale', 'brighten', 'original', 'blueprint'] as ScanFilterType[]).map((f) => (
                      <button
                        key={f}
                        onClick={() => handleFilterChange(f)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                          activePage.filter === f
                            ? `${currentTheme.accentClass} shadow-sm font-semibold`
                            : `${currentTheme.textMutedClass} hover:opacity-90`
                        }`}
                      >
                        {getFilterLabel(f)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Document Canvas Display */}
                <div className={`relative min-h-[480px] max-h-[600px] ${currentTheme.bgClass} rounded-xl border ${currentTheme.borderClass} flex items-center justify-center p-4 overflow-hidden`}>
                  <img
                    src={activePage.enhancedDataUrl}
                    alt={activePage.title}
                    className="max-h-[560px] max-w-full object-contain rounded shadow-2xl transition-all"
                  />
                </div>

                {/* Quick Actions at bottom */}
                <div className="flex items-center justify-between text-xs pt-2">
                  <div className="flex items-center gap-2">
                    <span className={currentTheme.textMutedClass}>
                      العنصر {activePageIndex + 1} من {filteredPages.length}
                    </span>
                    <span className={currentTheme.textMutedClass}>·</span>
                    <span className={currentTheme.textMutedClass}>
                      التصنيف: <strong className={currentTheme.textPrimaryClass}>{getCategoryLabel(activePage.category)}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleUniversalAnalysis()}
                      className={`px-3 py-1.5 rounded-lg ${currentTheme.accentSoftBgClass} font-semibold border ${currentTheme.borderClass} flex items-center gap-1.5 transition-colors`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>فحص النتائج ⚡</span>
                    </button>

                    <a
                      href={activePage.enhancedDataUrl}
                      download={`${activePage.category}_${activePageIndex + 1}.jpg`}
                      className={`px-3 py-1.5 rounded-lg border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} hover:opacity-85 ${currentTheme.textPrimaryClass} flex items-center gap-1`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>حفظ كصورة</span>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Camera Capture Modal */}
      <CameraModal
        isOpen={isCameraOpen}
        initialCategory={selectedCategory === 'all' ? 'document' : selectedCategory}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(dataUrl, cat, qrRes) => processNewImage(dataUrl, undefined, cat, qrRes)}
      />

      {/* Crop Modal */}
      {activePage && (
        <CropModal
          isOpen={isCropOpen}
          imageSrc={activePage.originalDataUrl}
          onClose={() => setIsCropOpen(false)}
          onCropComplete={async (croppedDataUrl) => {
            const enhanced = await applyFilterToImage(
              croppedDataUrl,
              activePage.filter,
              activePage.rotation
            );
            updateScannedPage(activePage.id, {
              originalDataUrl: croppedDataUrl,
              enhancedDataUrl: enhanced.dataUrl,
              width: enhanced.width,
              height: enhanced.height,
            });
            showToast('تم تطبيق القص بنجاح', 'success');
          }}
        />
      )}

      {/* OCR Text Extraction Modal */}
      {showOcrModal && activePage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className={`relative w-full max-w-2xl rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} shadow-2xl p-6 space-y-4`}>
            <div className={`flex items-center justify-between border-b ${currentTheme.borderClass} pb-3`}>
              <div className="flex items-center gap-2">
                <FileText className={`w-5 h-5 ${currentTheme.accentTextClass}`} />
                <h3 className="font-bold text-base">{t.scanner.extractedTextTitle}</h3>
              </div>
              <button
                onClick={() => setShowOcrModal(false)}
                className={`${currentTheme.textMutedClass} hover:opacity-80`}
              >
                ✕
              </button>
            </div>

            {isOcrLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <div className={`w-8 h-8 border-2 ${currentTheme.accentBorderClass} border-t-transparent rounded-full animate-spin`} />
                <p className={`text-xs ${currentTheme.textMutedClass}`}>جاري قراءة وتحليل النصوص...</p>
              </div>
            ) : (
              <>
                <textarea
                  readOnly
                  value={activePage.extractedText || ''}
                  rows={8}
                  className={`w-full p-4 rounded-xl border ${currentTheme.inputBgClass} font-sans text-xs sm:text-sm leading-relaxed resize-none focus:outline-none`}
                />

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => {
                      if (activePage.extractedText) {
                        navigator.clipboard.writeText(activePage.extractedText);
                        showToast(t.common.copied, 'success');
                      }
                    }}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border ${currentTheme.borderClass} ${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass} flex items-center gap-2 transition-colors`}
                  >
                    <Copy className="w-4 h-4" />
                    <span>{t.scanner.copyText}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (activePage.extractedText) {
                        const blob = new Blob([activePage.extractedText], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `نصوص_${activePage.title}.txt`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        showToast('تم تصدير وتحميل النص المفرغ (.txt) بنجاح 📥', 'success');
                      }
                      setShowOcrModal(false);
                    }}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg ${currentTheme.accentClass} flex items-center gap-2 transition-colors`}
                  >
                    <Download className="w-4 h-4" />
                    <span>تصدير النص (.txt)</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
