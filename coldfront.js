/* COLD FRONT — an original 16-bit street brawler for alandeboer.computer.
   Pixel art, chiptune, and rules written for this site. No ripped assets. */
(() => {
    const W = 320, H = 224;
    const GROUND_TOP = 148;
    const GROUND_BOT = 206;
    const canvas = document.getElementById('coldfront-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { up: false, down: false, left: false, right: false, punch: false, kick: false, jump: false };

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
    let lockX = 0;
    let lockOn = false;
    let waveI = 0;
    let stageI = 0;
    let goT = 0;
    let clearT = 0;
    let overT = 0;
    let winT = 0;
    let combo = 0;
    let comboT = 0;
    let score = 0;
    let lives = 3;
    let continues = 2;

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
        f.frequency.value = hp || 700;
        const g = ac.createGain();
        g.gain.value = vol || 0.1;
        src.connect(f).connect(g).connect(audio.master);
        src.start();
    };

    const sfx = {
        punch: () => { tone(180, 0.07, 'square', 0.14, 90); noiseBurst(0.05, 0.1, 900); },
        kick: () => { tone(120, 0.1, 'sawtooth', 0.16, 60); noiseBurst(0.07, 0.12, 400); },
        hit: () => { tone(90, 0.09, 'square', 0.18, 48); noiseBurst(0.08, 0.14, 220); },
        jump: () => tone(320, 0.08, 'square', 0.08, 520),
        land: () => noiseBurst(0.04, 0.06, 300),
        hurt: () => { tone(140, 0.14, 'sawtooth', 0.16, 70); noiseBurst(0.08, 0.1, 180); },
        ko: () => { tone(70, 0.22, 'triangle', 0.18, 36); noiseBurst(0.12, 0.12, 120); },
        pickup: () => { tone(520, 0.08, 'square', 0.1, 780); tone(780, 0.1, 'square', 0.08); },
        menu: () => tone(480, 0.08, 'square', 0.1, 720),
        go: () => { tone(392, 0.08, 'square', 0.1); tone(523, 0.1, 'square', 0.1); tone(659, 0.14, 'square', 0.1); },
        clear: () => { tone(523, 0.1, 'square', 0.1); tone(659, 0.1, 'square', 0.1); tone(784, 0.18, 'square', 0.12); },
        win: () => { [392, 494, 587, 784, 988].forEach((n, i) => setTimeout(() => tone(n, 0.16, 'square', 0.11), i * 90)); },
        lose: () => { tone(196, 0.2, 'square', 0.12, 98); tone(147, 0.28, 'triangle', 0.1, 70); },
    };

    const LEAD = [196, 233, 262, 311, 262, 233, 196, 175, 196, 233, 294, 311, 349, 311, 262, 233];
    const BASS = [98, 98, 87, 87, 78, 78, 87, 98];
    const tickMusic = dt => {
        if (!active || !soundOn()) { audio.musicTimer = 0; return; }
        if (mode !== 'title' && mode !== 'play' && mode !== 'clear' && mode !== 'intro') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        audio.musicTimer = mode === 'title' ? 0.2 : 0.15;
        const i = audio.musicStep++;
        tone(LEAD[i % LEAD.length], 0.13, 'square', mode === 'title' ? 0.06 : 0.04);
        if (i % 2 === 0) tone(BASS[(i / 2) % BASS.length], 0.2, 'triangle', 0.07);
        if (i % 4 === 0) noiseBurst(0.025, 0.025, 2800);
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
        '.': '00000000000000000000000000000001100', '!': '00100001000010000100001000000000100',
        ':': '00000011000000000000011000000000000', '/': '00001000100010001000100001000000000',
    };
    const drawText = (str, x, y, color, scale) => {
        const s = scale || 1;
        ctx.fillStyle = color;
        String(str).toUpperCase().split('').forEach((ch, i) => {
            const bits = FONT[ch] || FONT[' '];
            for (let p = 0; p < 35; p++) {
                if (bits[p] === '1') ctx.fillRect(x + i * 6 * s + (p % 5) * s, y + ((p / 5) | 0) * s, s, s);
            }
        });
    };
    const textW = (str, scale) => String(str).length * 6 * (scale || 1) - (scale || 1);

    const STAGES = [
        {
            name: 'ALLEY',
            sky: ['#0b1020', '#1a2744'],
            wall: '#2a3348',
            accent: '#c45a28',
            ground: '#3a4254',
            snow: '#d8e4f0',
            length: 720,
            locks: [
                { x: 210, foes: [{ kind: 'punk', n: 2 }] },
                { x: 430, foes: [{ kind: 'punk', n: 2 }, { kind: 'bruiser', n: 1 }] },
                { x: 640, foes: [{ kind: 'punk', n: 3 }] },
            ],
        },
        {
            name: 'MAIN ST',
            sky: ['#101428', '#243056'],
            wall: '#3a2a38',
            accent: '#e0b040',
            ground: '#343848',
            snow: '#e4eef6',
            length: 780,
            locks: [
                { x: 200, foes: [{ kind: 'punk', n: 2 }, { kind: 'blade', n: 1 }] },
                { x: 430, foes: [{ kind: 'bruiser', n: 2 }] },
                { x: 680, foes: [{ kind: 'punk', n: 2 }, { kind: 'blade', n: 1 }, { kind: 'bruiser', n: 1 }] },
            ],
        },
        {
            name: 'WAREHOUSE',
            sky: ['#140e18', '#2a1830'],
            wall: '#2c2434',
            accent: '#d04040',
            ground: '#2e2a36',
            snow: '#c8d4e0',
            length: 640,
            locks: [
                { x: 220, foes: [{ kind: 'blade', n: 2 }, { kind: 'punk', n: 1 }] },
                { x: 460, foes: [{ kind: 'boss', n: 1 }, { kind: 'punk', n: 2 }] },
            ],
        },
    ];

    const KINDS = {
        reed: { hp: 16, spd: 78, punch: 2, kick: 3, reach: 20, w: 16, h: 34, pal: ['#2ec8c0', '#1a6a78', '#f0d0a8', '#1a2438', '#e8f4ff'] },
        punk: { hp: 5, spd: 46, punch: 1, kick: 2, reach: 18, w: 15, h: 32, pal: ['#c45a28', '#6a2814', '#e0b890', '#2a2030', '#f0c060'] },
        bruiser: { hp: 9, spd: 34, punch: 2, kick: 2, reach: 20, w: 18, h: 36, pal: ['#6a4aa8', '#3a2460', '#d8b090', '#201828', '#c8a0ff'] },
        blade: { hp: 6, spd: 58, punch: 2, kick: 2, reach: 22, w: 15, h: 32, pal: ['#3a8a4a', '#1a4a28', '#e0c0a0', '#182018', '#a0e0a8'] },
        boss: { hp: 22, spd: 40, punch: 3, kick: 3, reach: 24, w: 22, h: 40, pal: ['#b02828', '#5a1010', '#e8c0a0', '#181018', '#ffd060'] },
    };

    const player = {
        kind: 'reed', x: 48, y: 178, vx: 0, vy: 0, z: 0, vz: 0,
        face: 1, hp: 16, max: 16, state: 'idle', t: 0, inv: 0, combo: 0, alive: true,
    };
    let foes = [];
    let bits = [];
    let drops = [];
    let flakes = [];

    const held = name => !!(keys[name] || touch[name]);
    const tapped = name => !!just[name];

    const spawnFlakes = () => {
        flakes = [];
        for (let i = 0; i < 36; i++) {
            flakes.push({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.2, v: 12 + Math.random() * 22 });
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
            kind, x, y, vx: 0, z: 0, vz: 0, face: -1,
            hp: k.hp, max: k.hp, state: 'walk', t: 0, inv: 0, think: 0.2 + Math.random() * 0.4,
            alive: true, hurtT: 0,
        };
    };

    const resetPlayer = keepScore => {
        player.x = camX + 48;
        player.y = 178;
        player.vx = 0;
        player.z = 0;
        player.vz = 0;
        player.face = 1;
        player.hp = player.max;
        player.state = 'idle';
        player.t = 0;
        player.inv = 1.1;
        player.alive = true;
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
        goT = 1.4;
        clearT = 0;
        mode = 'intro';
        resetPlayer(true);
        banner = STAGES[i].name;
        bannerT = 1.4;
        sfx.go();
    };

    const startGame = () => {
        score = 0;
        lives = 3;
        continues = 2;
        combo = 0;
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
                const x = clamp(lock.x + 70 + side * (40 + n * 18), camX + 24, camX + W - 24);
                const y = GROUND_TOP + 10 + ((n * 13) % (GROUND_BOT - GROUND_TOP - 16));
                foes.push(makeFoe(group.kind, x, y));
                n++;
            }
        });
        if (Math.random() < 0.7) {
            drops.push({ x: lock.x + 20, y: 186, kind: Math.random() < 0.5 ? 'coffee' : 'stew', life: 12 });
        }
    };

    const livingFoes = () => foes.filter(f => f.alive);

    const hitBox = (a, reach) => ({
        x: a.face > 0 ? a.x : a.x - reach,
        y: a.y - 10,
        w: reach,
        h: 16,
    });

    const overlaps = (ax, ay, aw, ah, bx, by, bw, bh) =>
        ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

    const hurt = (target, dmg, fromX, knock) => {
        if (!target.alive || target.inv > 0) return false;
        target.hp -= dmg;
        target.inv = target === player ? 0.7 : 0.28;
        target.state = 'hurt';
        target.t = 0.22;
        target.vx = (target.x < fromX ? -1 : 1) * knock;
        burst(target.x, target.y - 16, '#ffe56a', 6);
        shake = 0.12;
        sfx.hit();
        if (target.hp <= 0) {
            target.alive = false;
            target.state = 'down';
            target.t = 0.8;
            sfx.ko();
            if (target !== player) {
                score += target.kind === 'boss' ? 2000 : target.kind === 'bruiser' ? 400 : 200;
                combo += 1;
                comboT = 1.4;
            }
        }
        return true;
    };

    const tryAttack = (atk, targets, kind) => {
        const spec = KINDS[atk.kind];
        const reach = spec.reach + (kind === 'kick' ? 6 : 0) + (atk.z > 2 ? 4 : 0);
        const box = hitBox(atk, reach);
        const dmg = kind === 'kick' || atk.z > 2 ? spec.kick : spec.punch;
        let hit = false;
        targets.forEach(t => {
            if (!t.alive) return;
            if (Math.abs(t.y - atk.y) > 14) return;
            const ts = KINDS[t.kind];
            if (overlaps(box.x, box.y, box.w, box.h, t.x - ts.w / 2, t.y - ts.h, ts.w, ts.h)) {
                if (hurt(t, dmg, atk.x, kind === 'kick' ? 70 : 42)) hit = true;
            }
        });
        if (hit && atk === player) {
            combo += 1;
            comboT = 1.2;
            score += 20 * combo;
        }
        return hit;
    };

    const updatePlayer = dt => {
        if (!player.alive) {
            player.t -= dt;
            return;
        }
        player.inv = Math.max(0, player.inv - dt);
        player.t = Math.max(0, player.t - dt);
        const spec = KINDS.reed;
        const busy = player.state === 'punch' || player.state === 'kick' || player.state === 'hurt';
        if (player.state === 'hurt' && player.t <= 0) player.state = 'idle';
        if ((player.state === 'punch' || player.state === 'kick') && player.t <= 0) player.state = 'idle';

        if (!busy) {
            let mx = 0, my = 0;
            if (held('left') || held('a')) mx -= 1;
            if (held('right') || held('d')) mx += 1;
            if (held('up') || held('w')) my -= 1;
            if (held('down') || held('s')) my += 1;
            if (mx) player.face = mx;
            player.vx = mx * spec.spd;
            player.x += player.vx * dt;
            player.y = clamp(player.y + my * spec.spd * 0.72 * dt, GROUND_TOP + 8, GROUND_BOT);
            player.state = (mx || my) ? 'walk' : 'idle';

            if ((tapped('jump') || tapped(' ') || tapped('c')) && player.z <= 0) {
                player.vz = 150;
                player.state = 'jump';
                sfx.jump();
            }
            if (tapped('punch') || tapped('z') || tapped('j')) {
                player.state = 'punch';
                player.t = 0.18;
                player.combo = (player.combo + 1) % 3;
                sfx.punch();
                tryAttack(player, foes, 'punch');
            } else if (tapped('kick') || tapped('x') || tapped('k')) {
                player.state = 'kick';
                player.t = 0.24;
                sfx.kick();
                tryAttack(player, foes, 'kick');
            }
        } else if (player.state === 'punch' || player.state === 'kick') {
            if (player.z > 0 && (tapped('kick') || tapped('x'))) tryAttack(player, foes, 'kick');
        }

        if (player.z > 0 || player.vz) {
            player.vz -= 420 * dt;
            player.z += player.vz * dt;
            if (player.z <= 0) {
                player.z = 0;
                player.vz = 0;
                if (player.state === 'jump') player.state = 'idle';
                sfx.land();
            } else player.state = player.state === 'kick' ? 'kick' : 'jump';
        }

        const minX = camX + 16;
        const maxX = lockOn ? Math.min(camX + W - 16, lockX + 150) : STAGES[stageI].length - 16;
        player.x = clamp(player.x, minX, maxX);

        drops.forEach(d => {
            if (d.taken) return;
            if (Math.abs(d.x - player.x) < 12 && Math.abs(d.y - player.y) < 12) {
                d.taken = true;
                player.hp = Math.min(player.max, player.hp + (d.kind === 'coffee' ? 5 : 8));
                score += 50;
                sfx.pickup();
            }
        });
    };

    const updateFoes = dt => {
        foes.forEach(f => {
            if (!f.alive) { f.t -= dt; return; }
            f.inv = Math.max(0, f.inv - dt);
            f.t = Math.max(0, f.t - dt);
            f.think -= dt;
            const spec = KINDS[f.kind];
            if (f.state === 'hurt' && f.t <= 0) f.state = 'walk';
            if ((f.state === 'punch' || f.state === 'kick') && f.t <= 0) f.state = 'walk';
            f.x += f.vx * dt;
            f.vx *= Math.max(0, 1 - 8 * dt);

            if (f.state !== 'hurt' && f.state !== 'punch' && f.state !== 'kick' && player.alive) {
                const dx = player.x - f.x;
                const dy = player.y - f.y;
                f.face = dx >= 0 ? 1 : -1;
                if (Math.abs(dx) > spec.reach - 2 || Math.abs(dy) > 8) {
                    f.x += Math.sign(dx) * spec.spd * dt;
                    f.y += Math.sign(dy) * spec.spd * 0.62 * dt;
                    f.y = clamp(f.y, GROUND_TOP + 8, GROUND_BOT);
                    f.state = 'walk';
                } else if (f.think <= 0) {
                    const kick = Math.random() < (f.kind === 'boss' ? 0.45 : 0.28);
                    f.state = kick ? 'kick' : 'punch';
                    f.t = kick ? 0.32 : 0.24;
                    f.think = f.kind === 'boss' ? 0.38 : 0.55 + Math.random() * 0.4;
                    if (kick) sfx.kick(); else sfx.punch();
                    tryAttack(f, [player], kick ? 'kick' : 'punch');
                    if (player.hp <= 0 && player.alive) {
                        player.alive = false;
                        player.state = 'down';
                        player.t = 1.1;
                        sfx.hurt();
                    }
                }
            }
            f.x = clamp(f.x, camX + 12, camX + W - 12);
        });
        foes = foes.filter(f => f.alive || f.t > 0);
    };

    const updateCam = dt => {
        if (mode !== 'play') return;
        if (!lockOn) {
            const want = clamp(player.x - 90, 0, STAGES[stageI].length - W);
            camX += (want - camX) * Math.min(1, 6 * dt);
            const next = STAGES[stageI].locks[waveI];
            if (next && player.x > next.x - 40) spawnWave();
            else if (!next && player.x > STAGES[stageI].length - 80) {
                mode = 'clear';
                clearT = 2.2;
                sfx.clear();
            }
        } else if (!livingFoes().length) {
            lockOn = false;
            waveI += 1;
            banner = 'GO';
            bannerT = 0.9;
            goT = 0.9;
        }
    };

    const updatePlay = dt => {
        updatePlayer(dt);
        updateFoes(dt);
        updateCam(dt);
        bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 180 * dt; b.life -= dt; });
        bits = bits.filter(b => b.life > 0);
        drops.forEach(d => { d.life -= dt; });
        drops = drops.filter(d => !d.taken && d.life > 0);
        comboT = Math.max(0, comboT - dt);
        if (comboT <= 0) combo = 0;
        goT = Math.max(0, goT - dt);

        if (!player.alive && player.t <= 0) {
            lives -= 1;
            if (lives > 0) {
                resetPlayer(true);
                player.inv = 1.4;
            } else if (continues > 0) {
                mode = 'continue';
                overT = 9;
                sfx.lose();
            } else {
                mode = 'over';
                overT = 0;
                sfx.lose();
            }
        }
    };

    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, 1, 1); };
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };

    const drawFighter = (f, isPlayer) => {
        const spec = KINDS[f.kind];
        const pal = spec.pal;
        const sx = (f.x - camX) | 0;
        const sy = (f.y - f.z) | 0;
        if (sx < -28 || sx > W + 28) return;
        const flash = f.inv > 0 && ((blink * 18) | 0) % 2 === 0;
        const ink = flash ? '#ffffff' : '#0c1018';
        const body = flash ? '#ffffff' : pal[0];
        const dark = flash ? '#d0d8e0' : pal[1];
        const skin = flash ? '#ffffff' : pal[2];
        const pants = flash ? '#c0c8d0' : pal[3];
        const trim = flash ? '#ffffff' : pal[4];
        const face = f.face;
        const walk = f.state === 'walk' ? ((blink * 10) | 0) % 2 : 0;
        const punch = f.state === 'punch';
        const kick = f.state === 'kick';
        const down = !f.alive || f.state === 'down';
        const tall = f.kind === 'boss' ? 4 : f.kind === 'bruiser' ? 2 : 0;

        rect(sx - 9, f.y + 1, 18, 3, 'rgba(0,0,0,0.32)');
        if (down) {
            rect(sx - 14, sy - 9, 28, 8, ink);
            rect(sx - 13, sy - 8, 26, 6, body);
            rect(sx + face * 8, sy - 10, 8, 6, skin);
            return;
        }
        rect(sx - 7, sy - 38 - tall, 14, 38 + tall, ink);
        rect(sx - 6, sy - 14 + walk, 5, 13 - walk, pants);
        rect(sx + 1, sy - 14 - walk, 5, 13 + walk, pants);
        rect(sx - 6, sy - 3, 5, 3, dark);
        rect(sx + 1, sy - 3, 5, 3, dark);
        rect(sx - 7, sy - 28 - tall, 14, 15 + tall, body);
        rect(sx - 7, sy - 28 - tall, 14, 3, trim);
        rect(sx - 5, sy - 36 - tall, 10, 9, skin);
        rect(sx - 5, sy - 38 - tall, 10, 4, dark);
        rect(sx + (face > 0 ? 1 : -3), sy - 33 - tall, 2, 2, '#1a1010');
        if (punch) {
            rect(sx + (face > 0 ? 6 : -16), sy - 26 - tall, 11, 4, ink);
            rect(sx + (face > 0 ? 7 : -15), sy - 25 - tall, 9, 3, skin);
            rect(sx + (face > 0 ? 15 : -18), sy - 27 - tall, 4, 5, trim);
        } else if (kick) {
            rect(sx + (face > 0 ? 5 : -18), sy - 12, 14, 4, ink);
            rect(sx + (face > 0 ? 6 : -17), sy - 11, 12, 3, pants);
            rect(sx + (face > 0 ? 16 : -20), sy - 13, 5, 5, dark);
        } else {
            rect(sx - 10, sy - 26 - tall, 4, 10, body);
            rect(sx + 6, sy - 26 - tall, 4, 10, body);
            rect(sx - 10, sy - 17 - tall, 4, 3, skin);
            rect(sx + 6, sy - 17 - tall, 4, 3, skin);
        }
        if (f.kind === 'boss') {
            rect(sx - 9, sy - 30, 18, 4, '#3a1010');
            rect(sx - 3, sy - 44, 6, 5, trim);
        }
        if (f.kind === 'blade') rect(sx + face * 8, sy - 22, face * 8, 2, '#d0d8e0');
        if (isPlayer) rect(sx - 2, sy - 44 - tall, 4, 3, '#ffe56a');
    };

    const drawStage = () => {
        const st = STAGES[stageI] || STAGES[0];
        const g = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
        g.addColorStop(0, st.sky[0]);
        g.addColorStop(1, st.sky[1]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        for (let i = 0; i < 8; i++) {
            const bx = ((i * 70 - camX * 0.35) % (W + 80)) - 20;
            rect(bx, 58, 48, 90, st.wall);
            rect(bx + 6, 68, 8, 10, ((i + ((camX / 40) | 0)) % 3) ? '#f0d878' : '#1a2030');
            rect(bx + 22, 68, 8, 10, i % 2 ? '#f0d878' : '#1a2030');
            rect(bx + 6, 88, 8, 10, '#1a2030');
            rect(bx + 22, 88, 8, 10, i % 3 ? '#f0d878' : '#1a2030');
            rect(bx, 54, 48, 5, st.snow);
        }
        for (let i = 0; i < 5; i++) {
            const lx = ((i * 110 - camX * 0.7) % (W + 120)) - 10;
            rect(lx, 96, 3, 52, '#1a1e28');
            rect(lx - 4, 92, 11, 6, st.accent);
        }
        rect(0, GROUND_TOP, W, H - GROUND_TOP, st.ground);
        rect(0, GROUND_TOP, W, 3, st.snow);
        for (let x = -((camX | 0) % 16); x < W; x += 16) {
            rect(x, GROUND_TOP + 18, 10, 1, 'rgba(255,255,255,0.08)');
        }
        flakes.forEach(f => {
            f.y += f.v * 0.016;
            f.x += 8 * 0.016;
            if (f.y > H) { f.y = -2; f.x = Math.random() * W; }
            if (f.x > W) f.x = 0;
            rect(f.x, f.y, f.s > 1 ? 2 : 1, f.s > 1 ? 2 : 1, 'rgba(230,240,255,0.7)');
        });
    };

    const drawHud = () => {
        rect(0, 0, W, 18, 'rgba(6,8,16,0.82)');
        rect(0, H - 14, W, 14, 'rgba(6,8,16,0.82)');
        drawText('REED', 4, 3, '#2ec8c0', 1);
        rect(32, 6, 64, 6, '#1a2430');
        rect(32, 6, Math.max(0, 64 * player.hp / player.max), 6, player.hp > 5 ? '#3ad07a' : '#e05040');
        drawText('L' + lives, 102, 3, '#ffe56a', 1);
        const sc = String(score).padStart(6, '0');
        drawText(sc, W - 8 - textW(sc, 1), 3, '#ffffff', 1);
        const st = STAGES[stageI];
        drawText(st ? st.name : '', 4, H - 11, '#9ec0ff', 1);
        if (combo > 1) drawText(combo + ' HIT', 120, H - 11, '#ffe56a', 1);
        const boss = foes.find(f => f.alive && f.kind === 'boss');
        if (boss) {
            drawText('BRICK', 168, H - 11, '#ff8080', 1);
            rect(204, H - 10, 70, 5, '#1a2430');
            rect(204, H - 10, Math.max(0, 70 * boss.hp / boss.max), 5, '#e05040');
        }
        if (lockOn && goT <= 0) drawText('FIGHT', W / 2 - 16, 22, '#ffe56a', 1);
        if (goT > 0) drawText('GO', W / 2 - 8, 96, '#ffe56a', 2);
    };

    const drawTitle = () => {
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 10; i++) {
            rect(8 + i * 32, 70, 26, 90, '#1a2438');
            rect(12 + i * 32, 80, 6, 8, i % 2 ? '#f0d878' : '#243044');
            rect(22 + i * 32, 80, 6, 8, '#243044');
        }
        rect(0, 160, W, 64, '#2a3348');
        rect(0, 160, W, 3, '#d8e4f0');
        flakes.forEach(f => {
            f.y += f.v * 0.016;
            if (f.y > H) f.y = 0;
            rect(f.x, f.y, 1, 1, '#e8f0ff');
        });
        drawText('COLD FRONT', 62, 22, '#ffe56a', 3);
        drawText('16-BIT STREET BRAWL', 86, 50, '#9ec0ff', 1);
        drawText('REED WALKS THE NIGHT SHIFT', 62, 166, '#d8e4f0', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('PRESS START', 116, 180, '#ffffff', 1);
        drawText('ARROWS MOVE  Z PUNCH  X KICK', 52, 194, '#8fb0d8', 1);
        drawText('C JUMP   ORIGINAL GAME', 86, 206, '#5a7394', 1);
    };

    const drawCenterCard = (title, line, hint) => {
        rect(28, 58, 264, 108, 'rgba(6,8,16,0.9)');
        drawText(title, (W - textW(title, 2)) / 2, 72, '#ffe56a', 2);
        if (line) drawText(line, (W - textW(line, 1)) / 2, 104, '#ffffff', 1);
        if (hint && ((blink * 2) | 0) % 2 === 0) drawText(hint, (W - textW(hint, 1)) / 2, 136, '#9ec0ff', 1);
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
        else if (mode === 'over' || mode === 'win') { mode = 'title'; sfx.menu(); }
        else if (mode === 'continue') {
            continues -= 1;
            lives = 3;
            resetPlayer(true);
            mode = 'play';
            sfx.menu();
        } else if (mode === 'play' || mode === 'intro') paused = !paused;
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
        tickMusic(dt);

        if (tapped('enter') || tapped('start')) pressStart();
        if (tapped('escape') || tapped('p')) {
            if (mode === 'play' || mode === 'intro') paused = !paused;
            else if (mode !== 'title') { mode = 'title'; paused = false; }
        }

        if (!paused) {
            if (mode === 'intro') {
                updatePlayer(dt);
                if (bannerT <= 0) mode = 'play';
            } else if (mode === 'play') updatePlay(dt);
            else if (mode === 'clear') {
                clearT -= dt;
                if (clearT <= 0) {
                    if (stageI >= STAGES.length - 1) {
                        mode = 'win';
                        winT = 0;
                        score += lives * 500;
                        sfx.win();
                    } else startStage(stageI + 1);
                }
            } else if (mode === 'continue') {
                overT -= dt;
                if (overT <= 0) { mode = 'over'; sfx.lose(); }
            } else if (mode === 'over' || mode === 'win') {
                overT += dt;
            }
        }

        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
        if (mode === 'title') drawTitle();
        else {
            drawStage();
            drops.forEach(d => {
                const sx = d.x - camX;
                rect(sx - 4, d.y - 8, 8, 8, d.kind === 'coffee' ? '#c45a28' : '#d8c070');
                rect(sx - 3, d.y - 10, 6, 3, '#f0e0c0');
            });
            const ordered = [{ f: player, p: true }].concat(foes.map(f => ({ f, p: false })));
            ordered.sort((a, b) => a.f.y - b.f.y);
            ordered.forEach(o => drawFighter(o.f, o.p));
            bits.forEach(b => rect(b.x - camX, b.y, 2, 2, b.color));
            drawHud();
            if (bannerT > 0 && banner) {
                const w = textW(banner, 2) + 16;
                rect((W - w) / 2, 92, w, 22, 'rgba(8,10,20,0.8)');
                drawText(banner, (W - textW(banner, 2)) / 2, 97, '#ffe56a', 2);
            }
            if (mode === 'clear') drawCenterCard('STAGE CLEAR', 'SCORE ' + score, '');
            if (mode === 'continue') drawCenterCard('CONTINUE', String(Math.ceil(overT)), 'PRESS START');
            if (mode === 'over') drawCenterCard('GAME OVER', 'SCORE ' + score, 'START FOR TITLE');
            if (mode === 'win') drawCenterCard('NIGHT OVER', 'SCORE ' + score, 'START FOR TITLE');
            if (paused && (mode === 'play' || mode === 'intro')) {
                rect(0, 0, W, H, 'rgba(0,0,0,0.45)');
                drawText('PAUSED', 128, 104, '#ffffff', 2);
            }
        }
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
        const watch = ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'c', 'j', 'k', 'jump', 'enter', 'escape', 'p', 'punch', 'kick'];
        if (watch.includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z' || name === 'j') setKey('punch', true);
            if (name === 'x' || name === 'k') setKey('kick', true);
            if (name === 'c' || name === 'jump') setKey('jump', true);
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
        if (name === 'z' || name === 'j') setKey('punch', false);
        if (name === 'x' || name === 'k') setKey('kick', false);
        if (name === 'c' || name === 'jump') setKey('jump', false);
    });

    const holdBtn = (id, name, tapName) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const down = e => {
            e.preventDefault();
            touch[name] = true;
            if (tapName) just[tapName] = true;
            if (name === 'punch') just.punch = true;
            if (name === 'kick') just.kick = true;
            if (name === 'jump') just.jump = true;
        };
        const up = () => { touch[name] = false; };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
    };
    holdBtn('cf-up', 'up');
    holdBtn('cf-down', 'down');
    holdBtn('cf-left', 'left');
    holdBtn('cf-right', 'right');
    holdBtn('cf-punch', 'punch');
    holdBtn('cf-kick', 'kick');
    holdBtn('cf-jump', 'jump');
    const startBtn = document.getElementById('cf-start');
    if (startBtn) startBtn.addEventListener('pointerdown', e => { e.preventDefault(); just.enter = true; });

    window.addEventListener('resize', fitCanvas);
    spawnFlakes();

    const api = {
        setActive(on) {
            active = !!on;
            canvas.classList.toggle('hidden', !active);
            const stage = document.getElementById('coldfront-stage');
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
            mode, stage: stageI, wave: waveI, score, lives, continues, paused,
            hp: player.hp, x: player.x, y: player.y, camX, lockOn,
            foes: livingFoes().length, banner, playerAlive: player.alive,
            targets: livingFoes().map(f => ({ x: f.x, y: f.y, hp: f.hp, kind: f.kind })),
        }),
    };
    window.AlanColdFront = api;
})();
