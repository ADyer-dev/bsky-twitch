// renders posts as dom nodes. all post data goes through textContent or
// validated attributes, never innerHTML, and no inline event handlers are
// emitted because twitch's csp blocks them.

import { formatCount, formatRelativeTime } from './format';
import type { FeedPost } from './types';

/** options for renderFeed */
export interface RenderOptions {
  maxPosts: number;
  /** reference time for relative timestamps */
  now?: Date;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// 24x24 stroke icons (lucide-style paths)
const ICONS = {
  replies: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  reposts: 'M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3',
  likes: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
} as const;

type CountKey = keyof typeof ICONS;
const COUNT_KEYS: readonly CountKey[] = ['replies', 'reposts', 'likes'];

/**
 * creates an element with a class and optional text
 *
 * @param {K} tag - html tag name
 * @param {string} className - space-separated classes
 * @param {string} text - text content, set safely via textContent
 * @returns {HTMLElementTagNameMap[K]} the element
 */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * creates a decorative svg icon
 *
 * @param {CountKey} key - which icon to draw
 * @returns {SVGSVGElement} an aria-hidden svg
 */
function icon(key: CountKey): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', ICONS[key]);
  svg.append(path);
  return svg;
}

/**
 * creates a link that opens in a new tab without leaking the opener
 *
 * @param {string} href - validated https url
 * @param {string} className - css class
 * @returns {HTMLAnchorElement} the anchor
 */
function externalLink(href: string, className: string): HTMLAnchorElement {
  const a = el('a', className);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

/**
 * builds the avatar, using the first letter of the name when there is no image
 *
 * @param {FeedPost['author']} author - post author
 * @returns {HTMLElement} an img or a lettered fallback
 */
function avatar(author: FeedPost['author']): HTMLElement {
  if (author.avatar === null) {
    const fallback = el('span', 'avatar avatar-fallback', author.displayName.charAt(0).toUpperCase());
    fallback.setAttribute('aria-hidden', 'true');
    return fallback;
  }
  const img = el('img', 'avatar');
  img.src = author.avatar;
  img.alt = '';
  img.loading = 'lazy';
  return img;
}

/**
 * builds one post card
 *
 * @param {FeedPost} post - the post to render
 * @param {Date} now - reference time for the timestamp
 * @returns {HTMLElement} an article element
 */
function renderPost(post: FeedPost, now: Date): HTMLElement {
  const article = el('article', 'post');

  if (post.repostedBy !== null) {
    article.append(el('p', 'repost-label', `Reposted by @${post.repostedBy}`));
  }

  const header = el('header', 'post-header');
  const who = el('div', 'author-info');
  who.append(el('span', 'display-name', post.author.displayName), el('span', 'handle', `@${post.author.handle}`));
  const time = el('time', 'post-time', formatRelativeTime(post.createdAt, now));
  time.dateTime = post.createdAt;
  header.append(avatar(post.author), who, time);
  article.append(header);

  if (post.text) article.append(el('p', 'post-text', post.text));

  if (post.images.length > 0) {
    const grid = el('div', `post-images count-${Math.min(post.images.length, 4)}`);
    for (const image of post.images.slice(0, 4)) {
      const img = el('img');
      img.src = image.thumb;
      img.alt = image.alt;
      img.loading = 'lazy';
      grid.append(img);
    }
    article.append(grid);
  }

  if (post.linkCard !== null) {
    const card = externalLink(post.linkCard.uri, 'link-card');
    card.append(el('span', 'link-title', post.linkCard.title), el('span', 'link-host', new URL(post.linkCard.uri).hostname));
    article.append(card);
  }

  const footer = el('footer', 'post-stats');
  for (const key of COUNT_KEYS) {
    const value = post.counts[key];
    const stat = el('span', 'stat');
    stat.dataset['count'] = key;
    stat.setAttribute('aria-label', `${value} ${key}`);
    stat.append(icon(key), document.createTextNode(formatCount(value)));
    footer.append(stat);
  }
  const open = externalLink(post.url, 'post-link');
  open.textContent = 'View on Bluesky';
  footer.append(open);
  article.append(footer);

  return article;
}

/**
 * replaces the container's content with rendered posts or an empty state
 *
 * @param {HTMLElement} container - the feed container
 * @param {readonly FeedPost[]} posts - posts in display order
 * @param {RenderOptions} options - post cap and reference time
 * @example
 * renderFeed(document.getElementById('feed')!, posts, { maxPosts: 5 });
 */
export function renderFeed(container: HTMLElement, posts: readonly FeedPost[], options: RenderOptions): void {
  const now = options.now ?? new Date();
  if (posts.length === 0) {
    container.replaceChildren(el('p', 'empty', 'No posts yet.'));
    return;
  }
  container.replaceChildren(...posts.slice(0, options.maxPosts).map((post) => renderPost(post, now)));
}
