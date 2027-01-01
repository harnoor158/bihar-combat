/* ============================================================================
   BIHAR KOMBAT — Visual Effects Engine
   Hit sparks, shockwaves, lightning bolts, Chota Tornado vortex, comic callouts,
   speed lines, marigold confetti, screen shake, hit-stop & slow-motion!
   ============================================================================ */

class EffectsEngine {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.callouts = [];
    this.bolts = [];
    this.confetti = [];
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.slowMoScale = 1;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.specialDim = 0;
    this.speedLineTimer = 0;
    this.speedLineColor = '#ffd026';
  }

  clear() {
    this.particles = [];
    this.rings = [];
    this.callouts = [];
    this.bolts = [];
    this.confetti = [];
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.slowMoScale = 1;
    this.flashAlpha = 0;
    this.specialDim = 0;
    this.speedLineTimer = 0;
  }

  shake(mag, dur = 0.22) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  hitstop(dur) {
    this.hitstopTimer = Math.max(this.hitstopTimer, dur);
  }

  slowMo(scale, dur) {
    this.slowMoScale = Math.min(this.slowMoScale, scale);
    this.slowMoTimer = Math.max(this.slowMoTimer, dur);
  }

  flash(color = '#ffffff', alpha = 0.55) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  dimForSpecial(amount = 0.52) {
    this.specialDim = Math.max(this.specialDim, amount);
  }

  speedLines(color = '#ffd026', dur = 0.45) {
    this.speedLineColor = color;
    this.speedLineTimer = Math.max(this.speedLineTimer, dur);
  }

  spawnHitSparks(x, y, color = '#ffe052', count = 14, heavy = false) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (heavy ? 240 : 140) + Math.random() * (heavy ? 460 : 260);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: (heavy ? 4 : 2.5) + Math.random() * (heavy ? 5 : 3),
        color: i % 3 === 0 ? '#ffffff' : color,
        life: 0.22 + Math.random() * 0.24,
        maxLife: 0.46,
        spark: true,
        gravity: 480
      });
    }
    this.rings.push({
      x, y,
      r: 8,
      maxR: heavy ? 95 : 52,
      color,
      lineWidth: heavy ? 8 : 4,
      life: heavy ? 0.26 : 0.18,
      maxLife: heavy ? 0.26 : 0.18
    });
  }

  spawnBlockSparks(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.6 + Math.random() * Math.PI * 1.2;
      const spd = 160 + Math.random() * 200;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd * (Math.random() > 0.5 ? 1 : -1),
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3,
        color: i % 2 === 0 ? '#7ef9ff' : '#ffffff',
        life: 0.2,
        maxLife: 0.2,
        spark: true,
        gravity: 220
      });
    }
    this.rings.push({
      x, y, r: 10, maxR: 54, color: '#7ef9ff', lineWidth: 5, life: 0.18, maxLife: 0.18
    });
  }

  spawnDust(x, y, dir = 0, count = 7) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y - Math.random() * 10,
        vx: dir * (60 + Math.random() * 90) + (Math.random() - 0.5) * 90,
        vy: -30 - Math.random() * 80,
        size: 6 + Math.random() * 9,
        color: '#e6b87a',
        life: 0.35 + Math.random() * 0.22,
        maxLife: 0.57,
        spark: false,
        gravity: 110
      });
    }
  }

  spawnCallout(text, x, y, color = '#ffd026', size = 42) {
    if (!text) return;
    this.callouts.push({
      text, x, y,
      vy: -78,
      color,
      size,
      life: 0.85,
      maxLife: 0.85,
      rot: (Math.random() - 0.5) * 0.16
    });
  }

  spawnLightning(targetX, targetY) {
    const pts = [];
    let cx = targetX + (Math.random() - 0.5) * 60;
    let cy = 0;
    pts.push({ x: cx, y: cy });
    const steps = 11;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      cx = targetX + (Math.random() - 0.5) * 90 * (1 - t * 0.4);
      cy = targetY * t;
      pts.push({ x: cx, y: cy });
    }
    pts.push({ x: targetX, y: targetY });
    this.bolts.push({ pts, life: 0.38, maxLife: 0.38 });
    this.spawnHitSparks(targetX, targetY - 60, '#72f7ff', 24, true);
    this.flash('#c8fbff', 0.5);
  }

  spawnVictoryConfetti(count = 70) {
    const colors = ['#ffd026', '#ff9500', '#ff3b2f', '#22c55e', '#ffffff', '#ff007f'];
    for (let i = 0; i < count; i++) {
      this.confetti.push({
        x: Math.random() * 1280,
        y: -20 - Math.random() * 340,
        vx: (Math.random() - 0.5) * 180,
        vy: 140 + Math.random() * 210,
        w: 7 + Math.random() * 9,
        h: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        color: colors[i % colors.length]
      });
    }
  }

  update(dt) {
    // Hitstop runs in real time
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      if (this.slowMoTimer <= 0) this.slowMoScale = 1;
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime <= 0) this.shakeMag = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.2);
    }
    if (this.specialDim > 0) {
      this.specialDim = Math.max(0, this.specialDim - dt * 1.15);
    }
    if (this.speedLineTimer > 0) {
      this.speedLineTimer = Math.max(0, this.speedLineTimer - dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * (1 - (1 - p) * (1 - p));
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
        continue;
      }
      c.y += c.vy * dt;
      c.vy *= 0.92;
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.x += c.vx * dt + Math.sin(c.rot) * 40 * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.y > 760) {
        c.y = -20;
        c.x = Math.random() * 1280;
      }
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeMag <= 0) return { x: 0, y: 0 };
    const m = this.shakeMag * Math.min(1, this.shakeTime * 7);
    return {
      x: (Math.random() - 0.5) * 2 * m,
      y: (Math.random() - 0.5) * 2 * m
    };
  }

  drawBack(ctx, w, h) {
    // Dramatic anime/arcade radial speed lines during specials!
    if (this.speedLineTimer > 0) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.globalAlpha = Math.min(0.45, this.speedLineTimer * 1.4);
      ctx.strokeStyle = this.speedLineColor;
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2 + this.speedLineTimer * 8;
        ctx.lineWidth = 2 + (i % 3) * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 190, Math.sin(a) * 190);
        ctx.lineTo(Math.cos(a) * 760, Math.sin(a) * 760);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawFront(ctx, w, h) {
    // Lightning bolts
    this.bolts.forEach(b => {
      const alpha = b.life / b.maxLife;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Outer cyan glow
      ctx.strokeStyle = `rgba(60, 235, 255, ${alpha})`;
      ctx.lineWidth = 18 * alpha;
      ctx.beginPath();
      b.pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
      // White core
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 6 * alpha;
      ctx.stroke();
      ctx.restore();
    });

    // Expanding shockwave rings
    this.rings.forEach(r => {
      const alpha = r.life / r.maxLife;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = r.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // Particles / hit sparks
    this.particles.forEach(p => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.spark) {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillRect(-p.size * 1.8, -p.size * 0.4, p.size * 3.6, p.size * 0.8);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.2 - alpha * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Victory confetti
    this.confetti.forEach(c => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    });

    // Comic impact callouts ("DHADAAK!", "THOK DIYA!", "DESI THUNDER!")
    this.callouts.forEach(c => {
      const t = c.life / c.maxLife;
      const pop = t > 0.8 ? 1 + (t - 0.8) * 1.6 : 1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.min(1, t * 2.2);
      ctx.font = `900 ${c.size}px Impact, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#1b0705';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    });

    // Impact screen flash
    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }
}

window.EffectsEngine = EffectsEngine;
