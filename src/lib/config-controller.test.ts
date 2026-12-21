import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { FeedError } from './bsky-client';
import { createConfigController } from './config-controller';
import type { ConfigStore } from './config-store';
import type { ExtensionConfig } from './types';

/**
 * builds the config form markup the controller binds to
 *
 * @returns {HTMLFormElement} a detached form with the expected ids
 */
function buildForm(): HTMLFormElement {
  const form = document.createElement('form');
  form.innerHTML = `
    <input id="bluesky-handle" />
    <input id="show-reposts" type="checkbox" checked />
    <button id="test-config" type="button">Preview</button>
    <button id="save-config" type="submit">Save</button>
    <p id="config-status" hidden></p>
    <div id="preview"></div>`;
  document.body.replaceChildren(form);
  return form;
}

/**
 * builds an in-memory config store
 *
 * @param {ExtensionConfig | null} initial - config returned by load()
 * @returns {ConfigStore & { save: Mock<(config: ExtensionConfig) => void> }} the store stub
 */
function memoryStore(initial: ExtensionConfig | null = null): ConfigStore & { save: Mock<(config: ExtensionConfig) => void> } {
  return { load: () => initial, save: vi.fn<(config: ExtensionConfig) => void>(), subscribe: vi.fn() };
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let form: HTMLFormElement;

beforeEach(() => {
  form = buildForm();
});

describe('createConfigController', () => {
  it('prefills the form from the stored config', () => {
    createConfigController({ form, store: memoryStore({ blueskyHandle: 'alice.bsky.social', showReposts: false }), fetchFeed: vi.fn() });
    expect($<HTMLInputElement>('bluesky-handle').value).toBe('alice.bsky.social');
    expect($<HTMLInputElement>('show-reposts').checked).toBe(false);
  });

  it('disables both buttons until the input holds a valid handle', () => {
    createConfigController({ form, store: memoryStore(), fetchFeed: vi.fn() });
    const input = $<HTMLInputElement>('bluesky-handle');
    expect($<HTMLButtonElement>('save-config').disabled).toBe(true);
    input.value = 'bad..';
    input.dispatchEvent(new Event('input'));
    expect($<HTMLButtonElement>('save-config').disabled).toBe(true);
    input.value = '@alice';
    input.dispatchEvent(new Event('input'));
    expect($<HTMLButtonElement>('save-config').disabled).toBe(false);
    expect($<HTMLButtonElement>('test-config').disabled).toBe(false);
  });

  it('saves the normalized handle on submit and confirms', () => {
    const store = memoryStore();
    createConfigController({ form, store, fetchFeed: vi.fn() });
    $<HTMLInputElement>('bluesky-handle').value = '@Alice';
    $<HTMLInputElement>('show-reposts').checked = false;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(store.save).toHaveBeenCalledWith({ blueskyHandle: 'alice.bsky.social', showReposts: false });
    expect($<HTMLInputElement>('bluesky-handle').value).toBe('alice.bsky.social');
    expect($('config-status').textContent).toMatch(/saved/i);
  });

  it('refuses to save an invalid handle', () => {
    const store = memoryStore();
    createConfigController({ form, store, fetchFeed: vi.fn() });
    $<HTMLInputElement>('bluesky-handle').value = 'bad..handle';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(store.save).not.toHaveBeenCalled();
    expect($('config-status').classList.contains('error')).toBe(true);
  });

  it('previews the feed into the preview area', async () => {
    const fetchFeed = vi.fn().mockResolvedValue([
      {
        uri: 'at://1',
        url: 'https://bsky.app/profile/x/post/1',
        text: 'preview me',
        createdAt: '2026-12-14T11:00:00Z',
        author: { handle: 'alice.bsky.social', displayName: 'Alice', avatar: null },
        repostedBy: null,
        images: [],
        linkCard: null,
        counts: { likes: 0, reposts: 0, replies: 0 },
      },
    ]);
    const controller = createConfigController({ form, store: memoryStore(), fetchFeed });
    $<HTMLInputElement>('bluesky-handle').value = 'alice';
    await controller.preview();
    expect(fetchFeed).toHaveBeenCalledWith('alice.bsky.social');
    expect($('preview').textContent).toContain('preview me');
  });

  it('shows the mapped error when the preview fails', async () => {
    const fetchFeed = vi.fn().mockRejectedValue(new FeedError('not-found', 'x'));
    const controller = createConfigController({ form, store: memoryStore(), fetchFeed });
    $<HTMLInputElement>('bluesky-handle').value = 'ghost';
    await controller.preview();
    expect($('config-status').textContent).toMatch(/account/i);
  });
});
