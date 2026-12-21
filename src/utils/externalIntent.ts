import { IncomingExternalPayload, QrScanResult } from '../types';
import { readFileAsDataUrl, scanQrFromImage } from './imageProcessing';

const SHARE_CACHE_NAME = 'docuscan-shared-intake';
const SHARE_META_KEY = '/__docuscan_shared_meta__';

interface AndroidBridgePayload {
  kind?: 'files' | 'text';
  files?: Array<{
    name?: string;
    mimeType?: string;
    size?: number;
    base64?: string;
  }>;
  text?: string;
  title?: string;
  url?: string;
}

interface LaunchParamsLike {
  files?: Array<{
    getFile: () => Promise<File>;
  }>;
}

declare global {
  interface Window {
    DocuScanIntentBridge?: {
      consumePendingIntent?: () => string | null;
    };
    launchQueue?: {
      setConsumer: (consumer: (launchParams: LaunchParamsLike) => void | Promise<void>) => void;
    };
  }
}

export const detectQrType = (data: string): QrScanResult['type'] => {
  const trimmed = data.trim();
  if (/^https?:\/\//i.test(trimmed)) return 'url';
  if (/^WIFI:/i.test(trimmed)) return 'wifi';
  if (/^mailto:/i.test(trimmed)) return 'email';
  if (/^tel:/i.test(trimmed)) return 'phone';
  return 'text';
};

export const isSafeExternalUrl = (raw: string): boolean => {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    );
  } catch {
    return false;
  }
};

export const isPdfFile = (file: File): boolean => {
  const lower = file.name.toLowerCase();
  return file.type === 'application/pdf' || lower.endsWith('.pdf');
};

export const isImageFile = (file: File): boolean => {
  const lower = file.name.toLowerCase();
  return (
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(lower)
  );
};

export const isOfficeOrTextFile = (file: File): boolean => {
  const lower = file.name.toLowerCase();
  return (
    /\.(doc|docx|xls|xlsx|ppt|pptx|csv|txt|hwp)$/i.test(lower) ||
    file.type.startsWith('text/') ||
    file.type.includes('word') ||
    file.type.includes('sheet') ||
    file.type.includes('excel') ||
    file.type.includes('presentation') ||
    file.type.includes('powerpoint')
  );
};

const base64ToFile = (base64: string, name: string, mimeType: string): File => {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], name || 'external_file', {
    type: mimeType || 'application/octet-stream',
  });
};

export const buildExternalPayload = async (input: {
  source: IncomingExternalPayload['source'];
  files?: File[];
  text?: string;
  url?: string;
  title?: string;
}): Promise<IncomingExternalPayload | null> => {
  const files = input.files || [];
  const rawText = (input.url || input.text || '').trim();

  if (files.length === 0 && !rawText) {
    return null;
  }

  let detectedQr: QrScanResult | null = null;
  let primaryKind: IncomingExternalPayload['primaryKind'] = 'mixed';

  if (files.length > 0) {
    const pdfCount = files.filter(isPdfFile).length;
    const imgFiles = files.filter(isImageFile);
    const officeCount = files.filter(isOfficeOrTextFile).length;

    // Inspect first image for QR codes automatically
    if (imgFiles.length > 0) {
      try {
        const dataUrl = await readFileAsDataUrl(imgFiles[0]);
        const foundQr = await scanQrFromImage(dataUrl);
        if (foundQr) {
          detectedQr = foundQr;
        }
      } catch {
        // Ignore scan error and treat as normal image
      }
    }

    if (pdfCount === files.length) {
      primaryKind = 'pdf';
    } else if (officeCount === files.length) {
      primaryKind = 'office';
    } else if (imgFiles.length === files.length) {
      primaryKind = detectedQr ? 'qr-image' : 'image';
    } else {
      primaryKind = 'mixed';
    }
  } else if (rawText) {
    detectedQr = {
      data: rawText,
      type: detectQrType(rawText),
      timestamp: Date.now(),
    };
    primaryKind = 'qr-text';
  }

  return {
    id: `ext_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    source: input.source,
    files,
    text: input.text?.trim() || undefined,
    url: input.url?.trim() || undefined,
    title: input.title?.trim() || undefined,
    detectedQr,
    primaryKind,
  };
};

export const consumeAndroidPendingIntent = async (): Promise<IncomingExternalPayload | null> => {
  try {
    const raw = window.DocuScanIntentBridge?.consumePendingIntent?.();
    if (!raw) return null;

    const parsed = JSON.parse(raw) as AndroidBridgePayload;
    const files: File[] = [];

    if (Array.isArray(parsed.files)) {
      for (const f of parsed.files) {
        if (f?.base64) {
          files.push(
            base64ToFile(
              f.base64,
              f.name || 'external_file',
              f.mimeType || 'application/octet-stream'
            )
          );
        }
      }
    }

    return buildExternalPayload({
      source: 'android',
      files,
      text: parsed.text,
      url: parsed.url,
      title: parsed.title,
    });
  } catch {
    return null;
  }
};

export const consumeSharedTargetCache = async (): Promise<IncomingExternalPayload | null> => {
  if (typeof caches === 'undefined') return null;

  try {
    const cache = await caches.open(SHARE_CACHE_NAME);
    const metaRes = await cache.match(SHARE_META_KEY);
    if (!metaRes) return null;

    const meta = (await metaRes.json()) as {
      title?: string;
      text?: string;
      url?: string;
      files?: Array<{ key: string; name: string; type: string; size: number }>;
    };

    const files: File[] = [];
    for (const desc of meta.files || []) {
      const fileRes = await cache.match(desc.key);
      if (fileRes) {
        const blob = await fileRes.blob();
        const decodedName = decodeURIComponent(desc.name || 'shared_file');
        files.push(
          new File([blob], decodedName, {
            type: desc.type || blob.type || 'application/octet-stream',
          })
        );
      }
    }

    // Clear handoff cache immediately so reloads do not re-trigger
    const keys = await cache.keys();
    await Promise.all(keys.map((k) => cache.delete(k)));

    return buildExternalPayload({
      source: 'share-target',
      files,
      text: meta.text,
      url: meta.url,
      title: meta.title,
    });
  } catch {
    return null;
  }
};

export const consumeUrlQueryIntent = async (): Promise<IncomingExternalPayload | null> => {
  try {
    const params = new URLSearchParams(window.location.search);
    const qrParam = params.get('qr') || '';
    const urlParam = params.get('url') || '';
    const textParam = params.get('text') || '';
    const titleParam = params.get('title') || '';
    const externalFlag = params.get('external') || '';

    const hasIntentData = Boolean(qrParam || urlParam || textParam);
    const shouldStrip = hasIntentData || Boolean(externalFlag);

    if (shouldStrip) {
      const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
      window.history.replaceState({}, document.title, cleanUrl);
    }

    if (!hasIntentData) return null;

    return buildExternalPayload({
      source: 'url',
      text: qrParam || textParam || undefined,
      url: urlParam || undefined,
      title: titleParam || undefined,
    });
  } catch {
    return null;
  }
};

export const registerLaunchQueueHandler = (
  onPayload: (payload: IncomingExternalPayload) => void
) => {
  if (typeof window === 'undefined' || !window.launchQueue?.setConsumer) {
    return;
  }

  window.launchQueue.setConsumer(async (launchParams) => {
    if (!launchParams?.files || launchParams.files.length === 0) return;

    const files: File[] = [];
    for (const handle of launchParams.files) {
      try {
        const file = await handle.getFile();
        files.push(file);
      } catch {
        // Skip unreadable handle
      }
    }

    const payload = await buildExternalPayload({
      source: 'launch-queue',
      files,
    });

    if (payload) {
      onPayload(payload);
    }
  });
};
