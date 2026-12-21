// viewer panel entry: wires twitch (or standalone storage) to the panel controller

import './styles.css';
import { fetchAuthorFeed } from './lib/bsky-client';
import { createLocalConfigStore, createTwitchConfigStore } from './lib/config-store';
import { createPanelController } from './lib/panel-controller';
import { getTwitchExt, syncTwitchTheme } from './lib/twitch-env';

const REFRESH_MS = 60_000;

const feedEl = document.getElementById('feed');
const statusEl = document.getElementById('status');
if (feedEl === null || statusEl === null) throw new Error('panel.html is missing #feed or #status');

const ext = getTwitchExt(window);
const store = ext ? createTwitchConfigStore(ext) : createLocalConfigStore(window.localStorage, window);
const panel = createPanelController({ feedEl, statusEl, fetchFeed: (handle) => fetchAuthorFeed(handle) });

if (ext) syncTwitchTheme(ext, document.documentElement);

// twitch fires onChanged once at startup with the saved config; standalone has no such event
store.subscribe((config) => void panel.show(config));
if (!ext) void panel.show(store.load());

// skip refreshes while the tab is hidden to stay well under bluesky's rate limit
window.setInterval(() => {
  if (!document.hidden) void panel.refresh();
}, REFRESH_MS);
