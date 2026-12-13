import React, { useState } from 'react';
import { 
  Sparkles, 
  Copy, 
  Check, 
  FileDown, 
  Calculator, 
  Receipt, 
  Stethoscope, 
  CreditCard, 
  UserCheck, 
  QrCode, 
  FileText, 
  ExternalLink, 
  CheckCircle, 
  Download, 
  Share2, 
  Globe, 
  Layers,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Phone,
  Mail,
  Building
} from 'lucide-react';
import { UniversalScanResult } from '../../types';
import { useApp } from '../../context/AppContext';
import { generateDocumentPdf } from '../../utils/pdfGenerator';

interface Props {
  result: UniversalScanResult;
  onClose?: () => void;
  onReanalyze?: () => void;
  isAnalyzing?: boolean;
}

export const UniversalResultPanel: React.FC<Props> = ({ 
  result, 
  onClose, 
  onReanalyze, 
  isAnalyzing 
}) => {
  const { currentTheme, showToast, t, setActiveTab, setPrefilledDocFromAi } = useApp();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showFullText, setShowFullText] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast(t.common.copied, 'success');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Download vCard for business cards
  const downloadVCard = () => {
    if (!result.contactData) return;
    const c = result.contactData;
    const vcard = `BEGIN:VCARD
VERSION:3.0
FN:${c.fullName || ''}
ORG:${c.company || ''}
TITLE:${c.jobTitle || ''}
TEL:${c.phone || ''}
EMAIL:${c.email || ''}
URL:${c.website || ''}
END:VCARD`;

    const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${c.fullName || 'contact'}.vcf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('تم تحميل بطاقة جهة الاتصال (vCard) بنجاح', 'success');
  };

  // Export official report PDF based on the detected type
  const exportOfficialReportPdf = async () => {
    setIsExportingPdf(true);
    try {
      let docTitle = result.title;
      let subtitle = result.typeLabel;
      let templateId: any = 'report';
      let contentBody = `• ملخص نتائج الفحص الرقمي:
${result.summary}

• الحقول والبيانات المستخرجة:
${result.keyFields.map(f => `  - ${f.label}: ${f.value}`).join('\n')}

• خطوات وإجراءات التوصية:
${result.actionItems.map(a => `  ✓ ${a}`).join('\n')}`;

      // Customize if math
      if (result.mathSolution) {
        docTitle = `حل المسألة الرياضية: ${result.mathSolution.equation}`;
        subtitle = 'MATH HOMEWORK SOLUTION REPORT';
        contentBody = `• المسألة / المعادلة الأصلية:
${result.mathSolution.equation}

• خطوات الحل الرياضي المفصلة:
${result.mathSolution.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}

• الناتج والحل النهائي:
★ ${result.mathSolution.finalAnswer} ★

• التلخيص والمفاهيم الرياضية المستخدمة:
${result.summary}`;
      }

      // Customize if invoice
      if (result.financials) {
        docTitle = `تقرير تدقيق فاتورة: ${result.financials.vendorName || 'فاتورة'}`;
        subtitle = `INVOICE AUDIT #${result.financials.invoiceNumber || '2026'}`;
        templateId = 'invoice';
      }

      // Customize if medical
      if (result.medicalData) {
        docTitle = `سجل وصفة وفحص طبي: ${result.medicalData.patientName || 'المريض'}`;
        subtitle = 'CLINICAL PRESCRIPTION & DIAGNOSIS';
      }

      const { url } = await generateDocumentPdf({
        title: docTitle,
        subtitle,
        author: 'DocuScan Universal Scanner Engine',
        subject: result.typeLabel,
        date: new Date().toISOString().split('T')[0],
        templateId,
        content: contentBody,
        stamp: 'OFFICIAL',
        primaryColor: '#059669',
        pageSize: 'a4',
        orientation: 'portrait',
        items: result.financials?.lineItems?.map((item, idx) => ({
          id: `item_${idx}`,
          description: item.description,
          quantity: item.quantity || 1,
          unitPrice: parseFloat(item.amount || '0') || 0,
        })),
      });

      const a = document.createElement('a');
      a.href = url;
      a.download = `${result.detectedType}_Report_${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('تم تصدير تقرير النتائج الموثق كـ PDF بنجاح', 'success');
    } catch (err) {
      console.error(err);
      showToast(t.common.error, 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Send to AI PDF Creator
  const sendToAiCreator = () => {
    setPrefilledDocFromAi({
      title: result.title,
      subtitle: result.typeLabel,
      author: 'DocuScan Studio',
      subject: result.typeLabel,
      date: new Date().toISOString().split('T')[0],
      templateId: result.detectedType === 'invoice_receipt' ? 'invoice' : 'report',
      content: `${result.summary}\n\n${result.extractedText}`,
      primaryColor: '#059669',
      pageSize: 'a4',
      orientation: 'portrait',
      stamp: 'APPROVED',
      items: result.financials?.lineItems?.map((item, idx) => ({
        id: `item_${idx}`,
        description: item.description,
        quantity: item.quantity || 1,
        unitPrice: parseFloat(item.amount || '0') || 0,
      })),
    });
    setActiveTab('creator');
    showToast('تم نقل البيانات بنجاح إلى صانع الـ PDF', 'success');
  };

  const isLight = currentTheme.mode === 'light';
  const subPanelMuted = isLight
    ? 'bg-black/[0.03] border-black/10'
    : 'bg-white/[0.03] border-white/10';
  const neutralBtnClass = `${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass} border ${currentTheme.borderClass} ${
    isLight ? 'hover:bg-black/10' : 'hover:bg-white/10'
  }`;

  const getCategoryIcon = () => {
    switch (result.detectedType) {
      case 'math_equation':
        return <Calculator className="w-5 h-5 text-amber-500" />;
      case 'invoice_receipt':
        return <Receipt className="w-5 h-5 text-emerald-500" />;
      case 'medical_prescription':
        return <Stethoscope className="w-5 h-5 text-sky-500" />;
      case 'id_card_passport':
        return <CreditCard className="w-5 h-5 text-cyan-500" />;
      case 'business_card':
        return <UserCheck className="w-5 h-5 text-blue-500" />;
      case 'qr_barcode':
        return <QrCode className="w-5 h-5 text-teal-500" />;
      default:
        return <Sparkles className={`w-5 h-5 ${currentTheme.accentTextClass}`} />;
    }
  };

  return (
    <div className={`rounded-2xl border ${currentTheme.borderClass} ${currentTheme.cardBgClass} ${currentTheme.textPrimaryClass} p-5 space-y-4 shadow-xl transition-all`}>
      {/* Header bar */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b ${currentTheme.borderClass}`}>
        <div className="flex items-start sm:items-center gap-3">
          <div className={`p-2.5 rounded-xl ${currentTheme.surfaceMutedClass} border ${currentTheme.borderClass} shadow-sm shrink-0`}>
            {getCategoryIcon()}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${currentTheme.accentSoftBgClass} border ${currentTheme.accentBorderClass}`}>
                {result.typeLabel}
              </span>
              {result.confidence && (
                <span className={`text-[11px] ${currentTheme.textMutedClass} font-mono`}>
                  دقة التحقق: {result.confidence}
                </span>
              )}
            </div>
            <h3 className={`text-base sm:text-lg font-bold mt-1 ${currentTheme.textPrimaryClass}`}>
              {result.title}
            </h3>
          </div>
        </div>

        {/* Quick action buttons */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onReanalyze && (
            <button
              onClick={onReanalyze}
              disabled={isAnalyzing}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg ${neutralBtnClass} flex items-center gap-1.5 transition-all disabled:opacity-50`}
              title="إعادة الفحص والتحليل"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? `animate-spin ${currentTheme.accentTextClass}` : ''}`} />
              <span>إعادة فحص</span>
            </button>
          )}

          <button
            onClick={() => copyToClipboard(
              `${result.title}\n\n${result.summary}\n\n${result.extractedText}`,
              'all'
            )}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg ${neutralBtnClass} flex items-center gap-1.5 transition-all`}
          >
            {copiedKey === 'all' ? <Check className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} /> : <Copy className="w-3.5 h-3.5" />}
            <span>نسخ النتائج</span>
          </button>

          <button
            onClick={exportOfficialReportPdf}
            disabled={isExportingPdf}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg ${currentTheme.accentClass} flex items-center gap-1.5 shadow-sm transition-all`}
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isExportingPdf ? t.common.loading : 'تصدير تقرير PDF'}</span>
          </button>
        </div>
      </div>

      {/* Summary Box */}
      <div className={`p-3.5 rounded-xl ${currentTheme.surfaceMutedClass} border ${currentTheme.borderClass}`}>
        <p className={`text-xs sm:text-sm ${currentTheme.textPrimaryClass} leading-relaxed font-sans`}>
          {result.summary}
        </p>
      </div>

      {/* 1. MATH EQUATION SOLVER RESULT */}
      {result.mathSolution && (
        <div className={`p-4 rounded-xl border border-amber-500/40 ${isLight ? 'bg-amber-50/70' : 'bg-amber-500/10'} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isLight ? 'text-amber-700' : 'text-amber-300'} flex items-center gap-1.5`}>
              <Calculator className="w-4 h-4" />
              <span>المعادلة الرياضية المحلولة:</span>
            </span>
            <button
              onClick={() => copyToClipboard(result.mathSolution!.equation, 'math-eq')}
              className={`text-xs ${isLight ? 'text-amber-700 hover:text-amber-900' : 'text-amber-400 hover:text-amber-200'} flex items-center gap-1`}
            >
              {copiedKey === 'math-eq' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>نسخ المعادلة</span>
            </button>
          </div>

          <div className={`p-3 rounded-lg ${currentTheme.inputBgClass} border border-amber-500/30 ${isLight ? 'text-amber-800' : 'text-amber-200'} font-mono text-sm sm:text-base text-center tracking-wider font-bold`}>
            {result.mathSolution.equation}
          </div>

          {result.mathSolution.steps && result.mathSolution.steps.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <span className={`text-[11px] font-semibold ${currentTheme.textMutedClass} uppercase tracking-wider block`}>
                خطوات الحل المنطقي بالتفصيل:
              </span>
              <div className={`space-y-1 text-xs ${currentTheme.textPrimaryClass}`}>
                {result.mathSolution.steps.map((step, idx) => (
                  <div key={idx} className={`flex items-start gap-2 ${currentTheme.cardBgClass} p-2 rounded-lg border ${currentTheme.borderClass}`}>
                    <span className={`w-5 h-5 rounded-full bg-amber-500/20 ${isLight ? 'text-amber-700' : 'text-amber-300'} text-[10px] font-bold flex items-center justify-center shrink-0`}>
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Final Answer Highlight */}
          <div className={`p-3 rounded-xl ${currentTheme.accentSoftBgClass} border ${currentTheme.accentBorderClass} flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-2">
              <CheckCircle className={`w-5 h-5 ${currentTheme.accentTextClass} shrink-0`} />
              <div>
                <span className={`text-[10px] uppercase font-bold ${currentTheme.accentTextClass} block`}>
                  الناتج والحل النهائي (Final Result)
                </span>
                <span className={`text-sm sm:text-base font-bold ${currentTheme.textPrimaryClass} font-mono`}>
                  {result.mathSolution.finalAnswer}
                </span>
              </div>
            </div>
            <button
              onClick={() => copyToClipboard(result.mathSolution!.finalAnswer, 'math-ans')}
              className={`px-2.5 py-1 text-xs ${currentTheme.accentClass} rounded-lg font-medium`}
            >
              {copiedKey === 'math-ans' ? 'تم النسخ' : 'نسخ الناتج'}
            </button>
          </div>
        </div>
      )}

      {/* 2. INVOICE & FINANCIALS BREAKDOWN */}
      {result.financials && (
        <div className={`p-4 rounded-xl border ${currentTheme.accentBorderClass} ${currentTheme.accentSoftBgClass} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${currentTheme.accentTextClass} flex items-center gap-1.5`}>
              <Receipt className="w-4 h-4" />
              <span>تفاصيل الفاتورة المالية والضريبية:</span>
            </span>
            {result.financials.invoiceNumber && (
              <span className={`text-xs font-mono px-2 py-0.5 rounded ${currentTheme.cardBgClass} border ${currentTheme.borderClass} ${currentTheme.textPrimaryClass}`}>
                رقم: {result.financials.invoiceNumber}
              </span>
            )}
          </div>

          {/* Key totals cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
              <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>الجهة / المتجر</span>
              <span className={`text-xs font-bold ${currentTheme.textPrimaryClass} truncate block mt-0.5`}>
                {result.financials.vendorName || 'غير محدد'}
              </span>
            </div>

            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
              <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>المبلغ قبل الضريبة</span>
              <span className={`text-xs font-bold ${currentTheme.textPrimaryClass} block mt-0.5 font-mono`}>
                {result.financials.subtotal || '-'} {result.financials.currency || ''}
              </span>
            </div>

            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
              <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>ضريبة القيمة المضافة</span>
              <span className={`text-xs font-bold ${isLight ? 'text-amber-700' : 'text-amber-300'} block mt-0.5 font-mono`}>
                {result.financials.tax || '-'} {result.financials.currency || ''}
              </span>
            </div>

            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.accentBorderClass}`}>
              <span className={`text-[10px] ${currentTheme.accentTextClass} font-bold block`}>الإجمالي الكلي المطلوب</span>
              <span className={`text-sm font-extrabold ${currentTheme.textPrimaryClass} block mt-0.5 font-mono`}>
                {result.financials.totalAmount || '-'} {result.financials.currency || ''}
              </span>
            </div>
          </div>

          {/* Line items table if available */}
          {result.financials.lineItems && result.financials.lineItems.length > 0 && (
            <div className={`overflow-x-auto rounded-lg border ${currentTheme.borderClass}`}>
              <table className="w-full text-xs text-right">
                <thead className={`${currentTheme.surfaceMutedClass} ${currentTheme.textMutedClass} text-[10px] uppercase`}>
                  <tr>
                    <th className="p-2">البند / الوصف</th>
                    <th className="p-2 text-center">الكمية</th>
                    <th className="p-2 text-left">المبلغ</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-black/10' : 'divide-white/10'} ${currentTheme.cardBgClass}`}>
                  {result.financials.lineItems.map((item, i) => (
                    <tr key={i}>
                      <td className={`p-2 font-medium ${currentTheme.textPrimaryClass}`}>{item.description}</td>
                      <td className={`p-2 text-center font-mono ${currentTheme.textMutedClass}`}>{item.quantity || 1}</td>
                      <td className={`p-2 text-left font-mono ${currentTheme.accentTextClass} font-bold`}>{item.amount || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. MEDICAL PRESCRIPTION & CLINICAL DATA */}
      {result.medicalData && (
        <div className={`p-4 rounded-xl border border-sky-500/40 ${isLight ? 'bg-sky-50/70' : 'bg-sky-500/10'} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isLight ? 'text-sky-700' : 'text-sky-300'} flex items-center gap-1.5`}>
              <Stethoscope className="w-4 h-4" />
              <span>البيانات الطبية والوصفة العلاجية:</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
              <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>اسم المريض</span>
              <span className={`text-xs font-bold ${currentTheme.textPrimaryClass} block mt-0.5`}>
                {result.medicalData.patientName || 'مريض معتمد'}
              </span>
            </div>
            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
              <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>الطبيب / العيادة</span>
              <span className={`text-xs font-bold ${currentTheme.textPrimaryClass} block mt-0.5`}>
                {result.medicalData.doctorName || 'استشاري معتمد'}
              </span>
            </div>
            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
              <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>التشخيص السريري</span>
              <span className={`text-xs font-bold ${isLight ? 'text-sky-700' : 'text-sky-300'} block mt-0.5`}>
                {result.medicalData.diagnosis || 'استشارة وفحص عام'}
              </span>
            </div>
          </div>

          {/* Medications list */}
          {result.medicalData.medications && result.medicalData.medications.length > 0 && (
            <div className="space-y-2">
              <span className={`text-[11px] font-semibold ${currentTheme.textMutedClass} block`}>الأدوية الموصوفة والجرعات:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.medicalData.medications.map((med, idx) => (
                  <div key={idx} className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border border-sky-500/30 space-y-1`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold ${currentTheme.textPrimaryClass}`}>{med.name}</span>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/20 ${isLight ? 'text-sky-700' : 'text-sky-300'} font-bold`}>
                        {med.dosage}
                      </span>
                    </div>
                    <p className={`text-[11px] ${currentTheme.accentTextClass} font-medium`}>التكرار: {med.frequency}</p>
                    {med.instructions && (
                      <p className={`text-[10px] ${currentTheme.textMutedClass}`}>{med.instructions}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.medicalData.recommendations && (
            <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass} text-xs ${currentTheme.textPrimaryClass}`}>
              <strong className={isLight ? 'text-sky-700' : 'text-sky-300'}>توصيات الطبيب: </strong>
              {result.medicalData.recommendations}
            </div>
          )}
        </div>
      )}

      {/* 4. ID CARD / PASSPORT DATA */}
      {result.idCardData && (
        <div className={`p-4 rounded-xl border border-cyan-500/40 ${isLight ? 'bg-cyan-50/70' : 'bg-cyan-500/10'} space-y-3`}>
          <span className={`text-xs font-bold ${isLight ? 'text-cyan-700' : 'text-cyan-300'} flex items-center gap-1.5`}>
            <CreditCard className="w-4 h-4" />
            <span>بيانات الوثيقة الرسمية / بطاقة الهوية:</span>
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {result.idCardData.fullName && (
              <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>الاسم الكامل</span>
                <span className={`text-xs font-bold ${currentTheme.textPrimaryClass} block mt-0.5`}>{result.idCardData.fullName}</span>
              </div>
            )}
            {result.idCardData.idNumber && (
              <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>رقم الهوية / الجواز</span>
                <span className={`text-xs font-mono font-bold ${currentTheme.accentTextClass} block mt-0.5 select-all`}>{result.idCardData.idNumber}</span>
              </div>
            )}
            {result.idCardData.nationality && (
              <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>الجنسية</span>
                <span className={`text-xs font-bold ${currentTheme.textPrimaryClass} block mt-0.5`}>{result.idCardData.nationality}</span>
              </div>
            )}
            {result.idCardData.birthDate && (
              <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>تاريخ الميلاد</span>
                <span className={`text-xs font-mono ${currentTheme.textPrimaryClass} block mt-0.5`}>{result.idCardData.birthDate}</span>
              </div>
            )}
            {result.idCardData.expiryDate && (
              <div className={`p-2.5 rounded-lg ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`text-[10px] ${currentTheme.textMutedClass} block`}>تاريخ الانتهاء</span>
                <span className={`text-xs font-mono ${isLight ? 'text-amber-700' : 'text-amber-300'} block mt-0.5`}>{result.idCardData.expiryDate}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. BUSINESS CARD & CONTACT EXPORT */}
      {result.contactData && (
        <div className={`p-4 rounded-xl border border-blue-500/40 ${isLight ? 'bg-blue-50/70' : 'bg-blue-500/10'} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isLight ? 'text-blue-700' : 'text-blue-300'} flex items-center gap-1.5`}>
              <UserCheck className="w-4 h-4" />
              <span>بطاقة العمل والاتصال:</span>
            </span>
            <button
              onClick={downloadVCard}
              className={`px-3 py-1 ${currentTheme.accentClass} rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>حفظ كجهة اتصال (vCard)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {result.contactData.fullName && (
              <div className={`p-2 rounded ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`${currentTheme.textMutedClass} text-[10px] block`}>الاسم:</span>
                <span className={`font-bold ${currentTheme.textPrimaryClass}`}>{result.contactData.fullName}</span>
              </div>
            )}
            {result.contactData.jobTitle && (
              <div className={`p-2 rounded ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`${currentTheme.textMutedClass} text-[10px] block`}>المسمى الوظيفي:</span>
                <span className={`font-medium ${isLight ? 'text-blue-700' : 'text-blue-300'}`}>{result.contactData.jobTitle}</span>
              </div>
            )}
            {result.contactData.company && (
              <div className={`p-2 rounded ${currentTheme.cardBgClass} border ${currentTheme.borderClass}`}>
                <span className={`${currentTheme.textMutedClass} text-[10px] block`}>الشركة / المؤسسة:</span>
                <span className={`font-medium ${currentTheme.textPrimaryClass}`}>{result.contactData.company}</span>
              </div>
            )}
            {result.contactData.phone && (
              <div className={`p-2 rounded ${currentTheme.cardBgClass} border ${currentTheme.borderClass} flex items-center justify-between`}>
                <div>
                  <span className={`${currentTheme.textMutedClass} text-[10px] block`}>رقم الهاتف:</span>
                  <a href={`tel:${result.contactData.phone}`} className={`font-mono ${currentTheme.accentTextClass} hover:underline`}>
                    {result.contactData.phone}
                  </a>
                </div>
                <button
                  onClick={() => copyToClipboard(result.contactData!.phone!, 'phone')}
                  className={`p-1 ${currentTheme.textMutedClass} hover:opacity-80`}
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
            )}
            {result.contactData.email && (
              <div className={`p-2 rounded ${currentTheme.cardBgClass} border ${currentTheme.borderClass} flex items-center justify-between`}>
                <div>
                  <span className={`${currentTheme.textMutedClass} text-[10px] block`}>البريد الإلكتروني:</span>
                  <a href={`mailto:${result.contactData.email}`} className="font-mono text-sky-500 hover:underline">
                    {result.contactData.email}
                  </a>
                </div>
                <button
                  onClick={() => copyToClipboard(result.contactData!.email!, 'email')}
                  className={`p-1 ${currentTheme.textMutedClass} hover:opacity-80`}
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Key Fields Grid (for all categories) */}
      {result.keyFields && result.keyFields.length > 0 && (
        <div className="space-y-2">
          <span className={`text-xs font-semibold ${currentTheme.textMutedClass} flex items-center gap-1.5`}>
            <Layers className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} />
            <span>البيانات والحقول المستخرجة:</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {result.keyFields.map((field, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                  field.highlight
                    ? `${currentTheme.accentBorderClass} ${currentTheme.accentSoftBgClass}`
                    : `${currentTheme.borderClass} ${currentTheme.surfaceMutedClass}`
                }`}
              >
                <div className="min-w-0">
                  <span className={`text-[10px] ${currentTheme.textMutedClass} block truncate`}>{field.label}</span>
                  <span className={`text-xs font-bold ${currentTheme.textPrimaryClass} truncate block mt-0.5`}>
                    {field.value}
                  </span>
                </div>
                <button
                  onClick={() => copyToClipboard(field.value, `field_${idx}`)}
                  className={`p-1.5 rounded-lg ${currentTheme.textMutedClass} ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'} shrink-0`}
                >
                  {copiedKey === `field_${idx}` ? (
                    <Check className={`w-3 h-3 ${currentTheme.accentTextClass}`} />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommended Action Items */}
      {result.actionItems && result.actionItems.length > 0 && (
        <div className={`p-3 rounded-xl ${subPanelMuted} border space-y-1.5`}>
          <span className={`text-[11px] font-semibold ${currentTheme.accentTextClass} flex items-center gap-1`}>
            <CheckCircle className="w-3.5 h-3.5" />
            <span>إجراءات مقترحة فورية:</span>
          </span>
          <div className="flex flex-wrap gap-2 pt-1">
            {result.actionItems.map((action, idx) => (
              <span
                key={idx}
                className={`text-xs px-2.5 py-1 rounded-lg ${currentTheme.surfaceMutedClass} ${currentTheme.textPrimaryClass} border ${currentTheme.borderClass}`}
              >
                ✓ {action}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Extracted Text & Translation Accordion */}
      <div className={`border-t ${currentTheme.borderClass} pt-3`}>
        <button
          onClick={() => setShowFullText(!showFullText)}
          className={`w-full flex items-center justify-between text-xs ${currentTheme.textMutedClass} hover:opacity-80 py-1`}
        >
          <span className="flex items-center gap-1.5">
            <FileText className={`w-3.5 h-3.5 ${currentTheme.accentTextClass}`} />
            <span>عرض النص المفرغ كاملاً والترجمة ({result.extractedText.length} حرف)</span>
          </span>
          {showFullText ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showFullText && (
          <div className="mt-2 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className={currentTheme.textMutedClass}>النص المستخرج:</span>
              <button
                onClick={() => copyToClipboard(result.extractedText, 'fulltext')}
                className={`${currentTheme.accentTextClass} hover:underline flex items-center gap-1`}
              >
                {copiedKey === 'fulltext' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>نسخ النص الكامل</span>
              </button>
            </div>
            <textarea
              readOnly
              rows={4}
              value={result.extractedText}
              className={`w-full p-3 rounded-xl ${currentTheme.inputBgClass} border ${currentTheme.borderClass} ${currentTheme.textPrimaryClass} font-mono text-xs resize-none`}
            />

            {result.translatedText && (
              <div className="space-y-1 pt-1">
                <span className="text-xs text-sky-500 flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  <span>الترجمة العربية:</span>
                </span>
                <div className={`p-3 rounded-xl ${isLight ? 'bg-sky-50/70' : 'bg-sky-500/10'} border border-sky-500/30 text-xs ${currentTheme.textPrimaryClass}`}>
                  {result.translatedText}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Conversion / Integration bar */}
      <div className={`pt-2 border-t ${currentTheme.borderClass} flex flex-wrap items-center justify-between gap-2.5`}>
        <button
          onClick={sendToAiCreator}
          className={`px-4 py-2 text-xs font-semibold rounded-lg ${currentTheme.accentClass} flex items-center gap-1.5 shadow-sm transition-all`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>توليد ملف PDF رسمي من هذه النتائج</span>
        </button>

        {onClose && (
          <button
            onClick={onClose}
            className={`text-xs ${currentTheme.textMutedClass} px-3 py-1.5 rounded-lg ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'}`}
          >
            إخفاء لوحة النتائج
          </button>
        )}
      </div>
    </div>
  );
};
