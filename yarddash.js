/* YARD DASH — an original 16-bit backyard run for alandeboer.computer.
   Clark the beagle, pixel art, chiptune, and stages written for this site.
   No ripped assets, no borrowed characters. */
(() => {
    const W = 320, H = 224;
    const canvas = document.getElementById('yarddash-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { left: false, right: false, down: false, jump: false, dash: false };

    let active = false;
    let raf = 0;
    let last = 0;
    let mode = 'title';
    let blink = 0;
    let shake = 0;
    let paused = false;
    let banner = '';
    let bannerT = 0;
    let camX = 0;
    let score = 0;
    let lives = 3;
    let biscuits = 0;
    let time = 0;
    let stageI = 0;
    let overT = 0;
    let clearT = 0;
    let endingT = 0;
    let hurtFlash = 0;

    const audio = { ctx: null, master: null, musicTimer: 0, musicStep: 0 };

    const soundOn = () => {
        const btn = document.getElementById('sound-btn');
        return !!(btn && btn.classList.contains('on'));
    };

    const ensureAudio = () => {
        if (!soundOn()) return null;
        if (!audio.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            audio.ctx = new AC();
            audio.master = audio.ctx.createGain();
            audio.master.gain.value = 0.2;
            audio.master.connect(audio.ctx.destination);
        }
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
        g.gain.exponentialRampToValueAtTime(vol || 0.16, t0 + 0.01);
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
        f.frequency.value = hp || 800;
        const g = ac.createGain();
        g.gain.value = vol || 0.1;
        src.connect(f).connect(g).connect(audio.master);
        src.start();
    };

    const sfx = {
        jump: () => tone(420, 0.09, 'square', 0.12, 680),
        dash: () => { tone(180, 0.1, 'sawtooth', 0.12, 90); noiseBurst(0.06, 0.08, 600); },
        biscuit: () => tone(880, 0.07, 'square', 0.1, 1320),
        spring: () => { tone(220, 0.12, 'square', 0.14, 640); tone(440, 0.1, 'triangle', 0.08); },
        hurt: () => { tone(160, 0.18, 'square', 0.16, 70); noiseBurst(0.1, 0.1, 300); },
        die: () => { tone(200, 0.4, 'sawtooth', 0.16, 50); },
        check: () => { tone(520, 0.08, 'square', 0.1); tone(780, 0.12, 'square', 0.08); },
        stomp: () => { tone(140, 0.1, 'square', 0.14, 70); noiseBurst(0.07, 0.1, 400); },
        boss: () => { tone(90, 0.16, 'sawtooth', 0.18, 50); noiseBurst(0.1, 0.12, 180); },
        win: () => { tone(392, 0.12, 'square', 0.12); tone(523, 0.14, 'square', 0.1); tone(659, 0.22, 'triangle', 0.1); },
        menu: () => tone(520, 0.08, 'square', 0.1, 740),
        pause: () => tone(300, 0.08, 'triangle', 0.1, 220),
    };

    const MUSIC = {
        title: [262, 330, 392, 330, 294, 349, 440, 349, 330, 392, 494, 392, 349, 330, 294, 262],
        yard: [196, 247, 294, 330, 294, 247, 220, 196, 175, 196, 247, 294, 330, 392, 330, 294],
        creek: [220, 262, 330, 392, 330, 262, 247, 220, 196, 220, 262, 330, 349, 330, 294, 262],
        shed: [165, 196, 220, 247, 220, 196, 175, 165, 147, 165, 196, 220, 247, 294, 247, 220],
        end: [262, 330, 392, 523, 494, 392, 330, 392, 440, 523, 587, 523, 494, 440, 392, 330],
    };

    const tickMusic = dt => {
        if (!active || !soundOn() || paused) {
            audio.musicTimer = 0;
            return;
        }
        if (mode !== 'title' && mode !== 'play' && mode !== 'clear' && mode !== 'ending') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        const bank = mode === 'title' ? MUSIC.title
            : mode === 'ending' ? MUSIC.end
            : stageI === 1 ? MUSIC.creek
            : stageI === 2 ? MUSIC.shed
            : MUSIC.yard;
        audio.musicTimer = mode === 'title' ? 0.2 : 0.15;
        const i = audio.musicStep++;
        tone(bank[i % bank.length], 0.13, 'square', mode === 'title' ? 0.06 : 0.045);
        if (i % 2 === 0) tone(bank[i % bank.length] / 2, 0.16, 'triangle', 0.05);
    };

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
        const up = String(str).toUpperCase();
        for (let i = 0; i < up.length; i++) {
            const bitsF = FONT[up[i]] || FONT[' '];
            for (let p = 0; p < 35; p++) {
                if (bitsF[p] === '1') ctx.fillRect(x + (p % 5) * s, y + ((p / 5) | 0) * s, s, s);
            }
            x += 6 * s;
        }
    };
    const textW = (str, scale) => String(str).length * 6 * (scale || 1);
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };

    const held = name => !!(keys[name] || touch[name]);
    const tapped = name => !!just[name];

    const player = {
        x: 40, y: 180, vx: 0, vy: 0, face: 1,
        grounded: false, rolling: false, dashT: 0, inv: 0,
        coyote: 0, jumpBuf: 0, jumpCut: true, airDash: true,
        loop: false, loopA: 0, dead: false, deadT: 0,
        cpX: 40, cpY: 180,
    };

    let bits = [];
    let drops = [];
    let foes = [];
    let treats = [];
    let springs = [];
    let checks = [];
    let plats = [];
    let grounds = [];
    let loop = null;
    let boss = null;
    let goalX = 2000;
    let stageW = 2200;
    let sky = ['#1b2744', '#3d4f7a', '#c47848'];

    const playerBox = () => {
        const h = player.rolling ? 12 : 18;
        return { l: player.x - 7, r: player.x + 7, t: player.y - h, b: player.y };
    };

    const groundAt = x => {
        for (let i = 0; i < grounds.length; i++) {
            const g = grounds[i];
            if (x >= g.x0 && x <= g.x1) {
                const span = Math.max(1, g.x1 - g.x0);
                const t = (x - g.x0) / span;
                return { y: g.y0 + (g.y1 - g.y0) * t, slope: (g.y1 - g.y0) / span };
            }
        }
        return null;
    };

    const platAt = (x, feet, prevFeet) => {
        for (let i = 0; i < plats.length; i++) {
            const p = plats[i];
            if (x >= p.x && x <= p.x + p.w && prevFeet <= p.y + 2 && feet >= p.y) return p;
        }
        return null;
    };

    const addTreat = (x, y) => treats.push({ x, y, taken: false, bob: Math.random() * 6 });
    const addFoe = (kind, x, y, a, b) => foes.push({
        kind, x, y, vx: kind === 'crow' ? 28 : 22, a, b, alive: true, t: Math.random() * 4, homeY: y,
    });

    const STAGES = [
        {
            name: 'BACK YARD',
            w: 2280,
            sky: ['#1b2744', '#3d4f7a', '#c47848'],
            goalX: 2160,
            grounds: [
                { x0: 0, x1: 280, y0: 188, y1: 188 },
                { x0: 280, x1: 400, y0: 188, y1: 164 },
                { x0: 400, x1: 560, y0: 164, y1: 164 },
                { x0: 560, x1: 700, y0: 164, y1: 188 },
                { x0: 700, x1: 878, y0: 188, y1: 188 },
                { x0: 878, x1: 906, y0: 206, y1: 206 },
                { x0: 906, x1: 1120, y0: 188, y1: 188 },
                { x0: 1120, x1: 1260, y0: 188, y1: 156 },
                { x0: 1260, x1: 1420, y0: 156, y1: 156 },
                { x0: 1420, x1: 1540, y0: 156, y1: 188 },
                { x0: 1540, x1: 1778, y0: 188, y1: 188 },
                { x0: 1778, x1: 1806, y0: 206, y1: 206 },
                { x0: 1806, x1: 2280, y0: 188, y1: 188 },
            ],
            plats: [
                { x: 868, y: 172, w: 48 },
                { x: 1768, y: 172, w: 48 },
            ],
            treats: [
                [80, 172], [120, 172], [160, 172], [320, 168], [360, 148], [440, 148],
                [500, 148], [620, 168], [760, 172], [800, 172], [980, 172], [1040, 172],
                [1180, 168], [1300, 140], [1360, 140], [1480, 168], [1600, 172], [1680, 172],
                [1900, 172], [1980, 172], [2060, 172],
            ],
            springs: [{ x: 900, y: 188, power: 310 }, { x: 1788, y: 188, power: 300 }],
            foes: [
                ['squirrel', 500, 164, 430, 540],
                ['squirrel', 1000, 188, 940, 1100],
                ['crow', 1340, 110, 1280, 1400],
                ['squirrel', 1660, 188, 1560, 1740],
                ['sprinkler', 2040, 188, 2040, 2040],
            ],
            checks: [1080],
        },
        {
            name: 'CREEK BEND',
            w: 2680,
            sky: ['#142038', '#2a4a68', '#6aa0b8'],
            goalX: 2540,
            loop: { cx: 1180, cy: 148, r: 40, min: 88 },
            grounds: [
                { x0: 0, x1: 240, y0: 188, y1: 188 },
                { x0: 240, x1: 360, y0: 188, y1: 170 },
                { x0: 360, x1: 536, y0: 170, y1: 170 },
                { x0: 536, x1: 564, y0: 206, y1: 206 },
                { x0: 564, x1: 760, y0: 188, y1: 188 },
                { x0: 760, x1: 900, y0: 188, y1: 160 },
                { x0: 900, x1: 1080, y0: 160, y1: 188 },
                { x0: 1080, x1: 1296, y0: 188, y1: 188 },
                { x0: 1296, x1: 1324, y0: 206, y1: 206 },
                { x0: 1324, x1: 1500, y0: 188, y1: 188 },
                { x0: 1500, x1: 1640, y0: 188, y1: 152 },
                { x0: 1640, x1: 1800, y0: 152, y1: 152 },
                { x0: 1800, x1: 1940, y0: 152, y1: 188 },
                { x0: 1940, x1: 2156, y0: 188, y1: 188 },
                { x0: 2156, x1: 2184, y0: 206, y1: 206 },
                { x0: 2184, x1: 2680, y0: 188, y1: 188 },
            ],
            plats: [
                { x: 526, y: 172, w: 48 },
                { x: 1286, y: 172, w: 48 },
                { x: 2146, y: 172, w: 48 },
            ],
            treats: [
                [70, 172], [140, 172], [280, 168], [400, 154], [460, 154],
                [620, 172], [700, 172], [820, 168], [960, 160], [1100, 172],
                [1180, 100], [1220, 148], [1400, 172], [1560, 160], [1700, 136],
                [1760, 136], [1880, 168], [2000, 172], [2080, 172], [2300, 172],
                [2400, 172], [2480, 172],
            ],
            springs: [{ x: 560, y: 188, power: 320 }, { x: 2168, y: 188, power: 300 }],
            foes: [
                ['crow', 430, 120, 380, 500],
                ['squirrel', 680, 188, 600, 740],
                ['squirrel', 1420, 188, 1360, 1480],
                ['crow', 1720, 108, 1660, 1780],
                ['sprinkler', 2040, 188, 2040, 2040],
                ['squirrel', 2360, 188, 2260, 2460],
            ],
            checks: [980, 1860],
        },
        {
            name: 'SHED ROW',
            w: 1680,
            sky: ['#1a1428', '#3a2848', '#c46a38'],
            goalX: 1560,
            boss: true,
            grounds: [
                { x0: 0, x1: 1680, y0: 188, y1: 188 },
            ],
            plats: [
                { x: 420, y: 150, w: 70 },
                { x: 980, y: 146, w: 70 },
            ],
            treats: [
                [80, 172], [140, 172], [220, 172], [460, 134], [700, 172],
                [860, 172], [1020, 130], [1200, 172],
            ],
            springs: [{ x: 360, y: 188, power: 300 }],
            foes: [
                ['squirrel', 280, 188, 220, 340],
            ],
            checks: [200],
        },
    ];

    const spawnStage = (i, keepCheck) => {
        const s = STAGES[i];
        stageI = i;
        stageW = s.w;
        goalX = s.goalX;
        sky = s.sky;
        grounds = s.grounds.map(g => ({ ...g }));
        plats = s.plats.map(p => ({ ...p }));
        treats = [];
        s.treats.forEach(t => addTreat(t[0], t[1]));
        springs = s.springs.map(p => ({ ...p, cool: 0 }));
        foes = [];
        s.foes.forEach(f => addFoe(f[0], f[1], f[2], f[3], f[4]));
        checks = s.checks.map(x => ({ x, hit: false }));
        loop = s.loop ? { ...s.loop } : null;
        drops = [];
        bits = [];
        boss = s.boss ? {
            x: 1280, y: 188, vx: -50, hp: 4, hurt: 0, state: 'patrol', t: 0, alive: true, face: -1,
        } : null;
        if (!keepCheck) {
            player.cpX = 40;
            player.cpY = 180;
        }
        resetPlayer(false);
        camX = Math.max(0, player.x - 80);
        banner = s.name;
        bannerT = 1.6;
        mode = 'play';
        paused = false;
    };

    const resetPlayer = fromDeath => {
        player.x = player.cpX;
        player.y = player.cpY;
        player.vx = 0;
        player.vy = 0;
        player.face = 1;
        player.grounded = false;
        player.rolling = false;
        player.dashT = 0;
        player.inv = fromDeath ? 1.4 : 0.4;
        player.coyote = 0;
        player.jumpBuf = 0;
        player.jumpCut = true;
        player.airDash = true;
        player.loop = false;
        player.dead = false;
        player.deadT = 0;
        const g = groundAt(player.x);
        if (g) player.y = g.y;
    };

    const startGame = () => {
        score = 0;
        lives = 3;
        biscuits = 0;
        time = 0;
        spawnStage(0, false);
        sfx.menu();
    };

    const scatterTreats = () => {
        const n = Math.min(biscuits, 12);
        biscuits = 0;
        for (let i = 0; i < n; i++) {
            const a = (Math.PI * 2 * i) / n - Math.PI / 2;
            drops.push({
                x: player.x, y: player.y - 10,
                vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 50,
                life: 3.6, cool: 0.45,
            });
        }
    };

    const hurtPlayer = () => {
        if (player.inv > 0 || player.dead || mode !== 'play') return;
        if (biscuits > 0) {
            scatterTreats();
            player.inv = 1.5;
            player.vx = -player.face * 90;
            player.vy = -140;
            player.grounded = false;
            player.rolling = false;
            player.loop = false;
            hurtFlash = 0.2;
            shake = 0.18;
            sfx.hurt();
        } else killPlayer();
    };

    const killPlayer = () => {
        if (player.dead) return;
        player.dead = true;
        player.deadT = 1.15;
        player.vy = -180;
        player.vx = 0;
        player.loop = false;
        biscuits = 0;
        sfx.die();
        shake = 0.25;
    };

    const burst = (x, y, color) => {
        for (let i = 0; i < 8; i++) {
            bits.push({
                x, y, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 70,
                life: 0.4, color,
            });
        }
    };

    const enterLoop = () => {
        if (!loop || player.loop) return;
        const dx = player.x - loop.cx;
        if (Math.abs(dx) > 10) return;
        if (Math.abs(player.vx) < loop.min) return;
        if (!player.grounded) return;
        player.loop = true;
        player.loopA = player.vx >= 0 ? -Math.PI / 2 : Math.PI / 2;
        player.rolling = true;
        player.grounded = false;
    };

    const updateLoop = dt => {
        const spd = Math.max(90, Math.abs(player.vx));
        const dir = player.vx >= 0 ? 1 : -1;
        player.loopA += dir * (spd / loop.r) * dt;
        player.x = loop.cx + Math.cos(player.loopA) * loop.r;
        player.y = loop.cy + Math.sin(player.loopA) * loop.r;
        player.vx = dir * spd;
        player.vy = 0;
        const top = player.loopA < -Math.PI * 0.15 && player.loopA > -Math.PI * 0.85;
        if (top && spd < 78) {
            player.loop = false;
            player.vy = 40;
            return;
        }
        const done = dir > 0 ? player.loopA >= Math.PI * 1.45 : player.loopA <= -Math.PI * 1.45;
        if (done) {
            player.loop = false;
            player.y = 188;
            player.grounded = true;
            player.x = loop.cx + dir * (loop.r + 8);
        }
    };

    const updatePlayer = dt => {
        if (player.dead) {
            player.deadT -= dt;
            player.vy += 520 * dt;
            player.y += player.vy * dt;
            if (player.deadT <= 0) {
                lives -= 1;
                if (lives <= 0) {
                    mode = 'over';
                    overT = 0;
                } else resetPlayer(true);
            }
            return;
        }

        const left = held('left') || held('a');
        const right = held('right') || held('d');
        const down = held('down') || held('s');
        if (tapped('jump') || tapped('z') || tapped('k') || tapped(' ') || tapped('space')) player.jumpBuf = 0.12;
        if (tapped('dash') || tapped('x') || tapped('j')) {
            if (player.dashT <= 0 && (player.grounded || player.airDash)) {
                player.dashT = 0.16;
                player.vx = player.face * 210;
                player.rolling = true;
                if (!player.grounded) player.airDash = false;
                sfx.dash();
            }
        }

        if (player.loop) {
            updateLoop(dt);
            player.inv = Math.max(0, player.inv - dt);
            return;
        }

        const accel = player.rolling ? 90 : 260;
        const fric = player.rolling ? 40 : 210;
        const top = player.rolling ? 196 : 158;
        if (player.dashT > 0) player.dashT -= dt;
        else if (left && !right) {
            player.vx -= accel * dt;
            player.face = -1;
        } else if (right && !left) {
            player.vx += accel * dt;
            player.face = 1;
        } else if (player.grounded) {
            if (player.vx > 0) player.vx = Math.max(0, player.vx - fric * dt);
            else player.vx = Math.min(0, player.vx + fric * dt);
        } else {
            player.vx *= Math.max(0, 1 - 0.6 * dt);
        }
        if (player.dashT <= 0) player.vx = Math.max(-top, Math.min(top, player.vx));

        if (player.grounded && down && Math.abs(player.vx) > 28) player.rolling = true;
        if (player.grounded && !down && Math.abs(player.vx) < 36) player.rolling = false;
        if (!player.grounded && !down && player.dashT <= 0) player.rolling = false;

        if (player.grounded) player.coyote = 0.1;
        else player.coyote = Math.max(0, player.coyote - dt);
        player.jumpBuf = Math.max(0, player.jumpBuf - dt);
        if (player.jumpBuf > 0 && player.coyote > 0) {
            player.vy = player.rolling ? -268 : -292;
            player.jumpBuf = 0;
            player.coyote = 0;
            player.grounded = false;
            player.jumpCut = false;
            player.rolling = true;
            sfx.jump();
        }
        const jumpHeld = held('jump') || held('z') || held('k') || held(' ') || held('space') || held('w') || held('up');
        if (!jumpHeld && !player.jumpCut && player.vy < 0) {
            player.vy *= 0.48;
            player.jumpCut = true;
        }

        player.vy += 820 * dt;
        if (player.vy > 340) player.vy = 340;

        const prevFeet = player.y;
        player.x += player.vx * dt;
        player.y += player.vy * dt;
        player.x = Math.max(10, Math.min(stageW - 10, player.x));

        player.grounded = false;
        const g = groundAt(player.x);
            if (g && player.vy >= 0 && player.y >= g.y && prevFeet <= g.y + 18) {
            player.y = g.y;
            player.vy = 0;
            player.grounded = true;
            player.airDash = true;
            player.vx += g.slope * 280 * dt;
        }
        const plat = platAt(player.x, player.y, prevFeet);
        if (plat && player.vy >= 0) {
            player.y = plat.y;
            player.vy = 0;
            player.grounded = true;
            player.airDash = true;
        }

        if (player.grounded) enterLoop();

        if (player.y > H + 36) killPlayer();

        springs.forEach(sp => {
            sp.cool = Math.max(0, sp.cool - dt);
            if (sp.cool > 0) return;
            if (Math.abs(player.x - sp.x) < 10 && player.y >= sp.y - 4 && player.y <= sp.y + 6 && player.vy >= 0) {
                player.vy = -sp.power;
                player.grounded = false;
                player.rolling = false;
                player.airDash = true;
                sp.cool = 0.2;
                sfx.spring();
            }
        });

        treats.forEach(t => {
            if (t.taken) return;
            if (Math.abs(player.x - t.x) < 10 && Math.abs((player.y - 8) - t.y) < 12) {
                t.taken = true;
                biscuits += 1;
                score += 10;
                sfx.biscuit();
            }
        });
        drops.forEach(d => {
            if (d.life <= 0 || d.water || (d.cool && d.cool > 0)) return;
            if (Math.abs(player.x - d.x) < 10 && Math.abs((player.y - 8) - d.y) < 12) {
                d.life = 0;
                biscuits += 1;
                score += 10;
                sfx.biscuit();
            }
        });

        checks.forEach(c => {
            if (!c.hit && player.x >= c.x) {
                c.hit = true;
                player.cpX = c.x;
                const gy = groundAt(c.x);
                player.cpY = gy ? gy.y : 188;
                banner = 'CHECKPOINT';
                bannerT = 1.1;
                sfx.check();
            }
        });

        player.inv = Math.max(0, player.inv - dt);

        if (boss && boss.alive && player.x > 1180 && mode === 'play' && bannerT <= 0 && !boss.seen) {
            boss.seen = true;
            banner = 'THE BLOWER';
            bannerT = 1.4;
        }

        if (!boss && player.x >= goalX) {
            mode = 'clear';
            clearT = 2.2;
            score += Math.max(0, 800 - Math.floor(time) * 2) + biscuits * 20;
            sfx.win();
        }
        if (boss && !boss.alive) {
            mode = 'ending';
            endingT = 0;
            score += lives * 400 + biscuits * 20;
            sfx.win();
        }
    };

    const hitFoe = f => {
        f.alive = false;
        score += 100;
        burst(f.x, f.y - 8, '#f0d090');
        sfx.stomp();
    };

    const updateFoes = dt => {
        foes.forEach(f => {
            if (!f.alive) return;
            f.t += dt;
            if (f.kind === 'squirrel') {
                f.x += f.vx * dt;
                if (f.x < f.a || f.x > f.b) f.vx *= -1;
                const g = groundAt(f.x);
                if (g) f.y = g.y;
            } else if (f.kind === 'crow') {
                f.x += f.vx * dt;
                if (f.x < f.a || f.x > f.b) f.vx *= -1;
                f.y = f.homeY + Math.sin(f.t * 3) * 8;
            } else if (f.kind === 'sprinkler') {
                f.shot = (f.shot || 0) - dt;
                if (f.shot <= 0) {
                    f.shot = 2.1;
                    drops.push({ x: f.x, y: f.y - 10, vx: player.x < f.x ? -70 : 70, vy: -90, life: 1.1, water: true });
                }
            }
            if (player.dead || player.inv > 0) return;
            const box = playerBox();
            const fw = f.kind === 'crow' ? 8 : 7;
            const fh = f.kind === 'sprinkler' ? 10 : 8;
            if (box.r > f.x - fw && box.l < f.x + fw && box.b > f.y - fh && box.t < f.y) {
                const stomping = player.vy > 40 && box.b < f.y - 2;
                if (f.kind === 'sprinkler' && box.b < f.y - 6) return;
                if (f.kind !== 'sprinkler' && (player.rolling || stomping || player.dashT > 0)) hitFoe(f);
                else hurtPlayer();
            }
        });
    };

    const updateBoss = dt => {
        if (!boss || !boss.alive) return;
        boss.t += dt;
        boss.hurt = Math.max(0, boss.hurt - dt);
        if (boss.state === 'patrol') {
            boss.x += boss.vx * dt;
            if (boss.x < 1120 || boss.x > 1500) {
                boss.vx *= -1;
                boss.face = boss.vx > 0 ? 1 : -1;
            }
            if (boss.t > 2.2) {
                boss.state = 'charge';
                boss.t = 0;
                boss.vx = (player.x < boss.x ? -1 : 1) * 130;
                boss.face = boss.vx > 0 ? 1 : -1;
            }
        } else if (boss.state === 'charge') {
            boss.x += boss.vx * dt;
            if (boss.t > 0.85) {
                boss.state = 'stun';
                boss.t = 0;
                boss.vx = 0;
            }
        } else if (boss.state === 'stun') {
            if (boss.t > 1.45) {
                boss.state = 'patrol';
                boss.t = 0;
                boss.vx = boss.face * -50;
            }
        }
        boss.x = Math.max(1100, Math.min(1540, boss.x));
        if (player.dead || boss.hurt > 0) return;
        const box = playerBox();
        if (box.r > boss.x - 14 && box.l < boss.x + 14 && box.b > boss.y - 18 && box.t < boss.y) {
            const canHit = (player.rolling || player.vy > 50) && (boss.state === 'stun' || player.rolling);
            if (canHit) {
                boss.hp -= 1;
                boss.hurt = 0.6;
                boss.state = 'stun';
                boss.t = 0;
                player.vy = -180;
                score += 250;
                burst(boss.x, boss.y - 12, '#ffb060');
                sfx.boss();
                shake = 0.2;
                if (boss.hp <= 0) {
                    boss.alive = false;
                    banner = 'SHED CLEAR';
                    bannerT = 1.6;
                    score += 1000;
                }
            } else if (player.inv <= 0) hurtPlayer();
        }
    };

    const updateBits = dt => {
        bits.forEach(b => {
            b.life -= dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.vy += 180 * dt;
        });
        bits = bits.filter(b => b.life > 0);
        drops.forEach(d => {
            d.life -= dt;
            if (d.cool) d.cool -= dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.vy += (d.water ? 220 : 280) * dt;
            if (!d.water) {
                const g = groundAt(d.x);
                if (g && d.y > g.y - 4) { d.y = g.y - 4; d.vy *= -0.35; d.vx *= 0.8; }
            }
            if (d.water && !player.dead && player.inv <= 0) {
                if (Math.abs(player.x - d.x) < 8 && Math.abs((player.y - 8) - d.y) < 10) {
                    d.life = 0;
                    hurtPlayer();
                }
            }
        });
        drops = drops.filter(d => d.life > 0);
    };

    const drawParallax = () => {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, sky[0]);
        g.addColorStop(0.55, sky[1]);
        g.addColorStop(1, sky[2]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 18; i++) {
            const x = ((i * 70 - camX * 0.15) % (W + 40) + W + 40) % (W + 40) - 20;
            rect(x, 28 + (i % 5) * 8, 2, 2, i % 2 ? '#f0e0b0' : '#d8c888');
        }
        for (let i = 0; i < 10; i++) {
            const x = ((i * 90 - camX * 0.28) % (W + 80) + W + 80) % (W + 80) - 40;
            rect(x, 118, 28, 50, '#1a2430');
            rect(x + 8, 100, 12, 20, '#243044');
        }
        for (let i = 0; i < 8; i++) {
            const x = ((i * 110 - camX * 0.5) % (W + 90) + W + 90) % (W + 90) - 30;
            rect(x, 132, 6, 56, '#3a2a1c');
            rect(x - 16, 118, 38, 18, stageI === 1 ? '#2a5a48' : '#3d5a28');
            rect(x - 10, 108, 26, 14, stageI === 1 ? '#347058' : '#4a6a30');
        }
        for (let i = 0; i < 14; i++) {
            const x = ((i * 48 - camX * 0.75) % (W + 40) + W + 40) % (W + 40) - 10;
            rect(x, 176, 3, 18, '#5a4030');
            rect(x - 6, 174, 16, 3, '#6a4a34');
        }
    };

    const drawGround = () => {
        grounds.forEach(g => {
            const x0 = g.x0 - camX;
            const x1 = g.x1 - camX;
            if (x1 < -4 || x0 > W + 4) return;
            ctx.fillStyle = stageI === 1 ? '#3a6a48' : '#4a6a2c';
            ctx.beginPath();
            ctx.moveTo(x0, g.y0);
            ctx.lineTo(x1, g.y1);
            ctx.lineTo(x1, H);
            ctx.lineTo(x0, H);
            ctx.fill();
            ctx.strokeStyle = stageI === 1 ? '#6a9a58' : '#7aaa40';
            ctx.beginPath();
            ctx.moveTo(x0, g.y0);
            ctx.lineTo(x1, g.y1);
            ctx.stroke();
            ctx.fillStyle = '#3a2a18';
            ctx.beginPath();
            ctx.moveTo(x0, g.y0 + 6);
            ctx.lineTo(x1, g.y1 + 6);
            ctx.lineTo(x1, H);
            ctx.lineTo(x0, H);
            ctx.fill();
        });
        plats.forEach(p => {
            const x = p.x - camX;
            if (x + p.w < 0 || x > W) return;
            rect(x, p.y, p.w, 6, '#8a5a30');
            rect(x, p.y, p.w, 2, '#c48a48');
        });
        if (loop) {
            const cx = loop.cx - camX;
            ctx.strokeStyle = '#8a5a30';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(cx, loop.cy, loop.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#c48a48';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, loop.cy, loop.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 1;
        }
        const gx = goalX - camX;
        if (gx > -20 && gx < W + 20) {
            rect(gx, 140, 4, 48, '#d8c070');
            rect(gx + 4, 140, 16, 10, '#c45a28');
            rect(gx - 10, 184, 24, 4, '#6a4a30');
        }
    };

    const drawTreat = (x, y, bob) => {
        const yy = y + Math.sin(blink * 4 + bob) * 1.5;
        rect(x - 3, yy - 2, 6, 4, '#c4924a');
        rect(x - 4, yy - 1, 2, 2, '#c4924a');
        rect(x + 2, yy - 1, 2, 2, '#c4924a');
        rect(x - 1, yy - 1, 2, 2, '#e8c878');
    };

    const drawClark = () => {
        if (player.inv > 0 && ((blink * 16) | 0) % 2 === 0 && !player.dead) return;
        const x = Math.round(player.x - camX);
        const y = Math.round(player.y);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(player.face, 1);
        if (player.rolling || player.loop) {
            rect(-8, -14, 16, 14, '#ac6c36');
            rect(-6, -12, 12, 10, '#221610');
            rect(-4, -10, 8, 6, '#efe8da');
            rect(4, -11, 4, 3, '#b42c20');
            rect(-7, -5, 5, 4, '#efe8da');
            rect(2, -4, 4, 3, '#c08a52');
        } else {
            const step = player.grounded && Math.abs(player.vx) > 20 ? ((blink * 12) | 0) % 2 : 0;
            rect(-8, -10, 15, 8, '#efe8da');
            rect(-8, -13, 15, 5, '#221610');
            rect(-7, -11, 13, 3, '#ac6c36');
            rect(-2, -12, 8, 3, '#c08a52');
            rect(3, -20, 10, 10, '#ac6c36');
            rect(7, -20, 3, 10, '#efe8da');
            rect(11, -16, 6, 5, '#efe8da');
            rect(16, -15, 2, 2, '#131110');
            rect(8, -17, 2, 2, '#131110');
            rect(9, -17, 1, 1, '#efe8da');
            rect(2, -22, 4, 10, '#ac6c36');
            rect(10, -22, 4, 10, '#ac6c36');
            rect(2, -13, 4, 3, '#8a5428');
            rect(10, -13, 4, 3, '#8a5428');
            rect(4, -11, 9, 2, '#b42c20');
            rect(8, -10, 2, 3, '#d8a832');
            rect(-11, -12, 4, 3, '#221610');
            rect(-14, -13, 4, 3, '#efe8da');
            rect(-6, -3, 4, 3 + step, '#efe8da');
            rect(2, -3, 4, 3 + (1 - step), '#efe8da');
            rect(-7, -1, 5, 1, '#efe8da');
            rect(2, -1, 5, 1, '#efe8da');
        }
        ctx.restore();
    };

    const drawFoes = () => {
        foes.forEach(f => {
            if (!f.alive) return;
            const x = Math.round(f.x - camX);
            const y = Math.round(f.y);
            if (x < -16 || x > W + 16) return;
            if (f.kind === 'squirrel') {
                rect(x - 5, y - 8, 10, 7, '#8a5a30');
                rect(x + 3, y - 10, 4, 4, '#8a5a30');
                rect(x - 8, y - 12, 4, 8, '#6a4020');
                rect(x + 5, y - 9, 1, 1, '#131110');
            } else if (f.kind === 'crow') {
                rect(x - 6, y - 4, 12, 5, '#1a1a22');
                rect(x + 4, y - 5, 4, 3, '#1a1a22');
                rect(x - 8, y - 6, 6, 2, '#2a2a34');
                rect(x + 6, y - 4, 2, 1, '#d8a832');
            } else {
                rect(x - 3, y - 10, 6, 10, '#6a7a88');
                rect(x - 6, y - 12, 12, 3, '#8aa0b0');
                rect(x - 1, y - 14, 2, 3, '#c0d0dc');
            }
        });
        if (boss && boss.alive) {
            const x = Math.round(boss.x - camX);
            const y = Math.round(boss.y);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(boss.face, 1);
            rect(-14, -16, 28, 14, boss.hurt > 0 ? '#f0d090' : '#c45a28');
            rect(-12, -20, 16, 6, '#3a3a42');
            rect(8, -14, 8, 6, '#2a2a30');
            rect(-10, -4, 6, 4, '#1a1a1a');
            rect(6, -4, 6, 4, '#1a1a1a');
            rect(10, -18, 3, 3, '#f0d878');
            ctx.restore();
            for (let i = 0; i < boss.hp; i++) rect(8 + i * 8, 20, 6, 4, '#ff8a4a');
        }
    };

    const drawHud = () => {
        rect(0, 0, W, 16, 'rgba(8,10,18,0.78)');
        rect(0, H - 12, W, 12, 'rgba(8,10,18,0.78)');
        drawText('SCORE ' + String(score).padStart(6, '0'), 4, 4, '#ffe56a', 1);
        const clock = 'TIME ' + String(Math.floor(time / 60)) + ':' + String(Math.floor(time % 60)).padStart(2, '0');
        drawText(clock, 118, 4, '#ffffff', 1);
        drawText('BISC ' + biscuits, 196, 4, '#e8c878', 1);
        drawText('LIFE ' + lives, 256, 4, '#ffb0a0', 1);
        drawText(STAGES[stageI].name, 4, H - 10, '#c8d8a0', 1);
        drawText('Z JUMP  X DASH  DOWN ROLL', 118, H - 10, '#9eb0c8', 1);
    };

    const drawTitle = () => {
        sky = ['#1b2744', '#3d4f7a', '#c47848'];
        camX = blink * 12;
        drawParallax();
        rect(0, 188, W, 36, '#3a2a18');
        rect(0, 184, W, 6, '#4a6a2c');
        player.x = 36;
        player.y = 184;
        player.face = 1;
        player.rolling = false;
        player.inv = 0;
        camX = 0;
        drawClark();
        drawText('YARD DASH', (W - textW('YARD DASH', 3)) / 2, 36, '#ffe56a', 3);
        drawText('CLARK RUNS THE BACK FORTY', (W - textW('CLARK RUNS THE BACK FORTY', 1)) / 2, 68, '#f0d8b0', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('PRESS START', (W - textW('PRESS START', 1)) / 2, 100, '#ffffff', 1);
        drawText('ARROWS RUN   Z JUMP   X DASH', 52, 118, '#d8e0c8', 1);
        drawText('DOWN TO ROLL   BISCUITS SAVE YOU', 40, 130, '#d8e0c8', 1);
        drawText('ORIGINAL GAME  A BEAGLE NAMED CLARK', 40, 208, '#8a9a78', 1);
    };

    const drawCenter = (a, b, c) => {
        rect(36, 78, 248, 70, 'rgba(8,10,18,0.86)');
        drawText(a, (W - textW(a, 2)) / 2, 88, '#ffe56a', 2);
        if (b) drawText(b, (W - textW(b, 1)) / 2, 114, '#ffffff', 1);
        if (c && ((blink * 2) | 0) % 2 === 0) drawText(c, (W - textW(c, 1)) / 2, 130, '#c8d8a0', 1);
    };

    const drawEnding = () => {
        sky = ['#1b2744', '#4a3a58', '#e0a060'];
        camX = 0;
        drawParallax();
        rect(0, 188, W, 36, '#3a2a18');
        rect(0, 184, W, 6, '#4a6a2c');
        rect(210, 132, 70, 52, '#6a4030');
        rect(206, 124, 78, 10, '#8a5040');
        rect(236, 150, 16, 34, '#3a2418');
        rect(218, 142, 12, 10, '#f0d878');
        player.x = 80 + Math.min(120, endingT * 28);
        player.y = 184;
        player.face = 1;
        player.rolling = false;
        player.inv = 0;
        drawClark();
        drawText('HOME PORCH', (W - textW('HOME PORCH', 2)) / 2, 28, '#ffe56a', 2);
        drawText('CLARK MADE IT BACK', (W - textW('CLARK MADE IT BACK', 1)) / 2, 52, '#ffffff', 1);
        drawText('SCORE ' + score, (W - textW('SCORE ' + score, 1)) / 2, 68, '#e8c878', 1);
        if (endingT > 1.4 && ((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', (W - textW('START FOR TITLE', 1)) / 2, 200, '#d8e0c8', 1);
    };

    const fitCanvas = () => {
        const narrow = window.innerWidth <= 960;
        const top = narrow ? 152 : 188;
        const bottom = narrow ? 188 : 16;
        const scale = Math.max(1, Math.floor(Math.min(
            (window.innerWidth - 20) / W,
            (window.innerHeight - top - bottom) / H
        )));
        canvas.style.position = 'absolute';
        canvas.style.left = '50%';
        canvas.style.top = top + 'px';
        canvas.style.transform = 'translateX(-50%)';
        canvas.style.setProperty('width', W * scale + 'px', 'important');
        canvas.style.setProperty('height', H * scale + 'px', 'important');
    };

    const consumeJust = () => {
        for (const k of Object.keys(just)) just[k] = false;
    };

    const pressStart = () => {
        if (mode === 'title') startGame();
        else if (mode === 'over' || mode === 'ending') { mode = 'title'; paused = false; sfx.menu(); }
        else if (mode === 'play') {
            paused = !paused;
            sfx.pause();
        }
    };

    const step = ts => {
        if (!active) return;
        raf = requestAnimationFrame(step);
        if (!last) last = ts;
        let dt = Math.min(0.033, (ts - last) / 1000);
        last = ts;
        blink += dt;
        shake = Math.max(0, shake - dt);
        bannerT = Math.max(0, bannerT - dt);
        hurtFlash = Math.max(0, hurtFlash - dt);
        tickMusic(dt);

        if (tapped('enter') || tapped('start')) pressStart();
        if (tapped('escape') || tapped('p')) {
            if (mode === 'play') {
                paused = !paused;
                sfx.pause();
            } else if (mode !== 'title') {
                mode = 'title';
                paused = false;
            }
        }

        if (!paused) {
            if (mode === 'play') {
                time += dt;
                updatePlayer(dt);
                updateFoes(dt);
                updateBoss(dt);
                updateBits(dt);
                const look = player.vx * 0.18;
                const target = Math.max(0, Math.min(stageW - W, player.x - W * 0.38 + look));
                camX += (target - camX) * Math.min(1, 6 * dt);
            } else if (mode === 'clear') {
                clearT -= dt;
                updateBits(dt);
                if (clearT <= 0) spawnStage(stageI + 1, false);
            } else if (mode === 'over') overT += dt;
            else if (mode === 'ending') endingT += dt;
        }

        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
        if (mode === 'title') drawTitle();
        else if (mode === 'ending') drawEnding();
        else {
            drawParallax();
            drawGround();
            springs.forEach(sp => {
                const x = sp.x - camX;
                rect(x - 6, sp.y - 6, 12, 6, '#d8a832');
                rect(x - 4, sp.y - 10, 8, 4, '#f0d878');
            });
            checks.forEach(c => {
                const x = c.x - camX;
                rect(x, 156, 3, 32, '#c8d0d8');
                rect(x + 3, 156, 10, 7, c.hit ? '#7ad07a' : '#d8a832');
            });
            treats.forEach(t => { if (!t.taken) drawTreat(t.x - camX, t.y, t.bob); });
            drops.forEach(d => {
                if (d.water) rect(d.x - camX, d.y, 3, 3, '#8ad0f0');
                else drawTreat(d.x - camX, d.y, 0);
            });
            drawFoes();
            drawClark();
            bits.forEach(b => rect(b.x - camX, b.y, 2, 2, b.color));
            drawHud();
            if (bannerT > 0 && banner) {
                const w = textW(banner, 2) + 16;
                rect((W - w) / 2, 88, w, 22, 'rgba(8,10,18,0.8)');
                drawText(banner, (W - textW(banner, 2)) / 2, 93, '#ffe56a', 2);
            }
            if (mode === 'clear') drawCenter('YARD CLEAR', 'SCORE ' + score, '');
            if (mode === 'over') drawCenter('GAME OVER', 'SCORE ' + score, 'START FOR TITLE');
            if (paused && mode === 'play') {
                rect(0, 0, W, H, 'rgba(0,0,0,0.45)');
                drawText('PAUSED', (W - textW('PAUSED', 2)) / 2, 104, '#ffffff', 2);
            }
        }
        if (hurtFlash > 0) rect(0, 0, W, H, 'rgba(180,40,30,0.18)');
        ctx.restore();
        consumeJust();
    };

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
        const map = {
            arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
            ' ': 'jump', enter: 'enter', escape: 'escape',
        };
        const name = map[k] || k;
        const watch = ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'j', 'k', 'jump', 'enter', 'escape', 'p', 'dash'];
        if (watch.includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z' || name === 'k' || name === 'w' || name === 'up') setKey('jump', true);
            if (name === 'x' || name === 'j') setKey('dash', true);
            if (name === ' ') setKey('jump', true);
            e.preventDefault();
        }
    });
    window.addEventListener('keyup', e => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = {
            arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
            ' ': 'jump', enter: 'enter', escape: 'escape',
        };
        const name = map[k] || k;
        setKey(name, false);
        if (name === 'z' || name === 'k' || name === 'w' || name === 'up' || name === ' ') setKey('jump', false);
        if (name === 'x' || name === 'j') setKey('dash', false);
    });

    const holdBtn = (id, name) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const down = e => {
            e.preventDefault();
            touch[name] = true;
            just[name] = true;
            if (name === 'jump') just.jump = true;
            if (name === 'dash') just.dash = true;
        };
        const up = () => { touch[name] = false; };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
    };
    holdBtn('yd-left', 'left');
    holdBtn('yd-right', 'right');
    holdBtn('yd-down', 'down');
    holdBtn('yd-jump', 'jump');
    holdBtn('yd-dash', 'dash');
    const startBtn = document.getElementById('yd-start');
    if (startBtn) startBtn.addEventListener('pointerdown', e => { e.preventDefault(); just.enter = true; });

    window.addEventListener('resize', fitCanvas);

    const api = {
        setActive(on) {
            active = !!on;
            canvas.classList.toggle('hidden', !active);
            const stage = document.getElementById('yarddash-stage');
            if (stage) stage.classList.toggle('hidden', !active);
            if (active) {
                mode = 'title';
                paused = false;
                last = 0;
                fitCanvas();
                cancelAnimationFrame(raf);
                raf = requestAnimationFrame(step);
            } else {
                cancelAnimationFrame(raf);
                raf = 0;
            }
        },
        isActive: () => active,
        debug: () => ({
            mode, stage: stageI, score, lives, biscuits, time, paused,
            x: player.x, y: player.y, vx: player.vx, vy: player.vy,
            grounded: player.grounded, rolling: player.rolling, loop: player.loop,
            dead: player.dead, inv: player.inv, camX, banner,
            bossHp: boss ? boss.hp : null, bossAlive: boss ? boss.alive : null,
            bossState: boss ? boss.state : null, bossX: boss ? boss.x : null,
            foes: foes.filter(f => f.alive).map(f => ({ kind: f.kind, x: f.x, y: f.y })),
            springs: springs.map(s => s.x),
            goalX, stageW,
            groundAhead: [12, 24, 36, 48, 64].map(dx => {
                const g = groundAt(player.x + dx);
                return g ? g.y : null;
            }),
            platAhead: plats.some(p => player.x + 28 >= p.x && player.x <= p.x + p.w && Math.abs(player.y - p.y) < 40),
        }),
        hurt: () => hurtPlayer(),
        kill: () => killPlayer(),
        warp: (i, x) => {
            if (mode === 'title') startGame();
            spawnStage(Math.max(0, Math.min(STAGES.length - 1, i | 0)), false);
            if (x != null) {
                player.x = x;
                const g = groundAt(x);
                if (g) player.y = g.y;
                camX = Math.max(0, player.x - 80);
            }
        },
    };
    window.AlanYardDash = api;
})();
