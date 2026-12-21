import { beforeEach, describe, expect, it } from 'vitest';
import { renderFeed } from './render-feed';
import type { FeedPost } from './types';

/**
 * builds a display-ready post with overridable fields
 *
 * @param {Partial<FeedPost>} overrides - fields to replace on the default post
 * @returns {FeedPost} a post view model
 */
function post(overrides: Partial<FeedPost> = {}): FeedPost {
  return {
    uri: 'at://did:plc:a/app.bsky.feed.post/1',
    url: 'https://bsky.app/profile/did:plc:a/post/1',
    text: 'hello world',
    createdAt: '2026-12-14T11:00:00Z',
    author: { handle: 'alice.bsky.social', displayName: 'Alice', avatar: 'https://cdn.bsky.app/img/a.jpg' },
    repostedBy: null,
    images: [],
    linkCard: null,
    counts: { likes: 1200, reposts: 3, replies: 0 },
    ...overrides,
  };
}

const now = new Date('2026-12-14T12:00:00Z');
let container: HTMLElement;

beforeEach(() => {
  container = document.createElement('div');
});

describe('renderFeed', () => {
  it('renders one article per post with author, time and counts', () => {
    renderFeed(container, [post(), post({ uri: 'at://2' })], { now, maxPosts: 5 });
    const articles = container.querySelectorAll('article.post');
    expect(articles).toHaveLength(2);
    const first = articles[0];
    expect(first?.querySelector('.display-name')?.textContent).toBe('Alice');
    expect(first?.querySelector('.handle')?.textContent).toBe('@alice.bsky.social');
    expect(first?.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-14T11:00:00Z');
    expect(first?.querySelector('time')?.textContent).toBe('1h');
    expect(first?.querySelector('[data-count="likes"]')?.textContent).toContain('1.2k');
    expect(first?.querySelector('[data-count="likes"]')?.getAttribute('aria-label')).toBe('1200 likes');
  });

  it('caps the number of rendered posts', () => {
    renderFeed(container, [post(), post(), post()], { now, maxPosts: 2 });
    expect(container.querySelectorAll('article.post')).toHaveLength(2);
  });

  it('renders post text as text, never as markup', () => {
    renderFeed(container, [post({ text: '<img src=x onerror=alert(1)>' })], { now, maxPosts: 5 });
    expect(container.querySelector('.post-text')?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(container.querySelector('.post-text img')).toBeNull();
  });

  it('emits no inline event handler attributes (twitch csp blocks them)', () => {
    renderFeed(container, [post({ images: [{ thumb: 'https://cdn.bsky.app/img/t.jpg', alt: 'cat' }] })], { now, maxPosts: 5 });
    const inline = [...container.querySelectorAll('*')].flatMap((el) => [...el.attributes].filter((a) => a.name.startsWith('on')));
    expect(inline).toEqual([]);
  });

  it('opens the post on bluesky in a new tab safely', () => {
    renderFeed(container, [post()], { now, maxPosts: 5 });
    const link = container.querySelector<HTMLAnchorElement>('a.post-link');
    expect(link?.href).toBe('https://bsky.app/profile/did:plc:a/post/1');
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener noreferrer');
  });

  it('labels reposts', () => {
    renderFeed(container, [post({ repostedBy: 'carol.bsky.social' })], { now, maxPosts: 5 });
    expect(container.querySelector('.repost-label')?.textContent).toBe('Reposted by @carol.bsky.social');
  });

  it('renders image thumbnails with alt text and a link card', () => {
    renderFeed(
      container,
      [post({ images: [{ thumb: 'https://cdn.bsky.app/img/t.jpg', alt: 'a cat' }], linkCard: { uri: 'https://example.com', title: 'Example' } })],
      { now, maxPosts: 5 },
    );
    const img = container.querySelector<HTMLImageElement>('.post-images img');
    expect(img?.src).toBe('https://cdn.bsky.app/img/t.jpg');
    expect(img?.alt).toBe('a cat');
    expect(img?.loading).toBe('lazy');
    expect(container.querySelector('.link-card')?.textContent).toContain('Example');
  });

  it('omits the avatar image when there is none', () => {
    renderFeed(container, [post({ author: { handle: 'a.b', displayName: 'A', avatar: null } })], { now, maxPosts: 5 });
    expect(container.querySelector('img.avatar')).toBeNull();
    expect(container.querySelector('.avatar-fallback')?.textContent).toBe('A');
  });

  it('shows an empty-state message and replaces previous content', () => {
    renderFeed(container, [post()], { now, maxPosts: 5 });
    renderFeed(container, [], { now, maxPosts: 5 });
    expect(container.querySelectorAll('article.post')).toHaveLength(0);
    expect(container.querySelector('.empty')?.textContent).toBe('No posts yet.');
  });
});
