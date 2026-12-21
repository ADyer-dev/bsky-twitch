import { describe, expect, it, vi } from 'vitest';
import { CONFIG_VERSION, createLocalConfigStore, createTwitchConfigStore, parseConfig, serializeConfig } from './config-store';
import type { TwitchExt } from './twitch-types';

describe('parseConfig', () => {
  it('parses a valid config and defaults showReposts to true', () => {
    expect(parseConfig('{"blueskyHandle":"alice.bsky.social"}')).toEqual({ blueskyHandle: 'alice.bsky.social', showReposts: true });
  });

  it('keeps an explicit showReposts false', () => {
    expect(parseConfig('{"blueskyHandle":"alice.bsky.social","showReposts":false}')?.showReposts).toBe(false);
  });

  it.each([undefined, null, '', 'not json', '[]', '{"blueskyHandle":42}', '{"blueskyHandle":"bad..handle"}'])(
    'returns null for %s',
    (raw) => {
      expect(parseConfig(raw)).toBeNull();
    },
  );

  it('round-trips through serializeConfig', () => {
    const config = { blueskyHandle: 'alice.bsky.social', showReposts: false };
    expect(parseConfig(serializeConfig(config))).toEqual(config);
  });
});

describe('createLocalConfigStore', () => {
  it('saves to and loads from storage', () => {
    const store = createLocalConfigStore(window.localStorage, window);
    store.save({ blueskyHandle: 'alice.bsky.social', showReposts: true });
    expect(store.load()).toEqual({ blueskyHandle: 'alice.bsky.social', showReposts: true });
  });

  it('notifies subscribers when another tab writes the key', () => {
    const store = createLocalConfigStore(window.localStorage, window);
    const cb = vi.fn();
    store.subscribe(cb);
    window.localStorage.setItem('bsky-twitch-config', '{"blueskyHandle":"bob.bsky.social"}');
    window.dispatchEvent(new StorageEvent('storage', { key: 'bsky-twitch-config' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }));
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith({ blueskyHandle: 'bob.bsky.social', showReposts: true });
  });
});

describe('createTwitchConfigStore', () => {
  /**
   * builds a minimal twitch ext stub with a mutable broadcaster segment
   *
   * @param {string | undefined} content - initial broadcaster segment content
   * @returns {{ ext: TwitchExt, fireChanged: () => void }} the stub and a trigger for onChanged
   */
  function stubExt(content?: string): { ext: TwitchExt; fireChanged: () => void } {
    let changed: () => void = () => undefined;
    const ext: TwitchExt = {
      onAuthorized: vi.fn(),
      onContext: vi.fn(),
      configuration: {
        broadcaster: content === undefined ? undefined : { version: CONFIG_VERSION, content },
        set: vi.fn(),
        onChanged: (cb: () => void) => {
          changed = cb;
        },
      },
    };
    return { ext, fireChanged: () => changed() };
  }

  it('loads the broadcaster segment', () => {
    const { ext } = stubExt('{"blueskyHandle":"alice.bsky.social"}');
    expect(createTwitchConfigStore(ext).load()).toEqual({ blueskyHandle: 'alice.bsky.social', showReposts: true });
  });

  it('saves to the broadcaster segment with the config version', () => {
    const { ext } = stubExt();
    createTwitchConfigStore(ext).save({ blueskyHandle: 'alice.bsky.social', showReposts: false });
    expect(ext.configuration.set).toHaveBeenCalledWith(
      'broadcaster',
      CONFIG_VERSION,
      '{"blueskyHandle":"alice.bsky.social","showReposts":false}',
    );
  });

  it('notifies subscribers with the parsed config when twitch reports a change', () => {
    const { ext, fireChanged } = stubExt('{"blueskyHandle":"alice.bsky.social"}');
    const cb = vi.fn();
    createTwitchConfigStore(ext).subscribe(cb);
    fireChanged();
    expect(cb).toHaveBeenCalledWith({ blueskyHandle: 'alice.bsky.social', showReposts: true });
  });
});
