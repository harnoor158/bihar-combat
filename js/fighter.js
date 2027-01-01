/* ============================================================================
   BIHAR KOMBAT — Fighter State Machine, Physics & Hitbox Engine
   ============================================================================ */

class Fighter {
  constructor(slot, charId, startX, facing) {
    this.slot = slot; // 'p1' or 'p2'
    this.setCharacter(charId);
    this.startX = startX;
    this.startFacing = facing;
    this.roundsWon = 0;
    this.resetForRound(startX, facing);
  }

  setCharacter(charId) {
    this.charId = charId;
    this.cfg = window.BK_CONFIG.CHARACTERS[charId];
  }

  resetForRound(x, facing) {
    this.x = x !== undefined ? x : this.startX;
    this.y = window.BK_CONFIG.GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing !== undefined ? facing : this.startFacing;
    this.hp = window.BK_CONFIG.MAX_HP;
    this.energy = 35; // Start with enough energy so players can try specials early!
    this.displayHp = window.BK_CONFIG.MAX_HP; // Delayed yellow drain bar

    this.state = 'idle'; // idle, walk_f, walk_b, jump, crouch, block, dodge, attack, special, hitstun, blockstun, knockdown, win, ko
    this.stateTimer = 0;
    this.crouching = false;

    this.activeAttack = null;
    this.activeSpecial = null;
    this.attackHasHit = false;
    this.specialHitsRemaining = 0;
    this.specialHitTick = 0;
    this.specialCooldowns = {};

    this.hitstunDuration = 0;
    this.blockstunDuration = 0;
    this.hitFlashTimer = 0;
    this.invulnTimer = 0;
    this.dodgeDir = 1;
    this.dodgeCooldown = 0;

    // Combo tracking (hits landed by this fighter)
    this.comboCount = 0;
    this.comboTimer = 0;

    // Double-tap dodge detection
    this.lastTapDir = 0;
    this.lastTapTime = 0;

    // Afterimage trail for dodges & specials
    this.afterimages = [];
    this.afterimageTick = 0;
  }

  get grounded() {
    return this.y >= window.BK_CONFIG.GROUND_Y - 0.5;
  }

  get hurtbox() {
    const h = this.crouching ? 116 : 182;
    const w = 68;
    return {
      x: this.x - w / 2,
      y: this.y - h,
      w,
      h
    };
  }

  getActiveHitbox() {
    if (this.state === 'attack' && this.activeAttack) {
      const a = this.activeAttack;
      if (this.stateTimer >= a.startup && this.stateTimer <= a.startup + a.active && !this.attackHasHit) {
        return {
          x: this.facing > 0 ? this.x + 12 : this.x - 12 - a.rangeX,
          y: this.y + a.offsetY - a.rangeY / 2,
          w: a.rangeX,
          h: a.rangeY,
          data: a,
          isSpecial: false
        };
      }
    } else if (this.state === 'special' && this.activeSpecial) {
      const s = this.activeSpecial;
      if (this.stateTimer >= s.startup && this.stateTimer <= s.startup + s.active && this.specialHitsRemaining > 0) {
        // Thunder strike hits around opponent position or forward wide beam
        if (s.id === 'gs_thunder' || s.id === 'gs_final_warning' || s.id === 'cp_pandit_power') {
          const half = s.rangeX / 2;
          return {
            x: this.facing > 0 ? this.x - 40 : this.x + 40 - s.rangeX,
            y: this.y + s.offsetY - s.rangeY / 2,
            w: s.rangeX,
            h: s.rangeY,
            data: s,
            isSpecial: true,
            centerAroundSelf: s.id === 'gs_final_warning' || s.id === 'cp_pandit_power'
          };
          void half;
        }
        return {
          x: s.id === 'cp_tornado'
            ? this.x - s.rangeX * 0.5
            : (this.facing > 0 ? this.x : this.x - s.rangeX),
          y: this.y + s.offsetY - s.rangeY / 2,
          w: s.rangeX,
          h: s.rangeY,
          data: s,
          isSpecial: true
        };
      }
    }
    return null;
  }

  canAct() {
    return ['idle', 'walk_f', 'walk_b', 'crouch', 'block'].includes(this.state);
  }

  canCancelIntoCombo() {
    if (this.state !== 'attack' || !this.activeAttack) return false;
    return this.attackHasHit && this.stateTimer >= this.activeAttack.startup + 0.04;
  }

  triggerAttack(key, audio, fx) {
    if (!this.canAct() && !this.canCancelIntoCombo()) return false;
    if (this.state === 'attack' && this.activeAttack && this.activeAttack.key === key && !this.attackHasHit) return false;

    const spec = window.BK_CONFIG.ATTACKS[key];
    if (!spec) return false;

    // Allow jumping attacks!
    const wasAir = !this.grounded;
    this.state = 'attack';
    this.stateTimer = 0;
    this.activeAttack = { ...spec, key };
    this.attackHasHit = false;
    this.crouching = false;

    // Slight forward step for juicy attack weight
    if (!wasAir) {
      this.vx = this.facing * (key === 'hp' || key === 'hk' ? 140 : 75);
    }

    audio.playWhoosh(key === 'hp' || key === 'hk');
    void fx;
    return true;
  }

  triggerSpecial(input, opponent, audio, fx) {
    if (!this.canAct() && !this.canCancelIntoCombo()) return false;

    const specials = this.cfg.specials; // [0]=neutral, [1]=dir, [2]=ultimate
    let chosen = specials[0];

    const holdingDir = (input.left && !input.right) || (input.right && !input.left);
    const holdingDown = !!input.down;

    // Smart selection so players easily trigger all 3 unique specials!
    if ((holdingDown || this.energy >= 95) && this.energy >= specials[2].cost && (this.specialCooldowns[specials[2].id] || 0) <= 0) {
      chosen = specials[2]; // Ultimate finisher!
    } else if (holdingDir && this.energy >= specials[1].cost && (this.specialCooldowns[specials[1].id] || 0) <= 0) {
      chosen = specials[1]; // Thunder / Tornado
    } else if (this.energy >= specials[0].cost && (this.specialCooldowns[specials[0].id] || 0) <= 0) {
      chosen = specials[0]; // Power Punch / Rapid Punches
    } else if (this.energy >= specials[1].cost && (this.specialCooldowns[specials[1].id] || 0) <= 0) {
      chosen = specials[1];
    } else {
      // Not enough energy feedback
      fx.spawnCallout('LOW ENERGY!', this.x, this.y - 190, '#cccccc', 20);
      return false;
    }

    this.energy = Math.max(0, this.energy - chosen.cost);
    this.specialCooldowns[chosen.id] = chosen.cooldown;

    this.state = 'special';
    this.stateTimer = 0;
    this.activeSpecial = chosen;
    this.specialHitsRemaining = chosen.multiHits || 1;
    this.specialHitTick = 0;
    this.crouching = false;

    // Dramatic visual & audio activation!
    fx.spawnCallout(chosen.callout, this.x, this.y - 210, chosen.color, chosen.isUltimate ? 48 : 34);
    fx.dimForSpecial(chosen.isUltimate ? 0.62 : 0.34);
    fx.speedLines(chosen.color, chosen.isUltimate ? 0.72 : 0.38);

    if (chosen.id === 'gs_thunder') {
      audio.playSpecial('thunder');
      fx.shake(12, 0.3);
      setTimeout(() => {
        if (this.state === 'special' && this.activeSpecial && this.activeSpecial.id === 'gs_thunder') {
          fx.spawnLightning(opponent.x, window.BK_CONFIG.GROUND_Y);
        }
      }, 220);
    } else if (chosen.id === 'cp_tornado') {
      audio.playSpecial('tornado');
      this.vx = this.facing * 430;
    } else if (chosen.isUltimate) {
      audio.playSpecial('ultimate');
      fx.slowMo(0.45, 0.42);
      fx.shake(22, 0.5);
      fx.flash(chosen.color, 0.45);
      this.invulnTimer = 0.36;
    } else {
      audio.playSpecial('punch');
      this.vx = this.facing * 360;
    }

    return true;
  }

  triggerDodge(dir, audio, fx) {
    if (!this.canAct() || !this.grounded || this.dodgeCooldown > 0) return false;
    this.state = 'dodge';
    this.stateTimer = 0;
    this.dodgeDir = dir;
    this.dodgeCooldown = 0.65;
    this.invulnTimer = 0.24;
    this.vx = dir * 680;
    this.crouching = false;
    audio.playDodge();
    fx.spawnDust(this.x, window.BK_CONFIG.GROUND_Y, -dir, 8);
    return true;
  }

  receiveHit(hitbox, attacker, audio, fx) {
    if (this.invulnTimer > 0 || this.state === 'ko' || this.state === 'win') return 'none';

    const d = hitbox.data;
    const isBlocking = (this.state === 'block' || this.state === 'blockstun') && this.grounded;
    const hitX = (this.x + attacker.x) * 0.5 + (this.x - attacker.x) * 0.12;
    const hitY = this.y - (this.crouching ? 80 : 120);

    if (isBlocking) {
      const chip = d.chip || 1;
      this.hp = Math.max(1, this.hp - chip); // Block chip cannot KO cleanly
      this.energy = Math.min(window.BK_CONFIG.MAX_ENERGY, this.energy + 7);
      attacker.energy = Math.min(window.BK_CONFIG.MAX_ENERGY, attacker.energy + 5);
      this.state = 'blockstun';
      this.stateTimer = 0;
      this.blockstunDuration = d.blockstun || 0.15;
      this.vx = attacker.facing * (d.knockbackX || 180) * 0.45;
      audio.playBlock();
      fx.spawnBlockSparks(this.x - this.facing * 26, hitY);
      fx.shake(4, 0.1);
      return 'blocked';
    }

    // Full clean hit!
    const dmg = d.damage;
    this.hp = Math.max(0, this.hp - dmg);
    this.energy = Math.min(window.BK_CONFIG.MAX_ENERGY, this.energy + Math.min(14, dmg * 0.85));
    attacker.energy = Math.min(window.BK_CONFIG.MAX_ENERGY, attacker.energy + (d.energyGain || 6));

    // Increment attacker combo counter
    attacker.comboCount++;
    attacker.comboTimer = 1.45;

    const heavy = dmg >= 11 || hitbox.isSpecial;
    this.hitFlashTimer = heavy ? 0.16 : 0.10;
    this.vx = attacker.facing * (d.knockbackX || 200);
    if (d.knockbackY && d.knockbackY < 0) {
      this.vy = d.knockbackY;
    }

    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateTimer = 0;
      this.vx = attacker.facing * 420;
      this.vy = -420;
    } else if (d.knockbackY <= -340 || d.isUltimate) {
      this.state = 'knockdown';
      this.stateTimer = 0;
      this.hitstunDuration = d.hitstun || 0.65;
    } else {
      this.state = 'hitstun';
      this.stateTimer = 0;
      this.hitstunDuration = d.hitstun || 0.25;
    }

    // Juice!
    audio.playHit(heavy);
    fx.spawnHitSparks(hitX, hitY, hitbox.isSpecial ? d.color : attacker.cfg.accent, heavy ? 22 : 12, heavy);
    fx.hitstop(d.hitstop || 0.05);
    fx.shake(d.shake || 6, heavy ? 0.28 : 0.14);

    if (d.isUltimate) {
      fx.slowMo(0.32, 0.55);
      fx.flash('#ffffff', 0.65);
    } else if (d.callout && Math.random() < 0.8) {
      fx.spawnCallout(d.callout, hitX, hitY - 40, hitbox.isSpecial ? d.color : '#ffe04d', heavy ? 38 : 28);
    }

    return 'hit';
  }

  update(dt, input, pressed, opponent, audio, fx, freezeControls = false) {
    this.stateTimer += dt;

    // Smooth delayed yellow HP bar drain
    if (this.displayHp > this.hp) {
      this.displayHp = Math.max(this.hp, this.displayHp - dt * 36);
    } else {
      this.displayHp = this.hp;
    }

    // Passive tiny energy trickle during active fight
    if (!freezeControls && this.state !== 'ko' && this.state !== 'win') {
      this.energy = Math.min(window.BK_CONFIG.MAX_ENERGY, this.energy + dt * 2.1);
    }

    // Cooldowns & timers
    Object.keys(this.specialCooldowns).forEach(k => {
      if (this.specialCooldowns[k] > 0) this.specialCooldowns[k] = Math.max(0, this.specialCooldowns[k] - dt);
    });
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.specialHitTick > 0) this.specialHitTick = Math.max(0, this.specialHitTick - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Update afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.8;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    if (this.state === 'dodge' || this.state === 'special') {
      this.afterimageTick -= dt;
      if (this.afterimageTick <= 0) {
        this.afterimageTick = 0.045;
        this.afterimages.push({
          x: this.x,
          y: this.y,
          facing: this.facing,
          alpha: 0.9,
          tint: this.cfg.accent,
          pose: { hipY: this.state === 'dodge' ? 16 : 0, bodyTilt: 0.2, blHip: 0.2, blKnee: 0.2, flHip: -0.3, flKnee: 0.2, baShoulder: -0.7, baElbow: -1.1, faShoulder: -0.9, faElbow: -1.1 }
        });
      }
    }

    // Auto-face opponent when neutral & grounded
    if (this.grounded && this.canAct() && opponent) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    // Process controls if active
    if (!freezeControls && this.state !== 'ko' && this.state !== 'win') {
      this._handleControls(dt, input, pressed, opponent, audio, fx);
    } else if (freezeControls && this.canAct()) {
      this.state = 'idle';
      this.vx *= 0.8;
    }

    // State end transitions
    if (this.state === 'dodge' && this.stateTimer >= 0.24) {
      this.state = 'idle';
      this.vx *= 0.2;
    } else if (this.state === 'attack' && this.activeAttack) {
      const total = this.activeAttack.startup + this.activeAttack.active + this.activeAttack.recovery;
      if (this.stateTimer >= total) {
        this.activeAttack = null;
        this.state = this.grounded ? 'idle' : 'jump';
      }
    } else if (this.state === 'special' && this.activeSpecial) {
      const total = this.activeSpecial.startup + this.activeSpecial.active + this.activeSpecial.recovery;
      if (this.activeSpecial.id === 'cp_tornado' && this.stateTimer >= this.activeSpecial.startup && this.stateTimer <= this.activeSpecial.startup + this.activeSpecial.active) {
        this.vx = this.facing * 420;
      }
      if (this.activeSpecial.id === 'gs_power_punch' && this.stateTimer >= this.activeSpecial.startup && this.stateTimer <= this.activeSpecial.startup + 0.14) {
        this.vx = this.facing * 480;
      }
      if (this.stateTimer >= total) {
        this.activeSpecial = null;
        this.state = this.grounded ? 'idle' : 'jump';
      }
    } else if (this.state === 'hitstun' && this.stateTimer >= this.hitstunDuration) {
      this.state = this.grounded ? 'idle' : 'jump';
    } else if (this.state === 'blockstun' && this.stateTimer >= this.blockstunDuration) {
      this.state = input.block ? 'block' : 'idle';
    } else if (this.state === 'knockdown' && this.stateTimer >= Math.max(0.75, this.hitstunDuration) && this.grounded) {
      this.state = 'idle';
      this.invulnTimer = 0.35; // Wakeup brief invulnerability
    }

    // Physics integration (delta-time!)
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (!this.grounded) {
      this.vy += window.BK_CONFIG.GRAVITY * dt;
    }

    // Ground landing clamp
    if (this.y >= window.BK_CONFIG.GROUND_Y) {
      const wasAir = this.vy > 200;
      this.y = window.BK_CONFIG.GROUND_Y;
      if (this.state === 'ko' && this.vy > 240) {
        this.vy = -this.vy * 0.28; // Comedic bounce on KO!
        fx.spawnDust(this.x, window.BK_CONFIG.GROUND_Y, 0, 10);
      } else {
        this.vy = 0;
        if (wasAir) fx.spawnDust(this.x, window.BK_CONFIG.GROUND_Y, 0, 6);
        if (this.state === 'jump') this.state = 'idle';
      }
    }

    // Horizontal damping
    if (this.grounded) {
      if (['idle', 'crouch', 'block', 'attack', 'hitstun', 'blockstun', 'knockdown', 'win', 'ko'].includes(this.state)) {
        this.vx *= Math.pow(0.001, dt);
      } else if (this.state === 'special' && (!this.activeSpecial || this.activeSpecial.id !== 'cp_tornado')) {
        this.vx *= Math.pow(0.02, dt);
      }
    }

    // Arena wall bounds
    this.x = Math.max(window.BK_CONFIG.LEFT_WALL, Math.min(window.BK_CONFIG.RIGHT_WALL, this.x));
  }

  _handleControls(dt, input, pressed, opponent, audio, fx) {
    // Double-tap left/right for snappy dodge dash!
    if (pressed.left) {
      const now = performance.now();
      if (this.lastTapDir === -1 && now - this.lastTapTime < 260) {
        this.triggerDodge(-1, audio, fx);
        this.lastTapDir = 0;
        return;
      }
      this.lastTapDir = -1;
      this.lastTapTime = now;
    } else if (pressed.right) {
      const now = performance.now();
      if (this.lastTapDir === 1 && now - this.lastTapTime < 260) {
        this.triggerDodge(1, audio, fx);
        this.lastTapDir = 0;
        return;
      }
      this.lastTapDir = 1;
      this.lastTapTime = now;
    }

    // Dedicated single-key dodge shortcut
    if (pressed.dodge) {
      const dir = input.left ? -1 : (input.right ? 1 : -this.facing);
      if (this.triggerDodge(dir, audio, fx)) return;
    }

    // Special attack (Y / O)
    if (pressed.special) {
      if (this.triggerSpecial(input, opponent, audio, fx)) return;
    }

    // Basic attacks & combo chains
    if (pressed.lp && this.triggerAttack('lp', audio, fx)) return;
    if (pressed.hp && this.triggerAttack('hp', audio, fx)) return;
    if (pressed.lk && this.triggerAttack('lk', audio, fx)) return;
    if (pressed.hk && this.triggerAttack('hk', audio, fx)) return;

    if (!this.canAct()) return;

    // Blocking
    if (input.block && this.grounded) {
      this.state = 'block';
      this.crouching = !!input.down;
      this.vx = 0;
      return;
    }

    // Jump
    if (pressed.up && this.grounded) {
      this.vy = this.cfg.jumpVel;
      this.y -= 2;
      this.state = 'jump';
      this.crouching = false;
      audio.playJump();
      fx.spawnDust(this.x, window.BK_CONFIG.GROUND_Y, 0, 7);
      return;
    }

    // Crouch
    if (input.down && this.grounded) {
      this.state = 'crouch';
      this.crouching = true;
      this.vx = 0;
      return;
    }
    this.crouching = false;

    // Horizontal movement
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      this.vx = dir * this.cfg.moveSpeed;
      if (this.grounded) {
        this.state = (dir === this.facing) ? 'walk_f' : 'walk_b';
      }
    } else if (this.grounded) {
      this.vx = 0;
      this.state = 'idle';
    }
    void dt;
  }
}

window.Fighter = Fighter;
