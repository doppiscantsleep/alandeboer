/* SQUALL LINE — an original 16-bit flying shooter for alandeboer.computer.
   Crop-duster pilot Mara Quill flies the patched-up Kestrel from farm country
   into a runaway storm front of weather machines.
   Pixel art, chiptune, stages, and machines written for this site.
   No ripped assets, no borrowed characters, no real companies. */
(() => {
    const W = 320, H = 224;
    const HI_KEY = 'squallline-best';
    const canvas = document.getElementById('squallline-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { up: false, down: false, left: false, right: false, fire: false, bomb: false, swap: false };

    let active = false;
    let raf = 0;
    let last = 0;
    let mode = 'title';
    let blink = 0;
    let paused = false;
    let shake = 0;
    let banner = '';
    let bannerT = 0;
    let score = 0;
    let best = 0;
    let lives = 3;
    let continues = 2;
    let stageI = 0;
    let scroll = 0;
    let checkScroll = 0;
    let introT = 0;
    let clearT = 0;
    let overT = 0;
    let contT = 0;
    let endT = 0;
    let diff = 1;
    let chain = 0;
    let chainT = 0;
    let grazeFlash = 0;
    let bombFlash = 0;
    let hurtFlash = 0;
    let waveI = 0;
    let midDone = false;
    let bossOn = false;
    let scrollLock = false;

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
        fire: () => { tone(720, 0.04, 'square', 0.07, 280); },
        fan: () => { tone(380, 0.06, 'sawtooth', 0.07, 160); noiseBurst(0.03, 0.04, 900); },
        lance: () => tone(980, 0.08, 'square', 0.08, 220),
        hit: () => { tone(190, 0.05, 'square', 0.09, 90); noiseBurst(0.03, 0.06, 500); },
        boom: () => { tone(90, 0.2, 'sawtooth', 0.13, 40); noiseBurst(0.14, 0.11, 180); },
        bomb: () => { tone(70, 0.35, 'sawtooth', 0.16, 30); noiseBurst(0.28, 0.14, 120); },
        hurt: () => { tone(140, 0.16, 'square', 0.14, 60); noiseBurst(0.08, 0.1, 280); },
        pick: () => { tone(660, 0.08, 'square', 0.1); tone(990, 0.12, 'square', 0.08); },
        graze: () => tone(1200, 0.03, 'square', 0.04, 1600),
        pause: () => tone(280, 0.08, 'triangle', 0.09, 200),
        win: () => { tone(392, 0.12, 'square', 0.1); tone(523, 0.14, 'square', 0.09); tone(659, 0.2, 'triangle', 0.08); },
        lose: () => tone(150, 0.32, 'sawtooth', 0.1, 70),
        swap: () => tone(440, 0.06, 'triangle', 0.08, 660),
        check: () => { tone(480, 0.08, 'square', 0.09); tone(720, 0.12, 'square', 0.08); },
    };

    const MUSIC = {
        title: [196, 247, 294, 330, 294, 247, 220, 196, 175, 196, 247, 294, 330, 392, 330, 247],
        wheat: [220, 262, 330, 392, 330, 262, 247, 220, 196, 220, 262, 330, 349, 330, 262, 220],
        hail: [165, 196, 233, 262, 233, 196, 175, 165, 147, 165, 196, 233, 262, 294, 262, 196],
        mill: [147, 175, 196, 233, 262, 233, 196, 175, 131, 147, 175, 196, 220, 196, 175, 147],
        boss: [110, 131, 147, 165, 175, 165, 147, 131, 98, 110, 131, 147, 165, 196, 165, 131],
        end: [262, 330, 392, 523, 494, 392, 330, 392, 440, 523, 587, 523, 494, 440, 392, 330],
    };

    const tickMusic = dt => {
        if (!soundOn() || !active) { hush(); return; }
        if (paused) { audio.musicTimer = 0; return; }
        if (mode !== 'title' && mode !== 'play' && mode !== 'intro' && mode !== 'clear' && mode !== 'ending') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        const fighting = bossOn && boss && boss.alive;
        const bank = mode === 'title' ? MUSIC.title
            : mode === 'ending' ? MUSIC.end
            : fighting ? MUSIC.boss
            : stageI === 1 ? MUSIC.hail
            : stageI === 2 ? MUSIC.mill
            : MUSIC.wheat;
        audio.musicTimer = mode === 'title' ? 0.2 : fighting ? 0.1 : 0.13;
        const i = audio.musicStep++;
        tone(bank[i % bank.length], 0.12, 'square', mode === 'title' ? 0.05 : 0.034);
        if (i % 2 === 0) tone(bank[i % bank.length] / 2, 0.16, 'triangle', 0.036);
        if (i % 4 === 0) noiseBurst(0.016, 0.015, 1400);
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

    const WEAPONS = ['hopper', 'fan', 'lance'];
    const WPN_NAME = { hopper: 'HOPPER', fan: 'FAN', lance: 'LANCE' };

    const STAGES = [
        {
            name: 'WHEAT RUN',
            len: 2680,
            speed: 18,
            sky: ['#6aa0d8', '#8eb8e0', '#c8d8a0'],
            ground: '#c4a04a',
            dirt: '#8a6a28',
            accent: '#3d7a28',
            waves: [
                { at: 80, kind: 'drone', n: 4, y: 48, gap: 18 },
                { at: 220, kind: 'crow', n: 3, y: 90, gap: 22 },
                { at: 380, kind: 'drone', n: 5, y: 140, gap: 16 },
                { at: 520, kind: 'turret', n: 2, y: 0, gap: 40 },
                { at: 700, kind: 'carrier', n: 1, y: 70, gap: 0, drop: 'fan' },
                { at: 860, kind: 'crow', n: 4, y: 60, gap: 20 },
                { at: 1040, kind: 'drone', n: 6, y: 110, gap: 14 },
                { at: 1220, kind: 'turret', n: 3, y: 0, gap: 36 },
                { at: 1480, kind: 'mid', n: 1, y: 100, gap: 0 },
                { at: 1680, kind: 'drone', n: 5, y: 50, gap: 16 },
                { at: 1860, kind: 'carrier', n: 1, y: 120, gap: 0, drop: 'lance' },
                { at: 2040, kind: 'crow', n: 5, y: 80, gap: 18 },
                { at: 2240, kind: 'drone', n: 6, y: 150, gap: 14 },
                { at: 2480, kind: 'boss', n: 1, y: 96, gap: 0 },
            ],
            silos: [300, 640, 980, 1600, 2100],
        },
        {
            name: 'HAIL BELT',
            len: 2860,
            speed: 19,
            sky: ['#2a3458', '#3a4870', '#5a6888'],
            ground: '#4a5870',
            dirt: '#2a3448',
            accent: '#8ab0d0',
            waves: [
                { at: 90, kind: 'spinner', n: 3, y: 50, gap: 28 },
                { at: 260, kind: 'drone', n: 5, y: 120, gap: 16 },
                { at: 430, kind: 'crow', n: 4, y: 70, gap: 20 },
                { at: 600, kind: 'turret', n: 3, y: 0, gap: 34 },
                { at: 780, kind: 'carrier', n: 1, y: 88, gap: 0, drop: 'power' },
                { at: 960, kind: 'spinner', n: 4, y: 140, gap: 22 },
                { at: 1140, kind: 'drone', n: 6, y: 60, gap: 14 },
                { at: 1340, kind: 'mid', n: 1, y: 100, gap: 0 },
                { at: 1560, kind: 'crow', n: 5, y: 100, gap: 18 },
                { at: 1760, kind: 'carrier', n: 1, y: 64, gap: 0, drop: 'bomb' },
                { at: 1960, kind: 'spinner', n: 5, y: 80, gap: 18 },
                { at: 2180, kind: 'turret', n: 3, y: 0, gap: 32 },
                { at: 2400, kind: 'drone', n: 6, y: 130, gap: 14 },
                { at: 2660, kind: 'boss', n: 1, y: 96, gap: 0 },
            ],
            silos: [],
            mills: [340, 720, 1100, 1680, 2280],
        },
        {
            name: 'SKY MILL',
            len: 2740,
            speed: 18,
            sky: ['#1a1830', '#2a2448', '#3a3060'],
            ground: '#2a2438',
            dirt: '#1a1428',
            accent: '#e0a040',
            waves: [
                { at: 80, kind: 'drone', n: 5, y: 56, gap: 16 },
                { at: 240, kind: 'spinner', n: 4, y: 130, gap: 20 },
                { at: 420, kind: 'crow', n: 4, y: 80, gap: 18 },
                { at: 600, kind: 'turret', n: 3, y: 0, gap: 30 },
                { at: 780, kind: 'carrier', n: 1, y: 100, gap: 0, drop: 'power' },
                { at: 980, kind: 'drone', n: 6, y: 70, gap: 14 },
                { at: 1180, kind: 'mid', n: 1, y: 100, gap: 0 },
                { at: 1400, kind: 'spinner', n: 5, y: 50, gap: 18 },
                { at: 1600, kind: 'crow', n: 5, y: 140, gap: 16 },
                { at: 1820, kind: 'carrier', n: 1, y: 72, gap: 0, drop: 'bomb' },
                { at: 2020, kind: 'turret', n: 4, y: 0, gap: 28 },
                { at: 2240, kind: 'drone', n: 7, y: 100, gap: 12 },
                { at: 2520, kind: 'boss', n: 1, y: 96, gap: 0 },
            ],
            silos: [],
            gears: [280, 640, 1040, 1540, 2100],
        },
    ];

    const foes = [];
    const shots = [];
    const eShots = [];
    const bits = [];
    const picks = [];
    const hazards = [];
    let boss = null;

    const player = {
        x: 48, y: 112, vx: 0, vy: 0, bank: 0, prop: 0,
        weapon: 'hopper', power: 1, owned: { hopper: true, fan: false, lance: false },
        bombs: 2, cool: 0, inv: 0, deadT: 0, alive: true, muzzle: 0,
    };

    const poolTake = (arr, make) => {
        for (let i = 0; i < arr.length; i++) if (!arr[i].alive) return arr[i];
        const o = make();
        arr.push(o);
        return o;
    };

    const spawnShot = (x, y, vx, vy, dmg, pierce, color, w, h) => {
        const s = poolTake(shots, () => ({ alive: false }));
        s.alive = true; s.x = x; s.y = y; s.vx = vx; s.vy = vy;
        s.dmg = dmg; s.pierce = !!pierce; s.color = color; s.w = w || 8; s.h = h || 3; s.life = 1.1;
        return s;
    };
    const spawnEShot = (x, y, vx, vy, r) => {
        const s = poolTake(eShots, () => ({ alive: false }));
        s.alive = true; s.x = x; s.y = y; s.vx = vx; s.vy = vy; s.r = r || 3; s.grazed = false; s.life = 4;
        return s;
    };
    const spawnBit = (x, y, vx, vy, life, color, size) => {
        const b = poolTake(bits, () => ({ alive: false }));
        b.alive = true; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.life = life; b.max = life; b.color = color; b.size = size || 2;
    };
    const burst = (x, y, n, color) => {
        const count = reducedMotion() ? Math.min(6, n) : n;
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 30 + Math.random() * 90;
            spawnBit(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.28 + Math.random() * 0.3, color, 1 + (Math.random() * 2 | 0));
        }
    };

    const saveBest = () => {
        if (score > best) {
            best = score;
            try { localStorage.setItem(HI_KEY, String(best)); } catch (e) {}
        }
    };

    const addScore = n => {
        const mul = 1 + Math.min(8, chain);
        score += n * mul;
        if (score > best) best = score;
    };

    const held = name => !!(keys[name] || touch[name]
        || (name === 'up' && keys.w) || (name === 'down' && keys.s)
        || (name === 'left' && keys.a) || (name === 'right' && keys.d)
        || (name === 'fire' && (keys.z || keys.j))
        || (name === 'bomb' && (keys.x || keys.k))
        || (name === 'swap' && keys.c));
    const tapped = name => !!(just[name]
        || (name === 'up' && just.w) || (name === 'down' && just.s)
        || (name === 'left' && just.a) || (name === 'right' && just.d)
        || (name === 'fire' && (just.z || just.j))
        || (name === 'bomb' && (just.x || just.k))
        || (name === 'swap' && just.c)
        || (name === 'enter' && just.enter));

    const resetPlayer = keep => {
        player.x = 48;
        player.y = 112;
        player.vx = 0;
        player.vy = 0;
        player.bank = 0;
        player.cool = 0;
        player.inv = 1.8;
        player.deadT = 0;
        player.alive = true;
        player.muzzle = 0;
        player.bombs = Math.max(player.bombs, 2);
        if (!keep) {
            player.weapon = 'hopper';
            player.power = 1;
            player.owned = { hopper: true, fan: false, lance: false };
            player.bombs = 2;
        } else {
            player.power = Math.max(1, player.power);
            if (!player.owned[player.weapon]) player.weapon = 'hopper';
        }
    };

    const clearField = () => {
        foes.length = 0;
        shots.forEach(s => { s.alive = false; });
        eShots.forEach(s => { s.alive = false; });
        bits.forEach(b => { b.alive = false; });
        picks.length = 0;
        hazards.length = 0;
        boss = null;
        bossOn = false;
        scrollLock = false;
        waveI = 0;
        midDone = false;
    };

    const loadStage = (i, fromCheck, keepGear) => {
        stageI = i;
        const st = STAGES[stageI];
        if (!fromCheck) {
            scroll = 0;
            checkScroll = 0;
        } else scroll = checkScroll;
        clearField();
        while (waveI < st.waves.length && st.waves[waveI].at < scroll - 20) waveI++;
        resetPlayer(!!(fromCheck || keepGear));
        banner = st.name;
        bannerT = 1.6;
        mode = 'intro';
        introT = 0;
        spawnTerrain();
    };

    const spawnTerrain = () => {
        const st = STAGES[stageI];
        (st.silos || []).forEach(x => hazards.push({ kind: 'silo', x, y: 168, w: 18, h: 40, alive: true }));
        (st.mills || []).forEach((x, i) => hazards.push({ kind: 'mill', x, y: 40 + (i % 3) * 36, w: 16, h: 16, t: i, alive: true }));
        (st.gears || []).forEach((x, i) => hazards.push({ kind: 'gear', x, y: 50 + (i % 2) * 80, w: 22, h: 22, t: i * 0.7, alive: true }));
    };

    const startGame = () => {
        score = 0;
        lives = 3;
        continues = 2;
        chain = 0;
        player.weapon = 'hopper';
        player.power = 1;
        player.owned = { hopper: true, fan: false, lance: false };
        player.bombs = 2;
        loadStage(0, false);
        sfx.menu();
    };

    const foeHp = kind => {
        const hard = diff ? 1 : 0;
        if (kind === 'drone') return 2 + hard;
        if (kind === 'crow') return 2 + hard;
        if (kind === 'turret') return 5 + hard * 2;
        if (kind === 'spinner') return 4 + hard;
        if (kind === 'carrier') return 8 + hard * 2;
        if (kind === 'mid') return 36 + hard * 12;
        return 3;
    };

    const spawnFoe = (kind, x, y, drop) => {
        foes.push({
            kind, x, y, homeY: y, vx: kind === 'crow' ? -46 : kind === 'drone' ? -28 : 0,
            vy: 0, hp: foeHp(kind), max: foeHp(kind), alive: true, t: Math.random() * 4,
            flash: 0, fire: 0.6 + Math.random() * 0.8, drop: drop || '',
            w: kind === 'carrier' || kind === 'mid' ? 28 : kind === 'turret' ? 18 : 16,
            h: kind === 'carrier' || kind === 'mid' ? 16 : kind === 'turret' ? 16 : 10,
            phase: 0, open: true,
        });
    };

    const spawnWave = wave => {
        if (wave.kind === 'mid' || wave.kind === 'boss') {
            scrollLock = true;
            bossOn = true;
            const hp = wave.kind === 'mid'
                ? (diff ? 70 : 52)
                : stageI === 2 ? (diff ? 160 : 120) : (diff ? 100 : 76);
            boss = {
                kind: wave.kind === 'mid' ? (stageI === 0 ? 'combine' : stageI === 1 ? 'hailer' : 'coil')
                    : (stageI === 0 ? 'siloCrane' : stageI === 1 ? 'hailMill' : 'skyEngine'),
                x: W + 20, y: 96, hp, max: hp, alive: true, t: 0, flash: 0, fire: 0.8,
                phase: 1, w: wave.kind === 'mid' ? 44 : 58, h: wave.kind === 'mid' ? 26 : 40,
                enter: 1, mid: wave.kind === 'mid',
            };
            banner = wave.kind === 'mid' ? 'MID BOSS' : 'BOSS';
            bannerT = 1.4;
            return;
        }
        const n = diff ? wave.n : Math.max(1, wave.n - 1);
        for (let i = 0; i < n; i++) {
            const y = wave.kind === 'turret' ? 176 : clamp(wave.y + ((i % 2) ? wave.gap : -wave.gap * 0.3), 28, 168);
            spawnFoe(wave.kind, W + 16 + i * 18, y, i === 0 ? wave.drop : '');
        }
    };

    const bulletSpeed = () => (diff ? 78 : 58);
    const fireRate = () => (diff ? 0.85 : 1.15);

    const aimShot = (x, y, spd) => {
        const dx = player.x - x, dy = player.y - y;
        const L = Math.hypot(dx, dy) || 1;
        spawnEShot(x, y, dx / L * spd, dy / L * spd, 3);
    };

    const killFoe = foe => {
        foe.alive = false;
        chain += 1;
        chainT = 1.35;
        addScore(foe.kind === 'carrier' ? 400 : foe.kind === 'turret' ? 250 : 100);
        burst(foe.x, foe.y, 12, '#f0d060');
        burst(foe.x, foe.y, 8, '#ff8a4a');
        sfx.boom();
        if (!reducedMotion()) shake = Math.max(shake, 0.08);
        if (foe.drop) picks.push({ x: foe.x, y: foe.y, kind: foe.drop, taken: false, bob: 0 });
        else if (Math.random() < 0.12) picks.push({ x: foe.x, y: foe.y, kind: Math.random() < 0.5 ? 'power' : 'bomb', taken: false, bob: 0 });
    };

    const hurtPlayer = () => {
        if (!player.alive || player.inv > 0 || player.deadT > 0 || mode !== 'play') return;
        player.deadT = 0.85;
        player.alive = false;
        chain = 0;
        hurtFlash = 0.2;
        burst(player.x, player.y, 18, '#ffe080');
        burst(player.x, player.y, 10, '#ff6040');
        sfx.hurt();
        if (!reducedMotion()) shake = 0.22;
        saveBest();
    };

    const afterDeath = () => {
        lives -= 1;
        player.power = Math.max(1, player.power - 1);
        player.bombs = 2;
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
        } else {
            resetPlayer(true);
            eShots.forEach(s => { s.alive = false; });
        }
    };

    const doBomb = () => {
        if (player.bombs <= 0 || !player.alive) return;
        player.bombs -= 1;
        bombFlash = 0.28;
        player.inv = Math.max(player.inv, 0.6);
        eShots.forEach(s => {
            if (!s.alive) return;
            s.alive = false;
            spawnBit(s.x, s.y, 0, 0, 0.2, '#fff0a0', 2);
            addScore(10);
        });
        foes.forEach(f => {
            if (!f.alive) return;
            f.hp -= 6;
            f.flash = 0.12;
            if (f.hp <= 0) killFoe(f);
        });
        if (boss && boss.alive) {
            boss.hp -= 10;
            boss.flash = 0.14;
        }
        sfx.bomb();
        if (!reducedMotion()) shake = 0.28;
    };

    const fireWeapon = () => {
        const p = player.power;
        player.muzzle = 0.06;
        if (player.weapon === 'hopper') {
            const n = p === 1 ? 2 : p === 2 ? 3 : 4;
            for (let i = 0; i < n; i++) {
                const oy = (i - (n - 1) / 2) * 3;
                spawnShot(player.x + 10, player.y + oy, 260, 0, 1, false, '#f0d060', 7, 2);
            }
            player.cool = 0.1;
            sfx.fire();
        } else if (player.weapon === 'fan') {
            const spread = p === 1 ? [-0.28, 0, 0.28] : p === 2 ? [-0.42, -0.18, 0, 0.18, 0.42] : [-0.55, -0.32, -0.12, 0.12, 0.32, 0.55];
            spread.forEach(a => spawnShot(player.x + 8, player.y, Math.cos(a) * 210, Math.sin(a) * 210, 1, false, '#7ce8a0', 5, 3));
            player.cool = 0.16;
            sfx.fan();
        } else {
            spawnShot(player.x + 10, player.y - 1, 300, 0, p + 1, true, '#7ce8ff', 12, 3);
            if (p >= 3) spawnShot(player.x + 10, player.y + 3, 300, 0, 2, true, '#b0f0ff', 10, 2);
            player.cool = 0.18;
            sfx.lance();
        }
    };

    const takePick = p => {
        p.taken = true;
        sfx.pick();
        if (p.kind === 'power') player.power = Math.min(3, player.power + 1);
        else if (p.kind === 'bomb') player.bombs = Math.min(4, player.bombs + 1);
        else if (p.kind === 'fan' || p.kind === 'lance' || p.kind === 'hopper') {
            player.owned[p.kind] = true;
            player.weapon = p.kind;
            player.power = Math.min(3, player.power + 1);
        }
        addScore(200);
    };

    const cycleWeapon = () => {
        const owned = WEAPONS.filter(w => player.owned[w]);
        if (owned.length < 2) return;
        const i = owned.indexOf(player.weapon);
        player.weapon = owned[(i + 1) % owned.length];
        sfx.swap();
    };

    const hitBox = () => ({ x: player.x - 2, y: player.y - 1, w: 4, h: 3 });

    const overlaps = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

    const updatePlayer = dt => {
        if (player.deadT > 0) {
            player.deadT -= dt;
            if (player.deadT <= 0) afterDeath();
            return;
        }
        if (!player.alive) return;
        const spd = 108;
        let ix = 0, iy = 0;
        if (held('left')) ix -= 1;
        if (held('right')) ix += 1;
        if (held('up')) iy -= 1;
        if (held('down')) iy += 1;
        if (ix && iy) { ix *= 0.707; iy *= 0.707; }
        player.x = clamp(player.x + ix * spd * dt, 14, W - 18);
        player.y = clamp(player.y + iy * spd * dt, 22, H - 28);
        player.bank += ((iy) - player.bank) * Math.min(1, 10 * dt);
        player.prop += dt * 28;
        player.inv = Math.max(0, player.inv - dt);
        player.cool = Math.max(0, player.cool - dt);
        player.muzzle = Math.max(0, player.muzzle - dt);
        if (tapped('swap')) cycleWeapon();
        if (tapped('bomb')) doBomb();
        if (held('fire') && player.cool <= 0) fireWeapon();

        const hb = hitBox();
        hazards.forEach(h => {
            if (!h.alive) return;
            const sx = h.x - scroll;
            if (h.kind === 'silo' && overlaps(hb.x, hb.y, hb.w, hb.h, sx, h.y, h.w, h.h)) hurtPlayer();
            if (h.kind === 'mill') {
                const my = h.y + Math.sin(blink * 1.4 + h.t) * 18;
                if (overlaps(hb.x, hb.y, hb.w, hb.h, sx, my, h.w, h.h)) hurtPlayer();
            }
            if (h.kind === 'gear') {
                const gy = h.y + Math.sin(blink * 1.1 + h.t) * 22;
                if (overlaps(hb.x, hb.y, hb.w, hb.h, sx, gy, h.w, h.h)) hurtPlayer();
            }
        });
        picks.forEach(p => {
            if (p.taken) return;
            p.bob += dt * 4;
            p.x -= (STAGES[stageI].speed * 0.15) * dt;
            if (Math.hypot(p.x - player.x, p.y - player.y) < 12) takePick(p);
        });
    };

    const updateFoes = dt => {
        const st = STAGES[stageI];
        if (!scrollLock) {
            scroll += st.speed * dt;
            if (scroll > checkScroll + 900) {
                checkScroll = scroll;
                banner = 'CHECKPOINT';
                bannerT = 1.1;
                sfx.check();
            }
        }
        while (waveI < st.waves.length && scroll >= st.waves[waveI].at && !bossOn) {
            spawnWave(st.waves[waveI]);
            waveI++;
        }
        foes.forEach(f => {
            if (!f.alive) return;
            f.t += dt;
            f.flash = Math.max(0, f.flash - dt);
            f.fire -= dt;
            if (f.kind === 'drone') {
                f.x += f.vx * dt;
                f.y = f.homeY + Math.sin(f.t * 3) * 16;
            } else if (f.kind === 'crow') {
                f.x += f.vx * dt;
                f.y += Math.sin(f.t * 5) * 40 * dt;
                if (f.x < player.x + 40) f.vx = -70;
            } else if (f.kind === 'turret') {
                f.x -= st.speed * dt;
            } else if (f.kind === 'spinner') {
                f.x -= 32 * dt;
                f.y = f.homeY + Math.sin(f.t * 2.2) * 28;
            } else if (f.kind === 'carrier') {
                f.x -= 20 * dt;
                f.y = f.homeY + Math.sin(f.t * 1.6) * 22;
            }
            if (f.fire <= 0 && f.x < W - 8 && f.x > 20) {
                f.fire = fireRate() + Math.random() * 0.4;
                if (f.kind === 'turret' || f.kind === 'carrier' || f.kind === 'spinner') aimShot(f.x, f.y, bulletSpeed());
                else if (diff && Math.random() < 0.55) aimShot(f.x, f.y, bulletSpeed() * 0.9);
                else spawnEShot(f.x - 4, f.y, -bulletSpeed(), 0, 3);
            }
            if (f.x < -24 || f.y < -20 || f.y > H + 20) f.alive = false;
            if (player.alive && player.inv <= 0 && overlaps(hitBox().x, hitBox().y, 4, 3, f.x - f.w / 2, f.y - f.h / 2, f.w, f.h)) hurtPlayer();
        });
        for (let i = foes.length - 1; i >= 0; i--) if (!foes[i].alive) foes.splice(i, 1);
        shots.forEach(s => {
            if (!s.alive) return;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.life -= dt;
            if (s.life <= 0 || s.x > W + 10 || s.y < -8 || s.y > H + 8) { s.alive = false; return; }
            foes.forEach(f => {
                if (!f.alive || !s.alive) return;
                if (overlaps(s.x, s.y, s.w, s.h, f.x - f.w / 2, f.y - f.h / 2, f.w, f.h)) {
                    f.hp -= s.dmg;
                    f.flash = 0.08;
                    sfx.hit();
                    burst(s.x, s.y, 3, '#fff4c0');
                    if (!s.pierce) s.alive = false;
                    if (f.hp <= 0) killFoe(f);
                }
            });
            if (boss && boss.alive && s.alive && overlaps(s.x, s.y, s.w, s.h, boss.x - boss.w / 2, boss.y - boss.h / 2, boss.w, boss.h)) {
                boss.hp -= s.dmg;
                boss.flash = 0.08;
                sfx.hit();
                if (!s.pierce) s.alive = false;
            }
        });
        eShots.forEach(s => {
            if (!s.alive) return;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.life -= dt;
            if (s.life <= 0 || s.x < -8 || s.x > W + 8 || s.y < -8 || s.y > H + 8) { s.alive = false; return; }
            if (!player.alive) return;
            const d = Math.hypot(s.x - player.x, s.y - player.y);
            if (!s.grazed && d < 10 && d > 4 && player.inv <= 0) {
                s.grazed = true;
                addScore(25);
                grazeFlash = 0.12;
                sfx.graze();
            }
            const hb = hitBox();
            if (player.inv <= 0 && overlaps(hb.x, hb.y, hb.w, hb.h, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2)) {
                s.alive = false;
                hurtPlayer();
            }
        });
        bits.forEach(b => {
            if (!b.alive) return;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;
            if (b.life <= 0) b.alive = false;
        });
        if (chainT > 0) {
            chainT -= dt;
            if (chainT <= 0) chain = 0;
        }
    };

    const updateBoss = dt => {
        if (!boss || !boss.alive) return;
        boss.t += dt;
        boss.flash = Math.max(0, boss.flash - dt);
        if (boss.enter > 0) {
            boss.enter -= dt;
            boss.x += (228 - boss.x) * Math.min(1, 3 * dt);
            return;
        }
        const ratio = boss.hp / boss.max;
        boss.phase = ratio < 0.33 ? 3 : ratio < 0.66 ? 2 : 1;
        boss.y = 96 + Math.sin(boss.t * (boss.mid ? 1.4 : 1.1)) * (boss.phase === 3 ? 36 : 24);
        boss.fire -= dt;
        if (boss.fire <= 0) {
            const spd = bulletSpeed() + boss.phase * 6;
            boss.fire = (boss.mid ? 0.7 : 0.55) * (diff ? 1 : 1.25) / (boss.phase === 3 ? 1.25 : 1);
            if (boss.kind === 'combine' || boss.kind === 'siloCrane') {
                aimShot(boss.x - 16, boss.y, spd);
                spawnEShot(boss.x - 18, boss.y - 8, -spd, -20, 3);
                spawnEShot(boss.x - 18, boss.y + 8, -spd, 20, 3);
            } else if (boss.kind === 'hailer' || boss.kind === 'hailMill') {
                for (let i = -2; i <= 2; i++) spawnEShot(boss.x - 16, boss.y, -spd, i * 22, 3);
            } else {
                const n = boss.phase + 2;
                for (let i = 0; i < n; i++) {
                    const a = Math.PI + (i - (n - 1) / 2) * 0.22 + Math.sin(boss.t) * 0.2;
                    spawnEShot(boss.x - 10, boss.y, Math.cos(a) * spd, Math.sin(a) * spd, 3);
                }
                if (boss.phase >= 2) aimShot(boss.x - 12, boss.y - 10, spd);
            }
        }
        if (player.alive && player.inv <= 0 && overlaps(hitBox().x, hitBox().y, 4, 3, boss.x - boss.w / 2, boss.y - boss.h / 2, boss.w, boss.h)) hurtPlayer();
        if (boss.hp <= 0) {
            boss.alive = false;
            bossOn = false;
            burst(boss.x, boss.y, 28, '#ffe080');
            burst(boss.x, boss.y, 16, '#ff7040');
            sfx.boom();
            addScore(boss.mid ? 2500 : 6000);
            if (!boss.mid) {
                mode = 'clear';
                clearT = 0;
                scrollLock = true;
                saveBest();
            } else {
                scrollLock = false;
                midDone = true;
                checkScroll = scroll;
                picks.push({ x: 160, y: 80, kind: 'power', taken: false, bob: 0 });
                banner = 'CHECKPOINT';
                bannerT = 1.2;
            }
            boss = null;
        }
    };

    const drawSky = () => {
        const st = STAGES[stageI] || STAGES[0];
        rect(0, 0, W, 36, st.sky[0]);
        rect(0, 36, W, 52, st.sky[1]);
        rect(0, 88, W, 56, st.sky[2]);
        rect(0, 144, W, 44, stageI === 0 ? '#b8c878' : stageI === 1 ? '#4a5878' : '#2a2440');
        const far = (scroll * 0.12) % 96;
        for (let i = -1; i < 5; i++) {
            const x = (i * 96 - far) | 0;
            const cloud = stageI === 0 ? '#f4f8ff' : stageI === 1 ? '#c8d0e4' : '#6a6088';
            rect(x + 8, 26, 42, 8, cloud);
            rect(x + 16, 20, 26, 8, cloud);
            rect(x + 22, 16, 14, 6, stageI === 2 ? '#8a78a8' : '#ffffff');
        }
        const hills = (scroll * 0.28) % 72;
        for (let i = -1; i < 7; i++) {
            const x = (i * 72 - hills) | 0;
            if (stageI === 0) {
                rect(x, 132, 72, 20, '#8aaa48');
                rect(x + 10, 124, 28, 12, '#7a9a38');
            } else if (stageI === 1) {
                rect(x, 136, 72, 16, '#3a4868');
                rect(x + 18, 128, 24, 10, '#4a5878');
            } else {
                rect(x, 134, 72, 18, '#241c38');
                rect(x + 8, 126, 16, 10, '#3a3060');
            }
        }
        const mid = (scroll * 0.48) % 80;
        for (let i = -1; i < 6; i++) {
            const x = (i * 80 - mid) | 0;
            if (stageI === 0) {
                rect(x + 6, 150, 22, 28, '#c45a28');
                rect(x + 4, 144, 26, 8, '#8a3020');
                rect(x + 12, 156, 8, 10, '#f0d060');
                rect(x + 40, 158, 10, 20, '#d8c8a0');
                rect(x + 38, 152, 14, 8, '#8a6a28');
                rect(x + 58, 164, 16, 6, '#3d7a28');
            } else if (stageI === 1) {
                rect(x + 18, 148, 5, 30, '#8aa0b8');
                rect(x + 10, 142, 22, 8, '#d0e0f0');
                const a = blink * 5 + i;
                rect(x + 20 + Math.cos(a) * 10, 146 + Math.sin(a) * 10, 3, 3, '#ffffff');
            } else {
                rect(x + 12, 146, 24, 32, '#3a3050');
                rect(x + 16, 140, 16, 8, '#e0a040');
                rect(x + 20, 154, 8, 8, '#7ce8ff');
                rect(x + 48, 158, 18, 20, '#2a2438');
            }
        }
        rect(0, 186, W, 38, st.ground);
        const near = scroll % 16;
        for (let x = -near; x < W + 16; x += 16) {
            rect(x, 186, 16, 3, st.dirt);
            if (stageI === 0) {
                rect(x + 3, 180, 2, 8, '#e0c858');
                rect(x + 9, 182, 2, 6, '#d4b848');
            } else if (stageI === 1) {
                rect(x + 4, 184, 6, 2, '#d0e8ff');
            } else {
                rect(x + 2, 188, 4, 4, '#e0a040');
            }
        }
        hazards.forEach(h => {
            const sx = h.x - scroll;
            if (sx < -30 || sx > W + 10) return;
            if (h.kind === 'silo') {
                rect(sx, h.y, h.w, h.h, '#efe4c4');
                rect(sx + 1, h.y, 2, h.h, '#c8b890');
                rect(sx + 2, h.y + 6, h.w - 4, 5, '#c45a28');
                rect(sx + 5, h.y - 8, 8, 10, '#8a6a28');
                rect(sx + 7, h.y - 12, 4, 5, '#c45a28');
            } else if (h.kind === 'mill') {
                const my = h.y + Math.sin(blink * 1.4 + h.t) * 18;
                rect(sx + 6, my + 10, 4, 46, '#8aa0b8');
                const a = blink * 6 + h.t;
                rect(sx + 7 + Math.cos(a) * 10, my + 8 + Math.sin(a) * 10, 4, 4, '#ffffff');
                rect(sx + 7 + Math.cos(a + 2.1) * 10, my + 8 + Math.sin(a + 2.1) * 10, 4, 4, '#ffffff');
                rect(sx + 7 + Math.cos(a + 4.2) * 10, my + 8 + Math.sin(a + 4.2) * 10, 4, 4, '#ffffff');
                rect(sx, my, h.w, h.h, '#d0e0f0');
                rect(sx + 5, my + 5, 6, 6, '#4a6890');
            } else if (h.kind === 'gear') {
                const gy = h.y + Math.sin(blink * 1.1 + h.t) * 22;
                rect(sx, gy, h.w, h.h, '#6a5a40');
                rect(sx + 4, gy + 4, 14, 14, '#e0a040');
                rect(sx + 8, gy + 8, 6, 6, '#3a3060');
                const a = blink * 4;
                rect(sx + 10 + Math.cos(a) * 12, gy + 10 + Math.sin(a) * 12, 4, 4, '#f0d060');
                rect(sx + 10 + Math.cos(a + 3) * 12, gy + 10 + Math.sin(a + 3) * 12, 4, 4, '#f0d060');
            }
        });
    };

    const drawPlane = () => {
        if (!player.alive && player.deadT <= 0) return;
        const blinkOff = player.inv > 0 && ((blink * 16) | 0) % 2 === 0 && player.deadT <= 0;
        const x = player.x | 0, y = player.y | 0;
        const bank = player.bank;
        const wing = bank < -0.25 ? -2 : bank > 0.25 ? 2 : 0;
        const body = blinkOff ? '#fff8d0' : '#f0d060';
        rect(x - 12, y - 1, 22, 5, body);
        rect(x - 14, y, 6, 3, blinkOff ? '#ffffff' : '#c45a28');
        rect(x - 4, y - 6 + wing, 14, 4, blinkOff ? '#ffffff' : '#e8b030');
        rect(x - 2, y + 3 - wing, 12, 3, blinkOff ? '#ffe8a0' : '#c49020');
        rect(x + 2, y - 5, 6, 4, '#7ce8ff');
        rect(x + 3, y - 4, 3, 2, '#ffffff');
        rect(x + 8, y - 2, 6, 4, blinkOff ? '#fff4c0' : '#d8a030');
        rect(x - 10, y + 1, 4, 2, '#fff4c0');
        const pr = ((player.prop * 2) | 0) % 3;
        rect(x + 13, y - 6 + pr, 2, 12 - pr, '#fff8e8');
        rect(x + 12, y - 1, 5, 3, '#ffffff');
        if (player.muzzle > 0) {
            rect(x + 16, y - 3, 6, 6, '#fff8c0');
            rect(x + 20, y - 1, 4, 3, '#ffffff');
        }
        rect(x - 1, y, 2, 2, '#ffffff');
        if (player.power >= 2) rect(x - 8, y - 3, 3, 2, '#7ce8ff');
        if (player.power >= 3) rect(x - 8, y + 3, 3, 2, '#7ce8ff');
    };

    const drawFoe = f => {
        if (!f.alive) return;
        const x = f.x | 0, y = f.y | 0;
        const flash = f.flash > 0;
        if (f.kind === 'drone') {
            rect(x - 8, y - 4, 16, 8, flash ? '#ffffff' : '#e05040');
            rect(x - 3, y - 7, 6, 3, '#f0d060');
            rect(x + 6, y - 2, 5, 3, '#ffe080');
            const w = ((f.t * 14) | 0) % 2;
            rect(x - 11, y - 5 + w, 4, 3, '#fff4e0');
            rect(x - 2, y - 1, 3, 3, '#201018');
        } else if (f.kind === 'crow') {
            rect(x - 8, y - 3, 16, 7, flash ? '#ffffff' : '#3a3048');
            const flap = Math.sin(f.t * 14) > 0 ? -4 : 2;
            rect(x - 12, y + flap, 8, 3, '#6a6088');
            rect(x + 4, y + flap, 8, 3, '#6a6088');
            rect(x + 6, y - 2, 3, 3, '#ff4ad8');
            rect(x - 6, y - 1, 3, 2, '#f0d060');
        } else if (f.kind === 'turret') {
            rect(x - 9, y - 5, 18, 12, flash ? '#ffffff' : '#6a5a38');
            rect(x - 4, y - 11, 8, 8, '#c45a28');
            rect(x - 11, y - 2, 5, 4, '#f0d060');
            rect(x - 2, y - 8, 4, 3, '#201018');
        } else if (f.kind === 'spinner') {
            rect(x - 7, y - 7, 14, 14, flash ? '#ffffff' : '#70a0d0');
            rect(x - 3, y - 3, 6, 6, '#e8f4ff');
            const a = f.t * 8;
            rect(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 4, 4, '#ffffff');
            rect(x + Math.cos(a + 3.1) * 9, y + Math.sin(a + 3.1) * 9, 4, 4, '#ffffff');
        } else if (f.kind === 'carrier') {
            rect(x - 14, y - 8, 28, 16, flash ? '#ffffff' : '#d07830');
            rect(x - 8, y - 11, 14, 5, '#f0d060');
            rect(x + 10, y - 3, 8, 5, '#ffe080');
            rect(x - 5, y - 3, 6, 6, '#7ce8ff');
            rect(x - 12, y + 4, 8, 3, '#8a4018');
        }
    };

    const drawBoss = () => {
        if (!boss || !boss.alive) return;
        const x = boss.x | 0, y = boss.y | 0;
        const flash = boss.flash > 0;
        const dmg = boss.phase;
        if (boss.kind === 'combine' || boss.kind === 'siloCrane') {
            rect(x - 28, y - 12, 56, 26, flash ? '#ffffff' : '#c05828');
            rect(x - 20, y - 20, 24, 10, '#e8c040');
            rect(x + 10, y - 8, 16, 10, '#f0d060');
            rect(x - 30, y - 4, 10, 8, '#6a5a38');
            rect(x + 18, y - 2, 8, 6, '#7ce8ff');
            const arm = Math.sin(boss.t * 3) * 8;
            rect(x - 10, y + 12, 8, 12 + arm, '#8a6a28');
            rect(x + 6, y + 12, 8, 10 - arm * 0.4, '#8a6a28');
            if (dmg >= 2) rect(x + 4, y + 8, 12, 5, '#3a2010');
            if (dmg >= 3) {
                rect(x - 18, y - 6, 10, 10, '#2a1810');
                rect(x - 6, y - 16, 8, 4, '#ff6040');
            }
        } else if (boss.kind === 'hailer' || boss.kind === 'hailMill') {
            rect(x - 26, y - 18, 52, 36, flash ? '#ffffff' : '#4a6890');
            const a = boss.t * 5;
            rect(x + Math.cos(a) * 20, y + Math.sin(a) * 14, 7, 7, '#d0e8ff');
            rect(x + Math.cos(a + 2.1) * 20, y + Math.sin(a + 2.1) * 14, 7, 7, '#d0e8ff');
            rect(x + Math.cos(a + 4.2) * 20, y + Math.sin(a + 4.2) * 14, 7, 7, '#ffffff');
            rect(x - 8, y - 8, 16, 16, '#e8f4ff');
            rect(x - 3, y - 3, 6, 6, '#4a6890');
            if (dmg >= 2) rect(x + 12, y + 8, 10, 8, '#1a2838');
            if (dmg >= 3) rect(x - 20, y - 12, 12, 10, '#102030');
        } else {
            rect(x - 30, y - 20, 60, 40, flash ? '#ffffff' : '#3a3060');
            rect(x - 12, y - 12, 24, 24, '#e0a040');
            rect(x - 6, y - 6, 12, 12, boss.phase >= 3 ? '#ff6040' : '#fff0a0');
            const a = boss.t * (2 + boss.phase);
            rect(x + Math.cos(a) * 24, y + Math.sin(a) * 16, 6, 6, '#ffe080');
            rect(x + Math.cos(a + 2.1) * 24, y + Math.sin(a + 2.1) * 16, 6, 6, '#ffe080');
            rect(x + Math.cos(a + 4.2) * 24, y + Math.sin(a + 4.2) * 16, 6, 6, '#ffe080');
            if (dmg >= 2) rect(x - 24, y + 10, 14, 8, '#1a1028');
            if (dmg >= 3) {
                rect(x + 10, y - 16, 12, 10, '#ff6040');
                rect(x - 4, y - 4, 8, 8, '#ffffff');
            }
        }
        const bw = 80;
        rect(x - bw / 2, y - boss.h / 2 - 8, bw, 3, '#201018');
        rect(x - bw / 2, y - boss.h / 2 - 8, bw * clamp(boss.hp / boss.max, 0, 1), 3, '#ff4ad8');
    };

    const drawPlay = () => {
        ctx.save();
        if (shake > 0 && !reducedMotion()) {
            ctx.translate(((Math.random() * 4) | 0) - 2, ((Math.random() * 4) | 0) - 2);
        }
        drawSky();
        picks.forEach(p => {
            if (p.taken) return;
            const bob = Math.sin(p.bob) * 2;
            rect(p.x - 5, p.y - 5 + bob, 10, 10, '#201808');
            rect(p.x - 4, p.y - 4 + bob, 8, 8, p.kind === 'bomb' ? '#ff8a4a' : p.kind === 'power' ? '#7ce8ff' : '#f0d060');
            drawText(p.kind === 'bomb' ? 'B' : p.kind === 'power' ? 'P' : 'W', p.x - 2, p.y - 3 + bob, '#201808', 1);
        });
        foes.forEach(drawFoe);
        drawBoss();
        shots.forEach(s => {
            if (!s.alive) return;
            rect(s.x, s.y, s.w, s.h, s.color);
            rect(s.x, s.y, 2, s.h, '#ffffff');
        });
        drawPlane();
        eShots.forEach(s => {
            if (!s.alive) return;
            const r = Math.max(4, s.r + 1);
            rect(s.x - r - 1, s.y - r - 1, r * 2 + 2, r * 2 + 2, '#180410');
            rect(s.x - r, s.y - r, r * 2, r * 2, '#ff4ad8');
            rect(s.x - 2, s.y - 2, 4, 4, '#ffffff');
        });
        bits.forEach(b => {
            if (!b.alive) return;
            rect(b.x, b.y, b.size, b.size, b.color);
        });
        ctx.restore();
        if (bombFlash > 0) rect(0, 0, W, H, bombFlash > 0.14 ? '#fff8d0' : '#f0d060');
        if (hurtFlash > 0) rect(0, 0, W, H, '#ff4060');
        rect(0, 0, W, 16, '#101018');
        drawText('1P ' + String(score).padStart(7, '0'), 4, 5, '#ffffff', 1);
        drawText('HI ' + String(best).padStart(7, '0'), 92, 5, '#f0d060', 1);
        drawText(WPN_NAME[player.weapon] + player.power, 188, 5, '#7ce8ff', 1);
        drawText('B' + player.bombs, 250, 5, '#ff8a4a', 1);
        drawText('L' + Math.max(0, lives), 286, 5, '#ffffff', 1);
        if (chain > 1) drawText('CHAIN ' + chain, 4, 18, '#ffe080', 1);
        if (grazeFlash > 0) drawText('GRAZE', 250, 18, '#ff4ad8', 1);
        if (bannerT > 0) drawText(banner, (W - textW(banner, 1)) / 2, 28, '#ffffff', 1);
        if (paused) {
            rect(90, 88, 140, 40, '#101018');
            drawText('PAUSE', (W - textW('PAUSE', 2)) / 2, 100, '#f0d060', 2);
        }
        if (player.inv > 1.2 && player.alive) {
            rect(player.x - 3, player.y - 2, 1, 1, '#ffffff');
        }
    };

    const drawTitle = () => {
        rect(0, 0, W, H, '#3a78b8');
        rect(0, 70, W, 50, '#6aa0d8');
        rect(0, 120, W, 30, '#b8c878');
        rect(0, 150, W, 74, '#c4a04a');
        rect(0, 142, W, 10, '#3d7a28');
        rect(18, 28, 36, 8, '#f4f8ff');
        rect(26, 22, 22, 8, '#ffffff');
        rect(240, 36, 40, 8, '#f4f8ff');
        drawText('SQUALL LINE', (W - textW('SQUALL LINE', 2)) / 2, 32, '#f0d060', 2);
        drawText('16-BIT FLYING SHOOTER', (W - textW('16-BIT FLYING SHOOTER', 1)) / 2, 54, '#f4f8ff', 1);
        drawText('MARA QUILL  KESTREL', (W - textW('MARA QUILL  KESTREL', 1)) / 2, 72, '#ffffff', 1);
        drawText(diff ? '> NORMAL' : '  NORMAL', 118, 96, diff ? '#f0d060' : '#d0e0f0', 1);
        drawText(!diff ? '> EASY' : '  EASY', 118, 110, !diff ? '#f0d060' : '#d0e0f0', 1);
        drawText('ARROWS FLY  Z FIRE', (W - textW('ARROWS FLY  Z FIRE', 1)) / 2, 156, '#203018', 1);
        drawText('X BOMB  C SWAP', (W - textW('X BOMB  C SWAP', 1)) / 2, 170, '#203018', 1);
        drawText('HI ' + best, (W - textW('HI ' + best, 1)) / 2, 186, '#203018', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('ENTER TO START', (W - textW('ENTER TO START', 1)) / 2, 204, '#102010', 1);
        player.x = 78; player.y = 128; player.bank = Math.sin(blink * 3) * 0.6; player.prop += 0.35; player.alive = true; player.inv = 0; player.muzzle = 0; player.power = 1;
        drawPlane();
    };

    const draw = () => {
        if (mode === 'title') drawTitle();
        else if (mode === 'over') {
            drawPlay();
            rect(70, 78, 180, 64, '#101018');
            drawText('GAME OVER', (W - textW('GAME OVER', 2)) / 2, 90, '#ff8a4a', 2);
            drawText('SCORE ' + score, (W - textW('SCORE ' + score, 1)) / 2, 116, '#ffffff', 1);
            if (overT > 0.8 && ((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', (W - textW('START FOR TITLE', 1)) / 2, 132, '#9eb0c8', 1);
        } else if (mode === 'continue') {
            drawPlay();
            rect(50, 74, 220, 70, '#101018');
            drawText('CONTINUE ' + Math.ceil(contT), (W - textW('CONTINUE ' + Math.ceil(contT), 1)) / 2, 90, '#f0d060', 1);
            drawText('LEFT ' + continues, (W - textW('LEFT ' + continues, 1)) / 2, 108, '#ffffff', 1);
            drawText('START TO KEEP GOING', (W - textW('START TO KEEP GOING', 1)) / 2, 124, '#9eb0c8', 1);
        } else if (mode === 'clear') {
            drawPlay();
            rect(40, 78, 240, 60, '#101018');
            drawText(stageI >= 2 ? 'FRONT BROKEN' : 'STAGE CLEAR', (W - textW(stageI >= 2 ? 'FRONT BROKEN' : 'STAGE CLEAR', 2)) / 2, 92, '#7ce8ff', 2);
            drawText(STAGES[stageI].name, (W - textW(STAGES[stageI].name, 1)) / 2, 118, '#f0d060', 1);
        } else if (mode === 'ending') {
            rect(0, 0, W, H, '#3a78b8');
            rect(0, 120, W, 40, '#b8c878');
            rect(0, 160, W, 64, '#c4a04a');
            drawText('THE FRONT IS QUIET', (W - textW('THE FRONT IS QUIET', 1)) / 2, 36, '#f4f8ff', 1);
            drawText('MARA BRINGS THE KESTREL HOME', (W - textW('MARA BRINGS THE KESTREL HOME', 1)) / 2, 56, '#f0d060', 1);
            drawText('THE FIELDS CAN DRY', (W - textW('THE FIELDS CAN DRY', 1)) / 2, 76, '#ffffff', 1);
            drawText('SCORE ' + score, (W - textW('SCORE ' + score, 1)) / 2, 104, '#ffffff', 1);
            drawText('BEST ' + best, (W - textW('BEST ' + best, 1)) / 2, 120, '#7ce8ff', 1);
            if (endT > 1.2 && ((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', (W - textW('START FOR TITLE', 1)) / 2, 188, '#203018', 1);
            player.x = 150; player.y = 142; player.bank = Math.sin(blink * 2) * 0.4; player.prop += 0.3; player.alive = true; player.inv = 0; player.deadT = 0;
            drawPlane();
        } else drawPlay();
    };

    const pressStart = () => {
        if (mode === 'title') startGame();
        else if (mode === 'continue') {
            continues -= 1;
            lives = 3;
            player.power = Math.max(1, player.power);
            loadStage(stageI, true);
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
        hurtFlash = Math.max(0, hurtFlash - dt);
        bombFlash = Math.max(0, bombFlash - dt);
        grazeFlash = Math.max(0, grazeFlash - dt);
        tickMusic(dt);
        if (mode === 'title') {
            if (tapped('up') || tapped('down') || tapped('left') || tapped('right')) {
                diff = diff ? 0 : 1;
                sfx.menu();
            }
        }
        if (tapped('enter')) pressStart();
        if ((tapped('p') || tapped('escape')) && mode === 'play') {
            paused = !paused;
            sfx.pause();
        }
        if (mode === 'intro') {
            introT += dt;
            if (introT > 1.1) mode = 'play';
        } else if (mode === 'play' && !paused) {
            updatePlayer(dt);
            updateFoes(dt);
            updateBoss(dt);
        } else if (mode === 'clear') {
            clearT += dt;
            if (clearT > 2.1) {
                if (stageI >= 2) {
                    mode = 'ending';
                    endT = 0;
                    sfx.win();
                    saveBest();
                } else {
                    lives = Math.min(5, lives + 1);
                    player.bombs = Math.max(player.bombs, 2);
                    loadStage(stageI + 1, false, true);
                }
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
        const top = landscape ? 58 : narrow ? 122 : 188;
        const bottom = landscape ? 16 : narrow ? 176 : 16;
        const side = landscape ? 156 : narrow ? 8 : 24;
        const availW = Math.max(160, window.innerWidth - side);
        const availH = Math.max(120, window.innerHeight - top - bottom);
        let scale = Math.min(availW / W, availH / H);
        if (!narrow) scale = Math.max(1, Math.floor(scale) || 1);
        else scale = Math.max(0.85, scale);
        canvas.style.position = 'absolute';
        canvas.style.left = landscape ? '50%' : '50%';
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
        const watch = ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'c', 'j', 'k', 'enter', 'escape', 'p', 'fire', 'bomb', 'swap'];
        if (watch.includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z' || name === 'j') setKey('fire', true);
            if (name === 'x' || name === 'k') setKey('bomb', true);
            if (name === 'c') setKey('swap', true);
            e.preventDefault();
        }
    });
    window.addEventListener('keyup', e => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', enter: 'enter', escape: 'escape' };
        const name = map[k] || k;
        setKey(name, false);
        if (name === 'z' || name === 'j') setKey('fire', false);
        if (name === 'x' || name === 'k') setKey('bomb', false);
        if (name === 'c') setKey('swap', false);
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
    holdBtn('sq-up', 'up');
    holdBtn('sq-down', 'down');
    holdBtn('sq-left', 'left');
    holdBtn('sq-right', 'right');
    holdBtn('sq-fire', 'fire');
    holdBtn('sq-bomb', 'bomb');
    holdBtn('sq-swap', 'swap');
    const startBtn = document.getElementById('sq-start');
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
            const stage = document.getElementById('squallline-stage');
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
            x: player.x, y: player.y, lives, continues, weapon: player.weapon, power: player.power,
            bombs: player.bombs, score, best, scroll, checkScroll, diff, chain,
            owned: { ...player.owned }, inv: player.inv, alive: player.alive,
            foes: foes.filter(f => f.alive).map(f => ({ kind: f.kind, x: f.x, y: f.y, hp: f.hp })),
            bullets: eShots.filter(s => s.alive).map(s => ({ x: s.x, y: s.y, vx: s.vx, vy: s.vy })),
            picks: picks.filter(p => !p.taken).map(p => ({ kind: p.kind, x: p.x, y: p.y })),
            hazards: hazards.filter(h => h.alive).map(h => ({ kind: h.kind, x: h.x - scroll, y: h.y, w: h.w, h: h.h })),
            boss: boss && boss.alive ? { kind: boss.kind, x: boss.x, y: boss.y, hp: boss.hp, max: boss.max, phase: boss.phase } : null,
        }),
    };
    window.AlanSquallLine = api;
})();
