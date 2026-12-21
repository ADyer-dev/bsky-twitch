// decides whether the page runs inside twitch or standalone in a browser.
// twitch launches extension iframes with query params such as anchor and
// platform. checking those instead of the hostname keeps twitch's local test
// (served from https://localhost:8080) on the real twitch code path.

import type { TwitchExt, TwitchWindow } from './twitch-types';

/**
 * returns the twitch helper when twitch launched this page
 *
 * @param {TwitchWindow} win - the window (or a test double)
 * @returns {TwitchExt | null} the helper, or null when running standalone
 * @example
 * const ext = getTwitchExt(window);
 * const store = ext ? createTwitchConfigStore(ext) : createLocalConfigStore(localStorage, window);
 */
export function getTwitchExt(win: TwitchWindow): TwitchExt | null {
  const params = new URLSearchParams(win.location.search);
  const launchedByTwitch = params.has('anchor') && params.has('platform');
  return launchedByTwitch ? (win.Twitch?.ext ?? null) : null;
}

/**
 * mirrors twitch's light/dark theme onto a data-theme attribute for styles.css
 *
 * @param {TwitchExt} ext - the twitch helper
 * @param {HTMLElement} root - element that receives data-theme, usually <html>
 * @remarks twitch does not inject theme css; it only reports the theme through onContext
 * @example
 * syncTwitchTheme(ext, document.documentElement);
 */
export function syncTwitchTheme(ext: TwitchExt, root: HTMLElement): void {
  ext.onContext((context) => {
    if (context.theme) root.dataset['theme'] = context.theme;
  });
}
