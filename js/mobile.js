/* ============================================================================
   BIHAR KOMBAT — Mobile & Touch Controls Controller
   Auto-detects phones/tablets/touchscreens and provides responsive multi-touch
   arcade controls (D-pad + LP/HP/LK/HK/BLK/SPC/DG) + haptic feedback!
   ============================================================================ */

class MobileControls {
  constructor() {
    this.el = document.getElementById('mobile-controls');
    this.toggleBtn = document.getElementById('btn-toggle-touch');
    this.rotateTip = document.getElementById('mobile-rotate-tip');
    this.dismissRotateBtn = document.getElementById('btn-dismiss-rotate');
    this.spcBtn = document.getElementById('mbtn-special');

    this.game = null;
    this.activePointers = new Map(); // pointerId -> action
    this.isTouchDevice = this._detectTouch();
    this.forceShow = false;
    this.rotateDismissed = false;

    if (this.isTouchDevice) {
      document.body.classList.add('is-mobile');
    }

    this._bindButtons();
    this._bindOrientation();
    this._updateVisibility();
  }

  _detectTouch() {
    return (
      ('ontouchstart' in window) ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
    );
  }

  attachGame(game) {
    this.game = game;
  }

  _bindButtons() {
    if (!this.el) return;

    // Prevent accidental scroll/zoom/context menu on touch buttons
    this.el.addEventListener('contextmenu', e => e.preventDefault());

    const buttons = this.el.querySelectorAll('[data-action]');
    buttons.forEach(btn => {
      const action = btn.dataset.action;

      const press = e => {
        e.preventDefault();
        if (this.game && this.game.audio) this.game.audio.unlock();
        const pid = e.pointerId !== undefined ? e.pointerId : 'mouse';
        if (this.activePointers.get(pid) === action) return;

        // Release old action if this finger slid onto a different button
        const prev = this.activePointers.get(pid);
        if (prev) this._releaseAction(pid, prev);

        this.activePointers.set(pid, action);
        btn.classList.add('pressed');
        if (navigator.vibrate) {
          try { navigator.vibrate(action === 'special' ? 28 : 12); } catch (_) {}
        }
        if (this.game) this.game.setTouchAction(action, true);
      };

      const release = e => {
        e.preventDefault();
        const pid = e.pointerId !== undefined ? e.pointerId : 'mouse';
        this._releaseAction(pid, action);
      };

      btn.addEventListener('pointerdown', press, { passive: false });
      btn.addEventListener('pointerup', release, { passive: false });
      btn.addEventListener('pointercancel', release, { passive: false });
      btn.addEventListener('pointerleave', release, { passive: false });
    });

    // Optional slide-across D-pad support for smooth left/right switching!
    const dpad = document.getElementById('mobile-dpad');
    if (dpad) {
      dpad.addEventListener('pointermove', e => {
        if (!this.activePointers.has(e.pointerId)) return;
        const target = document.elementFromPoint(e.clientX, e.clientY);
        const btn = target && target.closest ? target.closest('[data-action]') : null;
        if (!btn || !dpad.contains(btn)) return;
        const nextAct = btn.dataset.action;
        const prevAct = this.activePointers.get(e.pointerId);
        if (nextAct && nextAct !== prevAct) {
          this._releaseAction(e.pointerId, prevAct);
          this.activePointers.set(e.pointerId, nextAct);
          btn.classList.add('pressed');
          if (this.game) this.game.setTouchAction(nextAct, true);
        }
      }, { passive: false });
    }

    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', () => {
        this.forceShow = !this.forceShow;
        document.body.classList.toggle('force-touch-ui', this.forceShow);
        this.toggleBtn.classList.toggle('active', this.forceShow);
        this._updateVisibility();
      });
    }

    if (this.dismissRotateBtn) {
      this.dismissRotateBtn.addEventListener('click', () => {
        this.rotateDismissed = true;
        if (this.rotateTip) this.rotateTip.classList.remove('show');
      });
    }

    // Safety release when window loses focus
    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });
  }

  _releaseAction(pid, action) {
    if (this.activePointers.get(pid) === action) {
      this.activePointers.delete(pid);
    }
    // Check if another finger is still holding the same action
    const stillHeld = Array.from(this.activePointers.values()).includes(action);
    if (!stillHeld) {
      const btn = this.el.querySelector(`[data-action="${action}"]`);
      if (btn) btn.classList.remove('pressed');
      if (this.game) this.game.setTouchAction(action, false);
    }
  }

  releaseAll() {
    this.activePointers.clear();
    if (this.el) {
      this.el.querySelectorAll('.pressed').forEach(b => b.classList.remove('pressed'));
    }
    if (this.game) this.game.clearTouchActions();
  }

  _bindOrientation() {
    const check = () => {
      this._updateVisibility();
      if (!this.rotateTip) return;
      const isPortrait = window.innerHeight > window.innerWidth;
      const shouldTip = this.isTouchDevice && isPortrait && !this.rotateDismissed;
      this.rotateTip.classList.toggle('show', shouldTip);
    };
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    check();
  }

  _updateVisibility() {
    if (!this.el) return;
    const show = this.isTouchDevice || this.forceShow;
    this.el.classList.toggle('enabled', show);
  }

  updateSpecialGlow(fighter) {
    if (!this.spcBtn || !fighter) return;
    const ready = fighter.energy >= 28;
    const ult = fighter.energy >= 75;
    this.spcBtn.classList.toggle('ready', ready);
    this.spcBtn.classList.toggle('ultimate', ult);
  }
}

window.MobileControls = MobileControls;
