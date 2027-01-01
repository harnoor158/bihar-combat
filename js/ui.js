/* ============================================================================
   BIHAR KOMBAT — UI Screen Controller
   Handles Main Menu (VS CPU / ONLINE 1v1 / LOCAL 2P), Online Room Lobby,
   Character Selection, VS Splash, Fighting HUD, Pause, Winner & Audio UI
   ============================================================================ */

class UIController {
  constructor() {
    this.screens = {
      menu: document.getElementById('screen-menu'),
      online: document.getElementById('screen-online'),
      select: document.getElementById('screen-select'),
      vs: document.getElementById('screen-vs'),
      fight: document.getElementById('screen-fight'),
      winner: document.getElementById('screen-winner')
    };

    this.p1Choice = 'ganeshsir';
    this.p2Choice = 'chotapandit';
    this.mode = 'cpu'; // 'cpu' | 'online' | 'local'
    this.game = null;
    this.net = window.BK_NET;
    this.guestReady = false;
    this.lastRoomState = null;

    this._cacheHud();
    this._bindEvents();
    this._bindNetworkUI();
    this._syncAudioUI();
    this._checkUrlRoomInvite();

    window.BK_AUDIO.onVictoryStateChange = (playing, charId) => {
      const indicator = document.getElementById('victory-audio-status');
      if (!indicator) return;
      const name = window.BK_CONFIG.CHARACTERS[charId]?.name || charId;
      if (playing) {
        indicator.textContent = `♪ PLAYING ${name.toUpperCase()}'S VICTORY AUDIO`;
        indicator.classList.add('playing');
      } else {
        indicator.textContent = `♪ Click "Replay Victory" to play ${name}'s audio`;
        indicator.classList.remove('playing');
      }
    };
  }

  attachGame(game) {
    this.game = game;
  }

  _checkUrlRoomInvite() {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    if (room) {
      const input = document.getElementById('input-room-code');
      if (input) input.value = room.toUpperCase().slice(0, 6);
      this.mode = 'online';
      this.showScreen('online');
      this._setOnlineStatus(`Invited to room ${room.toUpperCase()}! Click JOIN ROOM to enter.`);
    }
  }

  _cacheHud() {
    this.hud = {
      p1Name: document.getElementById('hud-p1-name'),
      p2Name: document.getElementById('hud-p2-name'),
      p1Portrait: document.getElementById('hud-p1-portrait'),
      p2Portrait: document.getElementById('hud-p2-portrait'),
      p1Hp: document.getElementById('hud-p1-hp'),
      p2Hp: document.getElementById('hud-p2-hp'),
      p1HpTrail: document.getElementById('hud-p1-hp-trail'),
      p2HpTrail: document.getElementById('hud-p2-hp-trail'),
      p1HpNum: document.getElementById('hud-p1-hp-num'),
      p2HpNum: document.getElementById('hud-p2-hp-num'),
      p1Energy: document.getElementById('hud-p1-energy'),
      p2Energy: document.getElementById('hud-p2-energy'),
      p1Specials: document.getElementById('hud-p1-specials'),
      p2Specials: document.getElementById('hud-p2-specials'),
      p1Rounds: document.getElementById('hud-p1-rounds'),
      p2Rounds: document.getElementById('hud-p2-rounds'),
      p1Combo: document.getElementById('hud-p1-combo'),
      p2Combo: document.getElementById('hud-p2-combo'),
      timer: document.getElementById('hud-timer'),
      roundLabel: document.getElementById('hud-round-label'),
      announce: document.getElementById('arena-announcement'),
      pauseOverlay: document.getElementById('pause-overlay'),
      bottomStrip: document.getElementById('hud-bottom-strip'),
      pingBadge: document.getElementById('hud-ping-badge')
    };
  }

  _setOnlineStatus(msg, isError = false) {
    const el = document.getElementById('online-status');
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('is-error', !!isError);
  }

  _bindNetworkUI() {
    if (!this.net) return;

    this.net.on('error', msg => {
      this._setOnlineStatus(msg.message || 'Connection error.', true);
    });

    this.net.on('ping', ms => {
      const badge = document.getElementById('online-ping');
      if (badge) badge.textContent = `PING: ${ms}ms`;
      if (this.hud.pingBadge) this.hud.pingBadge.textContent = `${ms}ms`;
    });

    this.net.on('room_created', msg => {
      this.mode = 'online';
      this._showOnlineRoomPanel();
      document.getElementById('room-code-display').textContent = msg.code;
      const shareUrl = this.net.getShareUrl(msg.code);
      document.getElementById('room-share-url').value = shareUrl;
      this._setOnlineStatus(`Room ${msg.code} created! Share the code or link with your friend.`);
    });

    this.net.on('room_joined', msg => {
      this.mode = 'online';
      this.guestReady = false;
      this._showOnlineRoomPanel();
      document.getElementById('room-code-display').textContent = msg.code;
      document.getElementById('room-share-url').value = window.location.origin + '/?room=' + msg.code;
      this._setOnlineStatus(`Joined Room ${msg.code}! Pick your fighter and press READY.`);
    });

    this.net.on('room_state', msg => {
      this.lastRoomState = msg;
      this.p1Choice = msg.hostChar;
      this.p2Choice = msg.guestChar;
      this._renderOnlineRoom(msg);
    });

    this.net.on('peer_left', msg => {
      if (msg.role === 'host') {
        this._setOnlineStatus('Host closed the room.', true);
        this._showOnlineEntryPanel();
        if (this.game && this.game.screen !== 'menu') {
          this.showScreen('online');
        }
      } else {
        this._setOnlineStatus('Your friend left the room. Waiting for a player to join...');
        if (this.game && (this.game.screen === 'fight' || this.game.screen === 'winner')) {
          this.showScreen('online');
          this._showOnlineRoomPanel();
        }
      }
    });

    this.net.on('start_match', msg => {
      this.mode = 'online';
      this.p1Choice = msg.p1Char;
      this.p2Choice = msg.p2Char;
      this._launchVsSplash(msg.matchSeed);
    });

    this.net.on('rematch_request', msg => {
      if (this.game && this.game.screen === 'winner') {
        this._setWinnerNote(`${msg.from === 'host' ? 'Host' : 'Your friend'} wants a REMATCH!`);
      }
    });
  }

  _setWinnerNote(text) {
    const el = document.getElementById('winner-rematch-note');
    if (el) {
      el.textContent = text;
      el.style.display = text ? 'block' : 'none';
    }
  }

  _showOnlineEntryPanel() {
    document.getElementById('online-entry-panel').style.display = 'flex';
    document.getElementById('online-room-panel').style.display = 'none';
  }

  _showOnlineRoomPanel() {
    document.getElementById('online-entry-panel').style.display = 'none';
    document.getElementById('online-room-panel').style.display = 'flex';
  }

  _renderOnlineRoom(state) {
    const chars = window.BK_CONFIG.CHARACTERS;
    const isHost = this.net.role === 'host';
    const hostChar = chars[state.hostChar] || chars.ganeshsir;
    const guestChar = chars[state.guestChar] || chars.chotapandit;

    document.getElementById('lobby-p1-img').src = hostChar.portraitImg;
    document.getElementById('lobby-p1-name').textContent = hostChar.name;
    document.getElementById('lobby-p1-badge').textContent = isHost ? 'PLAYER 1 (YOU)' : 'PLAYER 1 (HOST)';

    document.getElementById('lobby-p2-img').src = guestChar.portraitImg;
    document.getElementById('lobby-p2-name').textContent = state.hasGuest ? guestChar.name : 'WAITING...';
    document.getElementById('lobby-p2-badge').textContent = state.hasGuest
      ? (isHost ? (state.guestReady ? 'PLAYER 2 ✓ READY' : 'PLAYER 2 (PICKING)') : 'PLAYER 2 (YOU)')
      : 'WAITING FOR FRIEND';

    document.getElementById('lobby-p2-card').classList.toggle('waiting', !state.hasGuest);

    // Highlight picker buttons
    ['ganeshsir', 'chotapandit', 'laddoo'].forEach(cid => {
      const hBtn = document.getElementById(`online-host-${cid}`);
      const gBtn = document.getElementById(`online-guest-${cid}`);
      hBtn.classList.toggle('selected', state.hostChar === cid);
      gBtn.classList.toggle('selected', state.guestChar === cid);
      hBtn.disabled = !isHost;
      gBtn.disabled = isHost || !state.hasGuest;
    });

    const startBtn = document.getElementById('btn-online-start');
    const readyBtn = document.getElementById('btn-online-ready');
    if (isHost) {
      startBtn.style.display = 'inline-block';
      startBtn.disabled = !state.hasGuest;
      startBtn.textContent = state.hasGuest ? 'FIGHT!' : 'WAITING FOR FRIEND...';
      readyBtn.style.display = 'none';
    } else {
      startBtn.style.display = 'none';
      readyBtn.style.display = 'inline-block';
      readyBtn.textContent = this.guestReady ? '✓ READY (CLICK TO UNREADY)' : 'CLICK WHEN READY';
    }
  }

  _bindEvents() {
    // ---- MAIN MENU MODE BUTTONS ----
    document.getElementById('btn-play-cpu').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.mode = 'cpu';
      this._renderSelectCards();
      this.showScreen('select');
    });

    document.getElementById('btn-play-online').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.mode = 'online';
      this._showOnlineEntryPanel();
      this._setOnlineStatus('Create a room or enter your friend\'s 4-letter code!');
      this.showScreen('online');
    });

    document.getElementById('btn-play-local').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.mode = 'local';
      this._renderSelectCards();
      this.showScreen('select');
    });

    document.getElementById('btn-select-laddoo').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.mode = 'cpu';
      this.p1Choice = 'laddoo';
      this._renderSelectCards();
      document.getElementById('modal-fighters').classList.remove('open');
      this.showScreen('select');
    });

    document.getElementById('btn-howto').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      document.getElementById('modal-howto').classList.add('open');
    });

    document.getElementById('btn-fighters').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      document.getElementById('modal-fighters').classList.add('open');
    });

    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', () => {
        window.BK_AUDIO.playUI();
        btn.closest('.modal-backdrop').classList.remove('open');
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(bd => {
      bd.addEventListener('click', e => {
        if (e.target === bd) bd.classList.remove('open');
      });
    });

    // ---- ONLINE LOBBY ACTIONS ----
    document.getElementById('btn-online-back').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.net.leaveRoom();
      this.showScreen('menu');
    });

    document.getElementById('btn-create-room').addEventListener('click', async () => {
      window.BK_AUDIO.playUI();
      this._setOnlineStatus('Creating room...');
      try {
        await this.net.createRoom(this.p1Choice);
      } catch (err) {
        this._setOnlineStatus(err.message, true);
      }
    });

    document.getElementById('btn-join-room').addEventListener('click', async () => {
      window.BK_AUDIO.playUI();
      const code = document.getElementById('input-room-code').value.trim().toUpperCase();
      if (!code) {
        this._setOnlineStatus('Please enter the 4-letter room code first.', true);
        return;
      }
      this._setOnlineStatus(`Joining room ${code}...`);
      try {
        await this.net.joinRoom(code, this.p2Choice);
      } catch (err) {
        this._setOnlineStatus(err.message, true);
      }
    });

    document.getElementById('input-room-code').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-join-room').click();
    });

    document.getElementById('btn-copy-link').addEventListener('click', () => {
      const inp = document.getElementById('room-share-url');
      inp.select();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(inp.value).catch(() => {});
      } else {
        try { document.execCommand('copy'); } catch (_) {}
      }
      const btn = document.getElementById('btn-copy-link');
      btn.textContent = 'COPIED!';
      setTimeout(() => { btn.textContent = 'COPY LINK'; }, 1400);
    });

    ['ganeshsir', 'chotapandit', 'laddoo'].forEach(cid => {
      document.getElementById(`online-host-${cid}`).addEventListener('click', () => {
        if (this.net.role !== 'host') return;
        window.BK_AUDIO.playUI();
        this.net.updateSelection(cid);
      });
      document.getElementById(`online-guest-${cid}`).addEventListener('click', () => {
        if (this.net.role !== 'guest') return;
        window.BK_AUDIO.playUI();
        this.net.updateSelection(cid, this.guestReady);
      });
    });

    document.getElementById('btn-online-ready').addEventListener('click', () => {
      if (this.net.role !== 'guest') return;
      window.BK_AUDIO.playUI();
      this.guestReady = !this.guestReady;
      this.net.updateSelection(this.p2Choice, this.guestReady);
    });

    document.getElementById('btn-online-start').addEventListener('click', () => {
      if (this.net.role !== 'host') return;
      window.BK_AUDIO.playRoundGong();
      this.net.startMatch();
    });

    document.getElementById('btn-leave-room').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.net.leaveRoom();
      this._showOnlineEntryPanel();
      this._setOnlineStatus('Left the room.');
    });

    // ---- CHARACTER SELECT (CPU & LOCAL 2P) ----
    document.getElementById('btn-select-back').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.showScreen('menu');
    });

    document.getElementById('btn-swap-sides').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      const tmp = this.p1Choice;
      this.p1Choice = this.p2Choice;
      this.p2Choice = tmp;
      this._renderSelectCards();
    });

    document.getElementById('btn-mode-cpu').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.mode = 'cpu';
      this._renderSelectCards();
    });

    document.getElementById('btn-mode-2p').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      this.mode = 'local';
      this._renderSelectCards();
    });

    document.getElementById('btn-start-fight').addEventListener('click', () => {
      window.BK_AUDIO.playRoundGong();
      this._launchVsSplash();
    });

    // ---- PAUSE OVERLAY ----
    document.getElementById('btn-hud-pause').addEventListener('click', () => {
      if (this.game) this.game.togglePause();
    });
    document.getElementById('btn-resume').addEventListener('click', () => {
      if (this.game) this.game.togglePause();
    });
    document.getElementById('btn-pause-rematch').addEventListener('click', () => {
      if (this.game) {
        this.setPaused(false);
        this.game.startMatch();
      }
    });
    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      if (this.game) this.game.returnToMenu();
    });

    // ---- WINNER SCREEN ----
    document.getElementById('btn-replay-victory').addEventListener('click', () => {
      if (this.game) this.game.replayVictorySequence();
    });

    document.getElementById('btn-rematch').addEventListener('click', () => {
      window.BK_AUDIO.playRoundGong();
      if (this.mode === 'online' && this.net.role === 'host') {
        this.net.startMatch();
      } else if (this.mode === 'online' && this.net.role === 'guest') {
        this.net.send({ type: 'rematch_request' });
        this._setWinnerNote('Rematch request sent to Host!');
      } else if (this.game) {
        this.game.startMatch();
      }
    });

    document.getElementById('btn-winner-select').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      window.BK_AUDIO.stopVictoryAudio();
      window.BK_AUDIO.startBGM();
      if (this.mode === 'online') {
        this.showScreen('online');
        this._showOnlineRoomPanel();
      } else {
        this._renderSelectCards();
        this.showScreen('select');
      }
    });

    document.getElementById('btn-winner-menu').addEventListener('click', () => {
      window.BK_AUDIO.playUI();
      if (this.game) this.game.returnToMenu();
    });

    // Global synced audio controls
    document.querySelectorAll('.js-mute-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        window.BK_AUDIO.unlock();
        window.BK_AUDIO.toggleMute();
        this._syncAudioUI();
      });
    });

    document.querySelectorAll('.js-volume-slider').forEach(slider => {
      slider.addEventListener('input', e => {
        window.BK_AUDIO.unlock();
        window.BK_AUDIO.setVolume(e.target.value);
        this._syncAudioUI();
      });
    });
  }

  _syncAudioUI() {
    const muted = window.BK_AUDIO.muted;
    const vol = window.BK_AUDIO.volume;
    document.querySelectorAll('.js-mute-btn').forEach(btn => {
      const compact = btn.classList.contains('mini-btn');
      btn.textContent = compact ? (muted ? '🔇' : '🔊') : (muted ? '🔇 MUTED' : '🔊 SOUND');
      btn.classList.toggle('is-muted', muted);
    });
    document.querySelectorAll('.js-volume-slider').forEach(slider => {
      slider.value = muted ? 0 : vol;
    });
  }

  showScreen(name) {
    Object.entries(this.screens).forEach(([k, el]) => {
      el.classList.toggle('active', k === name);
    });
  }

  setPaused(paused) {
    this.hud.pauseOverlay.classList.toggle('open', paused);
  }

  _renderSelectCards() {
    const chars = window.BK_CONFIG.CHARACTERS;
    const p1 = chars[this.p1Choice];
    const p2 = chars[this.p2Choice];

    const isCpu = this.mode === 'cpu';
    document.getElementById('btn-mode-cpu').classList.toggle('active', isCpu);
    document.getElementById('btn-mode-2p').classList.toggle('active', !isCpu);

    this._fillFighterCard('select-p1', p1, isCpu ? 'YOU · A/D or ←/→ · F/G R/T H Y' : 'PLAYER 1 · A/D W/S • F/G R/T H Y');
    this._fillFighterCard('select-p2', p2, isCpu ? 'COMPUTER (AI OPPONENT)' : 'PLAYER 2 · ←/→ ↑/↓ • J/K U/I L O');

    ['ganeshsir', 'chotapandit', 'laddoo'].forEach(cid => {
      document.getElementById(`pick-p1-${cid}`).classList.toggle('selected', this.p1Choice === cid);
      document.getElementById(`pick-p2-${cid}`).classList.toggle('selected', this.p2Choice === cid);
      document.getElementById(`pick-p1-${cid}`).onclick = () => {
        window.BK_AUDIO.playUI();
        this.p1Choice = cid;
        this._renderSelectCards();
      };
      document.getElementById(`pick-p2-${cid}`).onclick = () => {
        window.BK_AUDIO.playUI();
        this.p2Choice = cid;
        this._renderSelectCards();
      };
    });
  }

  _fillFighterCard(prefix, c, controlLabel) {
    document.getElementById(`${prefix}-img`).src = c.portraitImg;
    document.getElementById(`${prefix}-name`).textContent = c.name;
    document.getElementById(`${prefix}-title`).textContent = c.title;
    document.getElementById(`${prefix}-bio`).textContent = c.tagline;
    document.getElementById(`${prefix}-ctrl`).textContent = controlLabel;
    document.getElementById(`${prefix}-card`).style.setProperty('--accent', c.accent);
    document.getElementById(`${prefix}-stat-pow`).style.width = `${c.stats.power}%`;
    document.getElementById(`${prefix}-stat-spd`).style.width = `${c.stats.speed}%`;
    document.getElementById(`${prefix}-stat-swg`).style.width = `${c.stats.swag}%`;
    document.getElementById(`${prefix}-stat-spc`).style.width = `${c.stats.special}%`;
  }

  _launchVsSplash(matchSeed) {
    const chars = window.BK_CONFIG.CHARACTERS;
    const p1 = chars[this.p1Choice];
    const p2 = chars[this.p2Choice];

    document.getElementById('vs-p1-img').src = p1.portraitImg;
    document.getElementById('vs-p1-name').textContent = p1.name;
    document.getElementById('vs-p1-title').textContent = p1.title;

    document.getElementById('vs-p2-img').src = p2.portraitImg;
    document.getElementById('vs-p2-name').textContent = p2.name;
    document.getElementById('vs-p2-title').textContent = p2.title;

    this.game.setSelection(this.p1Choice, this.p2Choice, this.mode);
    this.showScreen('vs');

    // Update bottom controls strip cleanly based on mode!
    if (this.hud.bottomStrip) {
      if (this.mode === 'local') {
        this.hud.bottomStrip.innerHTML =
          '<span><b>P1:</b> A/D Move · W Jump · S Crouch · F/G Punch · R/T Kick · H Block · Y Special</span>' +
          '<span><b>P2:</b> ←/→ Move · ↑ Jump · ↓ Crouch · J/K Punch · U/I Kick · L Block · O Special</span>';
      } else {
        this.hud.bottomStrip.innerHTML =
          '<span><b>CONTROLS:</b> A/D or ←/→ Move · W/↑ Jump · S/↓ Crouch · F/G (or J/K) Punch · R/T (or U/I) Kick · H/L Block · Y/O Special · Shift/Double-tap Dodge</span>';
      }
    }
    if (this.hud.pingBadge) {
      this.hud.pingBadge.style.display = this.mode === 'online' ? 'inline-block' : 'none';
    }

    setTimeout(() => {
      if (this.screens.vs.classList.contains('active')) {
        this.game.startMatch(matchSeed);
      }
    }, 1850);
  }

  updateHUD(game) {
    const p1 = game.p1;
    const p2 = game.p2;

    if (game.mode === 'online') {
      this.hud.p1Name.textContent = game.isOnlineHost ? `${p1.cfg.name} (YOU)` : `${p1.cfg.name} (HOST)`;
      this.hud.p2Name.textContent = game.isOnlineGuest ? `${p2.cfg.name} (YOU)` : `${p2.cfg.name} (FRIEND)`;
    } else if (game.mode === 'cpu') {
      this.hud.p1Name.textContent = `${p1.cfg.name} (YOU)`;
      this.hud.p2Name.textContent = `${p2.cfg.name} (CPU)`;
    } else {
      this.hud.p1Name.textContent = p1.cfg.name;
      this.hud.p2Name.textContent = p2.cfg.name;
    }

    if (this.hud.p1Portrait.getAttribute('src') !== p1.cfg.portraitImg) {
      this.hud.p1Portrait.src = p1.cfg.portraitImg;
    }
    if (this.hud.p2Portrait.getAttribute('src') !== p2.cfg.portraitImg) {
      this.hud.p2Portrait.src = p2.cfg.portraitImg;
    }

    const hp1 = Math.max(0, Math.min(100, (p1.hp / window.BK_CONFIG.MAX_HP) * 100));
    const hp2 = Math.max(0, Math.min(100, (p2.hp / window.BK_CONFIG.MAX_HP) * 100));
    this.hud.p1Hp.style.width = `${hp1}%`;
    this.hud.p2Hp.style.width = `${hp2}%`;
    this.hud.p1HpTrail.style.width = `${(p1.displayHp / window.BK_CONFIG.MAX_HP) * 100}%`;
    this.hud.p2HpTrail.style.width = `${(p2.displayHp / window.BK_CONFIG.MAX_HP) * 100}%`;
    this.hud.p1HpNum.textContent = Math.ceil(p1.hp);
    this.hud.p2HpNum.textContent = Math.ceil(p2.hp);

    this.hud.p1Energy.style.width = `${p1.energy}%`;
    this.hud.p2Energy.style.width = `${p2.energy}%`;
    this.hud.p1Energy.classList.toggle('full', p1.energy >= 75);
    this.hud.p2Energy.classList.toggle('full', p2.energy >= 75);

    this._renderSpecialBadges(this.hud.p1Specials, p1, game.mode === 'local' ? 'p1' : 'solo');
    this._renderSpecialBadges(this.hud.p2Specials, p2, game.mode === 'local' ? 'p2' : 'solo');

    this.hud.timer.textContent = String(Math.ceil(game.timer)).padStart(2, '0');
    this.hud.timer.classList.toggle('urgent', game.timer <= 15);
    this.hud.roundLabel.textContent = `ROUND ${game.roundNumber}`;

    this._renderRoundOrbs(this.hud.p1Rounds, p1.roundsWon);
    this._renderRoundOrbs(this.hud.p2Rounds, p2.roundsWon);

    if (p1.comboCount >= 2) {
      this.hud.p1Combo.textContent = `${p1.comboCount} HIT COMBO!`;
      this.hud.p1Combo.classList.add('show');
    } else {
      this.hud.p1Combo.classList.remove('show');
    }
    if (p2.comboCount >= 2) {
      this.hud.p2Combo.textContent = `${p2.comboCount} HIT COMBO!`;
      this.hud.p2Combo.classList.add('show');
    } else {
      this.hud.p2Combo.classList.remove('show');
    }
  }

  _renderSpecialBadges(el, fighter, scheme) {
    const cacheKey = `${fighter.charId}_${scheme}`;
    if (el.dataset.char !== cacheKey) {
      el.dataset.char = cacheKey;
      el.innerHTML = fighter.cfg.specials.map((sp, i) => {
        const hint = scheme === 'p2' ? sp.hint
          : (i === 0 ? 'Y' : (i === 1 ? '←/→+Y' : '↓+Y/FULL'));
        return `<span class="sp-chip" data-idx="${i}"><b>${hint}</b> ${sp.name}</span>`;
      }).join('');
    }
    const chips = el.querySelectorAll('.sp-chip');
    fighter.cfg.specials.forEach((sp, i) => {
      if (!chips[i]) return;
      const ready = fighter.energy >= sp.cost && (fighter.specialCooldowns[sp.id] || 0) <= 0;
      chips[i].classList.toggle('ready', ready);
    });
  }

  _renderRoundOrbs(el, won) {
    const orbs = el.querySelectorAll('.round-orb');
    orbs.forEach((orb, idx) => orb.classList.toggle('lit', idx < won));
  }

  showAnnouncement(text, style = 'gold') {
    const el = this.hud.announce;
    el.textContent = text;
    el.className = `arena-announcement show ${style}`;
  }

  hideAnnouncement() {
    this.hud.announce.className = 'arena-announcement';
  }

  showWinner(winner) {
    const c = winner.cfg;
    document.getElementById('winner-img').src = c.fullImg;
    document.getElementById('winner-name').textContent = `${c.name} WINS!`;
    document.getElementById('winner-subtitle').textContent = c.title;
    document.getElementById('winner-quote').textContent = c.winQuote;
    document.getElementById('winner-card').style.setProperty('--accent', c.accent);
    document.getElementById('victory-audio-status').textContent = `♪ PLAYING ${c.name}'S VICTORY AUDIO`;
    this._setWinnerNote('');
    this.showScreen('winner');
  }
}

window.UIController = UIController;
