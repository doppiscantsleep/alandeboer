/* BRIDLE ROAD — an original 16-bit pasture hack-and-slash for alandeboer.computer.
   Pixel art, FM chiptune, and rules written for this site. No ripped assets. */
(() => {
    const W = 320, H = 224;
    const GROUND_TOP = 150;
    const GROUND_BOT = 206;
    const HI_KEY = 'bridleroad-hi';
    const canvas = document.getElementById('bridleroad-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { up: false, down: false, left: false, right: false, attack: false, jump: false, magic: false };

    let active = false;
    let raf = 0;
    let last = 0;
    let mode = 'title';
    let blink = 0;
    let shake = 0;
    let hitstop = 0;
    let paused = false;
    let banner = '';
    let bannerT = 0;
    let camX = 0;
    let lockX = 0;
    let lockOn = false;
    let waveI = 0;
    let stageI = 0;
    let goT = 0;
    let clearT = 0;
    let overT = 0;
    let contT = 0;
    let endT = 0;
    let score = 0;
    let hiScore = 0;
    let lives = 3;
    let continues = 2;
    let magic = 0;
    let spellT = 0;
    let hurtFlash = 0;
    let lastTap = { dir: 0, t: 0 };
    let runDir = 0;
    let runT = 0;

    try { hiScore = Math.max(0, parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0); } catch (e) { hiScore = 0; }

    const audio = { ctx: null, master: null, musicTimer: 0, musicStep: 0 };

    const soundOn = () => {
        const btn = document.getElementById('sound-btn');
        return !!(btn && btn.classList.contains('on'));
    };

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
        g.gain.exponentialRampToValueAtTime(vol || 0.14, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g).connect(audio.master);
        o.start(t0);
        o.stop(t0 + dur + 0.02);
    };

    const fmTone = (freq, dur, vol, ratio) => {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        const car = ac.createOscillator();
        const mod = ac.createOscillator();
        const modGain = ac.createGain();
        const g = ac.createGain();
        car.type = 'sine';
        mod.type = 'sine';
        car.frequency.setValueAtTime(freq, t0);
        mod.frequency.setValueAtTime(freq * (ratio || 2), t0);
        modGain.gain.setValueAtTime(freq * 1.6, t0);
        modGain.gain.exponentialRampToValueAtTime(freq * 0.2, t0 + dur);
        mod.connect(modGain).connect(car.frequency);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.07, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        car.connect(g).connect(audio.master);
        mod.start(t0);
        car.start(t0);
        mod.stop(t0 + dur + 0.02);
        car.stop(t0 + dur + 0.02);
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
        g.gain.value = vol || 0.1;
        src.connect(f).connect(g).connect(audio.master);
        src.start();
    };

    const sfx = {
        swing: () => { tone(240, 0.06, 'square', 0.1, 120); noiseBurst(0.04, 0.08, 1100); },
        hit: () => { tone(110, 0.08, 'square', 0.16, 50); noiseBurst(0.07, 0.12, 240); },
        jump: () => tone(340, 0.08, 'square', 0.08, 540),
        land: () => noiseBurst(0.04, 0.05, 280),
        hurt: () => { tone(150, 0.14, 'sawtooth', 0.15, 70); noiseBurst(0.08, 0.1, 180); },
        die: () => { tone(180, 0.35, 'sawtooth', 0.14, 48); },
        mount: () => { tone(180, 0.1, 'triangle', 0.1, 260); tone(90, 0.12, 'square', 0.08); },
        bray: () => { tone(220, 0.18, 'sawtooth', 0.12, 140); tone(160, 0.22, 'square', 0.08, 90); },
        magic: () => { fmTone(220, 0.28, 0.1, 3); fmTone(330, 0.32, 0.08, 2); noiseBurst(0.2, 0.1, 400); },
        pot: () => { tone(620, 0.08, 'square', 0.1, 920); },
        menu: () => tone(500, 0.08, 'square', 0.1, 740),
        go: () => { tone(392, 0.08, 'square', 0.1); tone(523, 0.12, 'square', 0.1); },
        clear: () => { fmTone(392, 0.12, 0.08, 2); fmTone(523, 0.16, 0.08, 2); fmTone(659, 0.2, 0.08, 2); },
        win: () => { [392, 494, 587, 784].forEach((n, i) => setTimeout(() => fmTone(n, 0.18, 0.08, 2), i * 110)); },
        lose: () => { tone(196, 0.22, 'square', 0.12, 98); tone(147, 0.3, 'triangle', 0.1, 70); },
        pause: () => tone(280, 0.08, 'triangle', 0.1, 200),
    };

    const MUSIC = {
        title: [196, 247, 294, 330, 294, 247, 220, 196, 175, 196, 247, 294, 330, 392, 330, 247],
        road: [165, 196, 220, 247, 220, 196, 175, 165, 147, 165, 196, 220, 247, 220, 196, 165],
        mill: [147, 175, 196, 220, 196, 175, 165, 147, 131, 147, 175, 196, 220, 247, 220, 175],
        keep: [131, 156, 175, 196, 175, 156, 147, 131, 123, 131, 156, 175, 196, 220, 196, 156],
        end: [262, 330, 392, 523, 494, 392, 330, 392, 440, 523, 587, 523, 494, 440, 392, 330],
    };

    const tickMusic = dt => {
        if (!active || !soundOn() || paused) { audio.musicTimer = 0; return; }
        if (mode !== 'title' && mode !== 'play' && mode !== 'clear' && mode !== 'intro' && mode !== 'ending') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        const bank = mode === 'title' ? MUSIC.title
            : mode === 'ending' ? MUSIC.end
            : stageI === 1 ? MUSIC.mill
            : stageI === 2 ? MUSIC.keep
            : MUSIC.road;
        audio.musicTimer = mode === 'title' ? 0.2 : 0.145;
        const i = audio.musicStep++;
        fmTone(bank[i % bank.length], 0.13, mode === 'title' ? 0.055 : 0.042, 2);
        if (i % 2 === 0) tone(bank[i % bank.length] / 2, 0.16, 'triangle', 0.045);
        if (i % 4 === 0) noiseBurst(0.02, 0.02, 2600);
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
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };

    const STAGES = [
        {
            name: 'PASTURE ROAD',
            len: 980,
            sky: ['#1a1430', '#2a2048', '#3a2a58'],
            ground: '#3a4a28',
            dirt: '#5a4a28',
            mounts: [{ kind: 'blade', x: 120, y: 178 }],
            locks: [
                { x: 210, foes: [{ kind: 'hedge', n: 2 }, { kind: 'pike', n: 1 }] },
                { x: 470, foes: [{ kind: 'hedge', n: 2 }, { kind: 'slinger', n: 1 }, { kind: 'thief', n: 1 }] },
                { x: 760, foes: [{ kind: 'pike', n: 2 }, { kind: 'hedge', n: 2 }] },
            ],
        },
        {
            name: 'MILL CROSSING',
            len: 1040,
            sky: ['#142038', '#1c3050', '#2a4060'],
            ground: '#2e4630',
            dirt: '#4a4030',
            mounts: [{ kind: 'tilly', x: 90, y: 184 }],
            locks: [
                { x: 230, foes: [{ kind: 'slinger', n: 2 }, { kind: 'hedge', n: 2 }] },
                { x: 500, foes: [{ kind: 'thief', n: 1 }, { kind: 'pike', n: 2 }, { kind: 'hedge', n: 1 }] },
                { x: 820, foes: [{ kind: 'harrow', n: 1 }, { kind: 'hedge', n: 2 }] },
            ],
        },
        {
            name: 'HILL KEEP',
            len: 1100,
            sky: ['#1a1028', '#2a1838', '#3a2040'],
            ground: '#3a3428',
            dirt: '#4a3a28',
            mounts: [{ kind: 'frank', x: 80, y: 176 }, { kind: 'murray', x: 150, y: 190 }],
            locks: [
                { x: 240, foes: [{ kind: 'pike', n: 2 }, { kind: 'slinger', n: 2 }] },
                { x: 520, foes: [{ kind: 'thief', n: 2 }, { kind: 'hedge', n: 2 }] },
                { x: 860, foes: [{ kind: 'reeve', n: 1 }, { kind: 'pike', n: 1 }] },
            ],
        },
    ];

    const KINDS = {
        hedge: { hp: 5, spd: 42, dmg: 1, reach: 18, tell: 0.5, recover: 0.4, w: 14, h: 30, score: 100, pal: ['#4a6a28', '#2a4018', '#e0b890', '#1a2010', '#c8d070'] },
        pike: { hp: 6, spd: 48, dmg: 1, reach: 26, tell: 0.44, recover: 0.36, w: 13, h: 32, score: 140, pal: ['#6a3a28', '#3a2014', '#e0c0a0', '#181410', '#d8a060'] },
        slinger: { hp: 4, spd: 36, dmg: 1, reach: 16, tell: 0.54, recover: 0.48, w: 13, h: 30, score: 160, pal: ['#3a4a78', '#1c2848', '#e0b890', '#101420', '#90b0e0'] },
        thief: { hp: 5, spd: 66, dmg: 1, reach: 16, tell: 0.34, recover: 0.28, w: 13, h: 30, score: 180, pal: ['#5a2848', '#301428', '#e0b890', '#140c14', '#e080b0'] },
        harrow: { hp: 22, spd: 34, dmg: 2, reach: 24, tell: 0.64, recover: 0.48, w: 22, h: 40, score: 800, pal: ['#7a5a28', '#3a2a14', '#e8c8a0', '#181008', '#f0d070'] },
        reeve: { hp: 30, spd: 42, dmg: 2, reach: 22, tell: 0.52, recover: 0.4, w: 20, h: 40, score: 1500, pal: ['#8a2030', '#401018', '#e8c0a0', '#14080c', '#f0c060'] },
    };

    const MOUNT_KINDS = {
        blade: { name: 'BLADE', spd: 118, hp: 8, atk: 'charge', color: '#2a2420', mane: '#1a1410', pale: '#d8c8a8' },
        frank: { name: 'FRANK', spd: 78, hp: 12, atk: 'stomp', color: '#8a5a28', mane: '#3a2410', pale: '#e8d0a0' },
        murray: { name: 'MURRAY', spd: 96, hp: 8, atk: 'kick', color: '#c8b070', mane: '#6a5028', pale: '#f0e0b8' },
        tilly: { name: 'TILLY', spd: 64, hp: 14, atk: 'bray', color: '#8e9498', mane: '#3e4244', pale: '#f0ece4', donkey: true },
    };

    const player = {
        x: 48, y: 178, vx: 0, vy: 0, z: 0, vz: 0,
        face: 1, hp: 12, max: 12, state: 'idle', t: 0, inv: 0,
        combo: 0, comboT: 0, alive: true, mount: null, run: false,
    };
    let foes = [];
    let mounts = [];
    let bits = [];
    let drops = [];
    let shots = [];
    let flakes = [];

    const held = name => !!(keys[name] || touch[name]);
    const tapped = name => !!just[name];

    const saveHi = () => {
        if (score > hiScore) {
            hiScore = score;
            try { localStorage.setItem(HI_KEY, String(hiScore)); } catch (e) {}
        }
    };

    const spawnFlakes = () => {
        flakes = [];
        for (let i = 0; i < 28; i++) {
            flakes.push({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.1, v: 8 + Math.random() * 16 });
        }
    };

    const burst = (x, y, color, n) => {
        for (let i = 0; i < n; i++) {
            bits.push({
                x, y, vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 50,
                life: 0.28 + Math.random() * 0.2, color,
            });
        }
    };

    const makeFoe = (kind, x, y) => {
        const k = KINDS[kind];
        return {
            kind, x, y, vx: 0, z: 0, face: -1,
            hp: k.hp, max: k.hp, state: 'walk', t: 0, inv: 0,
            think: 0.25 + Math.random() * 0.45, alive: true, mount: null, stun: 0,
        };
    };

    const makeMount = (kind, x, y) => ({
        kind, x, y, face: 1, rider: null, hp: MOUNT_KINDS[kind].hp, t: 0, vx: 0,
    });

    const resetPlayer = keepScore => {
        player.x = camX + 48;
        player.y = 178;
        player.vx = 0;
        player.vy = 0;
        player.z = 0;
        player.vz = 0;
        player.face = 1;
        player.hp = player.max;
        player.state = 'idle';
        player.t = 0;
        player.inv = 1.15;
        player.combo = 0;
        player.alive = true;
        player.mount = null;
        player.run = false;
        if (!keepScore) score = 0;
    };

    const startStage = i => {
        stageI = i;
        waveI = 0;
        camX = 0;
        lockX = 0;
        lockOn = false;
        foes = [];
        drops = [];
        bits = [];
        shots = [];
        mounts = STAGES[i].mounts.map(m => makeMount(m.kind, m.x, m.y));
        goT = 1.35;
        clearT = 0;
        mode = 'intro';
        resetPlayer(true);
        banner = STAGES[i].name;
        bannerT = 1.35;
        sfx.go();
    };

    const startGame = () => {
        score = 0;
        lives = 3;
        continues = 2;
        magic = 0;
        startStage(0);
        sfx.menu();
    };

    const spawnWave = () => {
        const stage = STAGES[stageI];
        const lock = stage.locks[waveI];
        if (!lock) return;
        lockOn = true;
        lockX = lock.x;
        let n = 0;
        lock.foes.forEach(group => {
            for (let i = 0; i < group.n; i++) {
                const side = n % 2 === 0 ? 1 : -1;
                const x = clamp(lock.x + 78 + side * (36 + n * 16), camX + 28, camX + W - 28);
                const y = GROUND_TOP + 12 + ((n * 15) % (GROUND_BOT - GROUND_TOP - 18));
                foes.push(makeFoe(group.kind, x, y));
                n++;
            }
        });
        if (Math.random() < 0.75) {
            drops.push({ x: lock.x + 18, y: 188, kind: Math.random() < 0.55 ? 'pot' : 'bread', life: 14 });
        }
    };

    const livingFoes = () => foes.filter(f => f.alive);
    const attackingCount = () => foes.filter(f => f.alive && (f.state === 'tell' || f.state === 'attack')).length;

    const nearMount = () => {
        let best = null, bestD = 22;
        mounts.forEach(m => {
            if (m.rider) return;
            const d = Math.hypot(m.x - player.x, (m.y - player.y) * 1.4);
            if (d < bestD) { best = m; bestD = d; }
        });
        return best;
    };

    const dismount = (knock) => {
        if (!player.mount) return;
        const m = player.mount;
        m.rider = null;
        player.mount = null;
        player.z = knock ? 10 : 0;
        player.vz = knock ? 80 : 0;
        player.x += player.face * -10;
        player.state = knock ? 'hurt' : 'idle';
        player.t = knock ? 0.35 : 0;
        if (knock) player.inv = Math.max(player.inv, 0.7);
        sfx.mount();
    };

    const tryMount = () => {
        if (player.mount || player.z > 2) return false;
        const m = nearMount();
        if (!m) return false;
        m.rider = 'player';
        player.mount = m;
        player.x = m.x;
        player.y = m.y;
        player.state = 'idle';
        sfx.mount();
        banner = MOUNT_KINDS[m.kind].name;
        bannerT = 0.7;
        return true;
    };

    const hurtPlayer = (dmg, fromX) => {
        if (!player.alive || player.inv > 0 || mode !== 'play') return;
        if (player.mount) {
            const m = player.mount;
            m.hp -= dmg;
            player.inv = 0.55;
            hitstop = 0.06;
            shake = 0.18;
            sfx.hurt();
            if (m.hp <= 0 || Math.random() < 0.55) dismount(true);
            return;
        }
        player.hp -= dmg;
        player.inv = 0.78;
        player.state = 'hurt';
        player.t = 0.32;
        player.vx = (player.x < fromX ? -1 : 1) * 90;
        hitstop = 0.07;
        shake = 0.2;
        hurtFlash = 0.16;
        sfx.hurt();
        if (player.hp <= 0) killPlayer();
    };

    const killPlayer = () => {
        if (!player.alive) return;
        player.alive = false;
        player.hp = 0;
        player.state = 'down';
        player.t = 0;
        if (player.mount) dismount(false);
        sfx.die();
        lives -= 1;
        if (lives > 0) {
            setTimeout(() => {
                if (mode !== 'play') return;
                resetPlayer(true);
            }, 900);
        } else if (continues > 0) {
            mode = 'continue';
            contT = 9;
        } else {
            mode = 'over';
            overT = 0;
            saveHi();
            sfx.lose();
        }
    };

    const hitFoe = (f, dmg, knock, stun) => {
        if (!f.alive || f.inv > 0) return;
        f.hp -= dmg;
        f.inv = 0.18;
        f.state = 'hurt';
        f.t = 0.22;
        f.x += knock;
        f.stun = stun || 0;
        if (f.mount) {
            f.mount.rider = null;
            f.mount = null;
        }
        hitstop = 0.055;
        shake = 0.12;
        burst(f.x, f.y - 16, '#f0e0a0', 6);
        sfx.hit();
        score += 20;
        if (f.hp <= 0) {
            f.alive = false;
            score += KINDS[f.kind].score;
            burst(f.x, f.y - 12, KINDS[f.kind].pal[0], 10);
            if (Math.random() < 0.42) drops.push({ x: f.x, y: f.y, kind: 'pot', life: 10 });
            else if (Math.random() < 0.18) drops.push({ x: f.x, y: f.y, kind: 'bread', life: 10 });
        }
    };

    const playerReach = () => {
        if (player.mount) {
            const atk = MOUNT_KINDS[player.mount.kind].atk;
            return atk === 'charge' ? 28 : atk === 'stomp' ? 22 : atk === 'bray' ? 36 : 24;
        }
        if (player.state === 'runatk') return 26;
        if (player.state === 'jatk') return 22;
        return 20 + player.combo * 2;
    };

    const doAttack = () => {
        if (!player.alive || player.state === 'hurt' || player.state === 'down') return;
        if (player.mount) {
            if (player.state === 'attack') return;
            player.state = 'attack';
            player.t = 0;
            const atk = MOUNT_KINDS[player.mount.kind].atk;
            if (atk === 'bray') sfx.bray();
            else sfx.swing();
            return;
        }
        if (player.z > 2) {
            player.state = 'jatk';
            player.t = 0;
            sfx.swing();
            return;
        }
        if (player.run) {
            player.state = 'runatk';
            player.t = 0;
            player.run = false;
            sfx.swing();
            return;
        }
        if (player.state === 'attack' && player.t < 0.22) return;
        player.combo = player.comboT > 0 ? (player.combo + 1) % 3 : 0;
        player.comboT = 0.34;
        player.state = 'attack';
        player.t = 0;
        sfx.swing();
    };

    const doJump = () => {
        if (!player.alive || player.state === 'hurt' || player.state === 'down') return;
        if (player.mount) { dismount(false); return; }
        if (tryMount()) return;
        if (player.z > 0) return;
        player.vz = 168;
        player.z = 1;
        player.state = 'jump';
        sfx.jump();
    };

    const doMagic = () => {
        if (!player.alive || magic <= 0 || spellT > 0 || mode !== 'play') return;
        const power = magic;
        magic = 0;
        spellT = 0.55;
        shake = 0.28;
        sfx.magic();
        livingFoes().forEach(f => hitFoe(f, 2 + power, player.face * 18, 0.35));
        shots = [];
    };

    const strikeNow = () => {
        const reach = playerReach();
        const dmg = player.mount
            ? (MOUNT_KINDS[player.mount.kind].atk === 'stomp' ? 3 : 2)
            : player.state === 'runatk' ? 3
            : player.state === 'jatk' ? 2
            : 1 + (player.combo === 2 ? 1 : 0);
        const knock = player.face * (player.state === 'runatk' || (player.mount && MOUNT_KINDS[player.mount.kind].atk === 'charge') ? 28 : 16);
        livingFoes().forEach(f => {
            const dy = Math.abs(f.y - player.y);
            const dx = (f.x - player.x) * player.face;
            const wide = player.mount && MOUNT_KINDS[player.mount.kind].atk === 'bray';
            if (wide) {
                if (Math.hypot(f.x - player.x, (f.y - player.y) * 1.2) < reach) hitFoe(f, 2, (f.x < player.x ? -1 : 1) * 20, 0.7);
            } else if (dy < 12 && dx > -6 && dx < reach) {
                hitFoe(f, dmg, knock, player.mount && MOUNT_KINDS[player.mount.kind].atk === 'stomp' ? 0.45 : 0);
            }
        });
    };

    const updatePlayer = dt => {
        if (!player.alive) { player.t += dt; return; }
        player.inv = Math.max(0, player.inv - dt);
        player.comboT = Math.max(0, player.comboT - dt);
        player.t += dt;
        runT = Math.max(0, runT - dt);

        if (player.state === 'hurt') {
            player.x += player.vx * dt;
            player.vx *= 0.86;
            if (player.t > 0.32) player.state = 'idle';
        } else if (player.state === 'attack' || player.state === 'jatk' || player.state === 'runatk') {
            const hitAt = player.state === 'attack' && player.mount ? 0.12 : 0.1;
            if (player.t >= hitAt && player.t - dt < hitAt) strikeNow();
            const dur = player.state === 'runatk' ? 0.28 : player.mount ? 0.3 : 0.22 + player.combo * 0.02;
            if (player.t > dur) player.state = player.z > 0 ? 'jump' : 'idle';
            if (player.state === 'runatk') player.x += player.face * 70 * dt;
        }

        const busy = player.state === 'hurt' || player.state === 'attack' || player.state === 'runatk';
        let mx = 0, my = 0;
        if (!busy && player.state !== 'jatk') {
            if (held('left') || held('a')) mx -= 1;
            if (held('right') || held('d')) mx += 1;
            if (held('up') || held('w')) my -= 1;
            if (held('down') || held('s')) my += 1;
        }
        if (mx) player.face = mx;
        if ((tapped('left') || tapped('a')) && lastTap.dir === -1 && blink - lastTap.t < 0.22) { player.run = true; runDir = -1; runT = 0.55; }
        if ((tapped('right') || tapped('d')) && lastTap.dir === 1 && blink - lastTap.t < 0.22) { player.run = true; runDir = 1; runT = 0.55; }
        if (tapped('left') || tapped('a')) { lastTap.dir = -1; lastTap.t = blink; }
        if (tapped('right') || tapped('d')) { lastTap.dir = 1; lastTap.t = blink; }
        if (runT <= 0) player.run = false;
        if (player.run && mx === 0) { mx = runDir; player.face = runDir; }

        const spd = player.mount ? MOUNT_KINDS[player.mount.kind].spd : (player.run ? 108 : 64);
        if (!busy) {
            player.x += mx * spd * dt;
            player.y += my * (player.mount ? 42 : 48) * dt;
        }
        player.y = clamp(player.y, GROUND_TOP + 8, GROUND_BOT - 4);
        const minX = lockOn ? lockX : camX + 16;
        const maxX = lockOn ? lockX + W - 18 : STAGES[stageI].len - 20;
        player.x = clamp(player.x, minX, Math.min(maxX, camX + W - 16));

        if (player.z > 0 || player.vz > 0) {
            player.vz -= 420 * dt;
            player.z += player.vz * dt;
            if (player.z <= 0) {
                player.z = 0;
                player.vz = 0;
                if (player.state === 'jump' || player.state === 'jatk') player.state = 'idle';
                sfx.land();
            }
        }

        if (player.mount) {
            player.mount.x = player.x;
            player.mount.y = player.y;
            player.mount.face = player.face;
        }

        if (tapped('attack') || tapped('z') || tapped('j')) doAttack();
        if (tapped('jump') || tapped('x') || tapped('k') || tapped('cjump')) doJump();
        if (tapped('magic') || tapped('c') || tapped('l')) doMagic();

        drops.forEach(d => {
            if (d.taken) return;
            if (Math.abs(d.x - player.x) < 12 && Math.abs(d.y - player.y) < 12 && player.z < 8) {
                d.taken = true;
                if (d.kind === 'pot') { magic = Math.min(3, magic + 1); sfx.pot(); score += 50; }
                else { player.hp = Math.min(player.max, player.hp + 4); sfx.pot(); score += 40; }
            }
        });
    };

    const updateFoes = dt => {
        foes.forEach(f => {
            if (!f.alive) return;
            f.inv = Math.max(0, f.inv - dt);
            f.stun = Math.max(0, f.stun - dt);
            f.t += dt;
            f.think -= dt;
            const k = KINDS[f.kind];
            if (f.stun > 0) return;
            if (f.state === 'hurt') {
                if (f.t > 0.22) f.state = 'walk';
                return;
            }
            if (f.state === 'tell') {
                if (f.t >= k.tell) {
                    f.state = 'attack';
                    f.t = 0;
                    if (f.kind === 'slinger') {
                        shots.push({ x: f.x, y: f.y - 14, vx: f.face * 110, life: 1.4, dmg: 1 });
                    }
                }
                return;
            }
            if (f.state === 'attack') {
                if (f.kind !== 'slinger' && f.t > 0.08 && f.t < 0.2) {
                    const dx = (player.x - f.x) * f.face;
                    if (player.alive && player.inv <= 0 && Math.abs(player.y - f.y) < 11 && dx > 0 && dx < k.reach && player.z < 12) {
                        hurtPlayer(k.dmg, f.x);
                    }
                }
                if (f.kind === 'reeve' && f.t < 0.28) f.x += f.face * 70 * dt;
                if (f.t > k.recover) f.state = 'walk';
                return;
            }

            if (f.kind === 'thief' && !f.mount) {
                const free = mounts.find(m => !m.rider && Math.hypot(m.x - f.x, m.y - f.y) < 16);
                if (free) {
                    free.rider = f;
                    f.mount = free;
                    f.x = free.x;
                    f.y = free.y;
                }
            }

            const tx = player.x;
            const ty = player.y;
            const dx = tx - f.x;
            const dy = ty - f.y;
            f.face = dx >= 0 ? 1 : -1;
            const dist = Math.hypot(dx, dy * 1.3);
            const spd = f.mount ? MOUNT_KINDS[f.mount.kind].spd * 0.72 : k.spd;
            if (dist > k.reach - 2) {
                f.x += Math.sign(dx) * spd * dt;
                f.y += Math.sign(dy) * spd * 0.7 * dt;
            } else if (f.think <= 0 && attackingCount() < 2 && player.alive) {
                f.state = 'tell';
                f.t = 0;
                f.think = 0.55 + Math.random() * 0.5;
            } else if (dist < k.reach - 6) {
                f.x -= Math.sign(dx) * spd * 0.4 * dt;
            }
            f.y = clamp(f.y, GROUND_TOP + 8, GROUND_BOT - 4);
            f.x = clamp(f.x, camX + 10, camX + W - 10);
            if (f.mount) {
                f.mount.x = f.x;
                f.mount.y = f.y;
                f.mount.face = f.face;
                if (player.alive && player.inv <= 0 && Math.abs(player.x - f.x) < 16 && Math.abs(player.y - f.y) < 10 && player.z < 10) {
                    hurtPlayer(1, f.x);
                }
            }
        });

        shots.forEach(s => {
            s.x += s.vx * dt;
            s.life -= dt;
            if (player.alive && player.inv <= 0 && Math.abs(s.x - player.x) < 8 && Math.abs(s.y - (player.y - 14 - player.z)) < 10) {
                hurtPlayer(s.dmg, s.x);
                s.life = 0;
            }
        });
        shots = shots.filter(s => s.life > 0 && s.x > camX - 10 && s.x < camX + W + 10);
    };

    const updateCam = dt => {
        if (lockOn) {
            camX += (lockX - camX) * Math.min(1, dt * 6);
            if (livingFoes().length === 0) {
                lockOn = false;
                waveI += 1;
                if (waveI >= STAGES[stageI].locks.length) {
                    mode = 'clear';
                    clearT = 0;
                    sfx.clear();
                    score += 500;
                } else {
                    goT = 1.1;
                    banner = 'GO';
                    bannerT = 1.1;
                }
            }
        } else if (mode === 'play') {
            const target = clamp(player.x - 90, 0, STAGES[stageI].len - W);
            camX += (target - camX) * Math.min(1, dt * 5);
            const lock = STAGES[stageI].locks[waveI];
            if (lock && player.x > lock.x - 20) spawnWave();
        }
    };

    const drawSky = stage => {
        rect(0, 0, W, H, stage.sky[0]);
        rect(0, 36, W, 50, stage.sky[1]);
        rect(0, 86, W, 64, stage.sky[2]);
        for (let i = 0; i < 18; i++) {
            const x = ((i * 47 - camX * 0.15) % (W + 20) + W + 20) % (W + 20) - 10;
            rect(x, 18 + (i * 13) % 40, 2, 2, '#d8d0f0');
        }
        for (let i = 0; i < 8; i++) {
            const x = ((i * 70 - camX * 0.28) % (W + 40) + W + 40) % (W + 40) - 20;
            rect(x + 14, 92, 6, 28, '#5a3a20');
            rect(x, 70, 34, 24, '#2a4a22');
            rect(x + 6, 58, 22, 16, '#356028');
            rect(x + 12, 50, 12, 12, '#3e7030');
        }
        for (let i = 0; i < 10; i++) {
            const x = ((i * 54 - camX * 0.5) % (W + 30) + W + 30) % (W + 30) - 16;
            rect(x, 118, 4, 32, '#6a4a28');
            rect(x - 8, 128, 22, 3, '#8a6a38');
        }
        if (stageI === 1) {
            const mx = ((180 - camX * 0.35) % 420 + 420) % 420 - 40;
            rect(mx, 78, 56, 52, '#5a4030');
            rect(mx + 18, 52, 18, 28, '#6a5040');
            rect(mx + 23, 38, 8, 16, '#c8c0b0');
            rect(mx + 8, 98, 12, 32, '#2a2018');
            rect(mx + 36, 92, 10, 10, '#d8c070');
        }
        if (stageI === 2) {
            const kx = ((200 - camX * 0.3) % 460 + 460) % 460 - 50;
            rect(kx, 62, 78, 68, '#3a3040');
            rect(kx + 8, 44, 18, 20, '#4a3848');
            rect(kx + 52, 44, 18, 20, '#4a3848');
            rect(kx + 30, 92, 16, 38, '#1a1018');
            rect(kx + 14, 74, 10, 10, '#c8a050');
            rect(kx + 54, 74, 10, 10, '#c8a050');
        }
    };

    const drawGround = stage => {
        rect(0, GROUND_TOP, W, H - GROUND_TOP, stage.ground);
        rect(0, GROUND_TOP, W, 4, '#2a3818');
        for (let i = 0; i < 20; i++) {
            const x = ((i * 28 - camX) % (W + 20) + W + 20) % (W + 20) - 10;
            rect(x, GROUND_TOP + 18 + (i % 3) * 10, 10, 2, stage.dirt);
        }
        rect(0, H - 16, W, 16, '#1a1810');
    };

    const drawMountAt = (x, y, face, kind, rider) => {
        const k = MOUNT_KINDS[kind];
        const f = face < 0 ? -1 : 1;
        const donkey = !!k.donkey;
        const bw = donkey ? 22 : 28;
        rect(x - bw / 2, y - 18, bw, 12, k.color);
        rect(x - bw / 2 + 1, y - 20, bw - 2, 3, k.mane);
        rect(x + f * 10, y - 26, 7, 12, k.color);
        rect(x + f * 15, y - 24, 8, 6, k.color);
        rect(x + f * 21, y - 23, 4, 4, k.pale);
        rect(x + f * 23, y - 22, 2, 2, '#1a1410');
        rect(x - 11, y - 7, 4, 12, k.color);
        rect(x - 5, y - 7, 4, 12, k.color);
        rect(x + 3, y - 7, 4, 12, k.color);
        rect(x + 9, y - 7, 4, 12, k.color);
        rect(x - 11, y + 4, 4, 2, '#1a1410');
        rect(x - 5, y + 4, 4, 2, '#1a1410');
        rect(x + 3, y + 4, 4, 2, '#1a1410');
        rect(x + 9, y + 4, 4, 2, '#1a1410');
        rect(x - f * 16, y - 20, 6, 12, k.mane);
        if (donkey) {
            rect(x + f * 14, y - 34, 3, 11, k.pale);
            rect(x + f * 19, y - 34, 3, 11, k.pale);
            rect(x + f * 15, y - 33, 1, 8, k.mane);
            rect(x + f * 20, y - 33, 1, 8, k.mane);
        } else {
            rect(x + f * 12, y - 30, 3, 6, k.mane);
            rect(x + f * 8, y - 28, 8, 3, k.mane);
        }
        rect(x - 6, y - 22, 12, 4, rider ? '#6a3018' : '#c45a28');
        rect(x - 4, y - 23, 8, 2, rider ? '#3a2418' : '#e0a050');
    };

    const drawMount = (m, lift) => {
        drawMountAt((m.x - camX) | 0, (m.y - (lift || 0)) | 0, m.face, m.kind, !!m.rider);
    };

    const drawPersonAt = (px, py, face, pal, pose, big) => {
        const s = big ? 1.2 : 1;
        const f = face < 0 ? -1 : 1;
        const h = (34 * s) | 0;
        rect(px - 6, py - h + 12, 12, 12, pal[0]);
        rect(px - 5, py - h + 2, 10, 10, pal[2]);
        rect(px - 6, py - h - 2, 12, 5, pal[3]);
        rect(px - 4, py - h + 6, 2, 2, '#1a1410');
        rect(px + 2, py - h + 6, 2, 2, '#1a1410');
        rect(px - 6, py - 12, 5, 12, pal[1]);
        rect(px + 1, py - 12, 5, 12, pal[1]);
        rect(px - 6, py - 1, 5, 2, '#201810');
        rect(px + 1, py - 1, 5, 2, '#201810');
        rect(px - 10, py - h + 14, 4, 10, pal[2]);
        rect(px + 6, py - h + 14, 4, 10, pal[2]);
        if (pose === 'tell') {
            rect(px + f * 8, py - h - 6, 4, 16, pal[4]);
            rect(px + f * 8, py - h - 10, 10, 5, pal[4]);
            rect(px - 9, py - h - 8, 18, 3, '#ffe56a');
        } else if (pose === 'attack') {
            rect(px + f * 8, py - 22, 16, 3, '#e8eef4');
            rect(px + f * 20, py - 26, 5, 10, '#c8d0d8');
            rect(px + f * 6, py - 20, 4, 8, pal[2]);
        } else if (pose === 'hurt') {
            rect(px - 7, py - h + 10, 14, 12, '#f0d0d0');
        } else {
            rect(px + f * 8, py - 22, 3, 14, '#c8d0d8');
            rect(px + f * 8, py - 24, 9, 3, '#e8eef4');
        }
    };

    const drawPerson = (x, y, z, face, pal, pose, big) => {
        drawPersonAt((x - camX) | 0, (y - z) | 0, face, pal, pose, big);
    };

    const drawWren = () => {
        if (!player.alive && player.t > 0.8 && lives <= 0) return;
        const pal = ['#c45a28', '#6a3018', '#e0b890', '#3a2418', '#d8e0e8'];
        const flash = player.inv > 0 && ((blink * 16) | 0) % 2 === 0;
        if (flash) return;
        if (player.mount) {
            drawMount(player.mount, player.z);
            const x = (player.x - camX) | 0;
            const y = (player.y - player.z - 20) | 0;
            const f = player.face < 0 ? -1 : 1;
            rect(x - 5, y - 14, 10, 12, pal[0]);
            rect(x - 4, y - 24, 8, 10, pal[2]);
            rect(x - 5, y - 28, 10, 5, pal[3]);
            rect(x - 3, y - 20, 2, 2, '#1a1410');
            rect(x + 2, y - 20, 2, 2, '#1a1410');
            if (player.state === 'attack') {
                rect(x + f * 8, y - 16, 14, 3, '#e8eef4');
                rect(x + f * 20, y - 20, 5, 10, '#c8d0d8');
            } else {
                rect(x + f * 6, y - 14, 3, 12, '#c8d0d8');
            }
            return;
        }
        const pose = player.state === 'hurt' ? 'hurt' : player.state === 'attack' || player.state === 'jatk' || player.state === 'runatk' ? 'attack' : 'idle';
        drawPerson(player.x, player.y, player.z, player.face, pal, pose, false);
        if (player.state === 'attack' || player.state === 'jatk' || player.state === 'runatk') {
            rect((player.x - camX + player.face * 10) | 0, (player.y - player.z - 20) | 0, 10, 3, '#e8eef4');
        }
    };

    const drawFoes = () => {
        foes.filter(f => f.alive).sort((a, b) => a.y - b.y).forEach(f => {
            if (f.mount) drawMount(f.mount, 0);
            const pose = f.state === 'tell' ? 'tell' : f.state === 'attack' ? 'attack' : f.state === 'hurt' ? 'hurt' : 'idle';
            drawPerson(f.x, f.y, 0, f.face, KINDS[f.kind].pal, pose, f.kind === 'harrow' || f.kind === 'reeve');
            if (f.state === 'tell') {
                const x = (f.x - camX) | 0;
                rect(x - 8, f.y - 42, 16, 3, '#ffe56a');
            }
            if (f.kind === 'harrow' || f.kind === 'reeve') {
                const x = (f.x - camX - 12) | 0;
                rect(x, f.y - 48, 24, 3, '#201018');
                rect(x, f.y - 48, (24 * f.hp / f.max) | 0, 3, '#e05050');
            }
        });
    };

    const drawHud = () => {
        rect(0, 0, W, 16, 'rgba(8,10,18,0.82)');
        drawText('WREN', 4, 4, '#f0d0a0', 1);
        for (let i = 0; i < player.max; i++) rect(32 + i * 5, 6, 4, 5, i < player.hp ? '#e05040' : '#402028');
        drawText('L' + lives, 100, 4, '#ffffff', 1);
        drawText('M', 124, 4, '#90d0ff', 1);
        for (let i = 0; i < 3; i++) rect(134 + i * 7, 6, 6, 5, i < magic ? '#70b8ff' : '#203048');
        const sc = String(score).padStart(6, '0');
        drawText(sc, W - 8 - textW(sc, 1), 4, '#ffe56a', 1);
        drawText('HI ' + String(hiScore).padStart(6, '0'), 168, 4, '#9ec0ff', 1);
        if (player.mount) drawText(MOUNT_KINDS[player.mount.kind].name, 4, H - 12, '#f0d0a0', 1);
        else drawText('Z AXE  X JUMP  C MAGIC', 4, H - 12, '#c8b890', 1);
    };

    const drawTitle = () => {
        rect(0, 0, W, H, '#1a1430');
        for (let i = 0; i < 30; i++) rect((i * 41) % W, (i * 23 + blink * 10) % H, 2, 2, '#d8d0f0');
        rect(0, 162, W, 62, '#3a4a28');
        rect(0, 162, W, 4, '#2a3818');
        drawMountAt(54, 198, 1, 'blade', true);
        drawPersonAt(50, 188, 1, ['#c45a28', '#6a3018', '#e0b890', '#3a2418', '#d8e0e8'], 'idle', false);
        drawText('BRIDLE ROAD', 62, 22, '#ffe56a', 3);
        drawText('A PASTURE HACK AND SLASH', 70, 52, '#d8c8a0', 1);
        drawText('WREN  BLADE  FRANK', 86, 70, '#f0d0a0', 1);
        drawText('MURRAY  AND  TILLY', 86, 82, '#f0d0a0', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('PRESS START', 116, 100, '#ffffff', 1);
        drawText('ARROWS MOVE   Z AXE', 78, 116, '#c8b890', 1);
        drawText('X JUMP OR MOUNT  C MAGIC', 62, 128, '#c8b890', 1);
        drawText('DOUBLE TAP TO RUN', 92, 140, '#c8b890', 1);
        drawText('HI ' + String(hiScore).padStart(6, '0'), 122, 196, '#9ec0ff', 1);
        drawText('ORIGINAL GAME', 116, 210, '#d8e0b0', 1);
    };

    const drawCenter = (a, b, c) => {
        rect(24, 70, 272, 80, 'rgba(8,10,18,0.88)');
        drawText(a, (W - textW(a, 2)) / 2, 82, '#ffe56a', 2);
        if (b) drawText(b, (W - textW(b, 1)) / 2, 108, '#ffffff', 1);
        if (c) drawText(c, (W - textW(c, 1)) / 2, 124, '#c8b890', 1);
    };

    const drawEnding = () => {
        rect(0, 0, W, H, '#1a2040');
        rect(0, 150, W, 74, '#3a4a28');
        drawMountAt(48, 196, 1, 'tilly', false);
        drawMountAt(118, 196, 1, 'blade', false);
        drawMountAt(196, 196, 1, 'frank', false);
        drawMountAt(268, 196, 1, 'murray', false);
        drawText('THE ROAD IS QUIET', 70, 36, '#ffe56a', 2);
        drawText('WREN WALKS THE FENCE HOME', 58, 64, '#f0d0a0', 1);
        drawText('BLADE FRANK MURRAY TILLY', 62, 80, '#d8c8a0', 1);
        drawText('SCORE ' + score, 116, 108, '#ffffff', 1);
        drawText('HI ' + hiScore, 128, 122, '#9ec0ff', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', 104, 200, '#ffffff', 1);
    };

    const fitCanvas = () => {
        const narrow = window.innerWidth <= 960;
        const top = narrow ? 152 : 188;
        const bottom = narrow ? 188 : 16;
        let scale = Math.min(
            (window.innerWidth - (narrow ? 8 : 20)) / W,
            (window.innerHeight - top - bottom) / H
        );
        scale = narrow ? Math.max(1, scale) : Math.max(1, Math.floor(scale) || 1);
        canvas.style.position = 'absolute';
        canvas.style.left = '50%';
        canvas.style.top = top + 'px';
        canvas.style.transform = 'translateX(-50%)';
        canvas.style.setProperty('width', W * scale + 'px', 'important');
        canvas.style.setProperty('height', H * scale + 'px', 'important');
    };

    const consumeJust = () => {
        Object.keys(just).forEach(k => { just[k] = false; });
    };

    const clearInput = () => {
        Object.keys(keys).forEach(k => { keys[k] = false; });
        Object.keys(just).forEach(k => { just[k] = false; });
        Object.keys(touch).forEach(k => { touch[k] = false; });
        runT = 0;
        player.run = false;
    };

    const handleMenus = () => {
        const start = tapped('enter') || tapped(' ') || tapped('z') || tapped('jump') || tapped('attack');
        if (mode === 'title' && start) startGame();
        else if (mode === 'over' && start) { mode = 'title'; sfx.menu(); }
        else if (mode === 'ending' && start) { mode = 'title'; sfx.menu(); }
        else if (mode === 'continue' && start) {
            continues -= 1;
            lives = 3;
            magic = Math.max(magic, 1);
            mode = 'play';
            resetPlayer(true);
            sfx.menu();
        } else if ((mode === 'play' || mode === 'intro') && (tapped('escape') || tapped('p') || tapped('enter'))) {
            paused = !paused;
            sfx.pause();
        }
    };

    const step = ts => {
        if (!active) return;
        raf = requestAnimationFrame(step);
        const now = ts / 1000;
        let dt = last ? Math.min(0.033, now - last) : 0.016;
        last = now;
        blink += dt;
        if (hitstop > 0) { hitstop -= dt; dt = 0; }
        shake = Math.max(0, shake - dt);
        bannerT = Math.max(0, bannerT - dt);
        spellT = Math.max(0, spellT - dt);
        hurtFlash = Math.max(0, hurtFlash - dt);

        handleMenus();

        if (!paused && dt > 0) {
            tickMusic(dt);
            flakes.forEach(f => { f.y += f.v * dt; if (f.y > H) { f.y = -2; f.x = Math.random() * W; } });
            bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 180 * dt; b.life -= dt; });
            bits = bits.filter(b => b.life > 0);
            drops.forEach(d => { d.life -= dt; });
            drops = drops.filter(d => !d.taken && d.life > 0);

            if (mode === 'intro') {
                goT -= dt;
                if (goT <= 0) mode = 'play';
            } else if (mode === 'play') {
                updatePlayer(dt);
                updateFoes(dt);
                updateCam(dt);
            } else if (mode === 'clear') {
                clearT += dt;
                if (clearT > 2.1) {
                    if (stageI >= STAGES.length - 1) {
                        mode = 'ending';
                        endT = 0;
                        saveHi();
                        sfx.win();
                    } else startStage(stageI + 1);
                }
            } else if (mode === 'continue') {
                contT -= dt;
                if (contT <= 0) {
                    mode = 'over';
                    overT = 0;
                    saveHi();
                    sfx.lose();
                }
            } else if (mode === 'over') overT += dt;
            else if (mode === 'ending') endT += dt;
        } else if (paused) {
            audio.musicTimer = 0;
        }

        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
        if (mode === 'title') drawTitle();
        else if (mode === 'ending') drawEnding();
        else {
            const stage = STAGES[stageI];
            drawSky(stage);
            drawGround(stage);
            mounts.filter(m => m.rider !== 'player').sort((a, b) => a.y - b.y).forEach(m => {
                if (m.rider && m.rider !== 'player') return;
                drawMount(m, 0);
            });
            drops.forEach(d => {
                const x = (d.x - camX) | 0;
                if (d.kind === 'pot') {
                    rect(x - 3, d.y - 10, 6, 8, '#70b8ff');
                    rect(x - 2, d.y - 12, 4, 3, '#d0e8ff');
                } else {
                    rect(x - 4, d.y - 6, 8, 5, '#d8a050');
                    rect(x - 3, d.y - 8, 6, 3, '#f0d080');
                }
            });
            shots.forEach(s => rect((s.x - camX) | 0, s.y | 0, 4, 3, '#e8e0a0'));
            drawFoes();
            drawWren();
            bits.forEach(b => rect(b.x - camX, b.y, 2, 2, b.color));
            drawHud();
            if (bannerT > 0 && banner) {
                const w = textW(banner, 2) + 16;
                rect((W - w) / 2, 88, w, 22, 'rgba(8,10,18,0.8)');
                drawText(banner, (W - textW(banner, 2)) / 2, 93, '#ffe56a', 2);
            }
            if (mode === 'clear') drawCenter(stageI >= STAGES.length - 1 ? 'KEEP CLEAR' : 'ROAD CLEAR', 'SCORE ' + score, '');
            if (mode === 'continue') drawCenter('CONTINUE', String(Math.ceil(contT)), 'START TO RIDE ON');
            if (mode === 'over') drawCenter('GAME OVER', 'SCORE ' + score, 'START FOR TITLE');
            if (paused && (mode === 'play' || mode === 'intro')) {
                rect(0, 0, W, H, 'rgba(0,0,0,0.45)');
                drawText('PAUSED', (W - textW('PAUSED', 2)) / 2, 104, '#ffffff', 2);
            }
            if (spellT > 0) rect(0, 0, W, H, 'rgba(120,180,255,0.22)');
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
        const watch = ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'c', 'j', 'k', 'l', 'jump', 'enter', 'escape', 'p', 'attack', 'magic'];
        if (watch.includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z' || name === 'j') setKey('attack', true);
            if (name === 'x' || name === 'k' || name === ' ') setKey('jump', true);
            if (name === 'c' || name === 'l') setKey('magic', true);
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
        if (name === 'z' || name === 'j') setKey('attack', false);
        if (name === 'x' || name === 'k' || name === ' ') setKey('jump', false);
        if (name === 'c' || name === 'l') setKey('magic', false);
    });

    const holdBtn = (id, name) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const down = e => {
            e.preventDefault();
            touch[name] = true;
            just[name] = true;
        };
        const up = () => { touch[name] = false; };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
    };
    holdBtn('br-up', 'up');
    holdBtn('br-down', 'down');
    holdBtn('br-left', 'left');
    holdBtn('br-right', 'right');
    holdBtn('br-attack', 'attack');
    holdBtn('br-jump', 'jump');
    holdBtn('br-magic', 'magic');
    const startBtn = document.getElementById('br-start');
    if (startBtn) startBtn.addEventListener('pointerdown', e => { e.preventDefault(); just.enter = true; });

    window.addEventListener('resize', fitCanvas);
    spawnFlakes();

    const api = {
        setActive(on) {
            active = !!on;
            canvas.classList.toggle('hidden', !active);
            const stage = document.getElementById('bridleroad-stage');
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
            mode, stage: stageI, wave: waveI, score, hiScore, lives, continues, paused,
            hp: player.hp, magic, x: player.x, y: player.y, z: player.z,
            mount: player.mount ? player.mount.kind : null,
            foes: livingFoes().length, banner, playerAlive: player.alive,
            lockOn, camX, spellT,
            targets: livingFoes().map(f => ({ x: f.x, y: f.y, hp: f.hp, kind: f.kind, state: f.state })),
            mounts: mounts.map(m => ({ kind: m.kind, x: m.x, y: m.y, rider: m.rider && m.rider !== 'player' ? 'foe' : m.rider })),
        }),
        hurt: () => hurtPlayer(2, player.x + 8),
        kill: () => { player.inv = 0; player.hp = 1; hurtPlayer(2, player.x + 8); },
        giveMagic: () => { magic = 3; },
        warp: (i) => {
            if (mode === 'title') startGame();
            startStage(Math.max(0, Math.min(STAGES.length - 1, i | 0)));
        },
    };
    window.AlanBridleRoad = api;
})();
