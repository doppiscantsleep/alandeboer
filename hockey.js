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
    const PENALTY_LEN = 8;
    const ONE_TIMER = 0.28;

    const canvas = document.getElementById('hockey-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { up: false, down: false, left: false, right: false, shoot: false, pass: false, check: false, switch: false };

    let active = false;
    let raf = 0;
    let last = 0;
    let mode = 'title';
    let blink = 0;
    let shake = 0;
    let banner = '';
    let bannerT = 0;
    let paused = false;
    let lampT = 0;
    let charge = 0;
    let charging = false;
    let switchLock = 0;
    let cellyT = 0;
    let scrum = null;
    let pendingFace = '';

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
        ot: false,
        shotsH: 0,
        shotsA: 0,
        hitsH: 0,
        hitsA: 0,
        faceH: 0,
        faceA: 0,
        faceOpen: false,
        penTeam: -1,
        penT: 0,
        dirtyH: 0,
        dirtyA: 0,
    };

    const puck = { x: CX, y: ICE_T + RINK_H / 2, vx: 0, vy: 0, owner: null, freeze: 0, lastTeam: -1, passT: 0, shot: false };
    const players = [];
    const bits = [];
    let camY = ICE_T + RINK_H / 2;
    let control = 0;

    const audio = {
        ctx: null,
        master: null,
        musicTimer: 0,
        musicStep: 0,
        crowd: null,
        crowdGain: null,
        skateGate: 0,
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

    const fmTone = (freq, dur, vol, bright) => {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        const car = ac.createOscillator();
        const mod = ac.createOscillator();
        const mg = ac.createGain();
        const g = ac.createGain();
        car.type = 'sine';
        mod.type = 'sine';
        car.frequency.setValueAtTime(freq, t0);
        mod.frequency.setValueAtTime(freq * (bright || 2), t0);
        mg.gain.setValueAtTime(freq * 1.6, t0);
        mg.gain.exponentialRampToValueAtTime(freq * 0.2, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        mod.connect(mg).connect(car.frequency);
        car.connect(g).connect(audio.master);
        car.start(t0); mod.start(t0);
        car.stop(t0 + dur + 0.03); mod.stop(t0 + dur + 0.03);
    };

    const noiseBurst = (dur, vol, hp, lp) => {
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
        if (lp) {
            const l = ac.createBiquadFilter();
            l.type = 'lowpass';
            l.frequency.value = lp;
            src.connect(f).connect(l).connect(g).connect(audio.master);
        } else src.connect(f).connect(g).connect(audio.master);
        src.start();
    };

    const organRiff = (notes, step, vol) => {
        notes.forEach((n, i) => {
            setTimeout(() => fmTone(n, step * 1.15, vol || 0.11, 3), i * step * 1000);
        });
    };

    const hushCrowd = () => {
        if (audio.crowd) {
            try { audio.crowd.stop(); } catch (e) {}
            audio.crowd = null;
        }
        audio.crowdGain = null;
    };

    const keepCrowd = want => {
        if (!want || !soundOn() || !active) { hushCrowd(); return; }
        const ac = ensureAudio();
        if (!ac) { hushCrowd(); return; }
        if (audio.crowd) return;
        const n = ac.sampleRate * 1.2;
        const buf = ac.createBuffer(1, n, ac.sampleRate);
        const d = buf.getChannelData(0);
        let lastN = 0;
        for (let i = 0; i < n; i++) {
            lastN = lastN * 0.96 + (Math.random() * 2 - 1) * 0.04;
            d[i] = lastN;
        }
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const f = ac.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 680;
        f.Q.value = 0.7;
        const g = ac.createGain();
        g.gain.value = 0.045;
        src.connect(f).connect(g).connect(audio.master);
        src.start();
        audio.crowd = src;
        audio.crowdGain = g;
    };

    const swellCrowd = (vol) => {
        if (audio.crowdGain) audio.crowdGain.gain.setTargetAtTime(vol, audio.ctx.currentTime, 0.08);
    };

    const sfx = {
        skate: () => noiseBurst(0.045, 0.045, 2200, 5200),
        spray: () => noiseBurst(0.07, 0.07, 1400, 4000),
        pass: () => { tone(460, 0.07, 'square', 0.11, 300); noiseBurst(0.035, 0.07, 1400); },
        shot: () => { tone(160, 0.11, 'sawtooth', 0.18, 80); noiseBurst(0.07, 0.12, 500); fmTone(220, 0.08, 0.06, 4); },
        slap: () => { tone(110, 0.16, 'sawtooth', 0.22, 55); noiseBurst(0.1, 0.16, 280); fmTone(140, 0.12, 0.08, 5); },
        check: () => { tone(78, 0.16, 'square', 0.22, 42); noiseBurst(0.12, 0.16, 160, 900); },
        thud: () => { tone(62, 0.18, 'triangle', 0.2, 36); noiseBurst(0.14, 0.14, 90, 500); },
        board: () => { noiseBurst(0.08, 0.12, 280, 1400); tone(90, 0.06, 'square', 0.08, 50); },
        post: () => { tone(980, 0.09, 'square', 0.12, 420); tone(1480, 0.12, 'triangle', 0.08); noiseBurst(0.05, 0.08, 1800); },
        save: () => { noiseBurst(0.08, 0.12, 400); tone(180, 0.1, 'triangle', 0.1, 90); },
        whistle: () => { tone(1480, 0.18, 'square', 0.1); tone(1760, 0.22, 'square', 0.08); },
        face: () => { organRiff([392, 494, 587, 784], 0.07, 0.1); },
        horn: () => {
            tone(196, 0.55, 'sawtooth', 0.2);
            tone(247, 0.55, 'square', 0.12);
            tone(294, 0.7, 'sawtooth', 0.16);
            organRiff([523, 659, 784, 1046, 784, 659, 784], 0.09, 0.12);
        },
        buzzer: () => { tone(140, 0.45, 'square', 0.18, 110); tone(90, 0.5, 'sawtooth', 0.12); },
        menu: () => tone(520, 0.08, 'square', 0.1, 740),
        switch: () => tone(740, 0.05, 'square', 0.08, 980),
        fight: () => { tone(90, 0.08, 'square', 0.16, 50); noiseBurst(0.08, 0.12, 200); },
    };

    const MUSIC = [196, 247, 294, 330, 294, 247, 220, 196, 165, 196, 247, 294, 330, 392, 330, 294];
    const BASS = [98, 98, 110, 110, 123, 123, 98, 87];

    const tickMusic = dt => {
        if (!active || !soundOn()) {
            audio.musicTimer = 0;
            return;
        }
        if (mode !== 'title' && mode !== 'play' && mode !== 'face' && mode !== 'goal' && mode !== 'inter') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        audio.musicTimer = mode === 'title' ? 0.18 : mode === 'goal' ? 0.12 : 0.16;
        const i = audio.musicStep++;
        if (mode === 'goal') fmTone(MUSIC[i % MUSIC.length] * 2, 0.12, 0.07, 3);
        else tone(MUSIC[i % MUSIC.length], 0.14, 'square', mode === 'title' ? 0.07 : 0.045);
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
            const bitsF = FONT[up[i]] || FONT[' '];
            for (let p = 0; p < 35; p++) {
                if (bitsF[p] === '1') ctx.fillRect(x + (p % 5) * s, y + ((p / 5) | 0) * s, s, s);
            }
            x += 6 * s;
        }
    };

    const textW = (str, scale) => String(str).length * 6 * (scale || 1);

    const spray = (x, y, n, col) => {
        for (let i = 0; i < n; i++) {
            bits.push({
                x, y,
                vx: (Math.random() - 0.5) * 70,
                vy: (Math.random() - 0.5) * 70,
                t: 0.18 + Math.random() * 0.22,
                c: col || '#f4fbff',
            });
        }
    };

    const mkPlayer = (team, role, x, y) => ({
        team, role, x, y, vx: 0, vy: 0, faceX: 0, faceY: team === 0 ? -1 : 1,
        stun: 0, down: 0, stride: 0, homeX: x, homeY: y, checkCd: 0, clearT: 0,
        box: 0, celly: 0, wind: 0, shootCd: 0,
    });

    const onIce = p => p.box <= 0;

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
        puck.lastTeam = -1; puck.passT = 0; puck.shot = false;
        control = 1;
        camY = mid;
        bits.length = 0;
        scrum = null;
        charge = 0;
        charging = false;
        if (state.penTeam === 0) sitPenalty(0);
        if (state.penTeam === 1) sitPenalty(1);
    };

    const sitPenalty = team => {
        const p = players.find(q => q.team === team && q.role === 'R') || players.find(q => q.team === team && q.role !== 'G');
        if (p) {
            p.box = state.penT;
            p.x = team === 0 ? ICE_L - 18 : ICE_R + 18;
            p.y = ICE_T + RINK_H / 2;
            p.vx = 0; p.vy = 0;
        }
    };

    const startFaceoff = (why) => {
        resetLineup();
        mode = 'face';
        state.faceT = FACE_HOLD;
        state.faceOpen = true;
        banner = why || 'FACE OFF';
        bannerT = 1.1;
        sfx.whistle();
        setTimeout(() => { if (mode === 'face') sfx.face(); }, 180);
    };

    const resetStats = () => {
        state.shotsH = 0; state.shotsA = 0;
        state.hitsH = 0; state.hitsA = 0;
        state.faceH = 0; state.faceA = 0;
        state.dirtyH = 0; state.dirtyA = 0;
        state.penTeam = -1; state.penT = 0;
        state.ot = false;
    };

    const startGame = () => {
        state.period = 1;
        state.clock = PERIOD_LEN;
        state.scoreH = 0;
        state.scoreA = 0;
        paused = false;
        resetStats();
        startFaceoff('PERIOD 1');
        sfx.menu();
    };

    const nearestHome = () => {
        let best = 1, bestD = 1e9;
        for (let i = 1; i <= 3; i++) {
            if (!onIce(players[i]) || players[i].down > 0) continue;
            const d = dist(players[i], puck);
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    };

    const cycleHome = () => {
        const ids = [1, 2, 3].filter(i => onIce(players[i]) && players[i].down <= 0);
        if (!ids.length) return;
        const at = ids.indexOf(control);
        control = ids[(at + 1) % ids.length];
        switchLock = 0.55;
        sfx.switch();
    };

    const givePuck = p => {
        puck.owner = p;
        puck.vx = 0; puck.vy = 0;
        puck.x = p.x + p.faceX * 8;
        puck.y = p.y + p.faceY * 8;
        puck.shot = false;
        if (p.team === 0 && p.role !== 'G') {
            control = players.indexOf(p);
            switchLock = 0.2;
        }
        if (state.faceOpen) {
            if (p.team === 0) state.faceH += 1;
            else state.faceA += 1;
            state.faceOpen = false;
        }
        if (puck.lastTeam !== -1 && puck.lastTeam !== p.team) puck.passT = 0;
        puck.lastTeam = p.team;
    };

    const shootPuck = (p, power, towardGoal, slap) => {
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
        puck.vx = dx / L * power + p.vx * 0.4;
        puck.vy = dy / L * power + p.vy * 0.4;
        puck.freeze = 0.08;
        puck.shot = true;
        puck.passT = 0;
        if (p.team === 0) state.shotsH += 1;
        else state.shotsA += 1;
        if (slap) sfx.slap();
        else sfx.shot();
        spray(puck.x, puck.y, 5, '#e8f4ff');
    };

    const passPuck = p => {
        let best = null, bestScore = -1e9;
        for (const q of players) {
            if (q === p || q.team !== p.team || q.role === 'G' || !onIce(q) || q.down > 0) continue;
            const leadX = q.x + q.vx * 0.18, leadY = q.y + q.vy * 0.18;
            const dx = leadX - p.x, dy = leadY - p.y;
            const d = Math.hypot(dx, dy) || 1;
            const align = (dx / d) * p.faceX + (dy / d) * p.faceY;
            const score = align * 46 - d * 0.07;
            if (score > bestScore) { bestScore = score; best = q; }
        }
        if (!best) return;
        const dx = (best.x + best.vx * 0.18) - p.x, dy = (best.y + best.vy * 0.18) - p.y;
        const L = len(dx, dy);
        puck.owner = null;
        puck.vx = dx / L * 230 + best.vx * 0.25;
        puck.vy = dy / L * 230 + best.vy * 0.25;
        puck.freeze = 0.05;
        puck.passT = ONE_TIMER;
        puck.shot = false;
        puck.lastTeam = p.team;
        sfx.pass();
    };

    const knockDown = (q, nx, ny, hard) => {
        q.stun = hard ? 1.05 : 0.7;
        q.down = hard ? 0.95 : 0;
        q.vx += nx * (hard ? 190 : 140);
        q.vy += ny * (hard ? 190 : 140);
        shake = hard ? 0.28 : 0.18;
        spray(q.x, q.y, hard ? 10 : 5, '#ffffff');
        if (hard) sfx.thud();
        if (puck.owner === q) {
            puck.owner = null;
            puck.vx = nx * 90 + (Math.random() - 0.5) * 40;
            puck.vy = ny * 90 + (Math.random() - 0.5) * 40;
            puck.freeze = 0.05;
        }
    };

    const callPenalty = team => {
        state.penTeam = team;
        state.penT = PENALTY_LEN;
        sitPenalty(team);
        banner = (team === 0 ? home.short : away.short) + ' PENALTY';
        bannerT = 1.6;
        sfx.whistle();
        if (team === 0) state.dirtyH = 0;
        else state.dirtyA = 0;
    };

    const tryCheck = p => {
        if (p.checkCd > 0 || p.stun > 0 || p.down > 0 || !onIce(p)) return;
        p.checkCd = 0.42;
        p.vx += p.faceX * 110;
        p.vy += p.faceY * 110;
        sfx.check();
        spray(p.x + p.faceX * 8, p.y + p.faceY * 8, 4, '#dff0ff');
        const spd = Math.hypot(p.vx, p.vy);
        for (const q of players) {
            if (q.team === p.team || q.role === 'G' || !onIce(q)) continue;
            if (dist(p, q) < 17) {
                const hard = spd > 95;
                knockDown(q, p.faceX, p.faceY, hard);
                if (p.team === 0) state.hitsH += 1;
                else state.hitsA += 1;
                if (hard) {
                    if (p.team === 0) state.dirtyH += 1;
                    else state.dirtyA += 1;
                    if ((p.team === 0 ? state.dirtyH : state.dirtyA) >= 3 && state.penT <= 0) callPenalty(p.team);
                    if (q.checkCd > 0.2 && !scrum) {
                        scrum = { a: p, b: q, t: 1.8, mash: 0 };
                        banner = 'SCRUM';
                        bannerT = 1.2;
                        sfx.fight();
                    }
                }
            }
        }
    };

    const inRink = (x, y, pad) => x > ICE_L + pad && x < ICE_R - pad && y > ICE_T + pad && y < ICE_B - pad;

    const bounceBoards = () => {
        const r = 3;
        const goalL = CX - GOAL_W / 2, goalR = CX + GOAL_W / 2;
        const inMouth = puck.x > goalL + 1 && puck.x < goalR - 1;
        const postHit = (puck.x >= goalL - 2 && puck.x <= goalL + 2) || (puck.x >= goalR - 2 && puck.x <= goalR + 2);

        if (puck.x < ICE_L + r) { puck.x = ICE_L + r; if (puck.vx < -18) { sfx.board(); spray(puck.x, puck.y, 3); } puck.vx = Math.abs(puck.vx) * 0.78; }
        if (puck.x > ICE_R - r) { puck.x = ICE_R - r; if (puck.vx > 18) { sfx.board(); spray(puck.x, puck.y, 3); } puck.vx = -Math.abs(puck.vx) * 0.78; }

        if (puck.y < ICE_T + r) {
            if (inMouth && puck.y < ICE_T + 3) return 'home';
            if (postHit && puck.y < ICE_T + 8) {
                puck.vy = Math.abs(puck.vy) * 0.62;
                puck.vx += (puck.x < CX ? -1 : 1) * 70;
                sfx.post();
                shake = 0.12;
            } else {
                puck.y = ICE_T + r; if (puck.vy < -18) sfx.board(); puck.vy = Math.abs(puck.vy) * 0.74;
            }
        }
        if (puck.y > ICE_B - r) {
            if (inMouth && puck.y > ICE_B - 3) return 'away';
            if (postHit && puck.y > ICE_B - 8) {
                puck.vy = -Math.abs(puck.vy) * 0.62;
                puck.vx += (puck.x < CX ? -1 : 1) * 70;
                sfx.post();
                shake = 0.12;
            } else {
                puck.y = ICE_B - r; if (puck.vy > 18) sfx.board(); puck.vy = -Math.abs(puck.vy) * 0.74;
            }
        }
        return null;
    };

    const clampSkater = p => {
        if (!onIce(p)) return;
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

    const closestSkater = (team, x, y) => {
        let best = null, bestD = 1e9;
        for (const q of players) {
            if (q.team !== team || q.role === 'G' || !onIce(q) || q.down > 0) continue;
            const d = Math.hypot(q.x - x, q.y - y);
            if (d < bestD) { bestD = d; best = q; }
        }
        return best;
    };

    const aiThink = (p, dt) => {
        if (!onIce(p) || p.down > 0) return;
        if (p.role === 'G') {
            const gy = p.team === 0 ? ICE_B - 26 : ICE_T + 26;
            const threat = puck.shot || (puck.owner && puck.owner.team !== p.team);
            const look = threat ? 0.92 : 0.4;
            const tx = clamp(CX + (puck.x - CX) * look, CX - 24, CX + 24);
            const challenge = threat && Math.abs(puck.y - gy) < 70 ? 8 : 0;
            const ty = gy + (p.team === 0 ? -challenge : challenge) + (puck.y - gy) * 0.06;
            steer(p, tx, ty, threat ? 118 : 78, 340, dt);
            if (puck.owner === p) {
                p.clearT -= dt;
                if (p.clearT <= 0) {
                    const mate = closestSkater(p.team, p.x, p.team === 0 ? p.y - 80 : p.y + 80)
                        || players.find(q => q.team === p.team && q.role !== 'G' && onIce(q));
                    if (mate) {
                        puck.owner = null;
                        const dx = mate.x - p.x, dy = mate.y - p.y, L = len(dx, dy);
                        puck.vx = dx / L * 190; puck.vy = dy / L * 190;
                        puck.freeze = 0.08;
                        puck.passT = ONE_TIMER;
                    }
                }
                return;
            }
            if (!puck.owner && dist(p, puck) < 13 && puck.freeze <= 0) {
                const speed = Math.hypot(puck.vx, puck.vy);
                const lined = Math.abs(puck.x - p.x) < 11;
                if (speed > 150 && lined && Math.random() < 0.78) {
                    puck.vx *= -0.28;
                    puck.vy *= -0.55;
                    puck.vx += (Math.random() - 0.5) * 80;
                    puck.freeze = 0.1;
                    puck.shot = false;
                    sfx.save();
                    spray(p.x, p.y, 6, '#ffffff');
                } else if (speed > 200 && Math.random() < 0.45) {
                    puck.vy *= -0.4;
                    puck.vx += (puck.x - p.x) * 4;
                    puck.freeze = 0.08;
                    puck.shot = false;
                    sfx.save();
                } else {
                    givePuck(p);
                    p.clearT = 0.32;
                    sfx.save();
                }
            }
            return;
        }

        const mine = puck.owner && puck.owner.team === p.team;
        const theirs = puck.owner && puck.owner.team !== p.team;
        const chaser = closestSkater(p.team, puck.x, puck.y);
        const attackY = p.team === 0 ? ICE_T + 52 : ICE_B - 52;
        const defendY = p.team === 0 ? ICE_B - 90 : ICE_T + 90;
        const lane = p.role === 'L' ? -42 : p.role === 'R' ? 42 : 0;

        if (puck.owner === p) {
            const gy = p.team === 0 ? ICE_T + 40 : ICE_B - 40;
            steer(p, CX + lane * 0.45, gy, p.team === 1 ? 112 : 118, 280, dt);
            const nearGoal = p.team === 0 ? p.y < ICE_T + 118 : p.y > ICE_B - 118;
            const pressured = players.some(q => q.team !== p.team && q.role !== 'G' && onIce(q) && dist(p, q) < 18);
            p.shootCd = Math.max(0, (p.shootCd || 0) - dt);
            if (nearGoal && p.shootCd <= 0 && (Math.random() < 0.012 || pressured && Math.random() < 0.02)) {
                shootPuck(p, 220 + Math.random() * 36, true, Math.random() < 0.3);
                p.shootCd = 1.15;
            } else if (pressured && Math.random() < 0.025) passPuck(p);
            else if (Math.random() < 0.008) passPuck(p);
            return;
        }
        if (theirs) {
            if (p === chaser) {
                steer(p, puck.owner.x, puck.owner.y, 118, 270, dt);
                if (dist(p, puck.owner) < 16 && Math.random() < 0.05) tryCheck(p);
            } else {
                const coverX = CX + lane;
                const coverY = puck.y * 0.45 + defendY * 0.55;
                steer(p, coverX, coverY, 104, 230, dt);
            }
            return;
        }
        if (mine) {
            const ahead = p.team === 0 ? Math.min(puck.y - 46, attackY + 40) : Math.max(puck.y + 46, attackY - 40);
            steer(p, CX + lane, ahead, 112, 240, dt);
            return;
        }
        if (p === chaser) steer(p, puck.x, puck.y, 126, 290, dt);
        else steer(p, CX + lane, puck.y + (p.team === 0 ? 28 : -28), 108, 230, dt);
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

    const shootHeld = () => held('shoot') || held('z') || held('j') || held(' ') || touch.shoot;

    const fireHumanShot = human => {
        const oneT = puck.passT > 0 && puck.lastTeam === 0;
        const slap = charge > 0.22 || oneT;
        const power = oneT ? 310 : 230 + Math.min(1, charge / 0.55) * 110;
        shootPuck(human, power, false, slap);
        charge = 0;
        charging = false;
    };

    const scoreGoal = scored => {
        if (scored === 'home') state.scoreH += 1;
        else state.scoreA += 1;
        mode = 'goal';
        state.goalT = 2.2;
        state.goalTeam = scored === 'home' ? 0 : 1;
        cellyT = 2.6;
        lampT = 2.6;
        banner = (scored === 'home' ? home.name : away.name) + ' GOAL';
        bannerT = 2.4;
        shake = 0.4;
        sfx.horn();
        swellCrowd(0.12);
        for (const p of players) {
            if (p.team === state.goalTeam && p.role !== 'G') p.celly = 2.4;
        }
        if (state.ot) {
            state.goalT = 2.6;
        }
    };

    const endPeriod = () => {
        sfx.buzzer();
        if (state.ot) {
            mode = 'over';
            state.overT = 0;
            banner = state.scoreH === state.scoreA ? 'TIE GAME' : (state.scoreH > state.scoreA ? 'FROST WIN' : 'CINDER WIN');
            bannerT = 3;
            return;
        }
        if (state.period >= 3) {
            if (state.scoreH === state.scoreA) {
                state.ot = true;
                state.period = 4;
                state.clock = 0;
                mode = 'inter';
                banner = 'OVERTIME';
                bannerT = 2;
                pendingFace = 'SUDDEN DEATH';
                return;
            }
            mode = 'over';
            state.overT = 0;
            banner = state.scoreH > state.scoreA ? 'FROST WIN' : 'CINDER WIN';
            bannerT = 3;
            return;
        }
        mode = 'inter';
        banner = 'END OF PERIOD ' + state.period;
        bannerT = 2;
        pendingFace = 'PERIOD ' + (state.period + 1);
    };

    const leaveIntermission = () => {
        if (!state.ot || state.period !== 4 || pendingFace !== 'SUDDEN DEATH') {
            if (!state.ot) {
                state.period += 1;
                state.clock = PERIOD_LEN;
            }
        } else {
            state.clock = 0;
        }
        startFaceoff(pendingFace || 'FACE OFF');
    };

    const updatePlay = dt => {
        if (state.ot) state.clock += dt;
        else {
            state.clock -= dt;
            if (state.clock <= 0) {
                state.clock = 0;
                endPeriod();
                return;
            }
        }

        if (state.penT > 0) {
            state.penT -= dt;
            for (const p of players) if (p.box > 0) p.box = state.penT;
            if (state.penT <= 0) {
                state.penT = 0;
                state.penTeam = -1;
                for (const p of players) p.box = 0;
                banner = 'FULL STRENGTH';
                bannerT = 1;
            }
        }

        if (scrum) {
            scrum.t -= dt;
            if (tapped('check') || tapped('c') || tapped('l') || touch.check) scrum.mash += 1;
            if (scrum.t <= 0) {
                const winner = scrum.mash >= 3 ? scrum.a : scrum.b;
                knockDown(winner === scrum.a ? scrum.b : scrum.a, winner.faceX, winner.faceY, true);
                if (!puck.owner) givePuck(winner);
                scrum = null;
            }
        }

        switchLock = Math.max(0, switchLock - dt);
        puck.passT = Math.max(0, puck.passT - dt);
        const me = players[control];
        if (puck.owner && puck.owner.team === 0 && puck.owner.role !== 'G' && onIce(puck.owner)) {
            control = players.indexOf(puck.owner);
        } else if (switchLock <= 0 && (!puck.owner || (puck.owner && puck.owner.team !== 0))) {
            if (!me || me.stun > 0 || me.down > 0 || !onIce(me) || dist(me, puck) > 58) control = nearestHome();
        }

        if (tapped('switch') || tapped('tab') || tapped('q') || tapped('e')) cycleHome();

        const mv = readMove();
        const human = players[control];
        if (human && human.stun <= 0 && human.down <= 0 && onIce(human) && !scrum) {
            if (mv.x || mv.y) {
                const L = len(mv.x, mv.y);
                const ix = mv.x / L, iy = mv.y / L;
                human.vx += ix * 460 * dt;
                human.vy += iy * 460 * dt;
                const turn = human.faceX * ix + human.faceY * iy;
                human.faceX = ix; human.faceY = iy;
                human.stride += dt * 12;
                audio.skateGate -= dt;
                if (audio.skateGate <= 0) { sfx.skate(); audio.skateGate = 0.09; }
                if (turn < 0.2) {
                    spray(human.x, human.y + 6, 2, '#f7fcff');
                    if (Math.random() < 0.2) sfx.spray();
                }
            } else {
                const sp = Math.hypot(human.vx, human.vy);
                if (sp > 70) spray(human.x, human.y + 6, 1, '#eef7ff');
            }
            const sp = Math.hypot(human.vx, human.vy);
            const max = puck.owner === human ? 142 : 154;
            if (sp > max) { human.vx *= max / sp; human.vy *= max / sp; }
        }

        if (human && puck.owner === human) {
            if (shootHeld()) {
                charging = true;
                charge = Math.min(0.7, charge + dt);
                human.wind = charge;
            } else if (charging || tapped('shoot') || tapped(' ') || tapped('z') || tapped('j')) {
                fireHumanShot(human);
            }
        } else {
            charging = false;
            charge = 0;
            if (human) human.wind = 0;
            if (human && (tapped('shoot') || tapped(' ') || tapped('z') || tapped('j'))) tryCheck(human);
        }
        if (tapped('pass') || tapped('x') || tapped('k')) {
            if (human && puck.owner === human) passPuck(human);
            else cycleHome();
        }
        if (tapped('check') || tapped('c') || tapped('l') || tapped('shift')) {
            if (human) tryCheck(human);
        }

        for (const p of players) {
            p.stun = Math.max(0, p.stun - dt);
            p.down = Math.max(0, p.down - dt);
            p.checkCd = Math.max(0, p.checkCd - dt);
            p.celly = Math.max(0, p.celly - dt);
            if (!onIce(p)) continue;
            const humanControlled = p === human && p.team === 0 && p.role !== 'G';
            if (!humanControlled || p.stun > 0 || p.down > 0) {
                if (p.stun <= 0 && p.down <= 0 && !scrum) aiThink(p, dt);
            }
            const ice = humanControlled && p.stun <= 0 ? 0.46 : 0.38;
            p.vx *= Math.pow(ice, dt);
            p.vy *= Math.pow(ice, dt);
            if (p.down > 0) { p.vx *= 0.86; p.vy *= 0.86; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            clampSkater(p);
            p.stride += Math.hypot(p.vx, p.vy) * dt * 0.08;
            if (Math.hypot(p.vx, p.vy) > 90 && Math.random() < 0.12) spray(p.x, p.y + 7, 1, '#f3f9ff');
        }

        for (let i = 0; i < players.length; i++) {
            for (let j = i + 1; j < players.length; j++) {
                const a = players[i], b = players[j];
                if (!onIce(a) || !onIce(b)) continue;
                const dx = b.x - a.x, dy = b.y - a.y;
                const d = Math.hypot(dx, dy);
                if (d > 0 && d < 12) {
                    const push = (12 - d) / 2;
                    const nx = dx / d, ny = dy / d;
                    a.x -= nx * push; a.y -= ny * push;
                    b.x += nx * push; b.y += ny * push;
                    const rel = Math.hypot(a.vx - b.vx, a.vy - b.vy);
                    if (a.team !== b.team && rel > 210 && a.role !== 'G' && b.role !== 'G' && a.checkCd > 0.2 && b.down <= 0) {
                        knockDown(b, a.faceX, a.faceY, true);
                        if (a.team === 0) state.hitsH += 1;
                        else state.hitsA += 1;
                    } else if (a.team !== b.team && rel > 210 && a.role !== 'G' && b.role !== 'G' && b.checkCd > 0.2 && a.down <= 0) {
                        knockDown(a, b.faceX, b.faceY, true);
                        if (b.team === 0) state.hitsH += 1;
                        else state.hitsA += 1;
                    }
                }
            }
        }

        puck.freeze = Math.max(0, puck.freeze - dt);
        if (puck.owner) {
            const o = puck.owner;
            puck.x = o.x + o.faceX * 9;
            puck.y = o.y + o.faceY * 9;
        } else {
            puck.vx *= Math.pow(0.34, dt);
            puck.vy *= Math.pow(0.34, dt);
            const steps = 4;
            for (let s = 0; s < steps; s++) {
                puck.x += puck.vx * dt / steps;
                puck.y += puck.vy * dt / steps;
                const scored = bounceBoards();
                if (scored) {
                    scoreGoal(scored);
                    return;
                }
                if (puck.freeze <= 0) {
                    let taker = null, best = 13;
                    for (const p of players) {
                        if (!onIce(p) || p.down > 0) continue;
                        const d = dist(p, puck);
                            const reach = p.role === 'G' ? 18 : 12;
                        if (d < reach && d < best && p.stun <= 0) { best = d; taker = p; }
                    }
                    if (taker) {
                        if (taker.role === 'G') {
                            const speed = Math.hypot(puck.vx, puck.vy);
                            const open = Math.abs(puck.x - taker.x);
                            const beat = open > 13 && speed > 210 && Math.random() < 0.45;
                            if (beat) {
                                puck.vx *= 0.92;
                                puck.vy *= 0.92;
                            } else if (puck.shot && speed > 150 && (open > 8 || Math.random() < 0.38)) {
                                puck.vx *= -0.32;
                                puck.vy *= -0.48;
                                puck.vx += (puck.x - taker.x) * 3.2;
                                puck.freeze = 0.1;
                                puck.shot = false;
                                sfx.save();
                                spray(taker.x, taker.y, 5);
                                break;
                            } else {
                                givePuck(taker);
                                break;
                            }
                        } else {
                            givePuck(taker);
                            if (puck.passT > 0 && taker.team === 0) {
                                banner = 'ONE TIMER';
                                bannerT = 0.45;
                            }
                            break;
                        }
                    }
                }
            }
        }

        camY += ((puck.y) - camY) * Math.min(1, dt * 4.6);
        camY = clamp(camY, ICE_T + 90, ICE_B - 90);

        for (let i = bits.length - 1; i >= 0; i--) {
            const b = bits[i];
            b.t -= dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (b.t <= 0) bits.splice(i, 1);
        }
    };

    const worldToScreen = (x, y) => ({ x: x, y: y - camY + H / 2 + 8 });

    const drawLamp = (yy, on) => {
        const s = worldToScreen(CX, yy);
        ctx.fillStyle = on && ((blink * 10) | 0) % 2 === 0 ? '#ff2a2a' : '#5a1010';
        ctx.fillRect((s.x | 0) - 6, (s.y | 0) - 4, 12, 8);
        if (on && ((blink * 10) | 0) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,40,40,0.35)';
            ctx.fillRect((s.x | 0) - 14, (s.y | 0) - 10, 28, 20);
        }
    };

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
        // Short pairs of skate cuts anchored to rink space.
        for (let i = 0; i < 220; i++) {
            const x = ICE_L + (i * 73) % (RINK_W - 12);
            const y = top + (i * 127) % (RINK_H - 5);
            if (y < -5 || y > H) continue;
            for (let j = 0; j < 4; j++) {
                const u = x + (i % 2 ? j : 3 - j) * 3;
                ctx.fillStyle = '#b9d3e8';
                ctx.fillRect(u, y + j, 3, 1);
                ctx.fillStyle = '#effaff';
                ctx.fillRect(u, y + j + 1, 3, 1);
            }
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

        drawLamp(ICE_T - 12, lampT > 0 && state.goalTeam === 0);
        drawLamp(ICE_B + 12, lampT > 0 && state.goalTeam === 1);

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

        ctx.fillStyle = '#101828';
        ctx.fillRect(4, 92, 22, 40);
        ctx.fillRect(W - 26, 92, 22, 40);
        drawText('BOX', 6, 86, '#6f86a8', 1);
    };

    const drawStar = (x, y) => {
        ctx.fillStyle = '#ffe56a';
        ctx.fillRect(x + 2, y, 3, 1);
        ctx.fillRect(x + 1, y + 1, 5, 1);
        ctx.fillRect(x, y + 2, 7, 1);
        ctx.fillRect(x + 1, y + 3, 5, 1);
        ctx.fillRect(x, y + 4, 2, 1);
        ctx.fillRect(x + 5, y + 4, 2, 1);
    };

    const drawPlayer = p => {
        if (!onIce(p) && p.role !== 'G') {
            const bx = p.team === 0 ? 8 : W - 22;
            ctx.fillStyle = p.team === 0 ? home.jersey : away.jersey;
            ctx.fillRect(bx, 108, 10, 14);
            return;
        }
        const s = worldToScreen(p.x, p.y);
        if (s.y < -16 || s.y > H + 16) return;
        const pal = p.team === 0 ? home : away;
        const bob = p.down > 0 ? 0 : Math.sin(p.stride) * 1.2;
        const x = (s.x | 0) - 5;
        const y = (s.y | 0) - 8 + bob;
        if (p === players[control] && mode === 'play') {
            ctx.strokeStyle = ((blink * 8) | 0) % 2 ? '#ffe56a' : '#fff4b0';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(s.x, s.y + 4, 10, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(20,40,70,0.28)';
        ctx.fillRect(x + 1, y + 16, 10, 3);
        if (p.down > 0) {
            ctx.fillStyle = pal.pants;
            ctx.fillRect(x - 2, y + 10, 14, 4);
            ctx.fillStyle = pal.jersey;
            ctx.fillRect(x, y + 7, 12, 4);
            ctx.fillStyle = pal.helm;
            ctx.fillRect(x + 10, y + 6, 5, 4);
        } else {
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
            const reach = p.celly > 0 ? -4 : 0;
            const sx = x + 5 + p.faceX * 7;
            const sy = y + 10 + p.faceY * 6 + reach;
            ctx.fillRect(sx, sy, 2, 2);
            ctx.fillRect(x + 5, y + 11, (sx - (x + 5)) || 1, 1);
            if (p.celly > 0) {
                ctx.fillStyle = pal.trim;
                ctx.fillRect(x, y + 2, 2, 4);
                ctx.fillRect(x + 9, y + 2, 2, 4);
            }
            if (p.wind > 0.12) {
                ctx.fillStyle = '#ffe56a';
                ctx.fillRect(x + 1, y - 6, Math.max(1, (p.wind / 0.7) * 10), 2);
            }
        }
        if (p === players[control] && mode === 'play') drawStar(x + 2, y - 8);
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

    const drawBits = () => {
        for (const b of bits) {
            const s = worldToScreen(b.x, b.y);
            ctx.fillStyle = b.c;
            ctx.fillRect(s.x | 0, s.y | 0, 1, 1);
        }
    };

    const fmtClock = t => {
        const s = Math.max(0, state.ot ? Math.floor(t) : Math.ceil(t));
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
        const clock = (state.ot ? 'OT ' : 'P' + state.period + ' ') + fmtClock(state.clock);
        drawText(clock, (W - textW(clock, 1)) / 2, 4, '#ffe56a', 1);
        const awayLabel = away.short + ' ';
        const awayNum = String(state.scoreA);
        const awayX = W - 4 - textW(awayLabel + awayNum, 1);
        drawText(awayLabel, awayX, 4, away.jersey, 1);
        drawText(awayNum, awayX + textW(awayLabel, 1), 4, '#ffffff', 1);
        let foot = 'TAB SWITCH  HOLD Z SLAP';
        if (state.penT > 0) foot = 'PP ' + (state.penTeam === 0 ? away.short : home.short) + '  ' + state.penT.toFixed(0);
        drawText(foot, 4, H - 11, '#9ec0ff', 1);
        if (lampT > 0 && ((blink * 10) | 0) % 2 === 0) {
            ctx.fillStyle = '#ff2a2a';
            ctx.fillRect(W / 2 - 18, 18, 36, 6);
            ctx.fillStyle = 'rgba(255,40,40,0.35)';
            ctx.fillRect(W / 2 - 28, 16, 56, 12);
        }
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
        // Mirrored stitched team crests, drawn on the native pixel grid.
        const crest = [
            '11111111111','12222222221','12222322221','12223332221',
            '12333333321','12233333221','12223332221','12233233221',
            '01222222210','00122222100','00012221000','00001110000'
        ];
        for (const side of [-1, 1]) {
            const palette = ['', '#132144', side < 0 ? '#2766cd' : '#ce3439', side < 0 ? '#affaff' : '#ffdf60'];
            crest.forEach((row, y) => {
                for (let x = 0; x < row.length; x++) {
                    if (row[x] === '0') continue;
                    ctx.fillStyle = palette[row[x]];
                    ctx.fillRect(144 + side * 85 + x * 3, 94 + y * 3, 3, 3);
                }
            });
        }
        for (let x = 103; x < 216; x += 7) {
            ctx.fillStyle = '#fff6e3';
            ctx.fillRect(x, 111, 3, 1);
        }
        drawText('BLUE LINE', 92, 28, '#ffe56a', 3);
        drawText('16-BIT ICE HOCKEY', 86, 56, '#9ec0ff', 1);
        drawText('FROST  VS  CINDER', 104, 96, '#16306a', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('PRESS START', 116, 160, '#ffffff', 1);
        drawText('ARROWS SKATE   Z SHOOT', 70, 180, '#8fb0d8', 1);
        drawText('X PASS  C CHECK  TAB SWAP', 58, 192, '#8fb0d8', 1);
        drawText('ORIGINAL GAME  NO LEAGUE MARKS', 62, 210, '#5a7394', 1);
    };

    const drawInter = () => {
        ctx.fillStyle = 'rgba(4,8,18,0.94)';
        ctx.fillRect(24, 36, 272, 156);
        drawText(state.ot && pendingFace === 'SUDDEN DEATH' ? 'OVERTIME' : 'INTERMISSION', 70, 46, '#ffe56a', 2);
        const line1 = home.short + '  ' + state.scoreH + '   ' + away.short + '  ' + state.scoreA;
        drawText(line1, (W - textW(line1, 1)) / 2, 74, '#ffffff', 1);
        drawText('SHOTS   ' + state.shotsH + '  -  ' + state.shotsA, 86, 96, '#9ec0ff', 1);
        drawText('HITS    ' + state.hitsH + '  -  ' + state.hitsA, 86, 110, '#9ec0ff', 1);
        drawText('FACEOFF ' + state.faceH + '  -  ' + state.faceA, 86, 124, '#9ec0ff', 1);
        if (state.ot && pendingFace === 'SUDDEN DEATH') drawText('FIRST GOAL WINS', 104, 144, '#ffb0b0', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('PRESS START', 116, 166, '#ffffff', 1);
    };

    const drawOver = () => {
        ctx.fillStyle = 'rgba(4,8,18,0.9)';
        ctx.fillRect(0, 0, W, H);
        drawText('FINAL', (W - textW('FINAL', 2)) / 2, 42, '#ffe56a', 2);
        const hs = home.name + '  ' + state.scoreH;
        const as = away.name + '  ' + state.scoreA;
        drawText(hs, (W - textW(hs, 2)) / 2, 72, home.jersey, 2);
        drawText(as, (W - textW(as, 2)) / 2, 96, away.jersey, 2);
        drawText(banner, (W - textW(banner, 1)) / 2, 124, '#ffffff', 1);
        drawText('SHOTS ' + state.shotsH + '-' + state.shotsA + '  HITS ' + state.hitsH + '-' + state.hitsA, 62, 146, '#9ec0ff', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', 104, 176, '#9ec0ff', 1);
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
        canvas.style.setProperty('width', W * scale + 'px', 'important');
        canvas.style.setProperty('height', H * scale + 'px', 'important');
    };

    const consumeJust = () => {
        for (const k of Object.keys(just)) just[k] = false;
    };

    const pressStart = () => {
        if (mode === 'title') startGame();
        else if (mode === 'over') { mode = 'title'; sfx.menu(); }
        else if (mode === 'inter') leaveIntermission();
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
        lampT = Math.max(0, lampT - dt);
        tickMusic(dt);
        keepCrowd(mode === 'play' || mode === 'face' || mode === 'goal');
        if (mode !== 'goal') swellCrowd(0.045);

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
                    banner = '';
                }
            } else if (mode === 'play') updatePlay(dt);
            else if (mode === 'goal') {
                state.goalT -= dt;
                cellyT = Math.max(0, cellyT - dt);
                if (state.goalT <= 0) {
                    if (state.ot) {
                        mode = 'over';
                        banner = state.scoreH > state.scoreA ? 'FROST WIN' : 'CINDER WIN';
                        bannerT = 3;
                    } else startFaceoff('FACE OFF');
                }
            } else if (mode === 'over') state.overT += dt;
        }

        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
        if (mode === 'title') drawTitle();
        else {
            drawRink();
            drawBits();
            const ordered = players.slice().sort((a, b) => a.y - b.y);
            for (const p of ordered) drawPlayer(p);
            drawPuck();
            drawHud();
            if (mode === 'over') drawOver();
            else if (mode === 'inter') drawInter();
            else drawBanner();
            if (scrum) {
                ctx.fillStyle = 'rgba(8,10,20,0.35)';
                ctx.fillRect(70, 70, 180, 28);
                drawText('MASH CHECK', 104, 78, '#ffe56a', 2);
            }
            if (paused && mode !== 'over' && mode !== 'inter') {
                ctx.fillStyle = 'rgba(0,0,0,0.45)';
                ctx.fillRect(0, 0, W, H);
                drawText('PAUSED', 128, 104, '#ffffff', 2);
            }
        }
        ctx.restore();
        consumeJust();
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
            ' ': 'shoot', enter: 'enter', escape: 'escape', shift: 'shift', tab: 'tab',
        };
        const name = map[k] || k;
        if (['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'c', 'j', 'k', 'l', 'q', 'e', 'shoot', 'enter', 'escape', 'p', 'shift', 'tab', 'pass', 'check', 'switch'].includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z') setKey('shoot', true);
            if (name === 'x') setKey('pass', true);
            if (name === 'c') setKey('check', true);
            if (name === 'tab' || name === 'q' || name === 'e') setKey('switch', true);
            e.preventDefault();
        }
    });
    window.addEventListener('keyup', e => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = {
            arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
            ' ': 'shoot', enter: 'enter', escape: 'escape', shift: 'shift', tab: 'tab',
        };
        const name = map[k] || k;
        setKey(name, false);
        if (name === 'z') setKey('shoot', false);
        if (name === 'x') setKey('pass', false);
        if (name === 'c') setKey('check', false);
        if (name === 'tab' || name === 'q' || name === 'e') setKey('switch', false);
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
            if (name === 'switch') just.switch = true;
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
    holdBtn('hk-switch', 'switch');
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
                hushCrowd();
            }
        },
        isActive: () => active,
        debug: () => ({
            mode, period: state.period, clock: state.clock, scoreH: state.scoreH, scoreA: state.scoreA,
            paused, ot: state.ot, shotsH: state.shotsH, shotsA: state.shotsA, hitsH: state.hitsH, hitsA: state.hitsA,
            faceH: state.faceH, faceA: state.faceA, penT: state.penT, banner, control,
        }),
    };
    window.AlanHockey = api;
})();
