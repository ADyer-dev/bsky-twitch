// configuration page logic for broadcasters
const BACKEND_URL = 'http://localhost:3001'; // for local testing

let auth = null;

// detect if we're in local development
const isLocalDevelopment = window.location.hostname === 'localhost' || 
                          window.location.hostname === '127.0.0.1' ||
                          window.location.port === '8081';

// initialize twitch extension configuration APIs
// fallback for testing outside twitch extension context
if (window.Twitch && window.Twitch.ext && !isLocalDevelopment) {
  window.Twitch.ext.onAuthorized(function(authorization) {
    auth = authorization;
    console.log('config page authorized');

    // load existing configuration if available
    loadExistingConfig();
  });

  // twitch never injects the --color-* tokens styles.css relies on - it only
  // reports the active theme through onContext(). mirror that onto a
  // data-theme attribute so styles.css can pick the matching palette instead
  // of guessing from the OS-level prefers-color-scheme media query.
  window.Twitch.ext.onContext(function(context) {
    if (context && context.theme) {
      document.documentElement.setAttribute('data-theme', context.theme);
    }
  });
} else {
  // fallback for local testing - initialize immediately
  console.log('running in non-twitch context - using fallback');
  // initialization will happen in the main DOMContentLoaded listener below
}

// load and display existing broadcaster configuration
function loadExistingConfig() {
  let config = null;
  
  if (window.Twitch && window.Twitch.ext && !isLocalDevelopment) {
    // load from twitch configuration
    config = window.Twitch.ext.configuration.broadcaster;
  } else {
    // fallback to localStorage for testing
    const stored = localStorage.getItem('bsky-twitch-config');
    if (stored) {
      config = { content: stored };
    }
  }
  
  if (config) {
    try {
      const settings = JSON.parse(config.content);
      const handleInput = document.getElementById('bluesky-handle');
      if (settings.blueskyHandle) {
        handleInput.value = settings.blueskyHandle;
        enableButtons();
      }
    } catch (e) {
      console.error('error parsing existing config:', e);
    }
  }
}

// enable save and test buttons when handle is entered
function enableButtons() {
  const saveButton = document.getElementById('save-config');
  const testButton = document.getElementById('test-config');
  const handleInput = document.getElementById('bluesky-handle');
  
  const hasValidHandle = handleInput.value.trim().length > 0;
  saveButton.disabled = !hasValidHandle;
  testButton.disabled = !hasValidHandle;
}

// validate and normalize bluesky handle input
function normalizeHandle(input) {
  if (!input) return '';
  
  // remove @ prefix if present
  let handle = input.trim().replace(/^@/, '');
  
  // add .bsky.social if no domain present
  if (!handle.includes('.')) {
    handle += '.bsky.social';
  }
  
  return handle;
}

// test feed loading before saving configuration
async function testConfiguration() {
  const handleInput = document.getElementById('bluesky-handle');
  const testResults = document.getElementById('test-results');
  const normalizedHandle = normalizeHandle(handleInput.value);
  
  if (!normalizedHandle) {
    showTestResults('please enter a valid handle', 'error');
    return;
  }
  
  showTestResults('testing feed...', 'loading');
  
  try {
    const response = await fetch(
      `${BACKEND_URL}/api/bluesky?handle=${encodeURIComponent(normalizedHandle)}`,
      { 
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000)
      }
    );
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data.success && data.feed && data.feed.length > 0) {
      showTestResults(`✅ found ${data.feed.length} posts for @${normalizedHandle}`, 'success');
      // update input with normalized handle
      handleInput.value = normalizedHandle;
    } else {
      showTestResults('⚠️ no posts found - handle may be private or inactive', 'warning');
    }
    
  } catch (error) {
    console.error('test failed:', error);
    showTestResults(`❌ test failed: ${error.message}`, 'error');
  }
}

// save broadcaster configuration to twitch
function saveConfiguration() {
  const handleInput = document.getElementById('bluesky-handle');
  const normalizedHandle = normalizeHandle(handleInput.value);
  
  if (!normalizedHandle) {
    showConfigStatus('please enter a valid handle', 'error');
    return;
  }
  
  const config = {
    blueskyHandle: normalizedHandle
  };
  
  try {
    // save to twitch broadcaster configuration or localStorage for testing
    console.log('attempting to save config:', config);
    console.log('window.Twitch exists:', !!window.Twitch);
    console.log('window.Twitch.ext exists:', !!(window.Twitch && window.Twitch.ext));
    
    if (window.Twitch && window.Twitch.ext && !isLocalDevelopment) {
      console.log('saving to twitch configuration');
      window.Twitch.ext.configuration.set('broadcaster', '1.0', JSON.stringify(config));
    } else {
      // fallback to localStorage for local testing
      console.log('saving to localStorage for testing');
      localStorage.setItem('bsky-twitch-config', JSON.stringify(config));
      console.log('saved to localStorage for testing:', config);
      
      // verify it was saved
      const verified = localStorage.getItem('bsky-twitch-config');
      console.log('verification - stored value:', verified);
    }
    
    showConfigStatus(`✅ configuration saved for @${normalizedHandle}`, 'success');
    
    // update input with normalized handle
    handleInput.value = normalizedHandle;
    
  } catch (error) {
    console.error('save failed:', error);
    showConfigStatus(`❌ failed to save configuration: ${error.message}`, 'error');
  }
}

// display configuration status messages
function showConfigStatus(message, type) {
  const statusEl = document.getElementById('config-status');
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
  statusEl.style.display = 'block';
  
  // auto-hide success messages after 3 seconds
  if (type === 'success') {
    setTimeout(() => {
      statusEl.style.display = 'none';
    }, 3000);
  }
}

// display test results
function showTestResults(message, type) {
  const resultsEl = document.getElementById('test-results');
  resultsEl.textContent = message;
  resultsEl.className = `status ${type}`;
  resultsEl.style.display = 'block';
}

// event listeners - initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM loaded, initializing config page');
  
  const handleInput = document.getElementById('bluesky-handle');
  const saveButton = document.getElementById('save-config');
  const testButton = document.getElementById('test-config');
  
  if (!handleInput || !saveButton || !testButton) {
    console.error('Required elements not found');
    return;
  }
  
  // load existing config if not in twitch context
  if (!window.Twitch || !window.Twitch.ext) {
    loadExistingConfig();
  }
  
  // enable buttons when handle is entered
  handleInput.addEventListener('input', function() {
    console.log('input changed:', handleInput.value);
    enableButtons();
  });
  
  // save configuration
  saveButton.addEventListener('click', function() {
    console.log('save button clicked');
    saveConfiguration();
  });
  
  // test configuration
  testButton.addEventListener('click', function() {
    console.log('test button clicked');
    testConfiguration();
  });
  
  // keyboard shortcuts
  handleInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
      console.log('enter pressed');
      // save if save button is focused or no button is focused
      if (!saveButton.disabled && (document.activeElement === saveButton || document.activeElement !== testButton)) {
        saveConfiguration();
      } else if (!testButton.disabled && document.activeElement === testButton) {
        testConfiguration();
      }
    }
  });
  
  // initial button state check
  enableButtons();
  
  console.log('config page initialized');
});