import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Folder,
  FileText,
  Star,
  Search,
  Scissors,
  Combine,
  Images,
  FilePlus,
  Sparkles,
  MoreVertical,
  ChevronRight,
  Trash2,
  Download,
  Eye,
  X,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  List,
  Check,
  Upload,
  Plus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PdfViewer } from '../viewer/PdfViewer';
import { ImagesToPdf } from '../imagesToPdf/ImagesToPdf';
import { PdfCreator } from '../creator/PdfCreator';
import { AiPdfCreator } from '../ai/AiPdfCreator';
import {
  mergePdfBuffers,
  splitPdfBuffer,
} from '../../utils/pdfGenerator';

export type PdfStudioSubTab = 'viewer' | 'images-to-pdf' | 'creator' | 'ai-creator';

type DocFormat = 'PDF' | 'Word' | 'Excel' | 'PPT' | 'HWP' | 'TXT';
type HubFilter = 'ALL' | 'FAVORITES' | DocFormat;

interface HubDocument {
  id: string;
  name: string;
  format: DocFormat;
  size: number;
  createdAt: number;
  favorite: boolean;
  url: string;
  arrayBuffer?: ArrayBuffer;
  textContent?: string;
  pageCount?: number;
  source: 'local' | 'archive';
}

interface PdfStudioProps {
  initialSubTab?: PdfStudioSubTab;
}

const detectFormat = (fileName: string, mimeType = ''): DocFormat => {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf') || mimeType.includes('pdf')) return 'PDF';
  if (lower.endsWith('.doc') || lower.endsWith('.docx') || mimeType.includes('word')) return 'Word';
  if (lower.endsWith('.xls') || lower.endsWith('.xlsx') || lower.endsWith('.csv') || mimeType.includes('sheet')) return 'Excel';
  if (lower.endsWith('.ppt') || lower.endsWith('.pptx') || mimeType.includes('presentation')) return 'PPT';
  if (lower.endsWith('.hwp')) return 'HWP';
  return 'TXT';
};

const getAcceptForFilter = (filter: HubFilter): string => {
  switch (filter) {
    case 'PDF':
      return '.pdf,application/pdf';
    case 'Word':
      return '.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'Excel':
      return '.xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'PPT':
      return '.ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'TXT':
      return '.txt,text/plain';
    default:
      return '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.hwp,.txt,application/pdf';
  }
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
};

const formatRelativeDate = (timestamp: number): string => {
  const diffMin = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `قبل ${diffMin} دقائق`;
  const d = new Date(timestamp);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const getFormatBadgeStyle = (format: DocFormat) => {
  switch (format) {
    case 'PDF':
      return { bg: 'bg-sky-500/15 border-sky-500/30 text-sky-500', short: 'PDF' };
    case 'Word':
      return { bg: 'bg-blue-500/15 border-blue-500/30 text-blue-500', short: 'DOC' };
    case 'Excel':
      return { bg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500', short: 'XLS' };
    case 'PPT':
      return { bg: 'bg-orange-500/15 border-orange-500/30 text-orange-500', short: 'PPT' };
    case 'HWP':
      return { bg: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-500', short: 'HWP' };
    case 'TXT':
      return { bg: 'bg-slate-500/15 border-slate-500/30 text-slate-400', short: 'TXT' };
  }
};

export const PdfStudio: React.FC<PdfStudioProps> = ({ initialSubTab = 'viewer' }) => {
  const {
    currentTheme,
    openedPdf,
    setOpenedPdf,
    storedDocuments,
    deleteFromArchive,
    showToast,
    externalDocForHub,
    clearExternalDocForHub,
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<PdfStudioSubTab>(initialSubTab);
  const [viewMode, setViewMode] = useState<'hub' | 'reader'>('hub');

  const [localDocs, setLocalDocs] = useState<HubDocument[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Record<string, boolean>>({});
  const [hubFilter, setHubFilter] = useState<HubFilter>('ALL');
  const [uploadAccept, setUploadAccept] = useState<string>(getAcceptForFilter('ALL'));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSearchInput, setShowSearchInput] = useState<boolean>(false);
  const [showExtraFormatCards, setShowExtraFormatCards] = useState<boolean>(true);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);

  const [previewTextDoc, setPreviewTextDoc] = useState<HubDocument | null>(null);

  // Merge PDF modal state
  const [showMergeModal, setShowMergeModal] = useState<boolean>(false);
  const [mergeItems, setMergeItems] = useState<Array<{ id: string; name: string; buffer: ArrayBuffer }>>([]);
  const [isMerging, setIsMerging] = useState<boolean>(false);

  // Split PDF modal state
  const [showSplitModal, setShowSplitModal] = useState<boolean>(false);
  const [splitTarget, setSplitTarget] = useState<{ name: string; buffer: ArrayBuffer; pageCount: number } | null>(null);
  const [splitStartPage, setSplitStartPage] = useState<number>(1);
  const [splitEndPage, setSplitEndPage] = useState<number>(1);
  const [isSplitting, setIsSplitting] = useState<boolean>(false);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const mergeUploadInputRef = useRef<HTMLInputElement>(null);
  const splitUploadInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const prevOpenedPdfRef = useRef(openedPdf);

  useEffect(() => {
    setActiveSubTab(initialSubTab);
    if (initialSubTab !== 'viewer') {
      setViewMode('hub');
    }
  }, [initialSubTab]);

  useEffect(() => {
    if (openedPdf && openedPdf !== prevOpenedPdfRef.current) {
      setActiveSubTab('viewer');
      setViewMode('reader');
    }
    prevOpenedPdfRef.current = openedPdf;
  }, [openedPdf]);

  const allDocs: HubDocument[] = useMemo(() => {
    const archiveMapped: HubDocument[] = storedDocuments
      .filter((d) => d.mimeType === 'application/pdf' || d.name.toLowerCase().endsWith('.pdf'))
      .map((d) => ({
        id: d.id,
        name: d.name,
        format: detectFormat(d.name, d.mimeType),
        size: d.size,
        createdAt: d.timestamp,
        favorite: Boolean(favoriteIds[d.id]),
        url: d.dataUrl,
        pageCount: d.pageCount,
        source: 'archive' as const,
      }));

    const localMapped = localDocs.map((d) => ({
      ...d,
      favorite: Boolean(favoriteIds[d.id] ?? d.favorite),
    }));

    return [...localMapped, ...archiveMapped];
  }, [localDocs, storedDocuments, favoriteIds]);

  const filteredDocs = useMemo(() => {
    let list = [...allDocs];

    if (hubFilter === 'FAVORITES') {
      list = list.filter((d) => d.favorite);
    } else if (hubFilter !== 'ALL') {
      list = list.filter((d) => d.format === hubFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((d) => d.name.toLowerCase().includes(q));
    }

    list.sort((a, b) => b.createdAt - a.createdAt);
    return list;
  }, [allDocs, hubFilter, searchQuery]);

  const resolveBufferFromDoc = async (doc: HubDocument): Promise<ArrayBuffer | undefined> => {
    if (doc.arrayBuffer) return doc.arrayBuffer;
    try {
      const res = await fetch(doc.url);
      return await res.arrayBuffer();
    } catch {
      return undefined;
    }
  };

  const handleOpenDocument = async (doc: HubDocument) => {
    setOpenRowMenuId(null);

    if (doc.format === 'PDF') {
      const buffer = await resolveBufferFromDoc(doc);
      const pdfObj = {
        name: doc.name,
        size: doc.size,
        url: doc.url,
        arrayBuffer: buffer,
      };
      prevOpenedPdfRef.current = pdfObj;
      setOpenedPdf(pdfObj);
      setViewMode('reader');
      return;
    }

    if (doc.format === 'TXT') {
      setPreviewTextDoc(doc);
      return;
    }

    const a = document.createElement('a');
    a.href = doc.url;
    a.download = doc.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(`جاري فتح/تنزيل ${doc.name}`, 'info');
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const added: HubDocument[] = [];
    for (const file of Array.from(files)) {
      const format = detectFormat(file.name, file.type);
      const arrayBuffer = await file.arrayBuffer();
      const blob = new Blob([arrayBuffer], { type: file.type || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);

      let textContent: string | undefined;
      if (format === 'TXT') {
        try {
          textContent = await file.text();
        } catch {
          textContent = undefined;
        }
      }

      added.push({
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        format,
        size: file.size,
        createdAt: file.lastModified || Date.now(),
        favorite: false,
        url,
        arrayBuffer,
        textContent,
        source: 'local',
      });
    }

    setLocalDocs((prev) => [...added, ...prev]);
    showToast(`تمت إضافة ${added.length} ملف بنجاح`, 'success');

    if (added.length === 1 && added[0].format === 'PDF') {
      await handleOpenDocument(added[0]);
    } else if (added.length === 1 && added[0].format === 'TXT') {
      setPreviewTextDoc(added[0]);
    }
  };

  // Ingest files arriving from external "Open with" / Share intents
  useEffect(() => {
    if (!externalDocForHub || externalDocForHub.files.length === 0) return;
    const incomingFiles = externalDocForHub.files;
    clearExternalDocForHub();

    void (async () => {
      const added: HubDocument[] = [];
      for (const file of incomingFiles) {
        const format = detectFormat(file.name, file.type);
        const arrayBuffer = await file.arrayBuffer();
        const blob = new Blob([arrayBuffer], { type: file.type || 'application/octet-stream' });
        const url = URL.createObjectURL(blob);

        let textContent: string | undefined;
        if (format === 'TXT') {
          try {
            textContent = await file.text();
          } catch {
            textContent = undefined;
          }
        }

        added.push({
          id: `ext_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          format,
          size: file.size,
          createdAt: file.lastModified || Date.now(),
          favorite: false,
          url,
          arrayBuffer,
          textContent,
          source: 'local',
        });
      }

      if (added.length > 0) {
        setLocalDocs((prev) => [...added, ...prev]);
        setActiveSubTab('viewer');
        setViewMode('hub');
        setHubFilter('ALL');
        showToast(`تم فتح ${added.length} ملف من مصدر خارجي`, 'success');

        if (added.length === 1) {
          await handleOpenDocument(added[0]);
        }
      }
    })();
  }, [externalDocForHub, clearExternalDocForHub]);

  const handleCategorySelect = (filter: HubFilter) => {
    setHubFilter(filter);
    const hasMatches =
      filter === 'ALL'
        ? allDocs.length > 0
        : filter === 'FAVORITES'
        ? allDocs.some((d) => d.favorite)
        : allDocs.some((d) => d.format === filter);

    if (!hasMatches && filter !== 'FAVORITES') {
      setUploadAccept(getAcceptForFilter(filter));
      setTimeout(() => uploadInputRef.current?.click(), 30);
    }
  };

  const handleToggleFavorite = (docId: string) => {
    setFavoriteIds((prev) => ({ ...prev, [docId]: !prev[docId] }));
    setOpenRowMenuId(null);
  };

  const handleDeleteDoc = (doc: HubDocument) => {
    if (doc.source === 'archive') {
      deleteFromArchive(doc.id);
    } else {
      setLocalDocs((prev) => prev.filter((d) => d.id !== doc.id));
    }
    setOpenRowMenuId(null);
    showToast(`تم حذف ${doc.name}`, 'info');
  };

  // --- Merge PDF Handlers ---
  const handleOpenMergeModal = async () => {
    const pdfCandidates = allDocs.filter((d) => d.format === 'PDF').slice(0, 4);
    const prepared: Array<{ id: string; name: string; buffer: ArrayBuffer }> = [];
    for (const d of pdfCandidates) {
      const buf = await resolveBufferFromDoc(d);
      if (buf) prepared.push({ id: d.id, name: d.name, buffer: buf });
    }
    setMergeItems(prepared);
    setShowMergeModal(true);
  };

  const handleAddFilesToMerge = async (files: FileList | null) => {
    if (!files) return;
    const extra: Array<{ id: string; name: string; buffer: ArrayBuffer }> = [];
    for (const f of Array.from(files)) {
      if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
        const buffer = await f.arrayBuffer();
        extra.push({ id: `merge_${Date.now()}_${Math.random()}`, name: f.name, buffer });
      }
    }
    if (extra.length > 0) {
      setMergeItems((prev) => [...prev, ...extra]);
    }
  };

  const moveMergeItem = (index: number, dir: -1 | 1) => {
    setMergeItems((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleRunMerge = async () => {
    if (mergeItems.length < 2) {
      showToast('يرجى تحديد ملفي PDF على الأقل للدمج', 'warning');
      return;
    }
    setIsMerging(true);
    try {
      const { blob, url, arrayBuffer, pageCount } = await mergePdfBuffers(
        mergeItems.map((m) => m.buffer)
      );
      const mergedName = `Merged_${new Date().toISOString().slice(0, 10)}.pdf`;

      const newDoc: HubDocument = {
        id: `merged_${Date.now()}`,
        name: mergedName,
        format: 'PDF',
        size: blob.size,
        createdAt: Date.now(),
        favorite: false,
        url,
        arrayBuffer,
        pageCount,
        source: 'local',
      };

      setLocalDocs((prev) => [newDoc, ...prev]);
      const pdfObj = { name: mergedName, size: blob.size, url, arrayBuffer };
      prevOpenedPdfRef.current = pdfObj;
      setOpenedPdf(pdfObj);
      setShowMergeModal(false);
      setViewMode('reader');
      showToast(`تم دمج ${mergeItems.length} ملفات (${pageCount} صفحة) بنجاح!`, 'success');
    } catch (err) {
      console.error('Merge failed', err);
      showToast('تعذر دمج ملفات PDF المحددة', 'error');
    } finally {
      setIsMerging(false);
    }
  };

  // --- Split PDF Handlers ---
  const loadSplitTargetBuffer = async (name: string, buffer: ArrayBuffer) => {
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(buffer);
      const count = doc.getPageCount();
      setSplitTarget({ name, buffer, pageCount: count });
      setSplitStartPage(1);
      setSplitEndPage(count);
    } catch {
      showToast('تعذر قراءة صفحات ملف PDF', 'error');
    }
  };

  const handleOpenSplitModal = async (preselectedDoc?: HubDocument) => {
    setOpenRowMenuId(null);
    setShowSplitModal(true);

    if (preselectedDoc) {
      const buf = await resolveBufferFromDoc(preselectedDoc);
      if (buf) {
        await loadSplitTargetBuffer(preselectedDoc.name, buf);
        return;
      }
    }

    if (openedPdf?.arrayBuffer) {
      await loadSplitTargetBuffer(openedPdf.name, openedPdf.arrayBuffer);
      return;
    }

    const firstPdf = allDocs.find((d) => d.format === 'PDF');
    if (firstPdf) {
      const buf = await resolveBufferFromDoc(firstPdf);
      if (buf) {
        await loadSplitTargetBuffer(firstPdf.name, buf);
        return;
      }
    }

    setSplitTarget(null);
  };

  const handleRunSplit = async () => {
    if (!splitTarget) return;
    setIsSplitting(true);
    try {
      const { blob, url, arrayBuffer, pageCount } = await splitPdfBuffer(
        splitTarget.buffer,
        splitStartPage,
        splitEndPage
      );
      const base = splitTarget.name.replace(/\.pdf$/i, '');
      const splitName = `${base}_p${splitStartPage}-${splitEndPage}.pdf`;

      const newDoc: HubDocument = {
        id: `split_${Date.now()}`,
        name: splitName,
        format: 'PDF',
        size: blob.size,
        createdAt: Date.now(),
        favorite: false,
        url,
        arrayBuffer,
        pageCount,
        source: 'local',
      };

      setLocalDocs((prev) => [newDoc, ...prev]);
      const pdfObj = { name: splitName, size: blob.size, url, arrayBuffer };
      prevOpenedPdfRef.current = pdfObj;
      setOpenedPdf(pdfObj);
      setShowSplitModal(false);
      setViewMode('reader');
      showToast(`تم استخراج ${pageCount} صفحات في ملف جديد!`, 'success');
    } catch (err) {
      console.error('Split failed', err);
      showToast('تعذر تقسيم ملف PDF', 'error');
    } finally {
      setIsSplitting(false);
    }
  };

  const isLight = currentTheme.mode === 'light';

  if (activeSubTab !== 'viewer') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
        <button
          type="button"
          onClick={() => setActiveSubTab('viewer')}
          className={`px-3.5 py-2 rounded-xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} text-xs font-bold flex items-center gap-1.5 hover:opacity-85 transition-colors`}
        >
          <ChevronRight className="w-4 h-4" />
          <span>العودة إلى قسم PDF</span>
        </button>

        {activeSubTab === 'images-to-pdf' && <ImagesToPdf />}
        {activeSubTab === 'creator' && <PdfCreator />}
        {activeSubTab === 'ai-creator' && <AiPdfCreator />}
      </div>
    );
  }

  if (viewMode === 'reader' && openedPdf) {
    return (
      <div className="max-w-6xl mx-auto px-2 sm:px-6 py-3 sm:py-5">
        <PdfViewer
          onBack={() => setViewMode('hub')}
          onEditInCreator={() => setActiveSubTab('creator')}
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 space-y-5">
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        accept={uploadAccept}
        className="hidden"
        onChange={(e) => {
          handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Quick Action Horizontal Cards (without تحرير PDF) */}
      <div className="flex items-stretch gap-3 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => handleOpenSplitModal()}
          className={`min-w-[136px] sm:min-w-[150px] p-4 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} hover:border-orange-500/50 flex flex-col items-center justify-center gap-2.5 transition-all active:scale-95 shrink-0`}
        >
          <div className="w-11 h-11 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-md shadow-orange-900/30">
            <Scissors className="w-5 h-5" />
          </div>
          <span className={`text-xs font-bold ${currentTheme.textPrimaryClass}`}>تقسيم PDF</span>
        </button>

        <button
          type="button"
          onClick={handleOpenMergeModal}
          className={`min-w-[136px] sm:min-w-[150px] p-4 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} hover:border-sky-500/50 flex flex-col items-center justify-center gap-2.5 transition-all active:scale-95 shrink-0`}
        >
          <div className="w-11 h-11 rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-md shadow-sky-900/30">
            <Combine className="w-5 h-5" />
          </div>
          <span className={`text-xs font-bold ${currentTheme.textPrimaryClass}`}>دمج PDF</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('images-to-pdf')}
          className={`min-w-[136px] sm:min-w-[150px] p-4 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} hover:border-emerald-500/50 flex flex-col items-center justify-center gap-2.5 transition-all active:scale-95 shrink-0`}
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-900/30">
            <Images className="w-5 h-5" />
          </div>
          <span className={`text-xs font-bold ${currentTheme.textPrimaryClass}`}>صور إلى PDF</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('creator')}
          className={`min-w-[136px] sm:min-w-[150px] p-4 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} hover:border-blue-500/50 flex flex-col items-center justify-center gap-2.5 transition-all active:scale-95 shrink-0`}
        >
          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-900/30">
            <FilePlus className="w-5 h-5" />
          </div>
          <span className={`text-xs font-bold ${currentTheme.textPrimaryClass}`}>تصميم PDF</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('ai-creator')}
          className={`min-w-[136px] sm:min-w-[150px] p-4 rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} hover:border-teal-500/50 flex flex-col items-center justify-center gap-2.5 transition-all active:scale-95 shrink-0`}
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-600 text-white flex items-center justify-center shadow-md">
            <Sparkles className="w-5 h-5" />
          </div>
          <span className={`text-xs font-bold ${currentTheme.textPrimaryClass}`}>صياغة AI</span>
        </button>
      </div>

      {/* Category 3x3 Grid & 4 Format Badges Card */}
      <div className={`rounded-3xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} overflow-hidden`}>
        <div className={`px-4 py-3 flex items-center justify-between border-b ${currentTheme.borderClass}`}>
          <span className={`flex items-center gap-2 text-xs font-bold ${currentTheme.textPrimaryClass}`}>
            <LayoutGrid className="w-4 h-4 text-sky-500" />
            <span>تصنيفات المستندات والصيغ</span>
          </span>

          <button
            type="button"
            onClick={() => {
              setUploadAccept(getAcceptForFilter('ALL'));
              setTimeout(() => uploadInputRef.current?.click(), 20);
            }}
            className={`px-3 py-1.5 rounded-xl ${currentTheme.accentClass} text-xs font-bold flex items-center gap-1 shadow-sm transition-colors active:scale-95`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>فتح ملف</span>
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* 3x3 Category Icon Grid */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => handleCategorySelect('ALL')}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all ${hubFilter === 'ALL' ? 'ring-2 ring-sky-500/60 bg-sky-500/10' : isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
            >
              <div className="w-14 h-14 rounded-2xl bg-sky-500/15 flex items-center justify-center">
                <Folder className="w-8 h-8 text-sky-400 fill-sky-400/80" />
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>كل الملفات</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySelect('PDF')}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all ${hubFilter === 'PDF' ? 'ring-2 ring-sky-500/60 bg-sky-500/10' : isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
            >
              <div className="w-14 h-14 rounded-2xl bg-sky-500/15 flex items-center justify-center">
                <span className="px-2 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-black tracking-tight">PDF</span>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>ملفات PDF</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySelect('Word')}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all ${hubFilter === 'Word' ? 'ring-2 ring-blue-500/60 bg-blue-500/10' : isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
            >
              <div className="w-14 h-14 rounded-2xl bg-blue-500/15 flex items-center justify-center">
                <span className="w-9 h-10 rounded-lg bg-blue-600 text-white text-sm font-black flex items-center justify-center">W</span>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>ملفات Word</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySelect('Excel')}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all ${hubFilter === 'Excel' ? 'ring-2 ring-emerald-500/60 bg-emerald-500/10' : isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
            >
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 flex items-center justify-center">
                <span className="w-9 h-10 rounded-lg bg-emerald-600 text-white text-sm font-black flex items-center justify-center">X</span>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>ملفات Excel</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySelect('PPT')}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all ${hubFilter === 'PPT' ? 'ring-2 ring-orange-500/60 bg-orange-500/10' : isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
            >
              <div className="w-14 h-14 rounded-2xl bg-orange-500/15 flex items-center justify-center">
                <span className="w-9 h-10 rounded-lg bg-orange-500 text-white text-sm font-black flex items-center justify-center">P</span>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>ملفات PPT</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySelect('TXT')}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all ${hubFilter === 'TXT' ? 'ring-2 ring-slate-400/60 bg-slate-500/15' : isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
            >
              <div className="w-14 h-14 rounded-2xl bg-slate-500/15 flex items-center justify-center">
                <span className="w-9 h-10 rounded-lg bg-slate-600 text-white text-sm font-black flex items-center justify-center">T</span>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>ملفات TXT</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSearchInput((prev) => !prev);
                setTimeout(() => searchInputRef.current?.focus(), 60);
              }}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'} transition-all`}
            >
              <div className="w-14 h-14 rounded-2xl bg-teal-500/15 flex items-center justify-center">
                <div className="w-9 h-10 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                  <Search className="w-5 h-5" />
                </div>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>الدلائل</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySelect('FAVORITES')}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all ${hubFilter === 'FAVORITES' ? 'ring-2 ring-amber-400/60 bg-amber-500/10' : isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
            >
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 flex items-center justify-center">
                <div className="w-9 h-10 rounded-lg bg-amber-400 text-white flex items-center justify-center">
                  <Star className="w-5 h-5 fill-white" />
                </div>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>المفضلة</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExtraFormatCards((prev) => !prev)}
              className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'} transition-all`}
            >
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 flex items-center justify-center">
                <div className="w-9 h-10 rounded-lg bg-cyan-600 text-white flex items-center justify-center">
                  <List className="w-5 h-5" />
                </div>
              </div>
              <span className={`text-xs font-semibold ${currentTheme.textPrimaryClass}`}>أكثر</span>
            </button>
          </div>

          {showSearchInput && (
            <div className="relative pt-1">
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الملف..."
                className={`w-full px-3.5 py-2 text-xs rounded-xl border ${currentTheme.inputBgClass} focus:outline-none`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`absolute left-3 top-1/2 -translate-y-1/2 ${currentTheme.textMutedClass}`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Bottom 4 Format Badges Row (PDF, DOC, XLS, PPT) */}
          {showExtraFormatCards && (
            <div className={`grid grid-cols-4 gap-2.5 pt-3 border-t ${currentTheme.borderClass}`}>
              <button
                type="button"
                onClick={() => handleCategorySelect('PDF')}
                className="py-3 rounded-xl bg-sky-600 text-white font-black text-xs flex flex-col items-center gap-1 shadow-md hover:bg-sky-500 transition-colors"
              >
                <FileText className="w-5 h-5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handleCategorySelect('Word')}
                className="py-3 rounded-xl bg-blue-600 text-white font-black text-xs flex flex-col items-center gap-1 shadow-md hover:bg-blue-500 transition-colors"
              >
                <FileText className="w-5 h-5" />
                <span>DOC</span>
              </button>
              <button
                type="button"
                onClick={() => handleCategorySelect('Excel')}
                className="py-3 rounded-xl bg-emerald-600 text-white font-black text-xs flex flex-col items-center gap-1 shadow-md hover:bg-emerald-500 transition-colors"
              >
                <FileText className="w-5 h-5" />
                <span>XLS</span>
              </button>
              <button
                type="button"
                onClick={() => handleCategorySelect('PPT')}
                className="py-3 rounded-xl bg-orange-500 text-white font-black text-xs flex flex-col items-center gap-1 shadow-md hover:bg-orange-400 transition-colors"
              >
                <FileText className="w-5 h-5" />
                <span>PPT</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Render Loaded / Created Documents ONLY when present (without the empty tabs/empty-state block) */}
      {filteredDocs.length > 0 && (
        <div className={`rounded-3xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} overflow-hidden divide-y ${isLight ? 'divide-slate-200' : 'divide-white/10'}`}>
          {filteredDocs.map((doc) => {
            const badge = getFormatBadgeStyle(doc.format);
            return (
              <div
                key={doc.id}
                className={`px-4 py-3.5 flex items-center justify-between gap-3 ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/5'} transition-colors relative`}
              >
                <button
                  type="button"
                  onClick={() => handleOpenDocument(doc)}
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-right"
                >
                  <div
                    className={`w-12 h-14 rounded-xl border flex flex-col items-center justify-center shrink-0 ${badge.bg}`}
                  >
                    <span className="text-[11px] font-black tracking-tight">{badge.short}</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-bold truncate ${currentTheme.textPrimaryClass}`}>
                      {doc.name}
                    </p>
                    <p className={`text-[11px] mt-1 ${currentTheme.textMutedClass}`} dir="ltr">
                      {formatFileSize(doc.size)} • {formatRelativeDate(doc.createdAt)}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0 relative">
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(doc.id)}
                    className={`p-2 rounded-full ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'} transition-colors`}
                    title="المفضلة"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        doc.favorite ? 'text-amber-400 fill-amber-400' : 'text-slate-500'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenRowMenuId((prev) => (prev === doc.id ? null : doc.id))
                    }
                    className={`p-2 rounded-full ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'} ${currentTheme.textMutedClass}`}
                    title="خيارات الملف"
                  >
                    <MoreVertical className="w-5 h-5" />
                  </button>

                  {openRowMenuId === doc.id && (
                    <div
                      className={`absolute left-0 top-10 z-30 w-44 rounded-2xl border shadow-2xl p-1.5 space-y-0.5 ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass}`}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenDocument(doc)}
                        className={`w-full px-3 py-2 text-xs font-semibold rounded-xl ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'} flex items-center gap-2`}
                      >
                        <Eye className="w-3.5 h-3.5 text-sky-400" />
                        <span>فتح</span>
                      </button>

                      {doc.format === 'PDF' && (
                        <button
                          type="button"
                          onClick={() => handleOpenSplitModal(doc)}
                          className={`w-full px-3 py-2 text-xs font-semibold rounded-xl ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'} flex items-center gap-2`}
                        >
                          <Scissors className="w-3.5 h-3.5 text-orange-400" />
                          <span>تقسيم PDF</span>
                        </button>
                      )}

                      <a
                        href={doc.url}
                        download={doc.name}
                        onClick={() => setOpenRowMenuId(null)}
                        className={`w-full px-3 py-2 text-xs font-semibold rounded-xl ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'} flex items-center gap-2`}
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                        <span>تنزيل</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc)}
                        className="w-full px-3 py-2 text-xs font-semibold rounded-xl hover:bg-amber-500/15 text-amber-400 flex items-center gap-2"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Merge PDF Modal */}
      {showMergeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className={`w-full max-w-lg rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} p-6 space-y-4 shadow-2xl`}>
            <div className={`flex items-center justify-between border-b ${currentTheme.borderClass} pb-3`}>
              <div className="flex items-center gap-2">
                <Combine className="w-5 h-5 text-sky-400" />
                <h3 className="font-bold text-base">دمج ملفات PDF</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className={currentTheme.textMutedClass}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              ref={mergeUploadInputRef}
              type="file"
              multiple
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                handleAddFilesToMerge(e.target.files);
                e.target.value = '';
              }}
            />

            <p className={`text-xs ${currentTheme.textMutedClass}`}>
              رتّب ملفي PDF أو أكثر للدمج في ملف واحد متسلسل:
            </p>

            <div className="max-h-60 overflow-y-auto space-y-2">
              {mergeItems.length === 0 ? (
                <div className={`p-5 rounded-xl border border-dashed ${currentTheme.borderClass} text-center text-xs ${currentTheme.textMutedClass}`}>
                  لا توجد ملفات PDF محددة بعد
                </div>
              ) : (
                mergeItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`px-3 py-2.5 rounded-xl border ${currentTheme.borderClass} flex items-center justify-between gap-2`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-400 text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-semibold truncate">{item.name}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveMergeItem(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMergeItem(idx, 1)}
                        disabled={idx === mergeItems.length - 1}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMergeItems((prev) => prev.filter((m) => m.id !== item.id))
                        }
                        className="p-1 rounded text-amber-400 hover:bg-amber-500/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className={`flex flex-wrap items-center justify-between gap-3 pt-2 border-t ${currentTheme.borderClass}`}>
              <button
                type="button"
                onClick={() => mergeUploadInputRef.current?.click()}
                className={`px-3.5 py-2 rounded-xl border ${currentTheme.borderClass} hover:bg-white/10 text-xs font-semibold flex items-center gap-1.5`}
              >
                <Plus className="w-4 h-4 text-sky-400" />
                <span>إضافة ملف PDF</span>
              </button>

              <button
                type="button"
                onClick={handleRunMerge}
                disabled={isMerging || mergeItems.length < 2}
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>{isMerging ? 'جاري الدمج...' : 'دمج وفتح الملف'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Split PDF Modal */}
      {showSplitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className={`w-full max-w-md rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} p-6 space-y-4 shadow-2xl`}>
            <div className={`flex items-center justify-between border-b ${currentTheme.borderClass} pb-3`}>
              <div className="flex items-center gap-2">
                <Scissors className="w-5 h-5 text-orange-400" />
                <h3 className="font-bold text-base">تقسيم واستخراج صفحات PDF</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSplitModal(false)}
                className={currentTheme.textMutedClass}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              ref={splitUploadInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const buf = await file.arrayBuffer();
                  await loadSplitTargetBuffer(file.name, buf);
                }
                e.target.value = '';
              }}
            />

            {!splitTarget ? (
              <div className={`p-6 rounded-xl border border-dashed ${currentTheme.borderClass} text-center space-y-3`}>
                <p className={`text-xs ${currentTheme.textMutedClass}`}>اختر ملف PDF لتقسيم صفحاته</p>
                <button
                  type="button"
                  onClick={() => splitUploadInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-white text-xs font-bold inline-flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>اختيار ملف PDF</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className={`p-3 rounded-xl border ${currentTheme.borderClass} flex items-center justify-between gap-2`}>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{splitTarget.name}</p>
                    <p className={`text-[11px] ${currentTheme.textMutedClass}`}>
                      إجمالي الصفحات: {splitTarget.pageCount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => splitUploadInputRef.current?.click()}
                    className="text-[11px] text-orange-400 hover:underline shrink-0"
                  >
                    تغيير الملف
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`text-[11px] ${currentTheme.textMutedClass} block mb-1`}>من صفحة</label>
                    <input
                      type="number"
                      min={1}
                      max={splitTarget.pageCount}
                      value={splitStartPage}
                      onChange={(e) => setSplitStartPage(Number(e.target.value) || 1)}
                      className={`w-full px-3 py-2 rounded-xl border ${currentTheme.inputBgClass} text-xs text-center font-mono`}
                    />
                  </div>
                  <div>
                    <label className={`text-[11px] ${currentTheme.textMutedClass} block mb-1`}>إلى صفحة</label>
                    <input
                      type="number"
                      min={splitStartPage}
                      max={splitTarget.pageCount}
                      value={splitEndPage}
                      onChange={(e) => setSplitEndPage(Number(e.target.value) || 1)}
                      className={`w-full px-3 py-2 rounded-xl border ${currentTheme.inputBgClass} text-xs text-center font-mono`}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunSplit}
                  disabled={isSplitting}
                  className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  <Scissors className="w-4 h-4" />
                  <span>{isSplitting ? 'جاري التقسيم...' : 'استخراج وفتح الصفحات'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TXT Preview Modal */}
      {previewTextDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className={`w-full max-w-lg rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} p-5 space-y-3 shadow-2xl`}>
            <div className={`flex items-center justify-between border-b ${currentTheme.borderClass} pb-3`}>
              <h3 className="text-sm font-bold truncate">{previewTextDoc.name}</h3>
              <button
                type="button"
                onClick={() => setPreviewTextDoc(null)}
                className={currentTheme.textMutedClass}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre className={`max-h-80 overflow-auto p-3 rounded-xl border ${currentTheme.borderClass} text-xs whitespace-pre-wrap font-mono`}>
              {previewTextDoc.textContent || 'لا يوجد نص قابل للعرض.'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
