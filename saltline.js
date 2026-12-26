/* SALT LINE — an original 16-bit night-road racer for alandeboer.computer.
   Pixel art, chiptune, and courses written for this site. No ripped assets. */
(() => {
    const W = 320, H = 224;
    const HI_KEY = 'saltline-best';
    const canvas = document.getElementById('saltline-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const keys = Object.create(null);
    const just = Object.create(null);
    const touch = { left: false, right: false, gas: false, brake: false, kick: false, draft: false };

    let active = false;
    let raf = 0;
    let last = 0;
    let mode = 'title';
    let blink = 0;
    let paused = false;
    let shake = 0;
    let courseI = 0;
    let score = 0;
    let best = 0;
    let continues = 2;
    let raceT = 0;
    let timeLeft = 0;
    let introT = 0;
    let clearT = 0;
    let contT = 0;
    let overT = 0;
    let endT = 0;
    let banner = '';
    let bannerT = 0;
    let place = 6;
    let finishPlace = 0;
    let camZ = 0;
    let skyShift = 0;
    let hillShift = 0;

    try { best = Math.max(0, parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0); } catch (e) { best = 0; }

    const audio = { ctx: null, master: null, musicTimer: 0, musicStep: 0, eng: null, engGain: null, wind: null, windGain: null };

    const soundOn = () => {
        const btn = document.getElementById('sound-btn');
        return !!(btn && btn.classList.contains('on'));
    };

    const hush = () => {
        audio.musicTimer = 0;
        if (audio.master && audio.ctx) {
            try { audio.master.gain.setTargetAtTime(0.0001, audio.ctx.currentTime, 0.03); } catch (e) {}
        }
        stopEngine();
    };

    const ensureAudio = () => {
        if (!soundOn() || !active) return null;
        if (!audio.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            audio.ctx = new AC();
            audio.master = audio.ctx.createGain();
            audio.master.gain.value = 0.22;
            audio.master.connect(audio.ctx.destination);
        }
        if (audio.master) audio.master.gain.setTargetAtTime(0.22, audio.ctx.currentTime, 0.02);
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

    const noiseBurst = (dur, vol) => {
        const ac = ensureAudio();
        if (!ac) return;
        const n = Math.floor(ac.sampleRate * dur);
        const buf = ac.createBuffer(1, n, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const g = ac.createGain();
        g.gain.value = vol || 0.08;
        src.connect(g).connect(audio.master);
        src.start();
    };

    const stopEngine = () => {
        if (audio.eng) {
            try { audio.eng.stop(); } catch (e) {}
            audio.eng = null;
        }
        if (audio.wind) {
            try { audio.wind.stop(); } catch (e) {}
            audio.wind = null;
        }
        audio.engGain = null;
        audio.windGain = null;
    };

    const keepEngine = (speed, maxSpeed) => {
        const ac = ensureAudio();
        if (!ac || mode !== 'play' || paused) {
            if (audio.engGain) audio.engGain.gain.setTargetAtTime(0.0001, ac ? ac.currentTime : 0, 0.05);
            return;
        }
        if (!audio.eng) {
            audio.eng = ac.createOscillator();
            audio.eng.type = 'sawtooth';
            audio.engGain = ac.createGain();
            audio.engGain.gain.value = 0.0001;
            audio.eng.connect(audio.engGain).connect(audio.master);
            audio.eng.start();
            const n = Math.floor(ac.sampleRate * 0.4);
            const buf = ac.createBuffer(1, n, ac.sampleRate);
            const d = buf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
            audio.wind = ac.createBufferSource();
            audio.wind.buffer = buf;
            audio.wind.loop = true;
            audio.windGain = ac.createGain();
            audio.windGain.gain.value = 0.0001;
            const filt = ac.createBiquadFilter();
            filt.type = 'bandpass';
            filt.frequency.value = 900;
            audio.wind.connect(filt).connect(audio.windGain).connect(audio.master);
            audio.wind.start();
        }
        const pct = Math.max(0, speed / maxSpeed);
        audio.eng.frequency.setTargetAtTime(48 + pct * 92, ac.currentTime, 0.04);
        audio.engGain.gain.setTargetAtTime(0.018 + pct * 0.03, ac.currentTime, 0.05);
        audio.windGain.gain.setTargetAtTime(0.01 + pct * 0.035, ac.currentTime, 0.05);
    };

    const MUSIC = {
        title: [196, 247, 294, 330, 294, 247, 220, 196, 175, 196, 247, 294],
        mill: [262, 330, 392, 330, 294, 330, 262, 247, 220, 247, 262, 330, 392, 440, 392, 330],
        lake: [220, 262, 330, 392, 330, 262, 247, 220, 196, 220, 262, 294, 330, 294, 262, 220],
        ridge: [175, 196, 233, 262, 233, 196, 175, 165, 147, 165, 175, 196, 233, 262, 294, 262],
        end: [262, 330, 392, 523, 392, 330, 294, 262, 247, 262, 330, 392],
    };

    const tickMusic = dt => {
        if (!soundOn() || !active) return;
        if (paused) { audio.musicTimer = 0; return; }
        if (mode !== 'title' && mode !== 'play' && mode !== 'intro' && mode !== 'clear' && mode !== 'ending') return;
        audio.musicTimer -= dt;
        if (audio.musicTimer > 0) return;
        const bank = mode === 'title' ? MUSIC.title
            : mode === 'ending' ? MUSIC.end
            : courseI === 1 ? MUSIC.lake
            : courseI === 2 ? MUSIC.ridge
            : MUSIC.mill;
        audio.musicTimer = mode === 'title' ? 0.2 : 0.135;
        const i = audio.musicStep++;
        tone(bank[i % bank.length], 0.12, 'square', mode === 'title' ? 0.05 : 0.038);
        if (i % 2 === 0) tone(bank[i % bank.length] / 2, 0.16, 'triangle', 0.04);
        if (i % 4 === 0) noiseBurst(0.018, 0.018);
    };

    const sfx = {
        menu: () => tone(520, 0.08, 'square', 0.08),
        bump: () => { tone(140, 0.12, 'sawtooth', 0.1, 70); noiseBurst(0.08, 0.08); },
        crash: () => { tone(90, 0.28, 'sawtooth', 0.14, 40); noiseBurst(0.22, 0.14); },
        kick: () => tone(280, 0.07, 'square', 0.09, 160),
        draft: () => tone(640, 0.16, 'triangle', 0.1, 980),
        pass: () => tone(720, 0.08, 'square', 0.07),
        win: () => { tone(392, 0.12, 'square', 0.1); tone(523, 0.18, 'square', 0.1); },
        lose: () => tone(160, 0.3, 'sawtooth', 0.1, 80),
        count: () => tone(440, 0.08, 'square', 0.08),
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

    const SEG = 200;
    const ROAD = 2100;
    const CAM_H = 1100;
    const CAM_D = 0.84;
    const CAM_BACK = CAM_H * CAM_D;
    const DRAW = 200;

    const COURSES = [
        {
            name: 'MILL ROAD',
            goal: 4,
            time: 78,
            sky: ['#1a1430', '#3a2a48', '#c47848'],
            fog: '#c47848',
            grass: ['#2f4a22', '#27401c'],
            road: ['#4a4c56', '#42444e'],
            rumble: ['#d8c8a0', '#8a3030'],
            lane: '#d8d0b0',
            hillCol: '#2a2438',
            tree: '#1c3018',
            pace: 0.58,
            trafficN: 5,
            plan: [
                [36, 0, 0], [22, 2.4, 280], [28, 0, 80], [24, -3.0, -220],
                [30, 0.6, 0], [20, 3.2, 360], [26, -1.8, -160], [34, 0, 0],
                [22, -3.4, 240], [28, 1.6, -280], [40, 0, 60], [24, 2.6, 0],
                [30, -1.0, -120], [36, 0, 0],
            ],
        },
        {
            name: 'LAKE CUT',
            goal: 3,
            time: 86,
            sky: ['#071428', '#123056', '#2a6a88'],
            fog: '#1a4060',
            grass: ['#1c3a38', '#163230'],
            road: ['#3a4454', '#343c4c'],
            rumble: ['#c8d8e0', '#2a5080'],
            lane: '#d0e4f0',
            hillCol: '#0c2030',
            tree: '#0e2824',
            pace: 0.66,
            trafficN: 7,
            plan: [
                [28, 0, 0], [18, 3.6, 420], [22, 0.6, 180], [20, -4.0, -340],
                [16, -2.0, -480], [24, 3.0, 520], [18, 4.2, 160], [26, -3.2, -220],
                [20, 0, 380], [18, -4.4, -420], [22, 3.4, 260], [28, -1.6, -180],
                [24, 2.4, 120], [32, 0, 0],
            ],
        },
        {
            name: 'RIDGE NIGHT',
            goal: 1,
            time: 94,
            sky: ['#120818', '#2a1030', '#6a2848'],
            fog: '#3a1830',
            grass: ['#2a2030', '#221828'],
            road: ['#3a3844', '#32303c'],
            rumble: ['#e0c070', '#802040'],
            lane: '#f0d8a0',
            hillCol: '#1a1020',
            tree: '#18101c',
            pace: 0.74,
            trafficN: 8,
            plan: [
                [22, 0, 120], [16, 4.2, 560], [14, -4.6, -520], [18, 3.6, 480],
                [12, -3.0, -640], [16, 4.8, 420], [14, -4.0, 300], [18, 2.0, -460],
                [16, -4.8, 540], [14, 4.0, -380], [18, -3.4, 280], [20, 3.0, -220],
                [16, -2.4, 360], [28, 0, -160], [24, 0, 0],
            ],
        },
    ];

    let segments = [];
    let trackLen = 0;
    let sprites = [];
    const player = {
        x: 0, z: 0, speed: 0, max: 5200, crash: 0, lean: 0, kickT: 0, draft: 0, burst: 0, inv: 0,
    };
    let rivals = [];
    let traffic = [];

    const addSeg = (curve, y) => {
        const n = segments.length;
        segments.push({
            i: n,
            z: n * SEG,
            curve,
            y,
            sprites: [],
        });
    };

    const lastY = () => segments.length ? segments[segments.length - 1].y : 0;

    const buildCourse = spec => {
        segments = [];
        let y = 0;
        spec.plan.forEach(step => {
            const [count, curve, hill] = step;
            for (let i = 0; i < count; i++) {
                const t = count <= 1 ? 1 : i / (count - 1);
                const ease = t * t * (3 - 2 * t);
                y += hill / count;
                addSeg(curve * (0.35 + 0.65 * Math.sin(ease * Math.PI)), y);
            }
        });
        for (let i = 0; i < 24; i++) addSeg(0, lastY());
        trackLen = segments.length * SEG;
        sprites = [];
        for (let i = 8; i < segments.length - 10; i += 3) {
            const side = (i % 6 === 0) ? -1 : 1;
            const kind = (i % 9 === 0) ? 'sign' : (i % 5 === 0) ? 'post' : 'tree';
            segments[i].sprites.push({ kind, x: side * (1.35 + (i % 3) * 0.12), z: segments[i].z });
        }
        if (segments[segments.length - 12]) {
            segments[segments.length - 12].sprites.push({ kind: 'finish', x: 0, z: segments[segments.length - 12].z });
        }
    };

    const findSeg = z => {
        const i = clamp(Math.floor(z / SEG), 0, segments.length - 1);
        return segments[i];
    };

    const proj = (worldX, worldY, worldZ, camX, camY, camZZ) => {
        const dz = Math.max(8, worldZ - camZZ);
        const scale = CAM_D / dz;
        return {
            x: Math.round((W / 2) + scale * (worldX - camX) * W / 2),
            y: Math.round((H / 2) - scale * (worldY - camY) * H / 2),
            w: Math.round(scale * ROAD * W / 2),
            scale,
            dz,
        };
    };

    const held = name => !!(keys[name] || touch[name]);
    const tapped = name => !!just[name];

    const startCourse = i => {
        courseI = i;
        const spec = COURSES[i];
        buildCourse(spec);
        player.x = 0;
        player.z = 0;
        player.speed = 0;
        player.crash = 0;
        player.lean = 0;
        player.kickT = 0;
        player.draft = 0;
        player.burst = 0;
        player.inv = 0;
        camZ = 0;
        raceT = 0;
        timeLeft = spec.time;
        rivals = [];
        const colors = ['#d05040', '#d0b040', '#40a0d0', '#c070d0', '#50c070'];
        for (let r = 0; r < 5; r++) {
            rivals.push({
                x: ((r % 3) - 1) * 0.38,
                z: 2200 + r * 340,
                speed: 2400 + r * 80,
                color: colors[r],
                wobble: 0,
                block: 0,
                name: r,
            });
        }
        traffic = [];
        for (let t = 0; t < spec.trafficN; t++) {
            traffic.push({
                x: ((t % 3) - 1) * 0.42,
                z: 1600 + t * (trackLen / (spec.trafficN + 1)),
                speed: 700 + (t % 3) * 120,
                color: t % 2 ? '#c8c0b0' : '#708090',
                kind: t % 3 === 0 ? 'truck' : 'car',
            });
        }
        mode = 'intro';
        introT = 2.4;
        banner = spec.name;
        bannerT = 2.2;
        paused = false;
        place = 6;
        finishPlace = 0;
        sfx.count();
    };

    const startGame = () => {
        score = 0;
        continues = 2;
        startCourse(0);
        sfx.menu();
    };

    const saveBest = () => {
        if (score > best) {
            best = score;
            try { localStorage.setItem(HI_KEY, String(best)); } catch (e) {}
        }
    };

    const rankNow = () => {
        let p = 1;
        rivals.forEach(r => { if (r.z > player.z) p++; });
        return p;
    };

    const hitCrash = () => {
        if (player.crash > 0 || player.inv > 0) return;
        player.crash = 1.15;
        player.speed *= 0.18;
        player.inv = 1.4;
        shake = 0.35;
        sfx.crash();
    };

    const updatePlayer = dt => {
        const spec = COURSES[courseI];
        const gas = held('up') || held('w') || held('gas');
        const brake = held('down') || held('s') || held('brake');
        const left = held('left') || held('a');
        const right = held('right') || held('d');
        const off = Math.abs(player.x) > 1.02;
        const max = off ? player.max * 0.48 : player.max;

        if (player.crash > 0) {
            player.crash -= dt;
            player.speed *= Math.pow(0.12, dt);
            player.lean *= 0.9;
            if (player.crash <= 0) {
                player.crash = 0;
                player.x *= 0.4;
            }
        } else {
            if (gas) player.speed += (off ? 1400 : 2600) * dt;
            else player.speed -= 900 * dt;
            if (brake) player.speed -= 3400 * dt;
            if (player.burst > 0) {
                player.burst -= dt;
                player.speed += 1800 * dt;
            }
            player.speed = clamp(player.speed, 0, max + (player.burst > 0 ? 900 : 0));
            const steer = (right ? 1 : 0) - (left ? 1 : 0);
            const grip = off ? 1.15 : 1.85;
            player.x += steer * grip * dt * (0.35 + player.speed / player.max);
            const seg = findSeg(player.z);
            player.x -= seg.curve * (player.speed / player.max) * dt * 0.22;
            player.lean += ((steer * 1.1) - player.lean) * Math.min(1, dt * 8);
            if (Math.abs(player.x) > 1.85) {
                player.x = clamp(player.x, -1.85, 1.85);
                if (player.speed > 2200) hitCrash();
            }
            if (off && player.speed > 800) player.speed -= 700 * dt;
        }

        player.z += player.speed * dt;
        player.kickT = Math.max(0, player.kickT - dt);
        player.inv = Math.max(0, player.inv - dt);

        if ((tapped('z') || tapped('j') || tapped('kick')) && player.kickT <= 0 && player.crash <= 0) {
            player.kickT = 0.28;
            sfx.kick();
            rivals.forEach(r => {
                if (Math.abs(r.z - player.z) < 220 && Math.abs(r.x - player.x) < 0.42) {
                    r.wobble = 0.7;
                    r.speed *= 0.72;
                    r.x += (r.x >= player.x ? 0.28 : -0.28);
                    score += 80;
                    sfx.bump();
                }
            });
        }

        let drafting = false;
        rivals.forEach(r => {
            const dz = r.z - player.z;
            if (dz > 40 && dz < 520 && Math.abs(r.x - player.x) < 0.28 && player.speed > 1600) drafting = true;
        });
        if (drafting && player.crash <= 0) player.draft = clamp(player.draft + dt * 0.55, 0, 1);
        else player.draft = clamp(player.draft - dt * 0.18, 0, 1);

        if ((tapped('x') || tapped('k') || tapped('draft')) && player.draft > 0.55 && player.crash <= 0) {
            player.burst = 0.85;
            player.draft = 0;
            score += 120;
            sfx.draft();
        }

        const collide = (other, wide) => {
            if (player.crash > 0 || player.inv > 0) return;
            if (Math.abs(other.z - player.z) < 150 && Math.abs(other.x - player.x) < wide) {
                if (player.speed > other.speed + 1600 && Math.abs(other.x - player.x) < wide * 0.55) hitCrash();
                else {
                    player.speed *= 0.9;
                    player.x += (player.x >= other.x ? 0.16 : -0.16);
                    player.inv = 0.35;
                    sfx.bump();
                    shake = 0.12;
                }
            }
        };
        rivals.forEach(r => collide(r, 0.3));
        traffic.forEach(t => collide(t, t.kind === 'truck' ? 0.36 : 0.3));

        camZ = player.z;
        skyShift += (findSeg(player.z).curve * player.speed * dt) * 0.012;
        hillShift = findSeg(player.z).y;
    };

    const updateRivals = dt => {
        const spec = COURSES[courseI];
        rivals.forEach((r, idx) => {
            const target = player.max * spec.pace * (0.92 + idx * 0.02);
            r.speed += (target - r.speed) * dt * 0.7;
            if (r.wobble > 0) {
                r.wobble -= dt;
                r.speed *= 0.985;
            }
            const dz = player.z - r.z;
            if (dz > -80 && dz < 420 && Math.abs(r.x - player.x) < 0.5) {
                r.block = 0.6;
                r.x += (player.x - r.x) * dt * 1.4;
            } else r.block = Math.max(0, r.block - dt);
            const lane = Math.sin(raceT * 0.7 + idx) * 0.45;
            r.x += (lane - r.x) * dt * 0.8;
            const seg = findSeg(r.z);
            r.x -= seg.curve * (r.speed / player.max) * dt * 0.35;
            r.x = clamp(r.x, -0.85, 0.85);
            r.z += r.speed * dt;
            if (r.z > trackLen + 800) r.z = trackLen + 800;
        });
        traffic.forEach(t => {
            t.z += t.speed * dt;
            if (t.z > trackLen - 200) t.z = 800 + (t.z % 1200);
            t.x += Math.sin(t.z * 0.002) * dt * 0.05;
            t.x = clamp(t.x, -0.8, 0.8);
        });
        const next = rankNow();
        if (next < place && mode === 'play') sfx.pass();
        place = next;
    };

    const finishRace = () => {
        finishPlace = rankNow();
        const spec = COURSES[courseI];
        const made = finishPlace <= spec.goal && timeLeft > 0;
        score += Math.max(0, (7 - finishPlace) * 400) + Math.floor(timeLeft * 12) + Math.floor(player.z / 80);
        saveBest();
        if (made) {
            mode = 'clear';
            clearT = 0;
            banner = 'PLACE ' + finishPlace;
            sfx.win();
        } else {
            mode = continues > 0 ? 'continue' : 'over';
            contT = 9;
            overT = 0;
            sfx.lose();
        }
    };

    const drawSky = spec => {
        rect(0, 0, W, 78, spec.sky[0]);
        rect(0, 50, W, 28, spec.sky[1]);
        rect(0, 70, W, 18, spec.sky[2]);
        const sunX = 240 + Math.sin(skyShift * 0.2) * 18;
        rect(sunX, 28, 18, 18, courseI === 0 ? '#f0c070' : courseI === 1 ? '#d0e8f0' : '#e07080');
        for (let i = 0; i < 6; i++) {
            const hx = ((i * 58 - skyShift * 18) % (W + 40) + W + 40) % (W + 40) - 20;
            const hh = 16 + (i % 3) * 8;
            rect(hx, 78 - hh, 50, hh, spec.hillCol);
        }
        for (let i = 0; i < 8; i++) {
            const hx = ((i * 46 - skyShift * 36) % (W + 30) + W + 30) % (W + 30) - 16;
            rect(hx, 70, 10, 16, spec.tree);
            rect(hx + 3, 62, 4, 10, spec.tree);
        }
    };

    const drawPoly = (x1, y1, w1, x2, y2, w2, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x1 - w1, y1);
        ctx.lineTo(x1 + w1, y1);
        ctx.lineTo(x2 + w2, y2);
        ctx.lineTo(x2 - w2, y2);
        ctx.closePath();
        ctx.fill();
    };

    const drawSprite = (spr, camX, camY, curveX) => {
        const p = proj((curveX || 0) + spr.x * ROAD, findSeg(spr.z).y, spr.z, camX, camY, camZ - CAM_BACK);
        if (!p || p.y > H + 20 || p.y < 64 || p.scale < 0.00035) return;
        if (spr.z - (camZ - CAM_BACK) < 220) return;
        const s = Math.max(1, Math.min(16, p.w / 24));
        if (s < 2 && (spr.kind === 'car' || spr.kind === 'truck' || spr.kind === 'rival')) {
            rect(p.x - 2, p.y - 3, 4, 3, spr.color);
            return;
        }
        if (spr.kind === 'tree') {
            rect(p.x - s * 0.3, p.y - s * 2.2, s * 0.6, s * 2.2, '#3a2818');
            rect(p.x - s * 1.3, p.y - s * 4.2, s * 2.6, s * 2.2, COURSES[courseI].tree);
            rect(p.x - s * 0.9, p.y - s * 5.2, s * 1.8, s * 1.4, COURSES[courseI].tree);
        } else if (spr.kind === 'post') {
            rect(p.x - s * 0.15, p.y - s * 2.4, s * 0.3, s * 2.4, '#d8d0c0');
            rect(p.x - s * 0.4, p.y - s * 2.6, s * 0.8, s * 0.4, '#c04030');
        } else if (spr.kind === 'sign') {
            rect(p.x - s * 0.15, p.y - s * 2.8, s * 0.3, s * 2.8, '#8a8070');
            rect(p.x - s * 1.4, p.y - s * 4.2, s * 2.8, s * 1.5, '#d8c070');
            rect(p.x - s * 1.1, p.y - s * 3.9, s * 2.2, s * 0.4, '#3a3020');
        } else if (spr.kind === 'finish') {
            rect(p.x - p.w, p.y - s * 5, p.w * 2, s * 0.5, '#f0f0f0');
            for (let i = 0; i < 8; i++) rect(p.x - p.w + i * (p.w / 4), p.y - s * 5, p.w / 8, s * 0.5, i % 2 ? '#111' : '#f0f0f0');
        } else if (spr.kind === 'car' || spr.kind === 'truck' || spr.kind === 'rival') {
            const bw = spr.kind === 'truck' ? s * 3.4 : s * 2.6;
            const bh = spr.kind === 'truck' ? s * 2.4 : s * 1.7;
            rect(p.x - bw / 2, p.y - bh, bw, bh, spr.color);
            rect(p.x - bw / 2 + 2, p.y - bh - s * 0.7, bw - 4, s * 0.8, '#203040');
            rect(p.x - bw / 2, p.y - s * 0.35, s * 0.6, s * 0.4, '#111');
            rect(p.x + bw / 2 - s * 0.6, p.y - s * 0.35, s * 0.6, s * 0.4, '#111');
            if (spr.kind === 'rival') {
                rect(p.x - s * 0.35, p.y - bh - s * 1.5, s * 0.7, s * 0.9, '#e8c8a0');
                rect(p.x - s * 0.5, p.y - bh - s * 1.8, s * 1.0, s * 0.4, spr.color);
            }
        }
    };

    const drawRoad = () => {
        const spec = COURSES[courseI];
        const base = findSeg(player.z);
        const camY = CAM_H + base.y;
        const camX = player.x * ROAD;
        let maxy = H;
        const drawn = [];
        let x = 0;
        let dx = -(base.curve * ((player.z % SEG) / SEG));
        const curveAt = [];

        for (let n = 0; n < DRAW; n++) {
            const seg = segments[Math.min(segments.length - 1, base.i + n)];
            curveAt[seg.i] = x;
            const p1 = proj(x, seg.y, seg.z, camX, camY, camZ - CAM_BACK);
            const next = segments[Math.min(segments.length - 1, seg.i + 1)];
            const p2 = proj(x + dx, next.y, next.z, camX, camY, camZ - CAM_BACK);
            x += dx;
            dx += seg.curve;
            if (!p1 || !p2) continue;
            if (seg.z < camZ - CAM_BACK + 40) continue;
            if (p1.y >= maxy) continue;
            if (p2.y >= p1.y) continue;
            const grass = spec.grass[seg.i % 2];
            const rumble = spec.rumble[seg.i % 2];
            const road = spec.road[seg.i % 2];
            rect(0, p2.y, W, Math.max(1, p1.y - p2.y), grass);
            drawPoly(p1.x, p1.y, p1.w * 1.18, p2.x, p2.y, p2.w * 1.18, rumble);
            drawPoly(p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, road);
            if (seg.i % 2 === 0) drawPoly(p1.x, p1.y, Math.max(1, p1.w * 0.035), p2.x, p2.y, Math.max(1, p2.w * 0.035), spec.lane);
            maxy = p2.y;
            drawn.push({ seg, p1, curveX: curveAt[seg.i] });
            if (p2.y <= 76) break;
        }
        if (maxy > 96) rect(0, 96, W, maxy - 96, spec.grass[0]);

        const fogH = Math.max(0, maxy - 70);
        if (fogH > 0) {
            ctx.fillStyle = spec.fog;
            ctx.globalAlpha = 0.28;
            ctx.fillRect(0, 70, W, fogH);
            ctx.globalAlpha = 1;
        }

        const curveFor = z => {
            const seg = findSeg(z);
            if (curveAt[seg.i] != null) return curveAt[seg.i];
            return 0;
        };
        const list = [];
        drawn.forEach(d => d.seg.sprites.forEach(s => list.push(s)));
        rivals.forEach(r => list.push({ kind: 'rival', x: r.x, z: r.z, color: r.color }));
        traffic.forEach(t => list.push({ kind: t.kind, x: t.x, z: t.z, color: t.color }));
        list.sort((a, b) => b.z - a.z);
        list.forEach(s => {
            if (s.z > player.z + 80 && s.z < player.z + DRAW * SEG) drawSprite(s, camX, camY, curveFor(s.z));
        });
    };

    const drawPlayer = () => {
        const bounce = player.crash > 0 ? Math.sin(player.crash * 28) * 4 : Math.sin(raceT * 18) * (player.speed > 400 ? 1 : 0);
        const x = 160 + player.lean * 10;
        const y = 188 + bounce;
        if (player.crash > 0 && ((blink * 16) | 0) % 2 === 0) return;
        rect(x - 20, y - 10, 40, 10, '#1a1a1a');
        rect(x - 18, y - 22, 36, 14, '#c45a28');
        rect(x - 12, y - 32, 24, 12, '#2a2420');
        rect(x - 8, y - 42, 16, 12, '#e8c8a0');
        rect(x - 10, y - 46, 20, 7, '#d05040');
        rect(x - 22, y - 8, 8, 8, '#111');
        rect(x + 14, y - 8, 8, 8, '#111');
        rect(x - 4, y - 20, 8, 5, '#f0d878');
        if (player.kickT > 0) rect(x + (player.lean >= 0 ? 16 : -22), y - 16, 8, 4, '#e8c8a0');
        if (player.burst > 0) {
            rect(x - 4, y + 2, 3, 6, '#f0d878');
            rect(x + 2, y + 2, 3, 6, '#f0a040');
        }
    };

    const fmtTime = t => {
        const s = Math.max(0, t);
        const m = (s / 60) | 0;
        const r = Math.floor(s % 60);
        const cs = Math.floor((s * 10) % 10);
        return m + ':' + String(r).padStart(2, '0') + '.' + cs;
    };

    const drawHud = () => {
        rect(0, 0, W, 18, 'rgba(6,8,16,0.82)');
        drawText('P' + place, 6, 3, '#ffe56a', 2);
        drawText(String(Math.floor(player.speed / 28)), 52, 5, '#ffffff', 1);
        drawText(fmtTime(timeLeft), 118, 5, timeLeft < 8 ? '#ff7060' : '#d0e0f0', 1);
        drawText(String(score), 230, 5, '#9ec0ff', 1);
        rect(6, 18, 52, 5, '#203040');
        rect(6, 18, 52 * player.draft, 5, player.draft > 0.55 ? '#f0d878' : '#70b8ff');
        drawText('DRAFT', 62, 17, '#9ec0ff', 1);
        const prog = clamp(player.z / Math.max(1, trackLen - 600), 0, 1);
        rect(200, 18, 110, 4, '#203040');
        rect(200, 18, 110 * prog, 4, '#e8c878');
        if (bannerT > 0) drawText(banner, (W - textW(banner, 2)) / 2, 86, '#ffe56a', 2);
    };

    const drawTitle = () => {
        rect(0, 0, W, H, '#0c1020');
        for (let i = 0; i < 18; i++) rect((i * 37 + blink * 20) % W, 20 + (i * 13) % 70, 2, 2, '#d0e0f0');
        drawText('SALT LINE', (W - textW('SALT LINE', 3)) / 2, 36, '#f0d878', 3);
        drawText('A 16-BIT NIGHT ROAD', (W - textW('A 16-BIT NIGHT ROAD', 1)) / 2, 68, '#9ec0ff', 1);
        rect(70, 92, 180, 46, '#1a2438');
        rect(78, 108, 50, 16, '#c45a28');
        rect(92, 98, 18, 12, '#e8c8a0');
        rect(188, 112, 40, 12, '#d05040');
        drawText('NELL  VS  THE COUNTY', 86, 142, '#ffffff', 1);
        drawText('ARROWS STEER  UP GAS', (W - textW('ARROWS STEER  UP GAS', 1)) / 2, 162, '#d0e0f0', 1);
        drawText('Z KICK   X DRAFT BURST', (W - textW('Z KICK   X DRAFT BURST', 1)) / 2, 174, '#d0e0f0', 1);
        drawText('BEST ' + best, (W - textW('BEST ' + best, 1)) / 2, 190, '#9ec0ff', 1);
        if (((blink * 2) | 0) % 2 === 0) drawText('ENTER TO RIDE', (W - textW('ENTER TO RIDE', 1)) / 2, 206, '#ffffff', 1);
    };

    const drawEnding = () => {
        rect(0, 0, W, H, '#101828');
        drawText('SALT BARN', (W - textW('SALT BARN', 2)) / 2, 36, '#f0d878', 2);
        drawText('THE RIDGE WENT QUIET', (W - textW('THE RIDGE WENT QUIET', 1)) / 2, 64, '#d0e0f0', 1);
        drawText('NELL MADE THE LAST RUN', (W - textW('NELL MADE THE LAST RUN', 1)) / 2, 80, '#d0e0f0', 1);
        drawText('SCORE ' + score, (W - textW('SCORE ' + score, 1)) / 2, 112, '#ffffff', 1);
        drawText('BEST ' + best, (W - textW('BEST ' + best, 1)) / 2, 128, '#9ec0ff', 1);
        if (endT > 1.2 && ((blink * 2) | 0) % 2 === 0) drawText('START FOR TITLE', (W - textW('START FOR TITLE', 1)) / 2, 196, '#ffffff', 1);
    };

    const fitCanvas = () => {
        const narrow = window.innerWidth <= 960;
        const top = narrow ? 120 : 188;
        const bottom = narrow ? 168 : 16;
        const availW = Math.max(160, window.innerWidth - (narrow ? 8 : 24));
        const availH = Math.max(120, window.innerHeight - top - bottom);
        let scale = Math.min(availW / W, availH / H);
        if (!narrow) scale = Math.max(1, Math.floor(scale) || 1);
        else scale = Math.max(1, scale);
        canvas.style.position = 'absolute';
        canvas.style.left = '50%';
        canvas.style.top = top + 'px';
        canvas.style.transform = 'translateX(-50%)';
        canvas.style.setProperty('width', Math.round(W * scale) + 'px', 'important');
        canvas.style.setProperty('height', Math.round(H * scale) + 'px', 'important');
    };

    const consumeJust = () => {
        Object.keys(just).forEach(k => { just[k] = false; });
    };

    const pressStart = () => {
        if (mode === 'title') startGame();
        else if (mode === 'continue') {
            continues -= 1;
            startCourse(courseI);
        } else if (mode === 'over' || mode === 'ending') {
            mode = 'title';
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
        keepEngine(player.speed, player.max);

        if (tapped('enter') || tapped('start')) pressStart();
        if (tapped('escape') || tapped('p')) {
            if (mode === 'play' || mode === 'intro') paused = !paused;
            else if (mode !== 'title') { mode = 'title'; paused = false; hush(); }
        }

        if (!paused) {
            if (mode === 'intro') {
                introT -= dt;
                if (introT <= 0) mode = 'play';
            } else if (mode === 'play') {
                raceT += dt;
                timeLeft -= dt;
                updatePlayer(dt);
                updateRivals(dt);
                if (player.z >= trackLen - 500 || timeLeft <= 0) finishRace();
            } else if (mode === 'clear') {
                clearT += dt;
                if (clearT > 2.2) {
                    if (courseI >= COURSES.length - 1) {
                        mode = 'ending';
                        endT = 0;
                        saveBest();
                    } else startCourse(courseI + 1);
                }
            } else if (mode === 'continue') {
                contT -= dt;
                if (contT <= 0) {
                    mode = 'over';
                    overT = 0;
                    saveBest();
                }
            } else if (mode === 'over') overT += dt;
            else if (mode === 'ending') endT += dt;
        }

        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
        if (mode === 'title') drawTitle();
        else if (mode === 'ending') drawEnding();
        else {
            drawSky(COURSES[courseI]);
            drawRoad();
            drawPlayer();
            drawHud();
            if (mode === 'intro') drawText('READY', (W - textW('READY', 2)) / 2, 100, '#ffffff', 2);
            if (mode === 'clear') {
                rect(40, 88, 240, 48, 'rgba(8,10,20,0.82)');
                drawText('COURSE CLEAR', (W - textW('COURSE CLEAR', 2)) / 2, 96, '#ffe56a', 2);
                drawText('PLACE ' + finishPlace, (W - textW('PLACE ' + finishPlace, 1)) / 2, 118, '#ffffff', 1);
            }
            if (mode === 'continue') {
                rect(36, 80, 248, 64, 'rgba(8,10,20,0.86)');
                drawText('CONTINUE?', (W - textW('CONTINUE?', 2)) / 2, 90, '#ffe56a', 2);
                drawText(String(Math.ceil(contT)), (W - textW(String(Math.ceil(contT)), 2)) / 2, 114, '#ffffff', 2);
            }
            if (mode === 'over') {
                rect(50, 88, 220, 48, 'rgba(8,10,20,0.86)');
                drawText('GAME OVER', (W - textW('GAME OVER', 2)) / 2, 98, '#ff7060', 2);
                drawText('START FOR TITLE', (W - textW('START FOR TITLE', 1)) / 2, 120, '#ffffff', 1);
            }
            if (paused) {
                rect(0, 0, W, H, 'rgba(0,0,0,0.45)');
                drawText('PAUSED', (W - textW('PAUSED', 2)) / 2, 104, '#ffffff', 2);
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
            enter: 'enter', escape: 'escape',
        };
        const name = map[k] || k;
        const watch = ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd', 'z', 'x', 'j', 'k', 'enter', 'escape', 'p', 'gas', 'brake', 'kick', 'draft'];
        if (watch.includes(name) || k.length === 1) {
            setKey(name, true);
            if (name === 'z' || name === 'j') setKey('kick', true);
            if (name === 'x' || name === 'k') setKey('draft', true);
            e.preventDefault();
        }
    });
    window.addEventListener('keyup', e => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
        const map = {
            arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
            enter: 'enter', escape: 'escape',
        };
        const name = map[k] || k;
        setKey(name, false);
        if (name === 'z' || name === 'j') setKey('kick', false);
        if (name === 'x' || name === 'k') setKey('draft', false);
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
    holdBtn('sl-left', 'left');
    holdBtn('sl-right', 'right');
    holdBtn('sl-gas', 'gas');
    holdBtn('sl-brake', 'brake');
    holdBtn('sl-kick', 'kick');
    holdBtn('sl-draft', 'draft');
    const startBtn = document.getElementById('sl-start');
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
            const stage = document.getElementById('saltline-stage');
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
            mode, course: courseI, score, best, continues, paused, place, finishPlace,
            timeLeft, speed: player.speed, x: player.x, z: player.z, crash: player.crash,
            draft: player.draft, burst: player.burst, trackLen, banner,
            rivals: rivals.map(r => ({ x: r.x, z: r.z, speed: r.speed })),
            traffic: traffic.map(t => ({ x: t.x, z: t.z, kind: t.kind })),
        }),
    };
    window.AlanSaltLine = api;
})();
