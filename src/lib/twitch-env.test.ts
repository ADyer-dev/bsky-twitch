import { describe, expect, it } from 'vitest';
import { getTwitchExt, syncTwitchTheme } from './twitch-env';
import type { TwitchExt } from './twitch-types';

const ext = { onAuthorized: () => undefined } as unknown as TwitchExt;

describe('getTwitchExt', () => {
  it('returns the helper when twitch launched the page (anchor + platform params)', () => {
    expect(getTwitchExt({ location: { search: '?anchor=panel&platform=web&mode=viewer' }, Twitch: { ext } })).toBe(ext);
  });

  it('returns the helper for twitch local test served from localhost', () => {
    // the old hostname check broke this case: twitch local test serves from https://localhost:8080
    expect(getTwitchExt({ location: { search: '?anchor=panel&platform=web' }, Twitch: { ext } })).toBe(ext);
  });

  it('returns null when opened directly in a browser, even with the helper script loaded', () => {
    expect(getTwitchExt({ location: { search: '' }, Twitch: { ext } })).toBeNull();
  });

  it('returns null when the helper script failed to load', () => {
    expect(getTwitchExt({ location: { search: '?anchor=panel&platform=web' } })).toBeNull();
  });
});

describe('syncTwitchTheme', () => {
  it('mirrors the twitch theme onto data-theme', () => {
    let push: (ctx: { theme?: 'light' | 'dark' }) => void = () => undefined;
    const themed = { onContext: (cb: typeof push) => (push = cb) } as unknown as TwitchExt;
    const root = document.createElement('html');
    syncTwitchTheme(themed, root);
    push({ theme: 'light' });
    expect(root.dataset['theme']).toBe('light');
    push({});
    expect(root.dataset['theme']).toBe('light');
  });
});
