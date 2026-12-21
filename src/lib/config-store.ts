// broadcaster config persistence. inside twitch it uses the extension
// configuration service (broadcaster segment, 5kb cap); standalone it uses
// localStorage so the panel and config pages can be developed in a browser.

import { asString, isRecord } from './guards';
import { isValidHandle } from './handle';
import type { TwitchExt } from './twitch-types';
import type { ExtensionConfig } from './types';

/** version string stored with the broadcaster segment */
export const CONFIG_VERSION = '1';
const STORAGE_KEY = 'bsky-twitch-config';

/** read/write access to the broadcaster config */
export interface ConfigStore {
  load(): ExtensionConfig | null;
  save(config: ExtensionConfig): void;
  /** calls back with the latest config whenever it changes elsewhere */
  subscribe(callback: (config: ExtensionConfig | null) => void): void;
}

/**
 * parses and validates stored config json
 *
 * @param {string | null | undefined} raw - stored json
 * @returns {ExtensionConfig | null} the config, or null when missing, malformed or holding an invalid handle
 * @remarks showReposts defaults to true for configs saved before the setting existed
 * @example
 * parseConfig('{"blueskyHandle":"bsky.app"}'); // { blueskyHandle: 'bsky.app', showReposts: true }
 */
export function parseConfig(raw: string | null | undefined): ExtensionConfig | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const handle = asString(data['blueskyHandle']);
  if (handle === null || !isValidHandle(handle)) return null;
  return { blueskyHandle: handle, showReposts: data['showReposts'] !== false };
}

/**
 * serializes config for storage
 *
 * @param {ExtensionConfig} config - the config to store
 * @returns {string} json with a fixed key order
 */
export function serializeConfig(config: ExtensionConfig): string {
  return JSON.stringify({ blueskyHandle: config.blueskyHandle, showReposts: config.showReposts });
}

/**
 * creates a store backed by localStorage, for standalone development
 *
 * @param {Storage} storage - usually window.localStorage
 * @param {Window} win - window that receives cross-tab storage events
 * @returns {ConfigStore} the store
 * @example
 * const store = createLocalConfigStore(localStorage, window);
 */
export function createLocalConfigStore(storage: Storage, win: Window): ConfigStore {
  const load = (): ExtensionConfig | null => parseConfig(storage.getItem(STORAGE_KEY));
  return {
    load,
    save: (config) => storage.setItem(STORAGE_KEY, serializeConfig(config)),
    subscribe: (callback) => {
      // storage events fire in other tabs, so saving in config.html updates an open panel.html
      win.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) callback(load());
      });
    },
  };
}

/**
 * creates a store backed by the twitch configuration service
 *
 * @param {TwitchExt} ext - the twitch helper
 * @returns {ConfigStore} the store
 * @example
 * const store = createTwitchConfigStore(window.Twitch.ext);
 */
export function createTwitchConfigStore(ext: TwitchExt): ConfigStore {
  const load = (): ExtensionConfig | null => parseConfig(ext.configuration.broadcaster?.content);
  return {
    load,
    save: (config) => ext.configuration.set('broadcaster', CONFIG_VERSION, serializeConfig(config)),
    subscribe: (callback) => ext.configuration.onChanged(() => callback(load())),
  };
}
