/* WINDOWS FOR WORKGROUPS 3.11 — an original desktop world for alandeboer.computer.
   Boot art, window chrome, apps, and sounds are drawn and synthesized here.
   No ripped bitmaps or system files. */
(() => {
    const root = document.getElementById('win31-root');
    if (!root) return;

    const host = {
        goWorld: () => {},
        soundOn: () => true,
    };

    const STARTER_NOTE =
        'Welcome to Windows for Workgroups 3.11\r\n' +
        'on alandeboer.computer\r\n\r\n' +
        'Clark is still a beagle.\r\n' +
        'The horses are in the pasture.\r\n' +
        'Blue Line, Cold Front, Yard Dash, Bridle Road, Salt Line, Cold Aisle, Squall Line, and Fair Bout are in the Games group.\r\n';

    const FILES = {
        'C:\\': { type: 'dir', kids: ['ALAN', 'WINDOWS', 'DOS'] },
        'C:\\ALAN': { type: 'dir', kids: ['README.TXT', 'AUTOEXEC.BAT', 'CONFIG.SYS', 'HORSES.TXT', 'GITHUB'] },
        'C:\\ALAN\\README.TXT': { type: 'file', text:
            'This machine belongs to Alan.\r\n' +
            'Type WIN at C:\\> to start Windows.\r\n' +
            'File, Exit Windows returns to the 3D room.\r\n' },
        'C:\\ALAN\\AUTOEXEC.BAT': { type: 'file', text:
            '@ECHO OFF\r\nPATH C:\\WINDOWS;C:\\DOS\r\nSET TEMP=C:\\TEMP\r\nWIN\r\n' },
        'C:\\ALAN\\CONFIG.SYS': { type: 'file', text:
            'DEVICE=C:\\WINDOWS\\HIMEM.SYS\r\nDOS=HIGH\r\nFILES=30\r\nBUFFERS=20\r\n' },
        'C:\\ALAN\\HORSES.TXT': { type: 'file', text:
            'Blade, Frank, Murray, and Tilly.\r\n' +
            'Click the gate and Clark comes to the fence.\r\n' },
        'C:\\ALAN\\GITHUB': { type: 'dir', kids: [] },
        'C:\\WINDOWS': { type: 'dir', kids: ['WIN.COM', 'PROGMAN.EXE', 'HIMEM.SYS'] },
        'C:\\WINDOWS\\WIN.COM': { type: 'file', text: 'Windows for Workgroups 3.11 loader\r\n' },
        'C:\\WINDOWS\\PROGMAN.EXE': { type: 'file', text: 'Program Manager\r\n' },
        'C:\\WINDOWS\\HIMEM.SYS': { type: 'file', text: 'Extended memory manager\r\n' },
        'C:\\DOS': { type: 'dir', kids: ['COMMAND.COM'] },
        'C:\\DOS\\COMMAND.COM': { type: 'file', text: 'MS-DOS command interpreter\r\n' },
    };

    let active = false;
    let bootTimers = [];
    let clockTimer = 0;
    let mineTimer = 0;
    let zTop = 20;
    let winSeq = 1;
    let focused = null;
    let scheme = 'default';
    let pattern = 'none';
    let snd = true;
    let audioCtx = null;
    let githubKids = [];
    let bootPhase = 'off';
    let typed = '';
    let flagMode = false;

    const $ = (sel, el = root) => el.querySelector(sel);
    const later = (fn, ms) => { const id = setTimeout(fn, ms); bootTimers.push(id); return id; };
    const clearBoot = () => { bootTimers.forEach(clearTimeout); bootTimers = []; };

    const ico = (kind) => {
        const c = document.createElement('canvas');
        c.width = 32; c.height = 32;
        c.className = 'pic';
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
        if (kind === 'group') {
            box(4, 10, 24, 16, '#c0c0c0'); box(4, 8, 12, 4, '#000080');
            box(6, 12, 20, 12, '#fff'); box(8, 14, 6, 6, '#000080'); box(16, 14, 8, 2, '#808080');
        } else if (kind === 'file') {
            box(6, 8, 20, 16, '#c0c0c0'); box(6, 6, 10, 4, '#000080');
            box(8, 12, 4, 8, '#ffff00'); box(14, 12, 4, 8, '#000080'); box(20, 12, 4, 8, '#fff');
        } else if (kind === 'panel') {
            box(4, 6, 24, 20, '#c0c0c0'); box(6, 8, 20, 4, '#000080');
            box(8, 16, 6, 6, '#ff0000'); box(16, 16, 6, 6, '#00aa00'); box(12, 22, 8, 2, '#000');
        } else if (kind === 'dos') {
            box(3, 6, 26, 20, '#000'); box(5, 8, 22, 16, '#000080');
            g.fillStyle = '#c0c0c0'; g.font = '8px monospace'; g.fillText('C:\\>', 7, 18);
        } else if (kind === 'note') {
            box(8, 4, 16, 24, '#fff'); box(8, 4, 16, 3, '#000080');
            box(11, 10, 10, 1, '#000'); box(11, 14, 10, 1, '#000'); box(11, 18, 8, 1, '#000');
        } else if (kind === 'calc') {
            box(6, 3, 20, 26, '#c0c0c0'); box(8, 5, 16, 6, '#fff');
            for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) box(8 + x * 6, 13 + y * 5, 4, 3, '#000080');
        } else if (kind === 'clock') {
            g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 12, 0, Math.PI * 2); g.fill();
            g.strokeStyle = '#000'; g.stroke();
            g.beginPath(); g.moveTo(16, 16); g.lineTo(16, 8); g.moveTo(16, 16); g.lineTo(22, 16); g.stroke();
        } else if (kind === 'paint') {
            box(4, 8, 18, 16, '#fff'); box(20, 6, 8, 8, '#ff0000');
            box(6, 18, 6, 4, '#0000ff'); box(14, 12, 6, 4, '#ffff00');
        } else if (kind === 'mine') {
            box(4, 4, 24, 24, '#c0c0c0');
            g.fillStyle = '#000'; g.beginPath(); g.arc(16, 16, 7, 0, Math.PI * 2); g.fill();
            box(15, 6, 2, 20, '#000'); box(6, 15, 20, 2, '#000');
        } else if (kind === 'hockey') {
            box(3, 6, 26, 20, '#d7e7f4'); box(3, 15, 26, 2, '#d02030');
            box(12, 12, 4, 6, '#3d7dff'); box(18, 16, 4, 6, '#e23a32');
        } else if (kind === 'brawl') {
            box(3, 6, 26, 20, '#1a2438'); box(10, 14, 4, 8, '#2ec8c0'); box(18, 15, 4, 7, '#c45a28');
        } else if (kind === 'yard') {
            box(3, 6, 26, 20, '#3d4f7a'); box(3, 18, 26, 8, '#4a6a2c');
            box(10, 14, 10, 6, '#ac6c36'); box(16, 12, 5, 5, '#efe8da'); box(12, 16, 6, 2, '#b42c20');
        } else if (kind === 'bridle') {
            box(3, 6, 26, 20, '#1a1430'); box(3, 18, 26, 8, '#3a4a28');
            box(8, 14, 12, 6, '#2a2420'); box(18, 12, 6, 6, '#2a2420'); box(12, 10, 5, 6, '#c45a28');
        } else if (kind === 'salt') {
            box(3, 6, 26, 20, '#0c1020'); box(3, 10, 26, 8, '#c47848');
            box(10, 16, 12, 10, '#3a4454'); box(14, 18, 4, 8, '#d8d0b0'); box(12, 22, 8, 4, '#c45a28');
        } else if (kind === 'aisle') {
            box(3, 6, 26, 20, '#070b16'); box(3, 18, 26, 8, '#2a3348');
            box(10, 12, 6, 10, '#2a6a78'); box(16, 14, 8, 3, '#f0d060');
        } else if (kind === 'squall') {
            box(3, 6, 26, 20, '#6aa0d8'); box(3, 20, 26, 6, '#c4a04a');
            box(8, 14, 14, 4, '#e8c040'); box(20, 12, 2, 8, '#f4f0e0'); box(18, 13, 3, 2, '#7ce8ff');
        } else if (kind === 'fair') {
            box(3, 6, 26, 20, '#1a1020'); box(3, 20, 26, 6, '#c47848');
            box(8, 12, 6, 10, '#c45a28'); box(18, 13, 6, 9, '#2a5088');
        } else if (kind === 'room') {
            box(4, 8, 24, 16, '#1a2240'); box(8, 12, 10, 8, '#7d9bff'); box(20, 18, 6, 4, '#c8a070');
        } else {
            box(6, 6, 20, 20, '#000080');
        }
        return c;
    };

    const ensureAudio = () => {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        return audioCtx;
    };
    const beep = (freq, t0, dur, gain = 0.05, type = 'square') => {
        if (!snd) return;
        const ctx = ensureAudio();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t0); osc.stop(t0 + dur + 0.02);
    };
    const tada = () => {
        if (!snd) return;
        const ctx = ensureAudio();
        const t = ctx.currentTime + 0.02;
        // Original rising chord, in the spirit of a 1993 startup sting.
        [[392, 0], [494, 0.12], [587, 0.24], [784, 0.38]].forEach(([f, d]) => {
            beep(f, t + d, 0.55, 0.045, 'triangle');
            beep(f * 2, t + d, 0.35, 0.018, 'sine');
        });
        beep(196, t, 0.9, 0.03, 'sine');
    };
    const clickSnd = () => {
        if (!snd) return;
        const ctx = ensureAudio();
        beep(880, ctx.currentTime, 0.04, 0.03, 'square');
    };

    const fetchGithub = () => {
        fetch('https://api.github.com/users/doppiscantsleep/repos?sort=pushed&per_page=12')
            .then(r => (r.ok ? r.json() : Promise.reject()))
            .then(repos => {
                githubKids = repos.filter(rp => rp.size > 0).slice(0, 10).map(rp => {
                    const name = (rp.name.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) || 'REPO') + '.TXT';
                    const path = 'C:\\ALAN\\GITHUB\\' + name;
                    FILES[path] = { type: 'file', text:
                        rp.name + '\r\n' + (rp.description || 'A GitHub repository.') + '\r\n' +
                        (rp.html_url || '') + '\r\n' };
                    return name;
                });
                FILES['C:\\ALAN\\GITHUB'].kids = githubKids;
                const fm = root.querySelector('.w31-win[data-id="fileman"]');
                if (fm && typeof fm._repaint === 'function') fm._repaint();
            })
            .catch(() => {});
    };

    const desktop = () => $('#w31-desktop');
    const deskBox = () => {
        const d = desktop();
        return { w: d.clientWidth, h: d.clientHeight };
    };

    const closeMenus = () => {
        root.querySelectorAll('.w31-drop, .w31-sysmenu').forEach(n => n.remove());
        root.querySelectorAll('.w31-menubar button.is-open').forEach(b => b.classList.remove('is-open'));
    };

    const setFocus = win => {
        if (!win) return;
        root.querySelectorAll('.w31-win').forEach(w => w.classList.remove('is-focus'));
        win.classList.add('is-focus');
        win.style.zIndex = String(++zTop);
        focused = win;
        closeMenus();
    };

    const refreshDeskIcons = () => {
        const bar = $('#w31-desk-icons');
        bar.innerHTML = '';
        root.querySelectorAll('.w31-win.is-min').forEach(win => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'w31-icon';
            b.appendChild(ico(win.dataset.icon || 'group'));
            const s = document.createElement('span');
            s.textContent = win.dataset.title;
            b.appendChild(s);
            b.addEventListener('click', () => restoreWin(win));
            bar.appendChild(b);
        });
    };

    const restoreWin = win => {
        win.classList.remove('is-min');
        setFocus(win);
        refreshDeskIcons();
    };

    const closeWin = win => {
        if (!win) return;
        if (win.dataset.clock) { /* clocks die with the node */ }
        if (win.dataset.app === 'mines') stopMineClock();
        win.remove();
        if (focused === win) focused = null;
        refreshDeskIcons();
    };

    const minWin = win => {
        win.classList.add('is-min');
        win.classList.remove('is-focus');
        if (focused === win) focused = null;
        refreshDeskIcons();
    };

    const maxWin = win => {
        if (win.classList.contains('is-max')) {
            win.classList.remove('is-max');
            win.querySelector('.w31-max').classList.remove('is-restore');
            const r = win._restore;
            if (r) {
                win.style.left = r.l; win.style.top = r.t;
                win.style.width = r.w; win.style.height = r.h;
            }
        } else {
            win._restore = {
                l: win.style.left, t: win.style.top,
                w: win.style.width, h: win.style.height,
            };
            win.classList.add('is-max');
            win.querySelector('.w31-max').classList.add('is-restore');
        }
        setFocus(win);
    };

    const openSysMenu = (win, x, y) => {
        closeMenus();
        const m = document.createElement('div');
        m.className = 'w31-sysmenu';
        m.style.left = x + 'px';
        m.style.top = y + 'px';
        const items = [
            ['Restore', () => { if (win.classList.contains('is-max')) maxWin(win); restoreWin(win); }],
            ['Move', () => {}],
            ['Minimize', () => minWin(win)],
            ['Maximize', () => maxWin(win)],
            ['Close', () => closeWin(win)],
        ];
        items.forEach(([label, fn]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = label;
            b.addEventListener('click', e => { e.stopPropagation(); closeMenus(); fn(); });
            m.appendChild(b);
        });
        desktop().appendChild(m);
    };

    const bindDrag = win => {
        const title = win.querySelector('.w31-title');
        let drag = null;
        title.addEventListener('pointerdown', e => {
            if (e.target.closest('button')) return;
            if (win.classList.contains('is-max')) return;
            setFocus(win);
            const r = win.getBoundingClientRect();
            const d = desktop().getBoundingClientRect();
            drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, d };
            title.setPointerCapture(e.pointerId);
        });
        title.addEventListener('pointermove', e => {
            if (!drag) return;
            const box = deskBox();
            let x = e.clientX - drag.d.left - drag.dx;
            let y = e.clientY - drag.d.top - drag.dy;
            x = Math.max(-win.offsetWidth + 48, Math.min(box.w - 48, x));
            y = Math.max(0, Math.min(box.h - 24, y));
            win.style.left = x + 'px';
            win.style.top = y + 'px';
        });
        const end = () => { drag = null; };
        title.addEventListener('pointerup', end);
        title.addEventListener('pointercancel', end);
        title.addEventListener('dblclick', e => {
            if (e.target.closest('button')) return;
            maxWin(win);
        });
    };

    const makeMenu = (win, menus) => {
        if (!menus || !menus.length) return;
        const bar = document.createElement('div');
        bar.className = 'w31-menubar';
        menus.forEach(menu => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = menu.label;
            btn.addEventListener('click', e => {
                e.stopPropagation();
                const open = btn.classList.contains('is-open');
                closeMenus();
                if (open) return;
                btn.classList.add('is-open');
                const drop = document.createElement('div');
                drop.className = 'w31-drop';
                drop.style.left = btn.offsetLeft + 'px';
                menu.items.forEach(item => {
                    if (item === '-') {
                        const sep = document.createElement('div');
                        sep.className = 'sep';
                        drop.appendChild(sep);
                        return;
                    }
                    const ib = document.createElement('button');
                    ib.type = 'button';
                    ib.textContent = item.label;
                    ib.addEventListener('click', ev => {
                        ev.stopPropagation();
                        closeMenus();
                        item.fn();
                    });
                    drop.appendChild(ib);
                });
                bar.appendChild(drop);
            });
            bar.appendChild(btn);
        });
        win.insertBefore(bar, win.querySelector('.w31-body'));
    };

    const openWindow = spec => {
        const existing = spec.id && root.querySelector('.w31-win[data-id="' + spec.id + '"]');
        if (existing) {
            restoreWin(existing);
            return existing;
        }
        const box = deskBox();
        const w = Math.min(spec.w || 360, box.w - 12);
        const h = Math.min(spec.h || 260, box.h - 12);
        const x = spec.x != null ? spec.x : Math.max(8, 28 + ((winSeq * 28) % Math.max(40, box.w - w - 16)));
        const y = spec.y != null ? spec.y : Math.max(8, 36 + ((winSeq * 22) % Math.max(40, box.h - h - 48)));
        winSeq++;
        const win = document.createElement('div');
        win.className = 'w31-win';
        win.dataset.id = spec.id || ('w' + winSeq);
        win.dataset.title = spec.title;
        win.dataset.icon = spec.icon || 'group';
        win.dataset.app = spec.app || '';
        win.style.left = x + 'px';
        win.style.top = y + 'px';
        win.style.width = w + 'px';
        win.style.height = h + 'px';
        win.innerHTML =
            '<div class="w31-title">' +
            '<button type="button" class="w31-sys" aria-label="System menu"></button>' +
            '<div class="w31-caption"></div>' +
            '<button type="button" class="w31-min" aria-label="Minimize"></button>' +
            '<button type="button" class="w31-max" aria-label="Maximize"></button>' +
            '<button type="button" class="w31-close" aria-label="Close"></button>' +
            '</div><div class="w31-body"></div>';
        win.querySelector('.w31-caption').textContent = spec.title;
        const body = win.querySelector('.w31-body');
        if (typeof spec.body === 'string') body.innerHTML = spec.body;
        else if (spec.body) body.appendChild(spec.body);
        desktop().appendChild(win);
        makeMenu(win, spec.menus);
        bindDrag(win);
        win.addEventListener('pointerdown', () => setFocus(win));
        win.querySelector('.w31-min').addEventListener('click', e => { e.stopPropagation(); minWin(win); });
        win.querySelector('.w31-max').addEventListener('click', e => { e.stopPropagation(); maxWin(win); });
        win.querySelector('.w31-close').addEventListener('click', e => { e.stopPropagation(); closeWin(win); });
        let sysClicks = 0, sysTimer = 0;
        win.querySelector('.w31-sys').addEventListener('click', e => {
            e.stopPropagation();
            sysClicks++;
            if (sysClicks === 1) {
                sysTimer = setTimeout(() => {
                    sysClicks = 0;
                    const r = win.getBoundingClientRect();
                    const d = desktop().getBoundingClientRect();
                    openSysMenu(win, r.left - d.left, r.top - d.top + 20);
                }, 220);
            } else {
                clearTimeout(sysTimer);
                sysClicks = 0;
                closeWin(win);
            }
        });
        setFocus(win);
        if (spec.onReady) spec.onReady(win, body);
        return win;
    };

    const iconButton = (kind, label, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'w31-icon';
        b.appendChild(ico(kind));
        const s = document.createElement('span');
        s.textContent = label;
        b.appendChild(s);
        let last = 0;
        const open = () => { clickSnd(); fn(); };
        b.addEventListener('click', () => {
            root.querySelectorAll('.w31-icon.is-sel').forEach(n => n.classList.remove('is-sel'));
            b.classList.add('is-sel');
            const now = Date.now();
            const coarse = window.matchMedia('(pointer: coarse)').matches;
            if (coarse || now - last < 380) open();
            last = now;
        });
        b.addEventListener('dblclick', e => { e.preventDefault(); open(); });
        return b;
    };

    const openGroup = (id, title, items) => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-icons';
        items.forEach(it => wrap.appendChild(iconButton(it.kind, it.label, it.fn)));
        openWindow({ id, title, icon: 'group', w: 360, h: id === 'grp-games' ? 330 : 220, body: wrap });
    };

    const typeIntoNotepad = text => {
        openNotepad(text);
    };

    const openNotepad = (text) => {
        const area = document.createElement('textarea');
        area.className = 'w31-note';
        area.spellcheck = false;
        area.value = text != null ? text : STARTER_NOTE;
        const win = openWindow({
            id: 'notepad',
            title: 'Notepad - (untitled)',
            icon: 'note',
            app: 'notepad',
            w: 420, h: 280,
            body: area,
            menus: [
                { label: 'File', items: [
                    { label: 'New', fn: () => { area.value = ''; } },
                    { label: 'Clear', fn: () => { area.value = ''; } },
                    '-',
                    { label: 'Exit', fn: () => closeWin(root.querySelector('.w31-win[data-id="notepad"]')) },
                ]},
                { label: 'Edit', items: [
                    { label: 'Select All', fn: () => { area.focus(); area.select(); } },
                ]},
            ],
        });
        area.focus();
        return win;
    };

    const openCalc = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-calc';
        wrap.innerHTML = '<div class="w31-calc-screen">0</div><div class="w31-calc-grid"></div>';
        const screen = wrap.querySelector('.w31-calc-screen');
        const grid = wrap.querySelector('.w31-calc-grid');
        let acc = 0, cur = '0', op = null, fresh = true, mem = 0;
        const show = () => { screen.textContent = cur; };
        const n = () => parseFloat(cur) || 0;
        const apply = () => {
            const v = n();
            if (op === '+') acc += v;
            else if (op === '-') acc -= v;
            else if (op === '*') acc *= v;
            else if (op === '/') acc = v === 0 ? acc : acc / v;
            else acc = v;
            cur = String(acc);
            show();
        };
        const keys = [
            ['MC', () => { mem = 0; }], ['MR', () => { cur = String(mem); fresh = true; show(); }],
            ['MS', () => { mem = n(); }], ['M+', () => { mem += n(); }],
            ['C', () => { acc = 0; cur = '0'; op = null; fresh = true; show(); }],
            ['7', '8', '9', '/', 'sqrt'],
            ['4', '5', '6', '*', '%'],
            ['1', '2', '3', '-', '1/x'],
            ['0', '+/-', '.', '+', '='],
        ];
        const flat = [];
        keys.forEach(row => {
            if (row.length === 2 && typeof row[1] === 'function') flat.push(row);
            else row.forEach(k => flat.push(k));
        });
        flat.forEach(k => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'w31-btn';
            const label = Array.isArray(k) ? k[0] : k;
            const fn = Array.isArray(k) ? k[1] : null;
            b.textContent = label;
            b.addEventListener('click', () => {
                clickSnd();
                if (fn) { fn(); return; }
                if (label >= '0' && label <= '9') {
                    cur = (fresh || cur === '0') ? label : cur + label;
                    fresh = false; show();
                } else if (label === '.') {
                    if (fresh) { cur = '0.'; fresh = false; }
                    else if (!cur.includes('.')) cur += '.';
                    show();
                } else if (label === '+/-') {
                    cur = String(-n()); show();
                } else if (label === 'sqrt') {
                    cur = String(Math.sqrt(Math.max(0, n()))); fresh = true; show();
                } else if (label === '1/x') {
                    cur = n() === 0 ? '0' : String(1 / n()); fresh = true; show();
                } else if (label === '%') {
                    cur = String(n() / 100); fresh = true; show();
                } else if (label === '=') {
                    apply(); op = null; fresh = true;
                } else {
                    if (!fresh && op) apply();
                    else acc = n();
                    op = label; fresh = true;
                }
            });
            grid.appendChild(b);
        });
        openWindow({ id: 'calc', title: 'Calculator', icon: 'calc', w: 248, h: 292, body: wrap });
    };

    const drawClock = (canvas, dig) => {
        const g = canvas.getContext('2d');
        const now = new Date();
        const cx = 70, cy = 70, r = 62;
        g.fillStyle = '#fff'; g.fillRect(0, 0, 140, 140);
        g.strokeStyle = '#000'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
            g.beginPath();
            g.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
            g.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
            g.stroke();
        }
        const hand = (ang, len, w) => {
            g.lineWidth = w;
            g.beginPath();
            g.moveTo(cx, cy);
            g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
            g.stroke();
        };
        const h = now.getHours() % 12, m = now.getMinutes(), s = now.getSeconds();
        hand(((h + m / 60) / 12) * Math.PI * 2 - Math.PI / 2, 32, 3);
        hand(((m + s / 60) / 60) * Math.PI * 2 - Math.PI / 2, 46, 2);
        g.strokeStyle = '#c00000';
        hand((s / 60) * Math.PI * 2 - Math.PI / 2, 50, 1);
        g.fillStyle = '#000';
        g.beginPath(); g.arc(cx, cy, 3, 0, Math.PI * 2); g.fill();
        const pad = n => String(n).padStart(2, '0');
        dig.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
    };

    const openClock = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-clock';
        const canvas = document.createElement('canvas');
        canvas.width = 140; canvas.height = 140;
        const dig = document.createElement('div');
        dig.className = 'w31-clock-dig';
        wrap.appendChild(canvas); wrap.appendChild(dig);
        openWindow({
            id: 'clock', title: 'Clock', icon: 'clock', w: 200, h: 230, body: wrap,
            onReady: () => {
                drawClock(canvas, dig);
                clearInterval(clockTimer);
                clockTimer = setInterval(() => {
                    if (!root.querySelector('.w31-win[data-id="clock"]')) { clearInterval(clockTimer); return; }
                    drawClock(canvas, dig);
                }, 250);
            },
        });
    };

    const openPaint = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-paint';
        const pal = document.createElement('div');
        pal.className = 'w31-palette';
        const stage = document.createElement('div');
        stage.className = 'w31-paint-stage';
        const canvas = document.createElement('canvas');
        canvas.width = 320; canvas.height = 220;
        const g = canvas.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 220);
        const colors = ['#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080',
            '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff'];
        let color = '#000000';
        colors.forEach((c, i) => {
            const s = document.createElement('button');
            s.type = 'button';
            s.className = 'w31-swatch' + (i === 0 ? ' is-sel' : '');
            s.style.background = c;
            s.addEventListener('click', () => {
                pal.querySelectorAll('.w31-swatch').forEach(n => n.classList.remove('is-sel'));
                s.classList.add('is-sel');
                color = c;
            });
            pal.appendChild(s);
        });
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'w31-btn';
        clear.textContent = 'Clear';
        clear.style.gridColumn = '1 / span 2';
        clear.addEventListener('click', () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 220); });
        pal.appendChild(clear);
        stage.appendChild(canvas);
        wrap.appendChild(pal); wrap.appendChild(stage);
        let draw = false;
        const pos = e => {
            const r = canvas.getBoundingClientRect();
            return {
                x: (e.clientX - r.left) * (canvas.width / r.width),
                y: (e.clientY - r.top) * (canvas.height / r.height),
            };
        };
        canvas.addEventListener('pointerdown', e => {
            draw = true;
            canvas.setPointerCapture(e.pointerId);
            const p = pos(e);
            g.fillStyle = color;
            g.fillRect(p.x | 0, p.y | 0, 2, 2);
        });
        canvas.addEventListener('pointermove', e => {
            if (!draw) return;
            const p = pos(e);
            g.fillStyle = color;
            g.fillRect(p.x | 0, p.y | 0, 2, 2);
        });
        const stop = () => { draw = false; };
        canvas.addEventListener('pointerup', stop);
        canvas.addEventListener('pointercancel', stop);
        openWindow({ id: 'paint', title: 'Paintbrush - (untitled)', icon: 'paint', w: 400, h: 300, body: wrap });
    };

    const stopMineClock = () => { clearInterval(mineTimer); mineTimer = 0; };

    const openMines = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-mine';
        wrap.innerHTML =
            '<div class="w31-mine-top"><div class="w31-led" id="w31-mines">010</div>' +
            '<button type="button" class="w31-btn w31-smiley" id="w31-smile" aria-label="Reset">🙂</button>' +
            '<div class="w31-led" id="w31-time">000</div></div>' +
            '<div class="w31-grid" id="w31-grid"></div>' +
            '<button type="button" class="w31-btn w31-flag-toggle" id="w31-flagbtn">Flag: off</button>';
        const N = 9, MINES = 10;
        let cells = [], dead = false, won = false, started = false, elapsed = 0, flags = 0;
        const grid = wrap.querySelector('#w31-grid');
        const minesEl = wrap.querySelector('#w31-mines');
        const timeEl = wrap.querySelector('#w31-time');
        const smile = wrap.querySelector('#w31-smile');
        const flagBtn = wrap.querySelector('#w31-flagbtn');
        const led = n => String(Math.max(0, n)).padStart(3, '0');
        const idx = (x, y) => y * N + x;
        const neigh = (x, y) => {
            const out = [];
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = x + dx, ny = y + dy;
                if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(cells[idx(nx, ny)]);
            }
            return out;
        };
        const paint = () => {
            cells.forEach(c => {
                const b = c.el;
                b.className = 'w31-cell' + (c.open ? ' open' : '') + (c.boom ? ' boom' : '');
                if (!c.open) b.textContent = c.flag ? '⚑' : '';
                else if (c.mine) b.textContent = '✹';
                else if (c.n) { b.textContent = String(c.n); b.classList.add('n' + c.n); }
                else b.textContent = '';
            });
            minesEl.textContent = led(MINES - flags);
            timeEl.textContent = led(elapsed);
        };
        const checkWin = () => {
            if (cells.every(c => c.mine || c.open)) {
                won = true; dead = true; smile.textContent = '😎';
                stopMineClock();
            }
        };
        const reveal = c => {
            if (dead || c.open || c.flag) return;
            c.open = true;
            if (c.mine) {
                c.boom = true; dead = true; smile.textContent = '😵';
                cells.forEach(o => { if (o.mine) o.open = true; });
                stopMineClock();
                paint();
                return;
            }
            if (c.n === 0) neigh(c.x, c.y).forEach(reveal);
            checkWin();
            paint();
        };
        const flag = c => {
            if (dead || c.open) return;
            c.flag = !c.flag;
            flags += c.flag ? 1 : -1;
            paint();
        };
        const startClock = () => {
            if (started) return;
            started = true;
            elapsed = 0;
            stopMineClock();
            mineTimer = setInterval(() => { elapsed++; timeEl.textContent = led(elapsed); }, 1000);
        };
        const reset = () => {
            stopMineClock();
            dead = false; won = false; started = false; elapsed = 0; flags = 0;
            smile.textContent = '🙂';
            grid.innerHTML = '';
            cells = [];
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                const el = document.createElement('button');
                el.type = 'button';
                el.className = 'w31-cell';
                const c = { x, y, el, mine: false, open: false, flag: false, n: 0, boom: false };
                let pressT = 0, long = false;
                el.addEventListener('pointerdown', e => {
                    long = false;
                    pressT = setTimeout(() => { long = true; flag(c); }, 420);
                    if (e.pointerType === 'mouse' && e.button === 2) clearTimeout(pressT);
                });
                el.addEventListener('pointerup', () => clearTimeout(pressT));
                el.addEventListener('pointercancel', () => clearTimeout(pressT));
                el.addEventListener('click', e => {
                    e.preventDefault();
                    if (long) return;
                    if (flagMode) { flag(c); return; }
                    startClock();
                    reveal(c);
                });
                el.addEventListener('contextmenu', e => { e.preventDefault(); flag(c); });
                grid.appendChild(el);
                cells.push(c);
            }
            let placed = 0;
            while (placed < MINES) {
                const c = cells[(Math.random() * cells.length) | 0];
                if (!c.mine) { c.mine = true; placed++; }
            }
            cells.forEach(c => { c.n = neigh(c.x, c.y).filter(o => o.mine).length; });
            paint();
        };
        smile.addEventListener('click', reset);
        flagBtn.addEventListener('click', () => {
            flagMode = !flagMode;
            flagBtn.textContent = flagMode ? 'Flag: on' : 'Flag: off';
        });
        reset();
        openWindow({
            id: 'mines', title: 'Minesweeper', icon: 'mine', app: 'mines',
            w: 250, h: 340, body: wrap,
        });
    };

    const listPath = path => {
        const node = FILES[path];
        if (!node || node.type !== 'dir') return [];
        return node.kids.slice();
    };
    const joinPath = (dir, name) => (dir.endsWith('\\') ? dir : dir + '\\') + name;
    const parentPath = path => {
        if (path === 'C:\\') return 'C:\\';
        const cut = path.replace(/\\+$/, '').split('\\');
        cut.pop();
        return cut.length === 1 ? 'C:\\' : cut.join('\\');
    };

    const openFileMan = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-fm';
        wrap.innerHTML = '<div class="w31-fm-tree"></div><div class="w31-fm-list"></div>';
        const tree = wrap.querySelector('.w31-fm-tree');
        const list = wrap.querySelector('.w31-fm-list');
        let cwd = 'C:\\ALAN';
        const paint = () => {
            tree.innerHTML = '';
            const walk = (path, depth) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = (depth ? '  '.repeat(depth) : '') + (path === 'C:\\' ? 'C:\\' : path.split('\\').pop());
                if (path === cwd) b.classList.add('is-sel');
                b.addEventListener('click', () => { cwd = path; paint(); });
                tree.appendChild(b);
                listPath(path).forEach(name => {
                    const child = joinPath(path, name);
                    if (FILES[child] && FILES[child].type === 'dir') walk(child, depth + 1);
                });
            };
            walk('C:\\', 0);
            list.innerHTML = '';
            if (cwd !== 'C:\\') {
                const up = document.createElement('button');
                up.type = 'button';
                up.textContent = '[..]';
                up.addEventListener('click', () => { cwd = parentPath(cwd); paint(); });
                list.appendChild(up);
            }
            listPath(cwd).forEach(name => {
                const path = joinPath(cwd, name);
                const node = FILES[path] || { type: 'file', text: '' };
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = (node.type === 'dir' ? '[' + name + ']' : name);
                b.addEventListener('dblclick', () => {
                    if (node.type === 'dir') { cwd = path; paint(); }
                    else typeIntoNotepad(node.text);
                });
                b.addEventListener('click', () => {
                    list.querySelectorAll('button').forEach(n => n.classList.remove('is-sel'));
                    b.classList.add('is-sel');
                    if (window.matchMedia('(pointer: coarse)').matches) {
                        if (node.type === 'dir') { cwd = path; paint(); }
                        else typeIntoNotepad(node.text);
                    }
                });
                list.appendChild(b);
            });
        };
        paint();
        const fmWin = openWindow({
            id: 'fileman', title: 'File Manager - C:\\ALAN', icon: 'file',
            w: 460, h: 280, body: wrap,
            menus: [{ label: 'File', items: [
                { label: 'Open', fn: () => {} },
                { label: 'Exit', fn: () => closeWin(root.querySelector('.w31-win[data-id="fileman"]')) },
            ]}],
        });
        fmWin._repaint = paint;
    };

    const applyLook = () => {
        root.dataset.scheme = scheme;
        root.dataset.pattern = pattern;
    };

    const openControl = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-cp';
        wrap.innerHTML = '<h3>Color Scheme</h3><div class="w31-cp-row" id="w31-schemes"></div>' +
            '<h3>Desktop Pattern</h3><div class="w31-cp-row" id="w31-pats"></div>' +
            '<h3>Sound</h3><div class="w31-cp-row" id="w31-snd"></div>';
        const schemes = [
            ['default', 'Windows Default'], ['hotdog', 'Hotdog Stand'], ['ocean', 'Ocean'],
            ['mono', 'Monochrome'], ['plasma', 'Plasma Power Saver'],
        ];
        schemes.forEach(([id, label]) => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'w31-btn'; b.textContent = label;
            b.addEventListener('click', () => { scheme = id; applyLook(); clickSnd(); });
            wrap.querySelector('#w31-schemes').appendChild(b);
        });
        [['none', 'None'], ['gray', '50% Gray'], ['boxes', 'Boxes'], ['diamonds', 'Diamonds'],
            ['weave', 'Weave'], ['thatch', 'Thatches']].forEach(([id, label]) => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'w31-btn'; b.textContent = label;
            b.addEventListener('click', () => { pattern = id; applyLook(); clickSnd(); });
            wrap.querySelector('#w31-pats').appendChild(b);
        });
        const sb = document.createElement('button');
        sb.type = 'button'; sb.className = 'w31-btn';
        const paintSnd = () => { sb.textContent = snd ? 'Sound: On' : 'Sound: Off'; };
        paintSnd();
        sb.addEventListener('click', () => { snd = !snd; paintSnd(); if (snd) clickSnd(); });
        wrap.querySelector('#w31-snd').appendChild(sb);
        openWindow({ id: 'control', title: 'Control Panel', icon: 'panel', w: 420, h: 280, body: wrap });
    };

    const openDos = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-dosapp';
        wrap.innerHTML = '<div class="w31-dosout"></div><div class="w31-dosline"><span>C:\\ALAN&gt;</span>' +
            '<input class="w31-dosin" spellcheck="false" autocomplete="off" aria-label="DOS command"></div>';
        const out = wrap.querySelector('.w31-dosout');
        const input = wrap.querySelector('.w31-dosin');
        const prompt = wrap.querySelector('.w31-dosline span');
        let cwd = 'C:\\ALAN';
        const echo = t => { out.textContent += t + '\n'; out.scrollTop = out.scrollHeight; };
        echo('Microsoft(R) MS-DOS(R) Version 6.22');
        echo('(C)Copyright Microsoft Corp 1981-1994.');
        echo('');
        echo('Type HELP for a short list of commands.');
        echo('');
        const run = raw => {
            const line = raw.trim();
            echo(cwd + '>' + line);
            const parts = line.split(/\s+/);
            const cmd = (parts[0] || '').toLowerCase();
            const arg = parts.slice(1).join(' ');
            if (!cmd) return;
            if (cmd === 'help') {
                echo('DIR     list files');
                echo('CD      change directory');
                echo('TYPE    print a file');
                echo('CLS     clear the screen');
                echo('VER     show version');
                echo('DATE    show the date');
                echo('TIME    show the time');
                echo('ECHO    print text');
                echo('WIN     return to Windows');
                echo('EXIT    close this prompt');
            } else if (cmd === 'cls') out.textContent = '';
            else if (cmd === 'ver') echo('MS-DOS Version 6.22  ·  Windows for Workgroups 3.11');
            else if (cmd === 'dir') {
                echo(' Volume in drive C is ALAN');
                echo(' Directory of ' + cwd);
                echo('');
                listPath(cwd).forEach(name => {
                    const node = FILES[joinPath(cwd, name)];
                    echo((node && node.type === 'dir' ? '<DIR>         ' : '              ') + name);
                });
            } else if (cmd === 'cd') {
                if (!arg || arg === '\\') cwd = 'C:\\';
                else if (arg === '..') cwd = parentPath(cwd);
                else {
                    const next = arg.includes(':') ? arg.toUpperCase() : joinPath(cwd, arg.toUpperCase());
                    if (FILES[next] && FILES[next].type === 'dir') cwd = next;
                    else echo('Invalid directory');
                }
                prompt.textContent = cwd + '>';
            } else if (cmd === 'type') {
                const path = joinPath(cwd, arg.toUpperCase());
                const node = FILES[path] || FILES[joinPath(cwd, arg)];
                if (node && node.type === 'file') echo(node.text.replace(/\r/g, ''));
                else echo('File not found');
            } else if (cmd === 'date') echo(new Date().toDateString());
            else if (cmd === 'time') echo(new Date().toLocaleTimeString());
            else if (cmd === 'echo') echo(arg);
            else if (cmd === 'win') closeWin(root.querySelector('.w31-win[data-id="dos"]'));
            else if (cmd === 'exit') closeWin(root.querySelector('.w31-win[data-id="dos"]'));
            else echo('Bad command or file name');
        };
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter') { run(input.value); input.value = ''; }
        });
        openWindow({
            id: 'dos', title: 'MS-DOS Prompt', icon: 'dos', w: 460, h: 280, body: wrap,
            onReady: () => input.focus(),
        });
    };

    const exitWindows = (restart) => {
        const back = document.createElement('div');
        back.className = 'w31-boot is-on w31-logon-back';
        back.innerHTML = '<div class="w31-dialog"><div class="w31-title"><div class="w31-caption">Exit Windows</div></div>' +
            '<div class="w31-dialog-body"><p>This will end your Windows session.</p>' +
            '<div class="w31-actions"><button type="button" class="w31-btn default" id="w31-exit-ok">OK</button>' +
            '<button type="button" class="w31-btn" id="w31-exit-cancel">Cancel</button></div></div></div>';
        root.appendChild(back);
        back.querySelector('#w31-exit-cancel').addEventListener('click', () => back.remove());
        back.querySelector('#w31-exit-ok').addEventListener('click', () => {
            back.remove();
            if (restart) startBoot();
            else host.goWorld('room');
        });
    };

    const openProgman = () => {
        const wrap = document.createElement('div');
        wrap.className = 'w31-icons';
        wrap.appendChild(iconButton('group', 'Main', () => openGroup('grp-main', 'Main', [
            { kind: 'file', label: 'File Manager', fn: openFileMan },
            { kind: 'panel', label: 'Control Panel', fn: openControl },
            { kind: 'dos', label: 'MS-DOS Prompt', fn: openDos },
        ])));
        wrap.appendChild(iconButton('group', 'Accessories', () => openGroup('grp-acc', 'Accessories', [
            { kind: 'note', label: 'Notepad', fn: () => openNotepad() },
            { kind: 'calc', label: 'Calculator', fn: openCalc },
            { kind: 'clock', label: 'Clock', fn: openClock },
            { kind: 'paint', label: 'Paintbrush', fn: openPaint },
        ])));
        wrap.appendChild(iconButton('group', 'Games', () => openGroup('grp-games', 'Games', [
            { kind: 'mine', label: 'Minesweeper', fn: openMines },
            { kind: 'hockey', label: 'Blue Line', fn: () => host.goWorld('hockey') },
            { kind: 'brawl', label: 'Cold Front', fn: () => host.goWorld('coldFront') },
            { kind: 'yard', label: 'Yard Dash', fn: () => host.goWorld('yardDash') },
            { kind: 'bridle', label: 'Bridle Road', fn: () => host.goWorld('bridleRoad') },
            { kind: 'salt', label: 'Salt Line', fn: () => host.goWorld('saltLine') },
            { kind: 'aisle', label: 'Cold Aisle', fn: () => host.goWorld('coldAisle') },
            { kind: 'squall', label: 'Squall Line', fn: () => host.goWorld('squallLine') },
            { kind: 'fair', label: 'Fair Bout', fn: () => host.goWorld('fairBout') },
            { kind: 'room', label: '3D Room', fn: () => host.goWorld('room') },
        ])));
        openWindow({
            id: 'progman',
            title: 'Program Manager',
            icon: 'group',
            w: 420, h: 240, x: 24, y: 24,
            body: wrap,
            menus: [
                { label: 'File', items: [
                    { label: 'New...', fn: () => openNotepad() },
                    { label: 'Run...', fn: openDos },
                    '-',
                    { label: 'Exit Windows...', fn: () => exitWindows(false) },
                    { label: 'Restart Windows', fn: () => exitWindows(true) },
                ]},
                { label: 'Options', items: [
                    { label: 'Auto Arrange', fn: () => {} },
                ]},
                { label: 'Window', items: [
                    { label: 'Cascade', fn: () => {} },
                    { label: 'Tile', fn: () => {} },
                    { label: 'Main', fn: () => openGroup('grp-main', 'Main', [
                        { kind: 'file', label: 'File Manager', fn: openFileMan },
                        { kind: 'panel', label: 'Control Panel', fn: openControl },
                        { kind: 'dos', label: 'MS-DOS Prompt', fn: openDos },
                    ]) },
                    { label: 'Accessories', fn: () => openGroup('grp-acc', 'Accessories', [
                        { kind: 'note', label: 'Notepad', fn: () => openNotepad() },
                        { kind: 'calc', label: 'Calculator', fn: openCalc },
                        { kind: 'clock', label: 'Clock', fn: openClock },
                        { kind: 'paint', label: 'Paintbrush', fn: openPaint },
                    ]) },
                    { label: 'Games', fn: () => openGroup('grp-games', 'Games', [
                        { kind: 'mine', label: 'Minesweeper', fn: openMines },
                        { kind: 'hockey', label: 'Blue Line', fn: () => host.goWorld('hockey') },
                        { kind: 'brawl', label: 'Cold Front', fn: () => host.goWorld('coldFront') },
                        { kind: 'yard', label: 'Yard Dash', fn: () => host.goWorld('yardDash') },
                        { kind: 'bridle', label: 'Bridle Road', fn: () => host.goWorld('bridleRoad') },
                        { kind: 'salt', label: 'Salt Line', fn: () => host.goWorld('saltLine') },
                        { kind: 'aisle', label: 'Cold Aisle', fn: () => host.goWorld('coldAisle') },
                        { kind: 'squall', label: 'Squall Line', fn: () => host.goWorld('squallLine') },
                        { kind: 'fair', label: 'Fair Bout', fn: () => host.goWorld('fairBout') },
                        { kind: 'room', label: '3D Room', fn: () => host.goWorld('room') },
                    ]) },
                ]},
                { label: 'Help', items: [
                    { label: 'About Program Manager...', fn: () => {
                        const p = document.createElement('div');
                        p.className = 'w31-about';
                        p.innerHTML = '<p><b>Program Manager</b></p><p>Windows for Workgroups 3.11</p>' +
                            '<p>A desktop world on alandeboer.computer.</p>';
                        openWindow({ id: 'about', title: 'About Program Manager', w: 300, h: 180, body: p });
                    } },
                ]},
            ],
        });
    };

    const showDesktop = () => {
        bootPhase = 'desktop';
        $('#w31-boot-dos').classList.remove('is-on');
        $('#w31-boot-splash').classList.remove('is-on');
        $('#w31-boot-logon').classList.remove('is-on');
        desktop().classList.add('is-on');
        root.querySelectorAll('.w31-win').forEach(w => w.remove());
        $('#w31-desk-icons').innerHTML = '';
        applyLook();
        tada();
        openProgman();
    };

    const showLogon = () => {
        bootPhase = 'logon';
        $('#w31-boot-dos').classList.remove('is-on');
        $('#w31-boot-splash').classList.remove('is-on');
        const box = $('#w31-boot-logon');
        box.classList.add('is-on');
        const user = $('#w31-user');
        user.value = 'ALAN';
        $('#w31-pass').value = '';
        setTimeout(() => $('#w31-ok').focus(), 30);
    };

    const showSplash = () => {
        bootPhase = 'splash';
        $('#w31-boot-dos').classList.remove('is-on');
        $('#w31-boot-splash').classList.add('is-on');
        later(showLogon, 1600);
    };

    const typeDos = () => {
        bootPhase = 'dos';
        const screen = $('#w31-dos-text');
        const line1 = 'HIMEM is testing extended memory...';
        screen.textContent = '';
        typed = '';
        let i = 0;
        const dots = () => {
            if (!active || bootPhase !== 'dos') return;
            if (i < 10) {
                screen.textContent = line1 + '.'.repeat(i);
                i++;
                later(dots, 40);
            } else {
                screen.textContent = line1 + 'done.\nC:\\>';
                typeWin();
            }
        };
        const typeWin = () => {
            const word = 'win';
            let k = 0;
            const step = () => {
                if (!active || bootPhase !== 'dos') return;
                if (k < word.length) {
                    typed += word[k++];
                    screen.innerHTML = line1 + 'done.\nC:\\>' + typed + '<span class="w31-caret"></span>';
                    later(step, 90);
                } else later(showSplash, 280);
            };
            screen.innerHTML = line1 + 'done.\nC:\\><span class="w31-caret"></span>';
            later(step, 120);
        };
        later(dots, 80);
    };

    const startBoot = () => {
        clearBoot();
        closeMenus();
        desktop().classList.remove('is-on');
        $('#w31-boot-splash').classList.remove('is-on');
        $('#w31-boot-logon').classList.remove('is-on');
        $('#w31-boot-dos').classList.add('is-on');
        root.querySelectorAll('.w31-win').forEach(w => w.remove());
        typeDos();
    };

    const skipBoot = () => {
        if (bootPhase === 'dos') { clearBoot(); showSplash(); }
        else if (bootPhase === 'splash') { clearBoot(); showLogon(); }
    };

    const teardown = () => {
        active = false;
        bootPhase = 'off';
        clearBoot();
        clearInterval(clockTimer);
        stopMineClock();
        closeMenus();
        root.classList.remove('is-on');
        root.setAttribute('aria-hidden', 'true');
        desktop().classList.remove('is-on');
        root.querySelectorAll('.w31-win, .w31-boot.is-on').forEach(n => {
            if (n.classList.contains('w31-boot')) n.classList.remove('is-on');
            else n.remove();
        });
        if (audioCtx && audioCtx.state === 'running') audioCtx.suspend().catch(() => {});
    };

    const bootUi = () => {
        root.innerHTML =
            '<div class="w31-boot w31-dos" id="w31-boot-dos"><div id="w31-dos-text"></div></div>' +
            '<div class="w31-boot w31-splash" id="w31-boot-splash">' +
            '<div class="w31-cloud" style="left:8%;top:18%;width:90px;height:36px"></div>' +
            '<div class="w31-cloud" style="left:62%;top:12%;width:120px;height:42px"></div>' +
            '<div class="w31-cloud" style="left:38%;top:68%;width:140px;height:40px"></div>' +
            '<div class="w31-splash-card">' +
            '<div class="w31-flag" aria-hidden="true"><span class="r"></span><span class="g"></span><span class="b"></span><span class="y"></span></div>' +
            '<div class="w31-splash-kicker">Microsoft</div>' +
            '<div class="w31-splash-name">WINDOWS</div>' +
            '<div class="w31-splash-sub">for Workgroups</div>' +
            '<div class="w31-splash-ver">3.11</div>' +
            '</div></div>' +
            '<div class="w31-boot w31-logon-back" id="w31-boot-logon">' +
            '<form class="w31-dialog" id="w31-logon-form">' +
            '<div class="w31-title"><button type="button" class="w31-sys" tabindex="-1" aria-hidden="true"></button>' +
            '<div class="w31-caption">Welcome to Windows for Workgroups</div></div>' +
            '<div class="w31-dialog-body"><h2>Network Logon</h2>' +
            '<div class="w31-field"><label for="w31-user">Username</label><input id="w31-user" value="ALAN" autocomplete="username"></div>' +
            '<div class="w31-field"><label for="w31-pass">Password</label><input id="w31-pass" type="password" autocomplete="current-password"></div>' +
            '<div class="w31-actions"><button type="submit" class="w31-btn default" id="w31-ok">OK</button>' +
            '<button type="button" class="w31-btn" id="w31-cancel">Cancel</button></div></div></form></div>' +
            '<div class="w31-desktop" id="w31-desktop"><div class="w31-desk-icons" id="w31-desk-icons"></div></div>';

        $('#w31-boot-dos').addEventListener('pointerdown', skipBoot);
        $('#w31-boot-splash').addEventListener('pointerdown', skipBoot);
        $('#w31-logon-form').addEventListener('submit', e => {
            e.preventDefault();
            clickSnd();
            showDesktop();
        });
        $('#w31-cancel').addEventListener('click', () => host.goWorld('room'));
        desktop().addEventListener('pointerdown', e => {
            if (e.target === desktop() || e.target.id === 'w31-desk-icons') closeMenus();
        });
        window.addEventListener('keydown', e => {
            if (!active) return;
            if (bootPhase === 'dos' || bootPhase === 'splash') {
                skipBoot();
                e.preventDefault();
            } else if (bootPhase === 'logon' && e.key === 'Escape') {
                host.goWorld('room');
            }
        });
    };

    bootUi();
    fetchGithub();
    applyLook();

    window.AlanWin31 = {
        bindHost(next) { Object.assign(host, next || {}); },
        setActive(on) {
            if (on) {
                if (active) return;
                active = true;
                root.classList.add('is-on');
                root.setAttribute('aria-hidden', 'false');
                startBoot();
            } else if (active || root.classList.contains('is-on')) {
                teardown();
            }
        },
        isActive: () => active,
        debug: () => ({ bootPhase, scheme, pattern, snd, windows: [...root.querySelectorAll('.w31-win')].map(w => w.dataset.id) }),
    };
})();
