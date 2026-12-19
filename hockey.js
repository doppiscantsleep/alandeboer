/* BLUE LINE — an original 16-bit ice hockey game for alandeboer.computer.
   Pixel art, chiptune, and rules written for this site. No ripped assets. */
(() => {
    const W = 320, H = 224;
    const RINK_W = 176, RINK_H = 428;
    const ICE_L = 72, ICE_R = ICE_L + RINK_W;
    const ICE_T = 18, ICE_B = ICE_T + RINK_H;
    const CX = ICE_L + RINK_W / 2;
    const GOAL_W = 34;
    const PERIOD_LEN = 45;
    const FACE_HOLD = 1.15;

    const canvas = document.getElementById('hockey-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { up: false, down: false, left: false, right: false, shoot: false, pass: false, check: false };

    let active = false;
    let raf = 0;
    let last = 0;
    let mode = 'title';
    let blink = 0;
    let shake = 0;
    let banner = '';
    let bannerT = 0;
    let paused = false;

    const home = { name: 'FROST', short: 'FRO', jersey: '#3d7dff', trim: '#dce8ff', pants: '#1a2a6a', helm: '#16306a' };
    const away = { name: 'CINDER', short: 'CIN', jersey: '#e23a32', trim: '#ffe0c8', pants: '#5a1410', helm: '#3a0c0c' };

    const state = {
        period: 1,
        clock: PERIOD_LEN,
        scoreH: 0,
        scoreA: 0,
        faceT: 0,
        goalT: 0,
        goalTeam: 0,
        overT: 0,
        whistle: 0,
    };

    const puck = { x: CX, y: ICE_T + RINK_H / 2, vx: 0, vy: 0, owner: null, freeze: 0 };
    const players = [];
    let camY = ICE_T + RINK_H / 2;
    let control = 0;

    const audio = {
        ctx: null,
        master: null,
        musicTimer: 0,
        musicStep: 0,
        crowd: null,
    };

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
            audio.master.gain.value = 0.22;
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
        g.gain.exponentialRampToValueAtTime(vol || 0.18, t0 + 0.012);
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
        g.gain.value = vol || 0.12;
        src.connect(f).connect(g).connect(audio.master);
        src.start();
    };

    const sfx = {
        skate: () => noiseBurst(0.05, 0.05, 1800),
        pass: () => { tone(420, 0.08, 'square', 0.12, 280); noiseBurst(0.04, 0.06, 1200); },
        shot: () => { tone(180, 0.12, 'sawtooth', 0.16, 90); noiseBurst(0.08, 0.1, 600); },
        check: () => { tone(90, 0.14, 'square', 0.2, 50); noiseBurst(0.1, 0.14, 200); },
        board: () => noiseBurst(0.07, 0.1, 400),
        whistle: () => { tone(1480, 0.18, 'square', 0.1); tone(1760, 0.22, 'square', 0.08); },
        face: () => tone(660, 0.1, 'triangle', 0.12, 880),
        horn: () => {
            tone(196, 0.55, 'sawtooth', 0.2);
            tone(247, 0.55, 'square', 0.12);
            tone(294, 0.7, 'sawtooth', 0.16);
        },
        buzzer: () => { tone(140, 0.45, 'square', 0.18, 110); tone(90, 0.5, 'sawtooth', 0.12); },
        menu: () => tone(520, 0.08, 'square', 0.1, 740),
    };

    const MUSIC = [196, 247, 294, 330, 294, 247, 220, 196, 165, 196, 247, 294, 330, 392, 330, 294];
    const BASS = [98, 98, 110, 110, 123, 123, 98, 87];

    const tickMusic = dt => {
        if (!active || !soundOn() || mode === 'title' && paused) {
            audio.musicTimer = 0;
            return;
        }
        if (mode !== 'title' && mode !== 'play' && mode !== 'face' && mode !== 'goal') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        audio.musicTimer = mode === 'title' ? 0.18 : 0.16;
        const i = audio.musicStep++;
        tone(MUSIC[i % MUSIC.length], 0.14, 'square', mode === 'title' ? 0.07 : 0.045);
        if (i % 2 === 0) tone(BASS[(i / 2) % BASS.length], 0.2, 'triangle', 0.08);
        if (i % 4 === 0) noiseBurst(0.03, 0.03, 3000);
    };

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const len = (x, y) => Math.hypot(x, y) || 1;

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
            const bits = FONT[up[i]] || FONT[' '];
            for (let p = 0; p < 35; p++) {
                if (bits[p] === '1') ctx.fillRect(x + (p % 5) * s, y + ((p / 5) | 0) * s, s, s);
            }
            x += 6 * s;
        }
    };

    const textW = (str, scale) => String(str).length * 6 * (scale || 1);

    const mkPlayer = (team, role, x, y) => ({
        team, role, x, y, vx: 0, vy: 0, faceX: 0, faceY: team === 0 ? -1 : 1,
        stun: 0, stride: 0, homeX: x, homeY: y, checkCd: 0, clearT: 0,
    });

    const resetLineup = () => {
        players.length = 0;
        const mid = ICE_T + RINK_H / 2;
        players.push(mkPlayer(0, 'G', CX, ICE_B - 28));
        players.push(mkPlayer(0, 'C', CX, mid + 28));
        players.push(mkPlayer(0, 'L', CX - 36, mid + 52));
        players.push(mkPlayer(0, 'R', CX + 36, mid + 52));
        players.push(mkPlayer(1, 'G', CX, ICE_T + 28));
        players.push(mkPlayer(1, 'C', CX, mid - 28));
        players.push(mkPlayer(1, 'L', CX + 36, mid - 52));
        players.push(mkPlayer(1, 'R', CX - 36, mid - 52));
        puck.x = CX; puck.y = mid; puck.vx = 0; puck.vy = 0; puck.owner = null; puck.freeze = 0.2;
        control = 1;
        camY = mid;
    };

    const startFaceoff = (why) => {
        resetLineup();
        mode = 'face';
        state.faceT = FACE_HOLD;
        banner = why || 'FACE OFF';
        bannerT = 1.1;
        sfx.whistle();
    };

    const startGame = () => {
        state.period = 1;
        state.clock = PERIOD_LEN;
        state.scoreH = 0;
        state.scoreA = 0;
        paused = false;
        startFaceoff('PERIOD 1');
        sfx.menu();
    };

    const nearestHome = () => {
        let best = 1, bestD = 1e9;
        for (let i = 1; i <= 3; i++) {
            const d = dist(players[i], puck);
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    };

    const givePuck = p => {
        puck.owner = p;
        puck.vx = 0; puck.vy = 0;
        puck.x = p.x + p.faceX * 8;
        puck.y = p.y + p.faceY * 8;
    };

    const shootPuck = (p, power, towardGoal) => {
        let dx = p.faceX, dy = p.faceY;
        if (towardGoal) {
            const gy = p.team === 0 ? ICE_T + 8 : ICE_B - 8;
            dx = CX - p.x + (Math.random() - 0.5) * 10;
            dy = gy - p.y;
        }
        const L = len(dx, dy);
        puck.owner = null;
        puck.x = p.x + dx / L * 10;
        puck.y = p.y + dy / L * 10;
        puck.vx = dx / L * power + p.vx * 0.35;
        puck.vy = dy / L * power + p.vy * 0.35;
        puck.freeze = 0.08;
        sfx.shot();
    };

    const passPuck = p => {
        let best = null, bestScore = -1e9;
        for (const q of players) {
            if (q === p || q.team !== p.team || q.role === 'G') continue;
            const dx = q.x - p.x, dy = q.y - p.y;
            const d = Math.hypot(dx, dy) || 1;
            const align = (dx / d) * p.faceX + (dy / d) * p.faceY;
            const score = align * 40 - d * 0.08;
            if (score > bestScore) { bestScore = score; best = q; }
        }
        if (!best) return;
        const dx = best.x - p.x, dy = best.y - p.y;
        const L = len(dx, dy);
        puck.owner = null;
        puck.vx = dx / L * 210 + best.vx * 0.2;
        puck.vy = dy / L * 210 + best.vy * 0.2;
        puck.freeze = 0.06;
        sfx.pass();
    };

    const tryCheck = p => {
        if (p.checkCd > 0 || p.stun > 0) return;
        p.checkCd = 0.45;
        p.vx += p.faceX * 90;
        p.vy += p.faceY * 90;
        sfx.check();
        for (const q of players) {
            if (q.team === p.team || q.role === 'G') continue;
            if (dist(p, q) < 16) {
                q.stun = 0.7;
                q.vx += p.faceX * 140;
                q.vy += p.faceY * 140;
                shake = 0.18;
                if (puck.owner === q) {
                    puck.owner = null;
                    puck.vx = p.faceX * 80 + (Math.random() - 0.5) * 40;
                    puck.vy = p.faceY * 80 + (Math.random() - 0.5) * 40;
                    puck.freeze = 0.05;
                }
            }
        }
    };

    const inRink = (x, y, pad) => x > ICE_L + pad && x < ICE_R - pad && y > ICE_T + pad && y < ICE_B - pad;

    const bounceBoards = () => {
        const r = 3;
        if (puck.x < ICE_L + r) { puck.x = ICE_L + r; puck.vx = Math.abs(puck.vx) * 0.72; sfx.board(); }
        if (puck.x > ICE_R - r) { puck.x = ICE_R - r; puck.vx = -Math.abs(puck.vx) * 0.72; sfx.board(); }
        const goalL = CX - GOAL_W / 2, goalR = CX + GOAL_W / 2;
        const inMouth = puck.x > goalL && puck.x < goalR;
        if (puck.y < ICE_T + r) {
            if (inMouth && puck.y < ICE_T + 2) return 'home';
            puck.y = ICE_T + r; puck.vy = Math.abs(puck.vy) * 0.7; sfx.board();
        }
        if (puck.y > ICE_B - r) {
            if (inMouth && puck.y > ICE_B - 2) return 'away';
            puck.y = ICE_B - r; puck.vy = -Math.abs(puck.vy) * 0.7; sfx.board();
        }
        return null;
    };

    const clampSkater = p => {
        const pad = p.role === 'G' ? 10 : 8;
        p.x = clamp(p.x, ICE_L + pad, ICE_R - pad);
        if (p.role === 'G') {
            if (p.team === 0) p.y = clamp(p.y, ICE_B - 46, ICE_B - 14);
            else p.y = clamp(p.y, ICE_T + 14, ICE_T + 46);
            p.x = clamp(p.x, CX - 28, CX + 28);
        } else {
            p.y = clamp(p.y, ICE_T + pad, ICE_B - pad);
        }
    };

    const steer = (p, tx, ty, max, accel, dt) => {
        const dx = tx - p.x, dy = ty - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
            p.vx += (dx / d) * accel * dt;
            p.vy += (dy / d) * accel * dt;
            p.faceX = dx / d; p.faceY = dy / d;
        }
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
    };

    const aiThink = (p, dt) => {
        if (p.role === 'G') {
            const gy = p.team === 0 ? ICE_B - 26 : ICE_T + 26;
            const look = puck.owner && puck.owner.team !== p.team ? 0.55 : 0.28;
            const tx = clamp(CX + (puck.x - CX) * look, CX - 22, CX + 22);
            const ty = gy + (puck.y - gy) * 0.08;
            steer(p, tx, ty, 70, 220, dt);
            if (puck.owner === p) {
                p.clearT -= dt;
                if (p.clearT <= 0) {
                    const mate = players.find(q => q.team === p.team && q.role === 'C')
                        || players.find(q => q.team === p.team && q.role !== 'G');
                    if (mate) {
                        puck.owner = null;
                        const dx = mate.x - p.x, dy = mate.y - p.y, L = len(dx, dy);
                        puck.vx = dx / L * 180; puck.vy = dy / L * 180;
                        puck.freeze = 0.08;
                    }
                }
                return;
            }
            if (!puck.owner && dist(p, puck) < 12 && puck.freeze <= 0) {
                givePuck(p);
                p.clearT = 0.28;
            }
            return;
        }
        const mine = puck.owner && puck.owner.team === p.team;
        const theirs = puck.owner && puck.owner.team !== p.team;
        if (puck.owner === p) {
            const gy = p.team === 0 ? ICE_T + 36 : ICE_B - 36;
            steer(p, CX + (p.role === 'L' ? -18 : p.role === 'R' ? 18 : 0), gy, 118, 260, dt);
            const nearGoal = p.team === 0 ? p.y < ICE_T + 110 : p.y > ICE_B - 110;
            if (nearGoal && Math.random() < 0.035) shootPuck(p, 250 + Math.random() * 40, true);
            else if (Math.random() < 0.012) passPuck(p);
            return;
        }
        if (theirs) {
            const prey = puck.owner;
            steer(p, prey.x, prey.y, 112, 250, dt);
            if (dist(p, prey) < 15 && Math.random() < 0.04) tryCheck(p);
            return;
        }
        if (mine) {
            const side = p.role === 'L' ? -40 : p.role === 'R' ? 40 : 0;
            const ahead = p.team === 0 ? puck.y - 50 : puck.y + 50;
            steer(p, CX + side, ahead, 108, 230, dt);
            return;
        }
        steer(p, puck.x, puck.y, 120, 270, dt);
    };

    const held = name => keys[name] || touch[name];
    const tapped = name => just[name];

    const readMove = () => {
        let x = 0, y = 0;
        if (held('left') || held('a')) x -= 1;
        if (held('right') || held('d')) x += 1;
        if (held('up') || held('w')) y -= 1;
        if (held('down') || held('s')) y += 1;
        return { x, y };
    };

    const updatePlay = dt => {
        state.clock -= dt;
        if (state.clock <= 0) {
            state.clock = 0;
            sfx.buzzer();
            if (state.period >= 3) {
                mode = 'over';
                state.overT = 0;
                banner = state.scoreH === state.scoreA ? 'TIE GAME' : (state.scoreH > state.scoreA ? 'FROST WIN' : 'CINDER WIN');
                bannerT = 3;
            } else {
                state.period += 1;
                state.clock = PERIOD_LEN;
                startFaceoff('PERIOD ' + state.period);
            }
            return;
        }

        const me = players[control];
        if (puck.owner && puck.owner.team === 0 && puck.owner.role !== 'G') control = players.indexOf(puck.owner);
        else if (!puck.owner || (puck.owner && puck.owner.team !== 0)) {
            if (me.stun > 0 || dist(me, puck) > 46) control = nearestHome();
        }

        const mv = readMove();
        const human = players[control];
        if (human.stun <= 0) {
            if (mv.x || mv.y) {
                const L = len(mv.x, mv.y);
                human.vx += (mv.x / L) * 340 * dt;
                human.vy += (mv.y / L) * 340 * dt;
                human.faceX = mv.x / L; human.faceY = mv.y / L;
                human.stride += dt * 10;
                if (Math.random() < 0.08) sfx.skate();
            }
            const sp = Math.hypot(human.vx, human.vy);
            const max = puck.owner === human ? 128 : 138;
            if (sp > max) { human.vx *= max / sp; human.vy *= max / sp; }
        }

        if (tapped('shoot') || tapped(' ') || tapped('z') || tapped('j')) {
            if (puck.owner === human) shootPuck(human, 270, false);
            else tryCheck(human);
        }
        if (tapped('pass') || tapped('x') || tapped('k')) {
            if (puck.owner === human) passPuck(human);
            else {
                const t = nearestHome();
                control = t;
            }
        }
        if (tapped('check') || tapped('c') || tapped('l') || tapped('shift')) tryCheck(human);

        for (const p of players) {
            p.stun = Math.max(0, p.stun - dt);
            p.checkCd = Math.max(0, p.checkCd - dt);
            if (p.team === 1 || p.role === 'G' || p !== human) {
                if (p.stun <= 0) aiThink(p, dt);
            }
            if (p !== human || p.stun > 0) {
                p.vx *= Math.pow(0.12, dt);
                p.vy *= Math.pow(0.12, dt);
            } else {
                p.vx *= Math.pow(0.18, dt);
                p.vy *= Math.pow(0.18, dt);
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            clampSkater(p);
            p.stride += Math.hypot(p.vx, p.vy) * dt * 0.08;
        }

        for (let i = 0; i < players.length; i++) {
            for (let j = i + 1; j < players.length; j++) {
                const a = players[i], b = players[j];
                const dx = b.x - a.x, dy = b.y - a.y;
                const d = Math.hypot(dx, dy);
                if (d > 0 && d < 12) {
                    const push = (12 - d) / 2;
                    const nx = dx / d, ny = dy / d;
                    a.x -= nx * push; a.y -= ny * push;
                    b.x += nx * push; b.y += ny * push;
                }
            }
        }

        puck.freeze = Math.max(0, puck.freeze - dt);
        if (puck.owner) {
            const o = puck.owner;
            puck.x = o.x + o.faceX * 9;
            puck.y = o.y + o.faceY * 9;
            if (o.role === 'G' && o.team === 1) {
                /* handled in AI */
            }
        } else {
            puck.vx *= Math.pow(0.22, dt);
            puck.vy *= Math.pow(0.22, dt);
            puck.x += puck.vx * dt;
            puck.y += puck.vy * dt;
            const scored = bounceBoards();
            if (scored) {
                if (scored === 'home') state.scoreH += 1;
                else state.scoreA += 1;
                mode = 'goal';
                state.goalT = 2.4;
                state.goalTeam = scored === 'home' ? 0 : 1;
                banner = 'GOAL';
                bannerT = 2.2;
                shake = 0.35;
                sfx.horn();
                return;
            }
            if (puck.freeze <= 0) {
                let taker = null, best = 11;
                for (const p of players) {
                    const d = dist(p, puck);
                    if (d < best && p.stun <= 0) { best = d; taker = p; }
                }
                if (taker) {
                    if (taker.role === 'G') {
                        const speed = Math.hypot(puck.vx, puck.vy);
                        if (speed > 120 && Math.random() < 0.55) {
                            puck.vx *= -0.42;
                            puck.vy *= -0.5;
                            puck.freeze = 0.12;
                            sfx.board();
                        } else givePuck(taker);
                    } else givePuck(taker);
                }
            }
        }

        camY += ((puck.y) - camY) * Math.min(1, dt * 4.2);
        camY = clamp(camY, ICE_T + 90, ICE_B - 90);
    };

    const worldToScreen = (x, y) => ({ x: x, y: y - camY + H / 2 + 8 });

    const drawRink = () => {
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(0, 0, W, H);
        const top = worldToScreen(0, ICE_T).y;
        ctx.fillStyle = '#d7e7f4';
        ctx.fillRect(ICE_L, top, RINK_W, RINK_H);
        ctx.fillStyle = '#c5d8ea';
        for (let y = ICE_T; y < ICE_B; y += 8) {
            const sy = worldToScreen(0, y).y;
            if (sy > -8 && sy < H) ctx.fillRect(ICE_L, sy, RINK_W, 1);
        }
        const line = (yy, color, thick) => {
            const sy = worldToScreen(0, yy).y;
            ctx.fillStyle = color;
            ctx.fillRect(ICE_L, sy, RINK_W, thick);
        };
        line(ICE_T + RINK_H / 2, '#d02030', 3);
        line(ICE_T + RINK_H * 0.32, '#2450d0', 3);
        line(ICE_T + RINK_H * 0.68, '#2450d0', 3);

        const circle = (x, y, r, color) => {
            const s = worldToScreen(x, y);
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
            ctx.stroke();
        };
        circle(CX, ICE_T + RINK_H / 2, 28, '#d02030');
        circle(CX - 46, ICE_T + 78, 18, '#d02030');
        circle(CX + 46, ICE_T + 78, 18, '#d02030');
        circle(CX - 46, ICE_B - 78, 18, '#d02030');
        circle(CX + 46, ICE_B - 78, 18, '#d02030');

        const crease = (yy, dir) => {
            const s = worldToScreen(CX, yy);
            ctx.fillStyle = '#7eb6e0';
            ctx.beginPath();
            ctx.arc(s.x, s.y, 16, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : 0);
            ctx.fill();
        };
        crease(ICE_T + 6, 1);
        crease(ICE_B - 6, -1);

        ctx.fillStyle = '#f4f7fb';
        ctx.fillRect(CX - GOAL_W / 2, worldToScreen(0, ICE_T - 8).y, GOAL_W, 8);
        ctx.fillRect(CX - GOAL_W / 2, worldToScreen(0, ICE_B).y, GOAL_W, 8);
        ctx.fillStyle = '#8a2030';
        ctx.fillRect(CX - GOAL_W / 2, worldToScreen(0, ICE_T - 8).y, 2, 8);
        ctx.fillRect(CX + GOAL_W / 2 - 2, worldToScreen(0, ICE_T - 8).y, 2, 8);
        ctx.fillRect(CX - GOAL_W / 2, worldToScreen(0, ICE_B).y, 2, 8);
        ctx.fillRect(CX + GOAL_W / 2 - 2, worldToScreen(0, ICE_B).y, 2, 8);

        ctx.fillStyle = '#8b1c28';
        ctx.fillRect(ICE_L - 8, top, 8, RINK_H);
        ctx.fillRect(ICE_R, top, 8, RINK_H);
        ctx.fillStyle = '#f0d24a';
        ctx.fillRect(ICE_L - 8, top, RINK_W + 16, 6);
        ctx.fillRect(ICE_L - 8, worldToScreen(0, ICE_B).y, RINK_W + 16, 6);

        ctx.fillStyle = '#1a2438';
        ctx.fillRect(0, 0, ICE_L - 8, H);
        ctx.fillRect(ICE_R + 8, 0, W - ICE_R - 8, H);
        for (let i = 0; i < 18; i++) {
            const yy = ((i * 17 + blink * 8) % (H + 10)) - 6;
            ctx.fillStyle = i % 2 ? '#2a3a58' : '#24324c';
            ctx.fillRect(8, yy, 48, 6);
            ctx.fillRect(W - 56, yy + 8, 48, 6);
        }
    };

    const drawPlayer = p => {
        const s = worldToScreen(p.x, p.y);
        if (s.y < -16 || s.y > H + 16) return;
        const pal = p.team === 0 ? home : away;
        const bob = Math.sin(p.stride) * 1.2;
        const x = (s.x | 0) - 5;
        const y = (s.y | 0) - 8 + bob;
        ctx.fillStyle = 'rgba(20,40,70,0.28)';
        ctx.fillRect(x + 1, y + 16, 10, 3);
        ctx.fillStyle = pal.pants;
        ctx.fillRect(x + 2, y + 10, 3, 6);
        ctx.fillRect(x + 6, y + 10, 3, 6);
        ctx.fillStyle = pal.jersey;
        ctx.fillRect(x + 1, y + 5, 9, 6);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(x + 1, y + 8, 9, 1);
        ctx.fillStyle = pal.helm;
        ctx.fillRect(x + 2, y + 1, 7, 5);
        ctx.fillStyle = '#f0c9a0';
        ctx.fillRect(x + 4, y + 4, 3, 2);
        ctx.fillStyle = '#d8c070';
        const sx = x + 5 + p.faceX * 7;
        const sy = y + 10 + p.faceY * 6;
        ctx.fillRect(sx, sy, 2, 2);
        ctx.fillRect(x + 5, y + 11, (sx - (x + 5)) || 1, 1);
        if (p === players[control] && mode === 'play') {
            ctx.fillStyle = '#ffe56a';
            ctx.fillRect(x + 4, y - 3, 3, 2);
        }
        if (p.stun > 0) {
            ctx.fillStyle = '#fff';
            ctx.fillRect(x + 1, y - 2, 2, 2);
            ctx.fillRect(x + 8, y - 1, 2, 2);
        }
    };

    const drawPuck = () => {
        const s = worldToScreen(puck.x, puck.y);
        ctx.fillStyle = '#111';
        ctx.fillRect((s.x | 0) - 2, (s.y | 0) - 1, 5, 3);
        ctx.fillStyle = '#444';
        ctx.fillRect((s.x | 0) - 1, (s.y | 0) - 1, 2, 1);
    };

    const fmtClock = t => {
        const s = Math.max(0, Math.ceil(t));
        const m = (s / 60) | 0;
        const r = s % 60;
        return m + ':' + String(r).padStart(2, '0');
    };

    const drawHud = () => {
        ctx.fillStyle = 'rgba(6,10,22,0.82)';
        ctx.fillRect(0, 0, W, 16);
        ctx.fillRect(0, H - 14, W, 14);
        drawText(home.short, 4, 4, home.jersey, 1);
        drawText(String(state.scoreH), 26, 4, '#ffffff', 1);
        const clock = 'P' + state.period + ' ' + fmtClock(state.clock);
        drawText(clock, (W - textW(clock, 1)) / 2, 4, '#ffe56a', 1);
        const awayLabel = away.short + ' ';
        const awayNum = String(state.scoreA);
        const awayX = W - 4 - textW(awayLabel + awayNum, 1);
        drawText(awayLabel, awayX, 4, away.jersey, 1);
        drawText(awayNum, awayX + textW(awayLabel, 1), 4, '#ffffff', 1);
    };

    const drawTitle = () => {
        ctx.fillStyle = '#07101f';
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 40; i++) {
            ctx.fillStyle = i % 3 ? '#102038' : '#183050';
            ctx.fillRect((i * 47) % W, (i * 29 + blink * 12) % H, 18, 2);
        }
        ctx.fillStyle = '#d7e7f4';
        ctx.fillRect(40, 78, 240, 70);
        ctx.fillStyle = '#d02030';
        ctx.fillRect(40, 110, 240, 3);
        ctx.strokeStyle = '#2450d0';
        ctx.strokeRect(48, 86, 224, 54);
        drawText('BLUE LINE', 92, 28, '#ffe56a', 3);
        drawText('16-BIT ICE HOCKEY', 86, 56, '#9ec0ff', 1);
        drawText('FROST  VS  CINDER', 104, 96, '#16306a', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('PRESS START', 116, 160, '#ffffff', 1);
        drawText('ARROWS SKATE   Z SHOOT', 70, 184, '#8fb0d8', 1);
        drawText('X PASS   C CHECK   ENTER', 68, 196, '#8fb0d8', 1);
        drawText('ORIGINAL GAME  NO LEAGUE MARKS', 62, 210, '#5a7394', 1);
    };

    const drawOver = () => {
        ctx.fillStyle = 'rgba(4,8,18,0.72)';
        ctx.fillRect(0, 0, W, H);
        drawText('FINAL', (W - textW('FINAL', 2)) / 2, 58, '#ffe56a', 2);
        const hs = home.name + '  ' + state.scoreH;
        const as = away.name + '  ' + state.scoreA;
        drawText(hs, (W - textW(hs, 2)) / 2, 92, home.jersey, 2);
        drawText(as, (W - textW(as, 2)) / 2, 116, away.jersey, 2);
        drawText(banner, (W - textW(banner, 1)) / 2, 148, '#ffffff', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', 104, 180, '#9ec0ff', 1);
    };

    const drawBanner = () => {
        if (bannerT <= 0) return;
        const w = textW(banner, 2) + 16;
        ctx.fillStyle = 'rgba(8,12,24,0.8)';
        ctx.fillRect((W - w) / 2, 96, w, 24);
        drawText(banner, (W - textW(banner, 2)) / 2, 102, '#ffe56a', 2);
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
        canvas.style.width = W * scale + 'px';
        canvas.style.height = H * scale + 'px';
    };

    const consumeJust = () => {
        for (const k of Object.keys(just)) just[k] = false;
    };

    const pressStart = () => {
        if (mode === 'title') startGame();
        else if (mode === 'over') { mode = 'title'; sfx.menu(); }
        else if (mode === 'play' || mode === 'face') paused = !paused;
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
            if (mode === 'play' || mode === 'face') paused = !paused;
            else if (mode !== 'title') { mode = 'title'; paused = false; }
        }

        if (!paused) {
            if (mode === 'face') {
                state.faceT -= dt;
                camY = ICE_T + RINK_H / 2;
                if (state.faceT <= 0) {
                    mode = 'play';
                    puck.freeze = 0;
                    sfx.face();
                    banner = '';
                }
            } else if (mode === 'play') updatePlay(dt);
            else if (mode === 'goal') {
                state.goalT -= dt;
                if (state.goalT <= 0) startFaceoff('FACE OFF');
            } else if (mode === 'over') state.overT += dt;
        }

        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
        if (mode === 'title') drawTitle();
        else {
            drawRink();
            const ordered = players.slice().sort((a, b) => a.y - b.y);
            for (const p of ordered) drawPlayer(p);
            drawPuck();
            drawHud();
            if (mode === 'over') drawOver();
            else drawBanner();
            if (paused && mode !== 'over') {
                ctx.fillStyle = 'rgba(0,0,0,0.45)';
                ctx.fillRect(0, 0, W, H);
                drawText('PAUSED', 128, 104, '#ffffff', 2);
            }
        }
        ctx.restore();
        consumeJust();
        touch.shoot = touch.pass = touch.check = false;
    };

    const setKey = (k, down, tap) => {
        const key = k.toLowerCase();
        if (down) {
            if (!keys[key] && tap !== false) just[key] = true;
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
            ' ': 'shoot', enter: 'enter', escape: 'escape', shift: 'shift',
        };
        const name = map[k] || k;
        if (['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'c', 'j', 'k', 'l', 'shoot', 'enter', 'escape', 'p', 'shift', 'pass', 'check'].includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z') setKey('shoot', true);
            if (name === 'x') setKey('pass', true);
            if (name === 'c') setKey('check', true);
            e.preventDefault();
        }
    });
    window.addEventListener('keyup', e => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = {
            arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
            ' ': 'shoot', enter: 'enter', escape: 'escape', shift: 'shift',
        };
        const name = map[k] || k;
        setKey(name, false);
        if (name === 'z') setKey('shoot', false);
        if (name === 'x') setKey('pass', false);
        if (name === 'c') setKey('check', false);
    });

    const holdBtn = (id, name, tapName) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const down = e => {
            e.preventDefault();
            touch[name] = true;
            if (tapName) just[tapName] = true;
            if (name === 'shoot') just.shoot = true;
            if (name === 'pass') just.pass = true;
            if (name === 'check') just.check = true;
        };
        const up = () => { touch[name] = false; };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
    };
    holdBtn('hk-up', 'up');
    holdBtn('hk-down', 'down');
    holdBtn('hk-left', 'left');
    holdBtn('hk-right', 'right');
    holdBtn('hk-shoot', 'shoot');
    holdBtn('hk-pass', 'pass');
    holdBtn('hk-check', 'check');
    const startBtn = document.getElementById('hk-start');
    if (startBtn) startBtn.addEventListener('pointerdown', e => { e.preventDefault(); just.enter = true; });

    window.addEventListener('resize', fitCanvas);

    const api = {
        setActive(on) {
            active = !!on;
            canvas.classList.toggle('hidden', !active);
            const stage = document.getElementById('hockey-stage');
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
        debug: () => ({ mode, period: state.period, clock: state.clock, scoreH: state.scoreH, scoreA: state.scoreA, paused }),
    };
    window.AlanHockey = api;
})();
