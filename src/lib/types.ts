// view models the ui renders. the raw bluesky response is untrusted input and
// is narrowed into these shapes by feed-parser.ts before anything touches it.

/** an image attached to a post, already restricted to the bluesky cdn */
export interface PostImage {
  thumb: string;
  alt: string;
}

/** a link card attached to a post */
export interface PostLinkCard {
  uri: string;
  title: string;
}

/** one post ready for display */
export interface FeedPost {
  uri: string;
  /** public bsky.app url for the post */
  url: string;
  text: string;
  createdAt: string;
  author: {
    handle: string;
    displayName: string;
    avatar: string | null;
  };
  /** handle of the account that reposted it, when the item is a repost */
  repostedBy: string | null;
  images: PostImage[];
  linkCard: PostLinkCard | null;
  counts: {
    likes: number;
    reposts: number;
    replies: number;
  };
}

/** broadcaster settings saved through the twitch configuration service */
export interface ExtensionConfig {
  blueskyHandle: string;
  /** whether reposts of other accounts appear in the panel */
  showReposts: boolean;
}

/** failure categories the ui maps to viewer-facing messages */
export type FeedErrorKind =
  | 'invalid-handle'
  | 'not-found'
  | 'rate-limited'
  | 'unavailable'
  | 'timeout'
  | 'network'
  | 'invalid-response';
