/* ============================================================================
   BIHAR KOMBAT — Zero-Dependency HTTP + WebSocket Multiplayer Server
   Serves the game files AND powers real-time 1v1 room-code matchmaking across
   different laptops (same Wi-Fi LAN or over any public tunnel / host).
   Run:  node server.js
   ============================================================================ */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.env.PORT) || 8765;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon'
};

// ---- Utility: Get LAN IPv4 addresses ----
function getLanUrls() {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const [name, list] of Object.entries(nets)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push({
          iface: name,
          ip: info.address,
          url: `http://${info.address}:${PORT}`
        });
      }
    }
  }
  // Prefer Wi-Fi / non-VirtualBox addresses first
  urls.sort((a, b) => {
    const score = u => (/wi-?fi|wlan|en\d/i.test(u.iface) ? 0 : 1) + (/\.56\.1$/.test(u.ip) ? 2 : 0);
    return score(a) - score(b);
  });
  return urls;
}

// ---- Minimal RFC 6455 WebSocket helpers ----
function encodeWsFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendJson(client, obj) {
  if (!client || client.closed || !client.socket.writable) return;
  try {
    client.socket.write(encodeWsFrame(JSON.stringify(obj)));
  } catch (_) {}
}

function parseWsFrames(buffer, onMessage, onClose, onPing) {
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const b0 = buffer[offset];
    const b1 = buffer[offset + 1];
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let payloadLen = b1 & 0x7f;
    let pos = offset + 2;

    if (payloadLen === 126) {
      if (pos + 2 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(pos);
      pos += 2;
    } else if (payloadLen === 127) {
      if (pos + 8 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(pos));
      pos += 8;
    }

    const maskLen = masked ? 4 : 0;
    if (pos + maskLen + payloadLen > buffer.length) break;

    let mask;
    if (masked) {
      mask = buffer.subarray(pos, pos + 4);
      pos += 4;
    }
    const raw = Buffer.from(buffer.subarray(pos, pos + payloadLen));
    if (masked) {
      for (let i = 0; i < raw.length; i++) raw[i] ^= mask[i & 3];
    }
    offset = pos + payloadLen;

    if (opcode === 0x08) {
      onClose();
      return Buffer.alloc(0);
    } else if (opcode === 0x09) {
      onPing(raw);
    } else if (opcode === 0x01) {
      onMessage(raw.toString('utf8'));
    }
  }
  return buffer.subarray(offset);
}

// ---- Room Manager ----
const rooms = new Map(); // code -> { code, host, guest, hostChar, guestChar, guestReady, createdAt }

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? generateCode() : code;
}

function broadcastRoomState(room) {
  const msg = {
    type: 'room_state',
    code: room.code,
    hasGuest: !!room.guest,
    hostChar: room.hostChar,
    guestChar: room.guestChar,
    guestReady: !!room.guestReady,
    lanUrls: getLanUrls()
  };
  sendJson(room.host, msg);
  sendJson(room.guest, msg);
}

function leaveCurrentRoom(client) {
  const code = client.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  client.roomCode = null;
  if (!room) return;

  if (room.host === client) {
    if (room.guest) {
      sendJson(room.guest, { type: 'peer_left', role: 'host' });
      room.guest.roomCode = null;
    }
    rooms.delete(code);
  } else if (room.guest === client) {
    room.guest = null;
    room.guestReady = false;
    sendJson(room.host, { type: 'peer_left', role: 'guest' });
    broadcastRoomState(room);
  }
}

function handleClientMessage(client, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch (_) {
    return;
  }

  switch (msg.type) {
    case 'create': {
      leaveCurrentRoom(client);
      const code = generateCode();
      const room = {
        code,
        host: client,
        guest: null,
        hostChar: msg.charId || 'ganeshsir',
        guestChar: 'chotapandit',
        guestReady: false,
        createdAt: Date.now()
      };
      rooms.set(code, room);
      client.roomCode = code;
      client.role = 'host';
      sendJson(client, {
        type: 'room_created',
        code,
        role: 'host',
        lanUrls: getLanUrls()
      });
      broadcastRoomState(room);
      break;
    }

    case 'join': {
      leaveCurrentRoom(client);
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(client, { type: 'error', message: `Room "${code}" not found. Check the code & try again.` });
        return;
      }
      if (room.guest) {
        sendJson(client, { type: 'error', message: `Room "${code}" is already full (2 players max).` });
        return;
      }
      room.guest = client;
      room.guestChar = msg.charId || 'chotapandit';
      room.guestReady = false;
      client.roomCode = code;
      client.role = 'guest';
      sendJson(client, {
        type: 'room_joined',
        code,
        role: 'guest',
        hostChar: room.hostChar,
        guestChar: room.guestChar
      });
      broadcastRoomState(room);
      break;
    }

    case 'select': {
      const room = rooms.get(client.roomCode);
      if (!room) return;
      if (client === room.host) {
        room.hostChar = msg.charId || room.hostChar;
      } else if (client === room.guest) {
        room.guestChar = msg.charId || room.guestChar;
        if (typeof msg.ready === 'boolean') room.guestReady = msg.ready;
      }
      broadcastRoomState(room);
      break;
    }

    case 'start_match': {
      const room = rooms.get(client.roomCode);
      if (!room || client !== room.host || !room.guest) return;
      const payload = {
        type: 'start_match',
        p1Char: room.hostChar,
        p2Char: room.guestChar,
        matchSeed: Date.now()
      };
      sendJson(room.host, payload);
      sendJson(room.guest, payload);
      break;
    }

    // Ultra-fast relay messages between Host & Guest!
    case 'input': {
      const room = rooms.get(client.roomCode);
      if (!room || !room.host || client !== room.guest) return;
      sendJson(room.host, msg);
      break;
    }

    case 'snapshot':
    case 'fx_event':
    case 'victory': {
      const room = rooms.get(client.roomCode);
      if (!room || !room.guest || client !== room.host) return;
      sendJson(room.guest, msg);
      break;
    }

    case 'rematch_request': {
      const room = rooms.get(client.roomCode);
      if (!room) return;
      const target = client === room.host ? room.guest : room.host;
      sendJson(target, { type: 'rematch_request', from: client.role });
      break;
    }

    case 'leave': {
      leaveCurrentRoom(client);
      break;
    }

    case 'ping': {
      sendJson(client, { type: 'pong', t: msg.t });
      break;
    }
  }
}

// ---- HTTP Static File Server (supports MP3 Range requests cleanly!) ----
const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (urlObj.pathname === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      port: PORT,
      lanUrls: getLanUrls(),
      activeRooms: rooms.size
    }));
    return;
  }

  let relPath = decodeURIComponent(urlObj.pathname);
  if (relPath === '/' || relPath === '') relPath = '/index.html';
  const safePath = path.normalize(relPath).replace(/^(\.\.[\/\\])+/, '');
  const fullPath = path.join(ROOT, safePath);

  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const range = req.headers.range;

    if (range && ext === '.mp3') {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      const chunkSize = (end - start) + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stats.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType
      });
      fs.createReadStream(fullPath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stats.size,
        'Cache-Control': 'no-cache'
      });
      fs.createReadStream(fullPath).pipe(res);
    }
  });
});

// ---- WebSocket Upgrade Handler ----
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
  socket.setNoDelay(true);

  const client = { socket, closed: false, roomCode: null, role: null };
  let buf = Buffer.alloc(0);

  const cleanup = () => {
    if (client.closed) return;
    client.closed = true;
    leaveCurrentRoom(client);
    try { socket.end(); } catch (_) {}
  };

  socket.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    buf = parseWsFrames(
      buf,
      text => handleClientMessage(client, text),
      cleanup,
      pingData => {
        if (!client.closed && socket.writable) {
          const pong = Buffer.concat([Buffer.from([0x8a, pingData.length]), pingData]);
          socket.write(pong);
        }
      }
    );
  });

  socket.on('close', cleanup);
  socket.on('end', cleanup);
  socket.on('error', cleanup);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🔥 BIHAR KOMBAT Multiplayer Server is LIVE!`);
  console.log(`   This laptop:   http://localhost:${PORT}`);
  const lans = getLanUrls();
  if (lans.length > 0) {
    console.log(`   Friend laptop (same Wi-Fi): ${lans[0].url}`);
  }
  console.log(`   WebSocket rooms ready!\n`);
});
