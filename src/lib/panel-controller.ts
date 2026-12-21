// viewer panel state: which config is active, loading, retries, and errors.
// dom and network are injected so the whole flow is testable without twitch.

import { FeedError } from './bsky-client';
import { messageFor } from './error-messages';
import { renderFeed } from './render-feed';
import { withRetry } from './retry';
import { setStatus } from './status';
import type { ExtensionConfig, FeedPost } from './types';

/** dependencies for createPanelController */
export interface PanelDeps {
  feedEl: HTMLElement;
  statusEl: HTMLElement;
  fetchFeed: (handle: string) => Promise<FeedPost[]>;
  /** injectable backoff delay for tests */
  sleep?: (ms: number) => Promise<void>;
  maxPosts?: number;
}

/** the panel's public api */
export interface PanelController {
  /** switches to a config (or the unconfigured state) and loads its feed */
  show(config: ExtensionConfig | null): Promise<void>;
  /** reloads the current config's feed, keeping old posts visible on failure */
  refresh(): Promise<void>;
}

const RETRIES = 2;
const BASE_DELAY_MS = 2000;
const DEFAULT_MAX_POSTS = 5;

/**
 * creates the viewer panel controller
 *
 * @param {PanelDeps} deps - target elements and the feed fetcher
 * @returns {PanelController} the controller
 * @remarks a generation counter discards responses for a config that has
 *   since been replaced, so a slow old request never overwrites newer posts
 * @example
 * const panel = createPanelController({ feedEl, statusEl, fetchFeed: (h) => fetchAuthorFeed(h) });
 * await panel.show(store.load());
 */
export function createPanelController(deps: PanelDeps): PanelController {
  const { feedEl, statusEl, fetchFeed, sleep, maxPosts = DEFAULT_MAX_POSTS } = deps;
  let config: ExtensionConfig | null = null;
  let generation = 0;
  let hasPosts = false;

  /**
   * fetches with retries and renders, unless a newer load started meanwhile
   *
   * @param {ExtensionConfig} active - config to load
   * @param {number} gen - generation this load belongs to
   * @returns {Promise<void>} resolves when rendered or failed
   */
  async function load(active: ExtensionConfig, gen: number): Promise<void> {
    try {
      const posts = await withRetry(() => fetchFeed(active.blueskyHandle), {
        retries: RETRIES,
        baseDelayMs: BASE_DELAY_MS,
        shouldRetry: (error) => error instanceof FeedError && error.retryable,
        onRetry: () => {
          if (gen === generation && !hasPosts) setStatus(statusEl, 'Still loading posts...', 'info');
        },
        ...(sleep ? { sleep } : {}),
      });
      if (gen !== generation) return;
      renderFeed(feedEl, active.showReposts ? posts : posts.filter((p) => p.repostedBy === null), { maxPosts });
      hasPosts = true;
      setStatus(statusEl, null);
    } catch (error) {
      if (gen !== generation) return;
      const kind = error instanceof FeedError ? error.kind : 'invalid-response';
      // a failed background refresh keeps the last good posts on screen
      setStatus(statusEl, messageFor(kind), 'error');
    }
  }

  return {
    show(next) {
      generation++;
      config = next;
      hasPosts = false;
      feedEl.replaceChildren();
      if (next === null) {
        setStatus(statusEl, 'This panel is not set up yet. The broadcaster can add a Bluesky handle in the extension settings.', 'info');
        return Promise.resolve();
      }
      setStatus(statusEl, 'Loading posts...', 'info');
      return load(next, generation);
    },
    refresh() {
      return config === null ? Promise.resolve() : load(config, generation);
    },
  };
}
