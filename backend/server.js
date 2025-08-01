import { createServer } from 'http';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import handler from './api/bluesky.js';

// set NODE_ENV to development for local testing
process.env.NODE_ENV = 'development';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const server = createServer(async (req, res) => {
  // Parse URL
  const url = new URL(req.url, `http://${req.headers.host}`);
  
  // Route to our API handler
  if (url.pathname === '/api/bluesky') {
    // Convert Node.js request to Vercel-style request
    const query = Object.fromEntries(url.searchParams);
    const vercelReq = { method: req.method, query };
    const vercelRes = {
      setHeader: (name, value) => res.setHeader(name, value),
      status: (code) => {
        res.statusCode = code;
        return vercelRes;
      },
      json: (data) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(data));
      },
      end: () => res.end()
    };
    
    await handler(vercelReq, vercelRes);
  } else {
    res.statusCode = 404;
    res.end('Not Found');
  }
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
});