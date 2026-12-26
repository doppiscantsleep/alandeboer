/* COLD AISLE — an original 16-bit run-and-gun for alandeboer.computer.
   Night-shift engineer June Pell crosses a failing data hall.
   Pixel art, chiptune, stages, and machines written for this site.
   No ripped assets, no borrowed characters, no real companies. */
(() => {
    const W = 320, H = 224;
    const HI_KEY = 'coldaisle-best';
    const canvas = document.getElementById('coldaisle-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { up: false, down: false, left: false, right: false, jump: false, fire: false, lock: false };

    let active = false;
    let raf = 0;
    let last = 0;
    let mode = 'title';
    let blink = 0;
    let paused = false;
    let shake = 0;
    let hitstop = 0;
    let banner = '';
    let bannerT = 0;
    let score = 0;
    let best = 0;
    let lives = 3;
    let continues = 2;
    let stageI = 0;
    let camX = 0;
    let introT = 0;
    let clearT = 0;
    let overT = 0;
    let contT = 0;
    let endT = 0;
    let hurtFlash = 0;
    let muzzle = 0;
    let recoil = 0;
    let lockOn = false;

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
            audio.master.gain.value = 0.2;
            audio.master.connect(audio.ctx.destination);
        }
        if (audio.master) audio.master.gain.setTargetAtTime(0.2, audio.ctx.currentTime, 0.02);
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
        g.gain.exponentialRampToValueAtTime(vol || 0.14, t0 + 0.008);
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
        jump: () => tone(380, 0.08, 'square', 0.1, 620),
        fire: () => { tone(640, 0.05, 'square', 0.08, 280); noiseBurst(0.03, 0.05, 1200); },
        spread: () => { tone(420, 0.07, 'sawtooth', 0.08, 180); noiseBurst(0.04, 0.06, 800); },
        lance: () => tone(880, 0.1, 'square', 0.09, 240),
        bounce: () => tone(520, 0.08, 'triangle', 0.09, 780),
        hit: () => { tone(180, 0.06, 'square', 0.1, 90); noiseBurst(0.04, 0.07, 500); },
        boom: () => { tone(90, 0.22, 'sawtooth', 0.14, 40); noiseBurst(0.16, 0.12, 180); },
        hurt: () => { tone(140, 0.16, 'square', 0.14, 60); noiseBurst(0.08, 0.1, 280); },
        die: () => tone(180, 0.38, 'sawtooth', 0.14, 46),
        pick: () => { tone(660, 0.08, 'square', 0.1); tone(990, 0.12, 'square', 0.08); },
        check: () => { tone(480, 0.08, 'square', 0.09); tone(720, 0.12, 'square', 0.08); },
        pause: () => tone(280, 0.08, 'triangle', 0.09, 200),
        win: () => { tone(392, 0.12, 'square', 0.1); tone(523, 0.14, 'square', 0.09); tone(659, 0.2, 'triangle', 0.08); },
        lose: () => tone(150, 0.32, 'sawtooth', 0.1, 70),
        tell: () => tone(240, 0.06, 'square', 0.05, 180),
    };

    const MUSIC = {
        title: [196, 247, 294, 247, 220, 262, 330, 262, 247, 294, 349, 294, 262, 247, 220, 196],
        floor: [165, 196, 247, 196, 175, 220, 262, 220, 196, 247, 294, 247, 220, 196, 175, 165],
        fans: [147, 175, 220, 262, 220, 175, 165, 147, 131, 147, 175, 196, 220, 196, 175, 147],
        core: [131, 165, 196, 247, 196, 165, 147, 131, 123, 147, 165, 196, 220, 196, 165, 147],
        boss: [110, 131, 147, 165, 147, 131, 123, 110, 98, 110, 131, 147, 165, 196, 165, 147],
        end: [262, 330, 392, 523, 494, 392, 330, 392, 440, 523, 587, 523, 494, 440, 392, 330],
    };

    const tickMusic = dt => {
        if (!soundOn() || !active) { hush(); return; }
        if (paused) { audio.musicTimer = 0; return; }
        if (mode !== 'title' && mode !== 'play' && mode !== 'intro' && mode !== 'clear' && mode !== 'ending') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        const fighting = boss && boss.alive;
        const bank = mode === 'title' ? MUSIC.title
            : mode === 'ending' ? MUSIC.end
            : fighting ? MUSIC.boss
            : stageI === 1 ? MUSIC.fans
            : stageI === 2 ? MUSIC.core
            : MUSIC.floor;
        audio.musicTimer = mode === 'title' ? 0.2 : fighting ? 0.11 : 0.135;
        const i = audio.musicStep++;
        tone(bank[i % bank.length], 0.12, 'square', mode === 'title' ? 0.05 : 0.036);
        if (i % 2 === 0) tone(bank[i % bank.length] / 2, 0.16, 'triangle', 0.038);
        if (i % 4 === 0) noiseBurst(0.016, 0.016, 1400);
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
        '/': '00001000010001000100010001000010000',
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
    const textW = (str, scale) => String(str).length * 6 * (scale || 1) - (scale || 1);
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0)); };

    const WEAPONS = {
        tester: { name: 'TESTER', cool: 0.1, speed: 250, dmg: 1, life: 0.5, color: '#f0d060', recoil: 10 },
        spread: { name: 'SPREAD', cool: 0.16, speed: 210, dmg: 1, life: 0.38, color: '#ff8a4a', recoil: 16 },
        lance: { name: 'LANCE', cool: 0.24, speed: 320, dmg: 3, life: 0.48, color: '#7ce8ff', pierce: true, recoil: 22 },
        bounce: { name: 'BOUNCE', cool: 0.14, speed: 200, dmg: 2, life: 1.15, color: '#e070ff', bounce: 3, recoil: 14 },
    };

    const STAGES = [
        {
            name: 'RAISED FLOOR',
            w: 2480,
            sky: ['#070b16', '#10182c', '#1a2844'],
            floor: '#2a3348',
            accent: '#3d7a88',
            goalX: 2360,
            floors: [
                { x0: 0, x1: 438, y: 188 },
                { x0: 464, x1: 988, y: 188 },
                { x0: 1014, x1: 1518, y: 188 },
                { x0: 1544, x1: 2480, y: 188 },
            ],
            plats: [
                { x: 250, y: 150, w: 56 },
                { x: 418, y: 156, w: 62 },
                { x: 620, y: 142, w: 70 },
                { x: 860, y: 150, w: 54 },
                { x: 968, y: 156, w: 64 },
                { x: 1180, y: 138, w: 72 },
                { x: 1400, y: 150, w: 58 },
                { x: 1498, y: 156, w: 64 },
                { x: 1760, y: 140, w: 80 },
                { x: 2040, y: 148, w: 64 },
            ],
            fans: [],
            sparks: [{ x: 720, y: 186, w: 18 }, { x: 1680, y: 186, w: 18 }],
            foes: [
                ['crawler', 310, 188, 240, 400],
                ['camera', 540, 96, 540, 540],
                ['crawler', 780, 188, 700, 940],
                ['turret', 1100, 188, 1100, 1100],
                ['crawler', 1320, 188, 1220, 1480],
                ['camera', 1600, 88, 1600, 1600],
                ['crawler', 1820, 188, 1700, 1980],
                ['turret', 2100, 188, 2100, 2100],
                ['crawler', 2240, 188, 2160, 2340],
            ],
            picks: [
                { x: 640, y: 172, kind: 'spread' },
                { x: 1780, y: 172, kind: 'hp' },
            ],
            checks: [1120],
        },
        {
            name: 'FAN DECK',
            w: 2360,
            sky: ['#081018', '#122030', '#1c3040'],
            floor: '#243848',
            accent: '#4aa0b0',
            goalX: 2240,
            floors: [
                { x0: 0, x1: 368, y: 188 },
                { x0: 394, x1: 768, y: 172 },
                { x0: 794, x1: 1188, y: 188 },
                { x0: 1214, x1: 1688, y: 160 },
                { x0: 1714, x1: 2360, y: 188 },
            ],
            plats: [
                { x: 180, y: 148, w: 50 },
                { x: 348, y: 140, w: 64 },
                { x: 520, y: 128, w: 58 },
                { x: 748, y: 136, w: 64 },
                { x: 980, y: 146, w: 70 },
                { x: 1168, y: 140, w: 64 },
                { x: 1380, y: 118, w: 72 },
                { x: 1668, y: 132, w: 64 },
                { x: 1900, y: 146, w: 60 },
                { x: 2080, y: 136, w: 54 },
            ],
            fans: [
                { x: 560, y: 168, w: 28, h: 20, fx: 70, fy: 0 },
                { x: 1040, y: 184, w: 28, h: 20, fx: -80, fy: 0 },
                { x: 1480, y: 156, w: 28, h: 20, fx: 60, fy: -40 },
            ],
            sparks: [{ x: 900, y: 186, w: 16 }],
            foes: [
                ['drone', 280, 110, 220, 340],
                ['crawler', 500, 172, 430, 720],
                ['drone', 860, 100, 800, 980],
                ['camera', 1120, 84, 1120, 1120],
                ['drone', 1400, 96, 1320, 1560],
                ['roller', 1860, 188, 1760, 2060],
                ['turret', 2140, 188, 2140, 2140],
            ],
            picks: [
                { x: 990, y: 172, kind: 'lance' },
                { x: 1390, y: 144, kind: 'hp' },
            ],
            checks: [900, 1740],
            midboss: { x: 1980, y: 188, trigger: 1760 },
        },
        {
            name: 'CORE ROW',
            w: 2280,
            sky: ['#100814', '#1c1020', '#2a1830'],
            floor: '#2c2438',
            accent: '#c45a48',
            goalX: 2140,
            floors: [
                { x0: 0, x1: 528, y: 188 },
                { x0: 554, x1: 988, y: 188 },
                { x0: 1014, x1: 1488, y: 176 },
                { x0: 1514, x1: 2280, y: 188 },
            ],
            plats: [
                { x: 220, y: 146, w: 54 },
                { x: 508, y: 150, w: 64 },
                { x: 740, y: 136, w: 66 },
                { x: 968, y: 148, w: 64 },
                { x: 1200, y: 132, w: 70 },
                { x: 1468, y: 146, w: 64 },
                { x: 1700, y: 140, w: 60 },
            ],
            fans: [{ x: 1280, y: 172, w: 26, h: 18, fx: 50, fy: 0 }],
            sparks: [{ x: 640, y: 186, w: 18 }, { x: 1100, y: 174, w: 16 }, { x: 1600, y: 186, w: 18 }],
            foes: [
                ['roller', 340, 188, 260, 480],
                ['camera', 700, 80, 700, 700],
                ['drone', 900, 100, 820, 980],
                ['turret', 1180, 176, 1180, 1180],
                ['roller', 1380, 176, 1280, 1460],
                ['drone', 1640, 96, 1560, 1760],
                ['camera', 1860, 84, 1860, 1860],
            ],
            picks: [
                { x: 750, y: 172, kind: 'bounce' },
                { x: 1210, y: 160, kind: 'spread' },
            ],
            checks: [860, 1560],
            finalboss: { x: 2060, y: 150, trigger: 1880 },
        },
    ];

    const player = {
        x: 40, y: 188, vx: 0, vy: 0, face: 1, grounded: true, crouch: false,
        coyote: 0, jumpBuf: 0, jumpCut: true, hp: 3, inv: 0, deadT: 0,
        cool: 0, weapon: 'tester', ammo: 0, aimX: 1, aimY: 0, walk: 0,
    };
    let shots = [];
    let foes = [];
    let bits = [];
    let picks = [];
    let boss = null;
    let arena = 0;
    let checkpoint = 40;
    let stageW = 2480;
    let usedCheck = {};

    const held = name => !!(keys[name] || touch[name]);
    const tapped = name => !!just[name];

    const saveBest = () => {
        if (score > best) {
            best = score;
            try { localStorage.setItem(HI_KEY, String(best)); } catch (e) {}
        }
    };

    const addBits = (x, y, color, n, spd) => {
        for (let i = 0; i < n; i++) {
            bits.push({
                x, y, vx: (Math.random() - 0.5) * spd, vy: (Math.random() - 0.8) * spd,
                life: 0.22 + Math.random() * 0.2, color,
            });
        }
    };

    const bump = (amt) => {
        if (!reducedMotion()) shake = Math.max(shake, amt);
    };

    const floorAt = (x, feet, prevFeet) => {
        const st = STAGES[stageI];
        for (let i = 0; i < st.floors.length; i++) {
            const f = st.floors[i];
            if (x >= f.x0 && x <= f.x1 && feet >= f.y && prevFeet <= f.y + 10) return f.y;
        }
        for (let i = 0; i < st.plats.length; i++) {
            const p = st.plats[i];
            if (x >= p.x && x <= p.x + p.w && feet >= p.y && prevFeet <= p.y + 8) return p.y;
        }
        return null;
    };

    const solidFloorY = x => {
        const st = STAGES[stageI];
        for (let i = 0; i < st.floors.length; i++) {
            const f = st.floors[i];
            if (x >= f.x0 && x <= f.x1) return f.y;
        }
        return 240;
    };

    const resetPlayer = keep => {
        const st = STAGES[stageI];
        player.x = keep ? checkpoint : 40;
        const stand = solidFloorY(player.x);
        player.y = stand > 220 ? 188 : stand;
        player.vx = 0;
        player.vy = 0;
        player.face = 1;
        player.grounded = true;
        player.crouch = false;
        player.coyote = 0;
        player.jumpBuf = 0;
        player.jumpCut = true;
        player.hp = 3;
        player.inv = 1.2;
        player.deadT = 0;
        player.cool = 0;
        if (!keep) {
            player.weapon = 'tester';
            player.ammo = 0;
        }
        player.aimX = 1;
        player.aimY = 0;
        camX = clamp(player.x - 80, 0, Math.max(0, st.w - W));
    };

    const spawnFoes = () => {
        const st = STAGES[stageI];
        foes = st.foes.map(f => ({
            kind: f[0], x: f[1], y: f[2], a: f[3], b: f[4],
            vx: f[0] === 'crawler' || f[0] === 'roller' ? (f[0] === 'roller' ? 36 : 28) : 0,
            vy: 0, hp: f[0] === 'roller' ? 6 : f[0] === 'turret' ? 4 : f[0] === 'camera' ? 3 : 2,
            alive: true, t: Math.random() * 2, tell: 0, flash: 0, face: 1, homeY: f[2],
        }));
        picks = st.picks.map(p => ({ x: p.x, y: p.y, kind: p.kind, taken: false, bob: Math.random() * 6 }));
        shots = [];
        bits = [];
        boss = null;
        arena = 0;
    };

    const loadStage = (i, keepCheck) => {
        stageI = i;
        const st = STAGES[stageI];
        stageW = st.w;
        if (!keepCheck) checkpoint = 40;
        usedCheck = {};
        spawnFoes();
        resetPlayer(keepCheck);
        banner = st.name;
        bannerT = 1.6;
        mode = 'intro';
        introT = 0;
    };

    const startGame = () => {
        score = 0;
        lives = 3;
        continues = 2;
        player.weapon = 'tester';
        player.ammo = 0;
        loadStage(0, false);
        sfx.menu();
    };

    const hurtPlayer = () => {
        if (player.inv > 0 || player.deadT > 0 || mode !== 'play') return;
        player.hp -= 1;
        player.inv = 1.15;
        hurtFlash = 0.18;
        bump(0.16);
        sfx.hurt();
        if (player.hp <= 0) {
            player.deadT = 0.9;
            player.vy = -160;
            sfx.die();
            bump(0.22);
        }
    };

    const killFoe = foe => {
        foe.alive = false;
        score += foe.kind === 'roller' ? 250 : foe.kind === 'turret' ? 200 : 100;
        addBits(foe.x, foe.y - 8, '#f0d060', 8, 90);
        sfx.boom();
        hitstop = 0.045;
        bump(0.12);
        if (Math.random() < 0.18) picks.push({ x: foe.x, y: foe.y - 16, kind: Math.random() < 0.5 ? 'hp' : player.weapon === 'tester' ? 'spread' : player.weapon, taken: false, bob: 0 });
    };

    const firePlayer = () => {
        const w = WEAPONS[player.weapon];
        if (player.cool > 0) return;
        player.cool = w.cool;
        muzzle = 0.06;
        recoil = 0.08;
        player.vx -= player.aimX * w.recoil;
        const ox = player.x + player.aimX * (player.crouch ? 10 : 12);
        const oy = player.y - (player.crouch ? 8 : player.aimY < 0 ? 18 : 12);
        const spawn = (ax, ay) => {
            shots.push({
                x: ox, y: oy, vx: ax * w.speed, vy: ay * w.speed,
                dmg: w.dmg, life: w.life, color: w.color, pierce: !!w.pierce,
                bounce: w.bounce || 0, from: 'p', hit: {},
            });
        };
        if (player.weapon === 'spread') {
            const base = Math.atan2(player.aimY, player.aimX);
            [-0.28, 0, 0.28].forEach(off => spawn(Math.cos(base + off), Math.sin(base + off)));
            sfx.spread();
        } else {
            spawn(player.aimX, player.aimY);
            if (player.weapon === 'lance') sfx.lance();
            else if (player.weapon === 'bounce') sfx.bounce();
            else sfx.fire();
        }
        if (player.weapon !== 'tester') {
            player.ammo -= 1;
            if (player.ammo <= 0) {
                player.weapon = 'tester';
                player.ammo = 0;
            }
        }
    };

    const enemyShot = (x, y, vx, vy) => {
        shots.push({ x, y, vx, vy, dmg: 1, life: 1.6, color: '#ff6a4a', pierce: false, bounce: 0, from: 'e', hit: {} });
    };

    const spawnBoss = kind => {
        if (kind === 'cart') {
            boss = { kind: 'cart', x: 1980, y: 188, vx: 0, hp: 34, max: 34, alive: true, t: 0, tell: 0, flash: 0, phase: 1, open: true, face: -1 };
            banner = 'CART 9';
        } else {
            boss = { kind: 'warden', x: 2080, y: 156, vx: 40, hp: 48, max: 48, alive: true, t: 0, tell: 0, flash: 0, phase: 1, open: true, face: -1 };
            banner = 'HALL WARDEN';
        }
        bannerT = 1.5;
        arena = boss.x - 150;
        checkpoint = arena + 18;
        sfx.tell();
    };

    const hitBoss = dmg => {
        if (!boss || !boss.alive) return;
        if (boss.kind === 'warden' && !boss.open) dmg = Math.max(1, Math.ceil(dmg * 0.34));
        boss.hp -= dmg;
        boss.flash = 0.08;
        hitstop = 0.05;
        bump(0.1);
        sfx.hit();
        addBits(boss.x, boss.y - 10, '#ffffff', 5, 70);
        if (boss.hp <= 0) {
            boss.alive = false;
            score += boss.kind === 'warden' ? 4000 : 2000;
            addBits(boss.x, boss.y - 12, '#f0d060', 18, 140);
            sfx.boom();
            bump(0.24);
            arena = 0;
            if (boss.kind === 'warden') {
                mode = 'ending';
                endT = 0;
                sfx.win();
                saveBest();
            }
        } else if (boss.kind === 'warden') {
            const pct = boss.hp / boss.max;
            boss.phase = pct < 0.34 ? 3 : pct < 0.67 ? 2 : 1;
        }
    };

    const updateAim = () => {
        const left = held('left') || held('a');
        const right = held('right') || held('d');
        const up = held('up') || held('w');
        const down = held('down') || held('s');
        let ax = 0, ay = 0;
        if (left && !right) ax = -1;
        if (right && !left) ax = 1;
        if (up && !down) ay = -1;
        if (down && !up && !player.grounded) ay = 1;
        if (down && !up && player.crouch) ay = 0;
        if (!ax && !ay) { ax = player.face; ay = 0; }
        if (ax && !ay) player.face = ax;
        const len = Math.hypot(ax, ay) || 1;
        player.aimX = ax / len;
        player.aimY = ay / len;
    };

    const updatePlayer = dt => {
        if (player.deadT > 0) {
            player.deadT -= dt;
            player.vy += 520 * dt;
            player.y += player.vy * dt;
            if (player.deadT <= 0) {
                lives -= 1;
                if (lives <= 0) {
                    if (continues > 0) {
                        mode = 'continue';
                        contT = 9;
                    } else {
                        mode = 'over';
                        overT = 0;
                        sfx.lose();
                        saveBest();
                    }
                } else resetPlayer(true);
            }
            return;
        }

        lockOn = held('lock') || held('c');
        const left = held('left') || held('a');
        const right = held('right') || held('d');
        const down = held('down') || held('s');
        player.crouch = player.grounded && down && !held('up') && !held('w');

        if (tapped('jump') || tapped('x') || tapped('k')) player.jumpBuf = 0.13;
        if (held('fire') || held('z') || held('j')) firePlayer();

        updateAim();

        const top = player.crouch ? 0 : 96;
        if (!lockOn && !player.crouch) {
            if (left && !right) player.vx -= 520 * dt;
            else if (right && !left) player.vx += 520 * dt;
            else if (player.grounded) player.vx *= Math.max(0, 1 - 14 * dt);
        } else if (player.grounded) {
            player.vx *= Math.max(0, 1 - 18 * dt);
        }
        player.vx = clamp(player.vx, -top, top);

        if (player.grounded) player.coyote = 0.11;
        else player.coyote = Math.max(0, player.coyote - dt);
        player.jumpBuf = Math.max(0, player.jumpBuf - dt);
        if (player.jumpBuf > 0 && player.coyote > 0) {
            player.vy = -308;
            player.jumpBuf = 0;
            player.coyote = 0;
            player.grounded = false;
            player.jumpCut = false;
            player.crouch = false;
            sfx.jump();
        }
        const jumpHeld = held('jump') || held('x') || held('k');
        if (!jumpHeld && !player.jumpCut && player.vy < 0) {
            player.vy *= 0.46;
            player.jumpCut = true;
        }

        const st = STAGES[stageI];
        st.fans.forEach(f => {
            if (player.x > f.x && player.x < f.x + f.w && player.y > f.y && player.y < f.y + f.h + 28) {
                player.vx += f.fx * dt * 3.2;
                player.vy += f.fy * dt * 3.2;
            }
        });

        player.vy += 820 * dt;
        if (player.vy > 360) player.vy = 360;
        const prevFeet = player.y;
        player.x += player.vx * dt;
        player.y += player.vy * dt;
        const minX = arena ? arena : 12;
        const maxX = arena && boss && boss.alive ? Math.min(stageW - 16, boss.x + 70) : stageW - 12;
        player.x = clamp(player.x, minX, maxX);

        player.grounded = false;
        const fy = floorAt(player.x, player.y, prevFeet);
        if (fy != null && player.vy >= 0) {
            player.y = fy;
            player.vy = 0;
            player.grounded = true;
        }
        if (player.y > 236 && player.deadT <= 0) {
            player.hp = 0;
            player.deadT = 0.85;
            player.vy = -80;
            sfx.die();
            bump(0.18);
        }

        player.walk += Math.abs(player.vx) * dt * 0.08;
        player.cool = Math.max(0, player.cool - dt);
        player.inv = Math.max(0, player.inv - dt);

        st.sparks.forEach(s => {
            if (Math.abs(player.x - s.x) < 10 && Math.abs(player.y - s.y) < 8 && ((blink * 3) | 0) % 2 === 0) hurtPlayer();
        });

        st.checks.forEach((cx, i) => {
            if (!usedCheck[i] && player.x >= cx) {
                usedCheck[i] = true;
                checkpoint = cx;
                banner = 'CHECKPOINT';
                bannerT = 1.1;
                sfx.check();
            }
        });

        picks.forEach(p => {
            if (p.taken) return;
            p.bob += dt * 4;
            if (Math.abs(player.x - p.x) < 12 && Math.abs(player.y - 10 - p.y) < 16) {
                p.taken = true;
                score += 50;
                sfx.pick();
                if (p.kind === 'hp') player.hp = Math.min(3, player.hp + 1);
                else {
                    player.weapon = p.kind;
                    player.ammo = p.kind === 'lance' ? 28 : 46;
                    banner = WEAPONS[p.kind].name;
                    bannerT = 1;
                }
            }
        });

        if (st.midboss && !boss && player.x >= st.midboss.trigger) spawnBoss('cart');
        if (st.finalboss && !boss && player.x >= st.finalboss.trigger) spawnBoss('warden');

        if (player.x >= st.goalX && !(st.midboss && boss && boss.alive) && !(st.finalboss && (!boss || boss.alive))) {
            if (stageI < STAGES.length - 1) {
                mode = 'clear';
                clearT = 0;
                score += 1000;
                sfx.win();
            }
        }
    };

    const updateFoes = dt => {
        foes.forEach(f => {
            if (!f.alive) return;
            f.t += dt;
            f.flash = Math.max(0, f.flash - dt);
            f.tell = Math.max(0, f.tell - dt);
            if (f.kind === 'crawler' || f.kind === 'roller') {
                f.x += f.vx * dt * f.face;
                if (f.x < f.a) { f.x = f.a; f.face = 1; }
                if (f.x > f.b) { f.x = f.b; f.face = -1; }
                f.y = solidFloorY(f.x);
                if (f.kind === 'roller' && Math.abs(player.x - f.x) < 70 && f.tell <= 0 && f.t > 1.4) {
                    f.tell = 0.45;
                    f.t = 0;
                    sfx.tell();
                }
                if (f.kind === 'roller' && f.tell > 0 && f.tell < 0.12) f.vx = 92;
                else if (f.kind === 'roller') f.vx = 36;
            } else if (f.kind === 'drone') {
                f.x = f.a + (Math.sin(f.t * 0.9) * 0.5 + 0.5) * (f.b - f.a);
                f.y = f.homeY + Math.sin(f.t * 2.2) * 10;
                if (f.t > 2.1 && f.tell <= 0) { f.tell = 0.4; f.t = 0; sfx.tell(); }
                if (f.tell > 0 && f.tell < 0.08) {
                    const dx = player.x - f.x, dy = (player.y - 10) - f.y;
                    const len = Math.hypot(dx, dy) || 1;
                    enemyShot(f.x, f.y, dx / len * 90, dy / len * 90);
                }
            } else if (f.kind === 'camera' || f.kind === 'turret') {
                if (f.t > (f.kind === 'camera' ? 1.7 : 1.9) && f.tell <= 0) { f.tell = 0.55; f.t = 0; sfx.tell(); }
                if (f.tell > 0 && f.tell < 0.08) {
                    const dx = player.x - f.x, dy = (player.y - 12) - f.y;
                    const len = Math.hypot(dx, dy) || 1;
                    enemyShot(f.x, f.y + 4, dx / len * 110, dy / len * 110);
                    if (f.kind === 'turret') enemyShot(f.x, f.y + 4, dx / len * 90, dy / len * 90 - 20);
                }
            }
            const hw = f.kind === 'roller' ? 12 : 8;
            const hh = f.kind === 'drone' || f.kind === 'camera' ? 8 : 12;
            if (player.deadT <= 0 && player.inv <= 0
                && Math.abs(player.x - f.x) < hw + 6
                && player.y > f.y - hh - 4 && player.y - (player.crouch ? 10 : 18) < f.y + 4) {
                hurtPlayer();
            }
        });
    };

    const updateBoss = dt => {
        if (!boss || !boss.alive) return;
        boss.t += dt;
        boss.flash = Math.max(0, boss.flash - dt);
        boss.tell = Math.max(0, boss.tell - dt);
        if (boss.kind === 'cart') {
            if (boss.tell <= 0 && boss.t > 1.3) { boss.tell = 0.5; boss.t = 0; sfx.tell(); }
            const charging = boss.tell > 0 && boss.tell < 0.18;
            boss.vx = charging ? 130 * boss.face : 28 * boss.face;
            boss.x += boss.vx * dt;
            const left = arena + 24, right = Math.min(stageW - 30, arena + 250);
            if (boss.x < left) { boss.x = left; boss.face = 1; }
            if (boss.x > right) { boss.x = right; boss.face = -1; }
            boss.y = solidFloorY(boss.x);
            if (charging && Math.random() < 0.08) enemyShot(boss.x, boss.y - 16, boss.face * 40, -80);
            if (player.inv <= 0 && player.deadT <= 0 && Math.abs(player.x - boss.x) < 16 && Math.abs(player.y - boss.y) < 16) hurtPlayer();
        } else {
            const spd = boss.phase === 3 ? 70 : boss.phase === 2 ? 52 : 38;
            boss.x += spd * boss.face * dt;
            const left = arena + 40, right = Math.min(stageW - 36, arena + 250);
            if (boss.x < left) { boss.x = left; boss.face = 1; }
            if (boss.x > right) { boss.x = right; boss.face = -1; }
            const cycle = boss.phase === 3 ? 1.05 : boss.phase === 2 ? 1.3 : 1.55;
            if (boss.t > cycle) {
                boss.t = 0;
                boss.open = true;
                boss.tell = boss.phase === 3 ? 0.95 : 1.2;
                sfx.tell();
                const dx = player.x - boss.x, dy = (player.y - 12) - boss.y;
                const len = Math.hypot(dx, dy) || 1;
                enemyShot(boss.x, boss.y + 8, dx / len * 100, dy / len * 100);
                if (boss.phase >= 2) enemyShot(boss.x - 10, boss.y + 10, -30, 70);
                if (boss.phase >= 2) enemyShot(boss.x + 10, boss.y + 10, 30, 70);
                if (boss.phase === 3) {
                    foes.push({
                        kind: 'drone', x: boss.x, y: 90, a: boss.x - 40, b: boss.x + 40,
                        vx: 0, vy: 0, hp: 2, alive: true, t: 0, tell: 0, flash: 0, face: 1, homeY: 90,
                    });
                }
            }
            if (boss.open && boss.tell <= 0) boss.open = false;
            if (boss.phase >= 2 && ((blink * 2) | 0) % 8 === 0 && Math.abs(player.x - boss.x) < 12 && player.y > 176) hurtPlayer();
            if (player.inv <= 0 && player.deadT <= 0 && Math.abs(player.x - boss.x) < 22 && Math.abs((player.y - 10) - boss.y) < 24) hurtPlayer();
        }
    };

    const updateShots = dt => {
        shots.forEach(s => {
            s.life -= dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            if (s.bounce) {
                const fy = solidFloorY(s.x);
                if (s.y > fy - 2 && s.vy > 0) { s.y = fy - 2; s.vy *= -1; s.bounce -= 1; }
                if (s.y < 28 && s.vy < 0) { s.y = 28; s.vy *= -1; s.bounce -= 1; }
            }
            if (s.from === 'p') {
                foes.forEach(f => {
                    if (!f.alive || s.life <= 0) return;
                    if (s.hit[f.kind + f.a + f.homeY] && s.pierce) return;
                    const hw = f.kind === 'roller' ? 12 : 9;
                    if (Math.abs(s.x - f.x) < hw && Math.abs(s.y - (f.y - 8)) < 12) {
                        if (f.kind === 'roller' && player.weapon !== 'lance' && ((s.vx > 0 && f.face < 0) || (s.vx < 0 && f.face > 0))) {
                            s.life = 0;
                            addBits(s.x, s.y, '#8aa0b8', 3, 40);
                            return;
                        }
                        f.hp -= s.dmg;
                        f.flash = 0.08;
                        s.hit[f.kind + f.a] = true;
                        if (!s.pierce) s.life = 0;
                        sfx.hit();
                        addBits(s.x, s.y, '#ffffff', 4, 60);
                        hitstop = Math.max(hitstop, 0.03);
                        if (f.hp <= 0) killFoe(f);
                    }
                });
                const bw = boss && boss.kind === 'warden' ? 28 : 18;
                const bh = boss && boss.kind === 'warden' ? 26 : 18;
                if (boss && boss.alive && s.life > 0 && Math.abs(s.x - boss.x) < bw && Math.abs(s.y - boss.y) < bh) {
                    hitBoss(s.dmg);
                    if (!s.pierce) s.life = 0;
                }
            } else if (player.deadT <= 0 && player.inv <= 0) {
                const top = player.y - (player.crouch ? 10 : 18);
                if (s.x > player.x - 6 && s.x < player.x + 6 && s.y > top && s.y < player.y) {
                    s.life = 0;
                    hurtPlayer();
                }
            }
        });
        shots = shots.filter(s => s.life > 0 && s.x > camX - 20 && s.x < camX + W + 20 && s.y > 0 && s.y < 240);
        bits.forEach(b => { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 180 * dt; });
        bits = bits.filter(b => b.life > 0);
    };

    const drawJune = () => {
        const x = (player.x - camX) | 0;
        const y = player.y | 0;
        if (player.inv > 0 && ((blink * 16) | 0) % 2 === 0 && player.deadT <= 0) return;
        const flash = hurtFlash > 0;
        const skin = flash ? '#ffffff' : '#f0d0a8';
        const suit = flash ? '#ffffff' : '#2f8a96';
        const vest = flash ? '#ffffff' : '#f0b040';
        const boot = flash ? '#ffffff' : '#1c2434';
        const hair = flash ? '#ffffff' : '#4a2c1c';
        const gun = flash ? '#ffffff' : '#d8e4ee';
        if (player.deadT > 0) {
            rect(x - 10, y - 8, 20, 6, suit);
            rect(x - 4, y - 13, 9, 6, skin);
            rect(x - 5, y - 15, 10, 3, hair);
            return;
        }
        if (player.crouch) {
            rect(x - 7, y - 11, 14, 7, suit);
            rect(x - 6, y - 16, 12, 6, skin);
            rect(x - 6, y - 18, 12, 3, hair);
            rect(x - 7, y - 4, 6, 4, boot);
            rect(x + 1, y - 4, 6, 4, boot);
            rect(x - 2, y - 10, 8, 3, vest);
            rect(x + (player.face > 0 ? 5 : -12), y - 10, 8, 3, gun);
            if (muzzle > 0) rect(x + (player.face > 0 ? 13 : -16), y - 11, 4, 4, '#fff4c0');
            return;
        }
        const step = ((player.walk | 0) % 2) && player.grounded && Math.abs(player.vx) > 8;
        rect(x - 6, y - 20, 12, 11, suit);
        rect(x - 5, y - 26, 10, 7, skin);
        rect(x - 5, y - 29, 10, 4, hair);
        rect(x + (player.face > 0 ? 2 : -4), y - 23, 2, 2, '#1a2030');
        rect(x - 6, y - 12, 12, 4, vest);
        rect(x - 6, y - 8, 5, step ? 6 : 8, boot);
        rect(x + 1, y - 8, 5, step ? 8 : 6, boot);
        const gx = x + player.aimX * 9;
        const gy = y - 14 + player.aimY * 9;
        rect(gx - 2, gy - 2, 9, 4, gun);
        rect(gx + player.aimX * 6, gy + player.aimY * 6, 4, 3, gun);
        if (muzzle > 0) {
            rect(gx + player.aimX * 10 - 1, gy + player.aimY * 10 - 1, 5, 5, '#fff4c0');
            rect(gx + player.aimX * 12, gy + player.aimY * 12, 3, 3, '#ffffff');
        }
    };

    const drawFoe = f => {
        if (!f.alive) return;
        const x = f.x - camX;
        if (x < -20 || x > W + 20) return;
        const flash = f.flash > 0;
        if (f.kind === 'crawler') {
            rect(x - 10, f.y - 8, 20, 8, flash ? '#fff' : '#7aaa48');
            rect(x - 8, f.y - 13, 16, 6, flash ? '#fff' : '#b8d060');
            rect(x - 12, f.y - 3, 4, 3, '#3a4a20');
            rect(x + 8, f.y - 3, 4, 3, '#3a4a20');
            rect(x + (f.face > 0 ? 5 : -8), f.y - 11, 4, 4, '#f0d060');
            rect(x + (f.face > 0 ? 7 : -8), f.y - 10, 2, 2, '#1a2030');
        } else if (f.kind === 'roller') {
            rect(x - 14, f.y - 14, 28, 12, flash ? '#fff' : '#6a7488');
            rect(x + (f.face > 0 ? 8 : -16), f.y - 16, 8, 16, flash ? '#fff' : '#e07038');
            rect(x - 10, f.y - 5, 7, 5, '#1a2030');
            rect(x + 3, f.y - 5, 7, 5, '#1a2030');
            rect(x - 4, f.y - 18, 8, 4, f.tell > 0 ? '#ff6a4a' : '#f0d060');
        } else if (f.kind === 'drone') {
            rect(x - 9, f.y - 6, 18, 10, flash ? '#fff' : '#4aa0c0');
            rect(x - 14, f.y - 3, 6, 3, '#d8e8f0');
            rect(x + 8, f.y - 3, 6, 3, '#d8e8f0');
            rect(x - 3, f.y - 10, 6, 4, f.tell > 0 ? '#ff6a4a' : '#f0d060');
            rect(x - 2, f.y - 2, 4, 4, '#1a3040');
        } else if (f.kind === 'camera') {
            rect(x - 3, f.y + 2, 6, 22, '#4a5870');
            rect(x - 10, f.y - 8, 20, 12, flash ? '#fff' : '#2f3c54');
            rect(x - 5, f.y - 5, 10, 7, f.tell > 0 ? '#ff4a3a' : '#7ce8ff');
            rect(x - 2, f.y - 3, 4, 3, '#ffffff');
        } else if (f.kind === 'turret') {
            rect(x - 10, f.y - 10, 20, 10, flash ? '#fff' : '#5a4a68');
            rect(x - 4, f.y - 18, 8, 10, '#9ab0c4');
            rect(x - 3, f.y - 22, 6, 5, f.tell > 0 ? '#ff6a4a' : '#f0d060');
        }
    };

    const drawBoss = () => {
        if (!boss || !boss.alive) return;
        const x = boss.x - camX;
        const flash = boss.flash > 0;
        if (boss.kind === 'cart') {
            rect(x - 22, boss.y - 20, 44, 18, flash ? '#fff' : '#8a7048');
            rect(x - 16, boss.y - 28, 24, 10, flash ? '#fff' : '#e0b860');
            rect(x - 18, boss.y - 5, 10, 5, '#1a2030');
            rect(x + 8, boss.y - 5, 10, 5, '#1a2030');
            rect(x + (boss.face > 0 ? 14 : -20), boss.y - 18, 8, 8, boss.tell > 0 ? '#ff6a4a' : '#f0d060');
            rect(x - 6, boss.y - 16, 12, 6, '#3a3020');
        } else {
            rect(x - 26, boss.y - 18, 52, 32, flash ? '#fff' : '#4a3c5c');
            rect(x - 18, boss.y - 28, 36, 12, '#6a5a7c');
            rect(x - 10, boss.y - 10, 20, 16, boss.open ? '#ff6a4a' : '#241c2c');
            if (boss.open) rect(x - 6, boss.y - 6, 12, 8, '#fff4c0');
            rect(x - 32, boss.y - 6, 10, 8, '#9ab0c4');
            rect(x + 22, boss.y - 6, 10, 8, '#9ab0c4');
            if (boss.tell > 0) rect(x - 12, boss.y - 34, 24, 4, '#ff6a4a');
        }
        const pct = Math.max(0, boss.hp / boss.max);
        rect(70, 28, 180, 5, '#1a2030');
        rect(70, 28, 180 * pct, 5, '#ff6a4a');
    };

    const drawWorld = () => {
        const st = STAGES[stageI];
        rect(0, 0, W, H, st.sky[0]);
        rect(0, 36, W, 74, st.sky[1]);
        rect(0, 110, W, 90, st.sky[2]);
        rect(0, 188, W, 36, '#05070e');
        for (let i = 0; i < 10; i++) {
            const rx = ((i * 64 - camX * 0.28) % (W + 48) + W + 48) % (W + 48) - 24;
            rect(rx, 44, 30, 100, '#1a2740');
            rect(rx + 2, 46, 26, 96, '#121a2c');
            rect(rx + 5, 54, 8, 5, ((blink * 2 + i) | 0) % 2 ? '#5ec8d0' : '#243044');
            rect(rx + 16, 66, 8, 5, ((blink * 3 + i) | 0) % 2 ? '#e07050' : '#243044');
            rect(rx + 5, 78, 8, 5, ((blink * 2.4 + i) | 0) % 2 ? '#f0d060' : '#243044');
            rect(rx + 16, 90, 8, 5, '#243044');
        }
        st.floors.forEach(f => {
            const x0 = Math.max(f.x0, camX) - camX;
            const x1 = Math.min(f.x1, camX + W) - camX;
            if (x1 <= x0) return;
            rect(x0, f.y, x1 - x0, H - f.y, '#3a465c');
            rect(x0, f.y, x1 - x0, 4, st.accent);
            for (let tx = (f.x0 - (f.x0 % 16)); tx < f.x1; tx += 16) {
                const sx = tx - camX;
                if (sx > -16 && sx < W) {
                    rect(sx + 1, f.y + 6, 13, 10, '#2c3648');
                    rect(sx + 1, f.y + 6, 13, 1, '#4a5870');
                }
            }
        });
        st.plats.forEach(p => {
            const x = p.x - camX;
            if (x < -p.w || x > W) return;
            rect(x, p.y, p.w, 6, '#c5d4e0');
            rect(x, p.y + 6, p.w, 3, '#4a5870');
            rect(x + 3, p.y - 8, 3, 8, '#7a8ca0');
            rect(x + p.w - 6, p.y - 8, 3, 8, '#7a8ca0');
            rect(x + 2, p.y - 10, p.w - 4, 3, '#8aa0b4');
        });
        st.fans.forEach(f => {
            const x = f.x - camX;
            rect(x, f.y, f.w, f.h, '#2a3348');
            const spin = ((blink * 10) | 0) % 2;
            rect(x + 4, f.y + 4, f.w - 8, 3, spin ? '#7ce8ff' : '#3d7a88');
            rect(x + 10, f.y + 8, 6, 8, spin ? '#3d7a88' : '#7ce8ff');
        });
        st.sparks.forEach(s => {
            const x = s.x - camX;
            if (((blink * 4) | 0) % 2 === 0) {
                rect(x - 4, s.y - 10, 8, 10, '#f0d060');
                rect(x - 2, s.y - 14, 4, 4, '#ffffff');
            } else rect(x - 3, s.y - 4, 6, 4, '#5a4030');
        });
        const gx = st.goalX - camX;
        if (gx > -20 && gx < W + 20 && stageI < 2) {
            rect(gx, 148, 16, 40, '#3d7a88');
            rect(gx + 3, 154, 10, 28, '#7ce8ff');
        }
    };

    const drawHud = () => {
        rect(0, 0, W, 18, '#070b16');
        drawText('HP', 6, 6, '#9eb0c8', 1);
        for (let i = 0; i < 3; i++) rect(22 + i * 8, 6, 6, 6, i < player.hp ? '#ff6a4a' : '#2a3348');
        drawText('LIFE ' + lives, 50, 6, '#d8e4f0', 1);
        drawText(WEAPONS[player.weapon].name, 92, 6, '#f0d060', 1);
        if (player.weapon !== 'tester') drawText(String(player.ammo), 142, 6, '#ffffff', 1);
        const sc = String(score);
        drawText(sc, W - textW(sc, 1) - 6, 6, '#ffffff', 1);
        if (bannerT > 0) {
            const tw = textW(banner, 1);
            rect((W - tw) / 2 - 6, 40, tw + 12, 12, '#070b16');
            drawText(banner, (W - tw) / 2, 43, '#f0d060', 1);
        }
        if (lockOn) drawText('LOCK', 6, 200, '#7ce8ff', 1);
    };

    const drawTitle = () => {
        rect(0, 0, W, H, '#070b16');
        for (let i = 0; i < 10; i++) rect(16 + i * 30, 28, 18, 70, '#10182c');
        drawText('COLD AISLE', (W - textW('COLD AISLE', 2)) / 2, 48, '#7ce8ff', 2);
        drawText('16-BIT RUN AND GUN', (W - textW('16-BIT RUN AND GUN', 1)) / 2, 72, '#9eb0c8', 1);
        drawText('JUNE PELL  HALL 4', (W - textW('JUNE PELL  HALL 4', 1)) / 2, 96, '#f0d060', 1);
        drawText('PRESS START', (W - textW('PRESS START', 1)) / 2, 124, ((blink * 2) | 0) % 2 === 0 ? '#ffffff' : '#7ce8ff', 1);
        drawText('ARROWS MOVE  Z FIRE  X JUMP', (W - textW('ARROWS MOVE  Z FIRE  X JUMP', 1)) / 2, 150, '#9eb0c8', 1);
        drawText('C LOCK  DOWN CROUCH  P PAUSE', (W - textW('C LOCK  DOWN CROUCH  P PAUSE', 1)) / 2, 164, '#9eb0c8', 1);
        drawText('BEST ' + best, (W - textW('BEST ' + best, 1)) / 2, 188, '#7ce8ff', 1);
        drawText('ORIGINAL GAME', (W - textW('ORIGINAL GAME', 1)) / 2, 206, '#5a6878', 1);
    };

    const drawPlay = () => {
        ctx.save();
        if (shake > 0 && !reducedMotion()) ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
        drawWorld();
        picks.forEach(p => {
            if (p.taken) return;
            const x = p.x - camX;
            const y = p.y + Math.sin(p.bob) * 2;
            const col = p.kind === 'hp' ? '#ff6a4a' : p.kind === 'lance' ? '#7ce8ff' : p.kind === 'bounce' ? '#e070ff' : '#ff8a4a';
            rect(x - 5, y - 5, 10, 10, col);
            rect(x - 3, y - 3, 6, 6, '#070b16');
        });
        foes.forEach(drawFoe);
        drawBoss();
        shots.forEach(s => rect(s.x - camX - 1, s.y - 1, s.pierce ? 6 : 3, 3, s.color));
        bits.forEach(b => rect(b.x - camX, b.y, 2, 2, b.color));
        drawJune();
        ctx.restore();
        drawHud();
        if (paused) {
            rect(0, 0, W, H, 'rgba(4,8,16,0.55)');
            drawText('PAUSED', (W - textW('PAUSED', 2)) / 2, 100, '#ffffff', 2);
        }
        if (hurtFlash > 0) rect(0, 0, W, H, 'rgba(255,80,60,0.18)');
    };

    const draw = () => {
        if (mode === 'title') drawTitle();
        else if (mode === 'over') {
            drawPlay();
            rect(40, 70, 240, 80, '#070b16');
            drawText('GAME OVER', (W - textW('GAME OVER', 2)) / 2, 86, '#ff6a4a', 2);
            drawText('SCORE ' + score, (W - textW('SCORE ' + score, 1)) / 2, 114, '#ffffff', 1);
            if (overT > 0.8 && ((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', (W - textW('START FOR TITLE', 1)) / 2, 132, '#9eb0c8', 1);
        } else if (mode === 'continue') {
            drawPlay();
            rect(50, 74, 220, 70, '#070b16');
            drawText('CONTINUE ' + Math.ceil(contT), (W - textW('CONTINUE ' + Math.ceil(contT), 1)) / 2, 90, '#f0d060', 1);
            drawText('LEFT ' + continues, (W - textW('LEFT ' + continues, 1)) / 2, 108, '#ffffff', 1);
            drawText('START TO KEEP GOING', (W - textW('START TO KEEP GOING', 1)) / 2, 124, '#9eb0c8', 1);
        } else if (mode === 'clear') {
            drawPlay();
            rect(40, 78, 240, 60, '#070b16');
            drawText('STAGE CLEAR', (W - textW('STAGE CLEAR', 2)) / 2, 92, '#7ce8ff', 2);
            drawText(STAGES[stageI].name, (W - textW(STAGES[stageI].name, 1)) / 2, 118, '#f0d060', 1);
        } else if (mode === 'ending') {
            rect(0, 0, W, H, '#070b16');
            drawText('HALL 4 IS STABLE', (W - textW('HALL 4 IS STABLE', 1)) / 2, 56, '#7ce8ff', 1);
            drawText('JUNE CLOCKS OUT', (W - textW('JUNE CLOCKS OUT', 1)) / 2, 78, '#f0d060', 1);
            drawText('THE FANS KEEP TIME', (W - textW('THE FANS KEEP TIME', 1)) / 2, 100, '#9eb0c8', 1);
            drawText('SCORE ' + score, (W - textW('SCORE ' + score, 1)) / 2, 128, '#ffffff', 1);
            drawText('BEST ' + best, (W - textW('BEST ' + best, 1)) / 2, 144, '#7ce8ff', 1);
            if (endT > 1.2 && ((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', (W - textW('START FOR TITLE', 1)) / 2, 180, '#ffffff', 1);
        } else drawPlay();
    };

    const pressStart = () => {
        if (mode === 'title') startGame();
        else if (mode === 'continue') {
            continues -= 1;
            lives = 3;
            resetPlayer(true);
            mode = 'play';
            sfx.menu();
        } else if (mode === 'over' && overT > 0.8) {
            mode = 'title';
            sfx.menu();
        } else if (mode === 'ending' && endT > 1.2) {
            mode = 'title';
            sfx.menu();
        } else if (mode === 'play') {
            paused = !paused;
            sfx.pause();
        }
    };

    const update = dt => {
        blink += dt;
        bannerT = Math.max(0, bannerT - dt);
        shake = Math.max(0, shake - dt);
        muzzle = Math.max(0, muzzle - dt);
        recoil = Math.max(0, recoil - dt);
        hurtFlash = Math.max(0, hurtFlash - dt);
        tickMusic(dt);
        if (tapped('enter')) pressStart();
        if ((tapped('p') || tapped('escape')) && mode === 'play') {
            paused = !paused;
            sfx.pause();
        }
        if (mode === 'intro') {
            introT += dt;
            camX = clamp(player.x - 80, 0, Math.max(0, stageW - W));
            if (introT > 1.1) mode = 'play';
        } else if (mode === 'play' && !paused) {
            if (hitstop > 0) hitstop -= dt;
            else {
                updatePlayer(dt);
                updateFoes(dt);
                updateBoss(dt);
                updateShots(dt);
            }
            const target = clamp(player.x - 90, 0, Math.max(0, stageW - W));
            camX += (target - camX) * Math.min(1, 8 * dt);
        } else if (mode === 'clear') {
            clearT += dt;
            if (clearT > 2) {
                lives = 3;
                loadStage(stageI + 1, false);
            }
        } else if (mode === 'continue') {
            contT -= dt;
            if (contT <= 0) {
                mode = 'over';
                overT = 0;
                sfx.lose();
                saveBest();
            }
        } else if (mode === 'over') overT += dt;
        else if (mode === 'ending') endT += dt;
        consumeJust();
    };

    const step = now => {
        if (!active) return;
        const t = now / 1000;
        const dt = Math.min(0.033, last ? t - last : 0.016);
        last = t;
        update(dt);
        draw();
        raf = requestAnimationFrame(step);
    };

    const fitCanvas = () => {
        const narrow = window.innerWidth <= 960;
        const landscape = narrow && window.innerWidth > window.innerHeight;
        const top = landscape ? 58 : narrow ? 120 : 188;
        const bottom = landscape ? 16 : narrow ? 168 : 16;
        const side = landscape ? 156 : narrow ? 8 : 24;
        const availW = Math.max(160, window.innerWidth - side);
        const availH = Math.max(120, window.innerHeight - top - bottom);
        let scale = Math.min(availW / W, availH / H);
        if (!narrow) scale = Math.max(1, Math.floor(scale) || 1);
        else scale = Math.max(0.85, scale);
        canvas.style.position = 'absolute';
        canvas.style.left = '50%';
        canvas.style.top = top + 'px';
        canvas.style.transform = 'translateX(-50%)';
        canvas.style.setProperty('width', Math.round(W * scale) + 'px', 'important');
        canvas.style.setProperty('height', Math.round(H * scale) + 'px', 'important');
    };

    const consumeJust = () => { Object.keys(just).forEach(k => { just[k] = false; }); };

    const setKey = (k, down) => {
        const key = k.toLowerCase();
        if (down) {
            if (!keys[key]) just[key] = true;
            keys[key] = true;
        } else keys[key] = false;
    };

    window.addEventListener('keydown', e => {
        if (!active) return;
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', enter: 'enter', escape: 'escape' };
        const name = map[k] || k;
        const watch = ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'c', 'j', 'k', 'enter', 'escape', 'p', 'jump', 'fire', 'lock'];
        if (watch.includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z' || name === 'j') setKey('fire', true);
            if (name === 'x' || name === 'k') setKey('jump', true);
            if (name === 'c') setKey('lock', true);
            e.preventDefault();
        }
    });
    window.addEventListener('keyup', e => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', enter: 'enter', escape: 'escape' };
        const name = map[k] || k;
        setKey(name, false);
        if (name === 'z' || name === 'j') setKey('fire', false);
        if (name === 'x' || name === 'k') setKey('jump', false);
        if (name === 'c') setKey('lock', false);
    });

    const holdBtn = (id, name) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const down = e => {
            e.preventDefault();
            try { btn.setPointerCapture(e.pointerId); } catch (err) {}
            touch[name] = true;
            just[name] = true;
        };
        const up = () => { touch[name] = false; };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
    };
    holdBtn('ca-up', 'up');
    holdBtn('ca-down', 'down');
    holdBtn('ca-left', 'left');
    holdBtn('ca-right', 'right');
    holdBtn('ca-jump', 'jump');
    holdBtn('ca-fire', 'fire');
    holdBtn('ca-lock', 'lock');
    const startBtn = document.getElementById('ca-start');
    if (startBtn) startBtn.addEventListener('pointerdown', e => { e.preventDefault(); just.enter = true; });

    window.addEventListener('resize', fitCanvas);

    const clearInput = () => {
        Object.keys(keys).forEach(k => { keys[k] = false; });
        Object.keys(touch).forEach(k => { touch[k] = false; });
        consumeJust();
    };

    const api = {
        setActive(on) {
            active = !!on;
            canvas.classList.toggle('hidden', !active);
            const stage = document.getElementById('coldaisle-stage');
            if (stage) stage.classList.toggle('hidden', !active);
            if (active) {
                mode = 'title';
                paused = false;
                last = 0;
                clearInput();
                fitCanvas();
                cancelAnimationFrame(raf);
                raf = requestAnimationFrame(step);
            } else {
                cancelAnimationFrame(raf);
                raf = 0;
                paused = false;
                clearInput();
                hush();
            }
        },
        isActive: () => active,
        debug: () => ({
            mode, paused, stage: stageI, stageName: STAGES[stageI] && STAGES[stageI].name,
            x: player.x, y: player.y, vx: player.vx, vy: player.vy, hp: player.hp, lives, continues,
            weapon: player.weapon, ammo: player.ammo, score, best, checkpoint, grounded: player.grounded,
            camX, lock: lockOn, goalX: STAGES[stageI] && STAGES[stageI].goalX, stageW,
            foes: foes.filter(f => f.alive).map(f => ({ kind: f.kind, x: f.x, y: f.y, hp: f.hp })),
            boss: boss && boss.alive ? { kind: boss.kind, x: boss.x, y: boss.y, hp: boss.hp, phase: boss.phase, open: boss.open } : null,
            picks: picks.filter(p => !p.taken).map(p => ({ kind: p.kind, x: p.x, y: p.y })),
        }),
    };
    window.AlanColdAisle = api;
})();
