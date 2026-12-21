// viewer-facing copy for each feed failure category

import type { FeedErrorKind } from './types';

/**
 * maps a feed failure to a short message a viewer or broadcaster can act on
 *
 * @param {FeedErrorKind} kind - failure category from FeedError
 * @returns {string} sentence-cased message
 * @remarks the switch is exhaustive: adding a FeedErrorKind without copy is a compile error
 * @example
 * messageFor('timeout'); // 'Bluesky took too long to answer. Retrying shortly.'
 */
export function messageFor(kind: FeedErrorKind): string {
  switch (kind) {
    case 'invalid-handle':
      return 'That does not look like a Bluesky handle. Check the spelling, e.g. name.bsky.social.';
    case 'not-found':
      return 'No Bluesky account uses that handle. The broadcaster may need to update it.';
    case 'rate-limited':
      return 'Bluesky is limiting requests right now. Posts will load again in a minute.';
    case 'unavailable':
      return 'Bluesky is having trouble right now. Posts will load again when it recovers.';
    case 'timeout':
      return 'Bluesky took too long to answer. Retrying shortly.';
    case 'network':
      return 'Could not reach Bluesky. Check your connection.';
    case 'invalid-response':
      return 'Bluesky sent something unexpected. Posts will load again on the next refresh.';
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}
