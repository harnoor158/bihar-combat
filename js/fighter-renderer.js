/* ============================================================================
   BIHAR KOMBAT — Articulated 2D Fighter Sprite Renderer
   Uses the EXACT uploaded head cutouts (ganeshsir-head.png / chotapandit-head.png)
   mounted on richly shaded arcade fighting bodies matching their exact outfits:
   - GANESH SIR: yellow collared shirt, glittery white Nehru waistcoat,
                 dark distressed jeans with red square patches, earring & boots
   - CHOTAPANDIT: crimson red button shirt (rolled sleeves), silver pendant chain,
                  black belt, navy pants, white beaded bracelet & orange kalawa
   ============================================================================ */

class FighterRenderer {
  constructor() {
    this.headImages = {};
    this.fullImages = {};
    this._loadHead('ganeshsir', window.BK_CONFIG.CHARACTERS.ganeshsir.headImg);
    this._loadHead('chotapandit', window.BK_CONFIG.CHARACTERS.chotapandit.headImg);
    this._loadHead('laddoo', window.BK_CONFIG.CHARACTERS.laddoo.headImg);
    this._loadFullImage('laddoo', window.BK_CONFIG.CHARACTERS.laddoo.fullImg);
  }

  _loadHead(id, src) {
    const img = new Image();
    img.src = src;
    this.headImages[id] = img;
  }

  _loadFullImage(id, src) {
    const img = new Image();
    img.src = src;
    this.fullImages[id] = img;
  }

  draw(ctx, fighter, time) {
    const cfg = fighter.cfg;
    const pose = this._computePose(fighter, time);

    // Draw dodge / special afterimage ghosts
    if (fighter.afterimages && fighter.afterimages.length > 0) {
      fighter.afterimages.forEach(g => {
        ctx.save();
        ctx.globalAlpha = g.alpha * 0.42;
        this._drawRig(ctx, fighter, g.pose, g.x, g.y, g.facing, true, g.tint || cfg.accent);
        ctx.restore();
      });
    }

    // Grounded elliptical shadow
    const groundY = window.BK_CONFIG.GROUND_Y;
    const heightAbove = Math.max(0, groundY - fighter.y);
    const shScale = Math.max(0.45, 1 - heightAbove / 420);
    ctx.save();
    ctx.fillStyle = `rgba(22, 8, 2, ${0.42 * shScale})`;
    ctx.beginPath();
    ctx.ellipse(fighter.x, groundY + 4, 52 * shScale * cfg.scale, 13 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Active fighter aura when energy is full or doing a special!
    if (fighter.state === 'special' || fighter.energy >= 99) {
      ctx.save();
      const pulse = 0.85 + Math.sin(time * 16) * 0.15;
      const g = ctx.createRadialGradient(
        fighter.x, fighter.y - 98, 12,
        fighter.x, fighter.y - 98, (fighter.state === 'special' ? 128 : 88) * pulse
      );
      g.addColorStop(0, fighter.state === 'special' ? cfg.aura : 'rgba(255, 220, 60, 0.35)');
      g.addColorStop(1, 'rgba(255, 120, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y - 98, (fighter.state === 'special' ? 128 : 88) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw the full articulated character!
    this._drawRig(ctx, fighter, pose, fighter.x, fighter.y, fighter.facing, false);

    // Chota Tornado swirling vortex visual overlay!
    if (fighter.state === 'special' && fighter.activeSpecial && fighter.activeSpecial.id === 'cp_tornado') {
      this._drawTornadoOverlay(ctx, fighter.x, fighter.y - 88, time);
    }

    // Glowing block shield overlay
    if (fighter.state === 'block' || fighter.state === 'blockstun') {
      ctx.save();
      const sx = fighter.x + fighter.facing * 42;
      const sy = fighter.y - (fighter.crouching ? 74 : 106);
      const shieldGrad = ctx.createRadialGradient(sx, sy, 6, sx, sy, 56);
      shieldGrad.addColorStop(0, 'rgba(126, 249, 255, 0.45)');
      shieldGrad.addColorStop(1, 'rgba(40, 180, 255, 0)');
      ctx.fillStyle = shieldGrad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 22, 58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(165, 252, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx - fighter.facing * 12, sy, 48, fighter.facing > 0 ? -0.9 : Math.PI - 0.9, fighter.facing > 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Small P1 / P2 arcade floor indicator arrow
    ctx.save();
    ctx.font = '900 13px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = fighter.slot === 'p1' ? '#ffd026' : '#64f4ff';
    ctx.strokeStyle = '#1a0604';
    ctx.lineWidth = 3;
    const tagY = fighter.y - 216 * cfg.scale + (pose.hipY * 0.4);
    ctx.strokeText(fighter.slot.toUpperCase(), fighter.x, tagY);
    ctx.fillText(fighter.slot.toUpperCase(), fighter.x, tagY);
    ctx.restore();
  }

  _drawTornadoOverlay(ctx, x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 6; i++) {
      const yy = 68 - i * 28;
      const rw = 28 + i * 16;
      const wobble = Math.sin(time * 26 + i * 1.4) * 14;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 110, 36, 0.85)' : 'rgba(255, 230, 80, 0.8)';
      ctx.lineWidth = 7 - i * 0.6;
      ctx.beginPath();
      ctx.ellipse(wobble, yy, rw, 14, Math.sin(time * 12 + i) * 0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRig(ctx, fighter, pose, x, y, facing, isGhost, ghostTint) {
    const id = fighter.cfg.id;
    const s = fighter.cfg.scale;
    const hitFlash = !isGhost && fighter.hitFlashTimer > 0;
    const isGanesh = id === 'ganeshsir';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * s, s);

    if (pose.spin) {
      ctx.translate(0, -90);
      ctx.rotate(pose.spin);
      ctx.translate(0, 90);
    }

    // Apply body hip offset & tilt
    ctx.translate(pose.hipX || 0, pose.hipY || 0);
    ctx.rotate(pose.bodyTilt || 0);

    // Laddoo uses his own uploaded full-character artwork, not another fighter's
    // generated body with a swapped head. Physics and hitboxes remain identical.
    if (id === 'laddoo') {
      const image = this.fullImages.laddoo;
      if (image && image.complete && image.naturalWidth > 0) {
        const maxW = 176;
        const maxH = 238;
        const fit = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight);
        const w = image.naturalWidth * fit;
        const h = image.naturalHeight * fit;
        if (isGhost) ctx.filter = 'brightness(1.8) sepia(1) saturate(4)';
        else if (hitFlash) ctx.filter = 'brightness(2.4)';
        ctx.drawImage(image, -w / 2, -h - 5, w, h);
        ctx.filter = 'none';
      } else {
        // Keep a visible fallback while the uploaded artwork loads.
        ctx.fillStyle = hitFlash ? '#ffffff' : '#f3a33b';
        ctx.strokeStyle = '#1b0907';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-43, -202, 86, 194, 24);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Outfit palette
    const skin = hitFlash ? '#ffffff' : (isGanesh ? '#eab897' : '#d89b72');
    const shirt = hitFlash ? '#fff2b0' : (isGanesh ? '#f7ea72' : '#d91e26');
    const shirtDark = hitFlash ? '#ffffff' : (isGanesh ? '#d9c43e' : '#9c1118');
    const pants = hitFlash ? '#ffffff' : (isGanesh ? '#4b4e54' : '#1b2038');
    const pantsDark = hitFlash ? '#eeeeee' : (isGanesh ? '#323438' : '#101424');
    const shoe = hitFlash ? '#ffffff' : (isGanesh ? '#2e211b' : '#231c18');
    const jacket = hitFlash ? '#ffffff' : '#f4f6f9';
    const outline = '#1b0907';

    // Draw order: Back leg -> Back arm -> Torso -> Head -> Front leg -> Front arm
    // 1. Back Leg
    this._drawLeg(ctx, -12, -74, pose.blHip, pose.blKnee, pantsDark, shoe, outline, isGanesh, true);

    // 2. Back Arm
    this._drawArm(ctx, -16, -126, pose.baShoulder, pose.baElbow, shirtDark, skin, outline, isGanesh, true, pose.fistGlow);

    // 3. Torso
    ctx.save();
    ctx.fillStyle = shirt;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-27, -138, 54, 70, [14, 14, 8, 8]);
    ctx.fill();
    ctx.stroke();

    // Outfit-specific torso details!
    if (isGanesh) {
      // Glittery White Nehru Waistcoat / Jacket with diagonal placket!
      ctx.fillStyle = jacket;
      ctx.beginPath();
      ctx.moveTo(-25, -136);
      ctx.lineTo(-4, -136);
      ctx.lineTo(12, -108);
      ctx.lineTo(24, -136);
      ctx.lineTo(27, -136);
      ctx.lineTo(29, -56);
      ctx.lineTo(6, -64);
      ctx.lineTo(-27, -58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Silver sparkly diagonal placket border
      ctx.strokeStyle = hitFlash ? '#ffffff' : '#b8c4d4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4, -124);
      ctx.lineTo(15, -62);
      ctx.stroke();

      // Buttons
      ctx.fillStyle = '#d4dbe4';
      [-114, -96, -78].forEach((by, i) => {
        ctx.beginPath();
        ctx.arc(6 + i * 3, by, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Yellow shirt collar peeking out
      ctx.fillStyle = '#f7ea72';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -138);
      ctx.lineTo(0, -126);
      ctx.lineTo(12, -138);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sparkle glints on waistcoat
      if (!hitFlash && !isGhost) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(-14, -110, 3, 3);
        ctx.fillRect(14, -94, 3, 3);
        ctx.fillRect(-6, -76, 3, 3);
      }
    } else {
      // Chotapandit's iconic Crimson Shirt + Collar + Buttons + Silver Pendant + Black Belt!
      ctx.fillStyle = shirtDark;
      ctx.fillRect(1, -136, 4, 66);

      // Shirt buttons
      ctx.fillStyle = '#1b0907';
      [-114, -98, -82].forEach(by => {
        ctx.beginPath();
        ctx.arc(3, by, 2.3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Shirt pocket
      ctx.strokeStyle = '#750c12';
      ctx.lineWidth = 2;
      ctx.strokeRect(8, -116, 13, 14);

      // Silver pendant chain!
      ctx.strokeStyle = '#e6ecf5';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, -134);
      ctx.quadraticCurveTo(0, -108, 10, -134);
      ctx.stroke();
      ctx.fillStyle = '#f0f5ff';
      ctx.beginPath();
      ctx.arc(1, -114, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Black leather belt & silver buckle
      ctx.fillStyle = '#121215';
      ctx.fillRect(-27, -75, 54, 9);
      ctx.fillStyle = '#d4dae3';
      ctx.fillRect(0, -76, 10, 11);
    }
    ctx.restore();

    // 4. Neck + EXACT UPLOADED PHOTO HEAD!
    ctx.save();
    ctx.translate(pose.headX || 2, -138 + (pose.headY || 0));
    ctx.rotate(pose.headTilt || 0);

    // Subtle neck connector
    ctx.fillStyle = skin;
    ctx.fillRect(-10, -10, 20, 16);

    const headImg = this.headImages[id];
    if (headImg && headImg.complete && headImg.naturalWidth > 0) {
      const hs = fighter.cfg.headScale;
      const hw = headImg.naturalWidth * hs;
      const hh = headImg.naturalHeight * hs;
      if (isGhost) {
        ctx.filter = 'brightness(1.8) sepia(1) saturate(4)';
      } else if (hitFlash) {
        ctx.filter = 'brightness(2.4)';
      }
      ctx.drawImage(headImg, -hw * 0.5, -hh + 14 + fighter.cfg.headOffsetY, hw, hh);
      ctx.filter = 'none';
    } else {
      // Fallback circle only before image finishes loading
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(0, -34, 32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Front Leg
    this._drawLeg(ctx, 10, -74, pose.flHip, pose.flKnee, pants, shoe, outline, isGanesh, false);

    // 6. Front Arm (with rolled sleeve & Chotapandit's iconic beaded bracelet + red rakhi!)
    this._drawArm(ctx, 14, -124, pose.faShoulder, pose.faElbow, shirt, skin, outline, isGanesh, false, pose.fistGlow);

    ctx.restore();

    // Optional punch/kick smear arc for juicy arcade impact!
    if (!isGhost && pose.smear) {
      ctx.save();
      ctx.translate(x + facing * pose.smear.x, y + pose.smear.y);
      ctx.scale(facing, 1);
      ctx.strokeStyle = fighter.cfg.accent;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = pose.smear.w || 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, pose.smear.r, pose.smear.a1, pose.smear.a2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (pose.smear.w || 12) * 0.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawLeg(ctx, ox, oy, hipAng, kneeAng, pantsColor, shoeColor, outline, isGanesh, isBack) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(hipAng);
    // Thigh
    ctx.fillStyle = pantsColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-11, -4, 22, 42, 9);
    ctx.fill();
    ctx.stroke();

    // Ganesh Sir's iconic red-bordered square jeans patches!
    if (isGanesh && !isBack) {
      ctx.fillStyle = '#a83329';
      ctx.fillRect(-6, 10, 12, 12);
      ctx.strokeStyle = '#f2c1a0';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-6, 10, 12, 12);
    }

    // Shin
    ctx.translate(0, 34);
    ctx.rotate(kneeAng);
    ctx.fillStyle = pantsColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-9.5, -2, 19, 40, 8);
    ctx.fill();
    ctx.stroke();

    // Shoe / Boot
    ctx.fillStyle = shoeColor;
    ctx.beginPath();
    ctx.roundRect(-10, 32, 31, 15, [6, 10, 4, 4]);
    ctx.fill();
    ctx.stroke();
    // Shoe sole highlight
    ctx.fillStyle = '#c4a988';
    ctx.fillRect(-8, 43, 27, 3);
    ctx.restore();
  }

  _drawArm(ctx, ox, oy, shAng, elAng, sleeveColor, skinColor, outline, isGanesh, isBack, fistGlow) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(shAng);
    // Upper arm (sleeve)
    ctx.fillStyle = sleeveColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-10, -6, 20, 34, 9);
    ctx.fill();
    ctx.stroke();

    // Forearm
    ctx.translate(0, 26);
    ctx.rotate(elAng);
    ctx.fillStyle = isGanesh ? sleeveColor : skinColor; // Chotapandit rolled sleeves!
    ctx.beginPath();
    ctx.roundRect(-8.5, -3, 17, 32, 8);
    ctx.fill();
    ctx.stroke();

    // Chotapandit's iconic white beaded bracelet + orange/red kalawa!
    if (!isGanesh) {
      ctx.fillStyle = '#ff5714';
      ctx.fillRect(-9, 17, 18, 4.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-9, 21.5, 18, 4);
    }

    // Fist glow during heavy/special attacks!
    if (fistGlow && !isBack) {
      const g = ctx.createRadialGradient(0, 30, 2, 0, 30, 30);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, fistGlow);
      g.addColorStop(1, 'rgba(255,140,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 30, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fist
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(0, 32, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _computePose(f, time) {
    const t = f.stateTimer;
    const id = f.cfg.id;
    const isGanesh = id === 'ganeshsir';

    // Default neutral fighting stance
    const breathe = Math.sin(time * (isGanesh ? 4.2 : 5.6) + (f.slot === 'p2' ? 1.5 : 0));
    const p = {
      hipX: 0,
      hipY: breathe * 3.5,
      bodyTilt: 0.05,
      headX: 2,
      headY: breathe * 2,
      headTilt: -0.02 + breathe * 0.03,
      blHip: 0.28,
      blKnee: 0.14,
      flHip: -0.34,
      flKnee: 0.22,
      baShoulder: -0.58 + breathe * 0.07,
      baElbow: -1.45,
      faShoulder: -0.82 - breathe * 0.07,
      faElbow: -1.35,
      spin: 0,
      fistGlow: null,
      smear: null
    };

    switch (f.state) {
      case 'walk_f': {
        const w = Math.sin(time * 13);
        p.bodyTilt = 0.14;
        p.hipY = Math.abs(w) * -7;
        p.blHip = -w * 0.56;
        p.flHip = w * 0.56;
        p.blKnee = Math.max(0.1, w * 0.45);
        p.flKnee = Math.max(0.1, -w * 0.45);
        p.baShoulder = w * 0.35 - 0.5;
        p.faShoulder = -w * 0.35 - 0.7;
        break;
      }
      case 'walk_b': {
        const w = Math.sin(time * 11);
        p.bodyTilt = -0.06;
        p.hipY = Math.abs(w) * -5;
        p.blHip = w * 0.46;
        p.flHip = -w * 0.46;
        p.blKnee = 0.2;
        p.flKnee = 0.2;
        break;
      }
      case 'jump': {
        const rising = f.vy < 0;
        p.hipY = -6;
        p.bodyTilt = rising ? 0.12 : -0.08;
        p.blHip = rising ? 0.55 : 0.25;
        p.blKnee = 0.9;
        p.flHip = rising ? -0.75 : -0.35;
        p.flKnee = 0.85;
        p.baShoulder = -1.6;
        p.faShoulder = -1.2;
        break;
      }
      case 'crouch': {
        p.hipY = 42;
        p.bodyTilt = 0.2;
        p.headY = 6;
        p.blHip = -1.0;
        p.blKnee = 1.65;
        p.flHip = -1.15;
        p.flKnee = 1.65;
        p.baShoulder = -1.1;
        p.faShoulder = -1.35;
        break;
      }
      case 'block':
      case 'blockstun': {
        const rec = f.state === 'blockstun' ? -0.14 : 0;
        p.bodyTilt = -0.1 + rec;
        p.hipX = f.state === 'blockstun' ? -10 : 0;
        p.hipY = f.crouching ? 38 : 6;
        p.headTilt = 0.1;
        p.baShoulder = -1.65;
        p.baElbow = -1.55;
        p.faShoulder = -1.85;
        p.faElbow = -1.45;
        if (f.crouching) {
          p.blHip = -0.95; p.blKnee = 1.55;
          p.flHip = -1.1; p.flKnee = 1.55;
        }
        break;
      }
      case 'dodge': {
        p.bodyTilt = f.dodgeDir * f.facing * 0.48;
        p.hipY = 16;
        p.blHip = 0.6; p.flHip = -0.75;
        p.baShoulder = 0.6; p.faShoulder = -0.9;
        break;
      }
      case 'attack': {
        const atk = f.activeAttack;
        if (!atk) break;
        const progress = t / (atk.startup + atk.active + atk.recovery);
        const extending = t >= atk.startup && t <= atk.startup + atk.active;
        if (atk.key === 'lp') {
          p.bodyTilt = extending ? 0.22 : 0.08;
          p.faShoulder = extending ? -1.62 : -0.7;
          p.faElbow = extending ? 0.08 : -1.5;
          if (extending) {
            p.fistGlow = f.cfg.accent;
            p.smear = { x: 46, y: -120, r: 44, a1: -0.7, a2: 0.45, w: 9 };
          }
        } else if (atk.key === 'hp') {
          p.bodyTilt = extending ? 0.36 : -0.18;
          p.hipX = extending ? 22 : -10;
          p.baShoulder = extending ? -1.65 : 0.85;
          p.baElbow = extending ? 0.05 : -1.2;
          p.faShoulder = -0.45;
          if (extending) {
            p.fistGlow = '#ffbe1a';
            p.smear = { x: 56, y: -124, r: 62, a1: -1.1, a2: 0.5, w: 16 };
          }
        } else if (atk.key === 'lk') {
          p.bodyTilt = extending ? -0.18 : 0.0;
          p.flHip = extending ? -1.55 : -0.4;
          p.flKnee = extending ? 0.06 : 0.7;
          if (extending) {
            p.smear = { x: 52, y: -74, r: 52, a1: -0.45, a2: 0.65, w: 10 };
          }
        } else if (atk.key === 'hk') {
          p.bodyTilt = extending ? -0.34 : -0.1;
          p.hipY = extending ? -16 : 0;
          p.flHip = extending ? -2.02 : -0.5;
          p.flKnee = extending ? 0.04 : 0.9;
          p.baShoulder = -1.4;
          p.faShoulder = 0.6;
          if (extending) {
            p.smear = { x: 60, y: -96, r: 68, a1: -0.95, a2: 0.6, w: 16 };
          }
        }
        void progress;
        break;
      }
      case 'special': {
        const sp = f.activeSpecial;
        if (!sp) break;
        if (sp.id === 'gs_power_punch') {
          const punch = t >= sp.startup;
          p.bodyTilt = punch ? 0.42 : -0.25;
          p.hipX = punch ? 26 : -14;
          p.faShoulder = punch ? -1.62 : 0.9;
          p.faElbow = punch ? 0.02 : -1.3;
          p.fistGlow = '#ffe252';
          if (punch) p.smear = { x: 76, y: -120, r: 78, a1: -1.1, a2: 0.55, w: 22 };
        } else if (sp.id === 'gs_thunder') {
          // Dramatic sky-pointing thunder summon!
          p.bodyTilt = -0.1;
          p.faShoulder = -2.95;
          p.faElbow = -0.1;
          p.baShoulder = -2.75;
          p.baElbow = -0.15;
          p.headTilt = -0.22;
          p.fistGlow = '#66f0ff';
        } else if (sp.id === 'gs_final_warning') {
          // Boss levitating shockwave slam!
          const slam = t >= sp.startup;
          p.hipY = slam ? 12 : -24;
          p.bodyTilt = slam ? 0.28 : -0.18;
          p.faShoulder = slam ? -1.35 : -2.9;
          p.baShoulder = slam ? -1.25 : -2.8;
          p.faElbow = 0.05; p.baElbow = 0.05;
          p.fistGlow = '#ff9d00';
          if (slam) p.smear = { x: 40, y: -110, r: 108, a1: -1.5, a2: 1.5, w: 24 };
        } else if (sp.id === 'cp_rapid_punches') {
          // Hilarious blazing flurry fists!
          const f1 = Math.sin(time * 58);
          p.bodyTilt = 0.26;
          p.faShoulder = -1.58 + f1 * 0.25;
          p.faElbow = f1 > 0 ? 0.08 : -1.3;
          p.baShoulder = -1.58 - f1 * 0.25;
          p.baElbow = f1 < 0 ? 0.08 : -1.3;
          p.fistGlow = '#ff5138';
          p.smear = { x: 64, y: -118, r: 58, a1: -0.9, a2: 0.7, w: 14 };
        } else if (sp.id === 'cp_tornado') {
          p.spin = time * 26;
          p.faShoulder = -1.58; p.faElbow = 0.1;
          p.baShoulder = 1.58; p.baElbow = -0.1;
          p.hipY = -12;
          p.fistGlow = '#ff962e';
        } else if (sp.id === 'cp_pandit_power') {
          const blast = t >= sp.startup;
          p.hipY = blast ? 0 : -22;
          p.bodyTilt = blast ? 0.22 : -0.16;
          p.faShoulder = blast ? -1.58 : -2.85;
          p.baShoulder = blast ? -1.52 : -2.75;
          p.faElbow = 0.05; p.baElbow = 0.05;
          p.fistGlow = '#ff2e2e';
          if (blast) p.smear = { x: 52, y: -118, r: 112, a1: -1.4, a2: 1.4, w: 24 };
        }
        break;
      }
      case 'hitstun': {
        p.bodyTilt = -0.32;
        p.headTilt = -0.35;
        p.hipX = -10;
        p.baShoulder = -0.4;
        p.faShoulder = 0.35;
        p.blHip = 0.2;
        p.flHip = -0.5;
        break;
      }
      case 'knockdown': {
        p.bodyTilt = -1.45;
        p.hipY = 58;
        p.headTilt = -0.2;
        p.blHip = 0.2; p.flHip = -0.25;
        p.baShoulder = -1.2; p.faShoulder = 0.8;
        break;
      }
      case 'win': {
        const bounce = Math.abs(Math.sin(time * 7.5)) * -18;
        p.hipY = bounce;
        p.bodyTilt = Math.sin(time * 4) * 0.09;
        p.headTilt = Math.sin(time * 4.5) * 0.1;
        p.faShoulder = -2.85 + Math.sin(time * 8) * 0.18;
        p.faElbow = -0.2;
        p.baShoulder = isGanesh ? -0.45 : -2.65 + Math.cos(time * 8) * 0.22;
        p.baElbow = isGanesh ? -1.2 : -0.3;
        p.fistGlow = f.cfg.accent;
        break;
      }
      case 'ko': {
        p.bodyTilt = -1.52;
        p.hipY = 66;
        p.blHip = 0.1; p.flHip = -0.15;
        p.baShoulder = -1.8; p.faShoulder = 0.9;
        break;
      }
    }
    return p;
  }
}

window.FighterRenderer = FighterRenderer;
