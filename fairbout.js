/* FAIR BOUT — an original 16-bit county-fair fighting tournament for alandeboer.computer.
   Contestants, stages, pixel art, chiptune, and rules written for this site.
   No ripped assets, no borrowed characters, no real people. */
(() => {
    const W = 320, H = 224;
    const GROUND = 198;
    const LEFT = 18, RIGHT = 302;
    const ROUND_LEN = 60;
    const HI_KEY = 'fairbout-best';
    const canvas = document.getElementById('fairbout-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { up: false, down: false, left: false, right: false, light: false, heavy: false, special: false, dash: false };
    const p2keys = Object.create(null);
    const p2just = Object.create(null);

    let active = false;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let mode = 'title';
    let blink = 0;
    let paused = false;
    let shake = 0;
    let hitstop = 0;
    let banner = '';
    let bannerT = 0;
    let score = 0;
    let best = 0;
    let continues = 2;
    let diff = 1;
    let menuI = 0;
    let selectI = 0;
    let p2SelectI = 1;
    let playMode = 'arcade';
    let fightI = 0;
    let roundN = 1;
    let wins = [0, 0];
    let timer = ROUND_LEN;
    let introT = 0;
    let endT = 0;
    let contT = 0;
    let overT = 0;
    let trainDummy = 0;
    let showMoves = true;
    let twoP = false;
    let camX = 0;
    let particles = [];
    let shots = [];
    let announce = '';
    let announceT = 0;
    let flash = 0;
    let usedMoves = Object.create(null);

    try { best = Math.max(0, parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0); } catch (e) { best = 0; }

    const audio = { ctx: null, master: null, musicTimer: 0, musicStep: 0 };
    const soundOn = () => {
        const btn = document.getElementById('sound-btn');
        return !!(btn && btn.classList.contains('on'));
    };
    const reducedMotion = () => document.documentElement.classList.contains('is-calm')
        || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const hush = () => {
        audio.musicTimer = 0;
        if (audio.master && audio.ctx) {
            try { audio.master.gain.setTargetAtTime(0.0001, audio.ctx.currentTime, 0.03); } catch (e) {}
        }
    };
    const ensureAudio = () => {
        if (!soundOn() || !active) return null;
        if (!audio.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            audio.ctx = new AC();
            audio.master = audio.ctx.createGain();
            audio.master.gain.value = 0.18;
            audio.master.connect(audio.ctx.destination);
        }
        if (audio.master) audio.master.gain.setTargetAtTime(0.18, audio.ctx.currentTime, 0.02);
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        return audio.ctx;
    };
    const tone = (freq, dur, type, vol, slide) => {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, t0);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g).connect(audio.master);
        o.start(t0);
        o.stop(t0 + dur + 0.02);
    };
    const noiseBurst = (dur, vol, hp) => {
        const ac = ensureAudio();
        if (!ac) return;
        const n = Math.floor(ac.sampleRate * dur);
        const buf = ac.createBuffer(1, n, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const f = ac.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = hp || 700;
        const g = ac.createGain();
        g.gain.value = vol || 0.08;
        src.connect(f).connect(g).connect(audio.master);
        src.start();
    };
    const sfx = {
        menu: () => tone(520, 0.08, 'square', 0.09, 740),
        light: () => { tone(420, 0.04, 'square', 0.07, 220); },
        heavy: () => { tone(180, 0.08, 'sawtooth', 0.1, 80); noiseBurst(0.04, 0.05, 400); },
        hit: () => { tone(160, 0.06, 'square', 0.1, 70); noiseBurst(0.04, 0.07, 380); },
        block: () => tone(280, 0.05, 'triangle', 0.08, 180),
        throw: () => { tone(140, 0.12, 'sawtooth', 0.1, 60); },
        special: () => { tone(520, 0.1, 'square', 0.09, 880); tone(260, 0.12, 'triangle', 0.06); },
        super: () => { tone(196, 0.18, 'square', 0.12, 392); tone(392, 0.22, 'triangle', 0.08); noiseBurst(0.12, 0.08, 200); },
        jump: () => tone(340, 0.06, 'triangle', 0.06, 520),
        dash: () => tone(240, 0.05, 'square', 0.05, 140),
        ko: () => { tone(110, 0.28, 'sawtooth', 0.12, 50); noiseBurst(0.16, 0.1, 160); },
        win: () => { tone(392, 0.12, 'square', 0.1); tone(523, 0.14, 'square', 0.09); tone(659, 0.2, 'triangle', 0.08); },
        lose: () => tone(150, 0.32, 'sawtooth', 0.1, 70),
        pause: () => tone(280, 0.08, 'triangle', 0.09, 200),
        bell: () => { tone(660, 0.1, 'square', 0.1); tone(880, 0.16, 'triangle', 0.08); },
    };
    const MUSIC = {
        title: [196, 247, 294, 330, 294, 247, 220, 196, 175, 196, 247, 294, 330, 392, 330, 247],
        pie: [262, 330, 392, 440, 392, 330, 294, 262, 247, 262, 330, 392, 440, 494, 440, 330],
        barn: [165, 196, 220, 247, 220, 196, 175, 165, 147, 165, 196, 220, 247, 262, 247, 196],
        midway: [220, 277, 330, 370, 330, 277, 247, 220, 196, 220, 277, 330, 370, 415, 370, 277],
        stand: [147, 175, 196, 233, 262, 233, 196, 175, 131, 147, 175, 196, 220, 196, 175, 147],
        night: [110, 131, 147, 165, 175, 165, 147, 131, 98, 110, 131, 147, 165, 196, 165, 131],
        end: [262, 330, 392, 523, 494, 392, 330, 392, 440, 523, 587, 523, 494, 440, 392, 330],
        train: [196, 220, 247, 262, 247, 220, 196, 175, 165, 175, 196, 220, 247, 262, 247, 196],
    };
    const tickMusic = dt => {
        if (!soundOn() || !active) { hush(); return; }
        if (paused) { audio.musicTimer = 0; return; }
        if (mode === 'over' || mode === 'continue') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        const stage = STAGES[p2 && p2.def.id === 'harlow' ? 4 : Math.min(fightI, 3)];
        const bank = mode === 'title' || mode === 'menu' || mode === 'select' || mode === 'diff' ? MUSIC.title
            : mode === 'ending' ? MUSIC.end
            : playMode === 'train' ? MUSIC.train
            : MUSIC[stage.tune] || MUSIC.pie;
        audio.musicTimer = mode === 'title' ? 0.2 : 0.125;
        const i = audio.musicStep++;
        tone(bank[i % bank.length], 0.11, 'square', mode === 'title' ? 0.045 : 0.032);
        if (i % 2 === 0) tone(bank[i % bank.length] / 2, 0.15, 'triangle', 0.034);
        if (i % 4 === 0) noiseBurst(0.014, 0.014, 1400);
    };

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const FONT = {
        A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110',
        C: '01111100001000010000100001000001111', D: '11110100011000110001100011000111110',
        E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
        G: '01111100001000010111100011000101111', H: '10001100011000111111100011000110001',
        I: '11111001000010000100001000010011111', J: '00111000100001000010100101001001100',
        K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
        M: '10001110111010110001100011000110001', N: '10001110011010110011100011000110001',
        O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
        Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
        S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
        U: '10001100011000110001100011000101110', V: '10001100011000110001010100101000100',
        W: '10001100011000110101101011010101010', X: '10001010100101000100010101010010001',
        Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
        0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110',
        2: '01110100010000100010001000100011111', 3: '11110000010000101110000011000101110',
        4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
        6: '01110100001000011110100011000101110', 7: '11111000010001000100010000100001000',
        8: '01110100011000101110100011000101110', 9: '01110100011000101111000010000101110',
        ' ': '00000000000000000000000000000000000', '-': '00000000000000011111000000000000000',
        ':': '00000001000000000000001000000000000', '.': '00000000000000000000000000010000000',
        '!': '00100001000010000100001000000000100', "'": '00100001000000000000000000000000000',
        '/': '00001000010001000100010001000010000', '+': '00000001000010011111001000010000000',
    };
    const drawText = (str, x, y, color, scale) => {
        const s = scale || 1;
        ctx.fillStyle = color;
        String(str).toUpperCase().split('').forEach((ch, i) => {
            const bits = FONT[ch] || FONT[' '];
            for (let p = 0; p < 35; p++) {
                if (bits[p] === '1') ctx.fillRect((x + i * 6 * s + (p % 5) * s) | 0, (y + ((p / 5) | 0) * s) | 0, s, s);
            }
        });
    };
    const textW = (str, scale) => String(str).length * 6 * (scale || 1);

    const FIGHTERS = [
        {
            id: 'mabel', name: 'MABEL PIKE', short: 'MABEL', role: 'ALL-ROUNDER',
            blurb: 'CIDER PRESS. STEADY HANDS.',
            hp: 100, walk: 1.15, dash: 3.4, jump: 4.6, reach: 1,
            w: 34, h: 92, crouchH: 58,
            pal: { skin: '#f0c8a0', hair: '#6a2a18', shirt: '#c45a28', pants: '#3a4a78', shoe: '#2a1a10', trim: '#f0d878', extra: '#efe8da' },
            specials: ['PIE TOSS', 'PADDLE RUSH'],
            superName: 'HARVEST SPIN',
        },
        {
            id: 'gus', name: 'GUS BRAMBLE', short: 'GUS', role: 'GRAPPLER',
            blurb: 'SHEEP SHEARER. WIDE STANCE.',
            hp: 118, walk: 0.82, dash: 2.6, jump: 3.9, reach: 0.92,
            w: 42, h: 98, crouchH: 62,
            pal: { skin: '#d8a070', hair: '#2a1a10', shirt: '#3d6a38', pants: '#5a4030', shoe: '#1a120c', trim: '#d8c070', extra: '#c8b090' },
            specials: ['BARN CHARGE', 'SHEAR SWEEP'],
            superName: 'PRIZE LIFT',
        },
        {
            id: 'tess', name: 'TESS WICK', short: 'TESS', role: 'SPEED',
            blurb: 'RIBBON TUMBLER. QUICK FEET.',
            hp: 88, walk: 1.48, dash: 4.1, jump: 5.1, reach: 0.88,
            w: 28, h: 84, crouchH: 52,
            pal: { skin: '#f4d0b0', hair: '#d8a040', shirt: '#d05078', pants: '#4a2860', shoe: '#f0e8d8', trim: '#f0d0e0', extra: '#7ad0e0' },
            specials: ['CARTWHEEL', 'RIBBON SNAP'],
            superName: 'MAYPOLE',
        },
        {
            id: 'otis', name: 'OTIS BELL', short: 'OTIS', role: 'RANGED',
            blurb: 'DART BOOTH. LONG REACH.',
            hp: 92, walk: 1.05, dash: 3.1, jump: 4.4, reach: 1.18,
            w: 32, h: 94, crouchH: 58,
            pal: { skin: '#e8b888', hair: '#3a2818', shirt: '#2a5088', pants: '#243048', shoe: '#1a1410', trim: '#e0c060', extra: '#d04040' },
            specials: ['DART TOSS', 'RING SKIP'],
            superName: 'MIDWAY VOLLEY',
        },
        {
            id: 'harlow', name: 'JUDGE HARLOW', short: 'HARLOW', role: 'BOSS',
            blurb: 'FAIR JUDGE. LAST BOUT.',
            hp: 140, walk: 0.9, dash: 2.8, jump: 4.0, reach: 1.22,
            w: 44, h: 108, crouchH: 68,
            pal: { skin: '#e0b090', hair: '#d8d0c0', shirt: '#2a2448', pants: '#1a1830', shoe: '#100c18', trim: '#e0c060', extra: '#c03040' },
            specials: ['GAVEL DROP', 'SASH SNAP'],
            superName: 'BLUE RIBBON',
        },
    ];
    const STAGES = [
        { name: 'PIE TENT', tune: 'pie', sky: '#f0c878', far: '#d08040', ground: '#c47848', accent: '#fff0c0' },
        { name: 'SHEEP BARN', tune: 'barn', sky: '#8aa0b8', far: '#6a5840', ground: '#8a7048', accent: '#e8d8a0' },
        { name: 'MIDWAY DUSK', tune: 'midway', sky: '#3a2868', far: '#c05070', ground: '#4a3860', accent: '#f0d060' },
        { name: 'GRANDSTAND', tune: 'stand', sky: '#6aa0d0', far: '#3a6a40', ground: '#c4a060', accent: '#f4f0d8' },
        { name: 'NIGHT LIGHTS', tune: 'night', sky: '#101428', far: '#c04050', ground: '#2a2438', accent: '#ffe080' },
    ];
    const DUMMY = ['STAND', 'CROUCH', 'JUMP', 'BLOCK', 'WALK'];

    const mkFighter = (def, x, face, cpu) => ({
        def, x, y: GROUND, vx: 0, vy: 0, face, cpu: !!cpu,
        hp: def.hp, max: def.hp, meter: 0,
        state: 'idle', t: 0, anim: 0,
        crouch: false, air: false, blocking: false,
        stun: 0, inv: 0, combo: 0, juggle: 0,
        buf: { light: 0, heavy: 0, special: 0, dash: 0, jump: 0, throw: 0 },
        tapDir: 0, tapT: 0,
        attack: null, hitOnce: false,
        thrown: 0, thrower: null,
        winsPose: false,
        aiDelay: 0, aiPlan: 'wait', aiT: 0, seen: null,
        flash: 0,
    });

    let p1 = null, p2 = null;
    let roster = [];

    const saveBest = () => {
        if (score > best) {
            best = score;
            try { localStorage.setItem(HI_KEY, String(best)); } catch (e) {}
        }
    };

    const held = (who, name) => {
        if (who === 0) {
            if (name === 'left') return (twoP ? false : keys.left) || keys.a || touch.left;
            if (name === 'right') return (twoP ? false : keys.right) || keys.d || touch.right;
            if (name === 'up') return (twoP ? false : keys.up) || keys.w || touch.up;
            if (name === 'down') return (twoP ? false : keys.down) || keys.s || touch.down;
            if (name === 'light') return keys.z || keys.j || touch.light;
            if (name === 'heavy') return keys.x || keys.k || touch.heavy;
            if (name === 'special') return keys.c || touch.special;
            if (name === 'dash') return keys.v || touch.dash;
        } else if (twoP) {
            if (name === 'left') return p2keys.left;
            if (name === 'right') return p2keys.right;
            if (name === 'up') return p2keys.up;
            if (name === 'down') return p2keys.down;
            if (name === 'light') return p2keys.j;
            if (name === 'heavy') return p2keys.k;
            if (name === 'special') return p2keys.l;
            if (name === 'dash') return p2keys.u;
        }
        return false;
    };
    const tapped = (who, name) => {
        if (who === 0) {
            if (name === 'left') return (twoP ? false : just.left) || just.a;
            if (name === 'right') return (twoP ? false : just.right) || just.d;
            if (name === 'up') return (twoP ? false : just.up) || just.w;
            if (name === 'down') return (twoP ? false : just.down) || just.s;
            if (name === 'light') return just.z || just.j || just.light;
            if (name === 'heavy') return just.x || just.k || just.heavy;
            if (name === 'special') return just.c || just.special;
            if (name === 'dash') return just.v || just.dash;
            if (name === 'enter') return just.enter;
        } else if (twoP) {
            if (name === 'left') return p2just.left;
            if (name === 'right') return p2just.right;
            if (name === 'up') return p2just.up;
            if (name === 'down') return p2just.down;
            if (name === 'light') return p2just.j;
            if (name === 'heavy') return p2just.k;
            if (name === 'special') return p2just.l;
            if (name === 'dash') return p2just.u;
        }
        return false;
    };

    const spawnBits = (x, y, color, n) => {
        for (let i = 0; i < n; i++) {
            particles.push({
                x, y, vx: (Math.random() - 0.5) * 3.2, vy: -Math.random() * 2.4 - 0.4,
                life: 0.28 + Math.random() * 0.2, color,
            });
        }
    };

    const faceEach = () => {
        if (!p1 || !p2) return;
        if (p1.state !== 'attack' && p1.state !== 'hit' && p1.state !== 'down' && p1.thrown <= 0) p1.face = p1.x <= p2.x ? 1 : -1;
        if (p2.state !== 'attack' && p2.state !== 'hit' && p2.state !== 'down' && p2.thrown <= 0) p2.face = p2.x <= p1.x ? 1 : -1;
    };

    const hurtBox = f => {
        const crouch = f.crouch || f.state === 'crouch';
        const h = f.air ? f.def.h - 8 : crouch ? f.def.crouchH : f.def.h;
        const w = f.def.w;
        return { x: f.x - w / 2, y: f.y - h, w, h };
    };

    const attackSpec = (f, kind) => {
        const d = f.def;
        const crouch = f.crouch && !f.air;
        const air = f.air;
        const reach = 28 * d.reach;
        if (kind === 'light') {
            if (air) return { name: 'airL', dmg: 6, startup: 4, active: 5, recover: 8, hitstun: 12, blockstun: 8, kb: 1.6, level: 'high', box: { x: 12, y: -54, w: reach, h: 20 }, meter: 6 };
            if (crouch) return { name: 'crL', dmg: 5, startup: 3, active: 4, recover: 7, hitstun: 11, blockstun: 7, kb: 1.2, level: 'low', box: { x: 12, y: -24, w: reach - 2, h: 14 }, meter: 5 };
            return { name: 'stL', dmg: 6, startup: 3, active: 4, recover: 8, hitstun: 12, blockstun: 8, kb: 1.5, level: 'mid', box: { x: 14, y: -64, w: reach, h: 18 }, meter: 6 };
        }
        if (kind === 'heavy') {
            if (air) return { name: 'airH', dmg: 11, startup: 6, active: 6, recover: 12, hitstun: 16, blockstun: 10, kb: 2.4, level: 'high', box: { x: 10, y: -42, w: reach + 6, h: 24 }, meter: 10, down: false };
            if (crouch) return { name: 'crH', dmg: 10, startup: 7, active: 5, recover: 14, hitstun: 18, blockstun: 11, kb: 2.2, level: 'low', box: { x: 12, y: -18, w: reach + 8, h: 14 }, meter: 9, down: true };
            return { name: 'stH', dmg: 12, startup: 7, active: 5, recover: 14, hitstun: 16, blockstun: 11, kb: 2.8, level: 'mid', box: { x: 14, y: -60, w: reach + 8, h: 24 }, meter: 10 };
        }
        if (kind === 'sp1') {
            if (d.id === 'mabel') return { name: 'sp1', dmg: 10, startup: 10, active: 4, recover: 16, hitstun: 16, blockstun: 10, kb: 2.2, level: 'mid', box: { x: 16, y: -56, w: 22, h: 18 }, meter: 8, proj: 'pie' };
            if (d.id === 'gus') return { name: 'sp1', dmg: 14, startup: 8, active: 12, recover: 16, hitstun: 18, blockstun: 12, kb: 3.4, level: 'mid', box: { x: 12, y: -54, w: 32, h: 42 }, meter: 10, rush: 3.2 };
            if (d.id === 'tess') return { name: 'sp1', dmg: 11, startup: 6, active: 10, recover: 12, hitstun: 16, blockstun: 10, kb: 2.6, level: 'mid', box: { x: 8, y: -60, w: 34, h: 42 }, meter: 9, rush: 3.6 };
            if (d.id === 'otis') return { name: 'sp1', dmg: 9, startup: 9, active: 3, recover: 14, hitstun: 14, blockstun: 9, kb: 1.8, level: 'mid', box: { x: 16, y: -60, w: 18, h: 14 }, meter: 8, proj: 'dart' };
            return { name: 'sp1', dmg: 16, startup: 12, active: 6, recover: 18, hitstun: 20, blockstun: 12, kb: 3.2, level: 'high', box: { x: 12, y: -30, w: 40, h: 28 }, meter: 10, down: true };
        }
        if (kind === 'sp2') {
            if (d.id === 'mabel') return { name: 'sp2', dmg: 12, startup: 8, active: 8, recover: 14, hitstun: 16, blockstun: 10, kb: 2.8, level: 'mid', box: { x: 14, y: -66, w: 38, h: 26 }, meter: 9, rush: 2.6 };
            if (d.id === 'gus') return { name: 'sp2', dmg: 11, startup: 8, active: 6, recover: 16, hitstun: 18, blockstun: 8, kb: 2.4, level: 'low', box: { x: 10, y: -20, w: 40, h: 16 }, meter: 9, down: true };
            if (d.id === 'tess') return { name: 'sp2', dmg: 8, startup: 7, active: 8, recover: 12, hitstun: 14, blockstun: 9, kb: 2.0, level: 'mid', box: { x: 16, y: -70, w: 44, h: 16 }, meter: 8 };
            if (d.id === 'otis') return { name: 'sp2', dmg: 8, startup: 10, active: 3, recover: 15, hitstun: 14, blockstun: 9, kb: 1.6, level: 'low', box: { x: 14, y: -26, w: 18, h: 14 }, meter: 8, proj: 'ring' };
            return { name: 'sp2', dmg: 12, startup: 9, active: 8, recover: 14, hitstun: 16, blockstun: 10, kb: 2.6, level: 'mid', box: { x: 14, y: -76, w: 46, h: 22 }, meter: 9 };
        }
        return { name: 'super', dmg: 22, startup: 8, active: 14, recover: 18, hitstun: 22, blockstun: 14, kb: 4.2, level: 'mid', box: { x: 8, y: -78, w: 52, h: 66 }, meter: 0, down: true, super: true };
    };

    const startAttack = (f, kind) => {
        const spec = attackSpec(f, kind);
        f.state = 'attack';
        f.t = 0;
        f.attack = spec;
        f.hitOnce = false;
        f.vx *= 0.3;
        usedMoves[f.def.id + ':' + spec.name] = true;
        if (spec.super) { f.meter = 0; sfx.super(); }
        else if (kind === 'sp1' || kind === 'sp2') sfx.special();
        else if (kind === 'heavy') sfx.heavy();
        else sfx.light();
        if (spec.proj) {
            // projectile leaves at the end of startup
        }
    };

    const canAct = f => f.stun <= 0 && f.thrown <= 0 && f.state !== 'down' && f.state !== 'getup' && f.state !== 'win' && f.state !== 'lose' && f.state !== 'throw';

    const tryThrow = (f, foe) => {
        if (Math.abs(f.x - foe.x) > 38) return false;
        if (foe.air || foe.state === 'down' || foe.inv > 0) return false;
        f.state = 'throw';
        f.t = 0;
        f.attack = { name: 'throw', dmg: 14, startup: 4, active: 8, recover: 12 };
        foe.thrown = 28;
        foe.thrower = f;
        foe.state = 'thrown';
        foe.stun = 28;
        usedMoves[f.def.id + ':throw'] = true;
        sfx.throw();
        return true;
    };

    const applyHit = (atk, def, spec, blocked) => {
        hitstop = blocked ? 4 : spec.super ? 10 : spec.dmg > 10 ? 7 : 5;
        if (!reducedMotion()) shake = blocked ? 0.08 : 0.14;
        flash = blocked ? 0 : 0.06;
        if (blocked) {
            def.stun = spec.blockstun;
            def.state = 'block';
            def.vx = atk.face * spec.kb * 0.55;
            def.hp = Math.max(1, def.hp - Math.max(1, (spec.dmg * 0.12) | 0));
            atk.meter = Math.min(100, atk.meter + 4);
            def.meter = Math.min(100, def.meter + 3);
            sfx.block();
            spawnBits(def.x, def.y - 30, '#d0e8ff', 4);
        } else {
            const scaled = Math.max(3, spec.dmg - def.combo);
            def.hp = Math.max(0, def.hp - scaled);
            def.combo += 1;
            def.stun = spec.hitstun + (def.combo > 3 ? 0 : 2);
            def.flash = 0.12;
            atk.meter = Math.min(100, atk.meter + spec.meter);
            def.meter = Math.min(100, def.meter + 5);
            sfx.hit();
            spawnBits(def.x, def.y - 34, '#ffe080', 7);
            if (spec.down || def.hp <= 0 || def.combo >= 5 || (def.air && def.juggle >= 2)) {
                def.state = 'down';
                def.t = 0;
                def.vy = -2.2;
                def.vx = atk.face * (spec.kb + 0.6);
                def.air = true;
                def.stun = 0;
                def.juggle = 0;
            } else {
                def.state = 'hit';
                def.t = 0;
                def.vx = atk.face * spec.kb;
                if (def.air) { def.juggle += 1; def.vy = -1.6; }
            }
            if (def.combo >= 5) def.stun = 0;
        }
        // corner push
        if (def.x < LEFT + 8) { def.x = LEFT + 8; atk.x = Math.min(RIGHT - 10, atk.x + 4); }
        if (def.x > RIGHT - 8) { def.x = RIGHT - 8; atk.x = Math.max(LEFT + 10, atk.x - 4); }
        score += blocked ? 10 : 40 + spec.dmg * 4;
    };

    const boxesOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    const worldHit = (f, spec) => {
        const b = spec.box;
        const x = f.face > 0 ? f.x + b.x : f.x - b.x - b.w;
        return { x, y: f.y + b.y, w: b.w, h: b.h };
    };

    const readHuman = (f, who, foe) => {
        const toward = f.face > 0 ? 'right' : 'left';
        const away = f.face > 0 ? 'left' : 'right';
        if (tapped(who, 'light')) f.buf.light = 10;
        if (tapped(who, 'heavy')) f.buf.heavy = 10;
        if (tapped(who, 'special')) f.buf.special = 10;
        if (tapped(who, 'dash')) f.buf.dash = 8;
        if (tapped(who, 'up')) f.buf.jump = 8;
        if ((tapped(who, 'light') && held(who, 'heavy')) || (tapped(who, 'heavy') && held(who, 'light')) || (held(who, 'light') && held(who, 'heavy'))) f.buf.throw = 8;
        if (tapped(who, toward)) {
            if (f.tapDir === 1 && f.tapT > 0) f.buf.dash = 8;
            f.tapDir = 1; f.tapT = 12;
        }
        if (tapped(who, away)) {
            if (f.tapDir === -1 && f.tapT > 0) f.buf.dash = 8;
            f.tapDir = -1; f.tapT = 12;
        }
        f.want = {
            left: held(who, 'left'), right: held(who, 'right'),
            up: held(who, 'up'), down: held(who, 'down'),
            light: held(who, 'light'), heavy: held(who, 'heavy'), special: held(who, 'special'),
            toward: held(who, toward), away: held(who, away),
        };
        f.foe = foe;
    };

    const thinkAI = (f, foe) => {
        const delay = diff === 0 ? 16 : 7;
        f.aiDelay -= 1;
        if (!f.seen || f.aiDelay <= 0) {
            f.seen = {
                dist: Math.abs(f.x - foe.x),
                foeState: foe.state,
                foeAtk: foe.state === 'attack',
                foeAir: foe.air,
                foeCrouch: foe.crouch,
                hp: f.hp,
                foeHp: foe.hp,
                meter: f.meter,
            };
            f.aiDelay = delay + ((Math.random() * 6) | 0);
        }
        const s = f.seen;
        f.want = { left: false, right: false, up: false, down: false, light: false, heavy: false, special: false, toward: false, away: false };
        if (playMode === 'train') {
            if (trainDummy === 1) f.want.down = true;
            else if (trainDummy === 2 && !f.air && f.state === 'idle') f.buf.jump = 1;
            else if (trainDummy === 3) f.want.away = true;
            else if (trainDummy === 4) {
                if (f.x < 90) f.want.right = true;
                else if (f.x > 230) f.want.left = true;
                else f.want[f.face > 0 ? 'left' : 'right'] = true;
            }
            return;
        }
        const towardRight = f.x < foe.x;
        f.aiT -= 1;
        if (f.aiT <= 0) {
            const r = Math.random();
            if (s.foeAtk && s.dist < 46 && r < (diff === 0 ? 0.35 : 0.62)) f.aiPlan = 'block';
            else if (s.dist > 70 && r < 0.18) f.aiPlan = 'jump';
            else if (s.dist > 54) f.aiPlan = 'approach';
            else if (s.dist < 24 && r < 0.22) f.aiPlan = 'throw';
            else if (s.meter >= 100 && r < 0.2) f.aiPlan = 'super';
            else if (r < 0.22) f.aiPlan = 'special';
            else if (r < 0.55) f.aiPlan = 'poke';
            else if (r < 0.7) f.aiPlan = 'heavy';
            else if (r < 0.82) f.aiPlan = 'back';
            else f.aiPlan = 'crouch';
            f.aiT = diff === 0 ? 18 + ((Math.random() * 16) | 0) : 12 + ((Math.random() * 12) | 0);
        }
        if (f.aiPlan === 'approach') { if (towardRight) f.want.right = true; else f.want.left = true; }
        if (f.aiPlan === 'back') { if (towardRight) f.want.left = true; else f.want.right = true; }
        if (f.aiPlan === 'block') f.want.away = true;
        if (f.aiPlan === 'crouch') { f.want.down = true; if (Math.random() < 0.08) f.buf.light = 1; }
        if (f.aiPlan === 'jump') { f.buf.jump = 1; if (towardRight) f.want.right = true; else f.want.left = true; }
        if (f.aiPlan === 'poke' && s.dist < 40) f.buf.light = 1;
        if (f.aiPlan === 'heavy' && s.dist < 42) f.buf.heavy = 1;
        if (f.aiPlan === 'throw' && s.dist < 26) f.buf.throw = 1;
        if (f.aiPlan === 'special' && s.dist < 90) {
            f.buf.special = 1;
            if (Math.random() < 0.5) f.want.down = true;
            else f.want.toward = true;
        }
        if (f.aiPlan === 'super') { f.buf.special = 1; f.want.up = true; }
        // punish recovery if close and foe is recovering
        if (foe.state === 'attack' && foe.attack && foe.t > foe.attack.startup + foe.attack.active && s.dist < 36 && f.aiDelay < 4) {
            f.buf.heavy = 1;
        }
        if (diff === 1 && s.foeAtk && s.dist < 86 && f.state !== 'attack') {
            f.want.left = f.face > 0;
            f.want.right = f.face < 0;
            f.want.away = true;
            f.buf.light = 0;
            f.buf.heavy = 0;
        }
        f.want.toward = f.face > 0 ? f.want.right : f.want.left;
        f.want.away = f.want.away || (f.face > 0 ? f.want.left : f.want.right);
    };

    const controlFighter = (f, foe) => {
        if (!canAct(f) && f.state !== 'block') {
            if (f.state === 'block' && f.stun <= 0) f.state = 'idle';
            return;
        }
        if (f.state === 'attack' || f.state === 'throw') return;
        const w = f.want || {};
        f.blocking = !!w.away && !f.air;
        f.crouch = !!w.down && !f.air;
        if (f.buf.special > 0 && w.up && f.meter >= 100 && !f.air) {
            f.buf.special = 0;
            f.buf.jump = 0;
            startAttack(f, 'super');
            return;
        }
        if (f.buf.jump > 0 && !f.air && !f.crouch) {
            f.air = true;
            f.vy = -f.def.jump;
            f.state = 'jump';
            f.buf.jump = 0;
            sfx.jump();
            usedMoves[f.def.id + ':jump'] = true;
        }
        if (f.buf.dash > 0 && !f.air && f.state !== 'dash') {
            const dir = w.toward || (!w.away && w.right) ? 1 : w.away || w.left ? -1 : f.face;
            f.state = 'dash';
            f.t = 0;
            f.vx = (w.away ? -f.face : f.face) * f.def.dash;
            if (w.left) f.vx = -f.def.dash;
            if (w.right) f.vx = f.def.dash;
            f.buf.dash = 0;
            sfx.dash();
            usedMoves[f.def.id + ':dash'] = true;
            return;
        }
        if (f.buf.throw > 0 && !f.air) {
            f.buf.throw = 0;
            if (tryThrow(f, foe)) return;
        }
        if (f.buf.special > 0) {
            f.buf.special = 0;
            if (w.down) { startAttack(f, 'sp2'); return; }
            startAttack(f, 'sp1');
            return;
        }
        if (f.buf.heavy > 0) { f.buf.heavy = 0; startAttack(f, 'heavy'); return; }
        if (f.buf.light > 0) { f.buf.light = 0; startAttack(f, 'light'); return; }
        if (f.blocking) {
            f.state = 'block';
            f.vx = ((w.left ? -1 : 0) + (w.right ? 1 : 0)) * f.def.walk * 0.7;
            usedMoves[f.def.id + ':block'] = true;
            return;
        }
        if (f.crouch) { f.state = 'crouch'; f.vx *= 0.5; usedMoves[f.def.id + ':crouch'] = true; return; }
        if (!f.air) {
            let mv = 0;
            if (w.left) mv -= 1;
            if (w.right) mv += 1;
            f.vx = mv * f.def.walk;
            f.state = mv ? 'walk' : 'idle';
            if (mv) usedMoves[f.def.id + ':walk'] = true;
        }
    };

    const stepFighter = (f, foe) => {
        f.t += 1;
        f.anim += 1;
        f.tapT = Math.max(0, f.tapT - 1);
        f.inv = Math.max(0, f.inv - 1);
        f.flash = Math.max(0, f.flash - 1 / 60);
        ['light', 'heavy', 'special', 'dash', 'jump', 'throw'].forEach(k => { f.buf[k] = Math.max(0, f.buf[k] - 1); });
        if (f.stun > 0) f.stun -= 1;
        if (f.thrown > 0) {
            f.thrown -= 1;
            if (f.thrower) {
                f.x = f.thrower.x + f.thrower.face * 16;
                f.y = GROUND - 10 - Math.sin((28 - f.thrown) / 28 * Math.PI) * 18;
            }
            if (f.thrown <= 0) {
                f.hp = Math.max(0, f.hp - 14);
                f.state = 'down';
                f.t = 0;
                f.air = true;
                f.vy = -1.4;
                f.vx = (f.thrower ? f.thrower.face : -f.face) * 2.4;
                f.y = GROUND;
                spawnBits(f.x, f.y - 20, '#ffe080', 8);
                score += 80;
            }
            return;
        }
        if (f.state === 'throw') {
            if (f.t > 16) { f.state = 'idle'; f.attack = null; }
            return;
        }
        if (f.state === 'attack' && f.attack) {
            const spec = f.attack;
            if (spec.rush && f.t > spec.startup && f.t <= spec.startup + spec.active) f.vx = f.face * spec.rush;
            else if (f.t <= spec.startup) f.vx *= 0.6;
            if (spec.proj && f.t === spec.startup && !f.hitOnce) {
                shots.push({
                    x: f.x + f.face * 22, y: f.y - (spec.proj === 'ring' ? 20 : 54),
                    vx: f.face * (spec.proj === 'pie' ? 2.6 : spec.proj === 'ring' ? 2.2 : 3.4),
                    vy: spec.proj === 'ring' ? 0.4 : 0,
                    kind: spec.proj, owner: f, spec, life: 70, hit: false,
                });
            }
            if (!spec.proj && f.t > spec.startup && f.t <= spec.startup + spec.active && !f.hitOnce) {
                const hb = worldHit(f, spec);
                const hurt = hurtBox(foe);
                if (foe.inv <= 0 && foe.state !== 'down' && boxesOverlap(hb, hurt)) {
                    const low = spec.level === 'low';
                    const high = spec.level === 'high';
                    let blocked = foe.blocking && !foe.air && foe.face !== f.face;
                    if (blocked && low && !foe.crouch) blocked = false;
                    if (blocked && high && foe.crouch) blocked = false;
                    if (foe.state === 'attack' && foe.t < 3) blocked = false;
                    applyHit(f, foe, spec, blocked);
                    f.hitOnce = true;
                }
            }
            if (f.t >= spec.startup + spec.active + spec.recover) {
                f.state = f.air ? 'jump' : 'idle';
                f.attack = null;
                f.combo = 0;
            }
            // cancel light into light/heavy/special during late active
            if (f.hitOnce && spec.name === 'stL' && f.t > spec.startup + 2) {
                if (f.buf.light > 0) { f.buf.light = 0; startAttack(f, 'light'); }
                else if (f.buf.heavy > 0) { f.buf.heavy = 0; startAttack(f, 'heavy'); }
                else if (f.buf.special > 0) { f.buf.special = 0; startAttack(f, f.want && f.want.down ? 'sp2' : 'sp1'); }
            }
        }
        if (f.state === 'dash') {
            if (f.t > 10) { f.state = 'idle'; f.vx *= 0.3; }
        }
        if (f.state === 'hit' && f.stun <= 0) { f.state = f.air ? 'jump' : 'idle'; f.combo = 0; }
        if (f.state === 'block' && f.stun <= 0 && !f.blocking) f.state = 'idle';
        if (f.state === 'down') {
            if (!f.air && f.t > 28) {
                if (f.hp <= 0) { f.state = 'lose'; f.t = 0; }
                else { f.state = 'getup'; f.t = 0; f.inv = 18; }
            }
        }
        if (f.state === 'getup' && f.t > 14) { f.state = 'idle'; f.combo = 0; }
        if (f.state === 'win' || f.state === 'lose') return;

        if (f.air) {
            f.vy += 0.24;
            f.y += f.vy;
            if (f.want) {
                if (f.want.left) f.vx = -3.8;
                if (f.want.right) f.vx = 3.8;
            }
            if (f.y >= GROUND) {
                f.y = GROUND;
                f.vy = 0;
                f.air = false;
                if (f.state === 'jump' || f.state === 'hit') f.state = 'idle';
            }
        } else if (f.state !== 'dash') {
            f.y = GROUND;
        }
        f.x += f.vx;
        f.vx *= f.air ? 0.98 : 0.78;
        f.x = clamp(f.x, LEFT + f.def.w / 2, RIGHT - f.def.w / 2);
        // body push
        if (foe && Math.abs(f.x - foe.x) < (f.def.w + foe.def.w) * 0.42 && !f.air && !foe.air && f.state !== 'down' && foe.state !== 'down') {
            const push = ((f.def.w + foe.def.w) * 0.42 - Math.abs(f.x - foe.x)) * 0.5;
            if (f.x < foe.x) { f.x -= push; foe.x += push; }
            else { f.x += push; foe.x -= push; }
            f.x = clamp(f.x, LEFT + f.def.w / 2, RIGHT - f.def.w / 2);
            foe.x = clamp(foe.x, LEFT + foe.def.w / 2, RIGHT - foe.def.w / 2);
        }
    };

    const stepShots = () => {
        shots.forEach(s => {
            s.x += s.vx;
            s.y += s.vy;
            s.life -= 1;
            if (s.hit || s.life <= 0) return;
            const foe = s.owner === p1 ? p2 : p1;
            const box = { x: s.x - 5, y: s.y - 4, w: 10, h: 8 };
            if (foe.inv <= 0 && foe.state !== 'down' && boxesOverlap(box, hurtBox(foe))) {
                let blocked = foe.blocking && !foe.air;
                if (blocked && s.spec.level === 'low' && !foe.crouch) blocked = false;
                applyHit(s.owner, foe, s.spec, blocked);
                s.hit = true;
                s.life = 0;
            }
        });
        shots = shots.filter(s => s.life > 0 && s.x > 0 && s.x < W);
        particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 1 / 60; });
        particles = particles.filter(p => p.life > 0);
    };

    const resetRound = () => {
        const a = p1.def, b = p2.def;
        const m1 = p1.meter, m2 = p2.meter;
        p1 = mkFighter(a, 96, 1, false);
        p2 = mkFighter(b, 224, -1, !twoP);
        p1.meter = Math.min(100, m1);
        p2.meter = Math.min(100, m2);
        shots = [];
        particles = [];
        timer = playMode === 'train' ? 99 : ROUND_LEN;
        introT = 1.6;
        mode = 'intro';
        announce = 'ROUND ' + roundN;
        announceT = 1.4;
        sfx.bell();
        hitstop = 0;
    };

    const startMatch = () => {
        const you = FIGHTERS[selectI];
        let foeDef;
        if (playMode === 'arcade') {
            roster = FIGHTERS.filter((_, i) => i !== selectI && i < 4);
            roster.push(FIGHTERS[4]);
            foeDef = roster[fightI];
        } else if (playMode === 'quick') {
            foeDef = FIGHTERS[p2SelectI];
        } else {
            foeDef = FIGHTERS[p2SelectI];
        }
        twoP = playMode === 'versus';
        p1 = mkFighter(you, 96, 1, false);
        p2 = mkFighter(foeDef, 224, -1, !twoP);
        wins = [0, 0];
        roundN = 1;
        resetRound();
        if (playMode === 'train') {
            mode = 'play';
            introT = 0;
            timer = 99;
            p1.meter = 100;
            p2.meter = 40;
        }
    };

    const endRound = winner => {
        if (playMode === 'train') {
            p1.hp = p1.max; p2.hp = p2.max;
            return;
        }
        if (winner === 0) wins[0] += 1;
        else if (winner === 1) wins[1] += 1;
        else { wins[0] += 1; wins[1] += 1; }
        announce = winner < 0 ? 'DOUBLE KO' : (winner === 0 ? p1.def.short : p2.def.short) + ' WINS';
        announceT = 1.8;
        mode = 'roundend';
        endT = 2.0;
        if (winner === 0) { p1.state = 'win'; p1.t = 0; sfx.win(); score += 500 + Math.ceil(timer) * 10 + p1.hp * 4; }
        else if (winner === 1) { p2.state = 'win'; p2.t = 0; p1.state = 'lose'; sfx.lose(); }
        else { p1.state = 'lose'; p2.state = 'lose'; sfx.ko(); }
        saveBest();
    };

    const afterRound = () => {
        if (wins[0] >= 2 || wins[1] >= 2) {
            if (wins[0] >= 2 && wins[1] >= 2) {
                // both reached 2 on double KO — sudden extra round
                roundN += 1;
                resetRound();
                return;
            }
            if (wins[0] >= 2) {
                if (playMode === 'arcade') {
                    fightI += 1;
                    if (fightI >= roster.length) {
                        mode = 'ending';
                        endT = 0;
                        sfx.win();
                        score += 2000;
                        saveBest();
                    } else {
                        startMatch();
                    }
                } else {
                    mode = 'matchend';
                    endT = 0;
                    announce = p1.def.short + ' TAKES IT';
                    sfx.win();
                    saveBest();
                }
            } else {
                continues -= 0;
                mode = 'continue';
                contT = 9;
                sfx.lose();
            }
            return;
        }
        roundN += 1;
        resetRound();
    };

    const updatePlay = dt => {
        if (hitstop > 0) { hitstop -= 1; return; }
        timer = Math.max(0, timer - dt);
        faceEach();
        if (p1.cpu) thinkAI(p1, p2); else readHuman(p1, 0, p2);
        if (p2.cpu) thinkAI(p2, p1); else readHuman(p2, 1, p1);
        controlFighter(p1, p2);
        controlFighter(p2, p1);
        stepFighter(p1, p2);
        stepFighter(p2, p1);
        stepShots();
        if (playMode === 'train') {
            if (p1.hp <= 0) { p1.hp = p1.max; p1.state = 'idle'; }
            if (p2.hp <= 0) { p2.hp = p2.max; p2.state = 'idle'; p2.inv = 20; }
            timer = 99;
            return;
        }
        const p1dead = p1.hp <= 0 && (p1.state === 'down' || p1.state === 'lose' || !p1.air);
        const p2dead = p2.hp <= 0 && (p2.state === 'down' || p2.state === 'lose' || !p2.air);
        if (p1dead && p2dead) endRound(-1);
        else if (p2dead) endRound(0);
        else if (p1dead) endRound(1);
        else if (timer <= 0) {
            if (p1.hp === p2.hp) endRound(-1);
            else endRound(p1.hp > p2.hp ? 0 : 1);
        }
    };

    const update = dt => {
        blink += dt;
        shake = Math.max(0, shake - dt);
        bannerT = Math.max(0, bannerT - dt);
        announceT = Math.max(0, announceT - dt);
        flash = Math.max(0, flash - dt);
        tickMusic(dt);

        const startTap = just.enter || just.start;
        if (just.escape || just.p) {
            if (mode === 'play' || mode === 'intro') { paused = !paused; sfx.pause(); }
            else if (mode !== 'title') { mode = 'title'; paused = false; twoP = false; }
        }
        if (paused) return;

        if (mode === 'title') {
            if (startTap) { mode = 'menu'; menuI = 0; sfx.menu(); }
        } else if (mode === 'menu') {
            if (just.up || just.w) { menuI = (menuI + 3) % 4; sfx.menu(); }
            if (just.down || just.s) { menuI = (menuI + 1) % 4; sfx.menu(); }
            if (startTap || just.z) {
                playMode = ['arcade', 'quick', 'versus', 'train'][menuI];
                mode = 'diff';
                sfx.menu();
            }
        } else if (mode === 'diff') {
            if (just.up || just.w || just.down || just.s) { diff = diff ? 0 : 1; sfx.menu(); }
            if (startTap || just.z) { mode = 'select'; selectI = 0; p2SelectI = 1; sfx.menu(); }
        } else if (mode === 'select') {
            if (just.left || just.a) { selectI = (selectI + 3) % 4; sfx.menu(); }
            if (just.right || just.d) { selectI = (selectI + 1) % 4; sfx.menu(); }
            if (playMode !== 'arcade') {
                if (just.up || just.w) { p2SelectI = (p2SelectI + 4) % 5; sfx.menu(); }
                if (just.down || just.s) { p2SelectI = (p2SelectI + 1) % 5; sfx.menu(); }
            }
            if (startTap || just.z) {
                fightI = 0;
                continues = 2;
                score = 0;
                startMatch();
                sfx.menu();
            }
        } else if (mode === 'intro') {
            introT -= dt;
            if (introT <= 0) { mode = 'play'; announce = 'FIGHT'; announceT = 0.7; sfx.bell(); }
        } else if (mode === 'play') {
            updatePlay(dt);
            if (playMode === 'train') {
                if (just.tab) { trainDummy = (trainDummy + 1) % DUMMY.length; sfx.menu(); }
                if (just.m) showMoves = !showMoves;
            }
        } else if (mode === 'roundend') {
            endT -= dt;
            p1.t += 1; p2.t += 1; p1.anim += 1; p2.anim += 1;
            if (endT <= 0) afterRound();
        } else if (mode === 'continue') {
            contT -= dt;
            if (startTap && continues > 0) {
                continues -= 1;
                wins[1] = Math.min(wins[1], 1);
                p1.hp = p1.max;
                resetRound();
            } else if (contT <= 0) {
                mode = 'over';
                overT = 0;
                saveBest();
            }
        } else if (mode === 'over') {
            overT += dt;
            if (startTap && overT > 0.4) { mode = 'title'; }
        } else if (mode === 'matchend') {
            endT += dt;
            if (just.z || startTap) {
                if (endT > 0.5) startMatch();
            }
            if (just.x) { mode = 'title'; }
        } else if (mode === 'ending') {
            endT += dt;
            if (startTap && endT > 1) { mode = 'title'; saveBest(); }
        }
    };

    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };

    const drawStage = () => {
        const stageI = playMode === 'arcade' ? (p2 && p2.def.id === 'harlow' ? 4 : Math.min(fightI, 3))
            : playMode === 'train' ? 0
            : (p2 && p2.def.id === 'harlow' ? 4 : 2);
        const st = STAGES[stageI];
        px(0, 0, W, H, st.sky);
        if (st.tune === 'pie') {
            px(0, 70, W, 80, '#e8b060');
            for (let i = 0; i < 6; i++) {
                px(16 + i * 52, 48, 36, 40, i % 2 ? '#f4efe0' : '#d04040');
                px(16 + i * 52, 48, 36, 6, '#fff6d0');
            }
            px(40, 96, 50, 28, '#c45a28');
            px(200, 92, 60, 32, '#8a3a20');
        } else if (st.tune === 'barn') {
            px(0, 60, W, 90, '#7a6848');
            px(20, 40, 80, 70, '#6a4030');
            px(30, 70, 20, 40, '#3a2418');
            px(200, 36, 90, 74, '#5a3828');
            for (let i = 0; i < 8; i++) px(10 + i * 40, 118, 18, 10, '#d8d0b0');
        } else if (st.tune === 'midway') {
            for (let i = 0; i < 10; i++) {
                px(8 + i * 32, 28 + (i % 3) * 6, 10, 10, i % 2 ? '#f0d060' : '#f07090');
            }
            px(30, 70, 40, 50, '#d05078');
            px(140, 60, 50, 60, '#3a78c0');
            px(240, 74, 46, 46, '#e0a030');
        } else if (st.tune === 'stand') {
            px(0, 50, W, 40, '#5a90c0');
            for (let r = 0; r < 4; r++) {
                px(10, 70 + r * 12, 300, 8, r % 2 ? '#d8c090' : '#c4a878');
                for (let i = 0; i < 12; i++) px(16 + i * 24, 68 + r * 12, 8, 8, i % 3 ? '#c45a28' : '#2a5088');
            }
        } else {
            for (let i = 0; i < 18; i++) px((i * 37 + ((blink * 20) | 0)) % W, 20 + (i * 13) % 50, 2, 2, '#fff6c0');
            px(40, 70, 8, 50, '#c04050');
            px(270, 64, 8, 56, '#4060c0');
            px(120, 40, 80, 8, '#f0d060');
        }
        px(0, GROUND, W, H - GROUND, st.ground);
        px(0, GROUND, W, 3, st.accent);
        px(LEFT, GROUND + 6, RIGHT - LEFT, 2, 'rgba(0,0,0,0.18)');
        drawText(st.name, 8, 214, 'rgba(255,255,255,0.45)', 1);
    };

    const poseOf = f => {
        const t = f.anim;
        const walk = ((t / 6) | 0) % 6;
        const idle = ((t / 10) | 0) % 4;
        const p = {
            bob: 0, lean: 0, crouch: 0,
            armF: 0, armB: 0, legF: 0, legB: 0,
            armFY: 0, armBY: 0, kick: 0, weapon: 0, spin: 0,
        };
        if (f.state === 'idle') { p.bob = idle === 1 || idle === 2 ? 1 : 0; p.armF = 2; p.armB = -2; }
        if (f.state === 'walk') {
            p.bob = walk % 2;
            p.legF = [4, 2, -2, -4, -2, 2][walk];
            p.legB = -p.legF;
            p.armF = -p.legF;
            p.armB = p.legF;
        }
        if (f.state === 'crouch' || f.crouch) { p.crouch = 14; p.armF = 4; p.legF = 6; p.legB = -4; }
        if (f.state === 'jump' || f.air) { p.bob = -2; p.legF = 4; p.legB = 6; p.armF = -6; p.armB = -4; }
        if (f.state === 'dash') { p.lean = 4; p.legF = 6; p.legB = -6; p.armF = -4; }
        if (f.state === 'block') { p.armF = 8; p.armFY = -8; p.armB = 6; p.armBY = -6; p.crouch = f.crouch ? 12 : 0; }
        if (f.state === 'hit') { p.lean = -4; p.bob = 1; p.armF = -6; p.armB = 4; }
        if (f.state === 'down' || f.state === 'lose') { p.crouch = 22; p.lean = -8; p.legF = 10; p.legB = -2; }
        if (f.state === 'getup') { p.crouch = 10; }
        if (f.state === 'win') { p.armF = -10; p.armFY = -12; p.bob = ((t / 8) | 0) % 2; p.weapon = 1; }
        if (f.state === 'throw' || f.state === 'thrown') { p.armF = 10; p.lean = 3; }
        if (f.state === 'attack' && f.attack) {
            const spec = f.attack;
            const u = f.t;
            const wind = u <= spec.startup;
            const act = u > spec.startup && u <= spec.startup + spec.active;
            if (spec.name === 'stL' || spec.name === 'crL') {
                p.armF = wind ? -2 : act ? 14 : 6;
                p.armFY = wind ? 2 : -2;
                p.lean = act ? 3 : 1;
                if (spec.name === 'crL') p.crouch = 12;
            } else if (spec.name === 'stH' || spec.name === 'crH') {
                p.armF = wind ? -6 : act ? 16 : 4;
                p.weapon = 1;
                p.lean = act ? 5 : -2;
                p.kick = spec.name === 'crH' && act ? 12 : 0;
                if (spec.name === 'crH') p.crouch = 12;
            } else if (spec.name === 'airL' || spec.name === 'airH') {
                p.kick = act ? 12 : 4;
                p.armF = 6;
                p.legF = act ? 10 : 4;
            } else if (spec.name === 'sp1' || spec.name === 'sp2' || spec.name === 'super') {
                p.armF = act ? 16 : wind ? -4 : 6;
                p.weapon = 1;
                p.lean = act ? 4 : 0;
                p.spin = spec.name === 'super' ? (u % 6) : 0;
                if (spec.name === 'sp2' && f.def.id === 'gus') { p.crouch = 10; p.kick = act ? 14 : 4; }
            }
        }
        return p;
    };

    const drawFighter = f => {
        const pal = f.def.pal;
        const pose = poseOf(f);
        const face = f.face;
        const x = f.x | 0;
        const y = (f.y + pose.bob) | 0;
        const crouch = pose.crouch;
        const flashOn = f.flash > 0 && ((f.anim / 2) | 0) % 2 === 0;
        const skin = flashOn ? '#ffffff' : pal.skin;
        const S = f.def.id === 'harlow' ? 1.72 : f.def.id === 'tess' ? 1.42 : f.def.id === 'gus' ? 1.62 : 1.52;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(face * S, S);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(-14, 0, 28, 3);
        const hip = -20 + crouch * 0.35;
        const chest = -40 + crouch;
        const head = -(f.def.h / S) + 12 + crouch + (f.state === 'down' ? 14 : 0);
        px(-7 + pose.legB, hip, 7, 20 - crouch * 0.25, pal.pants);
        px(-8 + pose.legB, -3, 9, 4, pal.shoe);
        px(-14 + pose.armB, chest + 5 + pose.armBY, 12, 6, pal.shirt);
        px(-16 + pose.armB, chest + 7 + pose.armBY, 6, 6, skin);
        px(-11, chest, 22, 22 - crouch * 0.15, pal.shirt);
        px(-11, chest, 22, 4, pal.trim);
        if (f.def.id === 'mabel') px(-10, chest + 9, 20, 12, pal.extra);
        if (f.def.id === 'gus') { px(-14, chest + 2, 28, 18, pal.shirt); px(-5, chest + 7, 10, 12, pal.extra); }
        if (f.def.id === 'tess') { px(-12, chest - 2, 7, 18, pal.extra); px(7, chest, 9, 5, pal.trim); }
        if (f.def.id === 'otis') { px(-10, chest + 5, 20, 14, pal.shirt); px(5, chest + 2, 7, 9, pal.extra); }
        if (f.def.id === 'harlow') { px(-14, chest - 3, 28, 30, pal.shirt); px(-4, chest + 5, 8, 20, pal.extra); px(-14, chest + 12, 28, 5, pal.trim); }
        px(1 + pose.legF + pose.kick, hip, 7, 20 - crouch * 0.25, pal.pants);
        px(0 + pose.legF + pose.kick, -3, 9, 4, pal.shoe);
        px(-8, head, 16, 15, skin);
        px(-9, head - 4, 18, 7, pal.hair);
        if (f.def.id === 'mabel') { px(5, head + 2, 7, 12, pal.hair); px(-9, head - 6, 18, 3, pal.trim); }
        if (f.def.id === 'gus') { px(-9, head + 9, 18, 4, pal.hair); }
        if (f.def.id === 'tess') { px(-12, head + 2, 5, 14, pal.hair); px(7, head + 2, 5, 14, pal.extra); }
        if (f.def.id === 'otis') { px(-10, head - 7, 20, 5, pal.shirt); px(-3, head - 10, 10, 4, pal.trim); }
        if (f.def.id === 'harlow') { px(-10, head - 7, 20, 6, pal.hair); px(-9, head + 10, 18, 4, pal.hair); }
        px(2, head + 6, 3, 3, '#201810');
        const ax = 8 + pose.armF * 1.15;
        const ay = chest + 4 + pose.armFY;
        px(ax, ay, 14, 6, pal.shirt);
        px(ax + 12, ay, 6, 6, skin);
        if (pose.weapon || f.state === 'attack') {
            if (f.def.id === 'mabel') px(ax + 14, ay - 2, 14, 5, '#c8a060');
            if (f.def.id === 'gus') px(ax + 12, ay - 2, 10, 8, pal.skin);
            if (f.def.id === 'tess') px(ax + 12, ay - 8, 4, 18, pal.extra);
            if (f.def.id === 'otis') px(ax + 14, ay + 1, 16, 3, '#d8d0c0');
            if (f.def.id === 'harlow') { px(ax + 12, ay - 10, 5, 20, '#c8a060'); px(ax + 7, ay - 12, 16, 6, '#8a6030'); }
        }
        ctx.restore();
    };

    const drawHud = () => {
        px(0, 0, W, 28, 'rgba(8,8,16,0.72)');
        const bar = (x, hp, max, flip, color) => {
            px(x, 6, 110, 8, '#201018');
            const w = Math.max(0, (hp / max) * 108) | 0;
            if (flip) px(x + 110 - w - 1, 7, w, 6, color);
            else px(x + 1, 7, w, 6, color);
        };
        bar(8, p1.hp, p1.max, false, '#48d060');
        bar(202, p2.hp, p2.max, true, '#e05050');
        drawText(p1.def.short, 8, 16, '#f0e0a0', 1);
        const n2 = p2.def.short;
        drawText(n2, 312 - textW(n2, 1), 16, '#f0e0a0', 1);
        const clock = String(Math.ceil(timer)).padStart(2, '0');
        drawText(clock, 146, 6, '#ffe56a', 2);
        px(8, 24, 70, 3, '#201018');
        px(8, 24, (p1.meter / 100) * 70, 3, p1.meter >= 100 ? '#ffe56a' : '#60a0f0');
        px(242, 24, 70, 3, '#201018');
        px(242 + 70 - (p2.meter / 100) * 70, 24, (p2.meter / 100) * 70, 3, p2.meter >= 100 ? '#ffe56a' : '#60a0f0');
        for (let i = 0; i < 2; i++) {
            px(122 + i * 8, 18, 6, 6, wins[0] > i ? '#ffe56a' : '#403020');
            px(186 + i * 8, 18, 6, 6, wins[1] > i ? '#ffe56a' : '#403020');
        }
        drawText(String(score), 128, 18, '#d0d8e8', 1);
    };

    const drawTitle = () => {
        px(0, 0, W, H, '#1a1020');
        for (let i = 0; i < 16; i++) px((i * 21 + blink * 10) % W, 20 + (i * 17) % 80, 8, 8, i % 2 ? '#c04050' : '#e0b040');
        px(36, 70, 248, 78, '#2a1830');
        px(40, 74, 240, 70, '#3a2040');
        drawText('FAIR BOUT', 74, 28, '#ffe56a', 3);
        drawText('COUNTY FAIR FIGHTS', 80, 54, '#f0b0c0', 1);
        drawText('BLUE RIBBON NIGHT', 86, 88, '#fff0c0', 1);
        drawText('FOUR LOCALS. ONE JUDGE.', 74, 104, '#d0b0c8', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('PRESS START', 110, 132, '#ffffff', 1);
        drawText('ARROWS MOVE  Z LIGHT  X HEAVY', 52, 168, '#c8a0b8', 1);
        drawText('C SPECIAL  Z+X THROW  P PAUSE', 56, 180, '#c8a0b8', 1);
        drawText('HI ' + best, 136, 200, '#ffe56a', 1);
        drawText('ORIGINAL GAME  NO LEAGUE MARKS', 56, 212, '#6a5068', 1);
    };

    const drawMenu = () => {
        drawTitle();
        px(70, 64, 180, 100, 'rgba(12,8,16,0.92)');
        const items = ['ARCADE LADDER', 'QUICK MATCH', 'TWO PLAYERS', 'TRAINING'];
        items.forEach((it, i) => drawText((i === menuI ? '> ' : '  ') + it, 86, 74 + i * 18, i === menuI ? '#ffe56a' : '#d0c0d0', 1));
    };
    const drawDiff = () => {
        drawTitle();
        px(80, 80, 160, 64, 'rgba(12,8,16,0.92)');
        drawText('DIFFICULTY', 112, 90, '#f0b0c0', 1);
        drawText((diff === 0 ? '> ' : '  ') + 'EASY', 118, 108, diff === 0 ? '#ffe56a' : '#d0c0d0', 1);
        drawText((diff === 1 ? '> ' : '  ') + 'NORMAL', 118, 124, diff === 1 ? '#ffe56a' : '#d0c0d0', 1);
    };
    const drawSelect = () => {
        px(0, 0, W, H, '#1a1020');
        drawText('CHOOSE YOUR FIGHTER', 74, 10, '#ffe56a', 1);
        for (let i = 0; i < 4; i++) {
            const f = FIGHTERS[i];
            const x = 16 + i * 76;
            px(x, 24, 70, 100, i === selectI ? '#4a3050' : '#2a1830');
            const ghost = mkFighter(f, x + 35, 1, false);
            ghost.anim = (blink * 20) | 0;
            ghost.y = 118;
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, 24, 70, 100);
            ctx.clip();
            drawFighter(ghost);
            ctx.restore();
            drawText(f.short, x + 8, 128, i === selectI ? '#ffe56a' : '#d0c0d0', 1);
        }
        const you = FIGHTERS[selectI];
        drawText(you.name, 16, 146, '#fff0c0', 1);
        drawText(you.role + '  ' + you.blurb, 16, 160, '#c8a0b8', 1);
        drawText('C+FWD ' + you.specials[0] + '  C+DN ' + you.specials[1], 16, 174, '#a090b0', 1);
        drawText('C+UP SUPER ' + you.superName, 16, 188, '#a090b0', 1);
        if (playMode !== 'arcade') {
            const foe = FIGHTERS[p2SelectI];
            drawText('FOE ' + foe.short + '  UP/DN', 16, 206, '#f0b0c0', 1);
        } else drawText('LADDER: OTHER LOCALS, THEN THE JUDGE', 16, 206, '#f0b0c0', 1);
    };

    const drawPlay = () => {
        drawStage();
        shots.forEach(s => {
            if (s.kind === 'pie') { px(s.x - 4, s.y - 3, 8, 6, '#e8c070'); px(s.x - 3, s.y - 4, 6, 2, '#c04040'); }
            else if (s.kind === 'dart') { px(s.x - 6, s.y - 1, 12, 2, '#d8d0c0'); px(s.x + 4, s.y - 2, 3, 4, '#d04040'); }
            else { px(s.x - 5, s.y - 5, 10, 10, '#e0c060'); px(s.x - 3, s.y - 3, 6, 6, '#3a2868'); }
        });
        const order = [p1, p2].sort((a, b) => a.y - b.y);
        order.forEach(drawFighter);
        particles.forEach(p => px(p.x, p.y, 2, 2, p.color));
        drawHud();
        if (announceT > 0) {
            px(70, 88, 180, 24, 'rgba(8,8,16,0.7)');
            drawText(announce, (W - textW(announce, 2)) / 2, 94, '#ffe56a', 2);
        }
        if (playMode === 'train' && showMoves) {
            px(4, 32, 150, 78, 'rgba(8,8,16,0.7)');
            drawText('MOVE LIST', 8, 36, '#ffe56a', 1);
            drawText('Z LIGHT  X HEAVY', 8, 48, '#d0c0d0', 1);
            drawText('DN+Z/X CROUCH ATK', 8, 58, '#d0c0d0', 1);
            drawText('AIR Z/X JUMP ATK', 8, 68, '#d0c0d0', 1);
            drawText('Z+X THROW  AWAY BLOCK', 8, 78, '#d0c0d0', 1);
            drawText('C+DIR SPECIAL  C+UP SUPER', 8, 88, '#d0c0d0', 1);
            drawText('TAB DUMMY ' + DUMMY[trainDummy], 8, 98, '#f0b0c0', 1);
        }
        if (paused) {
            px(0, 0, W, H, 'rgba(0,0,0,0.45)');
            drawText('PAUSED', 128, 104, '#ffffff', 2);
        }
    };

    const drawOver = () => {
        drawPlay();
        px(50, 70, 220, 80, 'rgba(8,8,16,0.88)');
        drawText('THE RIBBON WAITS', 86, 84, '#ffe56a', 1);
        drawText('SCORE ' + score, 116, 104, '#ffffff', 1);
        drawText('PRESS START', 110, 124, '#f0b0c0', 1);
    };
    const drawContinue = () => {
        drawPlay();
        px(60, 70, 200, 80, 'rgba(8,8,16,0.88)');
        drawText('CONTINUE?', 116, 82, '#ffe56a', 2);
        drawText(String(Math.ceil(contT)), 150, 106, '#ffffff', 2);
        drawText(continues + ' LEFT  START', 100, 132, '#f0b0c0', 1);
    };
    const drawMatchEnd = () => {
        drawPlay();
        px(40, 70, 240, 80, 'rgba(8,8,16,0.88)');
        drawText(announce || 'MATCH OVER', 70, 84, '#ffe56a', 1);
        drawText('Z REMATCH   X TITLE', 86, 112, '#ffffff', 1);
        drawText('SCORE ' + score, 116, 130, '#f0b0c0', 1);
    };
    const drawEnding = () => {
        px(0, 0, W, H, '#101428');
        for (let i = 0; i < 20; i++) px((i * 29 + endT * 30) % W, 16 + (i * 11) % 70, 3, 3, i % 2 ? '#ffe080' : '#f07090');
        drawText('BLUE RIBBON', 92, 40, '#ffe56a', 2);
        drawText(p1.def.name, (W - textW(p1.def.name, 1)) / 2, 70, '#fff0c0', 1);
        drawText('TAKES THE COUNTY BOUT', 70, 88, '#f0b0c0', 1);
        drawText('THE JUDGE TIPS HIS HAT.', 74, 112, '#d0c0d0', 1);
        drawText('THE MIDWAY LIGHTS STAY ON.', 62, 126, '#d0c0d0', 1);
        drawText('SCORE ' + score, 116, 154, '#ffffff', 1);
        drawText('HI ' + best, 136, 168, '#ffe56a', 1);
        if (endT > 1 && ((blink * 2) | 0) % 2 === 0) drawText('PRESS START', 110, 196, '#ffffff', 1);
    };

    const draw = () => {
        ctx.save();
        if (shake > 0 && !reducedMotion()) ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
        if (mode === 'title') drawTitle();
        else if (mode === 'menu') drawMenu();
        else if (mode === 'diff') drawDiff();
        else if (mode === 'select') drawSelect();
        else if (mode === 'over') drawOver();
        else if (mode === 'continue') drawContinue();
        else if (mode === 'matchend') drawMatchEnd();
        else if (mode === 'ending') drawEnding();
        else drawPlay();
        if (flash > 0) {
            ctx.fillStyle = 'rgba(255,240,180,0.18)';
            ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
    };

    const consumeJust = () => {
        Object.keys(just).forEach(k => { just[k] = false; });
        Object.keys(p2just).forEach(k => { p2just[k] = false; });
    };

    const step = now => {
        if (!active) return;
        raf = requestAnimationFrame(step);
        if (!last) last = now;
        let dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        acc += dt;
        const FIXED = 1 / 60;
        let n = 0;
        while (acc >= FIXED && n < 4) {
            update(FIXED);
            consumeJust();
            acc -= FIXED;
            n += 1;
        }
        if (n === 4) acc = 0;
        draw();
    };

    const fitCanvas = () => {
        const narrow = window.innerWidth <= 960;
        const landscape = narrow && window.innerWidth > window.innerHeight;
        const top = landscape ? 58 : narrow ? 118 : 196;
        const bottom = landscape ? 16 : narrow ? 268 : 16;
        const side = landscape ? 156 : narrow ? 8 : 24;
        const availW = Math.max(160, window.innerWidth - side);
        const availH = Math.max(120, window.innerHeight - top - bottom);
        let scale = Math.min(availW / W, availH / H);
        if (!narrow) scale = Math.max(1, Math.floor(scale) || 1);
        else scale = Math.max(0.9, scale);
        canvas.style.position = 'absolute';
        canvas.style.left = '50%';
        const drawnH = Math.round(H * scale);
        const portraitTop = narrow && !landscape
            ? Math.max(108, Math.min(top + 40, window.innerHeight - bottom - drawnH - 8))
            : top;
        canvas.style.top = portraitTop + 'px';
        canvas.style.transform = 'translateX(-50%)';
        canvas.style.setProperty('width', Math.round(W * scale) + 'px', 'important');
        canvas.style.setProperty('height', Math.round(H * scale) + 'px', 'important');
    };

    const setKey = (k, down) => {
        const key = k.toLowerCase();
        if (down) {
            if (!keys[key]) just[key] = true;
            keys[key] = true;
        } else keys[key] = false;
    };
    const setP2 = (k, down) => {
        if (down) {
            if (!p2keys[k]) p2just[k] = true;
            p2keys[k] = true;
        } else p2keys[k] = false;
    };

    const onKey = (e, down) => {
        if (!active) return;
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', enter: 'enter', escape: 'escape' };
        const name = map[k] || k;
        const p2map = { i: 'up', k: 'down', j: 'left', l: 'right' };
        if (twoP && (p2map[k] || k === 'u' || k === 'o' || k === 'p' || k === ';')) {
            // P2 uses IJKL + U/O/; when two player. P pause stays on Escape.
        }
        const watch = ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'c', 'v', 'j', 'k', 'enter', 'escape', 'p', 'tab', 'm', 'start'];
        if (watch.includes(name) || k.length === 1) {
            if (twoP && mode !== 'title' && mode !== 'menu' && mode !== 'select' && mode !== 'diff') {
                if (k === 'i') setP2('up', down);
                else if (k === 'k' && !down) setP2('down', false);
                else if (k === 'j' && false) {}
            }
            setKey(name, down);
            if (name === 'z') setKey('light', down);
            if (name === 'x') setKey('heavy', down);
            if (name === 'c') setKey('special', down);
            e.preventDefault();
        }
        if (twoP) {
            if (k === 'arrowup') setP2('up', down);
            if (k === 'arrowdown') setP2('down', down);
            if (k === 'arrowleft') setP2('left', down);
            if (k === 'arrowright') setP2('right', down);
            if (k === 'j') setP2('j', down);
            if (k === 'k') setP2('k', down);
            if (k === 'l') setP2('l', down);
            if (k === 'u') setP2('u', down);
        }
    };
    window.addEventListener('keydown', e => onKey(e, true));
    window.addEventListener('keyup', e => onKey(e, false));

    const holdBtn = (id, name, tapName) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const down = e => {
            e.preventDefault();
            touch[name] = true;
            if (tapName) just[tapName] = true;
            if (name === 'light') just.light = true;
            if (name === 'heavy') just.heavy = true;
            if (name === 'special') just.special = true;
            if (name === 'dash') just.dash = true;
            if (name === 'up') just.up = true;
        };
        const up = () => { touch[name] = false; };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
    };
    holdBtn('fb-up', 'up');
    holdBtn('fb-down', 'down');
    holdBtn('fb-left', 'left');
    holdBtn('fb-right', 'right');
    holdBtn('fb-light', 'light');
    holdBtn('fb-heavy', 'heavy');
    holdBtn('fb-special', 'special');
    holdBtn('fb-dash', 'dash');
    const startBtn = document.getElementById('fb-start');
    if (startBtn) startBtn.addEventListener('pointerdown', e => { e.preventDefault(); just.enter = true; just.start = true; });

    window.addEventListener('resize', fitCanvas);

    const clearInput = () => {
        Object.keys(keys).forEach(k => { keys[k] = false; });
        Object.keys(touch).forEach(k => { touch[k] = false; });
        Object.keys(p2keys).forEach(k => { p2keys[k] = false; });
        consumeJust();
    };

    const api = {
        setActive(on) {
            active = !!on;
            canvas.classList.toggle('hidden', !active);
            const stage = document.getElementById('fairbout-stage');
            if (stage) stage.classList.toggle('hidden', !active);
            if (active) {
                mode = 'title';
                paused = false;
                last = 0;
                acc = 0;
                twoP = false;
                clearInput();
                fitCanvas();
                cancelAnimationFrame(raf);
                raf = requestAnimationFrame(step);
            } else {
                cancelAnimationFrame(raf);
                raf = 0;
                paused = false;
                twoP = false;
                clearInput();
                hush();
            }
        },
        isActive: () => active,
        debug: () => ({
            mode, paused, playMode, diff, fightI, roundN, wins: wins.slice(), timer, score, best, continues,
            menuI, selectI, announce, trainDummy, twoP,
            p1: p1 && { id: p1.def.id, x: p1.x, y: p1.y, hp: p1.hp, meter: p1.meter, state: p1.state, face: p1.face, air: p1.air, crouch: p1.crouch, blocking: p1.blocking },
            p2: p2 && { id: p2.def.id, x: p2.x, y: p2.y, hp: p2.hp, meter: p2.meter, state: p2.state, face: p2.face, air: p2.air, cpu: p2.cpu, blocking: p2.blocking },
            shots: shots.length,
            usedMoves: Object.keys(usedMoves),
        }),
    };
    window.AlanFairBout = api;
})();
