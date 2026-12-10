/**
 * SSS Real-Time WebSocket Server
 * Enables instant bidirectional messaging between Web clients and Android App.
 *
 * Usage:
 *   cd web
 *   npm install ws  (or node server.js if ws is installed)
 *   node server.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;

// HTTP Server to serve static index.html web client
const server = http.createServer((req, res) => {
  let filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);
  let extname = path.extname(filePath);
  let contentType = 'text/html';

  if (extname === '.js') contentType = 'text/javascript';
  if (extname === '.css') contentType = 'text/css';

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500);
        res.end('Server Error: ' + error.code);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

let WebSocketServer;
try {
  WebSocketServer = require('ws').Server;
} catch (e) {
  console.log('Notice: "ws" package not found locally. To enable WebSocket server run: npm install ws');
}

if (WebSocketServer) {
  const wss = new WebSocketServer({ server });
  const clients = new Set();

  wss.on('connection', (ws) => {
    clients.add(ws);
    console.log('[SSS Server] Client connected. Total clients:', clients.size);

    ws.on('message', (message) => {
      console.log('[SSS Server] Received:', message.toString());
      // Broadcast received message to all connected clients (web & Android)
      for (let client of clients) {
        if (client.readyState === 1) { // 1 = OPEN
          client.send(message.toString());
        }
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      console.log('[SSS Server] Client disconnected. Total clients:', clients.size);
    });
  });
}

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` SSS Real-Time Web Companion Server Running`);
  console.log(` Web Client URL    : http://localhost:${PORT}`);
  console.log(` Android Emulator : ws://10.0.2.2:${PORT}`);
  console.log(`====================================================`);
});
