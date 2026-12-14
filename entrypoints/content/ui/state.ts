import { reactive } from 'vue';
import type { DetectionFinding, ImageDimensions } from '@/src/shared/types';

export type ModalDecision = 'cancel' | 'redact' | 'bypass';

export type OverlayView =
  | { kind: 'idle' }
  | { kind: 'scanning'; fileName: string }
  | { kind: 'error'; message: string }
  | {
      kind: 'low-alert';
      fileName: string;
      findings: readonly DetectionFinding[];
    }
  | {
      kind: 'confirm';
      contentType: 'image' | 'text';
      fileName: string;
      previewUrl?: string;
      textPreview?: string;
      detectedOrientation?: number;
      imageDimensions: ImageDimensions;
      findings: readonly DetectionFinding[];
      resolve: (decision: ModalDecision) => void;
    }
  | {
      kind: 'strict-block';
      contentType: 'image' | 'text';
      fileName: string;
      previewUrl?: string;
      textPreview?: string;
      detectedOrientation?: number;
      imageDimensions: ImageDimensions;
      findings: readonly DetectionFinding[];
      allowAutoBlur: boolean;
      resolve: (decision: 'cancel' | 'redact') => void;
    };

export const overlayState = reactive<{ view: OverlayView }>({
  view: { kind: 'idle' },
});

let lowAlertTimer: ReturnType<typeof setTimeout> | null = null;

function revokeIfPreview(view: OverlayView): void {
  if (
    (view.kind === 'confirm' || view.kind === 'strict-block') &&
    view.previewUrl
  ) {
    URL.revokeObjectURL(view.previewUrl);
  }
}

export function showScanningToast(fileName: string): void {
  revokeIfPreview(overlayState.view);
  overlayState.view = { kind: 'scanning', fileName };
}

export function showErrorToast(message: string): void {
  if (lowAlertTimer) {
    clearTimeout(lowAlertTimer);
    lowAlertTimer = null;
  }
  revokeIfPreview(overlayState.view);
  overlayState.view = { kind: 'error', message };
  lowAlertTimer = setTimeout(() => {
    if (overlayState.view.kind === 'error') {
      overlayState.view = { kind: 'idle' };
    }
  }, 6000);
}

export function showLowAlertToast(
  fileName: string,
  findings: readonly DetectionFinding[],
): void {
  if (lowAlertTimer) {
    clearTimeout(lowAlertTimer);
    lowAlertTimer = null;
  }
  revokeIfPreview(overlayState.view);
  overlayState.view = { kind: 'low-alert', fileName, findings };
  lowAlertTimer = setTimeout(() => {
    if (overlayState.view.kind === 'low-alert') {
      overlayState.view = { kind: 'idle' };
    }
  }, 8000);
}

export function openConfirmModal(params: {
  contentType?: 'image' | 'text';
  fileName: string;
  previewUrl?: string;
  textPreview?: string;
  detectedOrientation?: number;
  imageDimensions: ImageDimensions;
  findings: readonly DetectionFinding[];
}): Promise<ModalDecision> {
  revokeIfPreview(overlayState.view);
  return new Promise((resolve) => {
    overlayState.view = {
      kind: 'confirm',
      contentType: params.contentType ?? 'image',
      ...params,
      resolve: (decision) => {
        if (params.previewUrl) URL.revokeObjectURL(params.previewUrl);
        overlayState.view = { kind: 'idle' };
        resolve(decision);
      },
    };
  });
}

export function openStrictBlockModal(params: {
  contentType?: 'image' | 'text';
  fileName: string;
  previewUrl?: string;
  textPreview?: string;
  detectedOrientation?: number;
  imageDimensions: ImageDimensions;
  findings: readonly DetectionFinding[];
  allowAutoBlur: boolean;
}): Promise<'cancel' | 'redact'> {
  revokeIfPreview(overlayState.view);
  return new Promise((resolve) => {
    overlayState.view = {
      kind: 'strict-block',
      contentType: params.contentType ?? 'image',
      ...params,
      resolve: (decision) => {
        if (params.previewUrl) URL.revokeObjectURL(params.previewUrl);
        overlayState.view = { kind: 'idle' };
        resolve(decision);
      },
    };
  });
}

export function dismissOverlay(): void {
  if (lowAlertTimer) {
    clearTimeout(lowAlertTimer);
    lowAlertTimer = null;
  }
  const current = overlayState.view;
  if (current.kind === 'confirm' || current.kind === 'strict-block') {
    current.resolve('cancel');
    return;
  }
  overlayState.view = { kind: 'idle' };
}
