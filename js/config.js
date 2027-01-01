/* ============================================================================
   BIHAR KOMBAT — Game Configuration, Character Data & Controls
   ============================================================================ */

window.BK_CONFIG = {
  // Logical canvas resolution (scales crisply to fill any desktop viewport)
  WIDTH: 1280,
  HEIGHT: 720,

  // Arena bounds & physics
  GROUND_Y: 618,
  LEFT_WALL: 88,
  RIGHT_WALL: 1192,
  GRAVITY: 2400,

  // Match rules
  MAX_HP: 100,
  MAX_ENERGY: 100,
  ROUND_TIME: 99,
  ROUNDS_TO_WIN: 2, // Best of 3 (max 3 rounds)

  // Keybindings (exact match to specification for Local 2P; unified easy keys for Solo/Online)
  CONTROLS: {
    p1: {
      left: 'KeyA',
      right: 'KeyD',
      up: 'KeyW',
      down: 'KeyS',
      lp: 'KeyF',     // Light punch
      hp: 'KeyG',     // Heavy punch
      lk: 'KeyR',     // Light kick
      hk: 'KeyT',     // Heavy kick
      block: 'KeyH',  // Block
      special: 'KeyY',// Special attack
      dodge: 'ShiftLeft',
      label: 'PLAYER 1'
    },
    p2: {
      left: 'ArrowLeft',
      right: 'ArrowRight',
      up: 'ArrowUp',
      down: 'ArrowDown',
      lp: 'KeyJ',     // Light punch
      hp: 'KeyK',     // Heavy punch
      lk: 'KeyU',     // Light kick
      hk: 'KeyI',     // Heavy kick
      block: 'KeyL',  // Block
      special: 'KeyO',// Special attack
      dodge: 'Slash',
      label: 'PLAYER 2'
    },
    // Unified comfortable controls when playing VS COMPUTER or ONLINE 1v1 on your own laptop!
    solo: {
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      up: ['KeyW', 'ArrowUp'],
      down: ['KeyS', 'ArrowDown'],
      lp: ['KeyF', 'KeyJ'],
      hp: ['KeyG', 'KeyK'],
      lk: ['KeyR', 'KeyU'],
      hk: ['KeyT', 'KeyI'],
      block: ['KeyH', 'KeyL'],
      special: ['KeyY', 'KeyO'],
      dodge: ['ShiftLeft', 'ShiftRight', 'Slash']
    }
  },

  // Attack frame & balance data (seconds)
  ATTACKS: {
    lp: {
      name: 'Light Punch',
      damage: 6,
      chip: 1,
      energyGain: 8,
      startup: 0.06,
      active: 0.11,
      recovery: 0.14,
      hitstun: 0.22,
      blockstun: 0.12,
      knockbackX: 160,
      knockbackY: 0,
      rangeX: 122,
      rangeY: 70,
      offsetY: -124,
      hitstop: 0.045,
      shake: 5,
      callout: null
    },
    hp: {
      name: 'Heavy Punch',
      damage: 12,
      chip: 2.5,
      energyGain: 14,
      startup: 0.14,
      active: 0.14,
      recovery: 0.24,
      hitstun: 0.36,
      blockstun: 0.20,
      knockbackX: 340,
      knockbackY: -220,
      rangeX: 140,
      rangeY: 82,
      offsetY: -128,
      hitstop: 0.085,
      shake: 11,
      callout: 'DHADAAK!'
    },
    lk: {
      name: 'Light Kick',
      damage: 7,
      chip: 1.5,
      energyGain: 9,
      startup: 0.08,
      active: 0.13,
      recovery: 0.16,
      hitstun: 0.24,
      blockstun: 0.13,
      knockbackX: 195,
      knockbackY: 0,
      rangeX: 138,
      rangeY: 66,
      offsetY: -78,
      hitstop: 0.05,
      shake: 6,
      callout: null
    },
    hk: {
      name: 'Heavy Kick',
      damage: 14,
      chip: 3,
      energyGain: 15,
      startup: 0.15,
      active: 0.16,
      recovery: 0.28,
      hitstun: 0.42,
      blockstun: 0.22,
      knockbackX: 420,
      knockbackY: -360,
      rangeX: 154,
      rangeY: 96,
      offsetY: -102,
      hitstop: 0.10,
      shake: 14,
      callout: 'THOK DIYA!'
    }
  },

  // Character Roster — exact uploaded asset mapping:
  // FIRST image & FIRST audio  => Chotapandit
  // SECOND image & SECOND audio => Ganesh Sir
  CHARACTERS: {
    ganeshsir: {
      id: 'ganeshsir',
      name: 'GANESH SIR',
      shortName: 'GANESH SIR',
      title: 'The Final Warning',
      tagline: 'Quiet stare. Thunderous slap. Respect the jacket.',
      bio: 'Rocking his legendary glittery white Nehru jacket and deadpan smirk, Ganesh Sir enters the akhada with overwhelming boss energy. One warning is all you get before the Desi Thunder strikes!',
      personality: 'Calm, intimidating powerhouse',
      accent: '#ffd026',
      accentDark: '#b87600',
      aura: '#ffea75',
      secondary: '#ffffff',
      healthColor: '#ffbe1a',
      healthGlow: 'rgba(255, 190, 26, 0.75)',
      headImg: 'assets/ganeshsir-head.png',
      portraitImg: 'assets/ganeshsir-portrait.png',
      fullImg: 'assets/ganeshsir.jpg',
      victoryAudio: 'assets/ganeshsir-victory.mp3',
      stats: {
        power: 95,
        speed: 74,
        swag: 99,
        special: 96
      },
      moveSpeed: 335,
      jumpVel: -860,
      scale: 1.02,
      headScale: 0.37,
      headOffsetY: -2,
      winQuote: '"Bas... aage bolna zaroori nahi!"',
      specials: [
        {
          id: 'gs_power_punch',
          name: 'SIGNATURE PUNCH',
          hint: 'Y',
          cost: 28,
          cooldown: 1.2,
          damage: 18,
          chip: 4,
          startup: 0.16,
          active: 0.22,
          recovery: 0.26,
          hitstun: 0.48,
          blockstun: 0.26,
          knockbackX: 520,
          knockbackY: -320,
          rangeX: 190,
          rangeY: 110,
          offsetY: -120,
          hitstop: 0.13,
          shake: 18,
          callout: 'DHAAD!!',
          color: '#ffd026'
        },
        {
          id: 'gs_thunder',
          name: 'DESI THUNDER',
          hint: '←/→ + Y',
          cost: 42,
          cooldown: 2.2,
          damage: 21,
          chip: 5,
          startup: 0.24,
          active: 0.26,
          recovery: 0.28,
          hitstun: 0.54,
          blockstun: 0.28,
          knockbackX: 280,
          knockbackY: -470,
          rangeX: 520,
          rangeY: 280,
          offsetY: -140,
          hitstop: 0.14,
          shake: 22,
          callout: 'DESI THUNDER!',
          color: '#66f0ff'
        },
        {
          id: 'gs_final_warning',
          name: "FINAL WARNING",
          hint: '↓+Y / FULL',
          cost: 75,
          cooldown: 4.0,
          damage: 30,
          chip: 7,
          startup: 0.30,
          active: 0.42,
          recovery: 0.34,
          hitstun: 0.72,
          blockstun: 0.35,
          knockbackX: 660,
          knockbackY: -540,
          rangeX: 360,
          rangeY: 200,
          offsetY: -120,
          hitstop: 0.20,
          shake: 30,
          callout: 'FINAL WARNING!',
          color: '#ff9d00',
          isUltimate: true
        }
      ]
    },

    chotapandit: {
      id: 'chotapandit',
      name: 'CHOTAPANDIT',
      shortName: 'CHOTAPANDIT',
      title: 'The Crimson Cyclone',
      tagline: 'Tilak bright. Speed insane. Pure Bihar dhamaka.',
      bio: 'Armed with a glowing red tilak, iconic mustache, and lightning-fast footwork, Chotapandit confuses rivals with rapid-fire punches and his unstoppable spinning Chota Tornado!',
      personality: 'Fast, unpredictable trickster',
      accent: '#ff3b2f',
      accentDark: '#8a120a',
      aura: '#ff8a3d',
      secondary: '#ffdd55',
      healthColor: '#ff3b2f',
      healthGlow: 'rgba(255, 59, 47, 0.75)',
      headImg: 'assets/chotapandit-head.png',
      portraitImg: 'assets/chotapandit-portrait.png',
      fullImg: 'assets/chotapandit.jpg',
      victoryAudio: 'assets/chotapandit-victory.mp3',
      stats: {
        power: 82,
        speed: 98,
        swag: 97,
        special: 94
      },
      moveSpeed: 390,
      jumpVel: -910,
      scale: 0.96,
      headScale: 0.31,
      headOffsetY: -2,
      winQuote: '"Khaaiye... aur enjoy kijiye!"',
      specials: [
        {
          id: 'cp_rapid_punches',
          name: 'RAPID PUNCHES',
          hint: 'O',
          cost: 28,
          cooldown: 1.2,
          damage: 4.5, // per hit x 4 hits = 18 dmg!
          multiHits: 4,
          chip: 1.2,
          startup: 0.10,
          active: 0.46,
          recovery: 0.22,
          hitstun: 0.26,
          blockstun: 0.12,
          knockbackX: 180,
          knockbackY: -90,
          rangeX: 168,
          rangeY: 96,
          offsetY: -116,
          hitstop: 0.035,
          shake: 8,
          callout: 'PHATA-PHAT!',
          color: '#ff5138'
        },
        {
          id: 'cp_tornado',
          name: 'CHOTA TORNADO',
          hint: '←/→ + O',
          cost: 42,
          cooldown: 2.2,
          damage: 7, // per hit x 3 hits = 21 dmg!
          multiHits: 3,
          chip: 2,
          startup: 0.14,
          active: 0.56,
          recovery: 0.24,
          hitstun: 0.34,
          blockstun: 0.16,
          knockbackX: 290,
          knockbackY: -360,
          rangeX: 155,
          rangeY: 165,
          offsetY: -100,
          hitstop: 0.05,
          shake: 13,
          callout: 'CHOTA TORNADO!',
          color: '#ff962e'
        },
        {
          id: 'cp_pandit_power',
          name: 'PANDIT POWER',
          hint: '↓+O / FULL',
          cost: 75,
          cooldown: 4.0,
          damage: 31,
          chip: 7,
          startup: 0.28,
          active: 0.44,
          recovery: 0.32,
          hitstun: 0.74,
          blockstun: 0.35,
          knockbackX: 680,
          knockbackY: -560,
          rangeX: 390,
          rangeY: 220,
          offsetY: -118,
          hitstop: 0.20,
          shake: 30,
          callout: 'PANDIT POWER!',
          color: '#ff2e2e',
          isUltimate: true
        }
      ]
    }
    ,
    laddoo: {
      id: 'laddoo',
      name: 'LADDOO',
      shortName: 'LADDOO',
      title: 'The Mithai Mauler',
      tagline: 'Sweet smile. Savage strikes. Bihar ka naya boss.',
      bio: 'Laddoo enters the akhada with unstoppable energy and a sweet-toothed swagger. Never underestimate this fighter!',
      personality: 'Fearless, powerful all-rounder',
      accent: '#f3a33b',
      accentDark: '#9b4d13',
      aura: '#ffd27a',
      secondary: '#fff0d8',
      healthColor: '#f3a33b',
      healthGlow: 'rgba(243, 163, 59, 0.75)',
      headImg: 'assets/WhatsApp Image 2027-01-02 at 1.50.53 AM.jpeg',
      portraitImg: 'assets/WhatsApp Image 2027-01-02 at 1.50.53 AM.jpeg',
      fullImg: 'assets/WhatsApp Image 2027-01-02 at 1.50.53 AM.jpeg',
      victoryAudio: 'assets/sanson-ki-mala-pey_31mMMGgl.mp3',
      stats: { power: 90, speed: 82, swag: 99, special: 91 },
      moveSpeed: 355,
      jumpVel: -880,
      scale: 1.0,
      headScale: 0.06,
      headOffsetY: -2,
      winQuote: '"Laddoo ka naam yaad rakhna!"',
      specials: [
        { id: 'ld_sweet_strike', name: 'SWEET STRIKE', hint: 'Y / O', cost: 28, cooldown: 1.2, damage: 18, chip: 4, startup: 0.14, active: 0.22, recovery: 0.25, hitstun: 0.46, blockstun: 0.24, knockbackX: 500, knockbackY: -300, rangeX: 190, rangeY: 110, offsetY: -120, hitstop: 0.12, shake: 17, callout: 'LADDOO DHAMAKA!', color: '#f3a33b' },
        { id: 'ld_mithai_rush', name: 'MITHAI RUSH', hint: '←/→ + Y / O', cost: 42, cooldown: 2.2, damage: 22, chip: 5, startup: 0.20, active: 0.28, recovery: 0.27, hitstun: 0.52, blockstun: 0.28, knockbackX: 320, knockbackY: -430, rangeX: 500, rangeY: 270, offsetY: -135, hitstop: 0.14, shake: 22, callout: 'MITHAI RUSH!', color: '#ffd27a' },
        { id: 'ld_laddoo_legend', name: 'LADDOO LEGEND', hint: '↓ + Y / O · FULL', cost: 75, cooldown: 4.0, damage: 31, chip: 7, startup: 0.28, active: 0.42, recovery: 0.33, hitstun: 0.72, blockstun: 0.35, knockbackX: 660, knockbackY: -540, rangeX: 380, rangeY: 210, offsetY: -120, hitstop: 0.20, shake: 30, callout: 'LADDOO LEGEND!', color: '#ffb52e', isUltimate: true }
      ]
    }
  }
};
