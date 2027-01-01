/* ============================================================================
   BIHAR KOMBAT — Main Game Controller
   Supports ALL 3 modes cleanly:
   - 'cpu'    : 1 vs Computer (unified easy controls: A/D or Arrows!)
   - 'local'  : Local 2P on 1 keyboard (classic split P1/P2 controls)
   - 'online' : Online 1v1 from DIFFERENT laptops (WebSocket Host/Guest sync)
   ============================================================================ */

class GameController {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;

    this.W = window.BK_CONFIG.WIDTH;
    this.H = window.BK_CONFIG.HEIGHT;
    this.canvas.width = this.W;
    this.canvas.height = this.H;

    this.arena = new window.BiharArena();
    this.renderer = new window.FighterRenderer();
    this.fx = new window.EffectsEngine();
    this.audio = window.BK_AUDIO;
    this.net = window.BK_NET;

    this.p1 = new window.Fighter('p1', 'ganeshsir', 360, 1);
    this.p2 = new window.Fighter('p2', 'chotapandit', 920, -1);

    // Input state tracking (Keyboard + Mobile Multi-Touch!)
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.touchDown = new Set();
    this.touchPressed = new Set();
    this.mobileControls = null;

    // Match & mode state
    this.screen = 'menu'; // menu, select, vs, fight, winner
    this.phase = 'intro'; // intro, active, round_over, match_over
    this.mode = 'cpu';    // 'cpu' | 'local' | 'online'
    this.vsCpu = true;
    this.paused = false;

    // Online sync state
    this.remoteInput = { left: false, right: false, up: false, down: false, block: false };
    this.remotePressedQueue = [];
    this.netSendAccum = 0;
    this.lastRoundAnnounced = null;

    this.roundNumber = 1;
    this.timer = window.BK_CONFIG.ROUND_TIME;
    this.phaseTimer = 0;
    this.matchWinner = null;
    this.matchToken = null;
    this.lastMatchId = 0;

    // Camera state
    this.camX = this.W / 2;
    this.camY = this.H / 2;
    this.camZoom = 1;

    // CPU AI cooldown
    this.cpuThinkTimer = 0;
    this.cpuAction = 'idle';

    this.elapsed = 0;
    this.lastFrame = performance.now();

    this._bindEvents();
    this._bindNetworkEvents();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  get isOnlineHost() {
    return this.mode === 'online' && this.net && this.net.role === 'host';
  }
  get isOnlineGuest() {
    return this.mode === 'online' && this.net && this.net.role === 'guest';
  }

  _bindEvents() {
    const preventKeys = new Set([
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'
    ]);

    window.addEventListener('keydown', e => {
      // Do not hijack keys while typing room code!
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (preventKeys.has(e.code)) e.preventDefault();
      this.audio.unlock();
      if (!this.keysDown.has(e.code)) {
        this.keysPressed.add(e.code);
      }
      this.keysDown.add(e.code);

      if (e.code === 'Escape' && this.screen === 'fight' && !this.isOnlineGuest) {
        this.togglePause();
      }
    }, { passive: false });

    window.addEventListener('keyup', e => {
      this.keysDown.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keysDown.clear();
      this.keysPressed.clear();
      this.clearTouchActions();
    });
  }

  attachMobileControls(mc) {
    this.mobileControls = mc;
  }

  setTouchAction(action, isDown) {
    if (isDown) {
      if (!this.touchDown.has(action)) {
        this.touchPressed.add(action);
      }
      this.touchDown.add(action);
    } else {
      this.touchDown.delete(action);
    }
  }

  clearTouchActions() {
    this.touchDown.clear();
    this.touchPressed.clear();
  }

  _bindNetworkEvents() {
    if (!this.net) return;

    // Host receives Guest's live inputs
    this.net.on('input', msg => {
      if (!this.isOnlineHost) return;
      const i = msg.i || {};
      this.remoteInput = {
        left: !!i.l,
        right: !!i.r,
        up: !!i.u,
        down: !!i.d,
        block: !!i.b,
        lp: false, hp: false, lk: false, hk: false, special: false, dodge: false
      };
      const p = msg.p || {};
      const pressed = {
        left: !!p.l,
        right: !!p.r,
        up: !!p.u,
        lp: !!p.lp,
        hp: !!p.hp,
        lk: !!p.lk,
        hk: !!p.hk,
        special: !!p.sp,
        dodge: !!p.dg
      };
      if (Object.values(pressed).some(Boolean)) {
        this.remotePressedQueue.push(pressed);
      }
    });

    // Guest receives authoritative state snapshots from Host
    this.net.on('snapshot', msg => {
      if (!this.isOnlineGuest || !msg.s) return;
      this._applySnapshot(msg.s);
    });

    // Guest receives live combat FX & SFX events
    this.net.on('fx_event', msg => {
      if (!this.isOnlineGuest || !msg.ev) return;
      this._applyFxEvent(msg.ev);
    });

    // Guest receives final Victory trigger (ONLY winner's uploaded MP3 plays!)
    this.net.on('victory', msg => {
      if (!this.isOnlineGuest) return;
      const winner = msg.winnerSlot === 'p1' ? this.p1 : this.p2;
      if (msg.winnerCharId) winner.setCharacter(msg.winnerCharId);
      this.matchToken = msg.matchToken || `remote_${Date.now()}`;
      this.phase = 'match_over';
      this.screen = 'winner';
      this.matchWinner = winner;
      winner.state = 'win';
      this.ui.hideAnnouncement();
      this.fx.spawnVictoryConfetti(90);
      this.audio.playVictoryAudio(winner.charId, this.matchToken, false);
      this.ui.showWinner(winner);
    });
  }

  _wrapFxForNetwork(targetFx) {
    // Only emit FX events over WebSocket when acting as Online Host
    if (!this.isOnlineHost) return targetFx;
    const net = this.net;
    return {
      shake: (mag, dur) => { targetFx.shake(mag, dur); net.sendFxEvent({ k: 'shake', mag, dur }); },
      hitstop: dur => { targetFx.hitstop(dur); },
      slowMo: (scale, dur) => { targetFx.slowMo(scale, dur); net.sendFxEvent({ k: 'slowMo', scale, dur }); },
      flash: (color, alpha) => { targetFx.flash(color, alpha); net.sendFxEvent({ k: 'flash', color, alpha }); },
      dimForSpecial: a => { targetFx.dimForSpecial(a); net.sendFxEvent({ k: 'dim', a }); },
      speedLines: (c, d) => { targetFx.speedLines(c, d); net.sendFxEvent({ k: 'speed', c, d }); },
      spawnHitSparks: (x, y, c, n, h) => { targetFx.spawnHitSparks(x, y, c, n, h); net.sendFxEvent({ k: 'sparks', x, y, c, n, h }); },
      spawnBlockSparks: (x, y) => { targetFx.spawnBlockSparks(x, y); net.sendFxEvent({ k: 'block', x, y }); },
      spawnDust: (x, y, dir, n) => { targetFx.spawnDust(x, y, dir, n); },
      spawnCallout: (text, x, y, c, s) => { targetFx.spawnCallout(text, x, y, c, s); net.sendFxEvent({ k: 'callout', text, x, y, c, s }); },
      spawnLightning: (x, y) => { targetFx.spawnLightning(x, y); net.sendFxEvent({ k: 'lightning', x, y }); }
    };
  }

  _applyFxEvent(ev) {
    switch (ev.k) {
      case 'shake': this.fx.shake(ev.mag, ev.dur); break;
      case 'slowMo': this.fx.slowMo(ev.scale, ev.dur); break;
      case 'flash': this.fx.flash(ev.color, ev.alpha); break;
      case 'dim': this.fx.dimForSpecial(ev.a); break;
      case 'speed': this.fx.speedLines(ev.c, ev.d); break;
      case 'sparks':
        this.fx.spawnHitSparks(ev.x, ev.y, ev.c, ev.n, ev.h);
        this.audio.playHit(!!ev.h);
        break;
      case 'block':
        this.fx.spawnBlockSparks(ev.x, ev.y);
        this.audio.playBlock();
        break;
      case 'callout': this.fx.spawnCallout(ev.text, ev.x, ev.y, ev.c, ev.s); break;
      case 'lightning':
        this.fx.spawnLightning(ev.x, ev.y);
        this.audio.playSpecial('thunder');
        break;
      case 'gong': this.audio.playRoundGong(); break;
      case 'ko': this.audio.playKO(); break;
    }
  }

  _serializeFighter(f) {
    return {
      x: Math.round(f.x * 10) / 10,
      y: Math.round(f.y * 10) / 10,
      vx: Math.round(f.vx),
      vy: Math.round(f.vy),
      facing: f.facing,
      hp: Math.round(f.hp * 10) / 10,
      energy: Math.round(f.energy * 10) / 10,
      state: f.state,
      stateTimer: Math.round(f.stateTimer * 1000) / 1000,
      crouching: f.crouching,
      roundsWon: f.roundsWon,
      comboCount: f.comboCount,
      hitFlashTimer: Math.round(f.hitFlashTimer * 100) / 100,
      atkKey: f.activeAttack ? f.activeAttack.key : null,
      spId: f.activeSpecial ? f.activeSpecial.id : null
    };
  }

  _applyFighterState(f, s) {
    f.x += (s.x - f.x) * 0.55;
    f.y += (s.y - f.y) * 0.55;
    if (Math.abs(s.x - f.x) > 120) f.x = s.x;
    if (Math.abs(s.y - f.y) > 120) f.y = s.y;
    f.vx = s.vx;
    f.vy = s.vy;
    f.facing = s.facing;
    f.hp = s.hp;
    f.energy = s.energy;
    f.state = s.state;
    f.stateTimer = s.stateTimer;
    f.crouching = s.crouching;
    f.roundsWon = s.roundsWon;
    f.comboCount = s.comboCount;
    f.hitFlashTimer = s.hitFlashTimer;

    if (s.atkKey && window.BK_CONFIG.ATTACKS[s.atkKey]) {
      f.activeAttack = { ...window.BK_CONFIG.ATTACKS[s.atkKey], key: s.atkKey };
    } else {
      f.activeAttack = null;
    }
    if (s.spId) {
      f.activeSpecial = f.cfg.specials.find(sp => sp.id === s.spId) || null;
    } else {
      f.activeSpecial = null;
    }
  }

  _applySnapshot(s) {
    this._applyFighterState(this.p1, s.p1);
    this._applyFighterState(this.p2, s.p2);
    this.timer = s.timer;
    this.roundNumber = s.roundNumber;
    this.phase = s.phase;

    if (s.announceText) {
      if (this.lastRoundAnnounced !== s.announceText) {
        this.lastRoundAnnounced = s.announceText;
        this.ui.showAnnouncement(s.announceText, s.announceStyle || 'gold');
      }
    } else if (this.lastRoundAnnounced) {
      this.lastRoundAnnounced = null;
      this.ui.hideAnnouncement();
    }
    this.ui.updateHUD(this);
  }

  setMode(mode) {
    this.mode = mode; // 'cpu' | 'local' | 'online'
    this.vsCpu = (mode === 'cpu');
  }

  setSelection(p1Char, p2Char, mode) {
    this.p1.setCharacter(p1Char);
    this.p2.setCharacter(p2Char);
    if (mode) this.setMode(mode);
  }

  startMatch(customSeed) {
    this.lastMatchId++;
    this.matchToken = `match_${customSeed || this.lastMatchId}_${Date.now()}`;
    this.audio.resetVictoryLock();
    this.audio.startBGM();

    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.roundNumber = 1;
    this.matchWinner = null;
    this.paused = false;
    this.remotePressedQueue = [];
    this.lastRoundAnnounced = null;

    this.screen = 'fight';
    this._startRound();
    this.ui.showScreen('fight');
    this.ui.updateHUD(this);
  }

  _startRound() {
    this.fx.clear();
    this.p1.resetForRound(360, 1);
    this.p2.resetForRound(920, -1);
    this.timer = window.BK_CONFIG.ROUND_TIME;
    this.phase = 'intro';
    this.phaseTimer = 1.95;

    const label = this.roundNumber === 3 ? 'FINAL ROUND!' : `ROUND ${this.roundNumber}`;
    this.currentAnnounce = { text: label, style: 'gold' };
    this.ui.showAnnouncement(label, 'gold');
    this.audio.playRoundGong();
    if (this.isOnlineHost) this.net.sendFxEvent({ k: 'gong' });
  }

  togglePause() {
    if (this.screen !== 'fight' || this.phase === 'match_over' || this.isOnlineGuest) return;
    this.paused = !this.paused;
    this.ui.setPaused(this.paused);
  }

  replayVictorySequence() {
    if (!this.matchWinner) return;
    this.fx.confetti = [];
    this.fx.spawnVictoryConfetti(85);
    this.fx.flash(this.matchWinner.cfg.accent, 0.35);
    this.audio.playVictoryAudio(this.matchWinner.charId, this.matchToken, true);
  }

  returnToMenu() {
    this.paused = false;
    if (this.mode === 'online' && this.net) {
      this.net.leaveRoom();
    }
    this.audio.stopVictoryAudio();
    this.audio.startBGM();
    this.fx.clear();
    this.p1.resetForRound(360, 1);
    this.p2.resetForRound(920, -1);
    this.screen = 'menu';
    this.ui.showScreen('menu');
  }

  _getInput(slot) {
    const map = window.BK_CONFIG.CONTROLS[slot];
    const input = {};
    const pressed = {};
    for (const [action, code] of Object.entries(map)) {
      if (action === 'label') continue;
      input[action] = this.keysDown.has(code);
      pressed[action] = this.keysPressed.has(code);
    }
    return { input, pressed };
  }

  // Unified super-comfortable single-device control reader (Keyboard + Mobile Touch!)
  _getSoloInput() {
    const map = window.BK_CONFIG.CONTROLS.solo;
    const input = {};
    const pressed = {};
    for (const [action, codes] of Object.entries(map)) {
      input[action] = codes.some(c => this.keysDown.has(c)) || this.touchDown.has(action);
      pressed[action] = codes.some(c => this.keysPressed.has(c)) || this.touchPressed.has(action);
    }
    return { input, pressed };
  }

  _getRemoteGuestInput() {
    const input = { ...this.remoteInput };
    const pressed = {
      left: false, right: false, up: false,
      lp: false, hp: false, lk: false, hk: false, special: false, dodge: false
    };
    while (this.remotePressedQueue.length > 0) {
      const q = this.remotePressedQueue.shift();
      for (const k of Object.keys(pressed)) {
        if (q[k]) pressed[k] = true;
      }
    }
    return { input, pressed };
  }

  _getCpuInput(dt) {
    const input = { left: false, right: false, up: false, down: false, lp: false, hp: false, lk: false, hk: false, block: false, special: false, dodge: false };
    const pressed = { ...input };
    const dist = Math.abs(this.p1.x - this.p2.x);
    const towardsLeft = this.p1.x < this.p2.x;

    this.cpuThinkTimer -= dt;
    if (this.cpuThinkTimer <= 0) {
      this.cpuThinkTimer = 0.22 + Math.random() * 0.24;
      const r = Math.random();
      if (dist > 220) {
        this.cpuAction = r < 0.72 ? 'approach' : (r < 0.9 ? 'special_range' : 'jump_in');
      } else if (dist > 135) {
        this.cpuAction = r < 0.45 ? 'approach' : (r < 0.7 ? 'kick' : (r < 0.85 ? 'special' : 'block'));
      } else {
        if (this.p1.state === 'attack' && r < 0.48) this.cpuAction = 'block';
        else if (r < 0.24) this.cpuAction = 'lp';
        else if (r < 0.42) this.cpuAction = 'hp';
        else if (r < 0.58) this.cpuAction = 'lk';
        else if (r < 0.72) this.cpuAction = 'hk';
        else if (r < 0.86 && this.p2.energy >= 28) this.cpuAction = 'special';
        else this.cpuAction = 'back';
      }
    }

    if (this.cpuAction === 'approach') {
      input.left = towardsLeft;
      input.right = !towardsLeft;
    } else if (this.cpuAction === 'back') {
      input.left = !towardsLeft;
      input.right = towardsLeft;
    } else if (this.cpuAction === 'block') {
      input.block = true;
    } else if (this.cpuAction === 'jump_in') {
      pressed.up = true;
      input.left = towardsLeft;
      input.right = !towardsLeft;
      this.cpuAction = 'approach';
    } else if (this.cpuAction === 'kick') {
      pressed.lk = Math.random() < 0.5;
      pressed.hk = !pressed.lk;
      this.cpuAction = 'idle';
    } else if (['lp', 'hp', 'lk', 'hk'].includes(this.cpuAction)) {
      pressed[this.cpuAction] = true;
      this.cpuAction = 'idle';
    } else if (this.cpuAction === 'special' || this.cpuAction === 'special_range') {
      if (this.p2.energy >= 42 && this.cpuAction === 'special_range') {
        input.left = towardsLeft;
        input.right = !towardsLeft;
      }
      pressed.special = true;
      this.cpuAction = 'idle';
    }
    return { input, pressed };
  }

  _rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  _resolvePushbox() {
    const minDist = 66;
    const dx = this.p2.x - this.p1.x;
    const adx = Math.abs(dx);
    const dy = Math.abs(this.p2.y - this.p1.y);
    if (adx < minDist && dy < 120) {
      const push = (minDist - adx) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      this.p1.x = Math.max(window.BK_CONFIG.LEFT_WALL, this.p1.x - sign * push);
      this.p2.x = Math.min(window.BK_CONFIG.RIGHT_WALL, this.p2.x + sign * push);
    }
  }

  _resolveCombat(fxProxy) {
    const hb1 = this.p1.getActiveHitbox();
    if (hb1 && this._rectsOverlap(hb1, this.p2.hurtbox)) {
      if (hb1.isSpecial) {
        if (this.p1.specialHitTick <= 0) {
          this.p2.receiveHit(hb1, this.p1, this.audio, fxProxy);
          this.p1.specialHitsRemaining--;
          this.p1.specialHitTick = hb1.data.multiHits ? 0.13 : 0.4;
        }
      } else {
        this.p2.receiveHit(hb1, this.p1, this.audio, fxProxy);
        this.p1.attackHasHit = true;
      }
    }

    const hb2 = this.p2.getActiveHitbox();
    if (hb2 && this._rectsOverlap(hb2, this.p1.hurtbox)) {
      if (hb2.isSpecial) {
        if (this.p2.specialHitTick <= 0) {
          this.p1.receiveHit(hb2, this.p2, this.audio, fxProxy);
          this.p2.specialHitsRemaining--;
          this.p2.specialHitTick = hb2.data.multiHits ? 0.13 : 0.4;
        }
      } else {
        this.p1.receiveHit(hb2, this.p2, this.audio, fxProxy);
        this.p2.attackHasHit = true;
      }
    }
  }

  _endRound(winner, reason) {
    if (this.phase !== 'active') return;
    this.phase = 'round_over';
    this.phaseTimer = 2.6;

    this.audio.playKO();
    this.fx.slowMo(0.28, 0.9);
    this.fx.shake(20, 0.45);
    this.fx.flash('#fff2b8', 0.65);

    if (this.isOnlineHost) {
      this.net.sendFxEvent({ k: 'ko' });
      this.net.sendFxEvent({ k: 'slowMo', scale: 0.28, dur: 0.9 });
      this.net.sendFxEvent({ k: 'shake', mag: 20, dur: 0.45 });
      this.net.sendFxEvent({ k: 'flash', color: '#fff2b8', alpha: 0.65 });
    }

    if (winner) {
      winner.roundsWon++;
      winner.state = 'win';
      const loser = winner === this.p1 ? this.p2 : this.p1;
      if (loser.state !== 'ko') loser.state = 'knockdown';
      const koTxt = reason === 'time' ? 'TIME OVER!' : 'K.O.!';
      this.currentAnnounce = { text: koTxt, style: 'red' };
      this.ui.showAnnouncement(koTxt, 'red');
      setTimeout(() => {
        if (this.phase === 'round_over') {
          const wt = `${winner.cfg.shortName} WINS ROUND!`;
          this.currentAnnounce = { text: wt, style: 'gold' };
          this.ui.showAnnouncement(wt, 'gold');
        }
      }, 1050);
    } else {
      this.currentAnnounce = { text: 'DOUBLE K.O.!', style: 'gold' };
      this.ui.showAnnouncement('DOUBLE K.O.!', 'gold');
    }

    this.ui.updateHUD(this);
  }

  _updateGuest(dt) {
    // Send Guest's own laptop inputs (works with BOTH WASD and Arrow keys!)
    const { input, pressed } = this._getSoloInput();
    this.net.sendInput(input, pressed);

    this.fx.update(dt);
    // Smooth trailing HP bars on Guest
    [this.p1, this.p2].forEach(f => {
      if (f.displayHp > f.hp) f.displayHp = Math.max(f.hp, f.displayHp - dt * 36);
      else f.displayHp = f.hp;
    });
    this.ui.updateHUD(this);
  }

  _updateFight(dt) {
    if (this.isOnlineGuest) {
      this._updateGuest(dt);
      return;
    }
    if (this.paused) return;

    this.fx.update(dt);
    const fxProxy = this._wrapFxForNetwork(this.fx);
    const simDt = this.fx.hitstopTimer > 0 ? 0 : dt * this.fx.slowMoScale;

    if (this.phase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer < 0.72 && this.phaseTimer > 0.65) {
        this.currentAnnounce = { text: 'FIGHT!', style: 'fire' };
        this.ui.showAnnouncement('FIGHT!', 'fire');
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'active';
        this.currentAnnounce = null;
        this.ui.hideAnnouncement();
      }
      this.p1.update(dt, {}, {}, this.p2, this.audio, fxProxy, true);
      this.p2.update(dt, {}, {}, this.p1, this.audio, fxProxy, true);
    } else if (this.phase === 'active') {
      this.timer = Math.max(0, this.timer - simDt);

      // Clean single-player controls on VS Computer and Online Host!
      const p1Ctrl = (this.mode === 'cpu' || this.mode === 'online')
        ? this._getSoloInput()
        : this._getInput('p1');
      const p2Ctrl = this.mode === 'cpu'
        ? this._getCpuInput(simDt)
        : (this.isOnlineHost ? this._getRemoteGuestInput() : this._getInput('p2'));

      if (simDt > 0) {
        this.p1.update(simDt, p1Ctrl.input, p1Ctrl.pressed, this.p2, this.audio, fxProxy, false);
        this.p2.update(simDt, p2Ctrl.input, p2Ctrl.pressed, this.p1, this.audio, fxProxy, false);
        this._resolvePushbox();
        this._resolveCombat(fxProxy);

        if (this.p1.hp <= 0 && this.p2.hp <= 0) {
          this._endRound(null, 'ko');
        } else if (this.p1.hp <= 0) {
          this._endRound(this.p2, 'ko');
        } else if (this.p2.hp <= 0) {
          this._endRound(this.p1, 'ko');
        } else if (this.timer <= 0) {
          if (this.p1.hp > this.p2.hp) this._endRound(this.p1, 'time');
          else if (this.p2.hp > this.p1.hp) this._endRound(this.p2, 'time');
          else this._endRound(null, 'time');
        }
      }
    } else if (this.phase === 'round_over') {
      this.phaseTimer -= dt;
      if (simDt > 0) {
        this.p1.update(simDt, {}, {}, this.p2, this.audio, fxProxy, true);
        this.p2.update(simDt, {}, {}, this.p1, this.audio, fxProxy, true);
      }
      if (this.phaseTimer <= 0) {
        const need = window.BK_CONFIG.ROUNDS_TO_WIN;
        if (this.p1.roundsWon >= need) {
          this._declareMatchWinner(this.p1);
        } else if (this.p2.roundsWon >= need) {
          this._declareMatchWinner(this.p2);
        } else if (this.roundNumber >= 3) {
          const w = this.p1.roundsWon > this.p2.roundsWon ? this.p1
            : (this.p2.roundsWon > this.p1.roundsWon ? this.p2
            : (this.p1.hp >= this.p2.hp ? this.p1 : this.p2));
          this._declareMatchWinner(w);
        } else {
          this.roundNumber++;
          this._startRound();
        }
      }
    } else if (this.phase === 'match_over') {
      if (this.matchWinner) {
        this.matchWinner.update(dt, {}, {}, null, this.audio, fxProxy, true);
      }
    }

    // Broadcast authoritative snapshot at ~30Hz when hosting online!
    if (this.isOnlineHost) {
      this.netSendAccum += dt;
      if (this.netSendAccum >= 0.032) {
        this.netSendAccum = 0;
        this.net.sendSnapshot({
          p1: this._serializeFighter(this.p1),
          p2: this._serializeFighter(this.p2),
          timer: Math.ceil(this.timer),
          roundNumber: this.roundNumber,
          phase: this.phase,
          announceText: this.currentAnnounce ? this.currentAnnounce.text : null,
          announceStyle: this.currentAnnounce ? this.currentAnnounce.style : 'gold'
        });
      }
    }

    this.ui.updateHUD(this);
  }

  _declareMatchWinner(winner) {
    this.phase = 'match_over';
    this.screen = 'winner';
    this.matchWinner = winner;
    winner.state = 'win';
    this.currentAnnounce = null;
    this.ui.hideAnnouncement();
    this.fx.spawnVictoryConfetti(90);

    if (this.isOnlineHost) {
      this.net.sendVictory(winner.slot, winner.charId, this.matchToken);
    }

    // STRICTLY play ONLY the winner's uploaded MP3!
    this.audio.playVictoryAudio(winner.charId, this.matchToken, false);
    this.ui.showWinner(winner);
  }

  _updateCamera(dt) {
    if (this.screen === 'fight' || this.screen === 'winner') {
      const midX = this.screen === 'winner' && this.matchWinner
        ? this.matchWinner.x
        : (this.p1.x + this.p2.x) * 0.5;
      const dist = Math.abs(this.p1.x - this.p2.x);
      const targetZoom = this.screen === 'winner'
        ? 1.18
        : Math.max(1.0, Math.min(1.16, 1.24 - dist / 1800));
      const targetX = Math.max(this.W / (2 * targetZoom), Math.min(this.W - this.W / (2 * targetZoom), midX));
      const targetY = this.screen === 'winner' ? this.H * 0.58 : this.H * 0.5 + (targetZoom - 1) * 140;

      this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 6);
      this.camX += (targetX - this.camX) * Math.min(1, dt * 6);
      this.camY += (targetY - this.camY) * Math.min(1, dt * 6);
    } else {
      this.camZoom += (1 - this.camZoom) * Math.min(1, dt * 4);
      this.camX += (this.W / 2 - this.camX) * Math.min(1, dt * 4);
      this.camY += (this.H / 2 - this.camY) * Math.min(1, dt * 4);
    }
  }

  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);

    const shake = this.fx.getShakeOffset();

    ctx.save();
    ctx.translate(this.W / 2 + shake.x, this.H / 2 + shake.y);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    this.arena.draw(ctx, this.W, this.H, this.fx.specialDim);
    this.fx.drawBack(ctx, this.W, this.H);

    if (this.screen === 'fight' || this.screen === 'winner') {
      const order = (this.p2.state === 'attack' || this.p2.state === 'special')
        ? [this.p1, this.p2]
        : [this.p2, this.p1];
      order.forEach(f => this.renderer.draw(ctx, f, this.elapsed));
    }

    this.fx.drawFront(ctx, this.W, this.H);
    ctx.restore();
  }

  _loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.paused) {
      this.elapsed += dt;
      this.arena.update(dt);
    }

    if (this.screen === 'fight' || this.screen === 'winner') {
      this._updateFight(dt);
    } else {
      this.fx.update(dt);
    }

    this._updateCamera(dt);
    this._render();

    // Clear per-frame key & touch presses
    this.keysPressed.clear();
    this.touchPressed.clear();
    if (this.mobileControls && this.screen === 'fight') {
      const localFighter = this.isOnlineGuest ? this.p2 : this.p1;
      this.mobileControls.updateSpecialGlow(localFighter);
    }
    requestAnimationFrame(this._loop);
  }
}

window.GameController = GameController;
