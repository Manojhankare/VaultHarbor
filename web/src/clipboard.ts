const CLEAR_AFTER_MS = 30_000;

let generation = 0;
let clearTimer: number | undefined;

/** Overwrite the clipboard later. A newer password or recovery-key copy replaces the timer. */
export function scheduleClipboardOverwrite(): void {
  const id = ++generation;
  window.clearTimeout(clearTimer);
  clearTimer = window.setTimeout(() => {
    if (id !== generation) return;
    void navigator.clipboard.writeText("").catch(() => {
      // A timer often cannot write the clipboard. The copy itself already succeeded.
    });
  }, CLEAR_AFTER_MS);
}
