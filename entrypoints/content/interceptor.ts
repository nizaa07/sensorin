import { redactImageFile } from '@/src/engine/redact';
import { runDetectionRules } from '@/src/engine/rules/registry';
import { redactTextContent } from '@/src/engine/text-redact';
import { logger } from '@/src/shared/logger';
import type { SensorinPortClient } from '@/src/shared/messaging';
import { getValidatedSettings, settingsStorage } from '@/src/shared/storage';
import type {
  BoundingBox,
  DetectionFinding,
  EnforcementAction,
  ExtensionSettings,
} from '@/src/shared/types';
import { fileToSafeDataUrl } from './image-utils';
import {
  type InterceptedTarget,
  type InterceptSourceKind,
  isBypassedEvent,
  redispatchFiles,
  redispatchText,
} from './redispatch';
import {
  dismissOverlay,
  openConfirmModal,
  openStrictBlockModal,
  showErrorToast,
  showLowAlertToast,
  showScanningToast,
} from './ui/state';

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

function extractImageFiles(files: FileList | null | undefined): File[] {
  if (!files || files.length === 0) return [];
  const result: File[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files.item(i);
    if (f && isImageFile(f)) {
      result.push(f);
    }
  }
  return result;
}

function extractClipboardImageFiles(clipboard: DataTransfer | null): File[] {
  if (!clipboard) return [];
  const fromFiles = extractImageFiles(clipboard.files);
  if (fromFiles.length > 0) return fromFiles;

  const result: File[] = [];
  for (let i = 0; i < clipboard.items.length; i++) {
    const item = clipboard.items[i];
    if (item && item.kind === 'file' && item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) result.push(f);
    }
  }
  return result;
}

function getDeepActiveElement(): HTMLElement | null {
  let active: Element | null = document.activeElement;
  while (active && active.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active instanceof HTMLElement ? active : null;
}

function isDomainWhitelisted(hostname: string, whitelist: readonly string[]): boolean {
  const lower = hostname.toLowerCase();
  return whitelist.some((entry) => {
    const clean = entry.trim().toLowerCase();
    return clean.length > 0 && (lower === clean || lower.endsWith(`.${clean}`));
  });
}

export function startContentInterceptor(client: SensorinPortClient): () => void {
  let cachedSettings: ExtensionSettings | null = null;

  void getValidatedSettings().then((s) => {
    cachedSettings = s;
  });

  const unwatch = settingsStorage.watch((next) => {
    if (next) {
      cachedSettings = next;
    }
  });

  async function processIntercepted(
    intercepted: InterceptedTarget,
    imageFiles: readonly File[],
    allFiles: readonly File[],
    settings: ExtensionSettings,
  ): Promise<void> {
    const mode = settings.mode;
    const hostname = window.location.hostname;
    const pageUrl = window.location.href;

    if (mode === 'low') {
      for (const file of imageFiles) {
        try {
          const dataUrl = await fileToSafeDataUrl(file);
          const scanResult = await client.scanImage({
            imageDataUrl: dataUrl,
            fileName: file.name || 'screenshot.png',
            mimeType: file.type || 'image/png',
            detectSelfieKtp: settings.detectSelfieKtp,
          });
          if (scanResult.hasSensitiveData) {
            showLowAlertToast(file.name || 'screenshot.png', scanResult.findings);
            void client.recordEnforcement({
              contentType: 'image',
              rawImageDataUrl: dataUrl,
              findings: scanResult.findings,
              pageUrl,
              hostname,
              actionTaken: 'notified',
              mode,
              detectedAt: Date.now(),
            });
          }
        } catch (err) {
          logger.warn('Interceptor', 'Gagal memindai di mode low', {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
      return;
    }

    // Middle & Strict modes: block first, scan each image, then decide re-dispatch
    const processedFiles = new Map<File, File>();

    // Clone clipboard/input files into memory immediately so Chrome never revokes
    // the underlying blob while the user reviews the modal.
    const retainedFiles = new Map<File, File>();
    for (const f of imageFiles) {
      try {
        const buf = await f.arrayBuffer();
        retainedFiles.set(
          f,
          new File([buf], f.name || 'screenshot.png', {
            type: f.type || 'image/png',
            lastModified: f.lastModified || Date.now(),
          }),
        );
      } catch {
        retainedFiles.set(f, f);
      }
    }

    for (const origFile of imageFiles) {
      const file = retainedFiles.get(origFile) ?? origFile;
      const fileName = file.name || 'screenshot.png';
      showScanningToast(fileName);

      try {
        const dataUrl = await fileToSafeDataUrl(file);
        const scanResult = await client.scanImage({
          imageDataUrl: dataUrl,
          fileName,
          mimeType: file.type || 'image/png',
          detectSelfieKtp: settings.detectSelfieKtp,
        });

        if (!scanResult.hasSensitiveData) {
          processedFiles.set(origFile, file);
          continue;
        }

        const previewUrl = URL.createObjectURL(file);
        let actionTaken: EnforcementAction = 'blocked';

        const buildRedactedFile = async (): Promise<File> => {
          const boxes: BoundingBox[] = scanResult.findings
            .map((f) => f.bbox)
            .filter((b): b is BoundingBox => b !== undefined);
          if (settings.autoBlurFaces && scanResult.faces) {
            boxes.push(...scanResult.faces);
          }
          return redactImageFile(file, boxes);
        };

        if (mode === 'middle') {
          const decision = await openConfirmModal({
            contentType: 'image',
            fileName,
            previewUrl,
            detectedOrientation: scanResult.detectedOrientation,
            imageDimensions: scanResult.imageDimensions,
            findings: scanResult.findings,
          });

          if (decision === 'cancel') {
            void client.recordEnforcement({
              contentType: 'image',
              rawImageDataUrl: dataUrl,
              findings: scanResult.findings,
              pageUrl,
              hostname,
              actionTaken: 'blocked',
              mode,
              detectedAt: Date.now(),
            });
            return;
          }

          if (decision === 'redact') {
            const redacted = await buildRedactedFile();
            processedFiles.set(origFile, redacted);
            actionTaken = 'redacted';
          } else {
            processedFiles.set(origFile, file);
            actionTaken = 'bypassed';
          }
        } else {
          // Strict mode
          const decision = await openStrictBlockModal({
            contentType: 'image',
            fileName,
            previewUrl,
            detectedOrientation: scanResult.detectedOrientation,
            imageDimensions: scanResult.imageDimensions,
            findings: scanResult.findings,
            allowAutoBlur: settings.strictAllowAutoBlur,
          });

          if (decision === 'cancel' || !settings.strictAllowAutoBlur) {
            void client.recordEnforcement({
              contentType: 'image',
              rawImageDataUrl: dataUrl,
              findings: scanResult.findings,
              pageUrl,
              hostname,
              actionTaken: 'blocked',
              mode,
              detectedAt: Date.now(),
            });
            return;
          }

          const redacted = await buildRedactedFile();
          processedFiles.set(origFile, redacted);
          actionTaken = 'redacted';
        }

        void client.recordEnforcement({
          contentType: 'image',
          rawImageDataUrl: dataUrl,
          findings: scanResult.findings,
          pageUrl,
          hostname,
          actionTaken,
          mode,
          detectedAt: Date.now(),
        });
      } catch (err) {
        logger.error('Interceptor', 'Pemindaian gagal', err);
        const rawMsg = err instanceof Error ? err.message : String(err);
        const friendlyMsg = rawMsg.includes('Extension context invalidated')
          ? 'Ekstensi Sensorin baru dimuat ulang. Silakan refresh (F5) halaman ini untuk melanjutkan pemindaian.'
          : rawMsg || 'Terjadi kesalahan pemindaian lokal.';
        showErrorToast(friendlyMsg);
        return;
      }
    }

    dismissOverlay();

    // Rebuild full batch preserving any non-image files
    const finalBatch = allFiles.map((orig) => processedFiles.get(orig) ?? orig);
    redispatchFiles(intercepted, finalBatch);
  }

  function handleIntercept(
    kind: InterceptSourceKind,
    event: Event,
    target: EventTarget | null,
    imageFiles: readonly File[],
    allFiles: readonly File[],
  ): void {
    if (!target || imageFiles.length === 0) return;
    if (isBypassedEvent(event)) return;
    if (!chrome.runtime?.id) {
      // Old content script orphaned after extension reload; do not block page input.
      return;
    }

    const settings = cachedSettings;
    if (!settings || !settings.enabled) return;
    if (isDomainWhitelisted(window.location.hostname, settings.whitelistedDomains)) {
      return;
    }

    const deepActive = getDeepActiveElement();
    const rawEl = deepActive ?? (target instanceof HTMLElement ? target : null);
    const editableHost = rawEl
      ? rawEl.closest<HTMLElement>(
          'textarea, input, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]',
        ) ?? rawEl
      : null;

    if (settings.mode !== 'low') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (kind === 'file-input' && target instanceof HTMLInputElement) {
        // Clear current file selection until scan completes
        target.value = '';
      }
    }

    void processIntercepted(
      { kind, target, editableHost, originalFiles: allFiles },
      imageFiles,
      allFiles,
      settings,
    );
  }

  const MAX_TEXT_SCAN_CHARS = 200_000;

  async function processTextPaste(
    rawText: string,
    findings: readonly DetectionFinding[],
    target: EventTarget,
    editableHost: HTMLElement | null,
    settings: ExtensionSettings,
  ): Promise<void> {
    const mode = settings.mode;
    const hostname = window.location.hostname;
    const pageUrl = window.location.href;
    const maskedPreview = redactTextContent(
      rawText.slice(0, 1500),
      findings,
    );

    const mutableFindings = [...findings];

    if (mode === 'low') {
      showLowAlertToast('Teks Clipboard', mutableFindings);
      void client.recordEnforcement({
        contentType: 'text',
        redactedTextPreview: maskedPreview,
        findings: mutableFindings,
        pageUrl,
        hostname,
        actionTaken: 'notified',
        mode,
        detectedAt: Date.now(),
      });
      return;
    }

    let actionTaken: EnforcementAction = 'blocked';
    let textToSend: string | null = null;

    if (mode === 'middle') {
      const decision = await openConfirmModal({
        contentType: 'text',
        fileName: 'Teks Clipboard',
        textPreview: maskedPreview,
        imageDimensions: { width: 0, height: 0 },
        findings: mutableFindings,
      });

      if (decision === 'cancel') {
        void client.recordEnforcement({
          contentType: 'text',
          redactedTextPreview: maskedPreview,
          findings: mutableFindings,
          pageUrl,
          hostname,
          actionTaken: 'blocked',
          mode,
          detectedAt: Date.now(),
        });
        return;
      }

      if (decision === 'redact') {
        textToSend = redactTextContent(rawText, mutableFindings);
        actionTaken = 'redacted';
      } else {
        textToSend = rawText;
        actionTaken = 'bypassed';
      }
    } else {
      const decision = await openStrictBlockModal({
        contentType: 'text',
        fileName: 'Teks Clipboard',
        textPreview: maskedPreview,
        imageDimensions: { width: 0, height: 0 },
        findings: mutableFindings,
        allowAutoBlur: settings.strictAllowAutoBlur,
      });

      if (decision === 'cancel' || !settings.strictAllowAutoBlur) {
        void client.recordEnforcement({
          contentType: 'text',
          redactedTextPreview: maskedPreview,
          findings: mutableFindings,
          pageUrl,
          hostname,
          actionTaken: 'blocked',
          mode,
          detectedAt: Date.now(),
        });
        return;
      }

      textToSend = redactTextContent(rawText, mutableFindings);
      actionTaken = 'redacted';
    }

    void client.recordEnforcement({
      contentType: 'text',
      redactedTextPreview: maskedPreview,
      findings: mutableFindings,
      pageUrl,
      hostname,
      actionTaken,
      mode,
      detectedAt: Date.now(),
    });

    if (textToSend !== null) {
      redispatchText(target, editableHost, textToSend);
    }
  }

  const onPaste = (event: ClipboardEvent): void => {
    const images = extractClipboardImageFiles(event.clipboardData);
    if (images.length > 0) {
      const allFiles =
        event.clipboardData?.files && event.clipboardData.files.length > 0
          ? Array.from(event.clipboardData.files)
          : images;
      handleIntercept('paste', event, event.target, images, allFiles);
      return;
    }

    if (isBypassedEvent(event) || !chrome.runtime?.id) return;
    const settings = cachedSettings;
    if (!settings || !settings.enabled || !settings.scanTextPaste) return;
    if (isDomainWhitelisted(window.location.hostname, settings.whitelistedDomains)) {
      return;
    }

    const rawText = event.clipboardData?.getData('text/plain') ?? '';
    if (rawText.trim().length < 4) return;

    const scanSlice = rawText.slice(0, MAX_TEXT_SCAN_CHARS);
    const findings = runDetectionRules(
      {
        fullText: scanSlice,
        words: [],
        qrDetections: [],
        scaleX: 1,
        scaleY: 1,
      },
      settings.enabledCategories,
    );

    if (findings.length === 0) return;

    const target = event.target;
    if (!target) return;

    const deepActive = getDeepActiveElement();
    const rawEl = deepActive ?? (target instanceof HTMLElement ? target : null);
    const editableHost = rawEl
      ? rawEl.closest<HTMLElement>(
          'textarea, input, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]',
        ) ?? rawEl
      : null;

    if (settings.mode !== 'low') {
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    void processTextPaste(rawText, findings, target, editableHost, settings);
  };

  const onDrop = (event: DragEvent): void => {
    const images = extractImageFiles(event.dataTransfer?.files);
    if (images.length === 0) return;
    const allFiles = event.dataTransfer?.files
      ? Array.from(event.dataTransfer.files)
      : images;
    handleIntercept('drop', event, event.target, images, allFiles);
  };

  const onChange = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'file') return;
    const images = extractImageFiles(target.files);
    if (images.length === 0) return;
    const allFiles = target.files ? Array.from(target.files) : images;
    handleIntercept('file-input', event, target, images, allFiles);
  };

  document.addEventListener('paste', onPaste, true);
  document.addEventListener('drop', onDrop, true);
  document.addEventListener('change', onChange, true);

  return () => {
    unwatch();
    document.removeEventListener('paste', onPaste, true);
    document.removeEventListener('drop', onDrop, true);
    document.removeEventListener('change', onChange, true);
  };
}
