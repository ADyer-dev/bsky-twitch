import { describe, expect, it } from 'vitest';
import { parseAuthorFeed } from './feed-parser';

const DID = 'did:plc:abc123';
const CDN = 'https://cdn.bsky.app/img';

/**
 * builds a raw getAuthorFeed item shaped like the public api response
 *
 * @param {Record<string, unknown>} postOverrides - fields merged over the default post view
 * @param {Record<string, unknown>} itemOverrides - fields merged over the feed item (e.g. reason)
 * @returns {Record<string, unknown>} a raw feed item
 */
function rawItem(postOverrides: Record<string, unknown> = {}, itemOverrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    post: {
      uri: `at://${DID}/app.bsky.feed.post/3kpost1`,
      author: { did: DID, handle: 'alice.bsky.social', displayName: 'Alice', avatar: `${CDN}/avatar/a.jpg`, labels: [] },
      record: { $type: 'app.bsky.feed.post', text: 'hello world', createdAt: '2026-12-14T10:00:00Z' },
      likeCount: 5,
      repostCount: 2,
      replyCount: 1,
      labels: [],
      ...postOverrides,
    },
    ...itemOverrides,
  };
}

describe('parseAuthorFeed', () => {
  it('maps a plain post to the view model', () => {
    const [post] = parseAuthorFeed({ feed: [rawItem()] });
    expect(post).toEqual({
      uri: `at://${DID}/app.bsky.feed.post/3kpost1`,
      url: `https://bsky.app/profile/${DID}/post/3kpost1`,
      text: 'hello world',
      createdAt: '2026-12-14T10:00:00Z',
      author: { handle: 'alice.bsky.social', displayName: 'Alice', avatar: `${CDN}/avatar/a.jpg` },
      repostedBy: null,
      images: [],
      linkCard: null,
      counts: { likes: 5, reposts: 2, replies: 1 },
    });
  });

  it('falls back to the handle when there is no display name, and zero for missing counts', () => {
    const [post] = parseAuthorFeed({
      feed: [rawItem({ author: { did: DID, handle: 'bob.test' }, likeCount: undefined, repostCount: 'x', replyCount: -3 })],
    });
    expect(post?.author).toEqual({ handle: 'bob.test', displayName: 'bob.test', avatar: null });
    expect(post?.counts).toEqual({ likes: 0, reposts: 0, replies: 0 });
  });

  it('marks reposts with the reposting handle', () => {
    const [post] = parseAuthorFeed({
      feed: [rawItem({}, { reason: { $type: 'app.bsky.feed.defs#reasonRepost', by: { handle: 'carol.bsky.social' } } })],
    });
    expect(post?.repostedBy).toBe('carol.bsky.social');
  });

  it('extracts image thumbnails from images and recordWithMedia embeds', () => {
    const images = { $type: 'app.bsky.embed.images#view', images: [{ thumb: `${CDN}/t1.jpg`, alt: 'a cat' }, { thumb: `${CDN}/t2.jpg` }] };
    const [direct, wrapped] = parseAuthorFeed({
      feed: [rawItem({ embed: images }), rawItem({ embed: { $type: 'app.bsky.embed.recordWithMedia#view', media: images } })],
    });
    const expected = [
      { thumb: `${CDN}/t1.jpg`, alt: 'a cat' },
      { thumb: `${CDN}/t2.jpg`, alt: '' },
    ];
    expect(direct?.images).toEqual(expected);
    expect(wrapped?.images).toEqual(expected);
  });

  it('extracts an https link card', () => {
    const [post] = parseAuthorFeed({
      feed: [rawItem({ embed: { $type: 'app.bsky.embed.external#view', external: { uri: 'https://example.com/a', title: 'Example' } } })],
    });
    expect(post?.linkCard).toEqual({ uri: 'https://example.com/a', title: 'Example' });
  });

  it('drops link cards with non-http schemes', () => {
    const [post] = parseAuthorFeed({
      feed: [rawItem({ embed: { $type: 'app.bsky.embed.external#view', external: { uri: 'javascript:alert(1)', title: 'x' } } })],
    });
    expect(post?.linkCard).toBeNull();
  });

  it('rejects avatar and image urls outside the bluesky cdn', () => {
    const [post] = parseAuthorFeed({
      feed: [
        rawItem({
          author: { did: DID, handle: 'alice.bsky.social', avatar: 'https://evil.example/a.jpg' },
          embed: { $type: 'app.bsky.embed.images#view', images: [{ thumb: 'http://cdn.bsky.app/insecure.jpg', alt: '' }] },
        }),
      ],
    });
    expect(post?.author.avatar).toBeNull();
    expect(post?.images).toEqual([]);
  });

  it.each(['porn', 'sexual', 'nudity', 'graphic-media', 'gore', '!hide'])('hides posts labeled %s', (val) => {
    expect(parseAuthorFeed({ feed: [rawItem({ labels: [{ val }] })] })).toEqual([]);
  });

  it('hides posts whose author carries an adult label', () => {
    const author = { did: DID, handle: 'alice.bsky.social', labels: [{ val: 'porn' }] };
    expect(parseAuthorFeed({ feed: [rawItem({ author })] })).toEqual([]);
  });

  it('keeps posts with benign labels', () => {
    expect(parseAuthorFeed({ feed: [rawItem({ labels: [{ val: 'some-custom-label' }] })] })).toHaveLength(1);
  });

  it('skips malformed items instead of failing the whole feed', () => {
    const feed = [null, 'x', { post: {} }, { post: { uri: 'at://x', author: {}, record: {} } }, rawItem()];
    expect(parseAuthorFeed({ feed })).toHaveLength(1);
  });

  it('throws when the response has no feed array', () => {
    expect(() => parseAuthorFeed({ nope: true })).toThrow(/feed/);
    expect(() => parseAuthorFeed(null)).toThrow(/feed/);
  });
});
