// broadcaster config entry: wires twitch (or standalone storage) to the config form

import './styles.css';
import { fetchAuthorFeed } from './lib/bsky-client';
import { createConfigController } from './lib/config-controller';
import { createLocalConfigStore, createTwitchConfigStore, type ConfigStore } from './lib/config-store';
import { getTwitchExt, syncTwitchTheme } from './lib/twitch-env';

const form = document.getElementById('config-form');
if (!(form instanceof HTMLFormElement)) throw new Error('config.html is missing form#config-form');

/**
 * binds the form once the saved config is readable
 *
 * @param {ConfigStore} store - where the config lives
 */
const start = (store: ConfigStore): void => {
  createConfigController({ form, store, fetchFeed: (handle) => fetchAuthorFeed(handle) });
};

const ext = getTwitchExt(window);
if (ext) {
  syncTwitchTheme(ext, document.documentElement);
  // the broadcaster segment is only populated once onChanged first fires
  const store = createTwitchConfigStore(ext);
  let started = false;
  store.subscribe(() => {
    if (started) return;
    started = true;
    start(store);
  });
} else {
  start(createLocalConfigStore(window.localStorage, window));
}
