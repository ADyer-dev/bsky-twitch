// configuration - replace with your backend URL
const BACKEND_URL = 'http://localhost:3001'; // for local testing
// const BACKEND_URL = 'https://your-app.vercel.app'; // for production

// global state
let channelId = null;
let blueskyHandle = null;
let isLoading = false;
let retryCount = 0;
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000;

// detect if we're in local development
const isLocalDevelopment = window.location.hostname === 'localhost' || 
                          window.location.hostname === '127.0.0.1' ||
                          window.location.port === '8081';

// initialize twitch extension APIs or fallback for local testing
if (window.Twitch && window.Twitch.ext && !isLocalDevelopment) {
  window.Twitch.ext.onAuthorized(function(auth) {
    // extract channel ID from auth
    channelId = auth.channelId;
    console.log('extension authorized for channel:', channelId);
    
    // get configured bluesky handle from broadcaster config
    window.Twitch.ext.configuration.onChanged(function() {
      const config = window.Twitch.ext.configuration.broadcaster;
      if (config) {
        try {
          const settings = JSON.parse(config.content);
          blueskyHandle = settings.blueskyHandle;
          if (blueskyHandle) {
            loadBlueskyFeed();
          } else {
            showError('bluesky handle not configured by broadcaster');
          }
        } catch (e) {
          showError('invalid configuration');
        }
      }
    });
  });
} else {
  // fallback for local testing - load from localStorage
  console.log('running in non-twitch context - using localStorage fallback');
  document.addEventListener('DOMContentLoaded', function() {
    loadConfigFromStorage();
    // set up storage listener for live updates from config page
    window.addEventListener('storage', function(e) {
      if (e.key === 'bsky-twitch-config') {
        console.log('config updated in storage, reloading');
        loadConfigFromStorage();
      }
    });
  });
}

// load configuration from localStorage (testing fallback)
function loadConfigFromStorage() {
  try {
    const stored = localStorage.getItem('bsky-twitch-config');
    if (stored) {
      const config = JSON.parse(stored);
      if (config.blueskyHandle) {
        blueskyHandle = config.blueskyHandle;
        console.log('loaded handle from storage:', blueskyHandle);
        loadBlueskyFeed();
      } else {
        showError('no bluesky handle configured');
      }
    } else {
      showError('no configuration found - please configure via config.html');
    }
  } catch (e) {
    console.error('error loading config from storage:', e);
    showError('configuration error');
  }
}

// fetch and display bluesky feed with retry logic
async function loadBlueskyFeed() {
  // prevent concurrent requests
  if (isLoading) return;
  
  const loadingEl = document.getElementById('loading');
  const feedEl = document.getElementById('feed-container');
  const errorEl = document.getElementById('error');

  try {
    isLoading = true;
    loadingEl.style.display = 'block';
    errorEl.style.display = 'none';

    // call backend API with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

    const response = await fetch(
      `${BACKEND_URL}/api/bluesky?handle=${encodeURIComponent(blueskyHandle)}`,
      { 
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    // validate response structure
    if (!data.success || !Array.isArray(data.feed)) {
      throw new Error('invalid response format');
    }

    displayFeed(data.feed);
    loadingEl.style.display = 'none';
    retryCount = 0; // reset retry counter on success

  } catch (error) {
    console.error('error loading bluesky feed:', error);
    
    // implement exponential backoff retry
    if (retryCount < MAX_RETRIES) {
      retryCount++;
      const delay = RETRY_DELAY * Math.pow(2, retryCount - 1);
      setTimeout(() => {
        isLoading = false;
        loadBlueskyFeed();
      }, delay);
      
      showError(`loading failed, retrying in ${delay/1000}s... (${retryCount}/${MAX_RETRIES})`);
    } else {
      showError('failed to load bluesky feed after multiple attempts');
      loadingEl.style.display = 'none';
      retryCount = 0;
    }
  } finally {
    isLoading = false;
  }
}

// render feed posts with error boundaries
function displayFeed(posts) {
  const feedEl = document.getElementById('feed-container');
  
  if (!posts || posts.length === 0) {
    feedEl.innerHTML = '<p class="no-posts">no posts found</p>';
    return;
  }

  try {
    // generate HTML for posts with sanitization
    const postsHtml = posts.slice(0, 5).map(item => {
      const post = item.post;
      const author = post.author;
      const record = post.record;

      // sanitize text content to prevent XSS
      const sanitizedText = escapeHtml(record.text || '');
      const sanitizedDisplayName = escapeHtml(author.displayName || author.handle);
      const sanitizedHandle = escapeHtml(author.handle);

      return `
        <div class="post" data-post-id="${post.uri || ''}">
          <div class="post-header">
            <img src="${author.avatar || ''}" 
                 alt="${sanitizedDisplayName}" 
                 class="avatar"
                 onerror="this.style.display='none'">
            <div class="author-info">
              <span class="display-name">${sanitizedDisplayName}</span>
              <span class="handle">@${sanitizedHandle}</span>
            </div>
          </div>
          <div class="post-content">
            ${sanitizedText}
          </div>
          <div class="post-stats">
            <span title="likes">❤️ ${formatCount(post.likeCount || 0)}</span>
            <span title="reposts">🔄 ${formatCount(post.repostCount || 0)}</span>
            <span title="replies">💬 ${formatCount(post.replyCount || 0)}</span>
          </div>
        </div>
      `;
    }).join('');

    feedEl.innerHTML = postsHtml;
  } catch (error) {
    console.error('error rendering feed:', error);
    feedEl.innerHTML = '<p class="error">error displaying posts</p>';
  }
}

// utility: escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// utility: format large numbers (1.2k, 3.4M)
function formatCount(count) {
  if (count < 1000) return count.toString();
  if (count < 1000000) return (count / 1000).toFixed(1) + 'k';
  return (count / 1000000).toFixed(1) + 'M';
}

// display error with user-friendly messaging
function showError(message) {
  const errorEl = document.getElementById('error');
  errorEl.textContent = message;
  errorEl.style.display = 'block';
}

// auto-refresh with intelligent intervals
let refreshInterval;
function startAutoRefresh() {
  // clear existing interval
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
  
  // refresh every 60 seconds if handle is configured
  refreshInterval = setInterval(() => {
    if (blueskyHandle && !isLoading) {
      loadBlueskyFeed();
    }
  }, 60000);
}

// start auto-refresh when page loads
document.addEventListener('DOMContentLoaded', startAutoRefresh);

// cleanup on page unload
window.addEventListener('beforeunload', () => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
});