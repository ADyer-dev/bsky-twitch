// narrows a raw app.bsky.feed.getAuthorFeed response into display-ready posts.
// the response is external input: every field is checked, urls are pinned to
// the domains the twitch csp allowlist permits, and moderation labels hide
// adult or graphic posts, which twitch panels must not show.

import { asCount, asString, isRecord } from './guards';
import type { FeedPost, PostImage, PostLinkCard } from './types';

const CDN_PREFIX = 'https://cdn.bsky.app/';
// atproto did syntax; validated so the did is safe to place in a url path unencoded
const DID_PATTERN = /^did:[a-z]+:[a-zA-Z0-9._:%-]+$/;

// bluesky label values that hide a post in this panel. "!hide" is a takedown
// marker from the moderation service; the rest are adult/graphic self-labels
// and moderator labels.
const HIDDEN_LABELS: ReadonlySet<string> = new Set(['porn', 'sexual', 'nudity', 'graphic-media', 'gore', '!hide']);

/**
 * returns the url when it points at the bluesky image cdn over https
 *
 * @param {unknown} value - candidate url
 * @returns {string | null} the url, or null when it is missing or off-cdn
 */
function cdnUrl(value: unknown): string | null {
  const url = asString(value);
  return url !== null && url.startsWith(CDN_PREFIX) ? url : null;
}

/**
 * checks whether a labels array contains a label this panel hides
 *
 * @param {unknown} labels - the raw labels array from a post or author view
 * @returns {boolean} true when any label value is in HIDDEN_LABELS
 */
function hasHiddenLabel(labels: unknown): boolean {
  return Array.isArray(labels) && labels.some((label) => isRecord(label) && HIDDEN_LABELS.has(asString(label['val']) ?? ''));
}

/**
 * extracts image thumbnails from an images view or a recordWithMedia view
 *
 * @param {unknown} embed - the post's embed view
 * @returns {PostImage[]} cdn-hosted thumbnails with alt text (may be empty)
 */
function parseImages(embed: unknown): PostImage[] {
  if (!isRecord(embed)) return [];
  const media = embed['$type'] === 'app.bsky.embed.recordWithMedia#view' ? embed['media'] : embed;
  if (!isRecord(media) || media['$type'] !== 'app.bsky.embed.images#view' || !Array.isArray(media['images'])) return [];
  return media['images'].flatMap((img): PostImage[] => {
    if (!isRecord(img)) return [];
    const thumb = cdnUrl(img['thumb']);
    return thumb === null ? [] : [{ thumb, alt: asString(img['alt']) ?? '' }];
  });
}

/**
 * extracts an external link card, keeping only http(s) targets
 *
 * @param {unknown} embed - the post's embed view
 * @returns {PostLinkCard | null} the card, or null when absent or unsafe
 */
function parseLinkCard(embed: unknown): PostLinkCard | null {
  if (!isRecord(embed) || embed['$type'] !== 'app.bsky.embed.external#view' || !isRecord(embed['external'])) return null;
  const uri = asString(embed['external']['uri']);
  if (uri === null || !/^https?:\/\//i.test(uri)) return null;
  return { uri, title: asString(embed['external']['title']) || uri };
}

/**
 * builds the public bsky.app url for a post from its at-uri
 *
 * @param {string} did - the author's did, already checked against DID_PATTERN
 * @param {string} uri - at://did/app.bsky.feed.post/rkey
 * @returns {string} https://bsky.app/profile/did/post/rkey
 * @remarks uses the did instead of the handle so links survive handle changes
 */
function postUrl(did: string, uri: string): string {
  const rkey = uri.split('/').pop() ?? '';
  return `https://bsky.app/profile/${did}/post/${encodeURIComponent(rkey)}`;
}

/**
 * narrows one raw feed item into a FeedPost
 *
 * @param {unknown} item - one entry of the response's feed array
 * @returns {FeedPost | null} the post, or null when malformed or hidden by moderation labels
 */
function parseItem(item: unknown): FeedPost | null {
  if (!isRecord(item) || !isRecord(item['post'])) return null;
  const post = item['post'];
  const author = post['author'];
  const record = post['record'];
  if (!isRecord(author) || !isRecord(record)) return null;

  const uri = asString(post['uri']);
  const did = asString(author['did']);
  const handle = asString(author['handle']);
  if (uri === null || did === null || handle === null || !DID_PATTERN.test(did)) return null;
  if (hasHiddenLabel(post['labels']) || hasHiddenLabel(author['labels'])) return null;

  const reason = item['reason'];
  const repostedBy =
    isRecord(reason) && reason['$type'] === 'app.bsky.feed.defs#reasonRepost' && isRecord(reason['by'])
      ? asString(reason['by']['handle'])
      : null;

  return {
    uri,
    url: postUrl(did, uri),
    text: asString(record['text']) ?? '',
    createdAt: asString(record['createdAt']) ?? '',
    author: { handle, displayName: asString(author['displayName']) || handle, avatar: cdnUrl(author['avatar']) },
    repostedBy,
    images: parseImages(post['embed']),
    linkCard: parseLinkCard(post['embed']),
    counts: { likes: asCount(post['likeCount']), reposts: asCount(post['repostCount']), replies: asCount(post['replyCount']) },
  };
}

/**
 * narrows a getAuthorFeed response body into display-ready posts
 *
 * @param {unknown} data - the parsed json body
 * @returns {FeedPost[]} valid, visible posts in feed order; malformed items are skipped
 * @throws {TypeError} when the body has no feed array
 * @example
 * const posts = parseAuthorFeed(await response.json());
 */
export function parseAuthorFeed(data: unknown): FeedPost[] {
  if (!isRecord(data) || !Array.isArray(data['feed'])) {
    throw new TypeError('response is missing the feed array');
  }
  return data['feed'].map(parseItem).filter((post): post is FeedPost => post !== null);
}
