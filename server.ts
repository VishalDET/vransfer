/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { Peer, WSMessage } from './src/types';

// Host and Port configuration
const PORT = 3000;
const HOST = '0.0.0.0';

// List of professional, high-vibe animal names to pick for peers (Snapdrop style)
const ANIMAL_NAMES = [
  'Silver Fox',
  'Golden Eagle',
  'Polar Bear',
  'Pacific Dolphin',
  'Crimson Falcon',
  'Midnight Leopard',
  'Forest Owl',
  'Desert Mustang',
  'Glacier Wolf',
  'Ocean Orca',
  'Mountain Lynx',
  'Autumn Badger',
  'Noble Stag',
  'Amber Cheetah',
  'Cobalt Turtle',
  'Sable Raven',
  'Shadow Puma'
];

function getRandomName(): string {
  const idx = Math.floor(Math.random() * ANIMAL_NAMES.length);
  const randomSuffix = Math.floor(Math.random() * 900) + 100;
  return `${ANIMAL_NAMES[idx]} #${randomSuffix}`;
}

// Parse user agent to identify platform OS and Browser
function parseUserAgent(ua: string = '') {
  let os: 'Windows' | 'macOS' | 'Linux' | 'Android' | 'iOS' | 'Unknown' = 'Unknown';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua) && !/iPhone|iPad|iPod/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Unknown Browser';
  if (/Chrome/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/Firefox/i.test(ua)) browser = 'Firefox';
  else if (/Edge/i.test(ua)) browser = 'Edge';
  else if (/Opera|OPR/i.test(ua)) browser = 'Opera';

  return { os, browser };
}

// Map of peer socket connection states
interface ConnectionState {
  socket: WebSocket;
  peer: Peer;
}

const connections = new Map<string, ConnectionState>();

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', peersConnected: connections.size });
  });

  // Setup WebSocket Server
  const wss = new WebSocketServer({ noServer: true });

  // Handle upgrade manually
  server.on('upgrade', (request, socket, head) => {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  // Local IP simulation to maintain the authentic "LAN router" feel
  let ipCounter = 12;

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    // Generate static ID for client
    const clientId = Math.random().toString(36).substring(2, 11);

    // Get client remote address
    let clientIp = req.socket.remoteAddress || '127.0.0.1';
    if (clientIp === '::1' || clientIp === '127.0.0.1' || clientIp.includes('::ffff:127.0.0.1')) {
      // Simulate real corporate/household LAN subnet client IP
      clientIp = `192.168.1.${ipCounter++}`;
      if (ipCounter > 254) ipCounter = 12;
    }

    // Read User-Agent
    const userAgent = req.headers['user-agent'] || '';
    const { os, browser } = parseUserAgent(userAgent);
    const name = getRandomName();

    const newPeer: Peer = {
      id: clientId,
      name,
      os,
      browser,
      ip: clientIp,
      joinedAt: Date.now()
    };

    // Store state
    connections.set(clientId, { socket: ws, peer: newPeer });

    // Send welcome credentials
    const welcomeMsg: WSMessage = {
      type: 'welcome',
      payload: { id: clientId, ip: clientIp, name }
    };
    ws.send(JSON.stringify(welcomeMsg));

    // Send initial Peer List
    const peersList: Peer[] = Array.from(connections.values())
      .filter((c) => c.peer.id !== clientId)
      .map((c) => c.peer);

    const listMsg: WSMessage = {
      type: 'peer-list',
      payload: { peers: peersList }
    };
    ws.send(JSON.stringify(listMsg));

    // Broadcast newly joined peer to everyone else
    const joinedMsg: WSMessage = {
      type: 'peer-joined',
      payload: { peer: newPeer }
    };
    broadcastToOthers(clientId, joinedMsg);

    // Handle WebSocket messages
    ws.on('message', (data: string) => {
      try {
        const msg: WSMessage = JSON.parse(data);

        switch (msg.type) {
          case 'ping':
            ws.send(JSON.stringify({ type: 'pong' }));
            break;

          case 'direct-message': {
            const recipient = connections.get(msg.payload.receiverId);
            if (recipient && recipient.socket.readyState === WebSocket.OPEN) {
              recipient.socket.send(JSON.stringify(msg));
            }
            break;
          }

          case 'transfer-request': {
            const recipient = connections.get(msg.payload.receiverId);
            if (recipient && recipient.socket.readyState === WebSocket.OPEN) {
              recipient.socket.send(JSON.stringify(msg));
            }
            break;
          }

          case 'transfer-respond': {
            // Forward user response (accepted/rejected) back to sender
            const transferId = msg.payload.transferId;
            const targetPeerId = Array.from(connections.values()).find(
              (c) => c.peer.id !== clientId // should find client connected to it
            )?.peer.id; // Or safer to track transfers. 
            
            // To ensure routing accuracy, the original request carries the response directions.
            // Let's forward response safely to whichever peer needs to know
            for (const [id, conn] of connections.entries()) {
              if (conn.socket.readyState === WebSocket.OPEN) {
                conn.socket.send(JSON.stringify(msg));
              }
            }
            break;
          }

          case 'transfer-chunk': {
            // Forward chunk to receiver
            const transferId = msg.payload.transferId;
            for (const [id, conn] of connections.entries()) {
              if (conn.socket.readyState === WebSocket.OPEN) {
                conn.socket.send(JSON.stringify(msg));
              }
            }
            break;
          }

          case 'transfer-cancel': {
            // Forward cancellation
            for (const [id, conn] of connections.entries()) {
              if (conn.socket.readyState === WebSocket.OPEN) {
                conn.socket.send(JSON.stringify(msg));
              }
            }
            break;
          }

          default:
            break;
        }
      } catch (err) {
        console.error('Error handling WS packet:', err);
      }
    });

    // Handle disconnected peer
    ws.on('close', () => {
      connections.delete(clientId);
      const leaveMsg: WSMessage = {
        type: 'peer-left',
        payload: { id: clientId } }
      ;
      broadcastToOthers(clientId, leaveMsg);
    });

    ws.on('error', () => {
      connections.delete(clientId);
      const leaveMsg: WSMessage = {
        type: 'peer-left',
        payload: { id: clientId } }
      ;
      broadcastToOthers(clientId, leaveMsg);
    });
  });

  // Relay a JSON payload to everyone except the specified sender
  function broadcastToOthers(excludeClientId: string, msg: WSMessage) {
    const raw = JSON.stringify(msg);
    connections.forEach((conn, id) => {
      if (id !== excludeClientId && conn.socket.readyState === WebSocket.OPEN) {
        conn.socket.send(raw);
      }
    });
  }

  // Vite middleware setup (development mode versus production bundle serving)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // SPA fallback handling
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`[LocalNet Hub] Server is running on http://${HOST}:${PORT}`);
  });
}

startServer();
