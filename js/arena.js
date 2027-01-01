/* ============================================================================
   BIHAR KOMBAT — Animated Bihar Village Fighting Arena
   Features:
   - Golden-saffron sunset sky & warm radial sun halo
   - Drifting stylized clouds & flying birds
   - Rolling mustard fields (sarso ke khet) swaying in breeze
   - Traditional Bihar village houses with Madhubani/Mithila art panels
   - Waving palm & neem trees
   - Local chai stall ("BABU JI KI CHAI") with steaming kettle & kulhads
   - Classic painted Bihar cycle rickshaw
   - Quirky signboard ("BIHAR KOMBAT AKHADA • PATNA")
   - Hanging marigold toran garlands & colorful bunting
   - Textured akhada fighting ground with decorative Madhubani border
   ============================================================================ */

class BiharArena {
  constructor() {
    this.time = 0;
    this.clouds = [
      { x: 140, y: 112, s: 1.05, spd: 12 },
      { x: 520, y: 86, s: 1.35, spd: 9 },
      { x: 960, y: 128, s: 0.92, spd: 15 },
      { x: 1220, y: 74, s: 1.15, spd: 10 }
    ];
    this.birds = [
      { x: 260, y: 155, spd: 28, phase: 0.2 },
      { x: 292, y: 146, spd: 28, phase: 1.1 },
      { x: 840, y: 132, spd: 22, phase: 2.4 }
    ];
    this.steamPuffs = [];
    this.petals = [];
    for (let i = 0; i < 24; i++) {
      this.petals.push({
        x: Math.random() * 1280,
        y: Math.random() * 620,
        vx: -18 - Math.random() * 24,
        vy: 14 + Math.random() * 22,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.5,
        size: 3 + Math.random() * 4,
        color: Math.random() > 0.45 ? '#ff9f1c' : '#ffd12a'
      });
    }
    this.mustardSway = [];
    for (let i = 0; i < 95; i++) {
      this.mustardSway.push({
        x: (i / 95) * 1340 - 30,
        h: 36 + (i % 5) * 8 + Math.sin(i * 3.1) * 6,
        phase: i * 0.45
      });
    }
  }

  update(dt) {
    this.time += dt;
    this.clouds.forEach(c => {
      c.x += c.spd * dt;
      if (c.x > 1420) c.x = -160;
    });
    this.birds.forEach(b => {
      b.x += b.spd * dt;
      b.phase += dt * 7;
      if (b.x > 1360) b.x = -80;
    });
    // Chai stall steam
    if (Math.random() < dt * 7) {
      this.steamPuffs.push({
        x: 204 + (Math.random() - 0.5) * 10,
        y: 500,
        vy: -24 - Math.random() * 16,
        vx: 8 + (Math.random() - 0.5) * 14,
        r: 5 + Math.random() * 4,
        alpha: 0.55
      });
    }
    for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
      const p = this.steamPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 11;
      p.alpha -= dt * 0.34;
      if (p.alpha <= 0) this.steamPuffs.splice(i, 1);
    }
    // Marigold petals & dust
    this.petals.forEach(p => {
      p.x += p.vx * dt + Math.sin(this.time * 1.5 + p.rot) * 14 * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.y > 640) {
        p.y = -15;
        p.x = Math.random() * 1340;
      }
      if (p.x < -30) p.x = 1310;
    });
  }

  draw(ctx, w, h, specialDim = 0) {
    // 1. Vibrant Bihar Sunset Sky
    const sky = ctx.createLinearGradient(0, 0, 0, 560);
    sky.addColorStop(0, '#c84b20');
    sky.addColorStop(0.28, '#e87a24');
    sky.addColorStop(0.62, '#f9b939');
    sky.addColorStop(1, '#ffe48f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle decorative Mithila sun mandala behind clouds
    const sunX = w * 0.5;
    const sunY = 235;
    const halo = ctx.createRadialGradient(sunX, sunY, 30, sunX, sunY, 270);
    halo.addColorStop(0, 'rgba(255, 252, 210, 0.92)');
    halo.addColorStop(0.32, 'rgba(255, 224, 110, 0.52)');
    halo.addColorStop(1, 'rgba(255, 160, 40, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 270, 0, Math.PI * 2);
    ctx.fill();

    // Sun disc + subtle Madhubani rays
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(this.time * 0.04);
    ctx.strokeStyle = 'rgba(255, 240, 175, 0.25)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 92, Math.sin(a) * 92);
      ctx.lineTo(Math.cos(a) * 145, Math.sin(a) * 145);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#fff3b8';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
    ctx.fill();

    // 2. Stylized Clouds
    this.clouds.forEach(c => this._drawCloud(ctx, c.x, c.y, c.s));

    // Distant Birds
    ctx.strokeStyle = '#5c2614';
    ctx.lineWidth = 2.2;
    this.birds.forEach(b => {
      const flap = Math.sin(b.phase) * 5;
      ctx.beginPath();
      ctx.moveTo(b.x - 10, b.y + flap);
      ctx.quadraticCurveTo(b.x - 4, b.y - 5, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 4, b.y - 5, b.x + 10, b.y + flap);
      ctx.stroke();
    });

    // 3. Distant Green Hills / Tree Line
    ctx.fillStyle = '#738f34';
    ctx.beginPath();
    ctx.moveTo(0, 445);
    ctx.quadraticCurveTo(220, 392, 460, 428);
    ctx.quadraticCurveTo(720, 378, 980, 425);
    ctx.quadraticCurveTo(1160, 395, w, 430);
    ctx.lineTo(w, 550);
    ctx.lineTo(0, 550);
    ctx.closePath();
    ctx.fill();

    // 4. Swaying Palm & Neem Trees (background layer)
    this._drawPalmTree(ctx, 84, 470, 1.05, 0.2);
    this._drawPalmTree(ctx, 368, 452, 0.85, 1.3);
    this._drawPalmTree(ctx, 902, 456, 0.9, 2.1);
    this._drawPalmTree(ctx, 1205, 474, 1.08, 0.8);
    this._drawNeemTree(ctx, 510, 466, 0.82);
    this._drawNeemTree(ctx, 780, 464, 0.78);

    // 5. Mustard Fields (Sarso ke Khet)
    const fieldGrad = ctx.createLinearGradient(0, 430, 0, 535);
    fieldGrad.addColorStop(0, '#a6a822');
    fieldGrad.addColorStop(0.55, '#e8c41c');
    fieldGrad.addColorStop(1, '#c48f14');
    ctx.fillStyle = fieldGrad;
    ctx.fillRect(0, 438, w, 102);

    // Swaying mustard stalks
    for (let i = 0; i < this.mustardSway.length; i++) {
      const m = this.mustardSway[i];
      const sway = Math.sin(this.time * 2.1 + m.phase) * 5;
      ctx.strokeStyle = i % 2 === 0 ? '#5c7c22' : '#739128';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(m.x, 516);
      ctx.quadraticCurveTo(m.x + sway * 0.5, 516 - m.h * 0.5, m.x + sway, 516 - m.h);
      ctx.stroke();

      // Bright yellow sarso flower clusters
      ctx.fillStyle = i % 3 === 0 ? '#ffe548' : '#ffd000';
      ctx.beginPath();
      ctx.arc(m.x + sway, 516 - m.h, 5.5, 0, Math.PI * 2);
      ctx.arc(m.x + sway - 4, 519 - m.h, 3.8, 0, Math.PI * 2);
      ctx.arc(m.x + sway + 4, 519 - m.h, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Traditional Bihar Village Houses with Madhubani Art Panels
    this._drawVillageHouse(ctx, 290, 355, 165, 175, '#f0d8a8', '#a63a1f', true);
    this._drawVillageHouse(ctx, 845, 348, 180, 182, '#f5e1be', '#9c2d23', false);

    // 7. Central Decorative Akhada Arch / Signboard
    this._drawSignboard(ctx, 520, 326, 240, 68);

    // 8. Left Foreground Prop: Local Chai Stall ("BABU JI KI CHAI")
    this._drawChaiStall(ctx, 58, 392);

    // 9. Right Foreground Prop: Classic Painted Bihar Cycle Rickshaw
    this._drawRickshaw(ctx, 1020, 444);

    // 10. Overhead Hanging Marigold Torans & Festive Bunting
    this._drawBunting(ctx, -10, 42, 640, 118);
    this._drawBunting(ctx, 640, 118, 1290, 42);

    // Atmospheric warmth overlay so characters pop cleanly!
    const haze = ctx.createLinearGradient(0, 260, 0, 560);
    haze.addColorStop(0, 'rgba(255, 210, 120, 0.08)');
    haze.addColorStop(1, 'rgba(40, 16, 6, 0.24)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 260, w, 310);

    // 11. Fighting Ground — Packed-Earth Akhada Stage with Madhubani Brick Border
    this._drawGround(ctx, w, h);

    // Special attack dramatic background dim (focuses eyes on fighters!)
    if (specialDim > 0.01) {
      ctx.fillStyle = `rgba(18, 6, 4, ${Math.min(0.68, specialDim)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Floating marigold petals (subtle)
    this.petals.forEach(p => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  _drawCloud(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255, 238, 198, 0.65)';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.arc(28, -10, 32, 0, Math.PI * 2);
    ctx.arc(62, -2, 24, 0, Math.PI * 2);
    ctx.arc(28, 10, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawPalmTree(ctx, x, groundY, s, phase) {
    const sway = Math.sin(this.time * 1.4 + phase) * 8;
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(s, s);
    // Curved trunk
    ctx.strokeStyle = '#5c3a21';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -90, 22 + sway, -185);
    ctx.stroke();

    // Trunk ring marks
    ctx.strokeStyle = '#3d2413';
    ctx.lineWidth = 2;
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      const tx = 10 * 2 * (1 - t) * t + (22 + sway) * t * t;
      const ty = -185 * t * t - 180 * (1 - t) * t + 90 * t * t;
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty);
      ctx.lineTo(tx + 5, ty);
      ctx.stroke();
    }

    // Waving fronds
    const topX = 22 + sway;
    const topY = -185;
    const angles = [-2.6, -2.05, -1.5, -0.95, -0.45, 0.15];
    angles.forEach((a, i) => {
      const fs = Math.sin(this.time * 2.1 + phase + i * 0.6) * 0.08;
      ctx.save();
      ctx.translate(topX, topY);
      ctx.rotate(a + fs);
      ctx.fillStyle = i % 2 === 0 ? '#3a6b24' : '#4f852c';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(42, -16, 78, 12);
      ctx.quadraticCurveTo(38, 4, 0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  _drawNeemTree(ctx, x, groundY, s) {
    const sway = Math.sin(this.time * 1.1 + x * 0.01) * 4;
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(s, s);
    ctx.fillStyle = '#4e2f19';
    ctx.fillRect(-10, -82, 20, 88);
    // Foliage puffs
    ctx.fillStyle = '#2e5d1e';
    ctx.beginPath();
    ctx.arc(-26 + sway, -94, 34, 0, Math.PI * 2);
    ctx.arc(24 + sway, -96, 36, 0, Math.PI * 2);
    ctx.arc(0 + sway, -124, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4e8a2a';
    ctx.beginPath();
    ctx.arc(-18 + sway, -104, 22, 0, Math.PI * 2);
    ctx.arc(14 + sway, -112, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawVillageHouse(ctx, x, y, w, h, wallColor, roofColor, hasArch) {
    // Wall
    ctx.fillStyle = wallColor;
    ctx.fillRect(x, y + 48, w, h - 48);
    ctx.strokeStyle = '#63351b';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y + 48, w, h - 48);

    // Lower red-oxide dado stripe (classic rural Bihar wall!)
    ctx.fillStyle = '#b84225';
    ctx.fillRect(x + 2, y + h - 48, w - 4, 46);

    // Madhubani white floral/geometric border strip
    ctx.strokeStyle = '#fff5d6';
    ctx.lineWidth = 2;
    for (let dx = 14; dx < w - 10; dx += 22) {
      ctx.beginPath();
      ctx.moveTo(x + dx - 7, y + h - 44);
      ctx.lineTo(x + dx, y + h - 56);
      ctx.lineTo(x + dx + 7, y + h - 44);
      ctx.stroke();
      ctx.fillStyle = '#ffd230';
      ctx.beginPath();
      ctx.arc(x + dx, y + h - 38, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sloped terracotta tiled roof (khapra)
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 54);
    ctx.lineTo(x + w * 0.5, y);
    ctx.lineTo(x + w + 18, y + 54);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4d190e';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Door & window
    ctx.fillStyle = '#4f2814';
    if (hasArch) {
      ctx.beginPath();
      ctx.roundRect(x + 26, y + 84, 42, 91, [18, 18, 0, 0]);
      ctx.fill();
    } else {
      ctx.fillRect(x + w - 68, y + 88, 42, 94);
    }

    // Painted Mithila Sun/Fish mural circle on wall
    const mx = hasArch ? x + 114 : x + 58;
    const my = y + 92;
    ctx.fillStyle = '#f28c18';
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8f1d14';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#fff5c0';
    ctx.beginPath();
    ctx.arc(mx, my, 10, 0, Math.PI * 2);
    ctx.fill();
    // Little Mithila border dots
    ctx.fillStyle = '#8f1d14';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(mx + Math.cos(a) * 15, my + Math.sin(a) * 15, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawSignboard(ctx, x, y, w, h) {
    // Bamboo/metal posts
    ctx.fillStyle = '#4f2d18';
    ctx.fillRect(x + 26, y + h - 4, 10, 142);
    ctx.fillRect(x + w - 36, y + h - 4, 10, 142);

    // Ornate Bihar signboard frame
    ctx.fillStyle = '#751212';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffd230';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Corner dots (truck-art style!)
    ctx.fillStyle = '#29e3a8';
    [
      [x + 12, y + 12],
      [x + w - 12, y + 12],
      [x + 12, y + h - 12],
      [x + w - 12, y + h - 12]
    ].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px Impact, "Arial Black", sans-serif';
    ctx.fillStyle = '#ffe052';
    ctx.fillText('BIHAR AKHADA', x + w / 2, y + 26);
    ctx.font = '700 12px "Trebuchet MS", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('★ PATNA • MITHILA • DHAMAKA ★', x + w / 2, y + 48);
  }

  _drawChaiStall(ctx, x, y) {
    // Bamboo poles
    ctx.fillStyle = '#7a5126';
    ctx.fillRect(x + 8, y + 12, 8, 152);
    ctx.fillRect(x + 184, y + 12, 8, 152);

    // Striped tarp awning (red & yellow)
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#d92626' : '#ffd226';
      ctx.beginPath();
      ctx.moveTo(x - 4 + i * 35, y + 24);
      ctx.lineTo(x + 14 + i * 35, y - 6);
      ctx.lineTo(x + 49 + i * 35, y - 6);
      ctx.lineTo(x + 31 + i * 35, y + 24);
      ctx.closePath();
      ctx.fill();
    }

    // Stall sign
    ctx.fillStyle = '#ffe875';
    ctx.fillRect(x + 18, y + 24, 166, 26);
    ctx.strokeStyle = '#9c1c14';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 18, y + 24, 166, 26);
    ctx.fillStyle = '#8c1111';
    ctx.font = '900 14px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BABU JI KI CHAI', x + 101, y + 38);

    // Wooden counter
    ctx.fillStyle = '#7c4520';
    ctx.fillRect(x + 12, y + 106, 178, 56);
    ctx.fillStyle = '#a36030';
    ctx.fillRect(x + 6, y + 102, 190, 10);

    // Kettle + Clay Kulhad cups
    ctx.fillStyle = '#c4c9cf';
    ctx.beginPath();
    ctx.roundRect(x + 132, y + 78, 28, 25, 8);
    ctx.fill();
    ctx.fillRect(x + 154, y + 83, 10, 5);
    // Kulhads
    ctx.fillStyle = '#c96f32';
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(x + 32 + k * 20, y + 90, 11, 13);
    }

    // Rising Chai Steam!
    this.steamPuffs.forEach(p => {
      ctx.fillStyle = `rgba(255, 250, 235, ${Math.max(0, p.alpha)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  _drawRickshaw(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    // Ground shadow
    ctx.fillStyle = 'rgba(20, 8, 2, 0.35)';
    ctx.beginPath();
    ctx.ellipse(98, 120, 96, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wheels
    [32, 148].forEach(wx => {
      ctx.strokeStyle = '#241c18';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(wx, 92, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#d4d9df';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(wx, 92);
        ctx.lineTo(wx + Math.cos(a) * 26, 92 + Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffbe1a';
      ctx.beginPath();
      ctx.arc(wx, 92, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cycle frame
    ctx.strokeStyle = '#189a56';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(32, 92);
    ctx.lineTo(68, 56);
    ctx.lineTo(116, 76);
    ctx.lineTo(148, 92);
    ctx.moveTo(68, 56);
    ctx.lineTo(62, 34); // handlebar stem
    ctx.moveTo(52, 34);
    ctx.lineTo(76, 36); // handlebar
    ctx.stroke();

    // Colorful hood (iconic red/yellow/blue Patna rickshaw!)
    ctx.fillStyle = '#e02828';
    ctx.beginPath();
    ctx.roundRect(104, 16, 78, 60, [32, 12, 6, 6]);
    ctx.fill();
    ctx.strokeStyle = '#ffd230';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Seat cushion
    ctx.fillStyle = '#1f55b5';
    ctx.fillRect(106, 62, 58, 16);
    // Decorative tassel garland
    ctx.fillStyle = '#ffbe1a';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(106 + i * 16, 48, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBunting(ctx, x1, y1, x2, y2) {
    // Rope
    ctx.strokeStyle = '#5c280e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, Math.max(y1, y2) + 28, x2, y2);
    ctx.stroke();

    // Marigold blossoms + colorful pennants
    const count = 18;
    const colors = ['#ff3b2f', '#ffd226', '#16a34a', '#ff7b00', '#e11d74'];
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const mx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) * 0.5) + t * t * x2;
      const my = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + 28) + t * t * y2;
      const sway = Math.sin(this.time * 2.5 + i * 0.7) * 3;
      if (i % 2 === 0) {
        ctx.fillStyle = i % 4 === 0 ? '#ff9800' : '#ffcf24';
        ctx.beginPath();
        ctx.arc(mx + sway * 0.4, my + 6, 6.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(mx - 8, my);
        ctx.lineTo(mx + 8, my);
        ctx.lineTo(mx + sway, my + 20);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  _drawGround(ctx, w, h) {
    const gy = window.BK_CONFIG.GROUND_Y;

    // Back brick retaining curb with Mithila painted strip
    ctx.fillStyle = '#822c17';
    ctx.fillRect(0, gy - 58, w, 24);
    ctx.fillStyle = '#ffd230';
    ctx.fillRect(0, gy - 58, w, 5);

    // Repeating Mithila triangle border along curb
    for (let x = 0; x < w; x += 28) {
      ctx.fillStyle = x % 56 === 0 ? '#fff5cf' : '#ff8c1a';
      ctx.beginPath();
      ctx.moveTo(x, gy - 34);
      ctx.lineTo(x + 14, gy - 50);
      ctx.lineTo(x + 28, gy - 34);
      ctx.closePath();
      ctx.fill();
    }

    // Main packed-earth akhada fighting mat
    const floor = ctx.createLinearGradient(0, gy - 36, 0, h);
    floor.addColorStop(0, '#c28445');
    floor.addColorStop(0.32, '#9e622b');
    floor.addColorStop(0.75, '#734019');
    floor.addColorStop(1, '#47220c');
    ctx.fillStyle = floor;
    ctx.fillRect(0, gy - 36, w, h - (gy - 36));

    // Perspective stone/akhada ring lines
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, gy + 12);
    ctx.lineTo(w, gy + 12);
    ctx.stroke();

    // Decorative center akhada mandala emblem on ground
    ctx.save();
    ctx.translate(w / 2, gy - 2);
    ctx.scale(1, 0.26);
    ctx.strokeStyle = 'rgba(255, 210, 60, 0.28)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200, 40, 25, 0.28)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Subtle earthy pebble speckles
    ctx.fillStyle = 'rgba(60, 28, 10, 0.28)';
    for (let i = 0; i < 42; i++) {
      const px = ((i * 197) % w);
      const py = gy - 22 + ((i * 53) % 92);
      ctx.beginPath();
      ctx.ellipse(px, py, 6 + (i % 5), 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom arcade decorative border bar
    const bot = ctx.createLinearGradient(0, h - 18, 0, h);
    bot.addColorStop(0, '#ffd026');
    bot.addColorStop(1, '#a31d14');
    ctx.fillStyle = bot;
    ctx.fillRect(0, h - 14, w, 14);
  }
}

window.BiharArena = BiharArena;
