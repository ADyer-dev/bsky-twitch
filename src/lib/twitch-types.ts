// the subset of the twitch extension helper (window.Twitch.ext) this extension uses.
// reference: https://dev.twitch.tv/docs/extensions/reference/#javascript-helper

/** a stored configuration segment */
export interface TwitchConfigSegment {
  version: string;
  content: string;
}

/** context pushed by twitch when theme, mode or playback changes */
export interface TwitchContext {
  theme?: 'light' | 'dark';
}

/** auth payload pushed by twitch once the extension is authorized */
export interface TwitchAuth {
  channelId: string;
  clientId: string;
  token: string;
  userId: string;
}

/** the helper object injected by twitch-ext.min.js */
export interface TwitchExt {
  onAuthorized(callback: (auth: TwitchAuth) => void): void;
  onContext(callback: (context: TwitchContext, changed: string[]) => void): void;
  configuration: {
    broadcaster: TwitchConfigSegment | undefined;
    set(segment: 'broadcaster', version: string, content: string): void;
    onChanged(callback: () => void): void;
  };
}

/** the window fields the extension reads; narrowed so tests can pass plain objects */
export interface TwitchWindow {
  location: { search: string };
  Twitch?: { ext?: TwitchExt };
}
