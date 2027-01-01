/* ============================================================================
   BIHAR KOMBAT — Online Multiplayer Network Client (WebSocket Room Sync)
   Allows two players on DIFFERENT laptops to fight 1v1 using a 4-letter code
   or shareable direct link!
   ============================================================================ */

class NetworkClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.role = null; // 'host' | 'guest' | null
    this.roomCode = null;
    this.lanUrls = [];
    this.pingMs = null;
    this.pingTimer = null;

    this.listeners = {};
    this.lastSentInput = '';
    this.lastSendTime = 0;
  }

  on(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }

  emit(event, data) {
    (this.listeners[event] || []).forEach(fn => fn(data));
  }

  getWsUrl() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  connect() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.connected && this.ws.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }
      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
      }

      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;
      let settled = false;

      ws.addEventListener('open', () => {
        this.connected = true;
        settled = true;
        this._startPing();
        this.emit('connected');
        resolve();
      });

      ws.addEventListener('message', ev => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch (_) {
          return;
        }
        if (msg.type === 'pong') {
          this.pingMs = Math.max(1, Math.round(performance.now() - msg.t));
          this.emit('ping', this.pingMs);
          return;
        }
        if (msg.lanUrls) this.lanUrls = msg.lanUrls;
        if (msg.type === 'room_created') {
          this.role = 'host';
          this.roomCode = msg.code;
        } else if (msg.type === 'room_joined') {
          this.role = 'guest';
          this.roomCode = msg.code;
        } else if (msg.type === 'peer_left' && msg.role === 'host') {
          this.role = null;
          this.roomCode = null;
        }
        this.emit(msg.type, msg);
      });

      ws.addEventListener('close', () => {
        this.connected = false;
        this._stopPing();
        this.emit('disconnected');
        if (!settled) reject(new Error('Could not connect to multiplayer server.'));
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          reject(new Error('Multiplayer server unreachable. Make sure node server.js is running!'));
        }
      });
    });
  }

  _startPing() {
    this._stopPing();
    this.pingTimer = setInterval(() => {
      this.send({ type: 'ping', t: performance.now() });
    }, 2500);
  }

  _stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  send(obj) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(obj));
      return true;
    } catch (_) {
      return false;
    }
  }

  async createRoom(charId) {
    await this.connect();
    this.send({ type: 'create', charId });
  }

  async joinRoom(code, charId) {
    await this.connect();
    this.send({ type: 'join', code: String(code || '').trim().toUpperCase(), charId });
  }

  updateSelection(charId, ready) {
    this.send({ type: 'select', charId, ready });
  }

  startMatch() {
    this.send({ type: 'start_match' });
  }

  sendInput(input, pressed) {
    if (this.role !== 'guest') return;
    const now = performance.now();
    const compact = {
      i: {
        l: input.left ? 1 : 0,
        r: input.right ? 1 : 0,
        u: input.up ? 1 : 0,
        d: input.down ? 1 : 0,
        b: input.block ? 1 : 0
      },
      p: {
        l: pressed.left ? 1 : 0,
        r: pressed.right ? 1 : 0,
        u: pressed.up ? 1 : 0,
        lp: pressed.lp ? 1 : 0,
        hp: pressed.hp ? 1 : 0,
        lk: pressed.lk ? 1 : 0,
        hk: pressed.hk ? 1 : 0,
        sp: pressed.special ? 1 : 0,
        dg: pressed.dodge ? 1 : 0
      }
    };
    const sig = JSON.stringify(compact);
    const hasPress = Object.values(compact.p).some(v => v === 1);
    if (hasPress || sig !== this.lastSentInput || now - this.lastSendTime > 90) {
      this.lastSentInput = sig;
      this.lastSendTime = now;
      this.send({ type: 'input', ...compact });
    }
  }

  sendSnapshot(snap) {
    if (this.role !== 'host') return;
    this.send({ type: 'snapshot', s: snap });
  }

  sendFxEvent(ev) {
    if (this.role !== 'host') return;
    this.send({ type: 'fx_event', ev });
  }

  sendVictory(winnerSlot, winnerCharId, matchToken) {
    if (this.role !== 'host') return;
    this.send({ type: 'victory', winnerSlot, winnerCharId, matchToken });
  }

  leaveRoom() {
    if (this.connected) {
      this.send({ type: 'leave' });
    }
    this.role = null;
    this.roomCode = null;
  }

  getShareUrl(code) {
    const base = (this.lanUrls && this.lanUrls.length > 0 && /localhost|127\.0\.0\.1/.test(window.location.hostname))
      ? this.lanUrls[0].url
      : window.location.origin;
    return `${base}/?room=${encodeURIComponent(code || this.roomCode || '')}`;
  }
}

window.BK_NET = new NetworkClient();
