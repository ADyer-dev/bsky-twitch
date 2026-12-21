// broadcaster config form: validation, preview and save

import { FeedError } from './bsky-client';
import type { ConfigStore } from './config-store';
import { messageFor } from './error-messages';
import { isValidHandle, normalizeHandle } from './handle';
import { renderFeed } from './render-feed';
import { setStatus } from './status';
import type { FeedPost } from './types';

/** dependencies for createConfigController */
export interface ConfigDeps {
  /** form containing #bluesky-handle, #show-reposts, #test-config, #save-config, #config-status, #preview */
  form: HTMLFormElement;
  store: ConfigStore;
  fetchFeed: (handle: string) => Promise<FeedPost[]>;
}

/** the config page's public api */
export interface ConfigController {
  /** fetches the typed handle's feed into the preview area */
  preview(): Promise<void>;
}

const PREVIEW_POSTS = 3;

/**
 * finds a required element inside the form
 *
 * @param {HTMLFormElement} form - the config form
 * @param {string} id - element id without "#"
 * @returns {T} the element
 * @throws {Error} when the markup is missing the element, which is a build defect
 */
function required<T extends HTMLElement>(form: HTMLFormElement, id: string): T {
  const node = form.querySelector<T>(`#${id}`);
  if (node === null) throw new Error(`config form is missing #${id}`);
  return node;
}

/**
 * wires the config form to the store and feed fetcher
 *
 * @param {ConfigDeps} deps - the form, store and fetcher
 * @returns {ConfigController} the controller
 * @throws {Error} when required form elements are missing
 * @example
 * createConfigController({ form, store, fetchFeed: (h) => fetchAuthorFeed(h) });
 */
export function createConfigController(deps: ConfigDeps): ConfigController {
  const { form, store, fetchFeed } = deps;
  const handleInput = required<HTMLInputElement>(form, 'bluesky-handle');
  const repostsInput = required<HTMLInputElement>(form, 'show-reposts');
  const testButton = required<HTMLButtonElement>(form, 'test-config');
  const saveButton = required<HTMLButtonElement>(form, 'save-config');
  const statusEl = required<HTMLElement>(form, 'config-status');
  const previewEl = required<HTMLElement>(form, 'preview');

  /**
   * reads the normalized handle and whether it is valid
   *
   * @returns {{ handle: string, valid: boolean }} current input state
   */
  const current = (): { handle: string; valid: boolean } => {
    const handle = normalizeHandle(handleInput.value);
    return { handle, valid: isValidHandle(handle) };
  };

  /** enables the buttons only while the input holds a valid handle */
  const syncButtons = (): void => {
    const { valid } = current();
    saveButton.disabled = !valid;
    testButton.disabled = !valid;
  };

  const existing = store.load();
  if (existing !== null) {
    handleInput.value = existing.blueskyHandle;
    repostsInput.checked = existing.showReposts;
  }
  syncButtons();

  /**
   * renders a preview of the typed handle's feed
   *
   * @returns {Promise<void>} resolves when the preview or error is shown
   */
  async function preview(): Promise<void> {
    const { handle, valid } = current();
    if (!valid) {
      setStatus(statusEl, messageFor('invalid-handle'), 'error');
      return;
    }
    setStatus(statusEl, `Loading posts for @${handle}...`, 'info');
    try {
      const posts = await fetchFeed(handle);
      const visible = repostsInput.checked ? posts : posts.filter((p) => p.repostedBy === null);
      renderFeed(previewEl, visible, { maxPosts: PREVIEW_POSTS });
      setStatus(statusEl, `Found posts for @${handle}. This is what viewers will see.`, 'success');
    } catch (error) {
      previewEl.replaceChildren();
      setStatus(statusEl, messageFor(error instanceof FeedError ? error.kind : 'invalid-response'), 'error');
    }
  }

  handleInput.addEventListener('input', syncButtons);
  testButton.addEventListener('click', () => void preview());
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { handle, valid } = current();
    if (!valid) {
      setStatus(statusEl, messageFor('invalid-handle'), 'error');
      return;
    }
    store.save({ blueskyHandle: handle, showReposts: repostsInput.checked });
    handleInput.value = handle;
    setStatus(statusEl, `Saved. The panel now shows posts from @${handle}.`, 'success');
  });

  return { preview };
}
