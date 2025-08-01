import { BskyAgent } from '@atproto/api';

export default async function handler(req, res) {
  // Conditional CORS based on environment
  // dev: any origin
  // prod: restrict to twitch extension domain
  const allowedOrigin = process.env.NODE_ENV === 'development' 
    ? '*' 
    : 'https://extension-files.twitch.tv';
  
  // Set CORS headers to enable cross-origin requests from Twitch extensions
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight OPTIONS requests 
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Extract Bluesky handle from query params (?handle=username.bsky.social)
  //todo input validation for no auth users who only provide their username
  const { handle } = req.query;

  // handle required 
  if (!handle) {
    return res.status(400).json({ error: 'Handle parameter required' });
  }

  try {
    // Initialize Bluesky API client with public endpoint
    // No authentication needed for public feeds - enables anonymous access
    const agent = new BskyAgent({
      service: 'https://public.api.bsky.app'
    });

    // Fetch the user's public feed
    // actor: the Bluesky handle to fetch posts from
    // limit: maximum number of posts to return 
    const response = await agent.app.bsky.feed.getAuthorFeed({
      actor: handle,
      limit: 10 //todo make this configurable to future proof for caching implementation 
    });

    // Return successful response with feed data
    // feed contains array of posts with content, metadata, engagement stats
    res.status(200).json({
      success: true,
      feed: response.data.feed //todo create schema for responses 
    });

  } catch (error) {
	// todo configure development only log mode to avoid publishing dev logging messages 
    console.error('Bluesky API error:', error);
    
	// todo reference bsky api docs to determine expected error responses & implement custom handling to improve user experience
    res.status(500).json({
      error: 'Failed to fetch Bluesky feed',
      message: error.message
    });
  }
}