// shared status-line helper for the panel and config pages

/** visual tone of a status message; maps to a css class */
export type StatusTone = 'info' | 'success' | 'error';

/**
 * shows a message in a status element, or hides it when message is null
 *
 * @param {HTMLElement} target - the status element (should carry role="status")
 * @param {string | null} message - text to show; null hides the element
 * @param {StatusTone} tone - styling tone
 * @example
 * setStatus(statusEl, 'Saved.', 'success');
 */
export function setStatus(target: HTMLElement, message: string | null, tone: StatusTone = 'info'): void {
  target.hidden = message === null;
  target.textContent = message ?? '';
  target.className = `status ${tone}`;
}
