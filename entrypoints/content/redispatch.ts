export type InterceptSourceKind = 'paste' | 'drop' | 'file-input';

export interface InterceptedTarget {
  readonly kind: InterceptSourceKind;
  readonly target: EventTarget;
  readonly editableHost?: HTMLElement | null;
  readonly originalFiles: readonly File[];
}

/**
 * Bypass guard sets to prevent infinite interception loops
 * when Sensorin programmatically re-dispatches clean or redacted files.
 */
const bypassedEvents = new WeakSet<Event>();
const bypassedInputs = new WeakSet<HTMLInputElement>();

export function isBypassedEvent(event: Event): boolean {
  if (bypassedEvents.has(event)) {
    return true;
  }
  if (
    event.type === 'change' &&
    event.target instanceof HTMLInputElement &&
    bypassedInputs.has(event.target)
  ) {
    return true;
  }
  return false;
}

/**
 * Re-dispatches a list of Files back to the original webpage target
 * using DataTransfer so React/Vue/ProseMirror/native inputs receive them cleanly.
 */
export function redispatchFiles(
  intercepted: InterceptedTarget,
  filesToSend: readonly File[],
): void {
  const dt = new DataTransfer();
  for (const file of filesToSend) {
    dt.items.add(file);
  }

  const target = intercepted.target;

  if (intercepted.kind === 'paste') {
    const candidate =
      intercepted.editableHost && intercepted.editableHost.isConnected
        ? intercepted.editableHost
        : target instanceof HTMLElement && target.isConnected
          ? target
          : document.activeElement instanceof HTMLElement
            ? document.activeElement
            : target;

    const focusHost =
      candidate instanceof HTMLElement
        ? candidate.closest<HTMLElement>(
            'textarea, input, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]',
          ) ?? candidate
        : null;

    if (focusHost) {
      focusHost.focus({ preventScroll: true });
    }

    const dispatchTarget = focusHost ?? candidate;

    // Wait one animation frame so editors re-attach focus/selection state after modal closes
    requestAnimationFrame(() => {
      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
        composed: true,
      });
      bypassedEvents.add(pasteEvent);
      const notCanceled = dispatchTarget.dispatchEvent(pasteEvent);

      if (notCanceled && dispatchTarget instanceof HTMLElement) {
        const beforeInput = new InputEvent('beforeinput', {
          inputType: 'insertFromPaste',
          dataTransfer: dt,
          bubbles: true,
          cancelable: true,
          composed: true,
        });
        bypassedEvents.add(beforeInput);
        const beforeNotCanceled = dispatchTarget.dispatchEvent(beforeInput);

        if (beforeNotCanceled) {
          const dropFallback = new DragEvent('drop', {
            dataTransfer: dt,
            bubbles: true,
            cancelable: true,
            composed: true,
          });
          bypassedEvents.add(dropFallback);
          dispatchTarget.dispatchEvent(dropFallback);
        }
      }
    });
    return;
  }

  if (intercepted.kind === 'drop') {
    const dropEvent = new DragEvent('drop', {
      dataTransfer: dt,
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    bypassedEvents.add(dropEvent);
    target.dispatchEvent(dropEvent);
    return;
  }

  if (
    intercepted.kind === 'file-input' &&
    target instanceof HTMLInputElement
  ) {
    bypassedInputs.add(target);
    try {
      target.files = dt.files;

      const inputEvent = new Event('input', { bubbles: true, composed: true });
      bypassedEvents.add(inputEvent);
      target.dispatchEvent(inputEvent);

      const changeEvent = new Event('change', { bubbles: true, composed: true });
      bypassedEvents.add(changeEvent);
      target.dispatchEvent(changeEvent);
    } finally {
      queueMicrotask(() => {
        bypassedInputs.delete(target);
      });
    }
  }
}

/**
 * Re-dispatches plain text (original or redacted) back into <textarea>,
 * <input>, or contenteditable SPA editors without triggering paste loops.
 */
export function redispatchText(
  target: EventTarget,
  editableHost: HTMLElement | null | undefined,
  textToInsert: string,
): void {
  const candidate =
    editableHost && editableHost.isConnected
      ? editableHost
      : target instanceof HTMLElement && target.isConnected
        ? target
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

  if (!candidate) return;

  const focusHost =
    candidate.closest<HTMLElement>(
      'textarea, input, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]',
    ) ?? candidate;

  focusHost.focus({ preventScroll: true });

  if (
    focusHost instanceof HTMLTextAreaElement ||
    focusHost instanceof HTMLInputElement
  ) {
    const start = focusHost.selectionStart ?? focusHost.value.length;
    const end = focusHost.selectionEnd ?? focusHost.value.length;
    focusHost.setRangeText(textToInsert, start, end, 'end');

    const inputEvt = new InputEvent('input', {
      inputType: 'insertFromPaste',
      data: textToInsert,
      bubbles: true,
      composed: true,
    });
    bypassedEvents.add(inputEvt);
    focusHost.dispatchEvent(inputEvt);

    const changeEvt = new Event('change', { bubbles: true, composed: true });
    bypassedEvents.add(changeEvt);
    focusHost.dispatchEvent(changeEvt);
    return;
  }

  requestAnimationFrame(() => {
    const dt = new DataTransfer();
    dt.setData('text/plain', textToInsert);

    const pasteEvent = new ClipboardEvent('paste', {
      clipboardData: dt,
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    bypassedEvents.add(pasteEvent);
    const notCanceled = focusHost.dispatchEvent(pasteEvent);

    if (notCanceled) {
      const beforeInput = new InputEvent('beforeinput', {
        inputType: 'insertFromPaste',
        data: textToInsert,
        dataTransfer: dt,
        bubbles: true,
        cancelable: true,
        composed: true,
      });
      bypassedEvents.add(beforeInput);
      const beforeNotCanceled = focusHost.dispatchEvent(beforeInput);

      if (beforeNotCanceled) {
        document.execCommand('insertText', false, textToInsert);
      }
    }
  });
}
