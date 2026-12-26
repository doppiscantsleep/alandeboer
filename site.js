        import * as THREE from 'three';
        import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
        import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
        import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
        import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
        import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
        import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

        // ── Renderer ──
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.35;
        document.body.appendChild(renderer.domElement);
        renderer.domElement.setAttribute('aria-label', 'Interactive 3D scene. Drag to orbit, scroll to zoom, pet Clark, click his bed, click the monitor, the guitar, the window, the lights, or the rack.');
        const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

        // ── Bloom pipeline: bright/emissive surfaces radiate ──
        // Bloom runs on linear HDR values; OutputPass applies tone mapping after.
        const composer = new EffectComposer(renderer);
        composer.setPixelRatio(renderer.getPixelRatio());

        // ── Scene ──
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x030306);
        scene.fog = new THREE.FogExp2(0x030306, 0.07);

        // ── Theme groups: scenery is split so the button can swap worlds.
        //    Desk, person and dog live directly in the scene (shared).
        let theme = 'room';
        const roomGroup = new THREE.Group();
        const forestGroup = new THREE.Group();
        forestGroup.visible = false;
        const northPoleGroup = new THREE.Group();
        northPoleGroup.visible = false;
        const spaceshipGroup = new THREE.Group();
        spaceshipGroup.visible = false;
        const riverGroup = new THREE.Group();
        riverGroup.visible = false;
        const lighthouseGroup = new THREE.Group();
        lighthouseGroup.visible = false;
        scene.add(lighthouseGroup);
        const apiaryGroup = new THREE.Group();
        apiaryGroup.visible = false;
        scene.add(apiaryGroup);
        const tavernGroup = new THREE.Group();
        tavernGroup.visible = false;
        scene.add(tavernGroup);
        const videoGroup = new THREE.Group();
        videoGroup.visible = false;
        scene.add(videoGroup);
        const tillsonGroup = new THREE.Group();
        tillsonGroup.visible = false;
        scene.add(tillsonGroup);
        const recallGroup = new THREE.Group();
        recallGroup.visible = false;
        scene.add(recallGroup);
        const huntGroup = new THREE.Group();
        huntGroup.visible = false;
        scene.add(huntGroup);
        const pastureGroup = new THREE.Group();
        pastureGroup.visible = false;
        scene.add(pastureGroup);
        const shopGroup = new THREE.Group();
        shopGroup.visible = false;
        scene.add(shopGroup);
        const beachGroup = new THREE.Group();
        beachGroup.visible = false;
        scene.add(beachGroup);
        scene.add(roomGroup);
        scene.add(forestGroup);
        scene.add(northPoleGroup);
        scene.add(spaceshipGroup);
        scene.add(riverGroup);
        let addTarget = scene; // construction target; switched per section below

        // ── Camera ──
        const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 30);
        const rmFraming = () => window.innerWidth / window.innerHeight < 0.8 ? 1.95 : 1;
        camera.position.set(4.8 * rmFraming(), 1.2 + 2.8 * rmFraming(), -0.4 + 7.4 * rmFraming());

        composer.addPass(new RenderPass(scene, camera));
        const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight), 0.45, 0.6, 1.0);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());

        // ── Performance watchdog: steps render resolution down when frames
        //    drop, back up when there's headroom. Hysteresis + cooldowns
        //    keep it from oscillating on the boundary.
        const BASE_PR = Math.min(window.devicePixelRatio, 2);
        const PR_STEPS = [1, 0.85, 0.7, 0.55];
        let prIdx = 0, perfEma = 1 / 60, perfCooldown = 3;
        const applyPR = () => {
            const pr = BASE_PR * PR_STEPS[prIdx];
            renderer.setPixelRatio(pr);
            composer.setPixelRatio(pr);
            composer.setSize(window.innerWidth, window.innerHeight);
        };
        const perfWatch = dt => {
            if (dt > 0.25) return;   // tab switch / hitch — not signal
            perfEma += (dt - perfEma) * 0.05;
            perfCooldown -= dt;
            if (perfCooldown > 0) return;
            if (perfEma > 1 / 42 && prIdx < PR_STEPS.length - 1) {
                prIdx++;
                applyPR();
                perfCooldown = 2.5;
            } else if (perfEma < 1 / 56 && prIdx > 0) {
                prIdx--;
                applyPR();
                perfCooldown = 5;
            }
        };

        // ── Orbit controls ──
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 1.2, -0.4);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.minDistance = 0.4;
        controls.maxDistance = 22;
        controls.zoomSpeed = 3.0;
        controls.minPolarAngle = 0.25;
        controls.maxPolarAngle = 1.48;
        controls.minAzimuthAngle = -0.15;
        controls.maxAzimuthAngle = 1.35;
        // Calm follows the OS reduced-motion setting until someone picks.
        // The choice sticks, and it is what prefersReducedMotion() reports,
        // so weather flashes and the drifting camera honor it too.
        const CALM_KEY = 'alandeboer-calm';
        const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
        let calmChoice = null;
        try {
            const savedCalm = localStorage.getItem(CALM_KEY);
            if (savedCalm === '1' || savedCalm === '0') calmChoice = savedCalm === '1';
        } catch (e) {}
        const prefersReducedMotion = () => calmChoice === null ? reduceMQ.matches : calmChoice;
        const calmBtn = document.getElementById('calm-btn');
        const syncCalmControl = () => {
            const on = prefersReducedMotion();
            calmBtn.classList.toggle('on', on);
            calmBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
            document.documentElement.classList.toggle('is-calm', on);
        };
        controls.autoRotate = !prefersReducedMotion();
        controls.autoRotateSpeed = 0.18;
        controls.update();

        let resumeTimer;
        const applyAutoRotate = () => {
            controls.autoRotate = !prefersReducedMotion() && controls.enabled;
        };
        controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(resumeTimer); });
        controls.addEventListener('end',  () => { resumeTimer = setTimeout(applyAutoRotate, 3500); });
        syncCalmControl();
        calmBtn.addEventListener('click', () => {
            calmChoice = !prefersReducedMotion();
            try { localStorage.setItem(CALM_KEY, calmChoice ? '1' : '0'); } catch (e) {}
            clearTimeout(resumeTimer);
            applyAutoRotate();
            syncCalmControl();
        });
        reduceMQ.addEventListener('change', () => {
            if (calmChoice !== null) return;
            clearTimeout(resumeTimer);
            applyAutoRotate();
            syncCalmControl();
        });

        // ── Helpers ──
        // Physically-based default: diffuse-heavy but reacts to light direction
        // with proper specular falloff, so surfaces read as real materials.
        const lm = (hex, emHex = 0, ei = 0, rough = 0.88, metal = 0.0) => {
            const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });
            if (emHex) { m.emissive.setHex(emHex); m.emissiveIntensity = ei; }
            return m;
        };
        const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            mesh.position.set(x, y, z);
            mesh.rotation.set(rx, ry, rz);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            addTarget.add(mesh);
            return mesh;
        };

        // ── Procedural surface textures ──
        const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
        const asTex = (cv, rx = 1, ry = 1, srgb = true) => {
            const t = new THREE.CanvasTexture(cv);
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(rx, ry);
            t.anisotropy = MAX_ANISO;
            if (srgb) t.colorSpace = THREE.SRGBColorSpace;
            return t;
        };
        const speckle = (g, w, h, n, aMax, light, dark) => {
            for (let i = 0; i < n; i++) {
                g.globalAlpha = Math.random() * aMax;
                g.fillStyle = Math.random() < 0.5 ? light : dark;
                g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
            }
            g.globalAlpha = 1;
        };

        // Wood grain: wavering streaks, knots, pore noise → { map, bump }
        const woodTex = (base, streak, dark, knots = 3) => {
            const cv = mkCanvas(512, 512), g = cv.getContext('2d');
            const bcv = mkCanvas(512, 512), bg = bcv.getContext('2d');
            g.fillStyle = base; g.fillRect(0, 0, 512, 512);
            bg.fillStyle = '#808080'; bg.fillRect(0, 0, 512, 512);
            for (let i = 0; i < 110; i++) {
                const y0 = Math.random() * 512, amp = 2 + Math.random() * 7, per = 90 + Math.random() * 220;
                const lw = 0.5 + Math.random() * 1.8, a = 0.05 + Math.random() * 0.15, ph = Math.random() * 7;
                g.strokeStyle = Math.random() < 0.6 ? streak : dark;
                g.globalAlpha = a; g.lineWidth = lw;
                bg.strokeStyle = Math.random() < 0.5 ? '#6a6a6a' : '#959595';
                bg.globalAlpha = Math.min(1, a * 1.7); bg.lineWidth = lw;
                g.beginPath(); bg.beginPath();
                for (let x = 0; x <= 512; x += 8) {
                    const y = y0 + Math.sin((x / per) * Math.PI * 2 + ph) * amp;
                    if (x === 0) { g.moveTo(x, y); bg.moveTo(x, y); }
                    else { g.lineTo(x, y); bg.lineTo(x, y); }
                }
                g.stroke(); bg.stroke();
            }
            g.globalAlpha = 1; bg.globalAlpha = 1;
            for (let i = 0; i < knots; i++) {
                const kx = 60 + Math.random() * 392, ky = 60 + Math.random() * 392;
                for (let r = 16; r > 1.5; r -= 2.2) {
                    g.strokeStyle = dark; g.globalAlpha = 0.15; g.lineWidth = 1.4;
                    g.beginPath(); g.ellipse(kx, ky, r * 2.1, r, 0.15, 0, Math.PI * 2); g.stroke();
                    bg.strokeStyle = '#606060'; bg.globalAlpha = 0.2; bg.lineWidth = 1.4;
                    bg.beginPath(); bg.ellipse(kx, ky, r * 2.1, r, 0.15, 0, Math.PI * 2); bg.stroke();
                }
                g.globalAlpha = 1; bg.globalAlpha = 1;
            }
            speckle(g, 512, 512, 2600, 0.10, streak, dark);
            speckle(bg, 512, 512, 2600, 0.14, '#9a9a9a', '#666666');
            return { map: cv, bump: bcv };
        };

        // Hardwood planks: staggered boards, per-board tint, seams → { map, bump, rough }
        const plankTex = () => {
            const cv = mkCanvas(1024, 1024), g = cv.getContext('2d');
            const bcv = mkCanvas(1024, 1024), bg = bcv.getContext('2d');
            const rcv = mkCanvas(1024, 1024), rg = rcv.getContext('2d');
            const ROWS = 8, PH = 1024 / ROWS;
            for (let r = 0; r < ROWS; r++) {
                let x = -Math.random() * 300;
                while (x < 1024) {
                    const pw = 260 + Math.random() * 260;
                    const tint = 0.82 + Math.random() * 0.36;
                    const br = (68 * tint) | 0, bgr = (51 * tint) | 0, bb = (34 * tint) | 0;
                    g.fillStyle = `rgb(${br},${bgr},${bb})`;
                    g.fillRect(x, r * PH, pw, PH);
                    // grain streaks inside the board
                    for (let i = 0; i < 26; i++) {
                        const gy = r * PH + Math.random() * PH;
                        const ga = 0.05 + Math.random() * 0.14;
                        g.strokeStyle = Math.random() < 0.55 ? 'rgb(46,34,20)' : 'rgb(12,8,5)';
                        g.globalAlpha = ga; g.lineWidth = 0.6 + Math.random() * 1.6;
                        g.beginPath();
                        const amp = 1 + Math.random() * 3, per = 80 + Math.random() * 160, ph2 = Math.random() * 7;
                        for (let gx = x; gx <= Math.min(x + pw, 1024); gx += 10) {
                            const yy = gy + Math.sin((gx / per) * Math.PI * 2 + ph2) * amp;
                            gx === x ? g.moveTo(gx, yy) : g.lineTo(gx, yy);
                        }
                        g.stroke();
                    }
                    g.globalAlpha = 1;
                    // sheen variation per board (rougher = lighter in roughness map)
                    rg.fillStyle = `rgb(${150 + Math.random() * 60 | 0},0,0)`;
                    rg.fillRect(x, r * PH, pw, PH);
                    // board field on bump
                    bg.fillStyle = `rgb(${118 + Math.random() * 22 | 0},0,0)`;
                    bg.fillRect(x, r * PH, pw, PH);
                    // vertical end-seam
                    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x + pw - 2, r * PH, 3, PH);
                    bg.fillStyle = 'rgb(30,0,0)'; bg.fillRect(x + pw - 2, r * PH, 3, PH);
                    x += pw;
                }
                // horizontal seam between rows
                g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, r * PH - 1.5, 1024, 3);
                bg.fillStyle = 'rgb(26,0,0)'; bg.fillRect(0, r * PH - 1.5, 1024, 3);
            }
            speckle(g, 1024, 1024, 5200, 0.08, 'rgb(52,40,26)', 'rgb(8,6,4)');
            // bump/rough are sampled on the red channel; keep them single-channel style
            return { map: cv, bump: bcv, rough: rcv };
        };

        // Painted plaster: mottled blotches + fine tooth → { map, bump }
        const plasterTex = (base = '#14141a', blotch = '#191922', deep = '#0e0e13') => {
            const cv = mkCanvas(512, 512), g = cv.getContext('2d');
            const bcv = mkCanvas(512, 512), bg = bcv.getContext('2d');
            g.fillStyle = base; g.fillRect(0, 0, 512, 512);
            bg.fillStyle = '#808080'; bg.fillRect(0, 0, 512, 512);
            for (let i = 0; i < 42; i++) {
                const bx = Math.random() * 512, by = Math.random() * 512, br2 = 30 + Math.random() * 90;
                const gr = g.createRadialGradient(bx, by, 2, bx, by, br2);
                const col = Math.random() < 0.5 ? blotch : deep;
                gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
                g.globalAlpha = 0.16; g.fillStyle = gr;
                g.fillRect(bx - br2, by - br2, br2 * 2, br2 * 2);
            }
            g.globalAlpha = 1;
            speckle(g, 512, 512, 3800, 0.09, '#23232c', '#0a0a0f');
            speckle(bg, 512, 512, 5200, 0.20, '#8e8e8e', '#707070');
            return { map: cv, bump: bcv };
        };

        // Fabric weave bump — tight cross-hatch, tiled small
        const weaveTex = () => {
            const cv = mkCanvas(128, 128), g = cv.getContext('2d');
            g.fillStyle = '#7d7d7d'; g.fillRect(0, 0, 128, 128);
            for (let y = 0; y < 128; y += 4) {
                for (let x = 0; x < 128; x += 4) {
                    const over = ((x + y) / 4) % 2 === 0;
                    g.fillStyle = over ? '#8a8a8a' : '#747474';
                    g.fillRect(x, y, 4, 4);
                    g.fillStyle = over ? '#929292' : '#6d6d6d';
                    g.fillRect(x + 1, y + 1, 2, 2);
                }
            }
            speckle(g, 128, 128, 500, 0.25, '#989898', '#646464');
            return cv;
        };

        // Brushed metal — fine vertical streaks → { map, bump }
        const brushedTex = (base = '#26262a') => {
            const cv = mkCanvas(256, 256), g = cv.getContext('2d');
            const bcv = mkCanvas(256, 256), bg = bcv.getContext('2d');
            g.fillStyle = base; g.fillRect(0, 0, 256, 256);
            bg.fillStyle = '#808080'; bg.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 420; i++) {
                const x = Math.random() * 256, a = 0.04 + Math.random() * 0.10;
                g.strokeStyle = Math.random() < 0.5 ? '#3a3a40' : '#141416';
                g.globalAlpha = a; g.lineWidth = 0.6 + Math.random();
                g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 6, 256); g.stroke();
                bg.strokeStyle = Math.random() < 0.5 ? '#8c8c8c' : '#727272';
                bg.globalAlpha = a * 2; bg.lineWidth = 0.6 + Math.random();
                bg.beginPath(); bg.moveTo(x, 0); bg.lineTo(x + (Math.random() - 0.5) * 6, 256); bg.stroke();
            }
            g.globalAlpha = 1; bg.globalAlpha = 1;
            return { map: cv, bump: bcv };
        };

        const deskWood  = woodTex('#241d0f', '#332a15', '#120d06', 3);
        const darkWood  = woodTex('#171009', '#221708', '#0a0603', 2);
        const shelfWood = woodTex('#251a0a', '#33240e', '#110b04', 2);
        const planks    = plankTex();
        const plaster   = plasterTex();
        const weaveCv   = weaveTex();
        const brushed   = brushedTex();

        // ── Materials ──
        const M = {
            floor: new THREE.MeshStandardMaterial({
                map: asTex(planks.map, 2.5, 2.5),
                bumpMap: asTex(planks.bump, 2.5, 2.5, false), bumpScale: 0.9,
                roughnessMap: asTex(planks.rough, 2.5, 2.5, false), roughness: 0.7,
                metalness: 0.0,
            }),
            wall: new THREE.MeshStandardMaterial({
                map: asTex(plaster.map, 3, 2),
                bumpMap: asTex(plaster.bump, 3, 2, false), bumpScale: 0.5,
                roughness: 0.94,
            }),
            desk: new THREE.MeshStandardMaterial({
                map: asTex(deskWood.map, 1.4, 0.7),
                bumpMap: asTex(deskWood.bump, 1.4, 0.7, false), bumpScale: 0.45,
                roughness: 0.52, metalness: 0.0,
            }),
            deskDark: new THREE.MeshStandardMaterial({
                map: asTex(darkWood.map, 1.4, 0.7),
                bumpMap: asTex(darkWood.bump, 1.4, 0.7, false), bumpScale: 0.4,
                roughness: 0.7,
            }),
            metal: new THREE.MeshStandardMaterial({
                map: asTex(brushed.map, 1, 1),
                bumpMap: asTex(brushed.bump, 1, 1, false), bumpScale: 0.25,
                roughness: 0.42, metalness: 0.82,
            }),
            frame: lm(0x1c1c1e, 0, 0, 0.5, 0.6),
            fabric: new THREE.MeshStandardMaterial({
                color: 0x1a1a30,
                bumpMap: asTex(weaveCv, 6, 6, false), bumpScale: 0.35,
                roughness: 0.97,
            }),
            skin:      lm(0xbd7a4a, 0, 0, 0.62),
            hair:      lm(0x1a1206, 0, 0, 0.72),
            shirt: new THREE.MeshStandardMaterial({
                color: 0x1e3048,
                bumpMap: asTex(weaveCv, 4, 4, false), bumpScale: 0.22,
                roughness: 0.95,
            }),
            pants: new THREE.MeshStandardMaterial({
                color: 0x161e28,
                bumpMap: asTex(weaveCv, 5, 5, false), bumpScale: 0.25,
                roughness: 0.92,
            }),
            macbook:   lm(0x30302f, 0, 0, 0.38, 0.85),
            macScreen: lm(0x6688dd, 0x223388, 0.85, 0.25),
            monFrame:  lm(0x181818, 0, 0, 0.45, 0.4),
            monScreen: lm(0x7799ff, 0x1a3399, 1.2, 0.22),
        };

        // ═══════════════════════════════
        //  SCENE OBJECTS
        // ═══════════════════════════════

        addTarget = roomGroup; // ── room scenery from here ──

        let rmSeed = 20718;
        const rmRand = () => ((rmSeed = Math.imul(rmSeed, 1664525) + 1013904223 >>> 0) / 4294967296);
        const rmOak = woodTex('#726557', '#a1927c', '#4a443e', 2);
        const rmWood = new THREE.MeshStandardMaterial({map:asTex(rmOak.map,2,1),bumpMap:asTex(rmOak.bump,2,1,false),bumpScale:0.025,roughness:0.72});
        const rmTrim = lm(0x4b5b50,0,0,0.8);
        const rmBrass = lm(0xb7a36e,0,0,0.34,0.68);
        const rmIron = lm(0x292f2e,0,0,0.6,0.35);
        const rmPlaster = plasterTex('#a3aa9b','#abb3a4','#9aa495');
        M.wall.map = asTex(rmPlaster.map,3,2);
        M.wall.bumpMap = asTex(rmPlaster.bump,3,2,false);
        M.wall.bumpScale = 0.018;
        const rmFloorCv=mkCanvas(1024,1024),rmFloorCtx=rmFloorCv.getContext('2d');
        rmFloorCtx.fillStyle='#423f39';rmFloorCtx.fillRect(0,0,1024,1024);
        for(let row=0;row<16;row++) {
            for(let col=-1;col<5;col++) {
                const x=col*256+(row%3)*85,y=row*64;
                rmFloorCtx.fillStyle=['#827967','#928674','#786e5f','#9d927e','#887e6b'][rmRand()*5|0];
                rmFloorCtx.fillRect(x+1,y+1,254,62);
                for(let k=0;k<38;k++) {
                    const yy=y+rmRand()*62;
                    rmFloorCtx.strokeStyle=rmRand()<0.5?'rgba(51,45,36,0.14)':'rgba(224,206,168,0.14)';
                    rmFloorCtx.lineWidth=0.5+rmRand();rmFloorCtx.beginPath();rmFloorCtx.moveTo(x,yy);
                    rmFloorCtx.bezierCurveTo(x+80,yy+rmRand()*4,x+180,yy-4,x+254,yy);rmFloorCtx.stroke();
                }
                rmFloorCtx.fillStyle='rgba(30,32,28,0.45)';
                for(const xx of [x+5,x+248]) for(const dy of [9,54]) rmFloorCtx.fillRect(xx,y+dy,1.5,1.5);
            }
        }
        const rmFloorTex=asTex(rmFloorCv,1.5,1.5);
        M.floor.map=rmFloorTex;M.floor.bumpMap=rmFloorTex;M.floor.bumpScale=0.014;
        M.floor.roughnessMap=null;M.floor.roughness=0.72;
        box(6.94,0.18,6.2,rmIron,0.5,-0.105,0.25);
        const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.1), M.floor);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(0.5,0,0.25);
        floorMesh.receiveShadow = true;
        addTarget.add(floorMesh);

        const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.55), M.wall);
        wallMesh.position.set(0.5, 1.775, -2.8);
        wallMesh.receiveShadow = true;
        addTarget.add(wallMesh);

        // ── Left wall with window ──────────────────
        const SWX = -2.9;                 // side wall plane
        const WIN = { zc: -0.7, w: 1.5, y0: 1.0, y1: 2.6 };   // window opening
        const swSeg = (h, yc, zspan, zc) => {
            const m = box(0.06, h, zspan, M.wall, SWX, yc, zc);
            m.castShadow = false;
            return m;
        };
        swSeg(WIN.y0, WIN.y0/2, 6.0, 0.2);                              // below window
        swSeg(3.55 - WIN.y1, (3.55 + WIN.y1)/2, 6.0, 0.2);              // above window
        swSeg(WIN.y1 - WIN.y0, (WIN.y0+WIN.y1)/2, 1.35, -2.125);        // left of window
        swSeg(WIN.y1 - WIN.y0, (WIN.y0+WIN.y1)/2, 3.15, 1.625);         // right of window

        // Window frame + mullions
        const winFrameMat = lm(0xbfc5b5,0,0,0.74);
        box(0.10, 0.06, WIN.w + 0.12, winFrameMat, SWX, WIN.y1 + 0.02, WIN.zc);  // header
        box(0.10, 0.06, WIN.w + 0.12, winFrameMat, SWX, WIN.y0 - 0.02, WIN.zc);  // footer
        box(0.10, WIN.y1 - WIN.y0 + 0.10, 0.06, winFrameMat, SWX, (WIN.y0+WIN.y1)/2, WIN.zc - WIN.w/2 - 0.02);
        box(0.10, WIN.y1 - WIN.y0 + 0.10, 0.06, winFrameMat, SWX, (WIN.y0+WIN.y1)/2, WIN.zc + WIN.w/2 + 0.02);
        box(0.07, 0.030, WIN.w, winFrameMat, SWX, (WIN.y0+WIN.y1)/2, WIN.zc);    // horizontal mullion
        box(0.07, WIN.y1 - WIN.y0, 0.030, winFrameMat, SWX, (WIN.y0+WIN.y1)/2, WIN.zc); // vertical mullion
        // Sill
        box(0.24, 0.05, WIN.w + 0.28, rmWood, SWX + 0.08, WIN.y0 - 0.055, WIN.zc);

        // ── Night city seen through the window ──
        const cityCanvas = document.createElement('canvas');
        cityCanvas.width = 512; cityCanvas.height = 440;
        const cc = cityCanvas.getContext('2d');
        // Night sky gradient
        const skyG = cc.createLinearGradient(0, 0, 0, 440);
        skyG.addColorStop(0, '#020310'); skyG.addColorStop(0.55, '#070b24'); skyG.addColorStop(1, '#101a38');
        cc.fillStyle = skyG; cc.fillRect(0, 0, 512, 440);
        // Stars
        for (let i = 0; i < 110; i++) {
            cc.fillStyle = `rgba(220,228,255,${0.25 + Math.random()*0.6})`;
            cc.fillRect(Math.random()*512, Math.random()*250, Math.random() < 0.12 ? 2 : 1, 1);
        }
        // Moon + halo
        const moonX = 392, moonY = 84;
        const halo = cc.createRadialGradient(moonX, moonY, 6, moonX, moonY, 70);
        halo.addColorStop(0, 'rgba(190,205,255,0.55)'); halo.addColorStop(1, 'rgba(190,205,255,0)');
        cc.fillStyle = halo; cc.fillRect(moonX-70, moonY-70, 140, 140);
        cc.fillStyle = '#dde4ff';
        cc.beginPath(); cc.arc(moonX, moonY, 22, 0, Math.PI*2); cc.fill();
        cc.fillStyle = 'rgba(160,170,210,0.5)';
        cc.beginPath(); cc.arc(moonX-7, moonY-4, 5, 0, Math.PI*2); cc.fill();
        cc.beginPath(); cc.arc(moonX+8, moonY+8, 3.4, 0, Math.PI*2); cc.fill();
        // Far skyline (dimmer)
        cc.fillStyle = '#0a0e22';
        let fx = 0;
        while (fx < 512) {
            const bw = 26 + Math.random()*48, bh = 90 + Math.random()*120;
            cc.fillRect(fx, 440 - bh - 60, bw, bh + 60);
            fx += bw + 3;
        }
        // Near skyline with lit windows
        fx = -10;
        while (fx < 512) {
            const bw = 40 + Math.random()*64, bh = 130 + Math.random()*170;
            const bx = fx, by = 440 - bh;
            cc.fillStyle = '#05060f';
            cc.fillRect(bx, by, bw, bh);
            // Rooftop detail
            if (Math.random() < 0.5) { cc.fillRect(bx + bw*0.3, by - 8, bw*0.2, 8); }
            if (Math.random() < 0.3) { cc.fillStyle = '#ff3344'; cc.fillRect(bx + bw*0.42, by - 12, 3, 4); cc.fillStyle = '#05060f'; }
            // Window grid — some lit
            for (let wy = by + 10; wy < 432; wy += 13) {
                for (let wx = bx + 6; wx < bx + bw - 8; wx += 11) {
                    if (Math.random() < 0.34) {
                        const warm = Math.random() < 0.7;
                        cc.fillStyle = warm
                            ? `rgba(255,${190+Math.random()*40|0},110,${0.5+Math.random()*0.5})`
                            : `rgba(150,200,255,${0.4+Math.random()*0.4})`;
                        cc.fillRect(wx, wy, 5, 7);
                    }
                }
            }
            fx += bw + 5 + Math.random()*14;
        }
        const cityTex = new THREE.CanvasTexture(cityCanvas);
        cityTex.colorSpace=THREE.SRGBColorSpace;
        const cityMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(3.0, 2.5),
            new THREE.MeshBasicMaterial({ map: cityTex, fog: false })
        );
        cityMesh.position.set(SWX - 0.55, 1.85, WIN.zc);
        cityMesh.rotation.y = Math.PI / 2;
        addTarget.add(cityMesh);
        // Faint glass sheen
        const glassMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(WIN.w, WIN.y1 - WIN.y0),
            new THREE.MeshBasicMaterial({ color: 0x99bbff, transparent: true, opacity: 0.05, fog: false })
        );
        glassMesh.position.set(SWX + 0.02, (WIN.y0+WIN.y1)/2, WIN.zc);
        glassMesh.rotation.y = Math.PI / 2;
        addTarget.add(glassMesh);

        // Click the glass and a storm crosses the city. The hit sits just
        // inside the room so the pane is easy to find, and it draws nothing.
        const rmWinHit = new THREE.Mesh(
            new THREE.PlaneGeometry(WIN.w * 0.92, (WIN.y1 - WIN.y0) * 0.92),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        rmWinHit.position.set(SWX + 0.22, (WIN.y0 + WIN.y1) / 2, WIN.zc);
        rmWinHit.rotation.y = Math.PI / 2;
        rmWinHit.castShadow = rmWinHit.receiveShadow = false;
        roomGroup.add(rmWinHit);
        const rmStormCv = mkCanvas(256, 80);
        const rmStormCtx = rmStormCv.getContext('2d');
        rmStormCtx.clearRect(0, 0, 256, 80);
        rmStormCtx.textAlign = 'center';
        rmStormCtx.font = 'bold 42px sans-serif';
        rmStormCtx.lineWidth = 8;
        rmStormCtx.strokeStyle = 'rgba(10,10,14,0.85)';
        rmStormCtx.strokeText('storm', 128, 54);
        rmStormCtx.fillStyle = '#d7ecff';
        rmStormCtx.fillText('storm', 128, 54);
        const rmStormTex = new THREE.CanvasTexture(rmStormCv);
        const rmStormSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: rmStormTex, transparent: true, opacity: 0, depthWrite: false }));
        rmStormSprite.scale.set(0.95, 0.3, 1);
        rmStormSprite.position.set(SWX + 0.9, 2.48, WIN.zc);
        rmStormSprite.visible = false;
        roomGroup.add(rmStormSprite);
        const rmStormLight = new THREE.PointLight(0xd6e4ff, 0, 8, 2);
        rmStormLight.position.set(SWX + 0.55, 2.05, WIN.zc);
        roomGroup.add(rmStormLight);
        const rmSkyRest = new THREE.Color(0x1b2425);
        const rmSkyBolt = new THREE.Color(0xb7c6dc);
        const RM_STORM_DUR = 12;
        let rmStormUntil = -20, rmNextBolt = 1e9, rmBoltAt = -20, rmStormLabelUntil = -20, rmRainBoost = 0;
        let rmStormEnv = 0, rmFlash = 0;

        // Moonlight through the window — main shadow caster
        const moonLight = new THREE.DirectionalLight(0x8899cc, 2.2);
        moonLight.position.set(-6, 4.2, -0.7);
        moonLight.target.position.set(0.3, 0.6, 0.3);
        moonLight.castShadow = true;
        moonLight.shadow.mapSize.set(2048, 2048);
        moonLight.shadow.camera.left = -3.5; moonLight.shadow.camera.right = 3.5;
        moonLight.shadow.camera.top = 3.5;   moonLight.shadow.camera.bottom = -3.5;
        moonLight.shadow.camera.near = 1;    moonLight.shadow.camera.far = 14;
        moonLight.shadow.bias = -0.002;
        addTarget.add(moonLight);
        addTarget.add(moonLight.target);

        // ── Baseboards ──
        const bbMat = rmTrim;
        box(6.8, 0.14, 0.055, bbMat, 0.5, 0.07, -2.76);
        box(0.055, 0.14, 5.96, bbMat, SWX + 0.045, 0.07, 0.2);
        // Painted lower panels, fine cap mouldings and the exposed cutaway edge.
        box(6.8,0.70,0.045,rmTrim,0.5,0.49,-2.775);
        box(0.045,0.70,5.96,rmTrim,SWX+0.045,0.49,0.2);
        for(let x=-2.7;x<3.9;x+=0.55) box(0.026,0.62,0.025,rmTrim,x,0.49,-2.735);
        for(let z=-2.55;z<3.1;z+=0.55) box(0.025,0.62,0.026,rmTrim,SWX+0.072,0.49,z);
        [0.16,0.85].forEach(y=>{
            box(6.8,0.035,0.075,rmTrim,0.5,y,-2.74);
            box(0.075,0.035,5.96,rmTrim,SWX+0.055,y,0.2);
        });
        box(6.86,0.10,0.13,rmTrim,0.5,3.52,-2.77);
        box(0.13,0.10,6.05,rmTrim,SWX,3.52,0.2);
        box(0.10,3.55,0.10,rmTrim,3.85,1.775,-2.78);
        box(0.10,3.55,0.10,rmTrim,SWX,1.775,3.15);

        // ── Wall outlet + power strip + cables ──
        box(0.07, 0.11, 0.018, lm(0x202026), 1.05, 0.22, -2.785);
        box(0.022, 0.022, 0.006, lm(0x0a0a0c), 1.05, 0.245, -2.772);
        box(0.022, 0.022, 0.006, lm(0x0a0a0c), 1.05, 0.205, -2.772);
        const stripBody = box(0.34, 0.045, 0.095, lm(0x18181e), 0.42, 0.025, -0.60);
        for (let i = 0; i < 4; i++) box(0.040, 0.012, 0.050, lm(0x060608), 0.30 + i*0.075, 0.050, -0.60);
        box(0.014, 0.010, 0.012, lm(0x100404, 0xff2222, 1.2), 0.56, 0.050, -0.575); // power LED
        const cableMat = lm(0x0a0a0c);
        const cable = (pts, r = 0.0075) => {
            const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
            const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, r, 5), cableMat);
            m.castShadow = true;
            addTarget.add(m);
            return m;
        };
        // Monitor power
        cable([[-0.15, 1.18, -0.34], [-0.10, 0.70, -0.50], [0.15, 0.12, -0.56], [0.34, 0.05, -0.60]]);
        // MacBook charger
        cable([[0.88, 0.79, 0.10], [0.95, 0.50, -0.18], [0.70, 0.08, -0.50], [0.50, 0.05, -0.59]], 0.006);
        // Strip → wall outlet
        cable([[0.58, 0.025, -0.62], [0.80, 0.012, -1.45], [1.00, 0.012, -2.40], [1.05, 0.16, -2.76]]);
        // Lamp cord
        cable([[-1.45, 0.03, 0.28], [-1.10, 0.012, -0.10], [0.10, 0.015, -0.55], [0.28, 0.04, -0.60]], 0.006);

        // ── Posters on the back wall ──
        const posterMesh = (canvas, w, h, x, y, rz = 0) => {
            const tex = new THREE.CanvasTexture(canvas);
            box(w + 0.05, h + 0.05, 0.018, lm(0x0e0e12), x, y, -2.776, 0, 0, rz);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = MAX_ANISO;
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
                new THREE.MeshStandardMaterial({ map: tex, emissive: 0x202028, emissiveIntensity: 0.35, roughness: 0.85 }));
            m.position.set(x, y, -2.764);
            m.rotation.z = rz;
            addTarget.add(m);
        };
        // Poster 1 — synthwave sunset
        const p1 = document.createElement('canvas'); p1.width = 256; p1.height = 340;
        const p1c = p1.getContext('2d');
        const p1g = p1c.createLinearGradient(0, 0, 0, 340);
        p1g.addColorStop(0, '#0d0221'); p1g.addColorStop(0.55, '#3a0b45'); p1g.addColorStop(1, '#0d0221');
        p1c.fillStyle = p1g; p1c.fillRect(0, 0, 256, 340);
        const sunG = p1c.createLinearGradient(0, 60, 0, 210);
        sunG.addColorStop(0, '#ffd23e'); sunG.addColorStop(1, '#ff2079');
        p1c.fillStyle = sunG;
        p1c.beginPath(); p1c.arc(128, 140, 70, 0, Math.PI*2); p1c.fill();
        p1c.fillStyle = '#0d0221';
        for (let i = 0; i < 6; i++) p1c.fillRect(58, 140 + i*12, 140, 4 + i);
        p1c.strokeStyle = '#ff2079'; p1c.lineWidth = 1.5;
        for (let i = 0; i < 7; i++) {
            p1c.beginPath(); p1c.moveTo(128, 215); p1c.lineTo(128 + (i-3)*85, 340); p1c.stroke();
        }
        for (let i = 0; i < 5; i++) {
            p1c.beginPath(); p1c.moveTo(0, 222 + i*i*7); p1c.lineTo(256, 222 + i*i*7); p1c.stroke();
        }
        p1c.fillStyle = '#20e0ff'; p1c.font = 'bold 22px monospace'; p1c.textAlign = 'center';
        p1c.fillText('N I G H T', 128, 42);
        posterMesh(p1, 0.46, 0.61, 1.55, 2.63, 0.015);
        // Poster 2 — terminal print
        const p2 = document.createElement('canvas'); p2.width = 256; p2.height = 300;
        const p2c = p2.getContext('2d');
        p2c.fillStyle = '#0a0e0a'; p2c.fillRect(0, 0, 256, 300);
        p2c.strokeStyle = '#1e3a1e'; p2c.lineWidth = 3; p2c.strokeRect(10, 10, 236, 280);
        p2c.fillStyle = '#46ff6e'; p2c.font = 'bold 26px monospace'; p2c.textAlign = 'left';
        ['EAT', 'SLEEP', 'CODE', 'REPEAT'].forEach((w, i) => p2c.fillText('> ' + w, 28, 78 + i*52));
        p2c.fillStyle = '#2a8f42'; p2c.font = '13px monospace';
        p2c.fillText('while(true){}', 28, 276);
        posterMesh(p2, 0.43, 0.51, 1.55, 1.92, -0.02);

        // ── Rug (large, under desk and chair) ──
        const rugCanvas = document.createElement('canvas');
        rugCanvas.width = 512; rugCanvas.height = 640;
        const rc = rugCanvas.getContext('2d');

        // Base near-black wine
        rc.fillStyle = '#344d50';
        rc.fillRect(0, 0, 512, 640);
        // Outer field
        rc.fillStyle = '#945247';
        rc.fillRect(28, 28, 456, 584);
        // Subdued gold border bands (frame)
        rc.fillStyle = '#c4ae78';
        rc.fillRect(40, 40, 432, 8);
        rc.fillRect(40, 592, 432, 8);
        rc.fillRect(40, 40, 8, 560);
        rc.fillRect(464, 40, 8, 560);
        // Inner darker field (nearly black)
        rc.fillStyle = '#663f40';
        rc.fillRect(60, 60, 392, 520);
        // Inner thin gold line
        rc.strokeStyle = '#bf9e70';
        rc.lineWidth = 2;
        rc.strokeRect(72, 72, 368, 496);

        // Central diamond medallion
        const rCX = 256, rCY = 320;
        rc.strokeStyle = '#d2b988';
        rc.lineWidth = 5;
        rc.beginPath();
        rc.moveTo(rCX, rCY - 200);
        rc.lineTo(rCX + 140, rCY);
        rc.lineTo(rCX, rCY + 200);
        rc.lineTo(rCX - 140, rCY);
        rc.closePath();
        rc.stroke();
        // Inner diamond filled (very dark)
        rc.fillStyle = '#314e50';
        rc.beginPath();
        rc.moveTo(rCX, rCY - 130);
        rc.lineTo(rCX + 90, rCY);
        rc.lineTo(rCX, rCY + 130);
        rc.lineTo(rCX - 90, rCY);
        rc.closePath();
        rc.fill();
        // Inner diamond outline
        rc.strokeStyle = '#bca77f';
        rc.lineWidth = 3;
        rc.stroke();
        // Center medallion
        rc.fillStyle = '#cfb282';
        rc.beginPath(); rc.arc(rCX, rCY, 30, 0, Math.PI * 2); rc.fill();
        rc.fillStyle = '#754c43';
        rc.beginPath(); rc.arc(rCX, rCY, 14, 0, Math.PI * 2); rc.fill();
        rc.fillStyle = '#c1a578';
        rc.beginPath(); rc.arc(rCX, rCY, 5, 0, Math.PI * 2); rc.fill();

        // Corner accent medallions
        [[120,150],[392,150],[120,490],[392,490]].forEach(([x,y]) => {
            rc.fillStyle = '#be9b70';
            rc.beginPath(); rc.arc(x, y, 22, 0, Math.PI * 2); rc.fill();
            rc.fillStyle = '#314e50';
            rc.beginPath(); rc.arc(x, y, 12, 0, Math.PI * 2); rc.fill();
            rc.fillStyle = '#c1a578';
            rc.beginPath(); rc.arc(x, y, 4, 0, Math.PI * 2); rc.fill();
        });

        // Repeating ornaments along inner border
        rc.fillStyle = '#c1a578';
        for (let x = 80; x < 452; x += 20) {
            rc.fillRect(x, 84, 4, 4);
            rc.fillRect(x, 556, 4, 4);
        }
        for (let y = 100; y < 540; y += 20) {
            rc.fillRect(84, y, 4, 4);
            rc.fillRect(428, y, 4, 4);
        }
        // Small diamonds along the edges of medallion
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const dx = rCX + Math.cos(a) * 175;
            const dy = rCY + Math.sin(a) * 175;
            rc.fillStyle = '#bb9770';
            rc.beginPath();
            rc.moveTo(dx, dy - 6); rc.lineTo(dx + 6, dy);
            rc.lineTo(dx, dy + 6); rc.lineTo(dx - 6, dy);
            rc.closePath(); rc.fill();
        }

        // Alternating stepped rosettes on the rug's selvedge.
        for (let i = 0; i < 30; i++) {
            const rosette = (x, y) => {
                rc.fillStyle = i % 2 ? '#e1bd80' : '#d9784d';
                rc.fillRect(x - 7, y - 3, 14, 6);
                rc.fillRect(x - 3, y - 7, 6, 14);
                rc.fillStyle = '#422c37';
                rc.fillRect(x - 2, y - 2, 4, 4);
            };
            for (const x of [14, 498]) rosette(x, 30 + i * 20);
            if (i < 24) for (const y of [14, 626]) rosette(26 + i * 20, y);
        }
        // Fine pile texture over the whole rug so it reads as woven fiber
        rc.globalAlpha = 0.05;
        for (let i = 0; i < 5200; i++) {
            rc.fillStyle = Math.random() < 0.5 ? '#3a2418' : '#000000';
            rc.fillRect(Math.random() * 512, Math.random() * 640, 1.4, 1.4);
        }
        rc.globalAlpha = 0.03;
        for (let y = 0; y < 640; y += 3) { rc.fillStyle = '#000'; rc.fillRect(0, y, 512, 1); }
        rc.globalAlpha = 1;

        const rugTex = new THREE.CanvasTexture(rugCanvas);
        rugTex.colorSpace = THREE.SRGBColorSpace;
        rugTex.anisotropy = MAX_ANISO;
        const rugMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(3.65, 3.85),
            new THREE.MeshStandardMaterial({
                map: rugTex,
                bumpMap: asTex(weaveCv, 26, 32, false), bumpScale: 0.018,
                roughness: 1.0,
            })
        );
        rugMesh.rotation.x = -Math.PI / 2;
        rugMesh.position.set(0, 0.012, 0.45);
        addTarget.add(rugMesh);

        // ── Bookshelf (against back wall, right side) ──
        const BSX = 2.55, BSZ = -2.52, BSW = 1.05, BSH = 2.28, BSD = 0.36;
        const shelfMat = new THREE.MeshStandardMaterial({
            map: asTex(rmOak.map, 0.8, 0.8),
            bumpMap: asTex(rmOak.bump, 0.8, 0.8, false), bumpScale: 0.022,
            roughness: 0.62,
        });
        box(0.028, BSH, BSD, shelfMat, BSX - BSW/2, BSH/2, BSZ);
        box(0.028, BSH, BSD, shelfMat, BSX + BSW/2, BSH/2, BSZ);
        box(BSW + 0.028, 0.032, BSD, shelfMat, BSX, BSH, BSZ);
        box(BSW, BSH, 0.018, lm(0x130d06), BSX, BSH/2, BSZ - BSD/2 + 0.012);
        const bookPalette = [0xb7654f, 0x527f89, 0x6d805a, 0xbfaa72, 0x767087, 0xb37c50, 0x497675, 0x964e5f, 0x758587];
        const rmBookSpines=mkCanvas(512,512),rmBookCtx=rmBookSpines.getContext('2d');
        rmBookCtx.fillStyle='#f4ecd2';rmBookCtx.font='17px monospace';rmBookCtx.textAlign='center';
        ['SYSTEMS','THE FIELD GUIDE','DESIGN','MICHIGAN','NETWORKS','ATLAS','SOUND','PRACTICE'].forEach((title,i)=>{
            rmBookCtx.save();rmBookCtx.translate(i*64+32,256);rmBookCtx.rotate(-Math.PI/2);rmBookCtx.fillText(title,0,0);
            rmBookCtx.fillRect(-200,-20,3,40);rmBookCtx.fillRect(190,-20,3,40);rmBookCtx.restore();
        });
        const rmSpineTex=asTex(rmBookSpines);
        [0.07, 0.60, 1.13, 1.66].forEach((sy, si) => {
            box(BSW, 0.026, BSD, shelfMat, BSX, sy, BSZ);
            let bx = BSX - BSW/2 + 0.045;
            while (bx < BSX + BSW/2 - 0.07) {
                if (Math.random() < 0.13) { bx += 0.045; continue; }  // gaps
                const bw = 0.022 + Math.random()*0.030;
                const bh = 0.19 + Math.random()*0.14;
                const lean = Math.random() < 0.10 ? 0.10 : 0;
                box(bw, bh, 0.185 + Math.random()*0.05,
                    lm(bookPalette[(Math.random()*bookPalette.length)|0]),
                    bx + bw/2, sy + 0.014 + bh/2, BSZ + 0.012, 0, 0, lean);
                const spineGeo=new THREE.PlaneGeometry(bw*0.82,bh*0.91),spineUV=spineGeo.attributes.uv;
                const title=rmRand()*8|0;
                for(let uv=0;uv<spineUV.count;uv++) spineUV.setX(uv,(spineUV.getX(uv)+title)/8);
                const spine=new THREE.Mesh(spineGeo,new THREE.MeshStandardMaterial({map:rmSpineTex,transparent:true,opacity:0.7,depthWrite:false,roughness:1}));
                spine.position.set(bx+bw/2,sy+0.014+bh/2,BSZ+0.137);spine.rotation.z=lean;roomGroup.add(spine);
                bx += bw + 0.005;
            }
            // A flat stacked book or two on some shelves
            if (si % 2 === 0) {
                box(0.16, 0.024, 0.21, lm(bookPalette[(Math.random()*bookPalette.length)|0]),
                    BSX + BSW/2 - 0.14, sy + 0.026, BSZ + 0.01, 0, 0.12, 0);
            }
        });
        // Trailing plant on top of shelf
        box(0.085, 0.075, 0.085, lm(0x803a28), BSX - 0.25, BSH + 0.055, BSZ);
        box(0.07, 0.012, 0.07, lm(0x14100a), BSX - 0.25, BSH + 0.092, BSZ);
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            box(0.035, 0.022, 0.085, lm(i % 2 ? 0x1d4a26 : 0x163a1e),
                BSX - 0.25 + Math.sin(a)*0.05, BSH + 0.10 + Math.random()*0.02, BSZ + Math.cos(a)*0.05,
                0.35, a, 0);
        }
        // One vine hanging down the side
        for (let i = 0; i < 4; i++) {
            box(0.030, 0.055, 0.018, lm(0x1a4222), BSX - 0.33, BSH + 0.02 - i*0.075, BSZ + 0.06, 0.2, 0.3*i, 0.15);
        }

        // ── Floor plant (snake plant, corner) ──
        const FPX = -2.45, FPZ = -2.25;
        const potMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.24, 10), lm(0x6e3424));
        potMesh.position.set(FPX, 0.12, FPZ);
        potMesh.castShadow = potMesh.receiveShadow = true;
        addTarget.add(potMesh);
        const soilMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 10), lm(0x100b06));
        soilMesh.position.set(FPX, 0.235, FPZ);
        addTarget.add(soilMesh);
        for (let i = 0; i < 11; i++) {
            const a = Math.random() * Math.PI * 2, r = Math.random() * 0.07;
            const lh = 0.45 + Math.random() * 0.45;
            box(0.045, lh, 0.014, lm(i % 3 === 0 ? 0x2a5530 : 0x1c4024),
                FPX + Math.sin(a)*r, 0.23 + lh/2, FPZ + Math.cos(a)*r,
                (Math.random()-0.5)*0.22, a, (Math.random()-0.5)*0.22);
        }

        // ── Trash bin + crumpled paper ──
        const binMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.115, 0.095, 0.27, 12, 1, true), lm(0x20242a));
        binMesh.material.side = THREE.DoubleSide;
        binMesh.position.set(1.38, 0.135, 0.42);
        binMesh.castShadow = binMesh.receiveShadow = true;
        addTarget.add(binMesh);
        const binBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.012, 12), lm(0x181c20));
        binBottom.position.set(1.38, 0.01, 0.42);
        addTarget.add(binBottom);
        const paperMat = lm(0xc9c4b4);
        [[1.38, 0.24, 0.40], [1.34, 0.22, 0.46], [1.58, 0.028, 0.30], [1.22, 0.028, 0.62]].forEach(([px, py, pz], i) => {
            const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(0.030 + (i%2)*0.006, 0), paperMat);
            ball.position.set(px, py, pz);
            ball.rotation.set(i, i*1.7, i*0.6);
            ball.castShadow = true;
            addTarget.add(ball);
        });

        // ── Dog Bed ──
        const BEDX = -1.75, BEDZ = 1.55;
        const bedBaseMat = lm(0x281a14);
        const bedRimMat  = lm(0x3a2820);
        const bedCushMat = lm(0x4a3024);
        // Base
        box(0.62, 0.05, 0.74, bedBaseMat, BEDX, 0.027, BEDZ);
        // Raised rim (4 sides — looks like a pillow border)
        box(0.62, 0.07, 0.10, bedRimMat, BEDX,        0.075, BEDZ - 0.32);
        box(0.62, 0.07, 0.10, bedRimMat, BEDX,        0.075, BEDZ + 0.32);
        box(0.10, 0.07, 0.58, bedRimMat, BEDX - 0.26, 0.075, BEDZ);
        box(0.10, 0.07, 0.58, bedRimMat, BEDX + 0.26, 0.075, BEDZ);
        // Inner cushion (sunken middle)
        box(0.44, 0.025, 0.54, bedCushMat, BEDX, 0.065, BEDZ);
        // One shared hit, since every world puts his bed on this same spot.
        // The north pole walk ignores it — a click there is for jumping.
        const bedHit = new THREE.Mesh(
            new THREE.BoxGeometry(0.66, 0.22, 0.78),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        bedHit.position.set(BEDX, 0.09, BEDZ);
        scene.add(bedHit);

        // Room-only furnishing helpers keep the shared desk and character intact.
        const rmCylinder = (rt,rb,h,mat,x,y,z,segments=24) => {
            const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),mat);
            mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;roomGroup.add(mesh);return mesh;
        };
        const rmTube = (points,r,mat) => {
            const mesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,r,6,false),mat);
            mesh.castShadow=true;roomGroup.add(mesh);return mesh;
        };
        const rmRound = (x,y,z,sx,sy,sz,mat) => {
            const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),mat);
            mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=mesh.receiveShadow=true;roomGroup.add(mesh);return mesh;
        };
        const rmLinen=new THREE.MeshStandardMaterial({color:0x537b75,bumpMap:asTex(weaveCv,6,12,false),bumpScale:0.012,roughness:1,side:THREE.DoubleSide});
        const rmCurtains=[];
        for(const side of [-1,1]) {
            const geo=new THREE.PlaneGeometry(0.40,2.42,24,32),pos=geo.attributes.position;
            for(let i=0;i<pos.count;i++) {
                const u=pos.getX(i)+0.20,v=(pos.getY(i)+1.21)/2.42;
                pos.setZ(i,Math.sin(u*92)*0.044*(0.6+v*0.4));
                pos.setY(i,pos.getY(i)+Math.sin(u*65)*0.012*(1-v));
            }
            geo.computeVertexNormals();
            const curtain=new THREE.Mesh(geo,rmLinen);curtain.rotation.y=Math.PI/2;
            curtain.position.set(SWX+0.15,1.64,WIN.zc+side*0.94);curtain.castShadow=curtain.receiveShadow=true;
            roomGroup.add(curtain);rmCurtains.push(curtain);
            for(let k=0;k<6;k++) {
                const ring=new THREE.Mesh(new THREE.TorusGeometry(0.028,0.006,6,12),rmBrass);
                ring.rotation.y=Math.PI/2;ring.position.set(SWX+0.15,2.875,WIN.zc+side*0.94+(k-2.5)*0.065);roomGroup.add(ring);
            }
        }
        const curtainRod=rmCylinder(0.017,0.017,2.6,rmBrass,SWX+0.15,2.87,WIN.zc);
        curtainRod.rotation.x=Math.PI/2;
        for(const side of [-1,1]) rmRound(SWX+0.15,2.87,WIN.zc+side*1.33,0.034,0.034,0.034,rmBrass);

        // Beaded rain on the glass; the city stays visible between the trails.
        const rmRainCv=mkCanvas(256,512),rmRainCtx=rmRainCv.getContext('2d');
        for(let i=0;i<110;i++) {
            const x=rmRand()*256,y=rmRand()*512;
            rmRainCtx.strokeStyle=`rgba(185,219,230,${0.07+rmRand()*0.18})`;rmRainCtx.lineWidth=0.7+rmRand()*1.2;
            rmRainCtx.beginPath();rmRainCtx.moveTo(x,y);rmRainCtx.bezierCurveTo(x-1,y+10,x+3,y+24,x+1,y+35+rmRand()*40);rmRainCtx.stroke();
            rmRainCtx.fillStyle='rgba(214,235,243,0.4)';rmRainCtx.beginPath();rmRainCtx.ellipse(x,y,1.1,2.4,0,0,Math.PI*2);rmRainCtx.fill();
        }
        const rmRainTex=asTex(rmRainCv);
        const rmRain=new THREE.Mesh(new THREE.PlaneGeometry(WIN.w,WIN.y1-WIN.y0),new THREE.MeshBasicMaterial({map:rmRainTex,transparent:true,opacity:0.75,depthWrite:false}));
        rmRain.rotation.y=Math.PI/2;rmRain.position.set(SWX+0.045,1.8,WIN.zc);roomGroup.add(rmRain);
        const rmRadiator=lm(0xb6beb4,0,0,0.58,0.22);
        for(let i=0;i<14;i++) {
            const z=WIN.zc-0.59+i*0.091;
            box(0.16,0.46,0.054,rmRadiator,SWX+0.19,0.4,z);
            rmRound(SWX+0.19,0.64,z,0.075,0.025,0.027,rmRadiator);
        }
        [0.23,0.59].forEach(y=>rmTube([[SWX+0.19,y,WIN.zc-0.69],[SWX+0.19,y,WIN.zc+0.69]],0.019,rmRadiator));
        rmTube([[SWX+0.18,0.58,WIN.zc+0.73],[SWX+0.34,0.58,WIN.zc+0.73],[SWX+0.34,0.05,WIN.zc+0.73]],0.017,rmBrass);

        // A freshwater print balances the neon installation on the adjacent wall.
        const rmPrintCv=mkCanvas(512,768),rmPrintCtx=rmPrintCv.getContext('2d');
        rmPrintCtx.fillStyle='#d5d0b7';rmPrintCtx.fillRect(0,0,512,768);
        rmPrintCtx.fillStyle='#79958c';rmPrintCtx.fillRect(32,32,448,572);
        rmPrintCtx.fillStyle='#c2c4a6';rmPrintCtx.beginPath();rmPrintCtx.arc(354,160,63,0,Math.PI*2);rmPrintCtx.fill();
        for(let layer=0;layer<5;layer++) {
            rmPrintCtx.fillStyle=['#99aea0','#78948a','#557c75','#35655f','#204d49'][layer];
            rmPrintCtx.beginPath();rmPrintCtx.moveTo(32,604);
            for(let x=32;x<=480;x+=4)rmPrintCtx.lineTo(x,280+layer*51+Math.sin(x*0.009+layer*1.6)*55+Math.sin(x*0.025+layer)*18);
            rmPrintCtx.lineTo(480,604);rmPrintCtx.closePath();rmPrintCtx.fill();
        }
        for(let i=0;i<45;i++) {
            const y=382+i*4.7,x=220+Math.sin(i*0.2)*38;
            rmPrintCtx.strokeStyle='rgba(196,211,191,0.4)';rmPrintCtx.lineWidth=1.1;
            rmPrintCtx.beginPath();rmPrintCtx.moveTo(x,y);rmPrintCtx.lineTo(x+55+rmRand()*90,y);rmPrintCtx.stroke();
        }
        for(let i=0;i<11;i++) {
            const x=48+i*18,y=460+Math.sin(i*0.9)*22,h=80+rmRand()*90;
            rmPrintCtx.fillStyle='#233f39';rmPrintCtx.fillRect(x-2,y-h,4,h+50);
            for(let j=0;j<7;j++){const yy=y-h+j*h/7,w=8+j*2;rmPrintCtx.beginPath();rmPrintCtx.moveTo(x,yy-22);rmPrintCtx.lineTo(x-w,yy+18);rmPrintCtx.lineTo(x+w,yy+18);rmPrintCtx.fill();}
        }
        rmPrintCtx.fillStyle='#304b46';rmPrintCtx.font='36px Georgia';rmPrintCtx.fillText('MICHIGAN',34,668);
        rmPrintCtx.font='15px monospace';rmPrintCtx.fillText('FRESHWATER STUDIES / 01',36,704);
        box(0.045,1.27,0.91,rmWood,SWX+0.065,2.18,1.68);
        const rmPrint=new THREE.Mesh(new THREE.PlaneGeometry(0.83,1.19),new THREE.MeshStandardMaterial({map:asTex(rmPrintCv),roughness:0.88}));
        rmPrint.rotation.y=Math.PI/2;rmPrint.position.set(SWX+0.091,2.18,1.68);roomGroup.add(rmPrint);

        // Low cabinet: recessed green fronts, oak slats and small brass pulls.
        box(2.75,0.51,0.47,rmWood,-0.5,0.46,-2.40);
        box(2.83,0.055,0.53,rmWood,-0.5,0.744,-2.40);
        for(const x of [-1.70,0.70]) for(const z of [-2.56,-2.22]) rmCylinder(0.025,0.019,0.21,rmBrass,x,0.115,z);
        for(const x of [-1.39,-0.50,0.39]) {
            box(0.83,0.44,0.028,rmTrim,x,0.46,-2.147);
            for(let i=0;i<11;i++) box(0.032,0.40,0.021,rmWood,x-0.36+i*0.072,0.46,-2.122);
            box(0.19,0.014,0.025,rmBrass,x,0.58,-2.095);
        }
        const rmTurntable=box(0.67,0.082,0.40,rmWood,-1.20,0.814,-2.37);
        box(0.63,0.01,0.36,rmIron,-1.20,0.861,-2.37);
        const rmRecord=new THREE.Group();rmRecord.position.set(-1.30,0.877,-2.37);roomGroup.add(rmRecord);
        const rmVinylCv=mkCanvas(512,512),rmVinylCtx=rmVinylCv.getContext('2d');
        rmVinylCtx.fillStyle='#181d1e';rmVinylCtx.fillRect(0,0,512,512);
        for(let r=65;r<252;r+=2.2){rmVinylCtx.strokeStyle=r%4<2?'#333d3d':'#202727';rmVinylCtx.lineWidth=0.65;rmVinylCtx.beginPath();rmVinylCtx.arc(256,256,r,0,Math.PI*2);rmVinylCtx.stroke();}
        rmVinylCtx.fillStyle='#bc734d';rmVinylCtx.beginPath();rmVinylCtx.arc(256,256,65,0,Math.PI*2);rmVinylCtx.fill();
        rmVinylCtx.fillStyle='#f0dfb6';rmVinylCtx.font='bold 16px sans-serif';rmVinylCtx.textAlign='center';rmVinylCtx.fillText('AFTER HOURS',256,240);rmVinylCtx.fillText('SIDE A',256,286);
        const rmDisc=new THREE.Mesh(new THREE.CircleGeometry(0.153,64),new THREE.MeshStandardMaterial({map:asTex(rmVinylCv),roughness:0.3,metalness:0.25}));
        rmDisc.rotation.x=-Math.PI/2;rmRecord.add(rmDisc);
        rmCylinder(0.008,0.008,0.018,rmBrass,-1.30,0.887,-2.37);
        const rmTonearm=new THREE.Group();rmTonearm.position.set(-0.965,0.889,-2.48);roomGroup.add(rmTonearm);
        const rmArm=new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.006,0.26,8),rmBrass);
        rmArm.rotation.x=Math.PI/2;rmArm.position.set(-0.035,0.01,0.105);rmTonearm.add(rmArm);
        const rmCartridge=new THREE.Mesh(new THREE.BoxGeometry(0.029,0.016,0.04),rmIron);rmCartridge.position.set(-0.035,0.004,0.24);rmTonearm.add(rmCartridge);
        const rmRecordLED=box(0.012,0.006,0.012,lm(0x88652e,0xffbb66,0.65),-0.937,0.877,-2.235);
        let rmRecordPlaying=true,rmRecordSpeed=1,rmNextChord=0,rmChordIndex=0;
        // A sleeve and a small amplifier make the turntable read at room scale.
        const rmSleeveCv=mkCanvas(384,384),rmSleeveCtx=rmSleeveCv.getContext('2d');
        rmSleeveCtx.fillStyle='#c5c0a5';rmSleeveCtx.fillRect(0,0,384,384);
        rmSleeveCtx.fillStyle='#294c50';rmSleeveCtx.fillRect(24,100,336,258);
        for(let i=0;i<12;i++){rmSleeveCtx.strokeStyle=`rgba(170,201,184,${0.15+i*0.025})`;rmSleeveCtx.lineWidth=3;rmSleeveCtx.beginPath();for(let x=24;x<360;x+=3){const y=180+i*11+Math.sin(x*0.021+i*0.4)*26;x===24?rmSleeveCtx.moveTo(x,y):rmSleeveCtx.lineTo(x,y);}rmSleeveCtx.stroke();}
        rmSleeveCtx.fillStyle='#aa6e50';rmSleeveCtx.beginPath();rmSleeveCtx.arc(273,165,34,0,Math.PI*2);rmSleeveCtx.fill();
        rmSleeveCtx.fillStyle='#283e3d';rmSleeveCtx.font='bold 27px sans-serif';rmSleeveCtx.fillText('AFTER HOURS',24,48);
        rmSleeveCtx.font='13px monospace';rmSleeveCtx.fillText('FIELD RECORDINGS / VOL. 01',24,76);
        const rmSleeve=new THREE.Mesh(new THREE.BoxGeometry(0.38,0.38,0.018),new THREE.MeshStandardMaterial({map:asTex(rmSleeveCv),roughness:0.94}));
        rmSleeve.position.set(-1.57,0.967,-2.65);rmSleeve.rotation.x=-0.11;roomGroup.add(rmSleeve);
        box(0.45,0.13,0.27,rmIron,-0.48,0.843,-2.40);
        box(0.43,0.10,0.009,lm(0xa9b1a7,0,0,0.38,0.7),-0.48,0.845,-2.26);
        for(let i=0;i<4;i++){const knob=rmCylinder(i===0?0.024:0.012,i===0?0.024:0.012,0.014,rmBrass,-0.61+i*0.085,0.847,-2.245,12);knob.rotation.x=Math.PI/2;}

        // Glazed ceramics, branching plants and a little room-scale shelf lighting.
        const rmLeafMat=new THREE.MeshStandardMaterial({color:0x447a51,roughness:0.85,side:THREE.DoubleSide});
        const rmLeafGeo=new THREE.SphereGeometry(1,12,8);
        const rmPlant=(x,y,z,s,glaze=0x587d79)=>{
            const ceramic=lm(glaze,0,0,0.34);
            rmCylinder(0.115*s,0.085*s,0.18*s,ceramic,x,y+0.09*s,z);
            rmCylinder(0.119*s,0.119*s,0.016*s,ceramic,x,y+0.18*s,z);
            rmCylinder(0.103*s,0.103*s,0.008*s,lm(0x363a2d),x,y+0.181*s,z);
            for(let i=0;i<9;i++) {
                const a=i*2.399,h=(0.23+rmRand()*0.34)*s,r=(0.09+rmRand()*0.12)*s;
                const end=[x+Math.cos(a)*r,y+0.17*s+h,z+Math.sin(a)*r];
                rmTube([[x,y+0.18*s,z],[x+Math.cos(a)*r*0.4,y+0.17*s+h*0.7,z+Math.sin(a)*r*0.4],end],0.005*s,rmLeafMat);
                const leaf=new THREE.Mesh(rmLeafGeo,rmLeafMat);leaf.position.set(...end);leaf.scale.set(0.05*s,0.018*s,0.12*s);leaf.rotation.set(-0.4,a,0.3);roomGroup.add(leaf);
                const vein=new THREE.Mesh(new THREE.BoxGeometry(0.003*s,0.002*s,0.2*s),lm(0x89a377));vein.position.copy(leaf.position);vein.position.y+=0.017*s;vein.rotation.copy(leaf.rotation);roomGroup.add(vein);
            }
        };
        rmPlant(0.58,0.774,-2.38,0.7,0xb67957);
        rmPlant(SWX+0.10,0.978,-1.19,0.52,0x7e9392);
        rmPlant(3.20,0,-1.90,1.65,0xc6c0a9);
        const rmShelfGlow=new THREE.PointLight(0xffd6a0,1.8,2.5,2);rmShelfGlow.position.set(BSX,1.75,-2.14);roomGroup.add(rmShelfGlow);
        [0.57,1.10,1.63,2.25].forEach(y=>box(BSW-0.07,0.007,0.012,lm(0xa58d5f,0xffd49a,0.6),BSX,y,-2.335));
        // A round clock has actual hands, driven by the local time.
        const rmClockCv=mkCanvas(256,256),rmClockCtx=rmClockCv.getContext('2d');
        rmClockCtx.fillStyle='#d7d7c5';rmClockCtx.fillRect(0,0,256,256);
        for(let i=0;i<60;i++){const a=i*Math.PI/30;rmClockCtx.strokeStyle='#314c48';rmClockCtx.lineWidth=i%5?1:4;rmClockCtx.beginPath();rmClockCtx.moveTo(128+Math.sin(a)*(i%5?111:102),128-Math.cos(a)*(i%5?111:102));rmClockCtx.lineTo(128+Math.sin(a)*118,128-Math.cos(a)*118);rmClockCtx.stroke();}
        const rmClock=new THREE.Mesh(new THREE.CircleGeometry(0.24,48),new THREE.MeshStandardMaterial({map:asTex(rmClockCv),roughness:0.85}));
        rmClock.position.set(3.42,2.89,-2.74);roomGroup.add(rmClock);
        const rmClockRim=new THREE.Mesh(new THREE.TorusGeometry(0.25,0.019,8,48),rmBrass);rmClockRim.position.copy(rmClock.position);roomGroup.add(rmClockRim);
        const rmClockHands=[];
        [[0.12,0.014,rmIron],[0.18,0.009,rmIron],[0.19,0.004,lm(0xb3654c)]].forEach(([len,width,mat],i)=>{
            const pivot=new THREE.Group();pivot.position.set(3.42,2.89,-2.721+i*0.003);roomGroup.add(pivot);
            const hand=new THREE.Mesh(new THREE.BoxGeometry(width,len,0.004),mat);hand.position.y=len*0.4;pivot.add(hand);rmClockHands.push(pivot);
        });

        // Tufted reading chair at the open side of the room.
        const rmChairFabric=new THREE.MeshStandardMaterial({color:0xa36c57,bumpMap:asTex(weaveCv,12,12,false),bumpScale:0.016,roughness:0.95});
        const rmChair=new THREE.Group();rmChair.position.set(2.58,0,0.68);rmChair.rotation.y=-0.40;roomGroup.add(rmChair);
        const rmChairBox=(w,h,d,mat,x,y,z,rx=0)=>{
            const soft=mat===rmChairFabric || mat===rmLinen;
            const geo=soft?new RoundedBoxGeometry(w,h,d,3,Math.min(w,h,d)*0.27):new THREE.BoxGeometry(w,h,d);
            const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.x=rx;m.castShadow=m.receiveShadow=true;rmChair.add(m);return m;
        };
        for(const x of [-0.30,0.30]) for(const z of [-0.29,0.29]) rmChairBox(0.035,0.25,0.035,rmWood,x,0.13,z);
        rmChairBox(0.72,0.17,0.68,rmChairFabric,0,0.34,0);
        rmChairBox(0.62,0.12,0.58,rmChairFabric,0,0.46,0.02);
        rmChairBox(0.72,0.54,0.13,rmChairFabric,0,0.68,-0.31,-0.12);
        for(const x of [-0.37,0.37]) rmChairBox(0.12,0.24,0.64,rmChairFabric,x,0.57,0);
        rmChairBox(0.30,0.28,0.09,rmLinen,0.12,0.64,-0.16,-0.22);
        const rmButtonMat=lm(0x805142);
        for(const x of [-0.16,0.16]) {
            const button=new THREE.Mesh(new THREE.SphereGeometry(0.016,10,6),rmButtonMat);button.scale.z=0.4;button.position.set(x,0.74,-0.235);rmChair.add(button);
        }
        // Folded throw with contrasting stitched bands over one arm.
        rmChairBox(0.19,0.022,0.46,rmLinen,-0.37,0.704,0.01);
        rmChairBox(0.025,0.35,0.45,rmLinen,-0.438,0.525,0.01);
        for(let i=0;i<7;i++) rmChairBox(0.022,0.36,0.003,lm(0xb5c0a8),-0.453,0.52,-0.18+i*0.062);
        rmCylinder(0.22,0.23,0.035,rmWood,1.81,0.46,1.10);
        rmCylinder(0.022,0.032,0.43,rmBrass,1.81,0.225,1.10);
        rmCylinder(0.15,0.17,0.022,rmIron,1.81,0.012,1.10);
        box(0.17,0.025,0.23,lm(0x497b7d),1.80,0.491,1.10,0,0.25);
        box(0.16,0.015,0.21,lm(0xc5c5ac),1.80,0.509,1.10,0,0.25);

        // Rug fringe and stitched dog bedding reward a closer look.
        const rmThread=lm(0xb9ae8f,0,0,1);
        const rmFringe=new THREE.InstancedMesh(new THREE.BoxGeometry(0.012,0.006,0.07),rmThread,130),rmFringePose=new THREE.Object3D();
        let rmFringeIndex=0;
        for(let i=0;i<65;i++) for(const side of [-1,1]) {
            rmFringePose.position.set(-1.75+i*0.055,0.014,0.45+side*1.96);rmFringePose.rotation.y=(rmRand()-0.5)*0.25;
            rmFringePose.updateMatrix();rmFringe.setMatrixAt(rmFringeIndex++,rmFringePose.matrix);
        }
        roomGroup.add(rmFringe);
        bedBaseMat.color.setHex(0x3a5957);bedRimMat.color.setHex(0x53736c);bedCushMat.color.setHex(0xa6a789);
        bedCushMat.bumpMap=asTex(weaveCv,5,5,false);bedCushMat.bumpScale=0.018;
        for(let i=0;i<14;i++) for(const side of [-1,1]) box(0.014,0.003,0.009,rmThread,BEDX-0.25+i*0.038,0.112,BEDZ+side*0.32);
        const rmBowlMat=lm(0xa9b8b4,0,0,0.25,0.65);
        rmCylinder(0.095,0.11,0.055,rmBowlMat,-2.30,0.035,1.28);
        rmCylinder(0.083,0.083,0.004,lm(0x4f777a,0,0,0.12,0.25),-2.30,0.066,1.28);
        const rmLeashMat=lm(0xb26c45,0,0,0.85);
        rmTube([[-2.76,1.15,1.66],[-2.70,0.74,1.72],[-2.69,0.52,1.60],[-2.73,0.72,1.57],[-2.76,1.15,1.66]],0.010,rmLeashMat);
        box(0.035,0.05,0.06,rmBrass,-2.77,1.16,1.66);

        // A used guitar on a stand, beside the reading chair.
        // Clicking it strums a chord and Clark comes over to sit.
        const rmGuitar = new THREE.Group();
        rmGuitar.position.set(1.95, 0, 0.18);
        rmGuitar.rotation.y = 0.55;
        roomGroup.add(rmGuitar);
        const rmGuitarSpot = [1.42, 0.48];
        const gBodyMat = new THREE.MeshStandardMaterial({ color: 0xd4894a, roughness: 0.48, metalness: 0.04 });
        const gNeckMat = new THREE.MeshStandardMaterial({ color: 0x4a301c, roughness: 0.62 });
        const gBoardMat = new THREE.MeshStandardMaterial({ color: 0x24160e, roughness: 0.5 });
        const gStringMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d6, roughness: 0.25, metalness: 0.75 });
        const gDark = new THREE.MeshStandardMaterial({ color: 0x120e0c, roughness: 0.35 });
        const gIvory = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.42 });
        const gPart = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, y, z);
            m.rotation.set(rx, ry, rz);
            m.castShadow = m.receiveShadow = true;
            parent.add(m);
            return m;
        };
        // A-frame stand: the body sits in the cradle, the neck leans back.
        gPart(rmGuitar, new THREE.CylinderGeometry(0.007, 0.008, 0.52, 8), rmIron, -0.09, 0.24, -0.04, 0.15, 0, 0.22);
        gPart(rmGuitar, new THREE.CylinderGeometry(0.007, 0.008, 0.52, 8), rmIron, 0.09, 0.24, -0.04, 0.15, 0, -0.22);
        gPart(rmGuitar, new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), rmIron, 0, 0.32, -0.02, 0, 0, Math.PI / 2);
        gPart(rmGuitar, new THREE.CylinderGeometry(0.006, 0.007, 0.34, 6), rmIron, 0, 0.14, 0.1, 1.05);
        gPart(rmGuitar, new THREE.BoxGeometry(0.09, 0.012, 0.018), rmIron, 0, 0.62, -0.1);
        const gInst = new THREE.Group();
        gInst.position.set(0, 0.46, 0.02);
        gInst.rotation.x = -0.72;
        rmGuitar.add(gInst);
        const gOutline = new THREE.Shape();
        gOutline.moveTo(0, -0.19);
        gOutline.bezierCurveTo(0.13, -0.19, 0.185, -0.11, 0.165, -0.03);
        gOutline.bezierCurveTo(0.15, 0.02, 0.075, 0.03, 0.07, 0.055);
        gOutline.bezierCurveTo(0.065, 0.085, 0.13, 0.1, 0.115, 0.15);
        gOutline.bezierCurveTo(0.1, 0.185, 0.045, 0.2, 0, 0.205);
        gOutline.bezierCurveTo(-0.045, 0.2, -0.1, 0.185, -0.115, 0.15);
        gOutline.bezierCurveTo(-0.13, 0.1, -0.065, 0.085, -0.07, 0.055);
        gOutline.bezierCurveTo(-0.075, 0.03, -0.15, 0.02, -0.165, -0.03);
        gOutline.bezierCurveTo(-0.185, -0.11, -0.13, -0.19, 0, -0.19);
        const gBodyGeo = new THREE.ExtrudeGeometry(gOutline, {
            depth: 0.04, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10,
        });
        gBodyGeo.translate(0, 0, -0.02);
        const gBodyMesh = gPart(gInst, gBodyGeo, gBodyMat, 0, 0, 0);
        gBodyMesh.scale.set(1.2, 1.15, 1);
        gPart(gInst, new THREE.CylinderGeometry(0.038, 0.038, 0.006, 24), gDark, 0, -0.02, 0.03, Math.PI / 2);
        gPart(gInst, new THREE.TorusGeometry(0.04, 0.0035, 6, 24), gIvory, 0, -0.02, 0.032);
        gPart(gInst, new THREE.BoxGeometry(0.07, 0.014, 0.012), gIvory, 0, -0.1, 0.03);
        gPart(gInst, new THREE.BoxGeometry(0.034, 0.36, 0.016), gNeckMat, 0, 0.36, 0);
        gPart(gInst, new THREE.BoxGeometry(0.03, 0.32, 0.006), gBoardMat, 0, 0.35, 0.01);
        for (let i = 0; i < 5; i++) gPart(gInst, new THREE.BoxGeometry(0.03, 0.003, 0.003), gIvory, 0, 0.22 + i * 0.06, 0.014);
        const gHead = gPart(gInst, new THREE.BoxGeometry(0.058, 0.08, 0.012), gNeckMat, 0, 0.56, -0.012, -0.55);
        gHead.castShadow = true;
        for (let i = 0; i < 3; i++) {
            gPart(gInst, new THREE.CylinderGeometry(0.005, 0.005, 0.02, 6), rmBrass, -0.034, 0.53 + i * 0.022, -0.01, 0, 0, Math.PI / 2);
            gPart(gInst, new THREE.CylinderGeometry(0.005, 0.005, 0.02, 6), rmBrass, 0.034, 0.53 + i * 0.022, -0.01, 0, 0, Math.PI / 2);
        }
        const rmGuitarStrings = [];
        for (let i = 0; i < 6; i++) {
            const x = -0.011 + i * 0.0044;
            const s = gPart(gInst, new THREE.BoxGeometry(0.0016, 0.52, 0.0012), gStringMat, x, 0.16, 0.038);
            s.userData.homeX = x;
            rmGuitarStrings.push(s);
        }
        const gTagCv = mkCanvas(128, 64);
        {
            const tg = gTagCv.getContext('2d');
            tg.fillStyle = '#ead7ae';
            tg.fillRect(0, 0, 128, 64);
            tg.strokeStyle = '#8a6230';
            tg.lineWidth = 4;
            tg.strokeRect(3, 3, 122, 58);
            tg.fillStyle = '#3a2814';
            tg.font = 'bold 22px sans-serif';
            tg.textAlign = 'center';
            tg.fillText('AS IS', 64, 40);
        }
        const gTagMat = new THREE.MeshStandardMaterial({ map: asTex(gTagCv), roughness: 0.9, side: THREE.DoubleSide });
        const gTag = gPart(gInst, new THREE.PlaneGeometry(0.075, 0.038), gTagMat, 0.07, 0.5, 0.01);
        gTag.rotation.z = -0.4;
        gPart(gInst, new THREE.BoxGeometry(0.002, 0.045, 0.002), rmIron, 0.04, 0.53, 0);
        const gHit = gPart(gInst, new THREE.BoxGeometry(0.4, 0.85, 0.14), new THREE.MeshBasicMaterial({
            transparent: true, opacity: 0, depthWrite: false, colorWrite: false,
        }), 0, 0.16, 0);
        gHit.castShadow = gHit.receiveShadow = false;
        const rmChordCv = mkCanvas(256, 80);
        const rmChordCtx = rmChordCv.getContext('2d');
        const rmChordTex = new THREE.CanvasTexture(rmChordCv);
        const rmChordSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: rmChordTex, transparent: true, opacity: 0, depthWrite: false }));
        rmChordSprite.scale.set(0.7, 0.22, 1);
        rmChordSprite.position.set(0.08, 0.86, 0.12);
        rmChordSprite.visible = false;
        rmGuitar.add(rmChordSprite);
        const paintChord = name => {
            rmChordCtx.clearRect(0, 0, 256, 80);
            rmChordCtx.textAlign = 'center';
            rmChordCtx.font = 'bold 42px sans-serif';
            rmChordCtx.lineWidth = 8;
            rmChordCtx.strokeStyle = 'rgba(10,10,14,0.85)';
            rmChordCtx.strokeText(name, 128, 54);
            rmChordCtx.fillStyle = '#ffe8b0';
            rmChordCtx.fillText(name, 128, 54);
            rmChordTex.needsUpdate = true;
        };
        let rmGuitarChord = 0, rmStrumUntil = -10, rmGuitarLabelUntil = -10;
        const RM_GUITAR_CHORDS = [
            { name: 'G', notes: [196.00, 246.94, 293.66, 392.00] },
            { name: 'D', notes: [146.83, 220.00, 293.66, 369.99] },
            { name: 'Em', notes: [164.81, 196.00, 246.94, 329.63] },
            { name: 'C', notes: [130.81, 196.00, 261.63, 329.63] },
            { name: 'A', notes: [220.00, 277.18, 329.63, 440.00] },
        ];

        // A string of bulbs from the left wall, over the desk, to the back wall.
        // Clicking walks the room through warm, cool, and out.
        const rmLightKnots = [
            new THREE.Vector3(-2.74, 2.48, 1.15),
            new THREE.Vector3(-1.70, 2.16, 0.38),
            new THREE.Vector3(-0.40, 2.02, -0.02),
            new THREE.Vector3(0.85, 2.06, -0.52),
            new THREE.Vector3(1.75, 2.28, -1.42),
            new THREE.Vector3(2.48, 2.58, -2.52),
        ];
        const rmLightCurve = new THREE.CatmullRomCurve3(rmLightKnots);
        const RM_LIGHT_N = 12;
        const rmLightPts = [];
        for (let i = 0; i < RM_LIGHT_N; i++) {
            const p = rmLightCurve.getPoint(i / (RM_LIGHT_N - 1));
            rmLightPts.push([p.x, p.y, p.z]);
        }
        const rmLightWire = rmTube(rmLightPts, 0.0045, rmIron);
        rmLightWire.castShadow = false;
        const rmBulbGeo = new THREE.SphereGeometry(0.036, 14, 10);
        const rmCapGeo = new THREE.CylinderGeometry(0.011, 0.014, 0.022, 8);
        const rmBulbMats = [];
        const rmLightPhases = [];
        const rmBulbs = [];
        rmLightPts.forEach((p, i) => {
            const mat = new THREE.MeshStandardMaterial({
                color: 0x1a1410, emissive: 0xffb15a, emissiveIntensity: 2.2, roughness: 0.28,
            });
            rmBulbMats.push(mat);
            rmLightPhases.push(i * 0.85);
            const bulb = new THREE.Mesh(rmBulbGeo, mat);
            bulb.position.set(p[0], p[1], p[2]);
            bulb.castShadow = bulb.receiveShadow = false;
            roomGroup.add(bulb);
            rmBulbs.push(bulb);
            const cap = new THREE.Mesh(rmCapGeo, rmBrass);
            cap.position.set(p[0], p[1] + 0.032, p[2]);
            cap.castShadow = false;
            roomGroup.add(cap);
        });
        const rmLightA = rmLightPts[0];
        const rmLightB = rmLightPts[rmLightPts.length - 1];
        const rmLightPlateL = rmCylinder(0.03, 0.03, 0.012, rmIron, -2.86, rmLightA[1], rmLightA[2]);
        rmLightPlateL.rotation.z = Math.PI / 2;
        rmTube([[-2.86, rmLightA[1], rmLightA[2]], rmLightA], 0.0045, rmIron).castShadow = false;
        const rmLightPlateR = rmCylinder(0.03, 0.03, 0.012, rmIron, rmLightB[0], rmLightB[1], -2.76);
        rmLightPlateR.rotation.x = Math.PI / 2;
        rmTube([rmLightB, [rmLightB[0], rmLightB[1], -2.76]], 0.0045, rmIron).castShadow = false;
        const rmLightHit = new THREE.Mesh(
            new THREE.TubeGeometry(rmLightCurve, 28, 0.32, 6, false),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        rmLightHit.castShadow = rmLightHit.receiveShadow = false;
        roomGroup.add(rmLightHit);
        const rmStringLight = new THREE.PointLight(0xffb060, 4.0, 8, 2);
        rmStringLight.position.set(0.15, 1.62, 0.05);
        roomGroup.add(rmStringLight);
        const rmStringFill = new THREE.PointLight(0xffb060, 1.8, 6, 2);
        rmStringFill.position.set(1.05, 2.05, -0.95);
        roomGroup.add(rmStringFill);
        const RM_LIGHT_MODES = [
            { name: 'warm', color: 0xffb15a, light: 0xffb060, hi: 4.0, fill: 1.8, ink: '#ffe0b0' },
            { name: 'cool', color: 0xd5e4ff, light: 0xc9d8ff, hi: 3.4, fill: 1.5, ink: '#e7f0ff' },
            { name: 'out', color: 0x4a3a28, light: 0x000000, hi: 0, fill: 0, ink: '#d9d3c8' },
        ];
        let rmLightMode = 0;
        const rmLightCv = mkCanvas(256, 80);
        const rmLightCtx = rmLightCv.getContext('2d');
        const rmLightTex = new THREE.CanvasTexture(rmLightCv);
        const rmLightSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: rmLightTex, transparent: true, opacity: 0, depthWrite: false }));
        rmLightSprite.scale.set(0.85, 0.26, 1);
        rmLightSprite.position.set(0.15, 2.32, 0.22);
        rmLightSprite.visible = false;
        roomGroup.add(rmLightSprite);
        const paintLightLabel = (name, fill) => {
            rmLightCtx.clearRect(0, 0, 256, 80);
            rmLightCtx.textAlign = 'center';
            rmLightCtx.font = 'bold 42px sans-serif';
            rmLightCtx.lineWidth = 8;
            rmLightCtx.strokeStyle = 'rgba(10,10,14,0.85)';
            rmLightCtx.strokeText(name, 128, 54);
            rmLightCtx.fillStyle = fill;
            rmLightCtx.fillText(name, 128, 54);
            rmLightTex.needsUpdate = true;
        };
        let rmLightLabelUntil = -10;

        // A short rack in the back corner, beside the bookshelf. Port lights blink.
        // Clicking it runs a packet along the blue cable to the monitor,
        // then out the window, and prints a traceroute.
        const rmRackAt = [1.48, -2.4];
        let rmTraceLines = null;
        let rmTraceActive = false;
        let rmTraceT0 = -1;
        let rmTraceShown = 0;
        let rmTracePane = null;
        let rmGlanceUntil = 0;
        let rmTraceSoundAt = -10;
        function buildTraceHops() {
            const hosts = [
                ['your-browser', 0.5 + Math.random() * 1.1],
                ['cloudflare-edge', 6 + Math.random() * 4.5],
                ['alandeboer.computer', 1.4 + Math.random() * 2.8],
                ['desk-switch.lan', 0.2 + Math.random() * 0.4],
                ['window.night.city', 2.5 + Math.random() * 3.5],
                ['clark.treat-bowl.local', 0.2 + Math.random() * 0.5],
            ];
            const lines = [
                ['$ traceroute clark.treat-bowl.local', '#7ee787'],
                ['across the room, out the window', '#5a6373'],
            ];
            let acc = 0;
            hosts.forEach((h, i) => {
                acc += h[1];
                const num = String(i + 1).padStart(2, ' ');
                const name = h[0].padEnd(22, ' ');
                const ms = acc < 10 ? acc.toFixed(1) : String(Math.round(acc));
                const col = i === hosts.length - 1 ? '#ffa657' : (i === 2 ? '#79c0ff' : '#9aa4b2');
                lines.push([`${num}  ${name}  ${ms} ms`, col]);
            });
            lines.push(['clark is online. he heard it.', '#7ee787']);
            return lines;
        }
        const traceEl = document.getElementById('trace');
        const traceBody = document.getElementById('trace-body');
        const paintTrace = n => {
            traceBody.replaceChildren();
            for (let i = 0; i < n && rmTraceLines && i < rmTraceLines.length; i++) {
                const row = document.createElement('div');
                row.style.color = rmTraceLines[i][1];
                row.textContent = rmTraceLines[i][0];
                traceBody.appendChild(row);
            }
            rmTracePane = rmTraceLines;
            rmTraceShown = n;
            monLastDraw = -10;
        };
        const endTrace = () => {
            rmTraceActive = false;
            rmTracePane = null;
            rmTraceShown = 0;
            traceEl.classList.add('hidden');
            rmPackets.forEach(p => { p.visible = false; });
            monLastDraw = -10;
        };
        const rmRack = new THREE.Group();
        rmRack.position.set(rmRackAt[0], 0, rmRackAt[1]);
        roomGroup.add(rmRack);
        const RACK_W = 0.46, RACK_H = 0.98, RACK_D = 0.32;
        const rackSteel = lm(0x3a4250, 0, 0, 0.42, 0.78);
        const rackDark = lm(0x14181e, 0, 0, 0.55, 0.45);
        const rackFace = lm(0x1c222b, 0, 0, 0.48, 0.4);
        const rackPart = (w, h, d, mat, x, y, z, shadow = true) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z);
            m.castShadow = m.receiveShadow = shadow;
            rmRack.add(m);
            return m;
        };
        rackPart(0.028, RACK_H, RACK_D, rackSteel, -RACK_W / 2 + 0.014, RACK_H / 2, 0);
        rackPart(0.028, RACK_H, RACK_D, rackSteel, RACK_W / 2 - 0.014, RACK_H / 2, 0);
        rackPart(RACK_W, 0.028, RACK_D, rackSteel, 0, RACK_H - 0.014, 0);
        rackPart(RACK_W, 0.03, RACK_D, rackDark, 0, 0.02, 0);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            rackPart(0.045, 0.016, 0.05, rackDark, sx * (RACK_W / 2 - 0.03), 0.008, sz * (RACK_D / 2 - 0.03));
        }
        const swY = 0.74, rtY = 0.52;
        rackPart(RACK_W - 0.07, 0.09, 0.022, rackFace, 0, swY, RACK_D / 2 - 0.006);
        rackPart(RACK_W - 0.07, 0.12, 0.022, rackFace, 0, rtY, RACK_D / 2 - 0.006);
        rackPart(RACK_W - 0.07, 0.22, 0.016, lm(0x10141a, 0, 0, 0.7, 0.2), 0, 0.28, RACK_D / 2 - 0.01);
        for (let i = 0; i < 6; i++) {
            rackPart(0.034, 0.004, 0.006, rackDark, -0.1 + i * 0.04, 0.22, RACK_D / 2, false);
        }
        const rackLeds = [];
        const addLed = (x, y, hex, base, rate) => {
            const mat = new THREE.MeshStandardMaterial({
                color: 0x101410, emissive: hex, emissiveIntensity: base, roughness: 0.35,
            });
            const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.008), mat);
            m.position.set(x, y, RACK_D / 2 + 0.008);
            m.castShadow = m.receiveShadow = false;
            rmRack.add(m);
            rackLeds.push({ mat, base, rate, phase: rackLeds.length * 0.73 });
            rackPart(0.02, 0.014, 0.008, rackDark, x, y - 0.016, RACK_D / 2 + 0.002, false);
        };
        for (let i = 0; i < 8; i++) {
            const down = i === 5;
            const busy = i === 2 || i === 6;
            addLed(
                -0.15 + i * 0.042, swY + 0.012,
                down ? 0xff4466 : 0x3dff7a,
                down ? 0.4 : (busy ? 1.55 : 0.95),
                busy ? 2.4 : 1.1 + (i % 3) * 0.28,
            );
        }
        addLed(-0.12, rtY + 0.028, 0xffb15a, 1.25, 0.8);
        for (let i = 0; i < 3; i++) addLed(-0.04 + i * 0.05, rtY + 0.028, 0x3dff7a, 1.05, 1.6 + i * 0.35);
        const addAntenna = (x, lean) => {
            const g = new THREE.Group();
            g.position.set(x, rtY + 0.07, RACK_D / 2 + 0.012);
            g.rotation.x = lean;
            rmRack.add(g);
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.11, 6), rackSteel);
            mast.position.y = 0.055;
            mast.castShadow = false;
            g.add(mast);
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), rmBrass);
            tip.position.y = 0.114;
            g.add(tip);
        };
        addAntenna(-0.1, 0.42);
        addAntenna(0.1, 0.22);
        const rackTagCv = mkCanvas(256, 64);
        {
            const tg = rackTagCv.getContext('2d');
            tg.fillStyle = '#14181e';
            tg.fillRect(0, 0, 256, 64);
            tg.fillStyle = '#9fd0ff';
            tg.font = 'bold 32px monospace';
            tg.textAlign = 'center';
            tg.fillText('lab', 128, 44);
        }
        const rackTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.12, 0.03),
            new THREE.MeshStandardMaterial({ map: asTex(rackTagCv), roughness: 0.6, metalness: 0.15 })
        );
        rackTag.position.set(0.1, RACK_H - 0.055, RACK_D / 2 + 0.001);
        rmRack.add(rackTag);
        const rmRackHit = new THREE.Mesh(
            new THREE.BoxGeometry(RACK_W + 0.2, RACK_H + 0.06, RACK_D + 0.22),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        rmRackHit.position.set(0, RACK_H / 2, 0.06);
        rmRackHit.castShadow = rmRackHit.receiveShadow = false;
        rmRack.add(rmRackHit);
        rmRack.updateMatrixWorld(true);
        const rmPort = rmRack.localToWorld(new THREE.Vector3(0.144, swY, RACK_D / 2 + 0.02));
        const rmTraceCurve = new THREE.CatmullRomCurve3([
            rmPort,
            new THREE.Vector3(rmPort.x - 0.08, 0.28, rmPort.z + 0.28),
            new THREE.Vector3(1.2, 0.045, -1.35),
            new THREE.Vector3(1.15, 0.04, -0.35),
            new THREE.Vector3(-0.15, 0.045, -0.58),
            new THREE.Vector3(-0.15, 0.62, -0.56),
            new THREE.Vector3(-0.15, 1.18, -0.4),
            new THREE.Vector3(-0.8, 0.72, -0.64),
            new THREE.Vector3(-1.75, 1.15, -0.7),
            new THREE.Vector3(-2.42, 1.62, -0.7),
            new THREE.Vector3(-3.02, 1.8, -0.68),
        ], false, 'centripetal');
        const rmTraceCable = new THREE.Mesh(
            new THREE.TubeGeometry(rmTraceCurve, 72, 0.0075, 5, false),
            new THREE.MeshStandardMaterial({ color: 0x24508f, roughness: 0.58, metalness: 0.18 })
        );
        rmTraceCable.castShadow = false;
        rmTraceCable.receiveShadow = false;
        roomGroup.add(rmTraceCable);
        const rmPackets = [];
        const rmPacketGeo = new THREE.BoxGeometry(0.022, 0.022, 0.12);
        const rmPacketTangent = new THREE.Vector3();
        for (let i = 0; i < 4; i++) {
            const mat = new THREE.MeshStandardMaterial({
                color: 0x102033,
                emissive: i % 2 ? 0x7ee787 : 0x79c0ff,
                emissiveIntensity: 3.2,
                roughness: 0.25,
            });
            const m = new THREE.Mesh(rmPacketGeo, mat);
            m.visible = false;
            m.castShadow = false;
            m.frustumCulled = false;
            roomGroup.add(m);
            rmPackets.push(m);
        }
        document.getElementById('trace-close').addEventListener('click', endTrace);
        function startRoomTrace() {
            const now = readWall();
            rmTraceLines = buildTraceHops();
            rmTraceActive = true;
            rmTraceT0 = now;
            rmTraceShown = 0;
            rmGlanceUntil = now + 3.8;
            const reveal = prefersReducedMotion() ? rmTraceLines.length : 1;
            paintTrace(reveal);
            traceEl.classList.remove('hidden');
            if (soundOn && now - rmTraceSoundAt > 0.6) {
                rmTraceSoundAt = now;
                if (!audioCtx) buildAudio();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                rmPlayTrace();
            }
        }

        addTarget = scene; // ── the beagle travels between worlds ──

        // ── Clark the beagle ──
        // Proper tricolor: black saddle, tan head and flanks, white blaze,
        // muzzle, chest, paws, and the signature white tail tip.
        const dogGroup = new THREE.Group();
        dogGroup.position.set(BEDX, 0, BEDZ);
        addTarget.add(dogGroup);

        const dogWhite  = lm(0xefe8da, 0, 0, 0.92);
        const dogTan    = lm(0xac6c36, 0, 0, 0.92);
        const dogTanLt  = lm(0xc08a52, 0, 0, 0.92);
        const dogBlack  = lm(0x221610, 0, 0, 0.9);
        const dogNose   = lm(0x131110, 0, 0, 0.55);
        const dogCollar = lm(0xb42c20, 0, 0, 0.7);
        const dogTag    = lm(0xd8a832, 0xd8a832, 0.25, 0.4, 0.8);

        const dMesh = (parent, w, h, d, mat, x, y, z, rx = 0) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z);
            m.rotation.x = rx;
            m.castShadow = m.receiveShadow = true;
            parent.add(m);
            return m;
        };

        // Torso group — ref kept for the breathing animation
        const dogBody = new THREE.Group();
        dogGroup.add(dogBody);
        dMesh(dogBody, 0.19, 0.175, 0.21, dogWhite, 0, 0.165, 0.085);   // chest, deep
        dMesh(dogBody, 0.175, 0.155, 0.19, dogWhite, 0, 0.175, -0.10);  // rump
        dMesh(dogBody, 0.20, 0.042, 0.27, dogTan, 0, 0.215, -0.035);    // tan flank band
        dMesh(dogBody, 0.196, 0.075, 0.245, dogBlack, 0, 0.252, -0.045); // black saddle
        dMesh(dogBody, 0.14, 0.05, 0.05, dogWhite, 0, 0.13, 0.20);      // white chest blaze
        // neck: tan on top, white at the throat
        dMesh(dogBody, 0.125, 0.095, 0.10, dogTan, 0, 0.235, 0.155);
        dMesh(dogBody, 0.10, 0.055, 0.09, dogWhite, 0, 0.165, 0.165);

        // Red collar with a gold tag (it says CLARK, trust me)
        dMesh(dogGroup, 0.15, 0.036, 0.12, dogCollar, 0, 0.203, 0.158);
        dMesh(dogGroup, 0.026, 0.032, 0.009, dogTag, 0, 0.172, 0.218);

        // Head group — pivots at the neck so he can sniff and howl
        const dogHeadGrp = new THREE.Group();
        dogHeadGrp.position.set(0, 0.21, 0.19);
        dogGroup.add(dogHeadGrp);
        dMesh(dogHeadGrp, 0.145, 0.135, 0.15, dogTan, 0, 0.02, 0.03);       // tan skull
        dMesh(dogHeadGrp, 0.046, 0.137, 0.152, dogWhite, 0, 0.021, 0.032);  // white blaze up the face
        dMesh(dogHeadGrp, 0.036, 0.014, 0.014, dogTanLt, -0.048, 0.075, 0.102); // brow spots
        dMesh(dogHeadGrp, 0.036, 0.014, 0.014, dogTanLt,  0.048, 0.075, 0.102);
        dMesh(dogHeadGrp, 0.082, 0.068, 0.115, dogWhite, 0, -0.025, 0.148);  // muzzle
        dMesh(dogHeadGrp, 0.06, 0.026, 0.08, dogWhite, 0, -0.068, 0.135);    // jaw
        dMesh(dogHeadGrp, 0.04, 0.03, 0.028, dogNose, 0, -0.004, 0.208);     // nose
        dMesh(dogHeadGrp, 0.021, 0.026, 0.012, dogBlack, -0.044, 0.042, 0.106); // eyes
        dMesh(dogHeadGrp, 0.021, 0.026, 0.012, dogBlack,  0.044, 0.042, 0.106);
        dMesh(dogHeadGrp, 0.008, 0.008, 0.013, dogWhite, -0.049, 0.05, 0.107); // eye glints
        dMesh(dogHeadGrp, 0.008, 0.008, 0.013, dogWhite,  0.049, 0.05, 0.107);
        // Ears — hinged at the top so they flop from the attachment point
        const mkEar = side => {
            const eg = new THREE.Group();
            eg.position.set(side * 0.083, 0.055, 0.03);
            dogHeadGrp.add(eg);
            dMesh(eg, 0.034, 0.15, 0.072, dogTan, 0, -0.075, 0.008, 0.12);
            dMesh(eg, 0.028, 0.038, 0.058, dogTan, 0, -0.155, 0.022, 0.18); // rounded tip
            return eg;
        };
        const earL = mkEar(-1);
        const earR = mkEar(1);

        // Tail — one hinged group: black base, tan middle, white flag tip
        const tail = new THREE.Group();
        tail.position.set(0, 0.245, -0.195);
        tail.rotation.x = -0.5;   // carried high, beagle-style
        dogGroup.add(tail);
        dMesh(tail, 0.03, 0.03, 0.085, dogBlack, 0, 0, -0.035);
        dMesh(tail, 0.026, 0.026, 0.07, dogTan, 0, 0, -0.10);
        dMesh(tail, 0.032, 0.032, 0.05, dogWhite, 0, 0, -0.155);

        // Legs — groups swing from the hip; hind legs carry tan haunches
        const makeLeg = (x, z, hind) => {
            const grp = new THREE.Group();
            grp.position.set(x, 0.115, z);
            dogGroup.add(grp);
            if (hind) dMesh(grp, 0.055, 0.095, 0.085, dogTan, 0, -0.02, -0.008);
            dMesh(grp, 0.048, 0.075, 0.052, hind ? dogTan : dogWhite, 0, -0.038, 0);
            dMesh(grp, 0.04, 0.06, 0.044, dogWhite, 0, -0.095, 0);       // white sock
            dMesh(grp, 0.048, 0.028, 0.062, dogWhite, 0, -0.128, 0.009); // paw, toes forward
            return grp;
        };
        const legFL = makeLeg(-0.062, 0.122, false);
        const legFR = makeLeg( 0.062, 0.122, false);
        const legBL = makeLeg(-0.060, -0.115, true);
        const legBR = makeLeg( 0.060, -0.115, true);

        // ── Dog state machine ──
        const dogState = {
            mode: 'walking',
            modeStart: 0,
            waypoints: [
                [-0.7,  1.7],
                [ 0.9,  1.8],
                [ 1.7,  1.0],
                [ 1.7, -0.6],
                [ 0.6, -1.5],
                [-0.7, -1.5],
                [-1.7, -0.7],
                [-1.9,  0.9],
            ],
            wpIndex: 0,
            pos: [BEDX, BEDZ],
            facing: 0,
            walkUntil: 32, // first transition to bed at t=32
            bedUntil: 0,
            sniffUntil: 0,
            fetchPhase: null,
            fetchTarget: null,
        };

        // Clark's fetch toy — sits by his bed in every world, ready to throw
        const ballRestY = 0.045;
        const fetchHome = [BEDX + 0.42, BEDZ - 0.15];
        const fetchBall = new THREE.Group();
        fetchBall.position.set(fetchHome[0], ballRestY, fetchHome[1]);
        addTarget.add(fetchBall);
        const fetchBallBody = new THREE.Mesh(new THREE.SphereGeometry(ballRestY, 12, 9), lm(0xd8b020, 0, 0, 0.75));
        fetchBallBody.castShadow = true;
        fetchBall.add(fetchBallBody);
        [0, Math.PI / 2].forEach(ry => {
            const seam = new THREE.Mesh(new THREE.TorusGeometry(ballRestY * 0.98, 0.004, 5, 16), lm(0xffffff, 0, 0, 0.6));
            seam.rotation.y = ry;
            fetchBall.add(seam);
        });

        addTarget = roomGroup; // ── neon is room scenery ──

        box(3.08,1.91,0.045,lm(0x314744,0,0,0.72),-0.55,2.12,-2.744);
        for(const x of [-2.03,0.93]) for(const y of [1.23,3.01]) {
            const screw=rmCylinder(0.015,0.015,0.020,rmBrass,x,y,-2.71,12);screw.rotation.x=Math.PI/2;
        }
        rmTube([[-1.88,1.35,-2.69],[-1.88,1.1,-2.69],[-1.70,0.98,-2.70],[-1.70,0.76,-2.70]],0.006,rmIron);
        const rmNeonMount=new THREE.Group();rmNeonMount.position.set(-0.55,0.70,0.055);rmNeonMount.scale.set(0.65,0.65,1);roomGroup.add(rmNeonMount);
        addTarget=rmNeonMount;

        // ── Neon Sign (back wall) ──────────────────
        const WZ = -2.74;
        const NZ = WZ + 0.06; // neon tube plane — slightly in front of wall

        // Every shape + light gets tracked so the whole sign can hue-cycle on click
        const neonMeshes = [];
        const neonLightsArr = [];
        // Neon stroke (thin glowing box)
        const neon = (w,h,d,color,x,y,z=NZ,rz=0) => {
            const m = new THREE.Mesh(
                new THREE.CylinderGeometry(Math.min(w,h)*0.5,Math.min(w,h)*0.5,Math.max(w,h),12),
                new THREE.MeshBasicMaterial({ color, fog: false })
            );
            m.position.set(x,y,z);
            m.rotation.z = rz + (w >= h ? Math.PI/2 : 0);
            addTarget.add(m);
            neonMeshes.push(m);
            return m;
        };
        // Neon ring (torus)
        const neonRing = (radius,tube,color,x,y,z=NZ,rx=0,ry=0) => {
            const m = new THREE.Mesh(
                new THREE.TorusGeometry(radius,tube,10,64),
                new THREE.MeshBasicMaterial({ color, fog: false })
            );
            m.position.set(x,y,z);
            m.rotation.set(rx,ry,0);
            addTarget.add(m);
            neonMeshes.push(m);
            return m;
        };
        // Cast colored light on the wall behind each shape
        const neonLight = (color,x,y,intensity=2.5,distance=2.6) => {
            const L = new THREE.PointLight(color,intensity*0.22,distance);
            L.position.set(x, y, NZ + 0.18);
            addTarget.add(L);
            neonLightsArr.push(L);
            return L;
        };

        // Color palette
        const C_PINK    = 0xff2090;
        const C_CYAN    = 0x20e0ff;
        const C_MAGENTA = 0xc040ff;
        const C_YELLOW  = 0xffd838;
        const C_ORANGE  = 0xff7030;
        const C_LIME    = 0x60ff70;

        // ── Big pink ring (upper left) ──
        neonRing(0.42, 0.024, C_PINK, -1.30, 2.55);
        neonLight(C_PINK, -1.30, 2.55, 3.0, 2.6);
        // Inner small ring inside it
        neonRing(0.16, 0.016, C_MAGENTA, -1.30, 2.55);

        // ── Cyan triangle outline (upper right) ──
        const TX = 1.30, TY = 2.55, TS = 0.55;
        neon(TS, 0.030, 0.03, C_CYAN, TX, TY - TS*0.35, NZ);
        neon(TS, 0.030, 0.03, C_CYAN, TX - TS*0.28, TY + TS*0.08, NZ, Math.PI/3);
        neon(TS, 0.030, 0.03, C_CYAN, TX + TS*0.28, TY + TS*0.08, NZ, -Math.PI/3);
        neonLight(C_CYAN, TX, TY, 2.5, 2.4);

        // ── Magenta vertical zigzag (center) ──
        const ZX = 0.05, ZY = 2.20;
        for (let i = 0; i < 5; i++) {
            const off = (i % 2 === 0) ? 0.14 : -0.14;
            neon(0.32, 0.024, 0.025, C_MAGENTA, ZX + off, ZY - i*0.13, NZ,
                 (i % 2 === 0) ? Math.PI/4 : -Math.PI/4);
        }
        neonLight(C_MAGENTA, ZX, ZY - 0.26, 2.8, 2.4);

        // ── Yellow horizontal bars (lower) ──
        neon(2.4, 0.034, 0.030, C_YELLOW, 0, 1.10, NZ);
        neon(1.4, 0.022, 0.025, C_ORANGE, -0.50, 0.90, NZ);
        neon(0.7, 0.022, 0.025, C_ORANGE,  0.85, 0.92, NZ);
        neonLight(C_YELLOW, 0, 1.05, 2.6, 3.2);
        neonLight(C_ORANGE, -0.50, 0.90, 1.5, 1.8);

        // ── Lime dots and short strokes (accents) ──
        const dotMat = new THREE.MeshBasicMaterial({ color: C_LIME, fog: false });
        [[-1.85, 1.50, 0.045],[-1.85, 3.30, 0.045],
         [ 1.85, 1.50, 0.045],[ 1.85, 3.30, 0.045],
         [-0.85, 3.40, 0.035],[ 0.85, 3.40, 0.035],
         [ 0.00, 3.45, 0.030]
        ].forEach(([dx,dy,r]) => {
            const dot = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), dotMat);
            dot.position.set(dx, dy, NZ);
            addTarget.add(dot);
            neonMeshes.push(dot);
        });
        neonLight(C_LIME, 0, 3.40, 1.5, 2.4);

        // ── Short orange tick marks at edges ──
        neon(0.10, 0.040, 0.025, C_ORANGE, -2.10, 2.10, NZ);
        neon(0.10, 0.040, 0.025, C_ORANGE, -2.10, 2.30, NZ);
        neon(0.10, 0.040, 0.025, C_ORANGE,  2.10, 2.10, NZ);
        neon(0.10, 0.040, 0.025, C_ORANGE,  2.10, 2.30, NZ);

        // ── Small cyan plus signs ──
        const plus = (cx, cy, sz, color) => {
            neon(sz, 0.020, 0.020, color, cx, cy, NZ);
            neon(0.020, sz, 0.020, color, cx, cy, NZ);
        };
        plus(-0.50, 2.95, 0.14, C_CYAN);
        plus( 0.55, 2.95, 0.14, C_CYAN);

        const deskGroup = new THREE.Group();
        scene.add(deskGroup);
        addTarget = deskGroup; // ── desk, chair, person + gear are shared ──

        // ── Desk ──
        const DY = 0.76;
        box(2.1,  0.055, 0.88, M.desk,     0, DY,        0);
        box(2.16, 0.02,  0.92, M.deskDark, 0, DY - 0.04, 0);
        box(0.055, DY - 0.03, 0.86, M.metal, -1.02, DY / 2, 0);
        box(0.055, DY - 0.03, 0.86, M.metal,  1.02, DY / 2, 0);

        // ── Chair ──
        const deskOccupant=new THREE.Group();scene.add(deskOccupant);addTarget=deskOccupant;
        const CZ = 0.62;

        // Seat cushion + shell
        box(0.56, 0.08, 0.52, M.fabric,  0, 0.47,  CZ);
        box(0.60, 0.06, 0.55, M.frame,   0, 0.425, CZ);

        // Backrest cushion
        box(0.50, 0.56, 0.065, M.fabric, 0, 0.775, CZ + 0.27);
        // Lumbar bulge (slight protrusion at lower back)
        box(0.42, 0.18, 0.030, M.fabric, 0, 0.635, CZ + 0.287);
        // Back frame shell
        box(0.525, 0.60, 0.025, M.frame, 0, 0.775, CZ + 0.298);
        // Top rail
        box(0.525, 0.040, 0.07, M.frame, 0, 1.080, CZ + 0.275);

        // Armrests — upright, rail, padded top
        box(0.040, 0.20, 0.050, M.frame,  -0.285, 0.565, CZ - 0.015);
        box(0.040, 0.20, 0.050, M.frame,   0.285, 0.565, CZ - 0.015);
        box(0.040, 0.038, 0.36, M.frame,  -0.285, 0.670, CZ + 0.065);
        box(0.040, 0.038, 0.36, M.frame,   0.285, 0.670, CZ + 0.065);
        box(0.065, 0.022, 0.22, M.fabric, -0.285, 0.692, CZ + 0.045);
        box(0.065, 0.022, 0.22, M.fabric,  0.285, 0.692, CZ + 0.045);

        // Gas cylinder
        box(0.055, 0.38, 0.055, M.frame, 0, 0.23, CZ);

        // 5-star base with caster wheels
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const L = 0.44;
            box(0.052, 0.036, L, M.frame, Math.sin(a)*L/2, 0.025, CZ + Math.cos(a)*L/2, 0, a, 0);
            box(0.038, 0.058, 0.038, M.frame, Math.sin(a)*L, 0.029, CZ + Math.cos(a)*L);
        }

        // ── Person ──
        const PZ = CZ - 0.05;

        // Thighs (horizontal, from seat forward toward knees near desk edge)
        box(0.14, 0.13, 0.52, M.pants, -0.09, 0.50, PZ - 0.16);
        box(0.14, 0.13, 0.52, M.pants,  0.09, 0.50, PZ - 0.16);

        // Knees (front of thigh — z=0.16 is the knee world position)
        box(0.13, 0.14, 0.13, M.pants, -0.09, 0.415, 0.17);
        box(0.13, 0.14, 0.13, M.pants,  0.09, 0.415, 0.17);

        // Shins (vertical, knee down to ankle)
        box(0.11, 0.38, 0.11, M.pants, -0.09, 0.21, 0.17);
        box(0.11, 0.38, 0.11, M.pants,  0.09, 0.21, 0.17);

        // Ankles
        box(0.115, 0.075, 0.105, M.pants, -0.09, 0.038, 0.17);
        box(0.115, 0.075, 0.105, M.pants,  0.09, 0.038, 0.17);

        // Shoes — main body, sole, toe cap
        const shoeMat = lm(0x1c1c1e);
        const soleMat = lm(0x0d0d0f);
        box(0.128, 0.075, 0.27, shoeMat,    -0.09, 0.052, 0.10);
        box(0.128, 0.075, 0.27, shoeMat,     0.09, 0.052, 0.10);
        box(0.138, 0.018, 0.28, soleMat,    -0.09, 0.009, 0.10);
        box(0.138, 0.018, 0.28, soleMat,     0.09, 0.009, 0.10);
        box(0.122, 0.068, 0.085, lm(0x141416), -0.09, 0.055, -0.01);
        box(0.122, 0.068, 0.085, lm(0x141416),  0.09, 0.055, -0.01);

        // Torso (ref kept for breathing animation)
        const torso = box(0.30, 0.40, 0.21, M.shirt,  0, 1.02, PZ);
        torso.userData.baseY = torso.position.y;
        box(0.26, 0.12, 0.19, M.shirt,  0, 0.83, PZ);
        // Shirt collar + shoulder caps
        box(0.13, 0.030, 0.13, lm(0x24384f), 0, 1.215, PZ);
        box(0.075, 0.060, 0.16, M.shirt, -0.205, 1.175, PZ);
        box(0.075, 0.060, 0.16, M.shirt,  0.205, 1.175, PZ);

        // Upper arms (rotation.x 0.45 → elbows swing forward toward desk)
        box(0.11, 0.32, 0.11, M.shirt, -0.24, 0.93, PZ - 0.04,  0.45, 0,  0.06);
        box(0.11, 0.32, 0.11, M.shirt,  0.24, 0.93, PZ - 0.04,  0.45, 0, -0.06);

        // Elbow joints (world position computed from upper-arm rotation)
        box(0.11, 0.11, 0.11, M.shirt, -0.24, 0.79, 0.45);
        box(0.11, 0.11, 0.11, M.shirt,  0.24, 0.79, 0.45);

        // Forearms — raised with the keyboard so hands rest on the keys
        box(0.09, 0.07, 0.31, M.skin, -0.25, DY + 0.080, 0.295);
        box(0.09, 0.07, 0.31, M.skin,  0.25, DY + 0.080, 0.295);

        // Wrists
        box(0.080, 0.055, 0.07, M.skin, -0.250, DY + 0.066, 0.175);
        box(0.080, 0.055, 0.07, M.skin,  0.250, DY + 0.066, 0.175);

        // Palms — left over left keys, right over right keys
        box(0.105, 0.040, 0.11, M.skin, -0.185, DY + 0.057, 0.135);
        box(0.105, 0.040, 0.11, M.skin,  0.185, DY + 0.057, 0.135);

        // Fingers — captured so they can peck at the keys in the animate loop
        const fingerMeshes = [];
        const fingerBox = (...a) => {
            const m = box(...a);
            m.userData.baseY = m.position.y;
            fingerMeshes.push(m);
            return m;
        };

        // Left hand fingers (index, middle, ring, pinky, thumb)
        const LHX = -0.183, LHY = DY + 0.046, LHZ = 0.08;
        fingerBox(0.026, 0.020, 0.072, M.skin, LHX - 0.040, LHY, LHZ,  0.16, 0,  0.00);
        fingerBox(0.026, 0.020, 0.076, M.skin, LHX - 0.013, LHY, LHZ,  0.12, 0,  0.00);
        fingerBox(0.026, 0.020, 0.072, M.skin, LHX + 0.014, LHY, LHZ,  0.16, 0,  0.00);
        fingerBox(0.021, 0.018, 0.058, M.skin, LHX + 0.038, LHY, LHZ,  0.20, 0,  0.00);
        fingerBox(0.030, 0.018, 0.052, M.skin, LHX - 0.062, LHY + 0.008, LHZ + 0.042, 0, 0, 0.36);

        // Right hand fingers
        const RHX =  0.183, RHY = DY + 0.046, RHZ = 0.08;
        fingerBox(0.026, 0.020, 0.072, M.skin, RHX - 0.038, RHY, RHZ,  0.16, 0,  0.00);
        fingerBox(0.026, 0.020, 0.076, M.skin, RHX - 0.014, RHY, RHZ,  0.12, 0,  0.00);
        fingerBox(0.026, 0.020, 0.072, M.skin, RHX + 0.013, RHY, RHZ,  0.16, 0,  0.00);
        fingerBox(0.021, 0.018, 0.058, M.skin, RHX + 0.040, RHY, RHZ,  0.20, 0,  0.00);
        fingerBox(0.030, 0.018, 0.052, M.skin, RHX + 0.062, RHY + 0.008, RHZ + 0.042, 0, 0, -0.36);

        // Neck
        box(0.105, 0.10, 0.105, M.skin, 0, 1.24, PZ);

        // Head group — pivots at the neck so it can subtly look around
        const headGroup = new THREE.Group();
        headGroup.position.set(0, 1.30, PZ);
        headGroup.rotation.x = 0.16;
        addTarget.add(headGroup);
        const hAdd = (w, h, d, mat, x, y, z) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z);
            m.castShadow = m.receiveShadow = true;
            headGroup.add(m);
            return m;
        };
        hAdd(0.23, 0.25, 0.22, M.skin, 0, 0.105, 0);              // head
        hAdd(0.038, 0.022, 0.012, M.hair, -0.057, 0.118, -0.110); // eyes
        hAdd(0.038, 0.022, 0.012, M.hair,  0.057, 0.118, -0.110);
        hAdd(0.042, 0.012, 0.010, M.hair, -0.057, 0.152, -0.112); // eyebrows
        hAdd(0.042, 0.012, 0.010, M.hair,  0.057, 0.152, -0.112);
        hAdd(0.026, 0.040, 0.022, M.skin, 0, 0.085, -0.118);      // nose
        hAdd(0.060, 0.012, 0.010, lm(0x8a5535), 0, 0.030, -0.112); // mouth
        hAdd(0.016, 0.065, 0.065, M.skin, -0.123, 0.102, 0);      // ears
        hAdd(0.016, 0.065, 0.065, M.skin,  0.123, 0.102, 0);
        hAdd(0.240, 0.090, 0.230, M.hair, 0, 0.216, 0);           // hair top
        hAdd(0.230, 0.220, 0.040, M.hair, 0, 0.115, 0.100);       // hair back
        hAdd(0.028, 0.190, 0.200, M.hair, -0.118, 0.105, 0);      // hair sides
        hAdd(0.028, 0.190, 0.200, M.hair,  0.118, 0.105, 0);
        hAdd(0.180, 0.045, 0.024, M.hair, 0, 0.232, -0.108);      // fringe

        // ── Keyboard (RGB backlit) ──────────────────────────────
        addTarget = deskGroup;
        const KBX = -0.04, KBZ = 0.08, KBY = DY + 0.0385; // base now rests ON the desk surface
        box(0.64, 0.022, 0.26, lm(0x0c0c10), KBX, KBY, KBZ);

        const kbKeyMat = new THREE.MeshLambertMaterial({
            color: 0x101014,
            emissive: new THREE.Color(0x220044),
            emissiveIntensity: 0.8,
        });
        // Individual keycaps (instanced for performance)
        const keyRows = [
            { z: -0.025, n: 14 },
            { z:  0.013, n: 14 },
            { z:  0.051, n: 13 },
            { z:  0.089, n: 12 },
        ];
        let keyCount = keyRows.reduce((s, r) => s + r.n, 0) + 7; // + bottom row mods
        const keyGeo = new THREE.BoxGeometry(1, 0.013, 0.030);
        const keyInst = new THREE.InstancedMesh(keyGeo, kbKeyMat, keyCount);
        const _kd = new THREE.Object3D();
        let ki = 0;
        const placeKey = (x, z, w) => {
            _kd.position.set(x, KBY + 0.017, z);
            _kd.scale.set(w, 1, 1);
            _kd.updateMatrix();
            keyInst.setMatrixAt(ki++, _kd.matrix);
        };
        keyRows.forEach(({ z, n }) => {
            const pitch = 0.60 / n;
            for (let i = 0; i < n; i++)
                placeKey(KBX - 0.30 + pitch * (i + 0.5), z, pitch - 0.007);
        });
        // Bottom row: modifiers + arrows (spacebar separate below)
        const bz = 0.127, bp = 0.60 / 14;
        [-6.5, -5.5, -4.5, 4.5, 5.5, 6.0, 6.5].forEach((u, i) =>
            placeKey(KBX + u * bp, bz, (i === 5 ? bp * 0.45 : bp) - 0.007));
        keyInst.instanceMatrix.needsUpdate = true;
        addTarget.add(keyInst);
        // Spacebar
        const spaceKey = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.013, 0.030), kbKeyMat);
        spaceKey.position.set(KBX - 0.02, KBY + 0.017, bz);
        addTarget.add(spaceKey);

        // ── Mousepad + mouse ──
        box(0.235, 0.005, 0.21, lm(0x0b0b10), 0.43, DY + 0.030, 0.11);
        const mouseBody = box(0.052, 0.026, 0.092, lm(0x16161c), 0.435, DY + 0.047, 0.125, -0.06, -0.18, 0);
        box(0.048, 0.014, 0.038, lm(0x1c1c24), 0.435, DY + 0.059, 0.098, -0.10, -0.18, 0);
        const mWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 8),
            new THREE.MeshLambertMaterial({ color: 0x202028, emissive: 0x6622cc, emissiveIntensity: 0.7 }));
        mWheel.rotation.z = Math.PI / 2; mWheel.rotation.y = -0.18;
        mWheel.position.set(0.430, DY + 0.062, 0.092);
        addTarget.add(mWheel);
        // RGB underglow strip on mouse
        box(0.056, 0.005, 0.094, kbKeyMat, 0.435, DY + 0.036, 0.125, 0, -0.18, 0);

        // Keyboard backlight point — lights hands and face from below
        const kbLight = new THREE.PointLight(0x8833ff, 1.5, 1.4);
        kbLight.position.set(KBX, KBY + 0.07, KBZ);
        addTarget.add(kbLight);

        // ── MacBook ──
        const MBX = 0.72, MBZ = 0.10;
        // Base top surface sits at this Y
        const MBT = DY + 0.028;

        // ── Keyboard base ──
        box(0.32, 0.016, 0.22, M.macbook, MBX, DY+0.020, MBZ);
        // Keyboard deck recess
        box(0.26, 0.002, 0.130, lm(0x1a1a20), MBX, MBT+0.001, MBZ-0.022);
        // Key rows (4 strips)
        [-0.060,-0.032,-0.004,0.024].forEach(rz =>
            box(0.24,0.003,0.018,lm(0x272730), MBX, MBT+0.002, MBZ+rz));
        // Trackpad
        box(0.120, 0.002, 0.080, lm(0x252530), MBX, MBT+0.001, MBZ+0.068);
        // Rubber feet
        [[MBX-0.13,MBZ-0.090],[MBX+0.13,MBZ-0.090],[MBX-0.13,MBZ+0.090],[MBX+0.13,MBZ+0.090]]
            .forEach(([fx,fz]) => box(0.020,0.006,0.020,lm(0x040406),fx,DY+0.005,fz));

        // ── Lid — pivot at hinge (back edge of base, top surface) ──
        // rotation.x = -0.30: lid is nearly vertical, top leans ~17° away from person
        // This gives the classic "laptop open at ~105°" look with screen facing the person
        const mbPivot = new THREE.Group();
        mbPivot.position.set(MBX, MBT, MBZ - 0.11);
        mbPivot.rotation.x = -0.30;
        addTarget.add(mbPivot);

        // toL: create a box mesh in pivot-local space
        const toL = (w,h,d,mat,y,z=0,x=0) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
            m.position.set(x, y, z);
            mbPivot.add(m);
        };

        // Outer aluminum lid shell
        toL(0.33,  0.220, 0.012, M.macbook,      0.110,  0.000);
        // Apple logo glow on back face
        toL(0.048, 0.056, 0.003, lm(0x404040,0xffffff,0.5), 0.110, -0.008);
        // Black bezel (screen surround, front face)
        toL(0.315, 0.208, 0.008, lm(0x0c0c12),   0.110,  0.007);
        // Camera bump
        toL(0.014, 0.008, 0.004, lm(0x080812),   0.207,  0.009);

        // ── Screen canvas: wallpaper + chat window ──
        const mbCanvas = document.createElement('canvas');
        mbCanvas.width = 620; mbCanvas.height = 390;
        const mbc = mbCanvas.getContext('2d');

        // Idle wallpaper + Messages mockup — shown until the laptop is opened for real
        const drawMBIdle = () => {
            // Dark space wallpaper
            const mbWG = mbc.createLinearGradient(0,0,620,390);
            mbWG.addColorStop(0,'#04061c'); mbWG.addColorStop(0.45,'#0f0838'); mbWG.addColorStop(1,'#040e26');
            mbc.fillStyle=mbWG; mbc.fillRect(0,0,620,390);
            // Stars
            for (let i=0;i<90;i++){
                const a=0.2+Math.random()*0.65, s=Math.random()<0.14?2:1;
                mbc.fillStyle=`rgba(210,220,255,${a})`;
                mbc.fillRect(Math.random()*620, 24+Math.random()*270, s, s);
            }
            // Nebula glow
            const mbNeb=mbc.createRadialGradient(310,190,8,310,190,190);
            mbNeb.addColorStop(0,'rgba(80,20,120,0.28)'); mbNeb.addColorStop(1,'rgba(0,0,0,0)');
            mbc.fillStyle=mbNeb; mbc.fillRect(0,0,620,390);

            // macOS menu bar
            mbc.fillStyle='rgba(8,8,18,0.93)'; mbc.fillRect(0,0,620,22);
            mbc.fillStyle='rgba(255,255,255,0.55)'; mbc.font='bold 11px sans-serif';
            mbc.fillText('',9,15);
            mbc.font='11px sans-serif'; mbc.fillText('Messages',32,15);
            mbc.textAlign='right'; mbc.fillStyle='rgba(255,255,255,0.38)'; mbc.font='10px sans-serif';
            mbc.fillText('23:47',612,15); mbc.textAlign='left';

            // Chat window
            const mbCW=340, mbCH=272, mbCX=140, mbCY=32;
            // Shadow
            mbc.fillStyle='rgba(0,0,0,0.45)'; mbc.fillRect(mbCX+4,mbCY+4,mbCW,mbCH);
            // Body
            mbc.fillStyle='#0e0e1a'; mbc.fillRect(mbCX,mbCY,mbCW,mbCH);
            // Title bar
            const mbTB=mbc.createLinearGradient(mbCX,mbCY,mbCX,mbCY+28);
            mbTB.addColorStop(0,'#252534'); mbTB.addColorStop(1,'#1b1b28');
            mbc.fillStyle=mbTB; mbc.fillRect(mbCX,mbCY,mbCW,28);
            // Traffic lights
            [[mbCX+13,'#ff5f57'],[mbCX+29,'#febc2e'],[mbCX+45,'#28c840']].forEach(([cx,c])=>{
                mbc.fillStyle=c; mbc.beginPath(); mbc.arc(cx,mbCY+14,5,0,Math.PI*2); mbc.fill();
            });
            mbc.fillStyle='rgba(255,255,255,0.55)'; mbc.font='11px sans-serif';
            mbc.textAlign='center'; mbc.fillText('Messages',mbCX+mbCW/2,mbCY+19); mbc.textAlign='left';
            mbc.fillStyle='rgba(255,255,255,0.07)'; mbc.fillRect(mbCX,mbCY+28,mbCW,1);

            // Message bubbles
            mbc.font='10px sans-serif';
            let mbMY=mbCY+42;
            [['hey, still up?',false],['yeah just coding',true],
             ['building something?',false],['always 🙌',true],
             ['send the link when live',false],['will do 🤙',true]
            ].forEach(([txt,right])=>{
                const bw=mbc.measureText(txt).width+20, bx=right?mbCX+mbCW-bw-8:mbCX+8;
                mbc.fillStyle=right?'#1a52e8':'#232336';
                mbc.fillRect(bx,mbMY,bw,21);
                mbc.fillStyle=right?'rgba(255,255,255,0.94)':'rgba(255,255,255,0.76)';
                mbc.fillText(txt,bx+8,mbMY+14); mbMY+=29;
            });
            // Typing dots
            mbc.fillStyle='#1e1e2e'; mbc.fillRect(mbCX+8,mbMY,42,20);
            mbc.fillStyle='rgba(255,255,255,0.30)'; mbc.font='14px sans-serif';
            mbc.fillText('• • •',mbCX+11,mbMY+15);
        };
        drawMBIdle();

        const mbTex = new THREE.CanvasTexture(mbCanvas);
        mbTex.generateMipmaps = false;
        mbTex.minFilter = THREE.LinearFilter;
        const mbScrMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.295, 0.190, 0.002),
            new THREE.MeshBasicMaterial({map: mbTex})
        );
        // Keep the display face in front of the bezel to avoid depth fighting.
        mbScrMesh.position.set(0, 0.108, 0.013);
        mbPivot.add(mbScrMesh);

        // Camera fly-to target for the laptop screen, computed from its world transform
        mbScrMesh.updateWorldMatrix(true, false);
        const mbScreenCenter = new THREE.Vector3();
        mbScrMesh.getWorldPosition(mbScreenCenter);
        const mbScreenNormal = new THREE.Vector3(0, 0, 1)
            .applyQuaternion(mbPivot.getWorldQuaternion(new THREE.Quaternion())).normalize();
        const zoomTgtToMB = mbScreenCenter.clone();
        // The laptop screen is small — 0.60 was tuned by eye against a ~16:9
        // landscape view. On a narrow/portrait viewport the horizontal FOV
        // shrinks, so back off further in proportion to how much narrower
        // the aspect is than that reference, or the sides get cropped
        const mbZoomCamPos = () => {
            const refAspect = 1.6;
            const aspectFactor = THREE.MathUtils.clamp(refAspect / camera.aspect, 1, 3);
            const dist = 0.60 * aspectFactor;
            return mbScreenCenter.clone().addScaledVector(mbScreenNormal, dist);
        };

        // ── Coffee Mug ──
        const CFX = -0.75, CFZ = 0.22;
        const deskTop = DY + 0.0275;
        const mugH = 0.098, mugR = 0.044;

        // Saucer — wide flat disc with tapered edge
        const saucerGeo = new THREE.CylinderGeometry(mugR * 2.3, mugR * 2.05, 0.013, 12);
        const saucerMesh = new THREE.Mesh(saucerGeo, lm(0x1c1c22));
        saucerMesh.position.set(CFX, deskTop + 0.0065, CFZ);
        addTarget.add(saucerMesh);

        // Saucer inner well ring (shallow indent mug sits in)
        const wellGeo = new THREE.CylinderGeometry(mugR * 1.12, mugR * 1.05, 0.005, 12);
        const wellMesh = new THREE.Mesh(wellGeo, lm(0x141418));
        wellMesh.position.set(CFX, deskTop + 0.015, CFZ);
        addTarget.add(wellMesh);

        // Mug base sits on saucer top
        const mugBase = deskTop + 0.013;
        const mugCY = mugBase + mugH / 2;

        // Outer mug body
        const mugMat = lm(0x222228);
        const mugGeo = new THREE.CylinderGeometry(mugR, mugR * 0.87, mugH, 10);
        const mugMesh = new THREE.Mesh(mugGeo, mugMat);
        mugMesh.position.set(CFX, mugCY, CFZ);
        addTarget.add(mugMesh);

        // Inner hollow (dark interior visible from top)
        const innerGeo = new THREE.CylinderGeometry(mugR * 0.80, mugR * 0.73, mugH * 0.91, 10);
        const innerMesh = new THREE.Mesh(innerGeo, lm(0x070709));
        innerMesh.position.set(CFX, mugCY + 0.005, CFZ);
        addTarget.add(innerMesh);

        // Coffee surface — warm dark brown, slight emissive
        const cofGeo = new THREE.CylinderGeometry(mugR * 0.77, mugR * 0.77, 0.007, 10);
        const cofMesh = new THREE.Mesh(cofGeo, lm(0x1e0f07, 0x3a1a08, 0.18));
        cofMesh.position.set(CFX, mugBase + mugH - 0.012, CFZ);
        addTarget.add(cofMesh);

        // Rim ring — slightly wider collar at lip
        const rimGeo = new THREE.CylinderGeometry(mugR + 0.005, mugR, 0.012, 10);
        const rimMesh = new THREE.Mesh(rimGeo, lm(0x2c2c34));
        rimMesh.position.set(CFX, mugBase + mugH - 0.006, CFZ);
        addTarget.add(rimMesh);

        // Handle — proper D-shape: top bar + bottom bar + outer vertical
        const hxBase = CFX + mugR;
        box(0.042, 0.014, 0.014, mugMat, hxBase + 0.021, mugCY + 0.030, CFZ); // top
        box(0.042, 0.014, 0.014, mugMat, hxBase + 0.021, mugCY - 0.030, CFZ); // bottom
        box(0.014, 0.058, 0.014, mugMat, hxBase + 0.042, mugCY,          CFZ); // outer

        // Steam — layer 1: tight wisps near cup mouth (denser, more opaque)
        const STEAM_N = 36;
        const steamPos = new Float32Array(STEAM_N * 3);
        const steamPhases = [], steamXZ = [];
        const wispCenters = [[-0.012, -0.007], [0.013, 0.005], [-0.003, 0.016]];
        for (let i = 0; i < STEAM_N; i++) {
            const w = i % 3;
            steamPhases.push((i / STEAM_N) + w * 0.13);
            const rx = (Math.random() - 0.5) * 0.016 + wispCenters[w][0];
            const rz = (Math.random() - 0.5) * 0.016 + wispCenters[w][1];
            steamXZ.push(rx, rz);
            steamPos[i*3] = CFX + rx;
            steamPos[i*3+1] = mugBase + mugH + steamPhases[i] * 0.26;
            steamPos[i*3+2] = CFZ + rz;
        }
        const steamGeo = new THREE.BufferGeometry();
        steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
        const steamMat = new THREE.PointsMaterial({
            color: 0xbbcdd8, size: 0.027, transparent: true, opacity: 0.52,
            sizeAttenuation: true, fog: false,
        });
        const steamPoints = new THREE.Points(steamGeo, steamMat);
        addTarget.add(steamPoints);

        // Steam — layer 2: higher, wider, more diffuse (fade-out effect)
        const STEAM_N2 = 28;
        const steamPos2 = new Float32Array(STEAM_N2 * 3);
        const steamPhases2 = [], steamXZ2 = [];
        for (let i = 0; i < STEAM_N2; i++) {
            steamPhases2.push(i / STEAM_N2);
            steamXZ2.push((Math.random() - 0.5) * 0.060, (Math.random() - 0.5) * 0.060);
            steamPos2[i*3]   = CFX + steamXZ2[i*2];
            steamPos2[i*3+1] = mugBase + mugH + 0.13 + steamPhases2[i] * 0.22;
            steamPos2[i*3+2] = CFZ + steamXZ2[i*2+1];
        }
        const steamGeo2 = new THREE.BufferGeometry();
        steamGeo2.setAttribute('position', new THREE.BufferAttribute(steamPos2, 3));
        const steamMat2 = new THREE.PointsMaterial({
            color: 0x8898a8, size: 0.018, transparent: true, opacity: 0.22,
            sizeAttenuation: true, fog: false,
        });
        const steamPoints2 = new THREE.Points(steamGeo2, steamMat2);
        addTarget.add(steamPoints2);

        // ── Desk clutter ──────────────────
        const deskSurf = DY + 0.0275;
        // Notebook (closed, leather cover) + pen
        box(0.20, 0.014, 0.27, lm(0x4a2c16), -0.55, deskSurf + 0.012, 0.30, 0, 0.28, 0);
        box(0.19, 0.009, 0.255, lm(0xcfc9b8), -0.55, deskSurf + 0.023, 0.30, 0, 0.28, 0);
        box(0.20, 0.006, 0.27, lm(0x3d2412), -0.55, deskSurf + 0.030, 0.30, 0, 0.28, 0);
        box(0.018, 0.026, 0.040, lm(0x8a6a30), -0.585, deskSurf + 0.018, 0.415, 0, 0.28, 0); // elastic clasp
        const penMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.135, 6), lm(0x202830));
        penMesh.rotation.z = Math.PI / 2; penMesh.rotation.y = 0.65;
        penMesh.position.set(-0.52, deskSurf + 0.039, 0.27);
        penMesh.castShadow = true;
        addTarget.add(penMesh);
        const penClip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 6), lm(0x8a8a92));
        penClip.rotation.z = Math.PI / 2; penClip.rotation.y = 0.65;
        penClip.position.set(-0.475, deskSurf + 0.041, 0.243);
        addTarget.add(penClip);

        // Smartphone, face up, screen dimly lit with a notification
        box(0.072, 0.009, 0.148, lm(0x0a0a0e), 0.295, deskSurf + 0.0045, 0.345, 0, -0.35, 0);
        box(0.064, 0.003, 0.138, lm(0x05060d, 0x16204a, 0.55), 0.295, deskSurf + 0.010, 0.345, 0, -0.35, 0);
        box(0.012, 0.002, 0.012, lm(0x202030, 0x4466ff, 1.0), 0.272, deskSurf + 0.0125, 0.300, 0, -0.35, 0); // notif glow

        // Headphone stand with headphones hanging
        const HSX = -0.90, HSZ = -0.30;
        box(0.10, 0.012, 0.10, lm(0x141418), HSX, deskSurf + 0.006, HSZ);
        box(0.016, 0.24, 0.016, lm(0x141418), HSX, deskSurf + 0.13, HSZ);
        box(0.085, 0.014, 0.050, lm(0x141418), HSX, deskSurf + 0.255, HSZ);
        const hbMesh = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, 6, 14, Math.PI), lm(0x202024));
        hbMesh.position.set(HSX, deskSurf + 0.235, HSZ);
        hbMesh.castShadow = true;
        addTarget.add(hbMesh);
        box(0.020, 0.068, 0.058, lm(0x18181c), HSX - 0.058, deskSurf + 0.20, HSZ);
        box(0.020, 0.068, 0.058, lm(0x18181c), HSX + 0.058, deskSurf + 0.20, HSZ);
        box(0.006, 0.040, 0.044, lm(0x2c2c34), HSX - 0.069, deskSurf + 0.20, HSZ); // earcup plates
        box(0.006, 0.040, 0.044, lm(0x2c2c34), HSX + 0.069, deskSurf + 0.20, HSZ);

        // Tiny succulent in a concrete pot
        const sucPot = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.024, 0.042, 8), lm(0x55555c));
        sucPot.position.set(0.92, deskSurf + 0.021, -0.33);
        sucPot.castShadow = true;
        addTarget.add(sucPot);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            box(0.014, 0.038, 0.014, lm(i % 2 ? 0x2e6638 : 0x255530),
                0.92 + Math.sin(a) * 0.012, deskSurf + 0.058, -0.33 + Math.cos(a) * 0.012,
                Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
        }

        // ── Wide Monitor ──
        const MOX = -0.15, MOZ = -0.28;
        const MOW = 1.20, MOH = 0.52;
        const MOY = DY + 0.53;
        // Stand: weighted base plate + riser + VESA plate
        box(0.34, 0.018, 0.22, M.monFrame, MOX, DY + 0.020, MOZ - 0.02);
        box(0.28, 0.008, 0.17, lm(0x101014), MOX, DY + 0.033, MOZ - 0.02);
        box(0.055, 0.26, 0.07, M.monFrame, MOX, DY + 0.16, MOZ - 0.01);
        box(0.15, 0.13, 0.020, M.monFrame, MOX, MOY - 0.06, MOZ - 0.018);
        // Bezel + back shell + brand notch
        box(MOW + 0.035, MOH + 0.035, 0.022, M.monFrame, MOX, MOY, MOZ);
        box(MOW * 0.72, MOH * 0.72, 0.034, lm(0x101014), MOX, MOY, MOZ - 0.014);
        box(0.012, 0.010, 0.005, lm(0x101410, 0x33ff66, 1.4), MOX + MOW/2 - 0.03, MOY - MOH/2 - 0.006, MOZ + 0.012); // power LED

        // ── Monitor screen: live code editor texture ──
        const monCanvas = document.createElement('canvas');
        monCanvas.width = 1024; monCanvas.height = 440;
        const mc = monCanvas.getContext('2d');
        // Deterministic pseudo-code layout (seeded so it doesn't shimmer between redraws)
        let _seed = 73;
        const srnd = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;
        const SYN = ['#ff7b72', '#79c0ff', '#d2a8ff', '#a5d6ff', '#ffa657', '#7ee787', '#8b949e'];
        const codeLines = [];
        for (let i = 0; i < 25; i++) {
            const segs = [];
            let x = Math.floor(srnd() * 4) * 26;
            const n = 1 + Math.floor(srnd() * 4);
            for (let j = 0; j < n; j++) {
                const w = 22 + srnd() * 95;
                if (x + w > 480) break;
                segs.push([x, w, SYN[Math.floor(srnd() * SYN.length)]]);
                x += w + 12;
            }
            if (!segs.length) segs.push([0, 40, SYN[6]]);
            codeLines.push(segs);
        }
        const termLines = [
            '$ npx wrangler deploy',
            'Uploading assets... (1 file)',
            '✨ Success! Deployed to',
            '  https://alandeboer.computer',
            '$ git log --oneline -1',
            'a3f29c1 more detail, more life',
            '$ node scene.js --watch',
            '[watch] rebuilt in 42ms',
            '[watch] dog.js: tail wag ok',
            '$ ▍',
        ];
        // The terminal shows Alan's real recent commits when GitHub answers;
        // the scripted lines above are the offline fallback.
        let ghLines = null;
        const timeAgo = d => {
            const m = (Date.now() - d.getTime()) / 60000;
            if (m < 60) return `${Math.max(1, m | 0)}m ago`;
            if (m < 1440) return `${(m / 60) | 0}h ago`;
            return `${(m / 1440) | 0}d ago`;
        };
        fetch('https://api.github.com/users/doppiscantsleep/repos?sort=pushed&per_page=8')
            .then(r => (r.ok ? r.json() : Promise.reject()))
            .then(repos => Promise.all(repos.filter(rp => rp.size > 0).slice(0, 2).map(rp =>
                fetch(`https://api.github.com/repos/doppiscantsleep/${rp.name}/commits?per_page=5`)
                    .then(r => (r.ok ? r.json() : []))
                    .then(cs => cs.map(c2 => ({
                        sha: c2.sha.slice(0, 7),
                        repo: rp.name,
                        msg: c2.commit.message.split('\n')[0],
                        date: new Date(c2.commit.author.date),
                    })))
                    .catch(() => []))))
            .then(lists => {
                const commits = lists.flat().sort((a, b2) => b2.date - a.date).slice(0, 7);
                if (!commits.length) return;
                const out = [['$ git log --remotes --oneline', '#7ee787']];
                for (const c2 of commits) {
                    out.push([`${c2.sha} ${c2.repo} · ${timeAgo(c2.date)}`, '#79c0ff']);
                    out.push(['  ' + (c2.msg.length > 40 ? c2.msg.slice(0, 39) + '…' : c2.msg), '#9aa4b2']);
                }
                out.push(['$ ▍', '#7ee787']);
                ghLines = out;
            })
            .catch(() => {});
        function drawMonitor(t) {
            const W = 1024, H = 440;
            mc.textAlign = 'left'; mc.font = '11px monospace';
            // Tab strip
            mc.fillStyle = '#10141b'; mc.fillRect(0, 0, W, 26);
            mc.fillStyle = '#0d1117'; mc.fillRect(118, 0, 110, 26);
            mc.fillStyle = '#79c0ff'; mc.fillText('scene.js', 132, 17);
            mc.fillStyle = '#9aa4b2'; mc.fillText('●', 206, 17);
            mc.fillStyle = '#5a6373'; mc.fillText('index.html', 246, 17);
            // Sidebar file tree
            mc.fillStyle = '#0a0e14'; mc.fillRect(0, 26, 118, H - 52);
            ['▾ src', ' scene.js', ' dog.js', ' lights.js', '▾ public', ' index.html', 'package.json', 'wrangler.toml']
                .forEach((f, i) => {
                    mc.fillStyle = i === 1 ? '#79c0ff' : '#5a6373';
                    mc.fillText(f, 9, 50 + i * 19);
                });
            // Code area — colored token blocks read as code from a distance
            mc.fillStyle = '#0d1117'; mc.fillRect(118, 26, 580, H - 52);
            const curLine = Math.floor(t / 4.3) % codeLines.length;
            mc.fillStyle = 'rgba(120,150,255,0.08)';
            mc.fillRect(118, 42 + curLine * 15 - 2, 580, 13);
            for (let i = 0; i < codeLines.length; i++) {
                const y = 42 + i * 15;
                mc.fillStyle = '#39424f'; mc.textAlign = 'right';
                mc.fillText(String(i + 112), 150, y + 9);
                mc.textAlign = 'left';
                mc.globalAlpha = 0.88;
                for (const [sx, sw, col] of codeLines[i]) {
                    mc.fillStyle = col;
                    mc.fillRect(162 + sx, y, sw, 9);
                }
                mc.globalAlpha = 1;
            }
            // Blinking cursor at end of active line
            if (Math.floor(t * 2) % 2 === 0) {
                const segs = codeLines[curLine], last = segs[segs.length - 1];
                mc.fillStyle = '#e6edf3';
                mc.fillRect(162 + last[0] + last[1] + 5, 42 + curLine * 15 - 1, 2, 11);
            }
            // Terminal pane
            mc.fillStyle = '#07090d'; mc.fillRect(698, 26, W - 698, H - 52);
            mc.fillStyle = '#11141b'; mc.fillRect(698, 26, W - 698, 20);
            mc.fillStyle = '#8a93a3'; mc.fillText('zsh — alan@computer', 712, 40);
            mc.font = '12px monospace';
            if (rmTracePane && rmTraceShown > 0) {
                mc.font = '11px monospace';
                const view = rmTracePane.slice(0, rmTraceShown);
                for (let i = 0; i < view.length && i < 16; i++) {
                    mc.fillStyle = view[i][1];
                    const text = view[i][0];
                    mc.fillText(text.length > 38 ? text.slice(0, 37) + '…' : text, 712, 62 + i * 16);
                }
            } else if (ghLines) {
                const shown = 1 + Math.floor(t / 1.6) % ghLines.length;
                for (let i = 0; i < shown; i++) {
                    mc.fillStyle = ghLines[i][1];
                    mc.fillText(ghLines[i][0], 712, 64 + i * 17);
                }
            } else {
                const shown = 1 + Math.floor(t / 2.4) % termLines.length;
                for (let i = 0; i < shown; i++) {
                    const line = termLines[i];
                    mc.fillStyle = line.startsWith('$') ? '#7ee787'
                        : line.includes('✨') ? '#ffd23e'
                        : line.includes('computer') ? '#79c0ff' : '#9aa4b2';
                    mc.fillText(line, 712, 64 + i * 17);
                }
            }
            // Status bar
            mc.fillStyle = '#0a3a5c'; mc.fillRect(0, H - 26, W, 26);
            mc.fillStyle = '#cfe3f5'; mc.font = '11px monospace';
            mc.fillText('⎇ main*', 12, H - 9);
            mc.fillText('Ln 128, Col 42   UTF-8   JavaScript   Prettier ✓', 112, H - 9);
            mc.textAlign = 'right';
            mc.fillText('⚡ deployed: alandeboer.computer', W - 14, H - 9);
            mc.textAlign = 'left';
        }
        // ── About page: shown when a visitor clicks the monitor ──
        const aboutLines = [
            ['$ whoami', '#7ee787'],
            ['Alan DeBoer', '#e6edf3'],
            ['', ''],
            ['$ cat about.txt', '#7ee787'],
            ['I build small worlds and the software around them.', '#9aa4b2'],
            ['Michigan — salmon rivers, storm coasts, long winters.', '#9aa4b2'],
            ['', ''],
            ['$ ls links/', '#7ee787'],
            ['github.com/doppiscantsleep', '#79c0ff'],
            ['alandeboer.computer  (you are here)', '#79c0ff'],
            ['', ''],
            ['$ clark --status', '#7ee787'],
            ['● beagle detected: nearby, probably sniffing', '#ffa657'],
        ];
        // ── The terminal: a real shell once you're zoomed in ──
        aboutLines.push(['', '']);
        aboutLines.push(['type help for commands', '#5a6373']);
        let termHistory = aboutLines.slice();
        let termInput = '';
        let termCmdHistory = [];
        let termHistIdx = -1;
        const termEcho = (txt, col = '#9aa4b2') => termHistory.push([txt, col]);

        // ── snake: a hidden mini-game, `snake` to play, arrow keys to steer ──
        const SNAKE_COLS = 34, SNAKE_ROWS = 13;
        let snakeActive = false, snakeOver = false, snakeScore = 0, snakeLastStep = 0;
        let snakeBody = [], snakeDir = { x: 1, y: 0 }, snakeNextDir = { x: 1, y: 0 };
        let snakeFood = { x: 0, y: 0 };
        const placeSnakeFood = () => {
            let fx, fy;
            do {
                fx = (Math.random() * SNAKE_COLS) | 0;
                fy = (Math.random() * SNAKE_ROWS) | 0;
            } while (snakeBody.some(s => s.x === fx && s.y === fy));
            snakeFood = { x: fx, y: fy };
        };
        const startSnake = () => {
            snakeActive = true;
            snakeOver = false;
            snakeScore = 0;
            snakeDir = { x: 1, y: 0 };
            snakeNextDir = { x: 1, y: 0 };
            snakeBody = [{ x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }];
            placeSnakeFood();
            snakeLastStep = wallT;
        };
        const stepSnake = t => {
            if (!snakeActive || snakeOver || t - snakeLastStep < 0.15) return;
            snakeLastStep = t;
            snakeDir = snakeNextDir;
            const head = snakeBody[0];
            const nx = head.x + snakeDir.x, ny = head.y + snakeDir.y;
            if (nx < 0 || nx >= SNAKE_COLS || ny < 0 || ny >= SNAKE_ROWS ||
                snakeBody.some(s => s.x === nx && s.y === ny)) {
                snakeOver = true;
                termEcho(`game over — score ${snakeScore}`, '#ff7b72');
                termEcho('type snake to play again', '#5a6373');
                return;
            }
            snakeBody.unshift({ x: nx, y: ny });
            if (nx === snakeFood.x && ny === snakeFood.y) {
                snakeScore++;
                placeSnakeFood();
            } else {
                snakeBody.pop();
            }
        };

        // ── space invaders: `invaders` in the terminal, arrows to move, space to fire ──
        const INV_COLS = 8, INV_ROWS = 4, INV_CW = 34, INV_CH = 20, INV_GX = 14, INV_GY = 16;
        const INV_ORIGIN_X = (1024 - (INV_COLS * (INV_CW + INV_GX) - INV_GX)) / 2, INV_ORIGIN_Y = 52;
        let invActive = false, invState = 'playing', invScore = 0, invLives = 3;
        let invGrid = [], invDir = 1, invOffsetX = 0, invOffsetY = 0, invLastStep = 0;
        let invPlayerX = 512, invBullets = [], invLastEnemyShot = 0;
        const invCellPos = g => ({
            x: INV_ORIGIN_X + g.c * (INV_CW + INV_GX) + invOffsetX,
            y: INV_ORIGIN_Y + g.r * (INV_CH + INV_GY) + invOffsetY,
        });
        const startInvaders = () => {
            invActive = true;
            invState = 'playing';
            invScore = 0;
            invLives = 3;
            invGrid = [];
            for (let r = 0; r < INV_ROWS; r++) for (let c = 0; c < INV_COLS; c++) invGrid.push({ c, r, alive: true });
            invDir = 1;
            invOffsetX = 0;
            invOffsetY = 0;
            invLastStep = wallT;
            invPlayerX = 512;
            invBullets = [];
            invLastEnemyShot = wallT;
        };
        const invEndGame = (state, msg) => {
            invState = state;
            termEcho(msg, state === 'win' ? '#7ee787' : '#ff7b72');
            termEcho('type invaders to play again', '#5a6373');
        };
        const stepInvaders = t => {
            if (!invActive || invState !== 'playing') return;
            const aliveList = invGrid.filter(g => g.alive);
            if (!aliveList.length) { invEndGame('win', `you win — score ${invScore}`); return; }
            const stepInt = 0.12 + 0.38 * (aliveList.length / (INV_COLS * INV_ROWS));
            if (t - invLastStep > stepInt) {
                invLastStep = t;
                let minX = Infinity, maxX = -Infinity;
                for (const g of aliveList) {
                    const p = invCellPos(g);
                    minX = Math.min(minX, p.x);
                    maxX = Math.max(maxX, p.x + INV_CW);
                }
                const wouldExit = maxX + invDir * 18 > 990 || minX + invDir * 18 < 20;
                if (wouldExit) { invDir *= -1; invOffsetY += 14; }
                else invOffsetX += invDir * 18;
                for (const g of aliveList) {
                    const p = invCellPos(g);
                    if (p.y + INV_CH >= 392) { invEndGame('over', `game over — score ${invScore}`); return; }
                }
            }
            if (t - invLastEnemyShot > 0.9) {
                invLastEnemyShot = t;
                if (Math.random() < 0.6) {
                    const bottoms = {};
                    for (const g of aliveList) if (!bottoms[g.c] || g.r > bottoms[g.c].r) bottoms[g.c] = g;
                    const shooters = Object.values(bottoms);
                    if (shooters.length) {
                        const s = shooters[(Math.random() * shooters.length) | 0];
                        const p = invCellPos(s);
                        invBullets.push({ x: p.x + INV_CW / 2, y: p.y + INV_CH, vy: 170, isPlayer: false });
                    }
                }
            }
        };
        const stepInvBullets = (t, dt) => {
            if (!invActive) return;
            for (let i = invBullets.length - 1; i >= 0; i--) {
                const b = invBullets[i];
                b.y += (b.isPlayer ? -1 : 1) * b.vy * dt;
                if (b.y < 40 || b.y > 410) { invBullets.splice(i, 1); continue; }
                if (b.isPlayer) {
                    for (const g of invGrid) {
                        if (!g.alive) continue;
                        const p = invCellPos(g);
                        if (b.x > p.x && b.x < p.x + INV_CW && b.y > p.y && b.y < p.y + INV_CH) {
                            g.alive = false;
                            invScore += 10;
                            invBullets.splice(i, 1);
                            break;
                        }
                    }
                } else if (invState === 'playing' && b.x > invPlayerX - 20 && b.x < invPlayerX + 20 && b.y > 388 && b.y < 402) {
                    invBullets.splice(i, 1);
                    invLives--;
                    if (invLives <= 0) invEndGame('over', `game over — score ${invScore}`);
                }
            }
        };

        // ── Tiny in-memory filesystem, Ubuntu-flavored ──
        const mkDir = children => ({ type: 'dir', children });
        const mkFile = content => ({ type: 'file', content });
        const vfsRoot = mkDir({
            home: mkDir({
                alan: mkDir({
                    'about.txt': mkFile('I build small worlds and the software around them.\nMichigan — salmon rivers, storm coasts, long winters.'),
                    'links.txt': mkFile('github.com/doppiscantsleep\nalandeboer.computer'),
                    '.bashrc': mkFile('# nothing to see here\nalias ll="ls -la"\nalias clark="echo good boy"'),
                    worlds: mkDir({
                        'room.world': mkFile('The Room — a night-lit desk, city lights through the window. A guitar by the chair. Click it and Clark comes to listen. Click the window and a storm crosses the city. A string of lights hangs across the room. Click it and the room shifts warm, cool, or out. A short rack stands in the corner. Click it and a packet crosses the room. Click his bed and he curls up and dreams of the other worlds.'),
                        'forest.world': mkFile('The Woods — a campfire clearing, seasons turning through the pines.'),
                        'northpole.world': mkFile('North Pole — a Christmas snow walk. Arrows to move, space to jump.'),
                        'river.world': mkFile('The River — a dam, salmon running, anglers on the bank.'),
                        'apiary.world': mkFile('The Apiary — hives, honey, a very interested bear.'),
                        'tavern.world': mkFile('The Tavern — firelit, a cauldron, a cat who owns the place.'),
                        'video.world': mkFile('Video Store — fluorescent-lit, Friday-night VHS energy.'),
                        'tillson.world': mkFile('Tillson St — Halloween night in Romeo, Michigan.'),
                        'recall.world': mkFile('Total Recall — a Mars colony pod, a Rekall chair, a reactor on the horizon.'),
                        'hunt.world': mkFile('The Hunt — a pack of beagles working a rabbit trail through the Michigan woods.'),
                        'pasture.world': mkFile('The Pasture — Blade, Frank, Murray, and Tilly. Click the gate and Clark comes to the fence.'),
                        'shop.world': mkFile('The Shop — a December bench of used gear. Click a pedal for the price. Click the amp and Clark looks over.'),
                        'hockey.world': mkFile('Blue Line — a 16-bit ice hockey rink. Arrows to skate, Z to shoot, X to pass, C to check, Tab to switch.'),
                        'coldfront.world': mkFile('Cold Front — a 16-bit street brawl. Arrows to move, Z to punch, X to kick, C to jump.'),
                        'yarddash.world': mkFile('Yard Dash — a 16-bit backyard run. Arrows to run, Z to jump, X to dash, Down to roll.'),
                        'bridleroad.world': mkFile('Bridle Road — a 16-bit pasture hack-and-slash. Arrows to move, Z to swing, X to jump or mount, C for magic.'),
                        'saltline.world': mkFile('Salt Line — a 16-bit night road race. Arrows to steer, Up for gas, Down to brake, Z to kick, X for a draft burst.'),
                        'coldaisle.world': mkFile('Cold Aisle — a 16-bit run-and-gun. Arrows to move and aim, Z to fire, X to jump, C to lock, Down to crouch.'),
                        'squallline.world': mkFile('Squall Line — a 16-bit flying shooter. Arrows to fly, Z to fire, X to bomb, C to swap weapons.'),
                        'win31.world': mkFile('Windows for Workgroups 3.11 — a teal desktop, Program Manager, and a few working apps. File, Exit Windows returns to the room.'),
                    }),
                    projects: mkDir({
                        'alandeboer.computer': mkDir({
                            'README.md': mkFile('A three.js site with 20 worlds, a 16-bit hockey rink, a street brawl, a backyard run, a pasture hack-and-slash, a night road race, a data-hall run-and-gun, a farm-country flying shooter, a Windows 3.11 desktop, and a beagle named Clark.\nBuilt in the browser, no build step, no backend.'),
                        }),
                    }),
                }),
            }),
        });
        let cwd = ['home', 'alan'];
        const vfsNode = path => {
            let n = vfsRoot;
            for (const seg of path) {
                if (!n || n.type !== 'dir' || !n.children[seg]) return null;
                n = n.children[seg];
            }
            return n;
        };
        const resolvePath = raw => {
            let segs = raw.startsWith('/') ? [] : cwd.slice();
            for (const part of raw.split('/')) {
                if (!part || part === '.') continue;
                else if (part === '..') segs.pop();
                else if (part === '~') segs = ['home', 'alan'];
                else segs.push(part);
            }
            return segs;
        };
        const pathStr = segs => segs.join('/') === 'home/alan' ? '~'
            : ('/' + segs.join('/')).replace(/^\/home\/alan\//, '~/');
        const themeWords = {
            room: 'room', woods: 'forest', forest: 'forest', northpole: 'northPole',
            pole: 'northPole', christmas: 'northPole', river: 'river',
            apiary: 'apiary', bees: 'apiary', tavern: 'tavern',
            video: 'video', videostore: 'video', tillson: 'tillson', halloween: 'tillson',
            recall: 'recall', totalrecall: 'recall', mars: 'recall', rekall: 'recall',
            hunt: 'hunt', beagles: 'hunt', rabbits: 'hunt', pack: 'hunt', chase: 'hunt',
            pasture: 'pasture', paddock: 'pasture', horses: 'pasture',
            blade: 'pasture', frank: 'pasture', murray: 'pasture', tilly: 'pasture',
            shop: 'shop', gear: 'shop', used: 'shop', pedals: 'shop',
            hockey: 'hockey', rink: 'hockey', blueline: 'hockey', ice: 'hockey',
            coldfront: 'coldFront', street: 'coldFront', brawl: 'coldFront', reed: 'coldFront',
            yarddash: 'yardDash', yard: 'yardDash', dash: 'yardDash', clarkrun: 'yardDash',
            bridleroad: 'bridleRoad', bridle: 'bridleRoad', wren: 'bridleRoad',
            saltline: 'saltLine', salt: 'saltLine', nell: 'saltLine',
            coldaisle: 'coldAisle', aisle: 'coldAisle', june: 'coldAisle',
            squallline: 'squallLine', squall: 'squallLine', mara: 'squallLine', kestrel: 'squallLine',
            win31: 'win31', win311: 'win31', windows: 'win31', wfw: 'win31',
        };
        const manPages = {
            ls: 'list directory contents', cd: 'change the working directory',
            cat: 'print a file to the screen', pwd: 'print working directory',
            mkdir: 'make a directory', touch: 'create an empty file',
            rm: 'remove a file', echo: 'print text, or > file to write it',
            curl: 'transfer data from a URL', wget: 'fetch a URL to the screen',
            ping: 'send requests to a host and time the replies',
            traceroute: 'trace a packet across the room to clark',
            nslookup: 'query DNS for a hostname', neofetch: 'show system info, with flair',
            theme: 'switch the 3d scene: theme <name>', clark: 'summon a howl',
            history: 'list previously run commands', ps: 'list running processes',
        };
        const execTerm = raw => {
            const cmd = raw.trim();
            termEcho('$ ' + cmd, '#7ee787');
            if (cmd) { termCmdHistory.push(cmd); if (termCmdHistory.length > 60) termCmdHistory.shift(); }
            const rawParts = cmd.split(/\s+/);
            const parts = cmd.toLowerCase().split(/\s+/);
            switch (parts[0]) {
                case '': break;
                case 'help':
                    termEcho('files: ls · cd · pwd · cat · mkdir · touch · rm · echo', '#e6edf3');
                    termEcho('system: whoami · hostname · uname · date · uptime · ps · df · free', '#e6edf3');
                    termEcho('more: neofetch · history · man <cmd> · clear', '#e6edf3');
                    termEcho('network: curl · ping · nslookup · traceroute · ifconfig', '#e6edf3');
                    termEcho('site: about · links · worlds · theme <name> · clark · rewind', '#e6edf3');
                    termEcho('games: snake · invaders', '#e6edf3');
                    break;
                case 'whoami':
                    termEcho('alan', '#e6edf3');
                    break;
                case 'about':
                    for (const ln of aboutLines) if (ln[0]) termEcho(ln[0], ln[1]);
                    break;
                case 'links':
                case 'github':
                    termEcho('opening github.com/doppiscantsleep …', '#79c0ff');
                    window.open('https://github.com/doppiscantsleep', '_blank');
                    break;
                case 'worlds':
                    termEcho('room · forest · northpole · river · apiary', '#79c0ff');
                    termEcho('tavern · video · tillson · recall · hunt · pasture · shop · hockey · coldfront · yarddash · bridleroad · saltline · coldaisle · squallline · win31', '#79c0ff');
                    termEcho('switch with: theme <name>', '#5a6373');
                    break;
                case 'theme': {
                    const th2 = themeWords[parts[1]];
                    if (th2) {
                        setTheme(th2);
                        termEcho(`now entering: ${parts[1]}`, '#ffa657');
                    } else {
                        termEcho(`unknown world: ${parts[1] || '?'} (try worlds)`, '#ff7b72');
                    }
                    break;
                }
                case 'clark':
                case 'aroo':
                    termEcho('⌐■-■  arooooooo', '#ffa657');
                    dogState.mode = 'howling';
                    dogState.howlUntil = clock.getElapsedTime() + 2.4;
                    if (soundOn && audioCtx) aroo();
                    break;
                case 'rewind':
                    termEcho('be kind. rewinding …', '#ffd23e');
                    if (soundOn && audioCtx) rewind();
                    break;
                case 'sudo':
                    termEcho('alan is not in the sudoers file.', '#ff7b72');
                    termEcho('this incident will be reported to clark.', '#ff7b72');
                    break;
                case 'clear':
                    termHistory = [];
                    break;
                case 'snake':
                    termEcho('arrow keys to steer · q to quit', '#5a6373');
                    startSnake();
                    break;
                case 'invaders':
                case 'space':
                    termEcho('arrows to move · space to fire · q to quit', '#5a6373');
                    startInvaders();
                    break;

                // ── filesystem ──
                case 'pwd':
                    termEcho(pathStr(cwd), '#e6edf3');
                    break;
                case 'ls': {
                    const argPath = rawParts[1] && !rawParts[1].startsWith('-') ? resolvePath(rawParts[1]) : cwd;
                    const node = vfsNode(argPath);
                    if (!node) { termEcho(`ls: cannot access '${rawParts[1]}': No such file or directory`, '#ff7b72'); break; }
                    if (node.type === 'file') { termEcho(argPath[argPath.length - 1], '#e6edf3'); break; }
                    const names = Object.keys(node.children).sort();
                    if (names.length) termEcho(names.map(n2 => node.children[n2].type === 'dir' ? `${n2}/` : n2).join('  '), '#79c0ff');
                    break;
                }
                case 'cd': {
                    const target = rawParts[1] ? resolvePath(rawParts[1]) : ['home', 'alan'];
                    const node = vfsNode(target);
                    if (!node) termEcho(`cd: no such file or directory: ${rawParts[1]}`, '#ff7b72');
                    else if (node.type !== 'dir') termEcho(`cd: not a directory: ${rawParts[1]}`, '#ff7b72');
                    else cwd = target;
                    break;
                }
                case 'cat': {
                    if (!rawParts[1]) { termEcho('usage: cat <file>', '#ff7b72'); break; }
                    const node = vfsNode(resolvePath(rawParts[1]));
                    if (!node) termEcho(`cat: ${rawParts[1]}: No such file or directory`, '#ff7b72');
                    else if (node.type === 'dir') termEcho(`cat: ${rawParts[1]}: Is a directory`, '#ff7b72');
                    else for (const ln of node.content.split('\n')) termEcho(ln, '#e6edf3');
                    break;
                }
                case 'mkdir': {
                    if (!rawParts[1]) { termEcho('usage: mkdir <name>', '#ff7b72'); break; }
                    const parent = vfsNode(cwd);
                    if (parent && !parent.children[rawParts[1]]) parent.children[rawParts[1]] = mkDir({});
                    break;
                }
                case 'touch': {
                    if (!rawParts[1]) { termEcho('usage: touch <name>', '#ff7b72'); break; }
                    const parent = vfsNode(cwd);
                    if (parent && !parent.children[rawParts[1]]) parent.children[rawParts[1]] = mkFile('');
                    break;
                }
                case 'rm': {
                    if (!rawParts[1]) { termEcho('usage: rm <name>', '#ff7b72'); break; }
                    const parent = vfsNode(cwd);
                    if (parent && parent.children[rawParts[1]]) delete parent.children[rawParts[1]];
                    else termEcho(`rm: cannot remove '${rawParts[1]}': No such file or directory`, '#ff7b72');
                    break;
                }
                case 'echo': {
                    const rest = rawParts.slice(1).join(' ');
                    const gtIdx = rest.indexOf('>');
                    if (gtIdx !== -1) {
                        const text = rest.slice(0, gtIdx).trim().replace(/^"|"$/g, '');
                        const fname = rest.slice(gtIdx + 1).trim();
                        const parent = vfsNode(cwd);
                        if (fname && parent) parent.children[fname] = mkFile(text);
                    } else {
                        termEcho(rest, '#e6edf3');
                    }
                    break;
                }

                // ── system ──
                case 'hostname':
                    termEcho('computer', '#e6edf3');
                    break;
                case 'uname':
                    termEcho(parts[1] === '-a'
                        ? 'Linux computer 6.8.0-alandeboer #1 SMP canvas-tty x86_64 GNU/Linux'
                        : 'Linux', '#e6edf3');
                    break;
                case 'lsb_release':
                    termEcho('Distributor ID: Ubuntu', '#e6edf3');
                    termEcho('Description:    Ubuntu 24.04.1 LTS (browser edition)', '#e6edf3');
                    termEcho('Release:        24.04    Codename: noble', '#e6edf3');
                    break;
                case 'date':
                    termEcho(new Date().toString(), '#e6edf3');
                    break;
                case 'uptime': {
                    const secs = clock.getElapsedTime() | 0;
                    termEcho(`up ${(secs / 60) | 0}m ${secs % 60}s, 1 user, load average: 0.42, 0.31, 0.19`, '#e6edf3');
                    break;
                }
                case 'history':
                    termCmdHistory.forEach((h2, i2) => termEcho(`  ${i2 + 1}  ${h2}`, '#e6edf3'));
                    break;
                case 'ps':
                    termEcho('USER   PID  CMD', '#e6edf3');
                    termEcho('alan     1  /sbin/init', '#9aa4b2');
                    termEcho('alan    42  three.js render-loop', '#9aa4b2');
                    termEcho('alan    88  dog-ai.service (clark)', '#9aa4b2');
                    termEcho('alan   103  audio.worklet (ambient)', '#9aa4b2');
                    termEcho('alan   777  you', '#9aa4b2');
                    break;
                case 'df':
                    termEcho('Filesystem       Size  Used Avail Use% Mounted on', '#e6edf3');
                    termEcho('/dev/imagination 1.0P   42G  958G   1% /', '#9aa4b2');
                    break;
                case 'free':
                    termEcho('             total       used       free', '#e6edf3');
                    termEcho('Mem:        16384Mi     4096Mi    12288Mi', '#9aa4b2');
                    break;
                case 'apt':
                case 'apt-get':
                    termEcho("this isn't a real package manager — nice try though", '#ff7b72');
                    break;
                case 'man': {
                    const page = manPages[parts[1]];
                    termEcho(page ? `${parts[1]}: ${page}` : `No manual entry for ${parts[1] || ''}`, page ? '#e6edf3' : '#ff7b72');
                    break;
                }
                case 'neofetch': {
                    const upSecs = clock.getElapsedTime() | 0;
                    const art = ["   ,   ,     ", "  ('\\_/')    ", "  ('.'.)     ", "  (\")_(\")    "];
                    const info = [
                        'alan@computer', '-------------',
                        'OS: Ubuntu-ish 24.04 (browser edition)',
                        'Host: alandeboer.computer', 'Kernel: three.js r160',
                        `Uptime: ${(upSecs / 60) | 0}m`, 'Shell: fakebash 1.0',
                        `Theme: ${theme}`, 'Terminal: canvas-tty',
                    ];
                    for (let i2 = 0; i2 < info.length; i2++) {
                        termEcho(`${art[i2] || '              '} ${info[i2]}`, i2 < art.length ? '#ffa657' : '#e6edf3');
                    }
                    break;
                }

                // ── network — real requests, browser-sandboxed ──
                case 'curl':
                case 'wget': {
                    const url = rawParts[1];
                    if (!url) { termEcho(`usage: ${parts[0]} <url>`, '#ff7b72'); break; }
                    const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
                    termEcho(`connecting to ${target} …`, '#5a6373');
                    fetch(target).then(r => r.text().then(txt => ({ ok: r.ok, status: r.status, txt })))
                        .then(({ ok, status, txt }) => {
                            termEcho(`HTTP/1.1 ${status}`, ok ? '#7ee787' : '#ffa657');
                            termEcho(txt.replace(/\s+/g, ' ').trim().slice(0, 220) || '(empty body)', '#9aa4b2');
                        })
                        .catch(() => termEcho(`${parts[0]}: (7) couldn't connect — blocked by CORS or unreachable`, '#ff7b72'))
                        .finally(() => { monLastDraw = -10; });
                    break;
                }
                case 'traceroute':
                case 'tracepath':
                case 'trace': {
                    const host = rawParts[1];
                    if (host && host.toLowerCase() !== 'clark.treat-bowl.local') {
                        termEcho(`traceroute to ${host}`, '#5a6373');
                        termEcho(' 1  your-browser            0.8 ms', '#9aa4b2');
                        termEcho(' 2  cloudflare-edge         8 ms', '#9aa4b2');
                        termEcho(` 3  ${host}  12 ms`, '#79c0ff');
                        termEcho('trace complete', '#7ee787');
                    } else {
                        for (const ln of buildTraceHops()) if (ln[0]) termEcho(ln[0], ln[1]);
                    }
                    break;
                }
                case 'ping': {
                    const host = rawParts[1];
                    if (!host) { termEcho('usage: ping <host>', '#ff7b72'); break; }
                    const target = /^https?:\/\//i.test(host) ? host : `https://${host}`;
                    termEcho(`PING ${host}`, '#5a6373');
                    let sent = 0, recv = 0;
                    const doPing = () => {
                        if (sent >= 4) {
                            termEcho(`--- ${host} ping statistics ---`, '#5a6373');
                            termEcho(`${sent} packets transmitted, ${recv} received`, '#9aa4b2');
                            monLastDraw = -10;
                            return;
                        }
                        sent++;
                        const t0 = performance.now();
                        fetch(target, { mode: 'no-cors', cache: 'no-store' })
                            .then(() => { recv++; termEcho(`reply from ${host}: time=${(performance.now() - t0).toFixed(0)}ms`, '#7ee787'); })
                            .catch(() => termEcho(`request to ${host} timed out`, '#ff7b72'))
                            .finally(() => { monLastDraw = -10; setTimeout(doPing, 350); });
                    };
                    doPing();
                    break;
                }
                case 'nslookup':
                case 'dig': {
                    const host = rawParts[1];
                    if (!host) { termEcho(`usage: ${parts[0]} <host>`, '#ff7b72'); break; }
                    termEcho(`resolving ${host} via 1.1.1.1 …`, '#5a6373');
                    fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`, {
                        headers: { accept: 'application/dns-json' },
                    }).then(r => r.json()).then(data => {
                        const answers = (data.Answer || []).filter(a2 => a2.type === 1);
                        if (!answers.length) { termEcho(`no A records found for ${host}`, '#ff7b72'); return; }
                        termEcho(`Name:    ${host}`, '#e6edf3');
                        for (const a2 of answers) termEcho(`Address: ${a2.data}`, '#79c0ff');
                    }).catch(() => termEcho(`${parts[0]}: lookup failed (network unreachable)`, '#ff7b72'))
                        .finally(() => { monLastDraw = -10; });
                    break;
                }
                case 'ifconfig':
                case 'ip':
                    termEcho('eth0: flags=4163<UP,BROADCAST,RUNNING>  mtu 1500', '#e6edf3');
                    termEcho('      inet 10.0.0.42  netmask 255.255.255.0', '#9aa4b2');
                    termEcho('      ether 02:1a:4c:8e:9b:03  txqueuelen 1000', '#9aa4b2');
                    break;

                default:
                    termEcho(`command not found: ${parts[0]} (try help)`, '#ff7b72');
            }
            if (termHistory.length > 200) termHistory = termHistory.slice(-120);
        };

        // ── The MacBook: a small Slack-a-like with fake coworkers ──
        let lapZoom = false, lapZoomStart = 0, lapLastDraw = 0;
        let lapInput = '';
        let lapTyping = null;
        const slackUserColor = { you: '#7ee787', jamie: '#79c0ff', priya: '#ffa657', theo: '#d2a8ff', sam: '#ff9bce' };
        const slackChannels = {
            general: {
                topic: 'day-to-day stuff',
                members: ['jamie', 'priya'],
                messages: [
                    { user: 'jamie', text: 'hey, still up?' },
                    { user: 'you', text: 'yeah just coding' },
                    { user: 'priya', text: 'building something?' },
                    { user: 'you', text: 'always' },
                    { user: 'jamie', text: 'send the link when live' },
                ],
            },
            random: {
                topic: 'no rules',
                members: ['theo', 'sam'],
                messages: [
                    { user: 'theo', text: "anyone else's coffee gone cold" },
                    { user: 'sam', text: 'this is a support group now' },
                ],
            },
            'clark-sightings': {
                topic: 'a very good beagle',
                members: ['priya', 'theo'],
                messages: [
                    { user: 'priya', text: 'clark update: sniffing something intently' },
                    { user: 'theo', text: 'incredible work from him as always' },
                ],
            },
        };
        let slackChannel = 'general';
        const slackReplyPools = {
            clark: ['clark??', 'attach a photo!', 'good boy privileges reinstated', '10/10 beagle', "screenshot or it didn't happen"],
            hi: ['hey!', 'yo', 'sup', 'hii', 'o/'],
            work: ['ship it', 'just push to main lol', 'did you write tests? kidding, ship it', 'lgtm 🚀'],
            default: ['lol', 'based', 'wait really?', 'big if true', 'same', 'no way', '🙌', 'haha yeah', 'huh, neat'],
        };
        const pickSlackReply = text => {
            const low = text.toLowerCase();
            let pool = slackReplyPools.default;
            if (low.includes('clark')) pool = slackReplyPools.clark;
            else if (/\b(hi|hey|hello|yo)\b/.test(low)) pool = slackReplyPools.hi;
            else if (/\b(work|ship|deploy|bug|code|push)\b/.test(low)) pool = slackReplyPools.work;
            return pool[(Math.random() * pool.length) | 0];
        };
        const sendSlackMessage = raw => {
            const text = raw.trim();
            if (!text) return;
            if (text.startsWith('/')) {
                const name = text.slice(1).toLowerCase();
                if (slackChannels[name]) slackChannel = name;
                return;
            }
            const chan = slackChannels[slackChannel];
            chan.messages.push({ user: 'you', text });
            if (chan.messages.length > 40) chan.messages.shift();
            const replyUser = chan.members[(Math.random() * chan.members.length) | 0];
            lapTyping = { user: replyUser };
            setTimeout(() => {
                chan.messages.push({ user: replyUser, text: pickSlackReply(text) });
                lapTyping = null;
                lapLastDraw = -10;
            }, 700 + Math.random() * 900);
        };
        function drawSlack(elapsed) {
            const W = 620, H = 390;
            const SB = 128, MX = SB;
            mbc.textAlign = 'left';
            mbc.fillStyle = '#1e212e'; mbc.fillRect(0, 0, W, H);
            // Sidebar
            mbc.fillStyle = '#121420'; mbc.fillRect(0, 0, SB, H);
            mbc.fillStyle = '#e6edf3'; mbc.font = 'bold 12px sans-serif';
            mbc.fillText('clarkspace', 12, 20);
            mbc.font = '11px sans-serif';
            let sy = 44;
            for (const key of Object.keys(slackChannels)) {
                const active = key === slackChannel;
                if (active) { mbc.fillStyle = 'rgba(255,255,255,0.09)'; mbc.fillRect(4, sy - 13, SB - 8, 18); }
                mbc.fillStyle = active ? '#ffffff' : '#9aa4b2';
                mbc.fillText('# ' + key, 12, sy);
                sy += 21;
            }
            sy += 10;
            mbc.fillStyle = '#5a6373'; mbc.font = '10px sans-serif';
            mbc.fillText('MEMBERS', 12, sy); sy += 17;
            mbc.font = '11px sans-serif';
            for (const u of slackChannels[slackChannel].members) {
                mbc.fillStyle = '#3fb950';
                mbc.beginPath(); mbc.arc(16, sy - 4, 3, 0, Math.PI * 2); mbc.fill();
                mbc.fillStyle = '#9aa4b2';
                mbc.fillText(u, 24, sy);
                sy += 17;
            }
            // Main pane
            mbc.fillStyle = 'rgba(255,255,255,0.06)'; mbc.fillRect(MX, 0, W - MX, 1);
            mbc.fillStyle = '#e6edf3'; mbc.font = 'bold 12px sans-serif';
            mbc.fillText('# ' + slackChannel, MX + 14, 20);
            mbc.fillStyle = '#5a6373'; mbc.font = '10px sans-serif';
            mbc.fillText(slackChannels[slackChannel].topic, MX + 14, 33);
            mbc.textAlign = 'right';
            mbc.fillText('esc to close', W - 10, 14);
            mbc.textAlign = 'left';
            mbc.fillStyle = 'rgba(255,255,255,0.06)'; mbc.fillRect(MX, 40, W - MX, 1);
            // Messages
            const msgs = slackChannels[slackChannel].messages;
            const rowH = 28;
            const maxRows = Math.max(1, Math.floor((H - 40 - 44 - 18) / rowH));
            const shown = msgs.slice(-maxRows);
            let my = 58;
            for (const m of shown) {
                mbc.fillStyle = slackUserColor[m.user] || '#9aa4b2';
                mbc.font = 'bold 11px sans-serif';
                mbc.fillText(m.user, MX + 14, my);
                mbc.fillStyle = '#c9d1d9';
                mbc.font = '11px sans-serif';
                mbc.fillText(m.text.length > 68 ? m.text.slice(0, 67) + '…' : m.text, MX + 14, my + 13);
                my += rowH;
            }
            // Typing indicator
            if (lapTyping) {
                mbc.fillStyle = '#5a6373'; mbc.font = 'italic 10px sans-serif';
                mbc.fillText(`${lapTyping.user} is typing…`, MX + 14, H - 42);
            }
            // Composer
            mbc.fillStyle = '#262a38'; mbc.fillRect(MX + 10, H - 32, W - MX - 20, 24);
            const cursor = Math.floor(elapsed * 2.5) % 2 === 0 ? '▍' : '';
            const dispInput = lapInput.length > 48 ? '…' + lapInput.slice(-47) : lapInput;
            mbc.fillStyle = lapInput ? '#e6edf3' : '#5a6373';
            mbc.font = '11px sans-serif';
            mbc.fillText(lapInput ? dispInput + cursor : `Message #${slackChannel}`, MX + 18, H - 16);
        }
        window.addEventListener('keydown', e => {
            if (!monZoom && !lapZoom) return;
            if (document.activeElement === mobileInputEl) return;   // the mobile bar handles its own input
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key === 'Escape') {
                monZoom = false; lapZoom = false; snakeActive = false; invActive = false;
            } else if (monZoom && snakeActive) {
                if (e.key === 'ArrowUp' && snakeDir.y !== 1) snakeNextDir = { x: 0, y: -1 };
                else if (e.key === 'ArrowDown' && snakeDir.y !== -1) snakeNextDir = { x: 0, y: 1 };
                else if (e.key === 'ArrowLeft' && snakeDir.x !== 1) snakeNextDir = { x: -1, y: 0 };
                else if (e.key === 'ArrowRight' && snakeDir.x !== -1) snakeNextDir = { x: 1, y: 0 };
                else if (e.key === 'q' || snakeOver) snakeActive = false;
                else return;
            } else if (monZoom && invActive) {
                if (invState !== 'playing') {
                    invActive = false;
                } else if (e.key === 'ArrowLeft') {
                    invPlayerX = Math.max(40, invPlayerX - 28);
                } else if (e.key === 'ArrowRight') {
                    invPlayerX = Math.min(984, invPlayerX + 28);
                } else if (e.key === ' ' || e.key === 'ArrowUp') {
                    if (!invBullets.some(b => b.isPlayer)) invBullets.push({ x: invPlayerX, y: 388, vy: 320, isPlayer: true });
                } else if (e.key === 'q') {
                    invActive = false;
                } else {
                    return;
                }
            } else if (monZoom) {
                if (e.key === 'Enter') {
                    const v = termInput;
                    termInput = '';
                    termHistIdx = -1;
                    execTerm(v);
                } else if (e.key === 'ArrowUp') {
                    if (termCmdHistory.length) {
                        termHistIdx = termHistIdx === -1 ? termCmdHistory.length - 1 : Math.max(0, termHistIdx - 1);
                        termInput = termCmdHistory[termHistIdx];
                    }
                } else if (e.key === 'ArrowDown') {
                    if (termHistIdx !== -1) {
                        termHistIdx = termHistIdx + 1 >= termCmdHistory.length ? -1 : termHistIdx + 1;
                        termInput = termHistIdx === -1 ? '' : termCmdHistory[termHistIdx];
                    }
                } else if (e.key === 'Backspace') {
                    termInput = termInput.slice(0, -1);
                } else if (e.key.length === 1 && termInput.length < 100) {
                    termInput += e.key;
                } else {
                    return;
                }
            } else if (lapZoom) {
                if (e.key === 'Enter') {
                    const v = lapInput;
                    lapInput = '';
                    sendSlackMessage(v);
                } else if (e.key === 'Backspace') {
                    lapInput = lapInput.slice(0, -1);
                } else if (e.key.length === 1 && lapInput.length < 80) {
                    lapInput += e.key;
                } else {
                    return;
                }
            }
            e.preventDefault();
            monLastDraw = -10; lapLastDraw = -10;   // repaint on the next frame
        });

        // ── Mobile keyboard bar: touch devices have no physical keyboard, so the
        // terminal/laptop apps get a small on-screen input that pops the OS keyboard ──
        const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
        // Shown once, on a touch screen, then remembered. The little corner
        // hint is hidden on a phone, so this is how a first visit learns the scene.
        const TOUCH_HINT_KEY = 'alandeboer-touch-hint';
        const touchHintEl = document.getElementById('touch-hint');
        const touchHintCopyEl = document.getElementById('touch-hint-copy');
        let touchHintDone = false;
        try { touchHintDone = localStorage.getItem(TOUCH_HINT_KEY) === 'seen'; } catch (e) { touchHintDone = true; }
        let touchHintTimer = 0;
        const touchHintText = th => {
            if (th === 'northPole') return 'left and right to walk<br>jump to hop<br>the buttons sit along the bottom';
            if (th === 'pasture') return 'drag to look around<br>pinch to zoom<br>tap a horse, or the gate, and clark comes over';
            if (th === 'shop') return 'drag to look around<br>pinch to zoom<br>tap a pedal for the price, or tap the amp';
            if (th === 'hockey') return 'skate with the pad<br>shoot, pass, check, switch<br>start drops the puck';
            if (th === 'coldFront') return 'move with the pad<br>punch, kick, jump<br>start walks the street';
            if (th === 'yardDash') return 'run with the pad<br>jump, dash, roll<br>start hits the yard';
            if (th === 'bridleRoad') return 'move with the pad<br>axe, jump, magic<br>start takes the road';
            if (th === 'saltLine') return 'steer with the pad<br>hold gas, tap brake<br>kick, draft, start';
            if (th === 'coldAisle') return 'move and aim with the pad<br>hold fire, tap jump<br>lock, crouch, start';
            if (th === 'squallLine') return 'fly with the pad<br>hold fire, tap bomb<br>swap weapons, start';
            if (th === 'win31') return 'log on with OK<br>open a group, then an app<br>the world row still switches scenes';
            if (th === 'room') return 'drag to look around<br>pinch to zoom<br>tap clark, his bed, the monitor, the guitar, the window, the lights, or the rack';
            return 'drag to look around<br>pinch to zoom<br>tap clark, or anything with a little life in it';
        };
        const dismissTouchHint = () => {
            if (touchHintDone) return;
            touchHintDone = true;
            clearTimeout(touchHintTimer);
            touchHintEl.classList.add('hidden');
            try { localStorage.setItem(TOUCH_HINT_KEY, 'seen'); } catch (e) {}
        };
        const refreshTouchHint = th => {
            if (touchHintDone || !isTouchDevice) return;
            touchHintCopyEl.innerHTML = touchHintText(th);
            if (!touchHintEl.classList.contains('hidden')) return;
            touchHintEl.classList.remove('hidden');
            touchHintTimer = setTimeout(dismissTouchHint, 20000);
        };
        document.getElementById('touch-hint-ok').addEventListener('click', dismissTouchHint);
        const mobileBar = document.getElementById('mobile-bar');
        const mobileInputEl = document.getElementById('mobile-input');
        let mobileBarShown = false;
        let mobileBarSnakeMode = 'none';
        const submitMobileInput = () => {
            const v = mobileInputEl.value;
            mobileInputEl.value = '';
            if (monZoom && snakeActive) {
                const k = v.trim().toLowerCase();
                if (k === 'w' && snakeDir.y !== 1) snakeNextDir = { x: 0, y: -1 };
                else if (k === 's' && snakeDir.y !== -1) snakeNextDir = { x: 0, y: 1 };
                else if (k === 'a' && snakeDir.x !== 1) snakeNextDir = { x: -1, y: 0 };
                else if (k === 'd' && snakeDir.x !== -1) snakeNextDir = { x: 1, y: 0 };
                else if (k === 'q' || snakeOver) snakeActive = false;
            } else if (monZoom && invActive) {
                const k = v.trim().toLowerCase();
                if (invState !== 'playing') invActive = false;
                else if (k === 'a') invPlayerX = Math.max(40, invPlayerX - 28);
                else if (k === 'd') invPlayerX = Math.min(984, invPlayerX + 28);
                else if (k === 'f' || k === ' ') { if (!invBullets.some(b => b.isPlayer)) invBullets.push({ x: invPlayerX, y: 388, vy: 320, isPlayer: true }); }
                else if (k === 'q') invActive = false;
            } else if (monZoom) { termInput = ''; termHistIdx = -1; execTerm(v); }
            else if (lapZoom) { lapInput = ''; sendSlackMessage(v); }
            monLastDraw = -10; lapLastDraw = -10;
        };
        mobileInputEl.addEventListener('input', () => {
            if (monZoom) termInput = mobileInputEl.value;
            else if (lapZoom) lapInput = mobileInputEl.value;
            monLastDraw = -10; lapLastDraw = -10;
        });
        mobileInputEl.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); submitMobileInput(); }
            e.stopPropagation();
        });
        document.getElementById('mobile-send').addEventListener('click', submitMobileInput);
        document.getElementById('mobile-close').addEventListener('click', () => { monZoom = false; lapZoom = false; snakeActive = false; invActive = false; });

        function drawAbout(elapsed) {
            const W = 1024, H = 440;
            mc.textAlign = 'left';
            mc.fillStyle = '#0d1117'; mc.fillRect(0, 0, W, H);
            mc.fillStyle = '#10141b'; mc.fillRect(0, 0, W, 30);
            mc.fillStyle = '#8a93a3'; mc.font = '13px monospace';
            mc.fillText('alan@computer — ~/terminal', 18, 20);
            if (snakeActive) {
                mc.font = 'bold 16px monospace';
                mc.fillStyle = '#7ee787';
                mc.fillText(`snake — score ${snakeScore}`, 34, 56);
                if (snakeOver) {
                    mc.fillStyle = '#ff7b72';
                    mc.fillText('game over — any key to return', 260, 56);
                }
                const GX0 = 34, GY0 = 72, CELL = 26;
                mc.strokeStyle = 'rgba(150,170,230,0.35)';
                mc.strokeRect(GX0 - 2, GY0 - 2, SNAKE_COLS * CELL + 4, SNAKE_ROWS * CELL + 4);
                mc.fillStyle = '#ffa657';
                mc.fillRect(GX0 + snakeFood.x * CELL + 3, GY0 + snakeFood.y * CELL + 3, CELL - 6, CELL - 6);
                for (let i = snakeBody.length - 1; i >= 0; i--) {
                    const seg = snakeBody[i];
                    mc.fillStyle = i === 0 ? '#e6edf3' : '#7ee787';
                    mc.fillRect(GX0 + seg.x * CELL + 2, GY0 + seg.y * CELL + 2, CELL - 4, CELL - 4);
                }
                return;
            }
            if (invActive) {
                mc.font = 'bold 16px monospace';
                mc.fillStyle = '#7ee787';
                mc.fillText(`space invaders — score ${invScore}`, 34, 56);
                mc.fillStyle = '#ffa657';
                mc.fillText('lives: ' + '●'.repeat(Math.max(0, invLives)), 640, 56);
                if (invState === 'over') {
                    mc.fillStyle = '#ff7b72';
                    mc.fillText('GAME OVER — any key to return', 34, 420);
                } else if (invState === 'win') {
                    mc.fillStyle = '#7ee787';
                    mc.fillText('YOU WIN — any key to return', 34, 420);
                }
                for (const g of invGrid) {
                    if (!g.alive) continue;
                    const p = invCellPos(g);
                    mc.fillStyle = g.r % 2 === 0 ? '#79c0ff' : '#d2a8ff';
                    mc.fillRect(p.x, p.y, INV_CW, INV_CH);
                }
                mc.fillStyle = '#e6edf3';
                mc.fillRect(invPlayerX - 20, 392, 40, 8);
                mc.fillRect(invPlayerX - 5, 386, 10, 8);
                for (const b of invBullets) {
                    mc.fillStyle = b.isPlayer ? '#7ee787' : '#ff7b72';
                    mc.fillRect(b.x - 2, b.y - 6, 4, 12);
                }
                return;
            }
            mc.font = '19px monospace';
            // the intro types itself out; once you've used the shell it's instant
            let lines = termHistory;
            const introDone = termHistory.length !== aboutLines.length || elapsed * 5 >= aboutLines.length;
            if (!introDone) lines = lines.slice(0, Math.max(1, Math.floor(elapsed * 5)));
            const view = lines.slice(-12);
            for (let i = 0; i < view.length; i++) {
                if (view[i][0]) {
                    mc.fillStyle = view[i][1];
                    mc.fillText(view[i][0], 34, 72 + i * 27);
                }
            }
            if (introDone) {
                mc.fillStyle = '#7ee787';
                const cur = Math.floor(elapsed * 2.5) % 2 === 0 ? '▍' : '';
                mc.fillText('$ ' + termInput + cur, 34, 72 + Math.min(view.length, 12) * 27);
            }
        }
        drawMonitor(0);
        const monTex = new THREE.CanvasTexture(monCanvas);
        const monScrMat = new THREE.MeshBasicMaterial({ map: monTex });
        const monScr = new THREE.Mesh(new THREE.BoxGeometry(MOW, MOH, 0.012), monScrMat);
        monScr.position.set(MOX, MOY, MOZ + 0.008);
        addTarget.add(monScr);
        let monLastDraw = 0;
        // generous invisible click target over the whole monitor face
        const monHit = new THREE.Mesh(
            new THREE.PlaneGeometry(MOW + 0.12, MOH + 0.14),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        monHit.position.set(MOX, MOY, MOZ + 0.03);
        addTarget.add(monHit);
        // click-to-zoom state: fly in to read, click anywhere to fly back
        let monZoom = false, monZoomStart = 0, zoomSaved = null, zoomSavedFrom = null;
        const zoomCamTo = new THREE.Vector3(MOX, MOY + 0.01, MOZ + 0.86);
        const zoomTgtTo = new THREE.Vector3(MOX, MOY, MOZ);
        // Screen tint endpoints for color slider
        const scrCool = new THREE.Color(0xdfe8ff);
        const scrWarm = new THREE.Color(0xffd9ae);

        // ── Sticky notes on monitor bezel ──
        const sticky = (color, x, y, rz) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.055),
                new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.18 }));
            m.position.set(x, y, MOZ + 0.016);
            m.rotation.z = rz;
            addTarget.add(m);
        };
        sticky(0xd8c84a, MOX + MOW/2 + 0.048, MOY + 0.16, 0.10);
        sticky(0x7ad8a0, MOX + MOW/2 + 0.052, MOY + 0.07, -0.07);
        sticky(0xd88a7a, MOX - MOW/2 - 0.046, MOY + 0.20, 0.06);

        // ── Desk speakers (flanking the monitor, toed in) ──
        const spk = (x, ry) => {
            box(0.11, 0.17, 0.10, lm(0x14141a), x, DY + 0.115, -0.34, 0, ry, 0);
            const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 10), lm(0x26262e));
            cone.rotation.x = Math.PI / 2; cone.rotation.z = -ry;
            cone.position.set(x + Math.sin(ry) * 0.052, DY + 0.155, -0.34 + Math.cos(ry) * 0.052);
            addTarget.add(cone);
            const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 8), lm(0x303040));
            tw.rotation.x = Math.PI / 2; tw.rotation.z = -ry;
            tw.position.set(x + Math.sin(ry) * 0.052, DY + 0.075, -0.34 + Math.cos(ry) * 0.052);
            addTarget.add(tw);
            box(0.010, 0.008, 0.005, lm(0x041004, 0x22ff66, 1.2), x + Math.sin(ry)*0.054 + 0.035, DY + 0.045, -0.30);
        };
        spk(-0.94, 0.22);
        spk(0.58, -0.20);

        addTarget = roomGroup; // ── floor lamp stays inside ──

        // ── Floor Lamp ──
        const LX = -1.45, LZ = 0.2;
        const lampMat = lm(0x141414);
        rmCylinder(0.16,0.17,0.035,rmIron,LX,0.025,LZ);
        rmCylinder(0.017,0.024,1.53,rmBrass,LX,0.80,LZ);
        rmRound(LX,1.89,LZ,0.023,0.035,0.023,rmBrass);

        const lampShadeMat = new THREE.MeshLambertMaterial({
            color: 0xd3c9aa,
            map: asTex(weaveCv,8,3),
            emissive: new THREE.Color(0x441a00),
            emissiveIntensity: 0.6,
            side: THREE.DoubleSide,
        });
        const rmShadeGeo=new THREE.CylinderGeometry(0.15,0.27,0.32,96,1,true),rmShadePos=rmShadeGeo.attributes.position;
        for(let i=0;i<rmShadePos.count;i++) {
            const a=Math.atan2(rmShadePos.getZ(i),rmShadePos.getX(i)),pleat=1+Math.cos(a*48)*0.025;
            rmShadePos.setX(i,rmShadePos.getX(i)*pleat);rmShadePos.setZ(i,rmShadePos.getZ(i)*pleat);
        }
        rmShadeGeo.computeVertexNormals();
        const lampShade = new THREE.Mesh(rmShadeGeo, lampShadeMat);
        lampShade.position.set(LX, 1.715, LZ);
        addTarget.add(lampShade);
        for(const [r,y] of [[0.15,1.875],[0.27,1.555]]) {
            const piping=new THREE.Mesh(new THREE.TorusGeometry(r,0.006,6,64),rmBrass);piping.rotation.x=Math.PI/2;piping.position.set(LX,y,LZ);roomGroup.add(piping);
        }

        // ═══════════════════════════════
        //  FOREST THEME (scenery button)
        // ═══════════════════════════════
        addTarget = forestGroup;

        // ── Mossy forest floor ──
        const fgCanvas = document.createElement('canvas');
        fgCanvas.width = 256; fgCanvas.height = 256;
        const fgc = fgCanvas.getContext('2d');
        fgc.fillStyle = '#2c4720'; fgc.fillRect(0, 0, 256, 256);
        const mossTones = ['#26401b', '#33512a', '#2a4a1e', '#3a5a2e', '#243c18'];
        for (let i = 0; i < 900; i++) {
            fgc.fillStyle = mossTones[(Math.random() * mossTones.length) | 0];
            fgc.fillRect(Math.random()*256, Math.random()*256, 2 + Math.random()*5, 2 + Math.random()*5);
        }
        for (let i = 0; i < 14; i++) {  // dirt patches
            fgc.fillStyle = `rgba(74,58,38,${0.22 + Math.random()*0.3})`;
            fgc.beginPath();
            fgc.arc(Math.random()*256, Math.random()*256, 6 + Math.random()*14, 0, Math.PI*2);
            fgc.fill();
        }
        const fgTex = new THREE.CanvasTexture(fgCanvas);
        fgTex.wrapS = fgTex.wrapT = THREE.RepeatWrapping;
        fgTex.repeat.set(4.4, 4.4);
        fgTex.colorSpace = THREE.SRGBColorSpace;
        fgTex.anisotropy = MAX_ANISO;
        const forestGround = new THREE.Mesh(new THREE.PlaneGeometry(26, 26),
            new THREE.MeshStandardMaterial({ map: fgTex, roughness: 1.0 }));
        forestGround.rotation.x = -Math.PI / 2;
        forestGround.receiveShadow = true;
        addTarget.add(forestGround);

        // ── Pine trees ringing the clearing ──
        const trunkMat = lm(0x3a2a16);
        const pineMats = [lm(0x274018), lm(0x2e4a1f), lm(0x21381a)];
        const pine = (x, z, s) => {
            const mat = pineMats[(Math.random() * pineMats.length) | 0];
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06*s, 0.10*s, 0.8*s, 6), trunkMat);
            trunk.position.set(x, 0.4*s, z);
            trunk.castShadow = trunk.receiveShadow = true;
            addTarget.add(trunk);
            [[0.62, 0.95, 0.95], [0.46, 0.85, 1.55], [0.30, 0.75, 2.10]].forEach(([r, h, y]) => {
                const cone = new THREE.Mesh(new THREE.ConeGeometry(r*s, h*s, 7), mat);
                cone.position.set(x, y*s, z);
                cone.castShadow = cone.receiveShadow = true;
                addTarget.add(cone);
            });
            return trunk;
        };
        // Ring sits beyond the default orbit radius (~6) so the camera never clips a tree
        const forestTreeTrunks = [];
        for (let i = 0; i < 26; i++) {
            const a = (i / 26) * Math.PI * 2 + Math.random() * 0.4;
            const r = 9.6 + Math.random() * 2.2;
            forestTreeTrunks.push(pine(Math.sin(a) * r, Math.cos(a) * r, 0.9 + Math.random() * 1.3));
        }

        // ── Seasonal dressing: blossoms (spring) + snow caps (winter) on every
        //    tree, leaf litter (autumn) on the ground, opacity driven by the
        //    season slider each frame. Never touches the shared pine materials.
        const seasonBlossoms = [];
        const seasonSnowCaps = [];
        forestTreeTrunks.forEach(trunk => {
            const s = trunk.position.y / 0.4;   // trunk center sits at 0.4*s (see pine())
            const topY = trunk.position.y + s * 1.7;
            const blossomGrp = new THREE.Group();
            blossomGrp.position.set(trunk.position.x, topY, trunk.position.z);
            for (let k = 0; k < 5; k++) {
                const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 * s + Math.random() * 0.05 * s, 0),
                    lm(Math.random() < 0.6 ? 0xf6d6e6 : 0xffffff, 0, 0, 0.9));
                puff.position.set((Math.random() - 0.5) * 0.5 * s, (Math.random() - 0.5) * 0.3 * s, (Math.random() - 0.5) * 0.5 * s);
                puff.castShadow = true;
                blossomGrp.add(puff);
            }
            blossomGrp.visible = false;
            addTarget.add(blossomGrp);
            seasonBlossoms.push(blossomGrp);

            const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 0.09 * s, 7), lm(0xf4f8fc, 0, 0, 0.8));
            cap.position.set(trunk.position.x, topY + 0.14 * s, trunk.position.z);
            cap.castShadow = true;
            cap.visible = false;
            addTarget.add(cap);
            seasonSnowCaps.push(cap);
        });
        const leafLitter = [];
        for (let i = 0; i < 40; i++) {
            const a2 = Math.random() * Math.PI * 2, r2 = Math.random() * 6.2;
            const patch = new THREE.Mesh(new THREE.CircleGeometry(0.05 + Math.random() * 0.07, 6),
                lm([0xc9661e, 0xd98a24, 0xa83b1c, 0xe0a832][(Math.random() * 4) | 0], 0, 0, 0.95));
            patch.rotation.x = -Math.PI / 2;
            patch.rotation.z = Math.random() * Math.PI * 2;
            patch.position.set(Math.sin(a2) * r2, 0.011, Math.cos(a2) * r2);
            patch.visible = false;
            addTarget.add(patch);
            leafLitter.push(patch);
        }
        // Falling leaves (autumn) / snow (winter) — one shared particle system
        const FALL_N = 90;
        const fallPos = new Float32Array(FALL_N * 3);
        const fallSeed = [];
        for (let i = 0; i < FALL_N; i++) {
            const a3 = Math.random() * Math.PI * 2, r3 = Math.random() * 7;
            fallSeed.push(Math.sin(a3) * r3, Math.random() * 3.5, Math.cos(a3) * r3, Math.random());
            fallPos[i * 3] = fallSeed[i*4]; fallPos[i*3+1] = fallSeed[i*4+1]; fallPos[i*3+2] = fallSeed[i*4+2];
        }
        const fallGeo = new THREE.BufferGeometry();
        fallGeo.setAttribute('position', new THREE.BufferAttribute(fallPos, 3));
        const fallMat = new THREE.PointsMaterial({ color: 0xd98a24, size: 0.045, transparent: true, opacity: 0, depthWrite: false });
        const fallPoints = new THREE.Points(fallGeo, fallMat);
        addTarget.add(fallPoints);
        // Summer is pure white (no tint) so the forest's baseline look is unchanged —
        // the other three seasons multiply the ground texture away from that.
        const seasonGroundCols = {
            spring: new THREE.Color(0xb8e0a0), summer: new THREE.Color(0xffffff),
            autumn: new THREE.Color(0xc89848), winter: new THREE.Color(0xd4e0e8),
        };
        const leafFallCol = new THREE.Color(0xd98a24), snowFallCol = new THREE.Color(0xf0f4f8);

        // ── Rocks, fallen log, stump, mushrooms ──
        for (let i = 0; i < 7; i++) {
            const a = Math.random()*Math.PI*2, r = 2.6 + Math.random()*3.2;
            const s = 0.10 + Math.random()*0.22;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), lm(0x4c4c50));
            rock.position.set(Math.sin(a)*r, s*0.55, Math.cos(a)*r);
            rock.rotation.set(Math.random()*3, Math.random()*3, Math.random()*3);
            rock.castShadow = rock.receiveShadow = true;
            addTarget.add(rock);
        }
        const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.3, 8), lm(0x46301c));
        logMesh.rotation.z = Math.PI/2; logMesh.rotation.y = 0.5;
        logMesh.position.set(2.7, 0.12, 2.4);
        logMesh.castShadow = logMesh.receiveShadow = true;
        addTarget.add(logMesh);
        const stumpMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.26, 8), lm(0x4a3420));
        stumpMesh.position.set(-2.75, 0.13, 0.9);
        stumpMesh.castShadow = true;
        addTarget.add(stumpMesh);
        const stumpTop = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.012, 8), lm(0x8a6a42));
        stumpTop.position.set(-2.75, 0.266, 0.9);
        addTarget.add(stumpTop);
        const mushroomCaps = [];
        [[-2.55, 1.08], [-2.92, 0.70], [2.5, 2.12], [2.95, 2.62], [1.95, -2.6]].forEach(([mx, mz], i) => {
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.05, 5), lm(0xc9bfa8));
            stem.position.set(mx, 0.025, mz);
            addTarget.add(stem);
            const cap = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.035, 7), lm(i % 2 ? 0xa83226 : 0xb08a55));
            cap.position.set(mx, 0.062, mz);
            cap.castShadow = true;
            addTarget.add(cap);
            mushroomCaps.push(cap);
        });

        // ── Bushes + grass tufts ──
        for (let i = 0; i < 9; i++) {
            const a = Math.random()*Math.PI*2, r = 3.0 + Math.random()*3.4;
            const s = 0.14 + Math.random()*0.16;
            const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), pineMats[(Math.random()*3)|0]);
            bush.position.set(Math.sin(a)*r, s*0.7, Math.cos(a)*r);
            bush.scale.y = 0.7;
            bush.castShadow = bush.receiveShadow = true;
            addTarget.add(bush);
        }
        for (let i = 0; i < 50; i++) {
            const a = Math.random()*Math.PI*2, r = 0.8 + Math.random()*5.6;
            box(0.018, 0.07 + Math.random()*0.07, 0.018, pineMats[(Math.random()*3)|0],
                Math.sin(a)*r, 0.045, Math.cos(a)*r, (Math.random()-0.5)*0.5, 0, (Math.random()-0.5)*0.5);
        }

        // ── Mossy dog nest (same spot as the bed, so the nap routine still works) ──
        const mossBed = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.07, 9), lm(0x365426));
        mossBed.position.set(BEDX, 0.035, BEDZ);
        mossBed.receiveShadow = true;
        addTarget.add(mossBed);
        [[-0.2, 0.15], [0.18, -0.1], [0.05, 0.25], [-0.15, -0.2]].forEach(([ox, oz], i) => {
            box(0.09, 0.012, 0.06, lm(i % 2 ? 0x6a5a2a : 0x4a5a26), BEDX + ox, 0.075, BEDZ + oz, 0, i * 1.2, 0);
        });

        // ── Campfire — shares the lamp slider as "campfire" ──
        const FX = 1.75, FZ = 1.7;
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2;
            const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055 + Math.random()*0.02, 0), lm(0x55555a));
            st.position.set(FX + Math.sin(a)*0.30, 0.04, FZ + Math.cos(a)*0.30);
            st.rotation.set(i, i * 2, 0);
            st.castShadow = true;
            addTarget.add(st);
        }
        for (let i = 0; i < 4; i++) {
            const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.040, 0.44, 6), lm(0x3c2814));
            lg.rotation.order = 'YXZ';
            lg.rotation.y = (i / 4) * Math.PI * 2 + 0.4;
            lg.rotation.x = 1.18;
            lg.position.set(FX, 0.12, FZ);
            lg.castShadow = true;
            addTarget.add(lg);
        }
        const flames = [];
        const flameCols = [0xff5a1a, 0xff9a2a, 0xffd45a];
        [[0.10, 0.30, 0, 0], [0.07, 0.22, 0.06, -0.04], [0.05, 0.16, -0.06, 0.05]].forEach(([r, h, ox, oz], i) => {
            const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6),
                new THREE.MeshBasicMaterial({ color: flameCols[i], fog: false }));
            f.position.set(FX + ox, 0.10 + h/2, FZ + oz);
            f.userData.baseY = 0.10 + h/2;
            flames.push(f);
            addTarget.add(f);
        });
        const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 8),
            new THREE.MeshBasicMaterial({ color: 0xff3300, fog: false }));
        ember.position.set(FX, 0.045, FZ);
        addTarget.add(ember);
        const fireLight = new THREE.PointLight(0xff7722, 0, 9, 1.8);
        fireLight.position.set(FX, 0.45, FZ);
        addTarget.add(fireLight);

        // ── Fireflies (night only) ──
        const FF_N = 42;
        const ffPos = new Float32Array(FF_N * 3);
        const ffSeed = [];
        for (let i = 0; i < FF_N; i++) {
            const a = Math.random()*Math.PI*2, r = 1.2 + Math.random()*4.8;
            ffSeed.push(Math.sin(a)*r, 0.25 + Math.random()*1.5, Math.cos(a)*r, Math.random()*10);
            ffPos[i*3] = ffSeed[i*4]; ffPos[i*3+1] = ffSeed[i*4+1]; ffPos[i*3+2] = ffSeed[i*4+2];
        }
        const ffGeo = new THREE.BufferGeometry();
        ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
        const ffMat = new THREE.PointsMaterial({ color: 0xb8ff5a, size: 0.032, transparent: true, opacity: 0.9, fog: false });
        const fireflies = new THREE.Points(ffGeo, ffMat);
        addTarget.add(fireflies);

        // ── Star dome (fades out in daylight) ──
        const ST_N = 320;
        const stPos = new Float32Array(ST_N * 3);
        for (let i = 0; i < ST_N; i++) {
            const az = Math.random()*Math.PI*2;
            const el = Math.random()*Math.PI*0.46 + 0.06;
            stPos[i*3]   = Math.cos(el)*Math.sin(az)*13;
            stPos[i*3+1] = Math.sin(el)*13;
            stPos[i*3+2] = Math.cos(el)*Math.cos(az)*13;
        }
        const stGeo = new THREE.BufferGeometry();
        stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
        const starMat = new THREE.PointsMaterial({ color: 0xd8e2ff, size: 0.05, transparent: true, opacity: 0.9, fog: false });
        const starPoints = new THREE.Points(stGeo, starMat);
        addTarget.add(starPoints);

        // ── Moon + sun discs ──
        const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20),
            new THREE.MeshBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 1, fog: false }));
        moonDisc.position.set(-7.5, 7.2, -8.0);
        addTarget.add(moonDisc);
        const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20),
            new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0, fog: false }));
        sunDisc.position.set(-9, 1, -5);
        addTarget.add(sunDisc);

        // ── Forest lights: sun arc + moonlight ──
        const forestSun = new THREE.DirectionalLight(0xffeecc, 0);
        forestSun.castShadow = true;
        forestSun.shadow.mapSize.set(1024, 1024);
        forestSun.shadow.camera.left = -8; forestSun.shadow.camera.right = 8;
        forestSun.shadow.camera.top = 8;   forestSun.shadow.camera.bottom = -8;
        forestSun.shadow.camera.near = 1;  forestSun.shadow.camera.far = 30;
        forestSun.shadow.bias = -0.002;
        forestSun.shadow.camera.updateProjectionMatrix();
        addTarget.add(forestSun);
        addTarget.add(forestSun.target);
        const forestMoonLight = new THREE.DirectionalLight(0x8fa6d8, 0);
        forestMoonLight.position.set(-7.5, 7.2, -8.0);
        addTarget.add(forestMoonLight);
        addTarget.add(forestMoonLight.target);

        // Day/night palette
        const skyNight = new THREE.Color(0x050a1a);
        const skyDusk  = new THREE.Color(0xc06a38);
        const skyDay   = new THREE.Color(0x8fc0e8);
        const skyCol   = new THREE.Color();
        const sunWarm  = new THREE.Color(0xff9a4a);
        const sunNoon  = new THREE.Color(0xfff4dc);
        const grNight  = new THREE.Color(0x0a140a);
        const grDay    = new THREE.Color(0x2a4022);

        // ═══════════════════════════════
        //  NORTH POLE — a side-on Christmas walk
        // ═══════════════════════════════
        addTarget = northPoleGroup;

        const npOrtho = new THREE.OrthographicCamera(-8, 8, 4.5, -2.2, 0.1, 40);
        const npSolids = [];
        const npTwinkle = [];
        const npKeys = { left: false, right: false, jump: false, jumpPressed: false };
        let npX = 1.6, npY = 0.05, npVx = 0, npVy = 0;
        let npGrounded = false, npOnIce = false, npCoyote = 0, npJumpBuf = 0, npCut = true;
        let npCamX = 1.6, npViewW = 13;
        const npCamSave = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 50, active: false };

        const npMat = (hex, em = 0, ei = 0) => {
            const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78, metalness: 0 });
            if (em) { m.emissive.setHex(em); m.emissiveIntensity = ei; npTwinkle.push(m); }
            return m;
        };
        const npAdd = (mesh, parent) => { (parent || northPoleGroup).add(mesh); return mesh; };
        const npBox = (w, h, d, mat, x, y, z, parent) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            mesh.position.set(x, y, z);
            return npAdd(mesh, parent);
        };
        // l,t is the left edge and the top you can stand on
        const npPlatform = (l, t, w, h, color, ice) => {
            npBox(w, h, 0.9, npMat(color), l + w / 2, t - h / 2, 0);
            if (!ice) npBox(w, 0.12, 0.92, npMat(0xfffbff), l + w / 2, t - 0.06, 0.01);
            npSolids.push({ l, r: l + w, b: t - h, t, ice: !!ice });
        };

        // Snow fields, one icy lake, and a gap you have to jump
        npPlatform(0, 0, 9, 1.35, 0xd7e8f6, false);
        npPlatform(9, 0, 6, 1.35, 0x8fd4e4, true);
        npPlatform(15, 0, 8, 1.35, 0xd7e8f6, false);
        npPlatform(26.2, 0, 22, 1.35, 0xd7e8f6, false);
        // Steps and ice shelves
        npPlatform(4.2, 1.55, 1.7, 0.32, 0xeef6fb, false);
        npPlatform(6.3, 2.85, 1.55, 0.28, 0xeef6fb, false);
        npPlatform(17.2, 1.7, 2.15, 0.28, 0x9adff0, true);
        npPlatform(19.8, 3.15, 1.55, 0.26, 0x9adff0, true);
        npPlatform(23.15, 1.15, 1.7, 0.28, 0xb7e7f4, true); // step across the gap
        npPlatform(29.2, 1.55, 2.1, 0.3, 0xeef6fb, false);
        npPlatform(32.2, 2.95, 1.7, 0.26, 0xeef6fb, false);
        npPlatform(35.6, 1.75, 2.3, 0.28, 0x9adff0, true);
        // A low post so the walk ends at the workshop
        npBox(0.45, 2.5, 0.45, npMat(0x6b3a22), 47.4, 1.25, 0);
        npSolids.push({ l: 47.15, r: 47.65, b: 0, t: 2.5, ice: false });

        // Distant snow hills, flat and behind the walk
        const hillMat = npMat(0xc5d7ea);
        [[2, 1.1, 7], [14, 1.5, 9], [28, 1.3, 8], [40, 1.7, 10]].forEach(([x, h, w]) => {
            const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), hillMat);
            hill.scale.set(w / 2, h, 0.6);
            hill.position.set(x, h * 0.15, -2.4);
            northPoleGroup.add(hill);
        });

        // Two translucent curtains of light behind the snowy ridgeline.
        {
            const cv = mkCanvas(2048, 384), g = cv.getContext('2d');
            for (let x = 0; x < cv.width; x++) {
                for (let layer = 0; layer < 2; layer++) {
                    const y = 206 + 62 * Math.sin(x * .014 + layer * 2) + 25 * Math.cos(x * .032);
                    const ribbon = g.createLinearGradient(0, y - 168, 0, y + 16);
                    ribbon.addColorStop(0, 'transparent');
                    ribbon.addColorStop(.87, layer ? '#46efcc' : '#9470fe');
                    ribbon.addColorStop(1, 'transparent');
                    g.globalAlpha = .23 + .08 * Math.cos(x * .39) + .08 * Math.sin(x * .08);
                    g.fillStyle = ribbon;
                    g.fillRect(x, 0, 1, cv.height);
                }
            }
            const aurora = npAdd(new THREE.Mesh(new THREE.PlaneGeometry(60, 9),
                new THREE.MeshBasicMaterial({ map: asTex(cv), transparent: true, depthWrite: false, fog: false })));
            aurora.position.set(24, 4, -4);
        }

        // Moon
        const moon = npAdd(new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), npMat(0xfff6d2, 0xfff3c4, 0.35)));
        moon.position.set(8.5, 5.4, -3.2);

        const npTree = (x, s) => {
            const g = new THREE.Group();
            g.position.set(x, 0, -0.25);
            npBox(0.16 * s, 0.34 * s, 0.16 * s, npMat(0x6b4428), 0, 0.17 * s, 0, g);
            [0.62, 0.48, 0.34].forEach((r, i) => {
                const cone = new THREE.Mesh(new THREE.ConeGeometry(r * s, 0.55 * s, 5), npMat(i === 2 ? 0x146b32 : 0x1c8a40));
                cone.position.y = 0.48 * s + i * 0.38 * s;
                g.add(cone);
            });
            npBox(0.14 * s, 0.14 * s, 0.06, npMat(0xffe56a, 0xffe56a, 0.9), 0, 0.48 * s + 1.15 * s, 0.05, g);
            // a couple of baubles
            [[-0.22, 0.7, 0xc0392b], [0.18, 0.95, 0xf4d03f], [0.05, 1.25, 0x5dade2]].forEach(([bx, by, col]) => {
                const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 8, 6), npMat(col, col, 0.25));
                ball.position.set(bx * s, by * s, 0.28 * s);
                g.add(ball);
            });
            northPoleGroup.add(g);
        };
        [[2.2, 1], [16.4, 1.15], [28.2, 0.9], [34.4, 1.05], [40.5, 1.2]].forEach(([x, s]) => npTree(x, s));

        const npCane = (x, h) => {
            const g = new THREE.Group();
            g.position.set(x, 0, 0.35);
            for (let i = 0; i < 7; i++) {
                npBox(0.12, h / 7, 0.12, npMat(i % 2 ? 0xf7f7f7 : 0xe23b3b), 0, (i + 0.5) * h / 7, 0, g);
            }
            const hook = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 8, Math.PI), npMat(0xe23b3b));
            hook.position.set(0.16, h, 0);
            hook.rotation.z = Math.PI;
            g.add(hook);
            northPoleGroup.add(g);
        };
        [3.6, 20.4, 45.5].forEach((x, i) => npCane(x, 1.15 + (i === 2 ? 0.35 : 0)));

        const npGift = (x, y, w, h, col, ribbon) => {
            const g = new THREE.Group();
            g.position.set(x, y, 0.42);
            npBox(w, h, w * 0.85, npMat(col), 0, h / 2, 0, g);
            npBox(0.06, h, w * 0.9, npMat(ribbon), 0, h / 2, 0, g);
            npBox(w, 0.06, w * 0.9, npMat(ribbon), 0, h * 0.62, 0, g);
            npBox(0.16, 0.1, 0.16, npMat(ribbon), 0, h + 0.04, 0, g);
            northPoleGroup.add(g);
        };
        npGift(5.1, 0, 0.42, 0.38, 0xc0392b, 0xf7e27a);
        npGift(5.55, 0, 0.32, 0.28, 0x1e8449, 0xf5f5f5);
        npGift(27.2, 0, 0.46, 0.4, 0x1a5276, 0xf1948a);
        npGift(38.4, 0, 0.38, 0.5, 0xb03a2e, 0xf9e79f);
        npGift(38.85, 0.5, 0.28, 0.26, 0x117a65, 0xfdebd0);

        // Snowman beside the lake
        {
            const g = new THREE.Group();
            g.position.set(12.4, 0, 0.2);
            const white = npMat(0xf7fbff);
            [0.28, 0.2, 0.14].forEach((r, i) => {
                const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), white);
                ball.position.y = [0.28, 0.68, 0.98][i];
                g.add(ball);
            });
            npBox(0.34, 0.08, 0.34, npMat(0x22262e), 0, 1.16, 0, g);
            npBox(0.2, 0.16, 0.2, npMat(0x22262e), 0, 1.26, 0, g);
            npBox(0.16, 0.05, 0.05, npMat(0xe67e22), 0.12, 0.98, 0, g);
            npBox(0.22, 0.05, 0.05, npMat(0xc0392b), 0, 0.7, 0.18, g);
            northPoleGroup.add(g);
        }

        // Garland of lights sagging over the whole walk
        const bulbColors = [0xe74c3c, 0x27ae60, 0xf4d03f, 0x5dade2, 0xf5b041];
        for (let i = 0; i < 42; i++) {
            const x = 1.2 + i * 1.08;
            const y = 4.55 + Math.sin(i * 0.85) * 0.22;
            const col = bulbColors[i % bulbColors.length];
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), npMat(col, col, 0.85));
            bulb.position.set(x, y, -0.4);
            northPoleGroup.add(bulb);
            if (i % 2 === 0) {
                const wire = npBox(1.08, 0.025, 0.025, npMat(0x1c2833), x + 0.5, (y + 4.55 + Math.sin((i + 1) * 0.85) * 0.22) / 2, -0.4);
                wire.rotation.z = Math.sin((i + 0.5) * 0.85) * 0.12;
            }
        }

        // Workshop at the end of the walk
        {
            const g = new THREE.Group();
            g.position.set(43.6, 0, -0.05);
            npBox(3.4, 2.15, 1.3, npMat(0x922b21), 0, 1.08, 0, g);
            npBox(3.55, 0.16, 1.4, npMat(0xf4f7fb), 0, 2.2, 0, g);
            const roof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.15, 4), npMat(0xf7fbff));
            roof.rotation.y = Math.PI / 4;
            roof.position.y = 2.7;
            g.add(roof);
            npBox(0.7, 0.95, 0.08, npMat(0xf4d03f, 0xffe08a, 0.55), -0.7, 1.15, 0.64, g);
            npBox(0.55, 1.35, 0.08, npMat(0x4a2c18), 0.7, 0.68, 0.64, g);
            const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 12), npMat(0x1e8449));
            wreath.position.set(0.7, 1.15, 0.7);
            g.add(wreath);
            npBox(0.1, 0.1, 0.04, npMat(0xc0392b), 0.7, 1.05, 0.74, g);
            npBox(0.28, 0.7, 0.28, npMat(0x7b241c), 1.15, 2.55, 0, g);
            npBox(0.36, 0.1, 0.36, npMat(0xf7fbff), 1.15, 2.92, 0, g);
            northPoleGroup.add(g);
        }

        // Painted sign
        {
            const cv = document.createElement('canvas');
            cv.width = 512; cv.height = 128;
            const sg = cv.getContext('2d');
            sg.fillStyle = '#7b241c';
            sg.fillRect(0, 0, 512, 128);
            sg.strokeStyle = '#f7e7a1';
            sg.lineWidth = 10;
            sg.strokeRect(8, 8, 496, 112);
            sg.fillStyle = '#fff6d8';
            sg.font = 'bold 64px sans-serif';
            sg.textAlign = 'center';
            sg.textBaseline = 'middle';
            sg.fillText('NORTH POLE', 256, 68);
            const tex = new THREE.CanvasTexture(cv);
            tex.colorSpace = THREE.SRGBColorSpace;
            const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.58),
                new THREE.MeshBasicMaterial({ map: tex }));
            sign.position.set(41.3, 2.15, 0.2);
            northPoleGroup.add(sign);
            npBox(0.08, 2.15, 0.08, npMat(0x4a3728), 40.3, 1.05, 0.2);
            npBox(0.08, 2.15, 0.08, npMat(0x4a3728), 42.3, 1.05, 0.2);
        }

        // A small beagle in a scarf, waiting by the sign
        {
            const g = new THREE.Group();
            g.position.set(39.3, 0, 0.35);
            const fur = npMat(0xc4a574);
            const ear = npMat(0x6b4423);
            npBox(0.46, 0.28, 0.22, fur, 0, 0.22, 0, g);
            npBox(0.24, 0.2, 0.2, fur, 0.28, 0.34, 0, g);
            npBox(0.08, 0.16, 0.06, ear, 0.34, 0.46, 0.08, g);
            npBox(0.08, 0.16, 0.06, ear, 0.34, 0.46, -0.08, g);
            npBox(0.22, 0.06, 0.24, npMat(0xc0392b), 0.02, 0.34, 0, g);
            npBox(0.1, 0.08, 0.08, npMat(0xf2f2f2), 0.4, 0.32, 0, g);
            northPoleGroup.add(g);
        }

        // The walker: a side-view figure in a red coat and a santa hat
        const npGuy = new THREE.Group();
        const coat = npMat(0xc0392b);
        const trim = npMat(0xfff6ea);
        const boot = npMat(0x2c2c34);
        const skin = npMat(0xf0c9a0);
        npBox(0.34, 0.4, 0.22, coat, 0, 0.52, 0, npGuy);
        npBox(0.36, 0.06, 0.24, trim, 0, 0.34, 0, npGuy);
        npBox(0.28, 0.06, 0.2, npMat(0x1a1a22), 0, 0.46, 0.02, npGuy);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), skin);
        head.position.set(0.02, 0.84, 0);
        npGuy.add(head);
        npBox(0.3, 0.06, 0.28, trim, 0.02, 0.96, 0, npGuy);
        const hat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 6), coat);
        hat.position.set(0.04, 1.12, 0);
        hat.rotation.z = 0.25;
        npGuy.add(hat);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), trim);
        pom.position.set(0.12, 1.22, 0);
        npGuy.add(pom);
        const npLegL = new THREE.Group();
        npLegL.position.set(-0.08, 0.36, 0.06);
        npBox(0.1, 0.26, 0.1, boot, 0, -0.13, 0, npLegL);
        npGuy.add(npLegL);
        const npLegR = new THREE.Group();
        npLegR.position.set(0.06, 0.36, -0.06);
        npBox(0.1, 0.26, 0.1, boot, 0, -0.13, 0, npLegR);
        npGuy.add(npLegR);
        const scarf = npBox(0.18, 0.16, 0.08, npMat(0x1e8449), 0.12, 0.7, 0.1, npGuy);
        scarf.rotation.z = -0.4;
        northPoleGroup.add(npGuy);

        // Falling snow, repositioned around the camera each frame
        const NP_SNOW = 140;
        const npSnowSeed = new Float32Array(NP_SNOW * 3);
        const npSnowPos = new Float32Array(NP_SNOW * 3);
        for (let i = 0; i < NP_SNOW; i++) {
            npSnowSeed[i * 3] = Math.random();
            npSnowSeed[i * 3 + 1] = Math.random();
            npSnowSeed[i * 3 + 2] = 0.4 + Math.random() * 1.4;
        }
        const npSnowGeo = new THREE.BufferGeometry();
        npSnowGeo.setAttribute('position', new THREE.BufferAttribute(npSnowPos, 3));
        const npSnow = new THREE.Points(npSnowGeo, new THREE.PointsMaterial({
            color: 0xffffff, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true,
        }));
        northPoleGroup.add(npSnow);

        const npResetPlayer = () => {
            npX = 1.6; npY = 0.04; npVx = 0; npVy = 0;
            npGrounded = false; npOnIce = false; npCoyote = 0; npJumpBuf = 0; npCut = true;
            npCamX = 1.6;
            npGuy.position.set(npX, npY, 0.15);
        };

        const npOverlap = (p, s) => p.r > s.l && p.l < s.r && p.t > s.b && p.b < s.t;
        const npBounds = () => ({ l: npX - 0.18, r: npX + 0.18, b: npY, t: npY + 0.86 });
        const npResolve = axis => {
            const p = npBounds();
            for (const s of npSolids) {
                if (!npOverlap(p, s)) continue;
                if (axis === 'x') {
                    if (npVx > 0) npX -= p.r - s.l;
                    else if (npVx < 0) npX += s.r - p.l;
                    else npX -= (p.r - s.l) < (s.r - p.l) ? (p.r - s.l) : -(s.r - p.l);
                    npVx = 0;
                } else if (npVy > 0) {
                    npY -= p.t - s.b;
                    npVy = 0;
                } else {
                    npY += s.t - p.b;
                    npVy = 0;
                    npGrounded = true;
                    if (s.ice) npOnIce = true;
                }
                p.l = npX - 0.18; p.r = npX + 0.18; p.b = npY; p.t = npY + 0.86;
            }
        };

        function npPlayStep(dt, t, snowT) {
            const fallT = snowT == null ? t : snowT;
            const accel = npOnIce ? 9 : 36;
            const maxV = npOnIce ? 6.4 : 5.5;
            if (npKeys.left) npVx -= accel * dt;
            else if (npKeys.right) npVx += accel * dt;
            else {
                const drag = npOnIce ? 0.7 : 16;
                const k = Math.max(0, 1 - drag * dt);
                npVx *= k;
                if (Math.abs(npVx) < 0.04) npVx = 0;
            }
            npVx = THREE.MathUtils.clamp(npVx, -maxV, maxV);

            if (npGrounded) npCoyote = 0.1;
            else npCoyote = Math.max(0, npCoyote - dt);
            if (npKeys.jumpPressed) { npJumpBuf = 0.12; npKeys.jumpPressed = false; }
            else npJumpBuf = Math.max(0, npJumpBuf - dt);
            if (npJumpBuf > 0 && npCoyote > 0) {
                npVy = 9.5;
                npJumpBuf = 0;
                npCoyote = 0;
                npGrounded = false;
                npOnIce = false;
                npCut = false;
            }
            if (!npKeys.jump && !npCut && npVy > 0) { npVy *= 0.45; npCut = true; }
            npVy -= 28 * dt;
            if (npVy < -15) npVy = -15;

            npX += npVx * dt;
            npResolve('x');
            npOnIce = false;
            npGrounded = false;
            npY += npVy * dt;
            npResolve('y');
            if (npY < -6) npResetPlayer();
            npX = THREE.MathUtils.clamp(npX, 0.3, 46.6);

            npGuy.position.set(npX, npY, 0.15);
            if (npVx > 0.15) npGuy.scale.x = 1;
            else if (npVx < -0.15) npGuy.scale.x = -1;
            const stepping = npGrounded && Math.abs(npVx) > 0.25;
            const swing = stepping ? Math.sin(t * 11) * 0.7 : 0;
            npLegL.rotation.z = swing;
            npLegR.rotation.z = -swing;
            npGuy.position.y += stepping ? Math.abs(Math.sin(t * 11)) * 0.03 : 0;

            const aspect = Math.max(window.innerWidth / window.innerHeight, 0.35);
            npViewW = aspect < 0.9 ? 9.2 : 13.2;
            let viewH = npViewW / aspect;
            if (viewH < 6.4) { viewH = 6.4; npViewW = viewH * aspect; }
            npOrtho.left = -npViewW / 2;
            npOrtho.right = npViewW / 2;
            npOrtho.top = viewH * 0.72;
            npOrtho.bottom = -viewH * 0.28;
            npOrtho.updateProjectionMatrix();
            const minX = npViewW / 2 - 0.2;
            const maxX = 47.4 - npViewW / 2;
            const want = THREE.MathUtils.clamp(npX + 1.2, minX, Math.max(minX, maxX));
            npCamX += (want - npCamX) * (dt === 0 ? 1 : Math.min(1, dt * 4));
            npOrtho.position.set(npCamX, 1.55, 12);
            npOrtho.lookAt(npCamX, 1.55, 0);

            const sp = npSnowGeo.attributes.position.array;
            for (let i = 0; i < NP_SNOW; i++) {
                const ph = (npSnowSeed[i * 3 + 1] + fallT * (0.05 + npSnowSeed[i * 3 + 2] * 0.03)) % 1;
                sp[i * 3] = npCamX + (npSnowSeed[i * 3] - 0.5) * (npViewW + 2);
                sp[i * 3 + 1] = 6.2 - ph * (viewH + 2);
                sp[i * 3 + 2] = npSnowSeed[i * 3 + 2];
            }
            npSnowGeo.attributes.position.needsUpdate = true;
            for (let i = 0; i < npTwinkle.length; i++) {
                const tw = 0.45 + Math.sin(fallT * 3.2 + i * 1.7) * 0.35 + Math.sin(fallT * 7.1 + i) * 0.15;
                npTwinkle[i].emissiveIntensity = Math.max(0.15, tw);
            }
        }

        function npFrameCamera() { npPlayStep(0, 0, 0); }
        addTarget = riverGroup;

        // ═══════════════════════════════
        //  RIVER — tailwater below a concrete dam, Tippy Dam style
        // ═══════════════════════════════

        // Channel runs along the left side so the desk keeps dry ground;
        // dam spans the back, river flows toward the camera.
        const RIV = { x0: -7.0, x1: -2.35, bed: -0.48, water: -0.16, damZ: -5.7 };
        let rvSeed = 8317;
        const rvRand = () => ((rvSeed = Math.imul(rvSeed, 1664525) + 1013904223 >>> 0) / 4294967296);
        const rvBend = z => Math.sin(Math.max(0, z + 3) * 0.21) * 0.43;
        const rvLeft = z => RIV.x0 + rvBend(z) - Math.sin(z * 0.7) * 0.18;
        const rvRight = z => RIV.x1 + rvBend(z) + Math.sin(z * 0.9 + 1) * 0.16;

        // ── Banks + carved channel height field ──
        const rivH = (x, z) => {
            const inL = THREE.MathUtils.smoothstep(x, rvLeft(z) - 0.7, rvLeft(z) + 0.65);
            const inR = 1 - THREE.MathUtils.smoothstep(x, rvRight(z) - 0.65, rvRight(z) + 0.7);
            const carve = Math.min(inL, inR);
            let h = carve * RIV.bed;
            // high wooded bluffs climb away from the water on both sides
            if (x > 3.2) h += (x - 3.2) * 0.24 * (0.8 + 0.2 * Math.sin(z * 0.6));
            if (x < rvLeft(z) - 0.6) h += (rvLeft(z) - 0.6 - x) * 0.32;
            if (z < RIV.damZ - 0.5) {
                const shore = Math.max(-10.25 - x, x - 2.25, RIV.damZ - 7.1 - z);
                h = Math.max(h, 2.18 + THREE.MathUtils.smoothstep(shore, -0.35, 1.1) * 1.35);
            }
            return h + Math.sin(x * 2.1) * Math.cos(z * 1.7) * 0.02;
        };
        const rvgGeo = new THREE.PlaneGeometry(64, 64, 180, 180);
        const rvgPos = rvgGeo.attributes.position;
        for (let i = 0; i < rvgPos.count; i++) {
            rvgPos.setZ(i, rivH(rvgPos.getX(i), -rvgPos.getY(i)));
        }
        rvgGeo.computeVertexNormals();

        // Paint in world coordinates so wet gravel follows the carved banks.
        const rvgCv = mkCanvas(1024, 1024);
        const rvg = rvgCv.getContext('2d');
        const rvPixels = rvg.createImageData(1024, 1024);
        for (let py = 0; py < 1024; py++) {
            const z = py / 1024 * 64 - 32;
            for (let px = 0; px < 1024; px++) {
                const x = px / 1024 * 64 - 32;
                const edge = Math.max(rvLeft(z) - x, x - rvRight(z));
                const grain = (rvRand() - 0.5) * 20;
                const moss = Math.sin(x * 1.6 + Math.sin(z)) * Math.cos(z * 1.3) * 9;
                const woodland = THREE.MathUtils.smoothstep(edge, 1.8, 4.2);
                const wet = 1 - THREE.MathUtils.smoothstep(edge, -0.5, 0.65);
                const gravel = [137, 135, 119], leaf = [65, 77, 48], bed = [45, 64, 58];
                const idx = (py * 1024 + px) * 4;
                for (let k = 0; k < 3; k++) {
                    rvPixels.data[idx + k] = THREE.MathUtils.lerp(THREE.MathUtils.lerp(gravel[k], leaf[k], woodland), bed[k], wet) + grain + moss;
                }
                rvPixels.data[idx + 3] = 255;
            }
        }
        rvg.putImageData(rvPixels, 0, 0);
        for (let i = 0; i < 900; i++) {  // mossy/leafy mottling
            rvg.fillStyle = ['#57603a', '#454c2c', '#5d5432', '#4a5a3a'][(Math.random() * 4) | 0];
            rvg.globalAlpha = 0.035 + Math.random() * 0.045;
            rvg.beginPath();
            rvg.ellipse(Math.random() * 1024, Math.random() * 1024, 6 + Math.random() * 22, 5 + Math.random() * 16, Math.random() * 3, 0, Math.PI * 2);
            rvg.fill();
        }
        rvg.globalAlpha = 1;
        // autumn leaf litter on the grass
        for (let i = 0; i < 500; i++) {
            const lx = Math.random() * 1024;
            if (lx > 383 && lx < 495) continue;
            rvg.fillStyle = ['#a5591f', '#b8731f', '#8a4419', '#c08a2c'][(Math.random() * 4) | 0];
            rvg.globalAlpha = 0.5 + Math.random() * 0.4;
            rvg.fillRect(lx, Math.random() * 1024, 2.5, 2);
        }
        rvg.globalAlpha = 1;
        const rvgTex = new THREE.CanvasTexture(rvgCv);
        rvgTex.colorSpace = THREE.SRGBColorSpace;
        rvgTex.anisotropy = MAX_ANISO;
        const riverGround = new THREE.Mesh(rvgGeo,
            new THREE.MeshStandardMaterial({ map: rvgTex, bumpMap: rvgTex, bumpScale: 0.055, roughness: 1.0 }));
        riverGround.rotation.x = -Math.PI / 2;
        riverGround.receiveShadow = true;
        addTarget.add(riverGround);

        // ── Flowing tailwater ──
        const rivCv = mkCanvas(256, 512);
        const rvc = rivCv.getContext('2d');
        const rivGrad = rvc.createLinearGradient(0, 0, 256, 0);
        rivGrad.addColorStop(0, '#173c40'); rivGrad.addColorStop(0.5, '#1d4a4e'); rivGrad.addColorStop(1, '#173c40');
        rvc.fillStyle = rivGrad; rvc.fillRect(0, 0, 256, 512);
        for (let i = 0; i < 130; i++) {   // current streaks, elongated with the flow
            const sx = Math.random() * 256, ln = 40 + Math.random() * 120;
            rvc.strokeStyle = Math.random() < 0.6 ? '#2e6a6a' : '#78b8b0';
            rvc.globalAlpha = 0.05 + Math.random() * 0.13;
            rvc.lineWidth = 1 + Math.random() * 2;
            rvc.beginPath();
            const sy = Math.random() * 512;
            rvc.moveTo(sx, sy); rvc.quadraticCurveTo(sx + 6, sy + ln * 0.5, sx, sy + ln);
            rvc.stroke();
        }
        rvc.globalAlpha = 1;
        const rivTex = new THREE.CanvasTexture(rivCv);
        rivTex.wrapS = rivTex.wrapT = THREE.RepeatWrapping;
        rivTex.repeat.set(2, 5);
        rivTex.anisotropy = MAX_ANISO;
        const rvWaterGeo = new THREE.PlaneGeometry(1, 1, 36, 180);
        const rvWP = rvWaterGeo.attributes.position;
        for (let i = 0; i < rvWP.count; i++) {
            const u = rvWP.getX(i) + 0.5;
            const z = (0.5 - rvWP.getY(i)) * 35 + RIV.damZ;
            rvWP.setXYZ(i, THREE.MathUtils.lerp(rvLeft(z) - 0.1, rvRight(z) + 0.1, u), RIV.water, z);
        }
        rvWaterGeo.computeVertexNormals();
        const rvWaterTime = { value: 0 };
        const rvWaterMat = new THREE.MeshPhysicalMaterial({
            color: 0x315e58, roughness: 0.31, metalness: 0, ior: 1.333, specularIntensity: 0.28,
            bumpMap: rivTex, bumpScale: 0.022, side: THREE.DoubleSide,
        });
        rvWaterMat.onBeforeCompile = shader => {
            shader.uniforms.rvTime = rvWaterTime;
            shader.vertexShader = 'uniform float rvTime; varying vec3 rvSurface;\n' + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
                #include <begin_vertex>
                float a = position.z * 8.0 - rvTime * 4.0 + sin(position.x * 3.0);
                float b = position.x * 12.0 + position.z * 3.0 - rvTime * 2.3;
                transformed.y += sin(a) * 0.012 + sin(b) * 0.006;
                rvSurface = transformed;
            `);
            shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `
                #include <beginnormal_vertex>
                float aN = position.z * 8.0 - rvTime * 4.0 + sin(position.x * 3.0);
                float bN = position.x * 12.0 + position.z * 3.0 - rvTime * 2.3;
                objectNormal = normalize(vec3(-cos(aN)*0.036*cos(position.x*3.0)-cos(bN)*0.072, 1.0, -cos(aN)*0.096-cos(bN)*0.018));
            `);
            shader.fragmentShader = 'uniform float rvTime; varying vec3 rvSurface;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
                #include <color_fragment>
                float flow = sin(rvSurface.x*23.0 + sin(rvSurface.z*1.8-rvTime*0.8)*1.6);
                float streak = pow(max(0.0, flow), 18.0) * (0.5+0.5*sin(rvSurface.z*4.0-rvTime*2.5));
                float pool = 0.5+0.5*sin(rvSurface.x*2.3+rvSurface.z*0.4);
                diffuseColor.rgb *= mix(vec3(0.47,0.68,0.63),vec3(0.95,1.14,1.08),pool);
                diffuseColor.rgb *= 1.0 + streak * 0.32;
            `);
        };
        const riverWater = new THREE.Mesh(rvWaterGeo, rvWaterMat);
        addTarget.add(riverWater);

        // ── Churned white water below the spillway ──
        const foamCanvas = (softness) => {
            const cv = mkCanvas(256, 256), g = cv.getContext('2d');
            g.clearRect(0, 0, 256, 256);
            for (let i = 0; i < 240; i++) {
                g.fillStyle = Math.random() < 0.65 ? '#ffffff' : '#a8ccc8';
                g.globalAlpha = (0.25 + Math.random() * 0.5) * softness;
                g.beginPath();
                g.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 20, 2 + Math.random() * 7, Math.random() * 3, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'destination-in';
            const fade = g.createRadialGradient(128, 128, 26, 128, 128, 128);
            fade.addColorStop(0, '#fff'); fade.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = fade; g.fillRect(0, 0, 256, 256);
            const t = new THREE.CanvasTexture(cv);
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            return t;
        };
        const rapidsTex = foamCanvas(1.0);
        rapidsTex.repeat.set(1, 1);
        const rapids = new THREE.Mesh(
            new THREE.PlaneGeometry(5.3, 1.9),
            new THREE.MeshBasicMaterial({ map: rapidsTex, transparent: true, opacity: 0.9, depthWrite: false }));
        rapids.rotation.x = -Math.PI / 2;
        rapids.renderOrder = 2;
        rapids.position.set((RIV.x0 + RIV.x1) / 2, RIV.water + 0.02, RIV.damZ + 3.5);
        addTarget.add(rapids);
        const rapids2Tex = foamCanvas(0.55);
        rapids2Tex.repeat.set(1, 1);
        const rapids2 = new THREE.Mesh(
            new THREE.PlaneGeometry(5.3, 2.2),
            new THREE.MeshBasicMaterial({ map: rapids2Tex, transparent: true, opacity: 0.4, depthWrite: false }));
        rapids2.rotation.x = -Math.PI / 2;
        rapids2.renderOrder = 2;
        rapids2.position.set((RIV.x0 + RIV.x1) / 2, RIV.water + 0.015, RIV.damZ + 5.6);
        addTarget.add(rapids2);

        // ── Still reservoir behind the dam ──
        const resCv = mkCanvas(256, 256);
        const rsc = resCv.getContext('2d');
        rsc.fillStyle = '#132e35'; rsc.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 60; i++) {
            rsc.strokeStyle = '#1e4850'; rsc.globalAlpha = 0.3;
            rsc.lineWidth = 1;
            const ry = Math.random() * 256;
            rsc.beginPath(); rsc.moveTo(0, ry); rsc.lineTo(256, ry + (Math.random() - 0.5) * 6); rsc.stroke();
        }
        rsc.globalAlpha = 1;
        const resTex = new THREE.CanvasTexture(resCv);
        resTex.wrapS = resTex.wrapT = THREE.RepeatWrapping;
        const reservoir = new THREE.Mesh(
            new THREE.PlaneGeometry(13.5, 7.2),
            new THREE.MeshStandardMaterial({ map: resTex, roughness: 0.1, metalness: 0.3, color: 0x9ab8bc }));
        reservoir.rotation.x = -Math.PI / 2;
        reservoir.position.set(-3.9, 2.55, RIV.damZ - 3.7);
        addTarget.add(reservoir);

        // ── Concrete dam: stepped spillway, piers, crest walkway ──
        const concCv = mkCanvas(256, 256);
        const cg2 = concCv.getContext('2d');
        cg2.fillStyle = '#a8a49a'; cg2.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 18; i++) {  // water stains bleeding down
            const sx = Math.random() * 256, sw = 5 + Math.random() * 18;
            const stain = cg2.createLinearGradient(0, 0, 0, 256);
            stain.addColorStop(0, 'rgba(70,72,66,0.35)'); stain.addColorStop(1, 'rgba(70,72,66,0.02)');
            cg2.fillStyle = stain; cg2.fillRect(sx, 0, sw, 256);
        }
        cg2.strokeStyle = 'rgba(60,60,56,0.35)';  // form lines
        for (let i = 32; i < 256; i += 32) {
            cg2.beginPath(); cg2.moveTo(0, i); cg2.lineTo(256, i); cg2.stroke();
        }
        speckle(cg2, 256, 256, 2600, 0.10, '#c4c0b6', '#6a685f');
        const concTex = new THREE.CanvasTexture(concCv);
        concTex.wrapS = concTex.wrapT = THREE.RepeatWrapping;
        concTex.colorSpace = THREE.SRGBColorSpace;
        const concMat = new THREE.MeshStandardMaterial({ map: concTex, roughness: 0.9 });
        const concDark = lm(0x8a867c, 0, 0, 0.92);

        const DAM = { xL: -9.6, xR: 1.0, crest: 3.05 };
        const damCX = (DAM.xL + DAM.xR) / 2, damW = DAM.xR - DAM.xL;
        // upstream wall holds back the pond
        box(damW, 4.1, 0.55, concMat, damCX, 1.05, RIV.damZ - 0.30);
        // stepped spillway face — only across the river channel
        const chanCX = (RIV.x0 + RIV.x1) / 2, chanW = RIV.x1 - RIV.x0 + 0.7;
        for (let s = 0; s < 8; s++) {
            box(chanW, 0.38, 0.5 + s * 0.30, concMat, chanCX, 2.86 - s * 0.36, RIV.damZ + s * 0.15);
        }
        // solid gravity sections tie the spillway into both abutments
        box(2.7, 4.0, 1.3, concMat, -0.65, 1.05, RIV.damZ + 0.1);
        box(2.4, 4.0, 1.3, concMat, -8.35, 1.05, RIV.damZ + 0.1);
        // buttress piers run the full face, capped in darker concrete
        const pierXs = [-6.85, -5.72, -4.6, -3.48, -2.36];
        pierXs.forEach(px => {
            box(0.30, 4.15, 3.2, concMat, px, 1.05, RIV.damZ + 0.85);
            box(0.42, 0.14, 3.3, concDark, px, 3.19, RIV.damZ + 0.85);
        });
        // crest walkway + steel railing
        box(damW + 0.3, 0.14, 0.95, concDark, damCX, DAM.crest + 0.07, RIV.damZ - 0.08);
        const railMat = lm(0x2e3236, 0, 0, 0.5, 0.7);
        for (let rx2 = DAM.xL + 0.2; rx2 < DAM.xR; rx2 += 0.62) {
            box(0.03, 0.32, 0.03, railMat, rx2, DAM.crest + 0.29, RIV.damZ + 0.34);
        }
        box(damW + 0.2, 0.025, 0.03, railMat, damCX, DAM.crest + 0.45, RIV.damZ + 0.34);
        box(damW + 0.2, 0.02, 0.025, railMat, damCX, DAM.crest + 0.32, RIV.damZ + 0.34);
        // gantry crane parked over the second bay
        const gantryMat = lm(0x2e4038, 0, 0, 0.6, 0.5);
        const gantryX = (pierXs[1] + pierXs[2]) / 2;
        [-0.62, 0.62].forEach(gx => {
            box(0.09, 1.3, 0.09, gantryMat, gantryX + gx, DAM.crest + 0.72, RIV.damZ - 0.32);
            box(0.09, 1.3, 0.09, gantryMat, gantryX + gx, DAM.crest + 0.72, RIV.damZ + 0.22);
            box(0.09, 0.08, 0.66, gantryMat, gantryX + gx, DAM.crest + 1.33, RIV.damZ - 0.05);
        });
        box(1.7, 0.16, 0.72, gantryMat, gantryX, DAM.crest + 1.44, RIV.damZ - 0.05);
        box(0.30, 0.34, 0.30, lm(0x4a4e52, 0, 0, 0.5, 0.7), gantryX, DAM.crest + 1.10, RIV.damZ - 0.05);
        // crest service lights
        [-7.4, -4.6, -1.8].forEach(lx2 => {
            box(0.035, 0.58, 0.035, railMat, lx2, DAM.crest + 0.43, RIV.damZ - 0.40);
            box(0.10, 0.07, 0.10, lm(0x443320, 0xffcc88, 1.1), lx2, DAM.crest + 0.75, RIV.damZ - 0.40);
        });
        // powerhouse — tall tan brick block at the right abutment
        const rvBrickCv = mkCanvas(512, 512), rvBrickCtx = rvBrickCv.getContext('2d');
        rvBrickCtx.fillStyle = '#89857a'; rvBrickCtx.fillRect(0, 0, 512, 512);
        for (let row = 0; row < 32; row++) {
            for (let col = -1; col < 16; col++) {
                rvBrickCtx.fillStyle = ['#80634d', '#92735a', '#a08366', '#796554', '#a58c71'][rvRand() * 5 | 0];
                rvBrickCtx.fillRect(col * 36 + (row % 2) * 18 + 1, row * 16 + 1, 33, 13);
            }
        }
        speckle(rvBrickCtx, 512, 512, 18000, 0.17, '#dad0af', '#393c36');
        const rvBrickTex = asTex(rvBrickCv, 1.5, 1.3);
        const brickMat = new THREE.MeshStandardMaterial({ map: rvBrickTex, bumpMap: rvBrickTex, bumpScale: 0.025, roughness: 0.92 });
        box(3.0, 2.9, 2.3, brickMat, 2.1, 1.45, RIV.damZ + 0.5);
        box(3.2, 0.18, 2.5, concDark, 2.1, 2.97, RIV.damZ + 0.5);   // parapet
        box(0.6, 0.3, 0.5, concDark, 1.4, 3.2, RIV.damZ + 0.2);     // rooftop vents
        box(0.4, 0.42, 0.4, concDark, 2.9, 3.25, RIV.damZ + 0.8);
        for (let wi = 0; wi < 4; wi++) {  // tall arched-window strips
            box(0.34, 1.5, 0.03, lm(0x1c2a30, 0x223844, 0.5), 1.05 + wi * 0.7, 1.6, RIV.damZ + 1.66);
        }
        box(0.55, 0.95, 0.03, lm(0x2a2622, 0, 0, 0.8), 3.1, 0.62, RIV.damZ + 1.66);  // steel door
        // Brick pilasters, lintels and divided industrial glazing.
        const rvTrim = lm(0xb6b3a5, 0, 0, 0.93);
        const rvSteel = lm(0x3d504e, 0, 0, 0.52, 0.45);
        for (let wi = 0; wi < 4; wi++) {
            const x = 1.05 + wi * 0.7, z = RIV.damZ + 1.7;
            box(0.46, 0.085, 0.14, rvTrim, x, 0.81, z);
            box(0.46, 0.12, 0.12, rvTrim, x, 2.4, z);
            [-0.18, 0, 0.18].forEach(dx => box(0.025, 1.48, 0.045, rvSteel, x + dx, 1.6, z));
            for (let yy = 1.08; yy < 2.4; yy += 0.31) box(0.36, 0.024, 0.045, rvSteel, x, yy, z);
        }
        [0.66, 3.54].forEach(x => box(0.2, 2.9, 0.15, brickMat, x, 1.45, RIV.damZ + 1.72));
        box(3.13, 0.11, 2.4, rvTrim, 2.1, 2.77, RIV.damZ + 0.5);
        box(3.14, 0.2, 2.4, concDark, 2.1, 0.14, RIV.damZ + 0.5);
        // Gate lifting screws, control cabinets and ladders on the piers.
        for (let i = 0; i < 4; i++) {
            const x = (pierXs[i] + pierXs[i + 1]) / 2;
            box(0.75, 0.12, 0.46, rvSteel, x, 3.38, RIV.damZ + 0.15);
            box(0.055, 0.7, 0.055, railMat, x, 3.75, RIV.damZ + 0.15);
            const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 5, 14), rvSteel);
            wheel.rotation.x = Math.PI / 2; wheel.position.set(x, 4.07, RIV.damZ + 0.15); riverGroup.add(wheel);
            if (i % 2 === 0) {
                for (const dx of [-0.11, 0.11]) box(0.025, 2.8, 0.04, railMat, pierXs[i] + dx, 1.63, RIV.damZ + 2.48);
                for (let y = 0.4; y < 3; y += 0.22) box(0.24, 0.022, 0.055, railMat, pierXs[i], y, RIV.damZ + 2.49);
            }
        }
        // A timber access stair follows the near bluff down to the fishing bar.
        const rvWood = lm(0x817f6a, 0, 0, 0.95);
        for (let i = 0; i < 11; i++) {
            const z = -3.65 + i * 0.25, y = (10 - i) * 0.13;
            box(0.85, 0.10, 0.28, rvWood, 4.05, y + 0.1, z);
            if (i % 2 === 0) for (const dx of [-0.46, 0.46]) box(0.055, 0.7, 0.055, rvWood, 4.05 + dx, y + 0.4, z);
        }
        // wing walls into the banks
        box(2.0, 3.2, 0.4, concMat, DAM.xL - 0.7, 1.0, RIV.damZ + 0.15, 0, 0.5, 0);
        box(1.6, 3.0, 0.4, concMat, DAM.xR + 0.5, 0.9, RIV.damZ + 0.2, 0, -0.5, 0);
        // safety buoy line strung across the pond
        for (let bi = 0; bi < 9; bi++) {
            const bx2 = RIV.x0 + 0.2 + bi * ((RIV.x1 - RIV.x0 + 1.6) / 8);
            const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), lm(0xd84a10, 0xd84a10, 0.25));
            buoy.position.set(bx2, 2.60, RIV.damZ - 1.5);
            addTarget.add(buoy);
        }

        // ── White water sheets pouring down the spill bays ──
        const spillCv = mkCanvas(128, 256);
        const spc = spillCv.getContext('2d');
        spc.fillStyle = '#e4f2f0'; spc.fillRect(0, 0, 128, 256);
        for (let i = 0; i < 160; i++) {
            spc.strokeStyle = Math.random() < 0.6 ? '#ffffff' : '#9cc4c0';
            spc.globalAlpha = 0.3 + Math.random() * 0.55;
            spc.lineWidth = 1.5 + Math.random() * 3;
            const sx = Math.random() * 128;
            spc.beginPath(); spc.moveTo(sx, 0); spc.lineTo(sx + (Math.random() - 0.5) * 10, 256); spc.stroke();
        }
        // frothy churn where the sheet hits the basin
        for (let i = 0; i < 70; i++) {
            spc.fillStyle = '#ffffff';
            spc.globalAlpha = 0.35 + Math.random() * 0.5;
            spc.beginPath();
            spc.ellipse(Math.random() * 128, 210 + Math.random() * 46, 4 + Math.random() * 9, 2.5 + Math.random() * 5, 0, 0, Math.PI * 2);
            spc.fill();
        }
        spc.globalAlpha = 1;
        const spillSheets = [];
        for (let bay = 0; bay < 4; bay++) {
            const bx = (pierXs[bay] + pierXs[bay + 1]) / 2;
            const sTex = new THREE.CanvasTexture(spillCv);
            sTex.wrapS = sTex.wrapT = THREE.RepeatWrapping;
            const profile = [[-0.23, 3.09], [0.28, 3.09]];
            for (let step=1;step<8;step++) {
                const front=0.25+step*0.30, y=3.05-step*0.36+0.04;
                profile.push([front-0.27,y], [front+0.03,y]);
            }
            profile.push([2.65,RIV.water+0.055],[3.15,RIV.water+0.035]);
            const vertices=[],uvs=[],indices=[];
            profile.forEach(([z,y],i)=>{
                vertices.push(bx-0.415,y,RIV.damZ+z,bx+0.415,y,RIV.damZ+z);
                uvs.push(0,1-i/(profile.length-1),1,1-i/(profile.length-1));
                if(i<profile.length-1){const v=i*2;indices.push(v,v+2,v+1,v+1,v+2,v+3);}
            });
            const sheetGeo=new THREE.BufferGeometry();
            sheetGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
            sheetGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));sheetGeo.setIndex(indices);sheetGeo.computeVertexNormals();
            const sheet = new THREE.Mesh(
                sheetGeo,
                new THREE.MeshBasicMaterial({ map: sTex, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
            sheet.renderOrder = 3;
            addTarget.add(sheet);
            spillSheets.push(sheet);
        }

        // ── Spray mist rising off the stilling basin ──
        const MIST_N = 70;
        const mistPos = new Float32Array(MIST_N * 3);
        const mistBase = [];
        for (let i = 0; i < MIST_N; i++) {
            const mx = RIV.x0 + 0.3 + Math.random() * (RIV.x1 - RIV.x0 - 0.6);
            const mz = RIV.damZ + 0.3 + Math.random() * 2.6;
            mistBase.push(mx, mz, Math.random());
            mistPos[i * 3] = mx; mistPos[i * 3 + 1] = 0.2; mistPos[i * 3 + 2] = mz;
        }
        const mistGeo = new THREE.BufferGeometry();
        mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
        const rvMistCv = mkCanvas(64, 64), rvMistCtx = rvMistCv.getContext('2d');
        const rvMistGrad = rvMistCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
        rvMistGrad.addColorStop(0, 'rgba(255,255,255,0.6)');
        rvMistGrad.addColorStop(0.4, 'rgba(255,255,255,0.2)');
        rvMistGrad.addColorStop(1, 'rgba(255,255,255,0)');
        rvMistCtx.fillStyle = rvMistGrad; rvMistCtx.fillRect(0, 0, 64, 64);
        const rvMistTex = new THREE.CanvasTexture(rvMistCv);
        const mistMat = new THREE.PointsMaterial({
            map: rvMistTex, color: 0xe8f4f2, size: 1.1, transparent: true, opacity: 0.3, sizeAttenuation: true, depthWrite: false,
        });
        const mistPoints = new THREE.Points(mistGeo, mistMat);
        addTarget.add(mistPoints);

        // ── Anglers working the tailwater ──
        const anglers = [];
        const waderMat = lm(0x33402c, 0, 0, 0.8);
        const skinMat2 = lm(0xc08a5c, 0, 0, 0.65);
        const angler = (x, z, y, rotY, jacketHex, capHex) => {
            const g = new THREE.Group();
            g.position.set(x, y, z);
            g.rotation.y = rotY;
            addTarget.add(g);
            const jacket = lm(jacketHex, 0, 0, 0.9);
            const p = (w, h, d, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
                mesh.position.set(px, py, pz);
                mesh.rotation.set(rx, ry, rz);
                mesh.castShadow = true;
                g.add(mesh);
                return mesh;
            };
            p(0.095, 0.44, 0.11, waderMat, -0.06, 0.22, 0);       // legs
            p(0.095, 0.44, 0.11, waderMat,  0.06, 0.22, 0);
            p(0.26, 0.34, 0.16, jacket, 0, 0.60, 0);              // jacket
            p(0.20, 0.10, 0.14, waderMat, 0, 0.42, 0);            // wader bib
            p(0.075, 0.26, 0.075, jacket, -0.165, 0.60, 0, 0.35, 0, 0.25);  // left arm relaxed
            p(0.075, 0.26, 0.075, jacket, 0.16, 0.62, -0.10, -1.05, 0, -0.15); // right arm holds rod
            p(0.13, 0.15, 0.135, skinMat2, 0, 0.86, 0);           // head
            p(0.15, 0.05, 0.15, lm(capHex, 0, 0, 0.9), 0, 0.955, 0);       // cap
            p(0.13, 0.02, 0.09, lm(capHex, 0, 0, 0.9), 0, 0.94, -0.11);    // bill
            // rod, tip up over the water
            const rodGrp = new THREE.Group();
            rodGrp.position.set(0.17, 0.70, -0.12);
            rodGrp.rotation.x = -1.02;
            g.add(rodGrp);
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.011, 1.35, 5), lm(0x2a2622, 0, 0, 0.5, 0.3));
            rod.position.y = 0.62;
            rodGrp.add(rod);
            const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.025, 8), lm(0x8c9298, 0, 0, 0.4, 0.8));
            reel.rotation.z = Math.PI / 2;
            reel.position.set(0, 0.16, 0.045);
            rodGrp.add(reel);
            // line sagging from the tip down to the drift
            const lineMat = new THREE.LineBasicMaterial({ color: 0xdde8e8, transparent: true, opacity: 0.5 });
            const tip = new THREE.Vector3(0.17, 0.70 + 1.30 * Math.cos(1.02), -0.12 - 1.30 * Math.sin(1.02));
            const entry = new THREE.Vector3(0.17, RIV.water - y, -1.95);
            const mid = new THREE.Vector3(0.17, (tip.y + entry.y) / 2 - 0.18, (tip.z + entry.z) / 2);
            const lineGeo = new THREE.BufferGeometry().setFromPoints([tip, mid, entry]);
            g.add(new THREE.Line(lineGeo, lineMat));
            // drift bobber + take-ripple where the line lands
            const bobber = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), lm(0xe86018, 0xe86018, 0.4));
            bobber.position.copy(entry);
            g.add(bobber);
            const ring = new THREE.Mesh(
                new THREE.RingGeometry(0.05, 0.075, 20),
                new THREE.MeshBasicMaterial({ color: 0xcfe8e4, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(entry.x, entry.y + 0.012, entry.z);
            g.add(ring);
            anglers.push({ rodGrp, ring, baseRX: -1.02, phase: Math.random() * 9 });
        };
        angler(-3.35, -1.1, RIV.bed + 0.03, 0.35, 0x8a2f23, 0x2a2a2c);  // wading, red jacket
        angler(-5.45, 0.9, RIV.bed + 0.03, -0.55, 0x3a5a7a, 0x6a4a28);  // wading, blue jacket
        angler(-2.05, 2.8, -0.06, 0.95, 0xb9995a, 0x394428);            // on the gravel point

        // ── Salmon leaping at the dam face during the run ──
        const salmonBack  = lm(0x4a5842, 0, 0, 0.55);
        const salmonSide  = lm(0xa8a89c, 0, 0, 0.5, 0.15);
        const salmonFin   = lm(0x3a4636, 0, 0, 0.7);
        const mkSalmonMeshes = () => {
            const f = new THREE.Group();
            const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), salmonBack);
            body.scale.set(0.043, 0.062, 0.19);
            body.castShadow = true;
            f.add(body);
            const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), salmonSide);
            belly.scale.set(0.039, 0.026, 0.16);
            belly.position.y = -0.032;
            f.add(belly);
            const tail = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.11, 0.09), salmonFin);
            tail.position.set(0, 0, 0.20);
            f.add(tail);
            const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.06, 0.08), salmonFin);
            dorsal.position.set(0, 0.07, 0.02);
            f.add(dorsal);
            for (const side of [-1, 1]) {
                const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), lm(0x151c18));
                eye.position.set(side * 0.026, 0.018, -0.145); f.add(eye);
            }
            f.visible = false;
            addTarget.add(f);
            const splash = new THREE.Mesh(
                new THREE.RingGeometry(0.07, 0.11, 22),
                new THREE.MeshBasicMaterial({ color: 0xe4f4f2, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
            splash.rotation.x = -Math.PI / 2;
            splash.visible = false;
            addTarget.add(splash);
            return { f, splash };
        };
        const salmon = [];
        for (let i = 0; i < 3; i++) {
            salmon.push({ ...mkSalmonMeshes(), period: 6.5 + i * 2.8, phase: i * 3.7 });
        }
        // one extra fish held in reserve — it leaps where the visitor taps the water
        const spookSalmon = mkSalmonMeshes();

        // Repeated landscape details share draw calls, including their shadows.
        const rvBatches = [];
        const rvBatch = (geometry, material) => {
            const batch = { geometry, material, items: [] }; rvBatches.push(batch); return batch;
        };
        const rvDummy = new THREE.Object3D();
        const rvPut = (batch, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) => {
            rvDummy.position.set(x, y, z); rvDummy.scale.set(sx, sy, sz); rvDummy.rotation.set(rx, ry, rz);
            rvDummy.updateMatrix(); batch.items.push({ matrix: rvDummy.matrix.clone(), color });
        };
        const rvBarkCv = mkCanvas(128, 256), rvBark = rvBarkCv.getContext('2d');
        rvBark.fillStyle = '#aaa69b'; rvBark.fillRect(0, 0, 128, 256);
        for (let i = 0; i < 170; i++) {
            rvBark.strokeStyle = rvRand() < 0.5 ? '#5d6059' : '#d8d3c0';
            rvBark.lineWidth = 0.5 + rvRand() * 2;
            const x = rvRand() * 128, y = rvRand() * 256;
            rvBark.beginPath(); rvBark.moveTo(x, y); rvBark.lineTo(x + rvRand() * 4, y + 8 + rvRand() * 65); rvBark.stroke();
        }
        const rvBarkTex = asTex(rvBarkCv);
        const rvTrunks = rvBatch(new THREE.CylinderGeometry(0.65, 1, 1, 7), new THREE.MeshStandardMaterial({ map: rvBarkTex, bumpMap: rvBarkTex, bumpScale: 0.03, roughness: 1 }));
        const rvLeavesCv = mkCanvas(128, 128), rvLeavesCtx = rvLeavesCv.getContext('2d');
        rvLeavesCtx.fillStyle = '#929b7f'; rvLeavesCtx.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 900; i++) {
            rvLeavesCtx.fillStyle = ['#bdc3a5', '#8b977a', '#c9ccaf', '#a3ae91'][rvRand() * 4 | 0];
            rvLeavesCtx.beginPath(); rvLeavesCtx.ellipse(rvRand()*128, rvRand()*128, 0.8+rvRand()*2, 0.5+rvRand(), rvRand()*6, 0, Math.PI*2); rvLeavesCtx.fill();
        }
        const rvLeafTex = asTex(rvLeavesCv);
        const rvFoliage = rvBatch(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ map: rvLeafTex, bumpMap: rvLeafTex, bumpScale: 0.012, roughness: 1 }));
        const rvNeedles = rvBatch(new THREE.ConeGeometry(1, 1, 9), new THREE.MeshStandardMaterial({ map: rvLeafTex, roughness: 1 }));
        const rvStones = rvBatch(new THREE.DodecahedronGeometry(1, 1), lm(0xffffff, 0, 0, 0.97));
        const rvBranch = (a, b, radius, color = 0x635849) => {
            const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
            rvDummy.position.copy(start).lerp(end, 0.5);
            rvDummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
            rvDummy.scale.set(radius, start.distanceTo(end), radius); rvDummy.updateMatrix();
            rvTrunks.items.push({ matrix: rvDummy.matrix.clone(), color });
        };
        const rvTree = (x, z, height, kind) => {
            const y = rivH(x, z), birch = kind === 1, pine = kind === 2;
            const bark = birch ? 0xddd9c8 : 0x665849;
            const lean = (rvRand() - 0.5) * height * 0.1;
            rvBranch([x,y,z], [x+lean,y+height*0.87,z], height*(birch?0.022:0.035), bark);
            if (pine) {
                for (let tier = 0; tier < 8; tier++) {
                    const f = tier / 8, r = height * 0.26 * (1-f);
                    rvPut(rvNeedles, x+lean*f, y+height*(0.34+f*0.63), z, r, height*0.25, r, [0x274d40,0x365b45,0x42664b][tier%3], 0, tier*1.7);
                    for (let j = 0; j < 4 && tier < 5; j++) {
                        const a = j*Math.PI/2+tier*1.7;
                        rvPut(rvFoliage, x+Math.cos(a)*r*0.7, y+height*(0.29+f*0.63), z+Math.sin(a)*r*0.7, r*0.47, r*0.23, r*0.47, 0x345344);
                    }
                }
            } else {
                const palette = birch ? [0xc6b34c,0xa7a345,0xddc568] : [0xd08b3e,0xb65932,0xc4a64d,0x976537,0xd7b761];
                const baseColor = palette[rvRand()*palette.length|0];
                for (let j = 0; j < 10; j++) {
                    const a = j*2.399, f = j/10;
                    const r = height*(0.22+rvRand()*0.07)*(1-f*0.55);
                    const bx = x+lean+Math.cos(a)*r, bz = z+Math.sin(a)*r, by = y+height*(0.5+f*0.43);
                    rvBranch([x+lean*f,y+height*(0.28+f*0.49),z], [bx,by,bz], height*0.009, bark);
                    for (let k = 0; k < 4; k++) {
                        const size = height*(0.095+rvRand()*0.045);
                        const color = new THREE.Color(baseColor).multiplyScalar(0.82+rvRand()*0.35);
                        rvPut(rvFoliage,bx+(rvRand()-0.5)*r,by+(rvRand()-0.5)*r*0.65,bz+(rvRand()-0.5)*r,size*1.2,size*0.65,size,color,rvRand(),rvRand()*6);
                    }
                }
                if (birch) for (let j = 1; j < 12; j++) rvPut(rvTrunks,x+lean*j/15,y+height*j/15,z, height*0.023,0.028,height*0.023,0x414c45);
            }
            for (let j = 0; j < 4; j++) {
                const a=j*Math.PI/2;
                rvBranch([x,y+0.22,z],[x+Math.cos(a)*height*0.12,y+0.02,z+Math.sin(a)*height*0.12],height*0.018,bark);
            }
        };
        // Keep the desk-side foreground open; the far bank carries the canopy.
        for (let i=0;i<46;i++) rvTree(-9-rvRand()*10,-14+rvRand()*37,3.2+rvRand()*3.4,i%4===0?2:i%3===0?1:0);
        for (let i=0;i<32;i++) rvTree(5.5+rvRand()*12,-15+rvRand()*12,3+rvRand()*3,i%3===0?2:0);
        for (let i=0;i<30;i++) rvTree(-24+rvRand()*48,-17-rvRand()*10,4+rvRand()*4,i%2===0?2:0);
        [[-8.7,2.3,4.8,1],[-9.2,-2,5.4,0],[4.7,-1.4,3.8,1],[-8.6,7.8,4.6,0],[8.6,9.5,4.7,2]].forEach(v=>rvTree(...v));

        // Rounded glacial cobbles, mossy riprap and submerged stones.
        for (let i=0;i<1700;i++) {
            const z=-4+rvRand()*28, left=rvRand()<0.5;
            const x=left?rvLeft(z)-0.15-rvRand()*2:rvRight(z)+0.05+rvRand()*3.4;
            if (Math.abs(x)<1.55 && Math.abs(z)<1.5) continue;
            const s=0.025+Math.pow(rvRand(),3)*0.14, y=rivH(x,z);
            rvPut(rvStones,x,y+s*0.2,z,s*(1+rvRand()*0.6),s*0.55,s, [0x767d76,0xa0a396,0x626e69,0xb1ac98,0x777269][i%5],rvRand(),rvRand()*6);
        }
        for (let i=0;i<75;i++) {
            const z=-3.4+rvRand()*22, left=i%2===0;
            const x=left?rvLeft(z)-0.3-rvRand()*0.55:rvRight(z)+0.1+rvRand()*0.4;
            const s=0.16+rvRand()*0.28, y=rivH(x,z);
            rvPut(rvStones,x,y+s*0.28,z,s*1.3,s*0.7,s, [0x68736c,0x8a9288,0x535e54][i%3],rvRand()*0.6,rvRand()*6);
            rvPut(rvFoliage,x,y+s*0.84,z,s*0.85,s*0.10,s*0.65,0x657443);
        }
        const rvEddies=[];
        [[-5.9,3.7,0.40],[-3.45,7.6,0.32],[-6.1,10.4,0.54],[-4.7,14.5,0.30]].forEach(([x,z,s])=>{
            rvPut(rvStones,x,RIV.water-0.07,z,s,s*0.75,s*1.3,0x596b65,0,0.4);
            const wake=new THREE.Mesh(new THREE.PlaneGeometry(s*3,s*7),new THREE.MeshBasicMaterial({ map:rapids2Tex,transparent:true,opacity:0.6,depthWrite:false }));
            wake.rotation.x=-Math.PI/2; wake.position.set(x,RIV.water+0.025,z+s*2); riverGroup.add(wake); rvEddies.push(wake);
        });

        // Fine riverbank grasses and seedheads use one shared blade mesh.
        const rvBladeGeo=new THREE.BufferGeometry();
        rvBladeGeo.setAttribute('position',new THREE.Float32BufferAttribute([-0.035,0,0, 0.035,0,0, 0.018,0.56,0.09, 0.018,0.56,0.09, 0.035,0,0, 0.08,1,0.18],3));
        rvBladeGeo.computeVertexNormals();
        const rvGrass=rvBatch(rvBladeGeo,new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:1}));
        for(let i=0;i<390;i++) {
            const z=-3+rvRand()*23, left=i%2===0;
            const x=left?rvLeft(z)-0.6-rvRand()*0.8:rvRight(z)+0.55+rvRand()*1.5;
            if (x>-1.7 && z<1.7 && z>-1.8) continue;
            const y=rivH(x,z), h=0.12+rvRand()*0.35;
            for(let j=0;j<6;j++) rvPut(rvGrass,x+(rvRand()-0.5)*0.15,y,z+(rvRand()-0.5)*0.15,0.6,h,0.7,[0x6e7f49,0x8b9757,0xb8aa6a][j%3],0,rvRand()*6);
            if(i%7===0) {
                rvBranch([x,y,z],[x+0.03,y+h*1.8,z],0.006,0x998356);
                rvPut(rvTrunks,x+0.03,y+h*1.8,z,0.021,0.12,0.021,0x645342);
            }
        }
        // Bleached snags with branching roots, lodged above the high-water mark.
        [[-1.8,4.5,1.6],[-8.2,0.4,1.9],[-1.3,9,1.2]].forEach(([x,z,len])=>{
            const y=rivH(x,z)+0.12;
            rvBranch([x-len*0.45,y,z-0.25],[x+len*0.45,y+0.04,z+0.3],0.11,0xb1ab94);
            for(let i=0;i<6;i++) rvBranch([x-len*0.4,y,z-0.23],[x-len*0.65+rvRand()*0.45,y+rvRand()*0.45,z-0.65+rvRand()*0.8],0.025,0x9d9b86);
            rvBranch([x+0.2,y,z],[x+0.5,y+0.3,z-0.5],0.035,0xa8a58e);
        });
        // A small fishing camp: slatted bench, tackle, landing net and trail sign.
        const rvCampWood=lm(0x8f8b73,0,0,0.94), rvCampMetal=lm(0x405350,0,0,0.5,0.45);
        for(let i=0;i<4;i++) box(1.25,0.055,0.095,rvCampWood,1.65,0.47,2.3+i*0.11);
        [-0.47,0.47].forEach(dx=>{
            box(0.07,0.46,0.36,rvCampMetal,1.65+dx,0.23,2.46);
            box(0.045,0.47,0.055,rvCampMetal,1.65+dx,0.68,2.7,0.16);
        });
        for(let i=0;i<3;i++) box(1.25,0.1,0.045,rvCampWood,1.65,0.67+i*0.12,2.7+i*0.015);
        const rvCooler=lm(0x406f69,0,0,0.72), rvIvory=lm(0xd7dcce,0,0,0.7);
        box(0.47,0.32,0.32,rvCooler,0.73,0.17,2.22);
        box(0.50,0.055,0.35,rvIvory,0.73,0.355,2.22);
        [-0.19,0.19].forEach(dx=>box(0.04,0.08,0.025,rvCampMetal,0.73+dx,0.30,2.395));
        box(0.3,0.085,0.2,lm(0xb88941),1.35,0.55,2.45);
        box(0.28,0.035,0.19,rvCampMetal,1.35,0.61,2.34,-0.9);
        for(let i=0;i<5;i++) box(0.025,0.013,0.06,lm([0xdd743e,0xc2caca,0xc1b03d][i%3]),1.25+i*0.045,0.60,2.47,0,0.3);
        const rvThermos=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.048,0.23,12),rvCampMetal);
        rvThermos.position.set(1.98,0.62,2.46);riverGroup.add(rvThermos);
        const rvCup=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.045,0.065,12),rvIvory);
        rvCup.position.set(2.13,0.53,2.45);riverGroup.add(rvCup);
        rvBranch([-0.9,0.06,2.1],[-0.8,0.47,2.75],0.014,0xa59470);
        const rvNet=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.012,6,28),rvCampWood);
        rvNet.position.set(-0.78,0.57,2.9);rvNet.rotation.x=-0.65;rvNet.scale.y=1.3;riverGroup.add(rvNet);
        const rvNetCv=mkCanvas(64,64), rvNetCtx=rvNetCv.getContext('2d');
        rvNetCtx.strokeStyle='#c5c3a6';rvNetCtx.lineWidth=1.5;
        for(let i=-64;i<128;i+=12){rvNetCtx.beginPath();rvNetCtx.moveTo(i,0);rvNetCtx.lineTo(i+64,64);rvNetCtx.moveTo(i,0);rvNetCtx.lineTo(i-64,64);rvNetCtx.stroke();}
        const rvNetting=new THREE.Mesh(new THREE.CircleGeometry(0.18,28),new THREE.MeshStandardMaterial({map:asTex(rvNetCv,2,2),transparent:true,alphaTest:0.15,side:THREE.DoubleSide,roughness:1}));
        rvNetting.position.copy(rvNet.position);rvNetting.rotation.copy(rvNet.rotation);rvNetting.scale.copy(rvNet.scale);riverGroup.add(rvNetting);
        const rvSignCv=mkCanvas(512,256),rvSignCtx=rvSignCv.getContext('2d');
        rvSignCtx.fillStyle='#234d46';rvSignCtx.fillRect(0,0,512,256);
        rvSignCtx.strokeStyle='#bcbf97';rvSignCtx.lineWidth=5;rvSignCtx.strokeRect(12,12,488,232);
        rvSignCtx.textAlign='center';rvSignCtx.fillStyle='#ece7c8';
        rvSignCtx.font='bold 35px Georgia';rvSignCtx.fillText('TAILWATER ACCESS',256,75);
        rvSignCtx.font='25px Georgia';rvSignCtx.fillText('MANISTEE RIVER',256,121);
        rvSignCtx.fillStyle='#b8c5a4';rvSignCtx.font='20px sans-serif';rvSignCtx.fillText('RESPECT THE RIVER',256,179);
        rvSignCtx.font='16px sans-serif';rvSignCtx.fillText('PACK IT IN  /  PACK IT OUT',256,212);
        [2.23,2.97].forEach(x=>box(0.07,1.15,0.07,rvCampWood,x,0.58,-2.3));
        box(1.13,0.57,0.065,rvCampWood,2.6,1.01,-2.3);
        const rvSign=new THREE.Mesh(new THREE.PlaneGeometry(1.08,0.54),new THREE.MeshStandardMaterial({map:asTex(rvSignCv),roughness:0.9}));
        rvSign.position.set(2.6,1.01,-2.263);riverGroup.add(rvSign);
        // Three planks and footprints mark the descent to the water.
        for(let i=0;i<3;i++) box(0.65,0.045,0.18,rvCampWood,-1.75-i*0.11,rivH(-1.75-i*0.11,1.55)+0.04,1.35+i*0.23,0,0.1);
        for(let i=0;i<20;i++) {
            const z=-2+i*0.25,x=2.8-Math.sin(i*0.10)*2.5+(i%2?0.1:-0.1);
            rvPut(rvStones,x,rivH(x,z)+0.006,z,0.04,0.009,0.09,0x646b5d,0,0.4);
        }
        for(const batch of rvBatches) {
            const mesh=new THREE.InstancedMesh(batch.geometry,batch.material,batch.items.length);
            batch.items.forEach((item,i)=>{ mesh.setMatrixAt(i,item.matrix); mesh.setColorAt(i,new THREE.Color(item.color)); });
            mesh.castShadow=mesh.receiveShadow=true; riverGroup.add(mesh);
        }

        // Foam threads travel through the pool and gather behind the rocks.
        const rvFoamMat=new THREE.MeshBasicMaterial({map:rapids2Tex,transparent:true,opacity:0.48,depthWrite:false,side:THREE.DoubleSide});
        const rvFoam=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),rvFoamMat,65);
        rvFoam.instanceMatrix.setUsage(THREE.DynamicDrawUsage);rvFoam.frustumCulled=false;riverGroup.add(rvFoam);
        const rvFoamSeeds=Array.from({length:65},()=>({u:0.08+rvRand()*0.84,z:rvRand()*26,s:0.10+rvRand()*0.22,speed:0.35+rvRand()*0.6}));
        const rvFallingGeo=new THREE.BufferGeometry();
        rvFallingGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0.7,0, -0.3,0,0.07, 0,-0.7,0, 0,0.7,0, 0,-0.7,0, 0.3,0,0.07],3));
        rvFallingGeo.computeVertexNormals();
        const rvFalling=new THREE.InstancedMesh(rvFallingGeo,new THREE.MeshStandardMaterial({color:0xcfac59,side:THREE.DoubleSide,roughness:1}),48);
        rvFalling.instanceMatrix.setUsage(THREE.DynamicDrawUsage);rvFalling.frustumCulled=false;riverGroup.add(rvFalling);
        const rvLeafSeeds=Array.from({length:48},()=>({x:-10+rvRand()*14,z:-5+rvRand()*22,phase:rvRand(),s:0.025+rvRand()*0.025}));

        // ── Dog's plaid blanket on the gravel bar (nap routine intact) ──
        const rvPlaidCv=mkCanvas(128,128),rvPlaidCtx=rvPlaidCv.getContext('2d');
        rvPlaidCtx.fillStyle='#576452';rvPlaidCtx.fillRect(0,0,128,128);
        for(let i=0;i<128;i+=32){rvPlaidCtx.fillStyle='rgba(30,46,40,0.7)';rvPlaidCtx.fillRect(i,0,15,128);rvPlaidCtx.fillRect(0,i,128,15);rvPlaidCtx.fillStyle='#b8a57b';rvPlaidCtx.fillRect(i+22,0,2,128);rvPlaidCtx.fillRect(0,i+22,128,2);}
        box(0.70,0.035,0.82,new THREE.MeshStandardMaterial({map:asTex(rvPlaidCv,2,2),roughness:1}),BEDX,0.023,BEDZ);

        // ── Sun disc + shadow-casting daylight ──
        const riverSunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.85, 26),
            new THREE.MeshBasicMaterial({ color: 0xfff2cf, fog: false, transparent: true, opacity: 0.95 }));
        riverSunDisc.renderOrder = 1;
        addTarget.add(riverSunDisc);
        const riverSun = new THREE.DirectionalLight(0xffe8c0, 0);
        riverSun.castShadow = true;
        riverSun.shadow.mapSize.set(2048, 2048);
        riverSun.shadow.camera.left = -14; riverSun.shadow.camera.right = 14;
        riverSun.shadow.camera.top = 14;   riverSun.shadow.camera.bottom = -14;
        riverSun.shadow.camera.near = 1;   riverSun.shadow.camera.far = 40;
        riverSun.shadow.bias = -0.0015;
        addTarget.add(riverSun);
        addTarget.add(riverSun.target);

        // Day-cycle color endpoints (time slider: 0 misty dawn → 1 clear noon)
        const rSkyDawn = new THREE.Color(0xd9a678);
        const rSkyNoon = new THREE.Color(0x9cc4e4);
        const rSkyCol  = new THREE.Color();
        const rSunDawn = new THREE.Color(0xffb066);
        const rSunNoon = new THREE.Color(0xfff2da);
        const rGrDawn  = new THREE.Color(0x6a5a40);
        const rGrNoon  = new THREE.Color(0x718258);

        addTarget = apiaryGroup;

        // ═══════════════════════════════
        //  APIARY — hives in a flowering meadow
        // ═══════════════════════════════

        // ── Meadow: warm green with clover, worn grass paths to the hives ──
        const apgCv = mkCanvas(1024, 1024);
        {
            const ag = apgCv.getContext('2d');
            ag.fillStyle = '#5a7038'; ag.fillRect(0, 0, 1024, 1024);
            for (let i = 0; i < 900; i++) {
                ag.fillStyle = ['#66803f', '#4e6430', '#72884a', '#556c34'][(Math.random() * 4) | 0];
                ag.globalAlpha = 0.25 + Math.random() * 0.35;
                ag.beginPath();
                ag.ellipse(Math.random() * 1024, Math.random() * 1024, 6 + Math.random() * 24, 5 + Math.random() * 16, Math.random() * 3, 0, Math.PI * 2);
                ag.fill();
            }
            ag.globalAlpha = 1;
            // clover heads
            for (let i = 0; i < 700; i++) {
                ag.fillStyle = Math.random() < 0.7 ? '#e8e4d4' : '#d8a8c0';
                ag.globalAlpha = 0.5 + Math.random() * 0.4;
                ag.beginPath();
                ag.arc(Math.random() * 1024, Math.random() * 1024, 1.2 + Math.random() * 1.6, 0, Math.PI * 2);
                ag.fill();
            }
            ag.globalAlpha = 1;
            // worn path from the desk toward the hive row
            ag.strokeStyle = '#9a8c62'; ag.lineWidth = 26; ag.globalAlpha = 0.5;
            ag.beginPath(); ag.moveTo(512, 512);
            ag.quadraticCurveTo(430, 440, 340, 400);
            ag.stroke();
            ag.globalAlpha = 1;
        }
        const apgTex = new THREE.CanvasTexture(apgCv);
        apgTex.colorSpace = THREE.SRGBColorSpace;
        apgTex.anisotropy = MAX_ANISO;
        const apGround = new THREE.Mesh(new THREE.PlaneGeometry(34, 34),
            new THREE.MeshStandardMaterial({ map: apgTex, roughness: 1.0 }));
        apGround.rotation.x = -Math.PI / 2;
        apGround.receiveShadow = true;
        addTarget.add(apGround);

        // ── Langstroth hives: stand, brood box, painted supers, tin lid ──
        const hiveEntrances = [];
        const hiveGroups = [];
        const hivePaints = [0xe8e2d4, 0xc8d8e0, 0xe4d8b0, 0xd4e0c8, 0xe0ccc0];
        const hive = (hx, hz, ry, tint, supers) => {
            const g = new THREE.Group();
            hiveGroups.push(g);
            g.position.set(hx, 0, hz);
            g.rotation.y = ry;
            addTarget.add(g);
            const paint = lm(tint, 0, 0, 0.85);
            const p = (w, h, d, m, px, py, pz) => {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
                mesh.position.set(px, py, pz);
                mesh.castShadow = mesh.receiveShadow = true;
                g.add(mesh);
                return mesh;
            };
            // cinder-block stand
            p(0.14, 0.18, 0.5, lm(0x8a8880, 0, 0, 0.95), -0.24, 0.09, 0);
            p(0.14, 0.18, 0.5, lm(0x8a8880, 0, 0, 0.95), 0.24, 0.09, 0);
            p(0.66, 0.045, 0.56, lm(0x6a5438, 0, 0, 0.9), 0, 0.20, 0);   // bottom board
            // brood box + supers, each a hair different in tone
            let y = 0.225;
            for (let s = 0; s < supers; s++) {
                const hgt = s === 0 ? 0.30 : 0.22;
                const m = s === 0 ? paint : lm(hivePaints[(Math.random() * hivePaints.length) | 0], 0, 0, 0.85);
                p(0.58, hgt, 0.48, m, 0, y + hgt / 2, 0);
                // frame rest lip
                p(0.60, 0.02, 0.50, lm(0x8a7a5c, 0, 0, 0.9), 0, y + hgt, 0);
                y += hgt + 0.02;
            }
            p(0.62, 0.055, 0.52, paint, 0, y + 0.027, 0);                 // inner cover
            p(0.66, 0.035, 0.56, lm(0xb0b4b8, 0, 0, 0.35, 0.8), 0, y + 0.075, 0); // tin telescoping lid
            // entrance slot + landing board
            p(0.30, 0.035, 0.02, lm(0x2a2018, 0, 0, 0.9), 0, 0.245, 0.245);
            p(0.34, 0.02, 0.10, lm(0x9a8a68, 0, 0, 0.9), 0, 0.215, 0.29);
            const world = new THREE.Vector3(0, 0.26, 0.32).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(hx, 0, hz));
            hiveEntrances.push(world);
        };
        hive(-3.6, -3.4, 0.28, hivePaints[0], 3);
        hive(-2.3, -3.9, 0.12, hivePaints[1], 2);
        hive(-1.0, -4.1, 0.0, hivePaints[2], 4);
        hive(0.4, -4.0, -0.14, hivePaints[3], 2);
        hive(1.7, -3.6, -0.3, hivePaints[4], 3);

        // ── Wildflowers: stems with bright blossom heads ──
        const flowerCols = [0xe8e0f0, 0xf0d048, 0xe07898, 0xa8b8e8, 0xf0f0e8, 0xe89040];
        const flowerSpots = [];
        const flowerBlooms = [];
        for (let i = 0; i < 46; i++) {
            const fx = -8 + Math.random() * 16, fz = -1 + Math.random() * 9;
            if (Math.hypot(fx, fz) < 1.6) continue;   // keep the desk clearing open
            const fh = 0.14 + Math.random() * 0.16;
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, fh, 5), lm(0x4a6430, 0, 0, 1.0));
            stem.position.set(fx, fh / 2, fz);
            addTarget.add(stem);
            const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035 + Math.random() * 0.025, 0),
                lm(flowerCols[(Math.random() * flowerCols.length) | 0], 0, 0, 0.8));
            bloom.position.set(fx, fh + 0.03, fz);
            bloom.castShadow = true;
            addTarget.add(bloom);
            flowerSpots.push([fx, fh + 0.05, fz]);
            flowerBlooms.push(bloom);
        }

        // ── Blossoming orchard trees + a rail fence behind the hives ──
        const blossomCols = [0xf0d8e0, 0xe8c4d0, 0xf4e8ec];
        const blossomTree = (bx, bz, s) => {
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.10 * s, 0.9 * s, 6), lm(0x5a4430, 0, 0, 0.95));
            trunk.position.set(bx, 0.45 * s, bz);
            trunk.castShadow = trunk.receiveShadow = true;
            addTarget.add(trunk);
            for (let k = 0; k < 4; k++) {
                const c = new THREE.Mesh(new THREE.IcosahedronGeometry((0.36 + Math.random() * 0.22) * s, 0),
                    lm(Math.random() < 0.75 ? blossomCols[(Math.random() * 3) | 0] : 0x7a9a4e, 0, 0, 0.9));
                c.position.set(bx + (Math.random() - 0.5) * 0.55 * s, (0.95 + Math.random() * 0.5) * s, bz + (Math.random() - 0.5) * 0.55 * s);
                c.castShadow = c.receiveShadow = true;
                addTarget.add(c);
            }
        };
        [[-6.5, -5.5, 1.6], [-4.8, -7.2, 2.0], [3.8, -6.0, 1.7], [6.2, -3.8, 1.4],
         [-8.2, -1.5, 1.8], [7.4, 0.8, 1.9], [5.6, 4.8, 1.5], [-7.0, 4.0, 1.6]].forEach(([x, z, s]) => blossomTree(x, z, s));
        for (let i = 0; i < 9; i++) {   // scattered pines beyond the orchard (flat meadow ground)
            const a = Math.random() * Math.PI * 2, r = 11 + Math.random() * 4;
            pine(Math.sin(a) * r, Math.cos(a) * r - 2, 1.6 + Math.random() * 1.2);
        }
        const fenceMat = lm(0x7a6a4e, 0, 0, 0.95);
        for (let fx2 = -6.5; fx2 <= 4.5; fx2 += 1.4) {
            box(0.08, 0.7, 0.08, fenceMat, fx2, 0.35, -5.6);
        }
        box(11.2, 0.05, 0.06, fenceMat, -1, 0.55, -5.6);
        box(11.2, 0.05, 0.06, fenceMat, -1, 0.3, -5.6);

        // ── The beekeeper: white suit, veil, smoker in hand ──
        const suitMat = lm(0xece8dc, 0, 0, 0.92);
        const veilMat = lm(0x2a2a2c, 0, 0, 0.8);
        const bk = new THREE.Group();
        bk.position.set(-2.9, 0, -3.0);
        bk.rotation.y = 2.6;
        addTarget.add(bk);
        const bkP = (w, h, d, m, x, y, z, rx = 0, rz = 0) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
            mesh.position.set(x, y, z);
            mesh.rotation.set(rx, 0, rz);
            mesh.castShadow = true;
            bk.add(mesh);
            return mesh;
        };
        bkP(0.13, 0.5, 0.14, suitMat, -0.08, 0.25, 0);   // legs
        bkP(0.13, 0.5, 0.14, suitMat, 0.08, 0.25, 0);
        bkP(0.32, 0.42, 0.20, suitMat, 0, 0.70, 0);      // suit torso
        bkP(0.10, 0.34, 0.10, suitMat, -0.21, 0.62, 0.02, 0.5, 0.15);  // arms, one reaching
        const bkArmR = bkP(0.10, 0.34, 0.10, suitMat, 0.22, 0.60, -0.02, 0.9, -0.1);
        bkP(0.19, 0.20, 0.19, suitMat, 0, 1.03, 0);      // hood
        bkP(0.15, 0.15, 0.02, veilMat, 0, 1.02, 0.095);  // dark veil screen
        bkP(0.06, 0.06, 0.06, lm(0xc8a860, 0, 0, 0.8), 0.24, 0.44, 0.14); // glove
        // smoker: little tin can with spout and bellows
        const smoker = new THREE.Group();
        smoker.position.set(0.3, 0.42, 0.22);
        bk.add(smoker);
        const smokerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 8), lm(0x9a9ea2, 0, 0, 0.35, 0.8));
        smoker.add(smokerBody);
        const spout = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 8), lm(0x9a9ea2, 0, 0, 0.35, 0.8));
        spout.position.y = 0.10;
        smoker.add(spout);
        const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 0.03), lm(0x8a4432, 0, 0, 0.8));
        bellows.position.set(0, -0.01, -0.055);
        smoker.add(bellows);
        // smoke puffs (smoker slider)
        const SMOKE_N = 30;
        const smokePos = new Float32Array(SMOKE_N * 3);
        const smokeSeed = [];
        for (let i = 0; i < SMOKE_N; i++) {
            smokeSeed.push(Math.random());
            smokePos[i * 3] = 0; smokePos[i * 3 + 1] = 0; smokePos[i * 3 + 2] = 0;
        }
        const smokeGeo = new THREE.BufferGeometry();
        smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
        const smokeMat = new THREE.PointsMaterial({
            color: 0xd8d4cc, size: 0.09, transparent: true, opacity: 0.4, sizeAttenuation: true, depthWrite: false,
        });
        const smokePoints = new THREE.Points(smokeGeo, smokeMat);
        addTarget.add(smokePoints);
        const smokerWorld = new THREE.Vector3();

        // ── Bees: an ambient cloud + hero bees with flapping wings ──
        const BEE_N = 110;
        const beePos = new Float32Array(BEE_N * 3);
        const beeSeed = [];
        for (let i = 0; i < BEE_N; i++) {
            // each bee owns a home entrance and a favorite flower
            const ent = hiveEntrances[(Math.random() * hiveEntrances.length) | 0];
            const fl = flowerSpots.length ? flowerSpots[(Math.random() * flowerSpots.length) | 0] : [0, 0.3, 2];
            beeSeed.push({ ent, fl, ph: Math.random() * 9, sp: 0.10 + Math.random() * 0.18 });
        }
        const beeGeo = new THREE.BufferGeometry();
        beeGeo.setAttribute('position', new THREE.BufferAttribute(beePos, 3));
        const beeMat = new THREE.PointsMaterial({
            color: 0xe8b428, size: 0.035, transparent: true, opacity: 0.9, sizeAttenuation: true,
        });
        const beePoints = new THREE.Points(beeGeo, beeMat);
        addTarget.add(beePoints);
        const heroBees = [];
        for (let i = 0; i < 6; i++) {
            const g = new THREE.Group();
            const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.05), lm(0x2a2016, 0, 0, 0.8));
            g.add(thorax);
            const abdomen = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.06), lm(0xe8b428, 0, 0, 0.8));
            abdomen.position.z = 0.055;
            g.add(abdomen);
            [0.035, 0.062].forEach(sz => {
                const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.012), lm(0x2a2016, 0, 0, 0.8));
                stripe.position.z = sz;
                g.add(stripe);
            });
            const wingMat2 = new THREE.MeshBasicMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
            const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), wingMat2);
            wL.position.set(-0.04, 0.025, 0.01);
            wL.rotation.z = 0.3;
            g.add(wL);
            const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), wingMat2);
            wR.position.set(0.04, 0.025, 0.01);
            wR.rotation.z = -0.3;
            g.add(wR);
            addTarget.add(g);
            const ent = hiveEntrances[i % hiveEntrances.length];
            const fl = flowerSpots.length ? flowerSpots[(Math.random() * flowerSpots.length) | 0] : [1, 0.3, 3];
            heroBees.push({ g, wL, wR, ent, fl, ph: Math.random() * 9, sp: 0.06 + Math.random() * 0.05 });
        }

        // ── Harvest wheelbarrow: supers coming back full, jars of honey ──
        const wb = new THREE.Group();
        wb.position.set(-0.9, 0, -2.1);
        wb.rotation.y = 0.7;
        addTarget.add(wb);
        const wbMat = lm(0x3a6a52, 0, 0, 0.7, 0.3);
        const wbP = (w, h, d, m, x, y, z, rx = 0, rz = 0) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
            mesh.position.set(x, y, z);
            mesh.rotation.set(rx, 0, rz);
            mesh.castShadow = mesh.receiveShadow = true;
            wb.add(mesh);
            return mesh;
        };
        wbP(0.42, 0.05, 0.62, wbMat, 0, 0.28, 0);                 // tray floor
        wbP(0.05, 0.20, 0.62, wbMat, -0.22, 0.38, 0, 0, 0.25);    // flared sides
        wbP(0.05, 0.20, 0.62, wbMat, 0.22, 0.38, 0, 0, -0.25);
        wbP(0.42, 0.20, 0.05, wbMat, 0, 0.38, -0.30, -0.25, 0);
        wbP(0.42, 0.20, 0.05, wbMat, 0, 0.38, 0.30, 0.25, 0);
        wbP(0.035, 0.035, 0.7, lm(0x8a6a44, 0, 0, 0.9), -0.15, 0.22, 0.42); // handles
        wbP(0.035, 0.035, 0.7, lm(0x8a6a44, 0, 0, 0.9), 0.15, 0.22, 0.42);
        wbP(0.04, 0.24, 0.04, wbMat, -0.16, 0.12, 0.28);          // legs
        wbP(0.04, 0.24, 0.04, wbMat, 0.16, 0.12, 0.28);
        const wbWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 12), lm(0x2a2c2e, 0, 0, 0.8));
        wbWheel.rotation.z = Math.PI / 2;
        wbWheel.position.set(0, 0.12, -0.34);
        wbWheel.castShadow = true;
        wb.add(wbWheel);
        wbP(0.34, 0.2, 0.3, lm(0xe4d8b0, 0, 0, 0.85), 0, 0.48, -0.08);  // full super riding home
        [[-0.09, 0.16], [0.08, 0.10]].forEach(([jx, jz]) => {            // honey jars
            const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.11, 10),
                lm(0xd88a18, 0xd88a18, 0.35, 0.3));
            jar.position.set(jx, 0.44, jz);
            jar.castShadow = true;
            wb.add(jar);
            const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), lm(0xc8a028, 0, 0, 0.4, 0.7));
            lid.position.set(jx, 0.505, jz);
            wb.add(lid);
        });

        // ── A black bear, paws up on the fence, eyeing the hives ──
        const bearMat = lm(0x2e2018, 0, 0, 0.9);
        const bearMuzzle = lm(0x6a4a30, 0, 0, 0.85);
        const bear = new THREE.Group();
        bear.position.set(-2.6, 0, -5.95);
        bear.rotation.y = 0.15;
        addTarget.add(bear);
        const bearP = (w, h, d, m, x, y, z, rx = 0) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
            mesh.position.set(x, y, z);
            mesh.rotation.x = rx;
            mesh.castShadow = mesh.receiveShadow = true;
            bear.add(mesh);
            return mesh;
        };
        bearP(0.5, 0.75, 0.42, bearMat, 0, 0.55, -0.1, -0.15);   // upright body leaning in
        bearP(0.42, 0.35, 0.36, bearMat, 0, 0.18, -0.16);        // haunches
        bearP(0.12, 0.42, 0.14, bearMat, -0.16, 0.85, 0.08, -0.7); // forelegs on the rail
        bearP(0.12, 0.42, 0.14, bearMat, 0.16, 0.85, 0.08, -0.7);
        bearP(0.10, 0.08, 0.12, bearMat, -0.16, 1.02, 0.26);     // paws
        bearP(0.10, 0.08, 0.12, bearMat, 0.16, 1.02, 0.26);
        const bearHead = new THREE.Group();
        bearHead.position.set(0, 1.06, 0.02);
        bear.add(bearHead);
        const bhP = (w, h, d, m, x, y, z) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            bearHead.add(mesh);
            return mesh;
        };
        bhP(0.30, 0.26, 0.28, bearMat, 0, 0.1, 0);               // head
        bhP(0.14, 0.11, 0.14, bearMuzzle, 0, 0.03, 0.19);        // muzzle
        bhP(0.05, 0.04, 0.03, lm(0x0e0c0a, 0, 0, 0.5), 0, 0.06, 0.27);  // nose
        bhP(0.08, 0.08, 0.05, bearMat, -0.12, 0.25, -0.02);      // round ears
        bhP(0.08, 0.08, 0.05, bearMat, 0.12, 0.25, -0.02);
        [-0.07, 0.07].forEach(ex =>
            bhP(0.028, 0.028, 0.02, lm(0x0e0c0a, 0, 0, 0.4), ex, 0.14, 0.145));

        // ── Clark's shady blanket under the near blossom tree ──
        box(0.62, 0.028, 0.74, lm(0x4a5a7a, 0, 0, 1.0), BEDX, 0.015, BEDZ);
        box(0.5, 0.02, 0.6, lm(0x8a9ab8, 0, 0, 1.0), BEDX, 0.038, BEDZ);

        // ── Golden sun with shadows + sky endpoints ──
        const apSun = new THREE.DirectionalLight(0xfff0d0, 0);
        apSun.castShadow = true;
        apSun.shadow.mapSize.set(2048, 2048);
        apSun.shadow.camera.left = -12; apSun.shadow.camera.right = 12;
        apSun.shadow.camera.top = 12;   apSun.shadow.camera.bottom = -12;
        apSun.shadow.camera.near = 1;   apSun.shadow.camera.far = 36;
        apSun.shadow.bias = -0.0015;
        addTarget.add(apSun);
        addTarget.add(apSun.target);
        const apSkyMorn = new THREE.Color(0xf0d8b0);
        const apSkyNoon = new THREE.Color(0xa8cce8);
        const apSkyCol  = new THREE.Color();
        const apGrMorn  = new THREE.Color(0x8a7a50);
        const apGrNoon  = new THREE.Color(0x74885a);

        addTarget = tavernGroup;

        // ═══════════════════════════════
        //  THE TAVERN — a low, timber-framed inn on a wet autumn night.
        //  An inglenook hearth at one end, a bar down the other, and a cat
        //  who has claimed the warm end of the counter.
        // ═══════════════════════════════

        const TV = { hx: 5.4, zBack: -5.0, zFront: 4.6, ceil: 3.0 };
        const TV_CZ = (TV.zBack + TV.zFront) / 2, TV_DEPTH = TV.zFront - TV.zBack;

        // ── Soft grain, for embers and motes ──
        const tvDotCv = mkCanvas(64, 64);
        {
            const g = tvDotCv.getContext('2d');
            const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            rg.addColorStop(0, 'rgba(255,255,255,1)');
            rg.addColorStop(0.35, 'rgba(255,255,255,0.5)');
            rg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
        }
        const tvDotTex = new THREE.CanvasTexture(tvDotCv);

        // ── Fieldstone: irregular courses, soot at the top, damp at the foot ──
        const stoneCv = mkCanvas(1024, 1024);
        const stoneBumpCv = mkCanvas(512, 512);
        {
            const st = stoneCv.getContext('2d');
            const bp = stoneBumpCv.getContext('2d');
            st.fillStyle = '#3b352f'; st.fillRect(0, 0, 1024, 1024);        // mortar
            bp.fillStyle = '#3a3a3a'; bp.fillRect(0, 0, 512, 512);
            let y = 0, row = 0;
            while (y < 1024) {
                const rh = 74 + Math.random() * 46;
                let x = -Math.random() * 120;
                while (x < 1024) {
                    const w = 90 + Math.random() * 130;
                    const warm = Math.random() < 0.4;
                    const tone = 78 + Math.random() * 58;
                    st.fillStyle = warm
                        ? `rgb(${tone * 1.1 | 0},${tone * 0.92 | 0},${tone * 0.76 | 0})`
                        : `rgb(${tone * 0.92 | 0},${tone * 0.94 | 0},${tone * 0.9 | 0})`;
                    st.beginPath();
                    st.roundRect(x + 6, y + 6, w - 12, rh - 12, 10 + Math.random() * 14);
                    st.fill();
                    st.fillStyle = 'rgba(255,246,230,0.07)';                 // top-lit face
                    st.beginPath(); st.roundRect(x + 10, y + 10, w - 20, (rh - 12) * 0.34, 9); st.fill();
                    st.fillStyle = 'rgba(0,0,0,0.22)';                       // shadowed underside
                    st.beginPath(); st.roundRect(x + 10, y + rh - 20, w - 20, 9, 5); st.fill();
                    bp.fillStyle = `rgb(${150 + Math.random() * 60 | 0},0,0)`;
                    bp.beginPath();
                    bp.roundRect((x + 6) / 2, (y + 6) / 2, (w - 12) / 2, (rh - 12) / 2, 6);
                    bp.fill();
                    x += w;
                }
                y += rh; row++;
            }
            for (let i = 0; i < 90; i++) {                                   // damp and soot
                const dark = Math.random() < 0.5;
                st.fillStyle = dark ? 'rgba(18,14,10,0.30)' : 'rgba(70,80,58,0.16)';
                st.beginPath();
                st.ellipse(Math.random() * 1024, dark ? Math.random() * 340 : 700 + Math.random() * 324,
                    40 + Math.random() * 130, 24 + Math.random() * 80, Math.random() * 3, 0, Math.PI * 2);
                st.fill();
            }
            speckle(st, 1024, 1024, 5200, 0.11, '#8a8078', '#221e1a');
            speckle(bp, 512, 512, 2600, 0.3, '#c8c8c8', '#2a2a2a');
        }
        const stoneMat = new THREE.MeshStandardMaterial({
            map: asTex(stoneCv, 2.2, 1.1), bumpMap: asTex(stoneBumpCv, 2.2, 1.1, false),
            bumpScale: 0.7, roughness: 0.96,
        });
        const stoneMatV = new THREE.MeshStandardMaterial({
            map: asTex(stoneCv, 1.8, 1.1), bumpMap: asTex(stoneBumpCv, 1.8, 1.1, false),
            bumpScale: 0.7, roughness: 0.96,
        });

        // ── Lime plaster between the timbers ──
        const tvPlasterCv = mkCanvas(512, 512);
        {
            const g = tvPlasterCv.getContext('2d');
            g.fillStyle = '#cbbb9c'; g.fillRect(0, 0, 512, 512);
            for (let i = 0; i < 220; i++) {
                g.fillStyle = ['#d6c7a8', '#bfae8e', '#c4b393', '#ab9a7c'][(Math.random() * 4) | 0];
                g.globalAlpha = 0.14 + Math.random() * 0.24;
                g.beginPath();
                g.ellipse(Math.random() * 512, Math.random() * 512,
                    18 + Math.random() * 70, 12 + Math.random() * 46, Math.random() * 3, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 0.2;                                             // smoke staining up top
            g.fillStyle = '#5a4c3a';
            for (let i = 0; i < 40; i++) {
                g.beginPath();
                g.ellipse(Math.random() * 512, Math.random() * 150, 30 + Math.random() * 90, 16 + Math.random() * 40, 0, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
            speckle(g, 512, 512, 3000, 0.1, '#e0d2b4', '#8a7a60');
        }
        const tvPlaster = new THREE.MeshStandardMaterial({ map: asTex(tvPlasterCv, 2.4, 1), roughness: 0.97 });

        const oakMat = new THREE.MeshStandardMaterial({
            map: asTex(darkWood.map, 1, 1), bumpMap: asTex(darkWood.bump, 1, 1, false),
            bumpScale: 0.4, color: 0x8a7050, roughness: 0.8,
        });
        const oakDk = new THREE.MeshStandardMaterial({
            map: asTex(darkWood.map, 1, 1), bumpMap: asTex(darkWood.bump, 1, 1, false),
            bumpScale: 0.4, color: 0x50402c, roughness: 0.85,
        });
        const tvIron = lm(0x24242a, 0, 0, 0.55, 0.55);
        const tvBrass = lm(0xb08a3a, 0, 0, 0.55, 0.45);
        const tvPewter = lm(0x8e8f96, 0, 0, 0.42, 0.6);

        // ── Floor: worn boards, darker under the tables, polished by the hearth ──
        const tvFloorGeo = new THREE.PlaneGeometry(TV.hx * 2, TV_DEPTH, 36, 32);
        {
            const p = tvFloorGeo.attributes.position;
            const cols = new Float32Array(p.count * 3);
            const tmp = new THREE.Color();
            const dark = new THREE.Color(0.52, 0.46, 0.38), pale = new THREE.Color(1.22, 1.14, 1.0);
            for (let i = 0; i < p.count; i++) {
                const x = p.getX(i), z = -p.getY(i) + TV_CZ;
                // scuffed pale where boots go: along the bar and in front of the fire
                const bar = Math.exp(-Math.pow((x - 3.5) / 0.9, 2));
                const fire = Math.exp(-(Math.pow((x - 2.2) / 1.6, 2) + Math.pow((z + 3.5) / 1.2, 2)));
                const mid = Math.exp(-Math.pow((x - 0.2) / 2.4, 2)) * 0.5;
                tmp.copy(dark).lerp(pale, THREE.MathUtils.clamp(Math.max(bar, fire, mid), 0, 1));
                cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
            }
            tvFloorGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        }
        const tvFloor = new THREE.Mesh(tvFloorGeo,
            new THREE.MeshStandardMaterial({
                map: asTex(planks.map, 3, 3), bumpMap: asTex(planks.bump, 3, 3, false),
                bumpScale: 0.9, color: 0x8f7c66, roughness: 0.8, vertexColors: true,
            }));
        tvFloor.rotation.x = -Math.PI / 2;
        tvFloor.position.z = TV_CZ;
        tvFloor.receiveShadow = true;
        addTarget.add(tvFloor);

        // ── Walls: stone dado, plaster above, exposed timber frame ──
        const tvWall = (w, x, z, ry, sMat) => {
            const dado = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.15), sMat);
            dado.position.set(x, 0.575, z); dado.rotation.y = ry;
            dado.receiveShadow = true; addTarget.add(dado);
            const up = new THREE.Mesh(new THREE.PlaneGeometry(w, TV.ceil - 1.15), tvPlaster);
            up.position.set(x, 1.15 + (TV.ceil - 1.15) / 2, z); up.rotation.y = ry;
            up.receiveShadow = true; addTarget.add(up);
            // frame: sill rail, studs, and a brace or two
            const nx = Math.sin(ry) * 0.05, nz = Math.cos(ry) * 0.05;
            box(w, 0.17, 0.1, oakDk, x + nx, 1.2, z + nz, 0, ry, 0);
            box(w, 0.19, 0.1, oakDk, x + nx, TV.ceil - 0.1, z + nz, 0, ry, 0);
            const studs = Math.max(2, Math.round(w / 1.35));
            for (let i = 0; i <= studs; i++) {
                const o = -w / 2 + (i / studs) * w;
                box(0.15, TV.ceil - 1.3, 0.09, oakDk,
                    x + nx + Math.cos(ry) * o, (TV.ceil + 1.28) / 2 - 0.05, z + nz - Math.sin(ry) * o, 0, ry, 0);
            }
            for (let i = 0; i < studs; i += 2) {                              // diagonal braces
                const o = -w / 2 + ((i + 0.5) / studs) * w;
                box(0.12, (TV.ceil - 1.3) * 1.25, 0.08, oakDk,
                    x + nx + Math.cos(ry) * o, (TV.ceil + 1.28) / 2 - 0.05, z + nz - Math.sin(ry) * o,
                    0, ry, (i % 4 === 0 ? 0.5 : -0.5));
            }
        };
        tvWall(TV.hx * 2, 0, TV.zBack, 0, stoneMat);
        tvWall(TV_DEPTH, -TV.hx, TV_CZ, Math.PI / 2, stoneMatV);
        tvWall(TV_DEPTH, TV.hx, TV_CZ, -Math.PI / 2, stoneMatV);

        // ── Ceiling: sooty boards on heavy joists, hung with the season's drying ──
        const tvCeil = new THREE.Mesh(new THREE.PlaneGeometry(TV.hx * 2, TV_DEPTH),
            new THREE.MeshStandardMaterial({
                map: asTex(darkWood.map, 5, 5), color: 0x4a3a26, roughness: 0.96,
            }));
        tvCeil.rotation.x = Math.PI / 2;
        tvCeil.position.set(0, TV.ceil, TV_CZ);
        addTarget.add(tvCeil);
        for (let bz = TV.zBack + 0.9; bz < TV.zFront; bz += 1.15)
            box(TV.hx * 2, 0.24, 0.2, oakDk, 0, TV.ceil - 0.13, bz);
        box(0.3, TV.ceil, 0.3, oakDk, -TV.hx + 0.2, TV.ceil / 2, TV.zBack + 0.2);   // corner posts
        box(0.3, TV.ceil, 0.3, oakDk, TV.hx - 0.2, TV.ceil / 2, TV.zBack + 0.2);
        box(0.3, TV.ceil, 0.3, oakDk, -TV.hx + 0.2, TV.ceil / 2, TV.zFront - 0.2);
        // bundles of herbs and hops strung from the joists
        const tvHerbCols = [0x6a7a3a, 0x8a7a32, 0x5a6a30, 0x7a6a3c];
        for (let i = 0; i < 14; i++) {
            const hx = -4.4 + (i % 7) * 1.45, hz = TV.zBack + 1.05 + ((i / 7) | 0) * 2.3;
            const bundle = new THREE.Group();
            bundle.position.set(hx, TV.ceil - 0.26, hz);
            addTarget.add(bundle);
            for (let k = 0; k < 5; k++) {
                const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26 + Math.random() * 0.12, 5),
                    lm(tvHerbCols[(k + i) % 4], 0, 0, 0.95));
                sprig.position.set((Math.random() - 0.5) * 0.07, -0.15, (Math.random() - 0.5) * 0.07);
                sprig.rotation.set((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3);
                bundle.add(sprig);
            }
            box(0.02, 0.09, 0.02, tvIron, hx, TV.ceil - 0.22, hz);
        }

        // ── The inglenook: stone arch, bressummer beam, and a fire that works ──
        const FPX2 = 2.2, FPZ2 = -4.88;
        box(3.3, TV.ceil, 0.55, stoneMat, FPX2, TV.ceil / 2, FPZ2 - 0.05);
        box(3.7, 0.2, 1.15, stoneMat, FPX2, 0.1, FPZ2 + 0.42);                // hearthstone
        box(3.1, 0.34, 0.62, oakDk, FPX2, 1.66, FPZ2 + 0.3);                  // bressummer
        box(3.2, 0.1, 0.7, oakMat, FPX2, 1.86, FPZ2 + 0.32);                  // mantel shelf
        [-1.25, 1.25].forEach(o => box(0.42, 1.5, 0.62, stoneMat, FPX2 + o, 0.95, FPZ2 + 0.3));  // jambs
        box(1.95, 1.3, 0.12, lm(0x080604, 0, 0, 1.0), FPX2, 0.85, FPZ2 + 0.22);   // firebox void
        for (let i = 0; i < 5; i++)                                            // sooty back-brick
            box(0.36, 0.22, 0.06, lm(0x19120c, 0, 0, 0.98), FPX2 - 0.72 + i * 0.36, 0.4 + (i % 2) * 0.24, FPZ2 + 0.26);
        // andirons, ember bed, logs
        [-0.6, 0.6].forEach(o => {
            box(0.05, 0.3, 0.05, tvIron, FPX2 + o, 0.34, FPZ2 + 0.52);
            box(0.05, 0.06, 0.7, tvIron, FPX2 + o, 0.24, FPZ2 + 0.3);
        });
        const emberMat2 = lm(0x3a1002, 0xff3c08, 0.9);
        box(1.5, 0.09, 0.5, emberMat2, FPX2, 0.24, FPZ2 + 0.32);
        const tvLogs = [];
        [[-0.34, 0.5, 0], [0.3, -0.45, 0.06], [-0.02, 0.18, 0.13]].forEach(([ox, rz3, oy]) => {
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.95, 8), lm(0x2b1a0e, 0x8a2a04, 0.25));
            log.position.set(FPX2 + ox * 0.6, 0.33 + oy, FPZ2 + 0.32);
            log.rotation.z = Math.PI / 2 + rz3 * 0.35;
            log.rotation.y = rz3 * 0.7;
            log.castShadow = true;
            addTarget.add(log);
            tvLogs.push(log);
        });
        const tvFlames = [];
        const tvFlameCols = [0xffdd66, 0xff9922, 0xff5511, 0xffc040];
        for (let i = 0; i < 9; i++) {
            const fh2 = 0.34 + Math.random() * 0.3;
            const fm = new THREE.Mesh(new THREE.ConeGeometry(0.08 + Math.random() * 0.06, fh2, 6),
                new THREE.MeshBasicMaterial({ color: tvFlameCols[i % 4], transparent: true, opacity: 0.85, depthWrite: false }));
            fm.position.set(FPX2 - 0.55 + i * 0.14, 0.34 + fh2 / 2, FPZ2 + 0.32 + (Math.random() - 0.5) * 0.16);
            fm.userData.baseY = 0.34;
            fm.renderOrder = 2;
            addTarget.add(fm);
            tvFlames.push(fm);
        }
        const hearthLight = new THREE.PointLight(0xff7726, 0, 11, 1.6);
        hearthLight.position.set(FPX2, 0.85, FPZ2 + 0.85);
        addTarget.add(hearthLight);
        const hearthLight2 = new THREE.PointLight(0xff5a18, 0, 5, 1.8);
        hearthLight2.position.set(FPX2, 0.4, FPZ2 + 0.4);
        addTarget.add(hearthLight2);
        // embers riding the draught up the flue
        const TV_EMB = 70;
        const tvEmbPos = new Float32Array(TV_EMB * 3);
        const tvEmbSeed = [];
        for (let i = 0; i < TV_EMB; i++) tvEmbSeed.push(Math.random(), (Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 0.4);
        const tvEmbGeo = new THREE.BufferGeometry();
        tvEmbGeo.setAttribute('position', new THREE.BufferAttribute(tvEmbPos, 3));
        const tvEmbMat = new THREE.PointsMaterial({
            color: 0xff9a3a, size: 0.05, map: tvDotTex, transparent: true, opacity: 0.9,
            sizeAttenuation: true, depthWrite: false,
        });
        addTarget.add(new THREE.Points(tvEmbGeo, tvEmbMat));
        // fire irons and a log basket
        [[-1.72, 0.5], [-1.62, 0.6], [-1.52, 0.45]].forEach(([ix, ih], i) => {
            box(0.025, ih, 0.025, tvIron, FPX2 + ix, ih / 2 + 0.2, FPZ2 + 0.6);
            if (i === 0) box(0.14, 0.03, 0.03, tvIron, FPX2 + ix + 0.05, 0.2, FPZ2 + 0.6);
        });
        {
            const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.3, 12, 1, true),
                new THREE.MeshStandardMaterial({ map: asTex(weaveTex(), 3, 1), roughness: 0.95, side: THREE.DoubleSide }));
            basket.position.set(FPX2 + 1.95, 0.15, FPZ2 + 0.75);
            basket.castShadow = true;
            addTarget.add(basket);
            for (let i = 0; i < 5; i++) {
                const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.42, 7), oakDk);
                l.position.set(FPX2 + 1.95 + (Math.random() - 0.5) * 0.2, 0.24 + i * 0.045, FPZ2 + 0.75 + (Math.random() - 0.5) * 0.16);
                l.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.4, Math.random(), 0);
                l.castShadow = true;
                addTarget.add(l);
            }
        }
        // pot crane with a copper kettle swung clear above the flame tips
        box(0.04, 1.35, 0.04, tvIron, FPX2 - 0.92, 0.88, FPZ2 + 0.3);
        box(0.9, 0.04, 0.04, tvIron, FPX2 - 0.48, 1.5, FPZ2 + 0.3);
        const tvKettle = new THREE.Group();
        tvKettle.position.set(FPX2 - 0.1, 1.5, FPZ2 + 0.3);
        addTarget.add(tvKettle);
        {
            const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6), tvIron);
            chain.position.set(0, -0.09, 0);
            chain.castShadow = true;
            tvKettle.add(chain);
        }
        {
            const pot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 9), lm(0x9a5a28, 0, 0, 0.4, 0.7));
            pot.scale.y = 0.85;
            pot.position.y = -0.28;
            pot.castShadow = true;
            tvKettle.add(pot);
            const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.011, 6, 14, Math.PI), tvIron);
            handle.position.y = -0.26;
            tvKettle.add(handle);
            const spout = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.11, 7), lm(0x9a5a28, 0, 0, 0.4, 0.7));
            spout.position.set(0.13, -0.24, 0);
            spout.rotation.z = -1.0;
            tvKettle.add(spout);
        }

        // ── Mantel dressing: candles, pewter, a clock, small pumpkins ──
        const candleLights = [];
        const candleAt = (cx3, cy3, cz3, scale = 1) => {
            box(0.045 * scale, 0.11 * scale, 0.045 * scale, lm(0xe8e0cc, 0, 0, 0.85), cx3, cy3 + 0.055 * scale, cz3);
            const fl2 = box(0.02, 0.05, 0.02, lm(0xffdd88, 0xffcc55, 2.2), cx3, cy3 + 0.135 * scale, cz3);
            const cl = new THREE.PointLight(0xffb050, 0.55, 1.9);
            cl.position.set(cx3, cy3 + 0.2 * scale, cz3);
            addTarget.add(cl);
            candleLights.push({ l: cl, f: fl2, ph: Math.random() * 9 });
            return fl2;
        };
        candleAt(FPX2 - 1.15, 1.91, FPZ2 + 0.3);
        candleAt(FPX2 + 1.2, 1.91, FPZ2 + 0.3);
        [[-0.55, 0.09], [-0.3, 0.07]].forEach(([o, s]) => {                    // pewter tankards on the mantel
            const tk = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 1.08, s * 2.1, 9), tvPewter);
            tk.position.set(FPX2 + o, 1.91 + s * 1.05, FPZ2 + 0.3);
            tk.castShadow = true;
            addTarget.add(tk);
        });
        {                                                                       // a small mantel clock
            const cv = mkCanvas(64, 64), c = cv.getContext('2d');
            c.fillStyle = '#e8e0c8'; c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.fill();
            c.strokeStyle = '#2a1a10'; c.lineWidth = 3;
            c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.stroke();
            c.lineWidth = 2.5; c.beginPath(); c.moveTo(32, 32); c.lineTo(44, 24); c.stroke();
            c.beginPath(); c.moveTo(32, 32); c.lineTo(28, 12); c.stroke();
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            box(0.2, 0.26, 0.12, oakMat, FPX2 + 0.62, 2.04, FPZ2 + 0.3);
            const face = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18),
                new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
            face.position.set(FPX2 + 0.62, 2.05, FPZ2 + 0.365);
            addTarget.add(face);
        }
        const pumpkin = (px3, py3, pz3, s3) => {
            const p2 = new THREE.Mesh(new THREE.SphereGeometry(s3, 11, 8), lm(0xd86818, 0, 0, 0.75));
            p2.scale.y = 0.78;
            p2.position.set(px3, py3 + s3 * 0.75, pz3);
            p2.castShadow = true;
            addTarget.add(p2);
            box(0.02, s3 * 0.5, 0.02, lm(0x4a5a2a, 0, 0, 0.9), px3, py3 + s3 * 1.55, pz3, 0, 0, 0.2);
        };
        pumpkin(FPX2 + 0.95, 1.91, FPZ2 + 0.3, 0.075);
        pumpkin(FPX2 + 2.35, 0.2, FPZ2 + 0.5, 0.16);
        pumpkin(FPX2 + 2.62, 0.2, FPZ2 + 0.9, 0.11);

        // ── Jack-o'-lanterns ──
        const jacks = [];
        const jackOLantern = (jx, jy, jz, s3, ry3) => {
            const g = new THREE.Group();
            g.position.set(jx, jy, jz);
            g.rotation.y = ry3;
            addTarget.add(g);
            const body = new THREE.Mesh(new THREE.SphereGeometry(s3, 13, 10), lm(0xd86818, 0, 0, 0.75));
            body.scale.y = 0.78;
            body.position.y = s3 * 0.75;
            body.castShadow = true;
            g.add(body);
            const stem = new THREE.Mesh(new THREE.BoxGeometry(0.025, s3 * 0.5, 0.025), lm(0x4a5a2a, 0, 0, 0.9));
            stem.position.y = s3 * 1.55;
            stem.rotation.z = 0.2;
            g.add(stem);
            const faceMat = lm(0x3a1400, 0xffb838, 1.8);
            const fz2 = s3 * 0.88;
            [[-0.38, 0.15], [0.38, 0.15]].forEach(([ex2, ey2]) => {
                const eye = new THREE.Mesh(new THREE.ConeGeometry(s3 * 0.18, s3 * 0.3, 3), faceMat);
                eye.position.set(ex2 * s3, s3 * (0.85 + ey2), fz2);
                g.add(eye);
            });
            const mouth = new THREE.Mesh(new THREE.BoxGeometry(s3 * 0.8, s3 * 0.14, 0.01), faceMat);
            mouth.position.set(0, s3 * 0.55, fz2);
            g.add(mouth);
            [[-0.28, 1], [0, -1], [0.28, 1]].forEach(([tx2, dir2]) => {
                const tooth = new THREE.Mesh(new THREE.BoxGeometry(s3 * 0.13, s3 * 0.12, 0.01), faceMat);
                tooth.position.set(tx2 * s3, s3 * (0.55 + dir2 * 0.11), fz2);
                g.add(tooth);
            });
            const jl = new THREE.PointLight(0xff9830, 0.6, 1.9);
            jl.position.set(0, s3 * 0.85, s3 * 0.4);
            g.add(jl);
            jacks.push({ l: jl, ph: Math.random() * 9, g });
        };
        jackOLantern(4.6, 0, -4.2, 0.22, -0.7);
        jackOLantern(-4.7, 0, -2.0, 0.18, 1.1);
        jackOLantern(-1.3, 0.98, 3.9, 0.14, 0.4);

        // ── Wall sconces: iron brackets with a candle, spaced round the room
        //    so the far corners aren't lit by the hearth alone ──
        const tvSconces = [];
        const tvSconce = (sx, sy, sz, ry) => {
            const g = new THREE.Group();
            g.position.set(sx, sy, sz);
            g.rotation.y = ry;
            addTarget.add(g);
            const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.22, 6), tvIron);
            bracket.rotation.z = Math.PI / 2;
            bracket.position.set(0, 0, 0.11);
            g.add(bracket);
            const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.04, 8), tvIron);
            cup.position.set(0, -0.02, 0.22);
            g.add(cup);
            const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.13, 8), lm(0xe8e0cc, 0, 0, 0.85));
            candle.position.set(0, 0.065, 0.22);
            g.add(candle);
            const flame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), lm(0xffdd88, 0xffcc55, 2.2));
            flame.position.set(0, 0.155, 0.22);
            g.add(flame);
            const light = new THREE.PointLight(0xffb050, 0.6, 3.2);
            light.position.set(0, 0.2, 0.22);
            g.add(light);
            candleLights.push({ l: light, f: flame, ph: Math.random() * 9 });
            tvSconces.push(light);
        };
        tvSconce(-TV.hx + 0.1, 1.9, -3.0, Math.PI / 2);
        tvSconce(-TV.hx + 0.1, 1.9, 1.0, Math.PI / 2);
        tvSconce(-1.8, 1.9, TV.zBack + 0.1, 0);
        tvSconce(3.6, 1.9, TV.zBack + 0.1, 0);

        // ── The bar: counter, foot rail, taps, back-bar, stools ──
        const BARX = 4.35;
        const tvBar = new THREE.Group();
        tvBar.position.set(BARX, 0, 0.1);
        addTarget.add(tvBar);
        const barAdd = m => { m.castShadow = true; m.receiveShadow = true; tvBar.add(m); return m; };
        barAdd(new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.02, 4.6), oakDk)).position.set(0, 0.51, 0);
        barAdd(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 4.8), oakMat)).position.set(-0.05, 1.06, 0);
        barAdd(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.13, 4.65), oakMat)).position.set(0, 0.92, 0);   // apron
        for (let i = 0; i < 7; i++)                                             // turned panel beading
            barAdd(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.05), oakMat)).position.set(-0.32, 0.55, -2.0 + i * 0.66);
        barAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.5, 8), tvBrass)).rotation.x = Math.PI / 2;
        tvBar.children[tvBar.children.length - 1].position.set(-0.5, 0.17, 0);   // brass foot rail
        [-1.9, 1.9].forEach(o => barAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), tvBrass)).position.set(-0.5, 0.09, o));
        // beer engines
        const tvTaps = [];
        [-0.7, -0.35, 0].forEach((o, i) => {
            barAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 10), tvBrass)).position.set(-0.12, 1.25, o);
            const lever = barAdd(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), oakMat));
            lever.position.set(-0.12, 1.46, o + 0.02);
            lever.rotation.x = -0.35;
            tvTaps.push(lever);
            barAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), tvBrass)).position.set(-0.22, 1.34, o);
        });
        // back-bar: shelves of bottles, a mirror, hanging tankards
        box(0.22, 2.0, 4.4, oakDk, TV.hx - 0.16, 1.0, 0.1);
        const bottleCols2 = [0x4a7a3a, 0x7a3a2a, 0xc8a028, 0x3a5a7a, 0x6a3a5a, 0x2a5a4a, 0x8a5a20];
        for (let s = 0; s < 3; s++) {
            box(0.3, 0.05, 4.2, oakMat, TV.hx - 0.3, 0.95 + s * 0.5, 0.1);
            for (let i = 0; i < 13; i++) {
                const h = 0.2 + (i % 3) * 0.06;
                const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, h, 9),
                    lm(bottleCols2[(i + s) % 7], bottleCols2[(i + s) % 7], 0.14, 0.35));
                bot.position.set(TV.hx - 0.3, 0.98 + s * 0.5 + h / 2, -1.85 + i * 0.32);
                bot.castShadow = true;
                addTarget.add(bot);
                if (i % 3 === 0) box(0.03, 0.05, 0.03, lm(0x2a1a10, 0, 0, 0.9), TV.hx - 0.3, 0.98 + s * 0.5 + h + 0.02, -1.85 + i * 0.32);
            }
        }
        {   // a foxed mirror behind the middle shelf
            const cv = mkCanvas(128, 128), c = cv.getContext('2d');
            const gr = c.createLinearGradient(0, 0, 128, 128);
            gr.addColorStop(0, '#3a3830'); gr.addColorStop(0.5, '#5a5648'); gr.addColorStop(1, '#2e2c26');
            c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
            speckle(c, 128, 128, 900, 0.4, '#7a7464', '#1a1814');
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            const mir = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.7),
                new THREE.MeshStandardMaterial({ map: tx, roughness: 0.25, metalness: 0.7 }));
            mir.position.set(TV.hx - 0.18, 2.15, 0.1);
            mir.rotation.y = -Math.PI / 2;
            addTarget.add(mir);
            box(0.06, 0.82, 1.62, oakMat, TV.hx - 0.14, 2.15, 0.1);
        }
        box(0.06, 0.06, 3.4, oakMat, BARX - 0.5, 2.5, 0.1);                     // tankard rail
        for (let i = 0; i < 9; i++) {                                            // tankards hung by the handle
            const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.13, 9), tvPewter);
            tk.position.set(BARX - 0.5, 2.38, -1.5 + i * 0.38);
            tk.castShadow = true;
            addTarget.add(tk);
            const hd = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 5, 10, Math.PI), tvPewter);
            hd.position.set(BARX - 0.5, 2.44, -1.5 + i * 0.38);
            hd.rotation.y = Math.PI / 2;
            addTarget.add(hd);
        }
        // stools along the bar
        const tvStool = (sx2, sz2, h = 0.62) => {
            const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.07, 12), oakMat);
            seat.position.set(sx2, h, sz2);
            seat.castShadow = seat.receiveShadow = true;
            addTarget.add(seat);
            for (let i = 0; i < 3; i++) {
                const a = (i / 3) * Math.PI * 2 + 0.4;
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, h, 6), oakDk);
                leg.position.set(sx2 + Math.cos(a) * 0.11, h / 2, sz2 + Math.sin(a) * 0.11);
                leg.rotation.set(Math.sin(a) * 0.11, 0, -Math.cos(a) * 0.11);
                leg.castShadow = true;
                addTarget.add(leg);
            }
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 5, 12), oakDk);
            ring.rotation.x = Math.PI / 2;
            ring.position.set(sx2, h * 0.35, sz2);
            addTarget.add(ring);
        };
        [-1.6, -0.75, 0.85, 1.7].forEach(sz => tvStool(3.6, sz));
        // casks stacked behind the bar end
        [[4.9, 0.34, 2.75], [4.9, 0.34, 3.35], [4.9, 0.95, 3.05]].forEach(([kx, ky, kz]) => {
            const keg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.5, 12), oakDk);
            keg.rotation.z = Math.PI / 2;
            keg.position.set(kx, ky, kz);
            keg.castShadow = keg.receiveShadow = true;
            addTarget.add(keg);
            [-0.17, 0.17].forEach(hoop => {
                const h2 = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.018, 6, 14), tvIron);
                h2.rotation.y = Math.PI / 2;
                h2.position.set(kx + hoop, ky, kz);
                addTarget.add(h2);
            });
            box(0.06, 0.06, 0.06, tvBrass, kx - 0.3, ky - 0.04, kz);            // tap
        });

        // ── Tables, benches and what is on them ──
        const tvTable = (tx2, tz2, ry, withCandle = true) => {
            const g = new THREE.Group();
            g.position.set(tx2, 0, tz2);
            g.rotation.y = ry;
            addTarget.add(g);
            const top = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.07, 0.78), oakMat);
            top.position.y = 0.74;
            top.castShadow = top.receiveShadow = true;
            g.add(top);
            [[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]].forEach(([ox, oz]) => {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.71, 0.08), oakDk);
                leg.position.set(ox, 0.355, oz);
                leg.castShadow = true;
                g.add(leg);
            });
            box(0.06, 0.06, 0.62, oakDk, tx2 + Math.cos(ry) * -0.5, 0.2, tz2 - Math.sin(ry) * -0.5, 0, ry, 0);
            box(0.06, 0.06, 0.62, oakDk, tx2 + Math.cos(ry) * 0.5, 0.2, tz2 - Math.sin(ry) * 0.5, 0, ry, 0);
            [-0.62, 0.62].forEach(oz => {                                        // benches
                const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.28), oakMat);
                b2.position.set(0, 0.44, oz);
                b2.castShadow = b2.receiveShadow = true;
                g.add(b2);
                [-0.44, 0.44].forEach(ox => {
                    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.41, 0.24), oakDk);
                    bl.position.set(ox, 0.205, oz);
                    bl.castShadow = true;
                    g.add(bl);
                });
            });
            if (withCandle) {
                const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.035, 10), tvPewter);
                stub.position.set(0.18, 0.795, -0.06);
                g.add(stub);
                candleAt(tx2 + Math.cos(ry) * 0.18 + Math.sin(ry) * -0.06, 0.8,
                    tz2 - Math.sin(ry) * 0.18 + Math.cos(ry) * -0.06);
            }
            return g;
        };
        const tvTableA = tvTable(-3.5, -1.2, 0.25);
        const tvTableB = tvTable(-3.2, 2.4, -0.4);
        const tvTableC = tvTable(1.9, 2.9, 0.55);
        // tankards, a jug, bread, cards and dice scattered over them
        const tvTankards = [];
        const tvTankard = (mx, mz, full = true) => {
            const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.13, 10), tvPewter);
            mug.position.set(mx, 0.845, mz);
            mug.castShadow = true;
            addTarget.add(mug);
            const hd = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 5, 10, Math.PI), tvPewter);
            hd.position.set(mx + 0.06, 0.845, mz);
            hd.rotation.y = Math.PI / 2;
            addTarget.add(hd);
            if (full) {
                const ale = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 10), lm(0x8a5418, 0, 0, 0.5));
                ale.position.set(mx, 0.9, mz);
                addTarget.add(ale);
                const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.049, 0.022, 10), lm(0xf0e6cc, 0, 0, 0.9));
                foam.position.set(mx, 0.913, mz);
                addTarget.add(foam);
            }
            tvTankards.push(mug);
            return mug;
        };
        tvTankard(-3.75, -1.5); tvTankard(-3.15, -0.95); tvTankard(-3.4, 2.15, false);
        tvTankard(2.05, 3.1); tvTankard(1.62, 2.72);
        tvTankard(3.72, -1.6); tvTankard(3.72, 0.85);
        {   // a jug and a board of bread on table A
            const jug = new THREE.Mesh(new THREE.SphereGeometry(0.1, 11, 8), lm(0x8a6a48, 0, 0, 0.9));
            jug.scale.set(1, 1.2, 1);
            jug.position.set(-3.35, 0.86, -1.35);
            jug.castShadow = true;
            addTarget.add(jug);
            box(0.05, 0.09, 0.05, lm(0x8a6a48, 0, 0, 0.9), -3.35, 1.0, -1.35);
            const board = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.2), oakMat);
            board.position.set(-3.6, 0.79, -0.95);
            addTarget.add(board);
            [[-0.06, 0], [0.05, 0.03]].forEach(([ox, oz]) => {
                const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 9, 7), lm(0xc09a58, 0, 0, 0.95));
                loaf.scale.set(1.3, 0.7, 1);
                loaf.position.set(-3.6 + ox, 0.83, -0.95 + oz);
                loaf.castShadow = true;
                addTarget.add(loaf);
            });
        }
        {   // cards and dice mid-game on table C
            for (let i = 0; i < 5; i++) {
                const card = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, 0.1), lm(0xe4dcc4, 0, 0, 0.9));
                card.position.set(1.75 + i * 0.02, 0.783 + i * 0.004, 3.05 + (Math.random() - 0.5) * 0.1);
                card.rotation.y = Math.random() * 1.4;
                addTarget.add(card);
            }
            [[2.22, 2.85], [2.3, 2.95]].forEach(([dx, dz]) => {
                const die = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), lm(0xe8e2d0, 0, 0, 0.7));
                die.position.set(dx, 0.795, dz);
                die.rotation.set(Math.random(), Math.random(), Math.random());
                die.castShadow = true;
                addTarget.add(die);
            });
        }

        // ── Wagon-wheel chandelier ──
        const tvChand = new THREE.Group();
        tvChand.position.set(0.1, TV.ceil - 0.24, 1.5);
        addTarget.add(tvChand);
        {
            const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 7, 22), oakDk);
            rim.rotation.x = Math.PI / 2;
            rim.position.y = -0.55;
            rim.castShadow = true;
            tvChand.add(rim);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), oakDk);
            hub.position.y = -0.55;
            tvChand.add(hub);
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.03), oakDk);
                spoke.position.set(Math.cos(a) * 0.24, -0.55, Math.sin(a) * 0.24);
                spoke.rotation.y = -a;
                tvChand.add(spoke);
                const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 5), tvIron);
                chain.position.set(Math.cos(a) * 0.23, -0.27, Math.sin(a) * 0.23);
                chain.rotation.z = -Math.cos(a) * 0.38;
                chain.rotation.x = Math.sin(a) * 0.38;
                tvChand.add(chain);
                // candle + flame on the rim
                const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.16, 8), lm(0xe8e0cc, 0, 0, 0.85));
                cd.position.set(Math.cos(a) * 0.46, -0.45, Math.sin(a) * 0.46);
                tvChand.add(cd);
                const fl = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 6), lm(0xffdd88, 0xffcc55, 2.2));
                fl.position.set(Math.cos(a) * 0.46, -0.35, Math.sin(a) * 0.46);
                tvChand.add(fl);
                candleLights.push({ l: (() => {
                    const cl = new THREE.PointLight(0xffb050, 0.4, 2.4);
                    cl.position.set(Math.cos(a) * 0.46, -0.33, Math.sin(a) * 0.46);
                    tvChand.add(cl);
                    return cl;
                })(), f: fl, ph: Math.random() * 9 });
            }
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 8), tvIron);
            rod.position.y = 0.13;
            rod.castShadow = true;
            tvChand.add(rod);
        }
        box(0.14, 0.05, 0.14, oakDk, 0.1, TV.ceil - 0.02, 1.5);   // ceiling mount, fixed

        // ── Left wall: two leaded windows with the weather outside ──
        const dusk = mkCanvas(192, 192);
        {
            const du = dusk.getContext('2d');
            const dg = du.createLinearGradient(0, 0, 0, 192);
            dg.addColorStop(0, '#0d0c22'); dg.addColorStop(0.55, '#2e1c34'); dg.addColorStop(0.85, '#7a3a1e');
            dg.addColorStop(1, '#3a1c10');
            du.fillStyle = dg; du.fillRect(0, 0, 192, 192);
            for (let i = 0; i < 34; i++) {
                du.fillStyle = `rgba(230,235,255,${0.3 + Math.random() * 0.5})`;
                du.fillRect(Math.random() * 192, Math.random() * 90, 1.4, 1.4);
            }
            du.fillStyle = '#100c16';                                          // hills and bare trees
            du.beginPath();
            du.moveTo(0, 192); du.lineTo(0, 150); du.lineTo(45, 138);
            du.lineTo(90, 150); du.lineTo(135, 132); du.lineTo(192, 146); du.lineTo(192, 192);
            du.fill();
            du.strokeStyle = '#0a0810'; du.lineWidth = 2.5;
            [30, 74, 150].forEach(bx => {
                du.beginPath(); du.moveTo(bx, 150); du.lineTo(bx, 108); du.stroke();
                du.lineWidth = 1.6;
                [[-14, 92], [13, 96], [-9, 116]].forEach(([dx2, dy2]) => {
                    du.beginPath(); du.moveTo(bx, 116); du.lineTo(bx + dx2, dy2); du.stroke();
                });
                du.lineWidth = 2.5;
            });
        }
        const duskTex = new THREE.CanvasTexture(dusk);
        duskTex.colorSpace = THREE.SRGBColorSpace;
        const rainStreaks = [];
        const tvWindow = (wz) => {
            const view = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.25),
                new THREE.MeshBasicMaterial({ map: duskTex, fog: false }));
            view.position.set(-TV.hx + 0.09, 1.82, wz);
            view.rotation.y = Math.PI / 2;
            addTarget.add(view);
            box(0.1, 1.44, 1.24, oakDk, -TV.hx + 0.05, 1.82, wz);              // reveal frame
            box(0.07, 1.3, 0.05, oakMat, -TV.hx + 0.13, 1.82, wz);             // mullions
            box(0.07, 0.05, 1.06, oakMat, -TV.hx + 0.13, 1.82, wz);
            for (let i = -1; i <= 1; i += 2) box(0.06, 1.28, 0.03, oakMat, -TV.hx + 0.13, 1.82, wz + i * 0.26);
            box(0.24, 0.09, 1.3, oakMat, -TV.hx + 0.16, 1.14, wz);             // sill
            for (let i = 0; i < 7; i++) {                                       // rain on the glass
                const streak = new THREE.Mesh(
                    new THREE.BoxGeometry(0.005, 0.06 + Math.random() * 0.11, 0.007),
                    new THREE.MeshBasicMaterial({ color: 0x9ab8d8, transparent: true, opacity: 0.4, fog: false }));
                streak.position.set(-TV.hx + 0.11, 1.8, wz);
                streak.userData = { z0: wz - 0.44 + Math.random() * 0.88, sp: 0.35 + Math.random() * 0.5, ph: Math.random() };
                addTarget.add(streak);
                rainStreaks.push(streak);
            }
        };
        tvWindow(-0.4);
        tvWindow(2.3);

        // ── The cauldron, on its trivet in the back corner ──
        const CAX = -4.1, CAZ = -4.1;
        const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.4, 15, 11), lm(0x17171a, 0, 0, 0.6, 0.4));
        cauldron.scale.y = 0.82;
        cauldron.position.set(CAX, 0.46, CAZ);
        cauldron.castShadow = true;
        addTarget.add(cauldron);
        const cauldRim = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.042, 8, 22), lm(0x242426, 0, 0, 0.55, 0.5));
        cauldRim.rotation.x = Math.PI / 2;
        cauldRim.position.set(CAX, 0.74, CAZ);
        addTarget.add(cauldRim);
        {
            const bail = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.014, 6, 18, Math.PI), tvIron);
            bail.position.set(CAX, 0.76, CAZ);
            bail.rotation.y = Math.PI / 2;
            addTarget.add(bail);
        }
        for (let i = 0; i < 3; i++) {
            const a3 = (i / 3) * Math.PI * 2;
            box(0.055, 0.22, 0.055, lm(0x1a1a1c, 0, 0, 0.6, 0.4), CAX + Math.sin(a3) * 0.26, 0.11, CAZ + Math.cos(a3) * 0.26);
        }
        box(0.5, 0.06, 0.5, lm(0x2a1004, 0xd83c08, 0.55), CAX, 0.035, CAZ);
        const brew = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), lm(0x2a4a14, 0x52c832, 0.85));
        brew.rotation.x = -Math.PI / 2;
        brew.position.set(CAX, 0.72, CAZ);
        addTarget.add(brew);
        const brewLight = new THREE.PointLight(0x52c832, 0, 5);
        brewLight.position.set(CAX, 1.1, CAZ);
        addTarget.add(brewLight);
        const BUB_N = 28;
        const bubPos = new Float32Array(BUB_N * 3);
        const bubSeed = [];
        for (let i = 0; i < BUB_N; i++) {
            bubSeed.push(Math.random() * Math.PI * 2, Math.random() * 0.26, Math.random());
            bubPos[i * 3] = CAX; bubPos[i * 3 + 1] = 0.74; bubPos[i * 3 + 2] = CAZ;
        }
        const bubGeo = new THREE.BufferGeometry();
        bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
        const bubMat = new THREE.PointsMaterial({
            color: 0x8ae858, size: 0.06, map: tvDotTex, transparent: true, opacity: 0.85,
            sizeAttenuation: true, depthWrite: false,
        });
        const bubPoints = new THREE.Points(bubGeo, bubMat);
        addTarget.add(bubPoints);
        // a stirring paddle and a shelf of jars beside it
        {
            const paddle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.9, 7), oakMat);
            paddle.position.set(CAX + 0.16, 1.05, CAZ + 0.1);
            paddle.rotation.set(0.35, 0, 0.28);
            paddle.castShadow = true;
            addTarget.add(paddle);
        }
        box(0.9, 0.05, 0.24, oakMat, -TV.hx + 0.24, 1.55, -3.5, 0, Math.PI / 2, 0);
        for (let i = 0; i < 4; i++) {
            const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.13, 9),
                lm([0x6a7a3a, 0x7a4a2a, 0x3a5a6a, 0x6a3a4a][i], 0, 0, 0.55, 0.15));
            jar.position.set(-TV.hx + 0.24, 1.64, -3.85 + i * 0.24);
            jar.castShadow = true;
            addTarget.add(jar);
            box(0.05, 0.02, 0.05, lm(0x8a6a48, 0, 0, 0.9), -TV.hx + 0.24, 1.72, -3.85 + i * 0.24);
        }

        // ── Wall dressing: deer head, dartboard, fiddle, horseshoe, lantern ──
        const deer = new THREE.Group();
        deer.position.set(-1.6, 2.25, TV.zBack + 0.11);
        addTarget.add(deer);
        const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 10), oakMat);
        plaque.rotation.x = Math.PI / 2;
        deer.add(plaque);
        const deerMat = lm(0x7a5a38, 0, 0, 0.9);
        const dP2 = (w, h, d, m, x, y, z, rz4 = 0) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
            mesh.position.set(x, y, z);
            mesh.rotation.z = rz4;
            mesh.castShadow = true;
            deer.add(mesh);
            return mesh;
        };
        dP2(0.18, 0.2, 0.17, deerMat, 0, 0.06, 0.13);
        dP2(0.1, 0.11, 0.13, deerMat, 0, -0.045, 0.235);
        dP2(0.05, 0.04, 0.03, lm(0x141210, 0, 0, 0.5), 0, -0.065, 0.305);
        dP2(0.065, 0.095, 0.03, deerMat, -0.115, 0.145, 0.11, 0.5);
        dP2(0.065, 0.095, 0.03, deerMat, 0.115, 0.145, 0.11, -0.5);
        [[-1], [1]].forEach(([side]) => {
            const antMat = lm(0xc8b898, 0, 0, 0.85);
            dP2(0.035, 0.32, 0.035, antMat, side * 0.105, 0.31, 0.065, side * -0.35);
            dP2(0.03, 0.17, 0.03, antMat, side * 0.2, 0.4, 0.065, side * -0.9);
            dP2(0.028, 0.14, 0.028, antMat, side * 0.065, 0.46, 0.065, side * 0.25);
        });
        {   // dartboard with three darts in it
            const cv = mkCanvas(128, 128), c = cv.getContext('2d');
            c.fillStyle = '#1a1610'; c.beginPath(); c.arc(64, 64, 62, 0, Math.PI * 2); c.fill();
            for (let i = 0; i < 20; i++) {
                c.fillStyle = i % 2 ? '#e6dcc0' : '#241d14';
                c.beginPath(); c.moveTo(64, 64);
                c.arc(64, 64, 58, (i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2);
                c.fill();
            }
            [[40, '#a02020', '#1f7a3a'], [24, '#a02020', '#1f7a3a']].forEach(([r, ca, cb], k) => {
                for (let i = 0; i < 20; i++) {
                    c.fillStyle = i % 2 ? ca : cb;
                    c.beginPath(); c.moveTo(64, 64);
                    c.arc(64, 64, r, (i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2);
                    c.fill();
                    c.beginPath(); c.moveTo(64, 64);
                    c.arc(64, 64, r - (k ? 4 : 5), (i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2);
                    c.fillStyle = i % 2 ? '#e6dcc0' : '#241d14';
                    c.fill();
                }
            });
            c.fillStyle = '#1f7a3a'; c.beginPath(); c.arc(64, 64, 8, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#a02020'; c.beginPath(); c.arc(64, 64, 4, 0, Math.PI * 2); c.fill();
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            const board = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 24), lm(0x2a2018, 0, 0, 0.9));
            board.rotation.z = Math.PI / 2;
            board.position.set(TV.hx - 0.08, 1.85, -3.4);
            board.castShadow = true;
            addTarget.add(board);
            const face = new THREE.Mesh(new THREE.CircleGeometry(0.235, 26),
                new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }));
            face.position.set(TV.hx - 0.11, 1.85, -3.4);
            face.rotation.y = -Math.PI / 2;
            addTarget.add(face);
            for (let i = 0; i < 3; i++) {
                const a = 1.1 + i * 1.9, r = 0.06 + i * 0.045;
                box(0.09, 0.012, 0.012, tvPewter, TV.hx - 0.16, 1.85 + Math.sin(a) * r, -3.4 + Math.cos(a) * r);
                box(0.035, 0.03, 0.005, lm(0xc84020, 0, 0, 0.8), TV.hx - 0.21, 1.85 + Math.sin(a) * r, -3.4 + Math.cos(a) * r);
            }
        }
        {   // fiddle hung on the left wall
            const f = new THREE.Group();
            f.position.set(-TV.hx + 0.14, 2.2, 0.95);
            f.rotation.set(0, Math.PI / 2, 0.35);
            addTarget.add(f);
            const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lm(0x7a3a18, 0, 0, 0.45));
            body.scale.set(1, 1.35, 0.28);
            f.add(body);
            const upper = new THREE.Mesh(new THREE.SphereGeometry(0.095, 9, 7), lm(0x7a3a18, 0, 0, 0.45));
            upper.scale.set(1, 1.1, 0.28);
            upper.position.y = 0.14;
            f.add(upper);
            const neck = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.028), lm(0x2a1a10, 0, 0, 0.7));
            neck.position.y = 0.3;
            f.add(neck);
            const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.035), lm(0x2a1a10, 0, 0, 0.7));
            scroll.position.y = 0.44;
            f.add(scroll);
            const bow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.56, 0.012), lm(0x3a2414, 0, 0, 0.7));
            bow.position.set(0.1, 0.18, -0.03);
            bow.rotation.z = 0.16;
            f.add(bow);
        }
        {   // horseshoe over the door, and a hanging lantern
            const shoe = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 14, Math.PI * 1.35), tvIron);
            shoe.position.set(-1.3, 2.55, TV.zFront - 0.09);
            shoe.rotation.z = -Math.PI / 2 - 0.35;
            addTarget.add(shoe);
            const lant = new THREE.Group();
            lant.position.set(-2.6, 2.28, TV.zBack + 0.5);
            addTarget.add(lant);
            box(0.02, 0.42, 0.02, tvIron, -2.6, 2.52, TV.zBack + 0.5);
            const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.19, 6, 1, true),
                new THREE.MeshStandardMaterial({ color: 0xd8c890, emissive: 0xffb050, emissiveIntensity: 0.9, roughness: 0.4, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
            lant.add(cage);
            box(0.22, 0.03, 0.22, tvIron, -2.6, 2.39, TV.zBack + 0.5);
            box(0.2, 0.04, 0.2, tvIron, -2.6, 2.17, TV.zBack + 0.5);
            const ll = new THREE.PointLight(0xffa848, 0.9, 3.4);
            ll.position.set(-2.6, 2.28, TV.zBack + 0.55);
            addTarget.add(ll);
            candleLights.push({ l: ll, f: cage, ph: Math.random() * 9, lantern: true });
        }
        {   // chalk slate of the day's ale, and a broom in the corner
            const cv = mkCanvas(128, 160), c = cv.getContext('2d');
            c.fillStyle = '#20201c'; c.fillRect(0, 0, 128, 160);
            c.strokeStyle = 'rgba(230,228,214,0.85)'; c.lineWidth = 2.4;
            c.font = 'italic 700 19px Georgia, serif'; c.fillStyle = 'rgba(235,232,218,0.9)';
            c.textAlign = 'center';
            c.fillText('TODAY', 64, 30);
            c.beginPath(); c.moveTo(24, 40); c.lineTo(104, 40); c.stroke();
            c.font = '15px Georgia, serif';
            ['Harvest Ale', 'Spiced Cider', 'Mutton Pie', 'Bread & Cheese'].forEach((r, i) =>
                c.fillText(r, 64, 62 + i * 24));
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            box(0.06, 0.78, 0.62, oakDk, TV.hx - 0.08, 1.85, 1.9);
            const slate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66),
                new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }));
            slate.position.set(TV.hx - 0.12, 1.85, 1.9);
            slate.rotation.y = -Math.PI / 2;
            addTarget.add(slate);
            const broom = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 7), oakMat);
            broom.position.set(-5.05, 0.62, 3.9);
            broom.rotation.z = 0.16;
            broom.castShadow = true;
            addTarget.add(broom);
            const bristles = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 8), lm(0xa8863c, 0, 0, 0.97));
            bristles.position.set(-5.14, 0.15, 3.9);
            bristles.rotation.z = Math.PI + 0.16;
            addTarget.add(bristles);
            // sacks slumped by the wall
            [[-4.9, 3.0, 0.24], [-4.55, 3.2, 0.19]].forEach(([sx, sz, sr]) => {
                const sack = new THREE.Mesh(new THREE.SphereGeometry(sr, 9, 7), lm(0x9a8a64, 0, 0, 0.98));
                sack.scale.set(1, 1.25, 1);
                sack.position.set(sx, sr * 1.1, sz);
                sack.castShadow = sack.receiveShadow = true;
                addTarget.add(sack);
                box(sr * 0.5, 0.06, sr * 0.5, lm(0x8a7a58, 0, 0, 0.98), sx, sr * 2.3, sz);
            });
        }

        // ── Dust and smoke turning in the firelight ──
        const TV_MOTE = 90;
        const tvMotePos = new Float32Array(TV_MOTE * 3);
        const tvMoteSeed = [];
        for (let i = 0; i < TV_MOTE; i++) {
            tvMoteSeed.push(Math.random() * 7, Math.random(), Math.random() * 7);
            tvMotePos[i * 3] = (Math.random() - 0.5) * 9;
            tvMotePos[i * 3 + 1] = Math.random() * 2.6;
            tvMotePos[i * 3 + 2] = TV_CZ + (Math.random() - 0.5) * 8;
        }
        const tvMoteGeo = new THREE.BufferGeometry();
        tvMoteGeo.setAttribute('position', new THREE.BufferAttribute(tvMotePos, 3));
        const tvMoteMat = new THREE.PointsMaterial({
            color: 0xffc088, size: 0.035, map: tvDotTex, transparent: true, opacity: 0.4,
            sizeAttenuation: true, depthWrite: false,
        });
        addTarget.add(new THREE.Points(tvMoteGeo, tvMoteMat));

        // ── The tabby, asleep on the warm end of the bar ──
        const catMat = lm(0x6a6058, 0, 0, 0.9);
        const catDark = lm(0x40382f, 0, 0, 0.9);
        const cat = new THREE.Group();
        cat.position.set(4.3, 1.11, 1.75);
        cat.rotation.y = -1.1;
        addTarget.add(cat);
        const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.145, 11, 9), catMat);
        catBody.scale.set(1, 0.62, 0.85);
        catBody.position.y = 0.08;
        catBody.castShadow = true;
        cat.add(catBody);
        [[-0.055, 0.02], [0.045, -0.01]].forEach(([sx3, sz3]) => {
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.1, 0.22), catDark);
            stripe.position.set(sx3, 0.095, sz3);
            cat.add(stripe);
        });
        const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), catMat);
        catHead.position.set(0.11, 0.065, 0.065);
        catHead.castShadow = true;
        cat.add(catHead);
        [[-1], [1]].forEach(([side]) => {
            const ear = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.045, 4), catDark);
            ear.position.set(0.11 + side * 0.038, 0.135, 0.065);
            cat.add(ear);
        });
        const catTail = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.019, 6, 15, Math.PI * 1.3), catDark);
        catTail.rotation.x = -Math.PI / 2;
        catTail.position.set(-0.015, 0.028, 0.01);
        cat.add(catTail);

        let tvNextGloop = 3;

        // ── Clark's braided rug by the fire ──
        [0.38, 0.3, 0.21, 0.11].forEach((rr, i) => {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.048, 8, 26),
                lm([0x8a4a28, 0x6a5438, 0x9a6838, 0x5a3a24][i], 0, 0, 0.95));
            ring.rotation.x = -Math.PI / 2;
            ring.scale.z = 0.5;
            ring.position.set(BEDX, 0.022, BEDZ);
            ring.receiveShadow = true;
            addTarget.add(ring);
        });

        addTarget = videoGroup;

        // ═══════════════════════════════
        //  VIDEO STORE — Friday night, 1996. An independent rental shop:
        //  illustrated VHS sleeves, confetti carpet, CRTs and a busy checkout.
        // ═══════════════════════════════

        const VS = { hx: 6.2, zBack: -6.4, zFront: 4.2, ceil: 3.8 };
        const VS_CZ = (VS.zBack + VS.zFront) / 2, VS_DEPTH = VS.zFront - VS.zBack;

        // Shared sign painter — also used by the Mars world further down
        const signCv = (txt, w2, h2, fg, bg, fs) => {
            const cv = mkCanvas(w2, h2);
            const g = cv.getContext('2d');
            g.fillStyle = bg; g.fillRect(0, 0, w2, h2);
            g.fillStyle = fg;
            g.font = `italic 900 ${fs}px Arial, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(txt, w2 / 2, h2 / 2 + 2);
            const t2 = new THREE.CanvasTexture(cv);
            t2.colorSpace = THREE.SRGBColorSpace;
            t2.anisotropy = MAX_ANISO;
            return t2;
        };
        // The house style: gold on royal blue, on a torn-ticket badge
        const vTicketCv = (txt, w2, h2) => {
            const cv = mkCanvas(w2, h2), g = cv.getContext('2d');
            g.fillStyle = '#0d1a63'; g.fillRect(0, 0, w2, h2);
            g.fillStyle = '#ffc81e';
            const m = h2 * 0.16, notch = h2 * 0.13;
            g.beginPath();
            g.moveTo(m, m);
            g.lineTo(w2 - m, m);
            for (let y = m; y < h2 - m; y += notch * 2) {      // torn stub edge
                g.lineTo(w2 - m - notch * 0.5, y + notch);
                g.lineTo(w2 - m, Math.min(h2 - m, y + notch * 2));
            }
            g.lineTo(m, h2 - m);
            for (let y = h2 - m; y > m; y -= notch * 2) {
                g.lineTo(m + notch * 0.5, y - notch);
                g.lineTo(m, Math.max(m, y - notch * 2));
            }
            g.closePath(); g.fill();
            g.fillStyle = '#0d1a63';
            g.font = `italic 900 ${h2 * 0.42}px Arial, sans-serif`;
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(txt, w2 / 2, h2 / 2 + h2 * 0.02);
            const t2 = new THREE.CanvasTexture(cv);
            t2.colorSpace = THREE.SRGBColorSpace;
            t2.anisotropy = MAX_ANISO;
            return t2;
        };

        // ── Cover art. Every box on every shelf is painted from this ──
        const vRnd = (seed, n) => {
            const s = Math.sin(seed * 91.7 + n * 37.3) * 43758.5453;
            return s - Math.floor(s);
        };
        const vFilms = [
            ['MIDNIGHT', 'PURSUIT', '#cb583a', '#172331', '#ffe9af'],
            ['ORBITAL', 'DRIFT', '#287984', '#141c36', '#d2f5dd'],
            ['THE LAST', 'LIGHT', '#47745e', '#121c26', '#ecdfb2'],
            ['SUMMER', 'STATIC', '#eda177', '#547f98', '#fff3c6'],
            ['DEEP', 'CURRENT', '#308f9d', '#091b32', '#c9f5e8'],
            ['NEON', 'CITY', '#bc487e', '#29273d', '#f8d4a0'],
            ['WILD', 'WEEKEND', '#ebbd59', '#ca6774', '#fff6d2'],
            ['MOON', 'PATROL', '#6a83b9', '#273651', '#ffe49b'],
        ];
        const vCover = (g, x, y, w, h, seed) => {
            g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
            g.translate(x, y); g.scale(w / 256, h / 384);
            const R = n => vRnd(seed, n), kind = Math.floor(R(1) * vFilms.length), film = vFilms[kind];
            const gr = g.createLinearGradient(0, 0, 0, 384);
            gr.addColorStop(0, film[2]); gr.addColorStop(1, film[3]);
            g.fillStyle = gr; g.fillRect(0, 0, 256, 384);
            const disc = (cx, cy, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); };
            const poly = (pts, color) => { g.fillStyle = color; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); g.fill(); };
            // Original miniature movie posters share print proportions across tapes and lightboxes.
            if (kind === 0 || kind === 5) {
                disc(176, 160, 45, kind === 0 ? '#eda56a' : '#e08cab');
                for (let i = 0; i < 12; i++) {
                    const bh = 30 + R(i + 14) * 103;
                    g.fillStyle = i % 2 ? '#222936' : '#343c49'; g.fillRect(i * 24 - 6, 260 - bh, 22, bh);
                    g.fillStyle = '#e9ba77';
                    for (let j = 0; j < bh / 14; j++) if (R(i * 12 + j) > 0.3) g.fillRect(i * 24, 258 - bh + j * 14, 3, 6);
                }
                poly([[0, 384], [111, 240], [147, 240], [256, 384]], '#101c2b');
                g.strokeStyle = '#d4af71'; g.lineWidth = 3;
                for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(128, 255 + i * 24); g.lineTo(128, 268 + i * 24); g.stroke(); }
                if (kind === 0) {
                    poly([[59, 329], [71, 280], [174, 280], [195, 329]], '#111822');
                    poly([[79, 282], [91, 260], [155, 260], [171, 282]], '#63818a');
                    g.fillStyle = '#ff553d'; g.fillRect(70, 302, 31, 8); g.fillRect(154, 302, 31, 8);
                    g.fillStyle = '#c7ccb9'; g.fillRect(115, 312, 25, 9);
                } else {
                    disc(125, 231, 10, '#10151e');
                    poly([[111, 244], [140, 244], [150, 311], [104, 311]], '#111720');
                    g.fillStyle = '#10151e'; g.fillRect(113, 305, 9, 35); g.fillRect(134, 305, 9, 35);
                    g.strokeStyle = '#91b5bb'; g.lineWidth = 1;
                    for (let i = 0; i < 36; i++) { const px = R(i + 50) * 256, py = R(i + 90) * 220 + 120; g.beginPath(); g.moveTo(px, py); g.lineTo(px - 6, py + 23); g.stroke(); }
                }
            } else if (kind === 1 || kind === 7) {
                for (let i = 0; i < 75; i++) disc(R(i + 4) * 256, 122 + R(i + 87) * 220, i % 5 === 0 ? 1.6 : 0.7, '#dceee4');
                disc(161, 216, 69, kind === 1 ? '#a6c6b6' : '#d5b484');
                disc(181, 201, 57, kind === 1 ? '#477785' : '#9b807c');
                g.strokeStyle = '#c8e8d2'; g.lineWidth = 5; g.beginPath(); g.ellipse(161, 219, 97, 22, -0.35, 0, Math.PI * 2); g.stroke();
                if (kind === 1) {
                    poly([[35, 308], [104, 187], [115, 276], [139, 313], [99, 293]], '#f0eee0');
                    poly([[74, 284], [104, 217], [107, 266]], '#396472');
                    poly([[77, 306], [22, 349], [95, 317]], '#eead70');
                } else {
                    g.fillStyle = '#d9e7dc'; g.fillRect(52, 251, 59, 47); g.fillRect(46, 303, 72, 43);
                    g.fillStyle = '#192e48'; g.fillRect(59, 266, 44, 20);
                    disc(68, 275, 5, '#efb663'); disc(95, 275, 5, '#efb663');
                    g.fillStyle = '#b8d2d5'; g.fillRect(34, 312, 10, 32); g.fillRect(120, 312, 10, 32);
                }
            } else if (kind === 2) {
                disc(181, 155, 34, '#d7dbb4');
                for (let i = 0; i < 9; i++) { const tx = i * 33 - 10; poly([[tx - 34, 306], [tx + 8, 153 + R(i + 8) * 60], [tx + 43, 306]], '#172d2c'); }
                g.fillStyle = '#171b25'; g.fillRect(72, 220, 115, 105);
                poly([[60, 225], [126, 164], [199, 225]], '#111923');
                g.fillStyle = '#ddd07c'; g.fillRect(92, 235, 17, 28); g.fillRect(151, 235, 17, 28);
                g.fillStyle = '#a4563d'; g.fillRect(121, 284, 22, 41);
                poly([[121, 325], [143, 325], [202, 384], [53, 384]], '#425954');
            } else if (kind === 3 || kind === 6) {
                disc(174, 179, 50, '#f4d892');
                g.fillStyle = kind === 3 ? '#509da8' : '#95b99a'; g.fillRect(0, 222, 256, 162);
                for (let i = 0; i < 9; i++) { g.fillStyle = '#aed2ba'; g.fillRect(R(i + 8) * 256, 236 + i * 13, 25 + R(i) * 75, 2); }
                poly([[0, 384], [86, 231], [112, 231], [225, 384]], '#d4b788');
                poly([[50, 309], [67, 272], [165, 272], [184, 309]], kind === 3 ? '#c85456' : '#446f8c');
                g.fillStyle = '#eed8b2'; g.fillRect(66, 295, 104, 19);
                disc(78, 316, 12, '#263441'); disc(156, 316, 12, '#263441');
                for (let i = 0; i < 2; i++) { disc(94 + i * 30, 249, 10, '#533d41'); g.fillStyle = '#f4bd76'; g.fillRect(86 + i * 30, 260, 16, 17); }
                g.strokeStyle = '#335653'; g.lineWidth = 8; g.beginPath(); g.moveTo(216, 344); g.quadraticCurveTo(202, 244, 224, 180); g.stroke();
                for (let i = 0; i < 5; i++) poly([[224, 180], [177 + i * 15, 153 + (i % 2) * 14], [168 + i * 24, 202]], '#315a55');
            } else {
                for (let i = 0; i < 6; i++) poly([[70 + i * 27, 120], [10 + i * 41, 330], [47 + i * 39, 330]], 'rgba(143,229,212,0.09)');
                g.strokeStyle = '#153e4c'; g.lineWidth = 6;
                for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 34, 384); g.quadraticCurveTo(i * 34 - 30, 294, i * 34 + 8, 270); g.stroke(); }
                g.save(); g.translate(128, 248); g.rotate(-0.45);
                g.fillStyle = '#102936'; g.fillRect(-12, -20, 24, 61); disc(0, -31, 14, '#18313d');
                g.fillStyle = '#87b8b8'; g.fillRect(-10, -38, 20, 8);
                poly([[-10, 36], [-23, 83], [-2, 67], [10, 38]], '#192f3b');
                poly([[8, 37], [25, 77], [40, 79], [18, 32]], '#192f3b'); g.restore();
                for (let i = 0; i < 8; i++) { g.strokeStyle = '#b7ded2'; g.lineWidth = 1; g.beginPath(); g.arc(149 + Math.sin(i) * 8, 195 - i * 10, 2 + i % 3, 0, Math.PI * 2); g.stroke(); }
            }
            g.fillStyle = film[4]; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.font = '9px Arial'; g.fillText('FRIDAY NIGHT HOME ENTERTAINMENT', 128, 15);
            g.font = '900 32px Arial'; g.fillText(film[0], 128, 49, 228); g.fillText(film[1], 128, 83, 228);
            g.font = '8px monospace'; g.fillText('A NIGHT WORTH STAYING IN FOR', 128, 109);
            g.fillStyle = 'rgba(12,18,25,0.85)'; g.fillRect(0, 350, 256, 34);
            g.fillStyle = '#deded1'; g.font = '7px Arial'; g.fillText('STEREO / COLOR / DIGITALLY MASTERED', 128, 360);
            g.fillText('FRIDAY NIGHT PICTURES PRESENTS A HOME VIDEO RELEASE', 128, 372);
            g.fillStyle = '#111721'; g.fillRect(0, 0, 8, 384);
            g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(8, 0, 2, 384);
            g.restore();
        };
        // A packed shelf row baked into one texture — 1 draw call instead of 20
        const V_CW = 64, V_CH = 104;
        const vStripTex = (n, seed, gapChance = 0.07) => {
            const cv = mkCanvas(n * V_CW, V_CH), g = cv.getContext('2d');
            g.fillStyle = '#111318'; g.fillRect(0, 0, n * V_CW, V_CH);
            for (let i = 0; i < n; i++) {
                if (vRnd(seed, i * 3.7) < gapChance) continue;    // gone home for the weekend
                vCover(g, i * V_CW + 1, 2, V_CW - 2, V_CH - 4, seed * 13.7 + i * 5.1);
            }
            const t2 = new THREE.CanvasTexture(cv);
            t2.colorSpace = THREE.SRGBColorSpace;
            t2.anisotropy = MAX_ANISO;
            return t2;
        };
        let vStripSeed = 1;
        // A small pool of finished box faces, reused wherever tapes are piled up
        // and nobody is reading the titles — 30-odd canvases down to eight
        const vTapeMats = [];
        for (let i = 0; i < 8; i++) {
            const cv = mkCanvas(V_CW, V_CH), g = cv.getContext('2d');
            vCover(g, 0, 0, V_CW, V_CH, 900 + i * 23);
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            vTapeMats.push(new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
        }
        const vTapeMat = i => vTapeMats[((i % 8) + 8) % 8];

        // ── Materials ──
        const vBlue     = lm(0x236c70, 0, 0, 0.72);
        const vBlueDk   = lm(0x16383e, 0, 0, 0.8);
        const vGold     = lm(0xffc81e, 0, 0, 0.62);
        const vWallMat  = lm(0xd9dfd4, 0, 0, 0.93);
        const shelfDk   = lm(0x2a2c32, 0, 0, 0.72);
        const vTrim     = lm(0x9aa0aa, 0, 0, 0.45, 0.55);
        const vLaminate = lm(0xe6e2d4, 0, 0, 0.5, 0.05);
        const vPlastic  = lm(0x1b1c22, 0, 0, 0.6);

        // ── Carpet: the confetti pattern, worn pale along the aisles ──
        const vcCv = mkCanvas(512, 512);
        {
            const c = vcCv.getContext('2d');
            c.fillStyle = '#283137'; c.fillRect(0, 0, 512, 512);
            for (let i = 0; i < 420; i++) {
                c.fillStyle = ['#24379c', '#ffc81e', '#c8356e', '#1f9a8c', '#6f3ac4', '#e8452c'][(Math.random() * 6) | 0];
                c.globalAlpha = 0.45 + Math.random() * 0.45;
                c.save();
                c.translate(Math.random() * 512, Math.random() * 512);
                c.rotate(Math.random() * 3);
                const k = Math.random();
                if (k < 0.4) c.fillRect(-7, -1.6, 14, 3.2);
                else if (k < 0.7) {
                    c.strokeStyle = c.fillStyle; c.lineWidth = 2.6;
                    c.beginPath(); c.moveTo(-9, 0);
                    c.quadraticCurveTo(-3, -7, 0, 0); c.quadraticCurveTo(3, 7, 9, 0);
                    c.stroke();
                } else { c.beginPath(); c.arc(0, 0, 2.4, 0, Math.PI * 2); c.fill(); }
                c.restore();
            }
            c.globalAlpha = 1;
            speckle(c, 512, 512, 2600, 0.09, '#3a4ac0', '#080e2c');
        }
        const vFloorGeo = new THREE.PlaneGeometry(VS.hx * 2, VS_DEPTH, 40, 36);
        {   // per-vertex wear: bright traffic lanes down the aisles, dark under the racks
            const p = vFloorGeo.attributes.position;
            const cols = new Float32Array(p.count * 3);
            const tmp = new THREE.Color();
            const dim = new THREE.Color(0.62, 0.62, 0.7), worn = new THREE.Color(1.32, 1.3, 1.26);
            for (let i = 0; i < p.count; i++) {
                const x = p.getX(i);
                const lane = Math.max(
                    Math.exp(-Math.pow((Math.abs(x) - 4.8) / 1.05, 2)),   // wall aisles
                    Math.exp(-Math.pow((Math.abs(x) - 1.9) / 1.15, 2)) * 0.9);
                tmp.copy(dim).lerp(worn, THREE.MathUtils.clamp(lane, 0, 1));
                cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
            }
            vFloorGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        }
        const vFloor = new THREE.Mesh(vFloorGeo,
            new THREE.MeshStandardMaterial({ map: asTex(vcCv, 5, 4), roughness: 0.96, vertexColors: true }));
        vFloor.rotation.x = -Math.PI / 2;
        vFloor.position.z = VS_CZ;
        vFloor.receiveShadow = true;
        addTarget.add(vFloor);

        // ── Walls: warm white over a royal-blue wainscot, with a gold pinstripe ──
        const vWall = (w, x, z, ry) => {
            const up = new THREE.Mesh(new THREE.PlaneGeometry(w, VS.ceil - 1.0), vWallMat);
            up.position.set(x, 1.0 + (VS.ceil - 1.0) / 2, z);
            up.rotation.y = ry; up.receiveShadow = true;
            addTarget.add(up);
            const lo = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.0), vBlue);
            lo.position.set(x, 0.5, z);
            lo.rotation.y = ry; lo.receiveShadow = true;
            addTarget.add(lo);
            const pin = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.07), vGold);
            pin.position.set(x + Math.sin(ry) * 0.012, 1.03, z + Math.cos(ry) * 0.012);
            pin.rotation.y = ry;
            addTarget.add(pin);
        };
        vWall(VS.hx * 2, 0, VS.zBack, 0);
        vWall(VS_DEPTH, -VS.hx, VS_CZ, Math.PI / 2);
        vWall(VS_DEPTH, VS.hx, VS_CZ, -Math.PI / 2);

        // ── Drop ceiling: tile grid, recessed troughs, a dying tube ──
        const vCeilCv = mkCanvas(256, 256);
        {
            const c = vCeilCv.getContext('2d');
            c.fillStyle = '#c9c6ba'; c.fillRect(0, 0, 256, 256);
            speckle(c, 256, 256, 2400, 0.1, '#dedbcf', '#a8a598');
            c.strokeStyle = '#8e8b80'; c.lineWidth = 5;
            c.strokeRect(0, 0, 256, 256);
            c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 256);
            c.moveTo(0, 128); c.lineTo(256, 128); c.stroke();
        }
        const vCeil = new THREE.Mesh(new THREE.PlaneGeometry(VS.hx * 2, 1.8),
            new THREE.MeshStandardMaterial({ map: asTex(vCeilCv, 10, 9), roughness: 0.96 }));
        vCeil.rotation.x = Math.PI / 2;
        vCeil.position.set(0, VS.ceil, VS.zBack + 0.9);
        addTarget.add(vCeil);
        const vDiffCv = mkCanvas(64, 64);
        {
            const c = vDiffCv.getContext('2d');
            c.fillStyle = '#f6f7ef'; c.fillRect(0, 0, 64, 64);
            c.strokeStyle = '#d8dad0'; c.lineWidth = 2;
            for (let i = 0; i <= 64; i += 8) {
                c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.stroke();
                c.beginPath(); c.moveTo(0, i); c.lineTo(64, i); c.stroke();
            }
        }
        const fluoros = [];
        [-4.6, 4.6].forEach(fx => [-5.65].forEach(fz => {
            box(1.35, 0.1, 0.66, vTrim, fx, VS.ceil - 0.05, fz);
            const panel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.55),
                new THREE.MeshStandardMaterial({
                    map: asTex(vDiffCv, 3, 1), color: 0xf6f8f0,
                    emissive: 0xf2f5e8, emissiveIntensity: 1.0, roughness: 0.55,
                }));
            panel.position.set(fx, VS.ceil - 0.09, fz);
            addTarget.add(panel);
            fluoros.push(panel);
        }));
        // a couple of real lights so the room has direction, not just ambient
        [[-3.6, -3.0], [3.6, -3.0], [0, 1.2]].forEach(([lx, lz]) => {
            const pl = new THREE.PointLight(0xf2f5e8, 1.5, 9);
            pl.position.set(lx, VS.ceil - 0.4, lz);
            addTarget.add(pl);
        });

        // ── Shelving. Each row is one textured board, with a few real boxes
        //    pulled proud of the rest so the wall of covers has relief ──
        const vHeroTapes = [];
        const vShelfRow = (parent, len, y, z, ry, seed) => {
            const n = Math.max(4, Math.round(len / 0.145));
            const face = new THREE.Mesh(new THREE.BoxGeometry(len, 0.235, 0.035),
                new THREE.MeshStandardMaterial({ map: vStripTex(n, seed), roughness: 0.62 }));
            face.position.set(0, y + 0.13, z);
            face.rotation.y = ry;
            face.castShadow = face.receiveShadow = true;
            parent.add(face);
            const board = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.028, 0.3), shelfDk);
            board.position.set(0, y, z + (ry === 0 ? 0.12 : -0.12) * Math.cos(ry));
            board.rotation.y = ry;
            board.receiveShadow = true;
            parent.add(board);
            const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.035, 0.018), vTrim);
            rail.position.set(0, y + 0.03, z + (ry === 0 ? 0.145 : -0.145) * Math.cos(ry));
            rail.rotation.y = ry;
            parent.add(rail);
            if (vRnd(seed, 99) < 0.55) {          // one box turned face-out and proud
                const hx = (vRnd(seed, 7) - 0.5) * len * 0.7;
                const cv = mkCanvas(V_CW * 2, V_CH * 2), g = cv.getContext('2d');
                vCover(g, 0, 0, V_CW * 2, V_CH * 2, seed * 3.1 + 17);
                const tx = new THREE.CanvasTexture(cv);
                tx.colorSpace = THREE.SRGBColorSpace;
                const hero = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.235, 0.032),
                    new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
                hero.position.set(hx, y + 0.135, z + (ry === 0 ? 0.055 : -0.055) * Math.cos(ry));
                hero.rotation.y = ry + (vRnd(seed, 8) - 0.5) * 0.25;
                hero.castShadow = true;
                parent.add(hero);
                vHeroTapes.push({ m: hero, dir: ry === 0 ? 1 : -1 });
            }
        };
        // Double-sided gondola down the middle of an aisle
        const vGondolas = [];
        const vGondola = (x, z0, z1, seed) => {
            const g = new THREE.Group();
            const len = z1 - z0;
            g.position.set(x, 0, (z0 + z1) / 2);
            addTarget.add(g);
            const carcass = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.48, len), vBlueDk);
            carcass.position.y = 0.74;
            carcass.castShadow = carcass.receiveShadow = true;
            g.add(carcass);
            box(0.62, 0.06, len + 0.06, shelfDk, x, 0.03, (z0 + z1) / 2);        // kick plinth
            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, len + 0.06), vGold);
            cap.position.y = 1.51;
            g.add(cap);
            for (let s = 0; s < 4; s++) {
                const sy = 0.36 + s * 0.3;
                [-1, 1].forEach(side => {
                    const inner = new THREE.Group();
                    inner.position.set(side * 0.21, 0, 0);
                    inner.rotation.y = side > 0 ? 0 : Math.PI;
                    g.add(inner);
                    // rows run along the gondola's local Z, so build them rotated
                    const rowLen = len - 0.12;
                    const face = new THREE.Mesh(new THREE.BoxGeometry(rowLen, 0.235, 0.035),
                        new THREE.MeshStandardMaterial({ map: vStripTex(Math.round(rowLen / 0.145), vStripSeed++), roughness: 0.62 }));
                    face.rotation.y = Math.PI / 2;
                    face.position.set(0.035, sy + 0.13, 0);
                    face.castShadow = face.receiveShadow = true;
                    inner.add(face);
                    const board = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.028, rowLen + 0.04), shelfDk);
                    board.position.set(0.1, sy, 0);
                    board.receiveShadow = true;
                    inner.add(board);
                    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.035, rowLen + 0.04), vTrim);
                    rail.position.set(0.24, sy + 0.03, 0);
                    inner.add(rail);
                    if (vRnd(seed + s + side, 5) < 0.6) {
                        const cv = mkCanvas(V_CW * 2, V_CH * 2), gg = cv.getContext('2d');
                        vCover(gg, 0, 0, V_CW * 2, V_CH * 2, seed * 7.3 + s * 11 + side * 3);
                        const tx = new THREE.CanvasTexture(cv);
                        tx.colorSpace = THREE.SRGBColorSpace;
                        const hero = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.235, 0.135),
                            new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
                        hero.position.set(0.075, sy + 0.135, (vRnd(seed + s, 6) - 0.5) * rowLen * 0.7);
                        hero.castShadow = true;
                        inner.add(hero);
                        vHeroTapes.push({ m: hero, dir: 1, axis: 'x' });
                    }
                });
            }
            // endcap display facing the front of the store
            const ecCv = mkCanvas(192, 288), ecG = ecCv.getContext('2d');
            vCover(ecG, 0, 0, 192, 288, seed * 5.7 + 3);
            const ecTex = new THREE.CanvasTexture(ecCv);
            ecTex.colorSpace = THREE.SRGBColorSpace;
            ecTex.anisotropy = MAX_ANISO;
            const ec = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.51),
                new THREE.MeshStandardMaterial({ map: ecTex, roughness: 0.65 }));
            ec.position.set(0, 0.98, len / 2 + 0.006);
            g.add(ec);
            const ecHdr = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.13),
                new THREE.MeshStandardMaterial({
                    map: signCv('STAFF PICK', 192, 64, '#0d1a63', '#ffc81e', 24), roughness: 0.7 }));
            ecHdr.position.set(0, 1.33, len / 2 + 0.006);
            g.add(ecHdr);
            vGondolas.push(g);
            return g;
        };
        vGondola(-3.35, -5.9, 0.7, 3);
        vGondola(3.7, -5.9, -1.0, 8);

        // Wall runs down the left-hand aisle
        const vWallRun = (x, z0, z1, ry, seed) => {
            const g = new THREE.Group();
            g.position.set(x, 0, (z0 + z1) / 2);
            g.rotation.y = ry;
            addTarget.add(g);
            const len = z1 - z0;
            const back = new THREE.Mesh(new THREE.BoxGeometry(len, 2.05, 0.06), vBlueDk);
            back.position.y = 1.02;
            back.receiveShadow = true;
            g.add(back);
            for (let s = 0; s < 6; s++) vShelfRow(g, len - 0.1, 0.34 + s * 0.3, 0.055, 0, vStripSeed++);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.34), vGold);
            cap.position.set(0, 2.08, 0.12);
            g.add(cap);
            return g;
        };
        vWallRun(-VS.hx + 0.06, -5.9, -0.6, Math.PI / 2, 1);
        vWallRun(-VS.hx + 0.06, -0.2, 3.2, Math.PI / 2, 2);
        vWallRun(VS.hx - 0.06, -5.9, -1.6, -Math.PI / 2, 4);

        // ── New releases: the back wall, alphabetised, floor to eye level ──
        {
            const g = new THREE.Group();
            g.position.set(-1.0, 0, VS.zBack + 0.07);
            addTarget.add(g);
            const back = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.15, 0.06), vBlueDk);
            back.position.y = 1.07;
            back.receiveShadow = true;
            g.add(back);
            for (let s = 0; s < 6; s++) vShelfRow(g, 7.5, 0.34 + s * 0.3, 0.055, 0, vStripSeed++);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.1, 0.34), vGold);
            cap.position.set(0, 2.2, 0.12);
            g.add(cap);
            const hdr = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.44),
                new THREE.MeshStandardMaterial({
                    map: signCv('NEW RELEASES', 640, 80, '#ffc81e', '#0d1a63', 50),
                    emissive: 0x18287a, emissiveIntensity: 0.4, roughness: 0.7,
                }));
            hdr.position.set(0, 2.56, 0.14);
            g.add(hdr);
        }
        // The house badge, high on the back wall
        const marquee = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.8, 0.12),
            new THREE.MeshStandardMaterial({
                map: vTicketCv('FRIDAY NIGHT VIDEO', 1280, 144), emissive: 0x3d6369, emissiveIntensity: 0.35, roughness: 0.55,
            }));
        marquee.scale.set(1, 0.82, 1);
        marquee.position.set(-0.7, 3.35, VS.zBack + 0.09);
        addTarget.add(marquee);

        // ── Hanging aisle signs ──
        const vAisleSign = (txt, x, z, ry, w = 1.5) => {
            const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.34, 0.05),
                new THREE.MeshStandardMaterial({
                    map: signCv(txt, 384, 84, '#ffc81e', '#0d1a63', 46),
                    emissive: 0x18287a, emissiveIntensity: 0.45, roughness: 0.65,
                }));
            s.position.set(x, 2.62, z);
            s.rotation.y = ry;
            addTarget.add(s);
            [-w / 2 + 0.1, w / 2 - 0.1].forEach(o =>
                box(0.02, 0.62, 0.02, vTrim, x + Math.cos(ry) * o, 2.95, z - Math.sin(ry) * o));
        };
        vAisleSign('ACTION', -3.35, -4.6, 0);
        vAisleSign('COMEDY', -3.35, -1.6, 0);
        vAisleSign('DRAMA', -3.35, 0.4, 0, 1.3);
        vAisleSign('HORROR', 3.7, -4.6, 0);
        vAisleSign('SCI-FI', 3.7, -2.4, 0, 1.3);
        vAisleSign('FAMILY', -VS.hx + 0.5, -3.2, Math.PI / 2, 1.7);
        vAisleSign('STAFF PICKS', -VS.hx + 0.5, 1.6, Math.PI / 2, 1.9);
        vAisleSign('VIDEO GAMES', VS.hx - 0.5, -3.6, -Math.PI / 2, 1.9);

        // ── Checkout counter, front right by the door ──
        const vCounter = new THREE.Group();
        vCounter.position.set(3.95, 0, 1.65);
        vCounter.rotation.y = 0;
        addTarget.add(vCounter);
        const cAdd = m => { m.castShadow = true; m.receiveShadow = true; vCounter.add(m); return m; };
        cAdd(new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 0.72), vBlue)).position.set(0, 0.5, 0);
        cAdd(new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.07, 0.84), vLaminate)).position.set(0, 1.03, 0);
        cAdd(new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.1, 0.06), vGold)).position.set(0, 0.92, 0.39);
        cAdd(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.74), shelfDk)).position.set(0, 0.05, 0);
        // register: keypad slab, raised display, receipt spool
        cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.4), lm(0xd8d2c0, 0, 0, 0.6))).position.set(-1.05, 1.13, 0);
        const vRegHead = cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.1), lm(0x3a3a40, 0, 0, 0.6)));
        vRegHead.position.set(-1.05, 1.3, -0.13);
        vRegHead.rotation.x = -0.3;
        const vRegDrawer = cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.36), lm(0xcfc9b6, 0, 0, 0.6)));
        vRegDrawer.position.set(-1.05, 0.86, 0.36);
        cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.02), vTrim)).position.set(-1.05, 0.86, 0.55);
        cAdd(new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.12), new THREE.MeshStandardMaterial({
            color: 0x9ae8b0, emissive: 0x2a8a50, emissiveIntensity: 0.9, roughness: 0.3,
        }))).position.set(-1.05, 1.3, -0.075);
        cAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12), lm(0xf0ece0, 0, 0, 0.8)))
            .position.set(-0.72, 1.14, 0.1);
        // barcode scanner on a coiled lead
        cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.19), vPlastic)).position.set(-0.5, 1.09, -0.1);
        // the rewinder, hubs always turning
        const vRewBody = cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.3), lm(0x24242a, 0, 0, 0.6)));
        vRewBody.position.set(0.35, 1.13, 0);
        const vRewHubs = [-0.1, 0.1].map(o => {
            const h = cAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), lm(0x0c0c10, 0, 0, 0.5)));
            h.position.set(0.35 + o, 1.21, 0);
            return h;
        });
        // tapes waiting to be shelved
        [0, 1, 2, 3].forEach(i => {
            const tp = cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.12), vTapeMat(i)));
            tp.position.set(1.15, 1.085 + i * 0.037, -0.05);
            tp.rotation.y = (Math.random() - 0.5) * 0.16;
        });
        // pen cup, membership leaflets, a bowl of mints
        cAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 10), vBlueDk)).position.set(1.6, 1.09, 0.16);
        [0, 1, 2].forEach(i => cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.008), vGold))
            .position.set(1.59 + i * 0.014, 1.14, 0.16 + i * 0.01));
        const vLeaflet = cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.16),
            new THREE.MeshStandardMaterial({ map: vTicketCv('MEMBER', 256, 120), roughness: 0.7 })));
        vLeaflet.position.set(-1.62, 1.075, 0.06);
        vLeaflet.rotation.y = 0.2;
        // counter-front impulse rack
        [0, 1].forEach(r => [0, 1, 2, 3, 4].forEach(c2 => {
            const cb = cAdd(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.04),
                lm([0xd82030, 0xf0a818, 0x20a050, 0x3060d8, 0xb03aa0][c2], 0, 0, 0.7)));
            cb.position.set(-1.5 + c2 * 0.14, 0.75 - r * 0.22, 0.38);
        }));
        // CRT on the counter, playing whatever the store is playing
        const crtCv = mkCanvas(160, 120);
        const crtCtx = crtCv.getContext('2d');
        const crtTex = new THREE.CanvasTexture(crtCv);
        const crt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.5), lm(0x2c2c31, 0, 0, 0.68));
        crt.position.set(4.9, 1.31, 1.65);
        crt.rotation.y = 0.12;
        crt.castShadow = true;
        addTarget.add(crt);
        box(0.44, 0.06, 0.4, lm(0x1e1e22, 0, 0, 0.7), 4.9, 1.05, 1.65, 0, 0.12, 0);
        const crtScr = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.34),
            new THREE.MeshBasicMaterial({ map: crtTex }));
        crtScr.position.copy(crt.position);
        crtScr.rotation.y = 0.12;
        crtScr.translateZ(0.253);
        addTarget.add(crtScr);
        const vCrtLight = new THREE.PointLight(0x88aaff, 0.7, 3);
        vCrtLight.position.set(4.9, 1.4, 2.0);
        addTarget.add(vCrtLight);

        // ── Popcorn machine ──
        const vPop = new THREE.Group();
        vPop.position.set(-5.0, 0, 3.5);
        vPop.rotation.y = 0.45;
        addTarget.add(vPop);
        const pAdd = m => { m.castShadow = true; m.receiveShadow = true; vPop.add(m); return m; };
        pAdd(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.5), lm(0xc01f24, 0, 0, 0.55))).position.y = 0.36;
        [[-0.26, -0.19], [0.26, -0.19], [-0.26, 0.19], [0.26, 0.19]].forEach(([ox, oz]) =>
            pAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10), vPlastic)).position.set(ox, 0.03, oz));
        pAdd(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.54), vGold)).position.y = 0.75;
        const vPopGlass = pAdd(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.48),
            new THREE.MeshStandardMaterial({
                color: 0xcfe4ee, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.1,
            })));
        vPopGlass.position.y = 1.03;
        pAdd(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.52), lm(0xc01f24, 0, 0, 0.55))).position.y = 1.3;
        pAdd(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.18), lm(0x8a8f98, 0, 0, 0.4, 0.6))).position.set(0, 1.19, 0);
        const vPopKernels = [];
        for (let i = 0; i < 34; i++) {
            const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.028 + Math.random() * 0.016, 0),
                lm(0xfdf3d2, 0, 0, 0.85));
            k.position.set((Math.random() - 0.5) * 0.48, 0.84 + Math.random() * 0.16, (Math.random() - 0.5) * 0.36);
            vPop.add(k);
            vPopKernels.push({ m: k, base: k.position.y, ph: Math.random() * 7 });
        }
        const vPopLight = new THREE.PointLight(0xffd88a, 0.6, 2.6);
        vPopLight.position.set(-4.8, 1.2, 3.3);
        addTarget.add(vPopLight);

        // ── Spinner rack of candy, front left ──
        const vSpinner = new THREE.Group();
        vSpinner.position.set(2.5, 0, 3.45);
        addTarget.add(vSpinner);
        box(0.36, 0.05, 0.36, shelfDk, 2.5, 0.025, 3.45);
        const vSpinPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.28, 10), vTrim);
        vSpinPost.position.y = 0.64;
        vSpinner.add(vSpinPost);
        const vSpinHead = new THREE.Group();
        vSpinHead.position.y = 0;
        vSpinner.add(vSpinHead);
        for (let s = 0; s < 3; s++) {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.011, 6, 20), vTrim);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 0.52 + s * 0.29;
            vSpinHead.add(ring);
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const cb = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.145, 0.04),
                    lm([0xd82030, 0xf0a818, 0x20a050, 0x3060d8, 0xb03aa0, 0xf06818, 0x18b8c8, 0xe8d020][i], 0, 0, 0.7));
                cb.position.set(Math.cos(a) * 0.245, 0.585 + s * 0.29, Math.sin(a) * 0.245);
                cb.rotation.y = -a;
                cb.castShadow = true;
                vSpinHead.add(cb);
            }
        }

        // ── Returns drop box, security pedestals, baskets, stock cart ──
        box(0.56, 0.92, 0.46, vBlue, -1.9, 0.46, 3.7);
        box(0.6, 0.07, 0.5, vGold, -1.9, 0.93, 3.7);
        box(0.42, 0.05, 0.06, lm(0x08080c, 0, 0, 0.9), -1.9, 0.8, 3.47);
        const retSign = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.15),
            new THREE.MeshStandardMaterial({ map: signCv('RETURNS', 192, 56, '#ffc81e', '#0d1a63', 30), roughness: 0.7 }));
        retSign.position.set(-1.9, 0.62, 3.472);
        addTarget.add(retSign);
        [-0.35, 2.15].forEach(px => {                    // anti-theft gates flanking the door
            box(0.15, 1.4, 0.3, lm(0x51555e, 0, 0, 0.5), px, 0.7, 3.72);
            box(0.17, 0.04, 0.32, vGold, px, 1.42, 3.72);
            box(0.17, 0.05, 0.32, lm(0x2a2d34, 0, 0, 0.6), px, 1.05, 3.72);
        });
        [0, 1, 2, 3].forEach(i => {                      // stacked carry baskets
            const bk = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.26), lm(0x1d3fae, 0, 0, 0.7));
            bk.position.set(0.3, 0.05 + i * 0.075, 3.6);
            bk.rotation.y = (Math.random() - 0.5) * 0.18;
            bk.castShadow = true;
            addTarget.add(bk);
        });
        {                                                 // restocking cart
            const cart = new THREE.Group();
            cart.position.set(-2.0, 0, -1.4);
            cart.rotation.y = 0.5;
            addTarget.add(cart);
            box(0.62, 0.04, 0.42, vTrim, -2.0, 0.34, -1.4, 0, 0.5, 0);
            box(0.62, 0.04, 0.42, vTrim, -2.0, 0.66, -1.4, 0, 0.5, 0);
            [[-0.26, -0.16], [0.26, -0.16], [-0.26, 0.16], [0.26, 0.16]].forEach(([ox, oz]) => {
                const p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 6), vTrim);
                p.position.set(ox, 0.34, oz);
                cart.add(p);
                const w = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), vPlastic);
                w.rotation.x = Math.PI / 2;
                w.position.set(ox, 0.045, oz);
                cart.add(w);
            });
            for (let i = 0; i < 9; i++) {
                const tp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.03), vTapeMat(i + 2));
                tp.position.set(-0.24 + (i % 5) * 0.06, 0.79, ((i / 5) | 0) * 0.13 - 0.06);
                tp.rotation.z = (Math.random() - 0.5) * 0.2;
                tp.castShadow = true;
                cart.add(tp);
            }
        }

        // ── Promo dump bin and a bin, so the floor is not an empty plain ──
        {
            const dump = new THREE.Group();
            dump.position.set(-2.95, 0, 3.05);
            dump.rotation.y = 0.3;
            addTarget.add(dump);
            const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.52, 14), vBlue);
            shell.position.y = 0.26;
            shell.castShadow = shell.receiveShadow = true;
            dump.add(shell);
            const lip = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.032, 6, 18), vGold);
            lip.rotation.x = Math.PI / 2;
            lip.position.y = 0.52;
            dump.add(lip);
            const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.17),
                new THREE.MeshStandardMaterial({ map: signCv('$1 SPECIALS', 256, 96, '#0d1a63', '#ffc81e', 34), roughness: 0.7 }));
            tag.position.set(0, 0.34, 0.378);
            dump.add(tag);
            for (let i = 0; i < 18; i++) {                 // tapes stood on end, well picked over
                const tp = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.21, 0.028), vTapeMat(i + 5));
                const a = Math.random() * Math.PI * 2, r = Math.random() * 0.24;
                tp.position.set(Math.cos(a) * r, 0.46, Math.sin(a) * r);
                tp.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI, (Math.random() - 0.5) * 0.4);
                dump.add(tp);
            }
        }
        {                                                   // waste bin by the counter
            const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.5, 12), lm(0x2c2f36, 0, 0, 0.75));
            bin.position.set(3.9, 0.25, 3.55);
            bin.castShadow = bin.receiveShadow = true;
            addTarget.add(bin);
            const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 14), vTrim);
            rim.rotation.x = Math.PI / 2;
            rim.position.set(3.9, 0.5, 3.55);
            addTarget.add(rim);
        }
        // wall clock, permanently five minutes fast
        {
            const cv = mkCanvas(128, 128), c = cv.getContext('2d');
            c.fillStyle = '#f4f2e8'; c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
            c.strokeStyle = '#1a1a20'; c.lineWidth = 4;
            c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.stroke();
            c.lineWidth = 3;
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                c.beginPath();
                c.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50);
                c.lineTo(64 + Math.sin(a) * 44, 64 - Math.cos(a) * 44);
                c.stroke();
            }
            c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + 26, 64 - 14); c.stroke();
            c.lineWidth = 3.5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 - 8, 64 - 40); c.stroke();
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            const cl = new THREE.Mesh(new THREE.CircleGeometry(0.21, 22),
                new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
            cl.position.set(VS.hx - 0.04, 2.45, 2.4);
            cl.rotation.y = -Math.PI / 2;
            addTarget.add(cl);
        }

        // ── Poster lightboxes ──
        const vPosterArt = seed => {
            const cv = mkCanvas(192, 288), g = cv.getContext('2d');
            vCover(g, 0, 0, 192, 288, seed);
            const t2 = new THREE.CanvasTexture(cv);
            t2.colorSpace = THREE.SRGBColorSpace;
            t2.anisotropy = MAX_ANISO;
            return t2;
        };
        const vPoster = (x, y, z, ry, seed) => {
            box(0.78, 1.1, 0.07, vTrim, x, y, z, 0, ry, 0);
            const art = vPosterArt(seed);
            const p = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.0),
                new THREE.MeshStandardMaterial({
                    map: art, emissiveMap: art, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.5,
                }));
            p.position.set(x + Math.sin(ry) * 0.04, y, z + Math.cos(ry) * 0.04);
            p.rotation.y = ry;
            addTarget.add(p);
        };
        vPoster(-VS.hx + 0.05, 1.9, 4.0 - 0.1, Math.PI / 2, 61);
        vPoster(VS.hx - 0.05, 1.9, -0.4, -Math.PI / 2, 77);
        vPoster(VS.hx - 0.05, 1.9, 0.6, -Math.PI / 2, 91);

        // ── Cardboard standees ──
        const vStandee = (x, z, ry, seed, label) => {
            const g = new THREE.Group();
            g.position.set(x, 0, z);
            g.rotation.y = ry;
            addTarget.add(g);
            const cv = mkCanvas(160, 300);
            {
                const c = cv.getContext('2d');
                vCover(c, 0, 0, 160, 300, seed);
                c.fillStyle = '#ffc81e';
                c.fillRect(0, 258, 160, 42);
                c.fillStyle = '#0d1a63';
                c.font = '900 22px Arial, sans-serif';
                c.textAlign = 'center'; c.textBaseline = 'middle';
                c.fillText(label, 80, 280);
            }
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            const m = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.55),
                new THREE.MeshStandardMaterial({ map: tx, roughness: 0.88, side: THREE.DoubleSide }));
            m.position.y = 0.78;
            m.castShadow = true;
            g.add(m);
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.35, 0.04), lm(0x9a8a68, 0, 0, 0.9));
            leg.position.set(0, 0.66, -0.2);
            leg.rotation.x = 0.26;
            g.add(leg);
            return g;
        };
        const vStandeeA = vStandee(-3.5, 2.9, 0.75, 41, 'NOW ON VHS');
        const vStandeeB = vStandee(-2.45, 1.75, 0.4, 55, 'RENT TONIGHT');

        // ── Storefront: glass, mullions, neon, and a wet parking lot ──
        const frontCv = mkCanvas(384, 256);
        {
            const f = frontCv.getContext('2d');
            const sky = f.createLinearGradient(0, 0, 0, 150);
            sky.addColorStop(0, '#05081c'); sky.addColorStop(1, '#141d3c');
            f.fillStyle = sky; f.fillRect(0, 0, 384, 150);
            for (let i = 0; i < 60; i++) {                       // stars
                f.fillStyle = `rgba(210,220,255,${0.15 + Math.random() * 0.4})`;
                f.fillRect(Math.random() * 384, Math.random() * 110, 1, 1);
            }
            f.fillStyle = '#0d1424'; f.fillRect(0, 118, 384, 32);  // treeline
            for (let i = 0; i < 26; i++) {
                f.beginPath();
                f.arc(i * 16 + Math.random() * 10, 122 + Math.random() * 8, 8 + Math.random() * 9, 0, Math.PI * 2);
                f.fill();
            }
            f.fillStyle = '#16181f'; f.fillRect(0, 150, 384, 106);  // asphalt
            speckle(f, 384, 256, 1400, 0.06, '#3a3d48', '#0a0b0f');
            f.strokeStyle = '#c8c49a'; f.lineWidth = 2;             // stall lines
            for (let i = 0; i < 8; i++) {
                f.beginPath(); f.moveTo(i * 52 - 10, 256); f.lineTo(i * 52 + 24, 178); f.stroke();
            }
            [[70, 42, '#7a1e22'], [190, 46, '#1e3a6a'], [300, 40, '#2a2a30']].forEach(([cx, cw, col]) => {
                f.fillStyle = col;
                f.beginPath(); f.roundRect(cx, 186, cw, 20, 6); f.fill();
                f.beginPath(); f.roundRect(cx + 9, 176, cw - 18, 13, 5); f.fill();
                f.fillStyle = 'rgba(255,220,160,0.75)';
                f.fillRect(cx + 2, 197, 7, 4); f.fillRect(cx + cw - 9, 197, 7, 4);
            });
            [56, 300].forEach(lx => {                               // lot lamps
                f.fillStyle = '#2a2d34'; f.fillRect(lx - 2, 96, 4, 58);
                f.fillStyle = '#e8e4c8';
                f.beginPath(); f.ellipse(lx, 94, 11, 5, 0, 0, Math.PI * 2); f.fill();
                const lg = f.createRadialGradient(lx, 96, 3, lx, 96, 74);
                lg.addColorStop(0, 'rgba(232,228,200,0.42)'); lg.addColorStop(1, 'rgba(232,228,200,0)');
                f.fillStyle = lg; f.fillRect(lx - 74, 22, 148, 148);
            });
        }
        const frontTex = new THREE.CanvasTexture(frontCv);
        frontTex.colorSpace = THREE.SRGBColorSpace;
        frontTex.anisotropy = MAX_ANISO;
        const vGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.0, VS.ceil),
            new THREE.MeshBasicMaterial({ map: frontTex, fog: false }));
        vGlass.position.set(-5.2, VS.ceil / 2, VS.zFront);
        vGlass.rotation.y = Math.PI;
        addTarget.add(vGlass);
        // mullions skip the middle span — that is the doorway, and it is also
        // exactly where you are standing when the world opens
        [-6.2, -4.2].forEach(mx =>
            box(0.1, VS.ceil, 0.1, vTrim, mx, VS.ceil / 2, VS.zFront - 0.02));
        box(2.1, 0.12, 0.12, vTrim, -5.2, VS.ceil - 0.06, VS.zFront - 0.02);
        box(VS.hx * 2, 0.2, 0.16, vBlue, 0, 0.1, VS.zFront - 0.02);
        // door: a gap in the mullions with a push bar and a hours decal
        box(0.8, 0.05, 0.05, vTrim, -5.2, 1.05, VS.zFront - 0.09);
        const vHours = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3),
            new THREE.MeshBasicMaterial({
                map: signCv('OPEN TIL 11', 256, 128, '#ffc81e', 'rgba(0,0,0,0)', 26),
                transparent: true, fog: false,
            }));
        vHours.position.set(-5.2, 1.62, VS.zFront + 0.05);
        addTarget.add(vHours);
        const openSign = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.36),
            new THREE.MeshBasicMaterial({
                map: signCv('OPEN', 192, 88, '#ff4a8a', '#0a0614', 52),
                transparent: true, opacity: 0.95, fog: false,
            }));
        openSign.position.set(-5.2, 2.35, VS.zFront + 0.06);
        addTarget.add(openSign);

        // ── Clark's staff-picks beanbag ──
        const bean = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), lm(0x1d3fae, 0, 0, 0.95));
        bean.scale.set(1, 0.3, 1);
        bean.position.set(BEDX, 0.09, BEDZ);
        bean.castShadow = bean.receiveShadow = true;
        addTarget.add(bean);
        const vBeanTag = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16),
            new THREE.MeshStandardMaterial({ map: signCv("CLARK'S PICKS", 256, 88, '#0d1a63', '#ffc81e', 30), roughness: 0.8 }));
        vBeanTag.rotation.x = -Math.PI / 2;
        vBeanTag.position.set(BEDX, 0.155, BEDZ + 0.02);
        addTarget.add(vBeanTag);

        // The cutaway exposes the shop's construction, while the rear canopy
        // and window fragment retain the feeling of a real strip-mall interior.
        const vCherry = lm(0x842f46, 0, 0, 0.65);
        const vOakArt = woodTex('#99764b', '#b19265', '#574536');
        const vOak = new THREE.MeshStandardMaterial({ map: asTex(vOakArt.map), bumpMap: asTex(vOakArt.bump, 1, 1, false), bumpScale: 0.008, roughness: 0.64 });
        const vNeonTube = lm(0xeb8299, 0xff547f, 1.7);
        box(VS.hx * 2 + 0.16, 0.23, VS_DEPTH + 0.16, vBlueDk, 0, -0.14, VS_CZ);
        box(VS.hx * 2, 0.15, 0.28, vCherry, 0, VS.ceil, VS.zBack);
        box(0.22, 0.15, VS_DEPTH, vCherry, -VS.hx, VS.ceil, VS_CZ);
        box(VS.hx * 2, 0.065, 0.09, vGold, 0, 2.94, VS.zBack + 0.04);
        box(VS.hx * 2, 0.12, 0.09, vBlueDk, 0, 0.08, VS.zBack + 0.06);
        box(0.06, 0.12, VS_DEPTH, vBlueDk, -VS.hx + 0.04, 0.08, VS_CZ);
        const vNotice = (title, sub, w, h, x, y, z, color = '#eeeccf', background = '#205253') => {
            const cv = mkCanvas(640, 224), g = cv.getContext('2d');
            g.fillStyle = background; g.fillRect(0, 0, 640, 224);
            g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(12, 12, 616, 200);
            g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.font = '900 57px Arial'; g.fillText(title, 320, 86, 590);
            g.font = '23px monospace'; g.fillText(sub, 320, 161, 588);
            const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }));
            m.position.set(x, y, z); addTarget.add(m); return m;
        };
        vNotice('BE KIND. REWIND.', 'THANK YOU FOR MAKING IT A MOVIE NIGHT', 2.2, 0.47, 3.95, 0.53, 2.018, '#f2d071', '#742d44');
        vNotice('2 NIGHTS / $2.99', 'NEW RELEASES / VHS / STEREO', 1.45, 0.40, 4.65, 3.26, VS.zBack + 0.03);
        vNotice('MEMBERSHIP IS FREE', 'YOUR WEEKEND STARTS HERE', 1.9, 0.40, -4.9, 3.28, VS.zBack + 0.03);
        vNotice('FRIDAY NIGHT VIDEO', 'OPEN UNTIL 11 / EST. 1987', 2.6, 0.48, 0, -0.05, VS.zFront + 0.11, '#ffe399', '#1d4449');
        box(3.75, 0.07, 0.12, vOak, 3.95, 1.03, 2.08);
        for (const x of [2.3, 3.4, 4.5, 5.6]) box(0.025, 0.74, 0.028, vTrim, x, 0.51, 2.025);
        // Worn paper, a barcode and an inked due-date stamp on the counter.
        const vReceiptCv = mkCanvas(256, 512);
        {
            const g = vReceiptCv.getContext('2d'); g.fillStyle = '#f1eed9'; g.fillRect(0, 0, 256, 512);
            g.fillStyle = '#334b47'; g.textAlign = 'center'; g.font = 'bold 20px monospace';
            g.fillText('FRIDAY NIGHT', 128, 35); g.fillText('VIDEO', 128, 62);
            g.font = '14px monospace'; g.fillText('MEMBER 0041987', 128, 103);
            ['VHS RENTAL     2.99', 'POPCORN         .99', 'TAX             .29', 'TOTAL          4.27'].forEach((line, i) => g.fillText(line, 128, 146 + i * 33));
            g.strokeStyle = '#a84a50'; g.lineWidth = 3; g.strokeRect(20, 290, 216, 86);
            g.fillStyle = '#a84a50'; g.font = 'bold 19px monospace'; g.fillText('RETURN BY', 128, 319); g.fillText('SUN MAY 12 1996', 128, 351);
            g.fillStyle = '#263c39'; for (let i = 0; i < 45; i++) g.fillRect(26 + i * 4.5, 405, i % 3 === 0 ? 3 : 1, 52);
            g.font = '12px monospace'; g.fillText('HAVE A GREAT WEEKEND', 128, 486);
        }
        const vReceipt = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.40), new THREE.MeshStandardMaterial({ map: asTex(vReceiptCv), roughness: 0.98, side: THREE.DoubleSide }));
        vReceipt.position.set(3.55, 1.073, 1.77); vReceipt.rotation.set(-Math.PI / 2, 0, -0.25); addTarget.add(vReceipt);
        // An actual VHS shell: reel windows, ridged edges and a rental label.
        const vCassette = (parent, x, y, z, angle = 0) => {
            const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = angle; parent.add(group);
            const part = (w, h, d, mat, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(px, py, pz); m.castShadow = true; group.add(m); return m; };
            part(0.42, 0.075, 0.24, vPlastic, 0, 0, 0);
            part(0.39, 0.025, 0.032, shelfDk, 0, 0.016, -0.12);
            for (const side of [-1, 1]) {
                part(0.12, 0.004, 0.13, vTrim, side * 0.13, 0.04, 0);
                const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.007, 20), vLaminate);
                hub.position.set(side * 0.13, 0.047, 0); group.add(hub);
                const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.009, 10), vPlastic);
                hole.position.copy(hub.position); hole.position.y += 0.006; group.add(hole);
                for (let i = 0; i < 6; i++) part(0.015, 0.008, 0.10, shelfDk, side * (0.18 - i * 0.008), 0.04, 0.065);
            }
            const label = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.18), new THREE.MeshStandardMaterial({ map: asTex(vReceiptCv), roughness: 0.9 }));
            label.position.y = 0.043; label.rotation.x = -Math.PI / 2; group.add(label);
            return group;
        };
        const vReturnTape = vCassette(videoGroup, -1.9, 0.99, 3.7, 0.13);
        vCassette(vCounter, -0.1, 1.115, 0.12, -0.16);
        vCassette(vCounter, 0.86, 1.115, -0.13, 0.22);
        const vKeysCv = mkCanvas(256, 192);
        {
            const g = vKeysCv.getContext('2d'); g.fillStyle = '#bcbfb0'; g.fillRect(0, 0, 256, 192);
            for (let row = 0; row < 5; row++) for (let col = 0; col < 8; col++) {
                g.fillStyle = col > 5 ? '#387c75' : '#e8e5d5'; g.fillRect(10 + col * 30, 10 + row * 34, 25, 26);
                g.fillStyle = '#374947'; g.font = '11px monospace'; g.fillText(String((row * 8 + col) % 10), 18 + col * 30, 28 + row * 34);
            }
        }
        const vKeys = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.28), new THREE.MeshStandardMaterial({ map: asTex(vKeysCv), roughness: 0.6 }));
        vKeys.rotation.x = -Math.PI / 2; vKeys.position.set(-1.05, 1.205, 0.045); vCounter.add(vKeys);
        // Candy wrappers use a shared print atlas rather than unmarked colored blocks.
        const vCandyCv = mkCanvas(512, 256);
        {
            const g = vCandyCv.getContext('2d'); g.fillStyle = '#9e304b'; g.fillRect(0, 0, 512, 256);
            g.fillStyle = '#f3c865'; g.fillRect(0, 20, 512, 22); g.fillRect(0, 214, 512, 22);
            g.fillStyle = '#fff0c2'; g.font = 'italic 900 86px Arial'; g.textAlign = 'center'; g.fillText('MOVIE', 256, 122); g.fillText('BITES', 256, 202);
        }
        const vCandyMat = new THREE.MeshStandardMaterial({ map: asTex(vCandyCv), roughness: 0.44 });
        vSpinHead.traverse(m => { if (m.isMesh && m.geometry.type === 'BoxGeometry') m.material = vCandyMat; });
        // Popcorn cart gets a proper theater sign, framed glazing and a serving scoop.
        const popLabel = vNotice('HOT POPCORN', 'FRESH ALL NIGHT / 99c', 0.60, 0.20, 0, 0, 0, '#ffe8a7', '#923346');
        vPop.attach(popLabel); popLabel.position.set(0, 1.34, 0.285); popLabel.rotation.set(0, 0, 0);
        for (const x of [-0.29, 0.29]) for (const z of [-0.23, 0.23]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.51, 0.025), vGold); post.position.set(x, 1.03, z); vPop.add(post);
        }
        const scoop = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.10, 12, 1, true), vTrim);
        scoop.rotation.z = 0.6; scoop.position.set(0.19, 0.89, 0.09); vPop.add(scoop);
        // A rental-console demo kiosk, tucked into the games aisle.
        const vGameG = new THREE.Group(); vGameG.position.set(5.10, 0, -4.9); videoGroup.add(vGameG);
        const vGameAdd = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; vGameG.add(m); return m; };
        vGameAdd(0.95, 1.1, 0.70, vCherry, 0, 0.55, 0);
        vGameAdd(1.00, 0.09, 0.84, vPlastic, 0, 1.13, 0.09);
        vGameAdd(0.92, 0.7, 0.65, vBlueDk, 0, 1.50, -0.07);
        vGameAdd(1.0, 0.28, 0.76, vCherry, 0, 2.0, -0.06);
        const vGameHeader = vNotice('SPACE RUN', '16-BIT / TRY BEFORE YOU RENT', 0.89, 0.22, 0, 0, 0, '#ffe18a', '#42315a');
        vGameG.attach(vGameHeader); vGameHeader.position.set(0, 2.0, 0.327);
        const vGameCv = mkCanvas(256, 192), vGameCtx = vGameCv.getContext('2d');
        const vGameTex = new THREE.CanvasTexture(vGameCv); vGameTex.colorSpace = THREE.SRGBColorSpace;
        const vGameScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.71, 0.53), new THREE.MeshBasicMaterial({ map: vGameTex }));
        vGameScreen.position.set(0, 1.53, 0.262); vGameG.add(vGameScreen);
        for (const side of [-1, 1]) {
            const pad = vGameAdd(0.28, 0.05, 0.13, vLaminate, side * 0.25, 1.20, 0.24);
            pad.rotation.y = side * -0.17;
            vGameAdd(0.07, 0.01, 0.025, vPlastic, side * 0.25 - 0.065, 1.235, 0.24);
            vGameAdd(0.025, 0.01, 0.07, vPlastic, side * 0.25 - 0.065, 1.235, 0.24);
            for (let i = 0; i < 2; i++) vGameAdd(0.03, 0.02, 0.03, i ? vGold : vCherry, side * 0.25 + 0.065, 1.235, 0.22 + i * 0.04);
        }
        let vGameBoostUntil = -10, vReturnUntil = -10;
        // Endcap placards, price rails and alphabet dividers complete the library.
        vNotice('WEEKEND FAVORITES', '3 TAPES / 3 NIGHTS / $5', 2.0, 0.37, -3.8, 2.18, 0.76, '#fbdda0', '#773b51');
        for (let i = 0; i < 9; i++) {
            vNotice(String.fromCharCode(65 + i * 3), 'VHS', 0.17, 0.14, -4.5 + i * 0.86, 0.20, VS.zBack + 0.25, '#f5eccc', '#224347');
        }
        vPoster(4.8, 2.83, VS.zBack + 0.08, 0, 77);
        vPoster(-5.0, 2.76, VS.zBack + 0.08, 0, 61);
        box(6.6, 0.035, 0.035, vNeonTube, -0.7, 3.78, VS.zBack + 0.2);
        // Stepped staff-pick display: oversized display sleeves above rental copies.
        const vFeature = new THREE.Group(); vFeature.position.set(0, 0, -3.65); videoGroup.add(vFeature);
        const featureBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.65, 1.30), vCherry);
        featureBase.position.y = 0.325; featureBase.castShadow = featureBase.receiveShadow = true; vFeature.add(featureBase);
        const featureTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.4), vOak);
        featureTop.position.y = 0.69; featureTop.receiveShadow = true; vFeature.add(featureTop);
        vNotice('STAFF PICKS', 'FOUR FAVORITES FOR FRIDAY', 1.9, 0.31, 0, 0.38, -2.991, '#f6ddb2', '#742e45');
        const vFeaturedTapes = [];
        for (let i = 0; i < 4; i++) {
            const art = vPosterArt(41 + i * 14);
            const coverMat = new THREE.MeshStandardMaterial({ map: art, roughness: 0.46 });
            const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.73, 0.075), [vPlastic, vPlastic, vPlastic, vPlastic, coverMat, vPlastic]);
            sleeve.position.set(-0.84 + i * 0.56, 1.115, -0.10); sleeve.rotation.x = -0.12;
            sleeve.castShadow = true; vFeature.add(sleeve);
            const h = { m: sleeve, dir: 1 }; vHeroTapes.push(h); vFeaturedTapes.push(h);
            for (let copy = 0; copy < 3; copy++) {
                const rental = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.033, 0.23), vTapeMat(i));
                rental.position.set(-0.84 + i * 0.56, 0.755 + copy * 0.034, 0.42); rental.rotation.y = (i - 1.5) * 0.06; vFeature.add(rental);
            }
        }
        // A large tube television makes the playing feature readable across the shop.
        const vPreview = new THREE.Group(); vPreview.position.set(-4.85, 0, 1.35); vPreview.rotation.y = 0.3; videoGroup.add(vPreview);
        const vPreviewBody = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.86, 0.7), vPlastic);
        vPreviewBody.position.y = 1.62; vPreviewBody.castShadow = true; vPreview.add(vPreviewBody);
        const vPreviewScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.83, 0.62), new THREE.MeshBasicMaterial({ map: crtTex }));
        vPreviewScreen.position.set(-0.05, 1.65, 0.354); vPreview.add(vPreviewScreen);
        const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.17, 0.61), vOak); pedestal.position.y = 0.585; vPreview.add(pedestal);
        for (let i = 0; i < 6; i++) { const vent = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.012, 0.02), vTrim); vent.position.set(0.46, 1.50 + i * 0.055, 0.355); vPreview.add(vent); }

        // neon + marquee glow, driven by the neon slider
        const vNeonLight = new THREE.PointLight(0xff4a8a, 0, 5.5);
        vNeonLight.position.set(-5.2, 2.3, 3.85);
        addTarget.add(vNeonLight);
        const vMarqLight = new THREE.PointLight(0xffc81e, 0, 7);
        vMarqLight.position.set(3.2, 2.4, VS.zBack + 0.9);
        addTarget.add(vMarqLight);
        let vFlickerPanel = 0, vNextFlicker = 5, vRegOpenUntil = -10, vPopBurstUntil = -10, vCrtLast = 0;

        addTarget = tillsonGroup;

        // ═══════════════════════════════
        //  TILLSON ST — Romeo, Michigan, the week before Halloween
        // ═══════════════════════════════
        // Street runs along z; five houses face each other across it.
        // The desk sits in the middle of the road like it belongs there.

        const TL = { half: 2.8, curb: 3.9, lawn: 8.4, houseX: 12.0, span: 6.6 };

        // ── Textures ──
        const asphaltCv = mkCanvas(256, 256);
        {
            const ag2 = asphaltCv.getContext('2d');
            ag2.fillStyle = '#26262a'; ag2.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 4200; i++) {
                const v4 = 26 + Math.random() * 34 | 0;
                ag2.fillStyle = `rgb(${v4},${v4},${v4 + 2})`;
                ag2.globalAlpha = 0.4 + Math.random() * 0.5;
                ag2.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
            }
            ag2.globalAlpha = 1;
            for (let i = 0; i < 7; i++) {   // tar-patched cracks
                ag2.strokeStyle = '#15151a'; ag2.lineWidth = 1 + Math.random() * 2.4;
                ag2.beginPath();
                let cx8 = Math.random() * 256, cy8 = 0;
                ag2.moveTo(cx8, cy8);
                while (cy8 < 256) { cx8 += (Math.random() - 0.5) * 40; cy8 += 30; ag2.lineTo(cx8, cy8); }
                ag2.stroke();
            }
        }
        const asphaltTex = asTex(asphaltCv, 3, 12);
        // clapboard siding
        const sidingCv = mkCanvas(128, 128);
        {
            const sg3 = sidingCv.getContext('2d');
            sg3.fillStyle = '#ffffff'; sg3.fillRect(0, 0, 128, 128);
            for (let y3 = 0; y3 < 128; y3 += 11) {
                sg3.fillStyle = 'rgba(0,0,0,0.16)'; sg3.fillRect(0, y3 + 9, 128, 2);
                sg3.fillStyle = 'rgba(255,255,255,0.5)'; sg3.fillRect(0, y3, 128, 3);
            }
            speckle(sg3, 128, 128, 700, 0.06, '#ffffff', '#8a8a8a');
        }
        const sidingTex = asTex(sidingCv, 3, 2);
        // roof shingles
        const shingleCv = mkCanvas(128, 128);
        {
            const hg2 = shingleCv.getContext('2d');
            hg2.fillStyle = '#ffffff'; hg2.fillRect(0, 0, 128, 128);
            for (let r2 = 0; r2 < 9; r2++) {
                const off2 = (r2 % 2) * 16;
                for (let c6 = -1; c6 < 5; c6++) {
                    hg2.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.14})`;
                    hg2.fillRect(c6 * 32 + off2 + 1, r2 * 14, 30, 13);
                }
                hg2.fillStyle = 'rgba(0,0,0,0.3)'; hg2.fillRect(0, r2 * 14 + 12, 128, 2);
            }
        }
        const shingleTex = asTex(shingleCv, 4, 3);

        // ── Shared materials (hoisted: ten houses' worth of meshes) ──
        const tlM = {
            road:   new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 }),
            walk:   lm(0x8e8b84, 0, 0, 0.95),
            curbC:  lm(0x9a978f, 0, 0, 0.95),
            lawn:   lm(0x3d5033, 0, 0, 1.0),
            trim:   lm(0xf0ece2, 0, 0, 0.85),
            roof:   new THREE.MeshStandardMaterial({ map: shingleTex, color: 0x3a3138, roughness: 0.95 }),
            brick:  lm(0x7a4438, 0, 0, 0.95),
            porch:  lm(0x6a5a48, 0, 0, 0.9),
            dark:   lm(0x16161c, 0, 0, 0.9),
            glassD: lm(0x1a1e28, 0, 0, 0.35, 0.2),
            bone:   lm(0xe4e0d2, 0, 0, 0.85),
            stone:  lm(0x8a8a86, 0, 0, 0.95),
            web:    new THREE.MeshBasicMaterial({ color: 0xdfe4ec, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
            sheet:  lm(0xe8e6de, 0, 0, 0.95),
            vine:   lm(0x3a5a2c, 0, 0, 0.95),
            hay:    lm(0xc9a45a, 0, 0, 0.95),
            pump:   lm(0xe07818, 0, 0, 0.75),
            stem:   lm(0x4a5a2a, 0, 0, 0.9),
            bark:   lm(0x3a2e26, 0, 0, 0.98),
            copper: lm(0x8b6548, 0, 0, 0.72),
            hedge:  lm(0x354b34, 0, 0, 1.0),
            mulch:  lm(0x544133, 0, 0, 1.0),
        };

        // flicker registries, driven in the animate loop
        const tlFlames = [];   // jack-o'-lanterns + candles
        const tlWindows = [];  // lit house windows
        const tlOrange = [];   // orange string lights

        // ── Ground: lawn, road, curbs, sidewalks, center line ──
        const tlGround = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), tlM.lawn);
        tlGround.rotation.x = -Math.PI / 2;
        tlGround.receiveShadow = true;
        addTarget.add(tlGround);
        const road = new THREE.Mesh(new THREE.PlaneGeometry(TL.half * 2, 90),
            new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 }));
        road.rotation.x = -Math.PI / 2;
        road.position.y = 0.01;
        road.receiveShadow = true;
        addTarget.add(road);
        for (let dz = -43; dz < 44; dz += 3.2) {   // dashed center line
            box(0.14, 0.005, 1.7, lm(0xc8c090, 0, 0, 0.9), 0, 0.018, dz);
        }
        [-1, 1].forEach(sd => {
            box(0.22, 0.16, 90, tlM.curbC, sd * (TL.half + 0.11), 0.08, 0);          // curb
            const walk = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 90), tlM.walk);
            walk.rotation.x = -Math.PI / 2;
            walk.position.set(sd * (TL.curb - 0.05), 0.155, 0);
            walk.receiveShadow = true;
            addTarget.add(walk);
            for (let dz = -43; dz < 44; dz += 1.6) {   // sidewalk joints
                box(0.95, 0.004, 0.03, lm(0x76736c, 0, 0, 0.95), sd * (TL.curb - 0.05), 0.158, dz);
            }
            box(0.055, 0.008, 90, lm(0xc9c4aa), sd * (TL.half - 0.28), 0.018, 0);
        });

        // ── Decoration kit ──
        const tlPumpkin = (px, py, pz, s, carved) => {
            const p = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), tlM.pump);
            p.scale.y = 0.78;
            p.position.set(px, py + s * 0.75, pz);
            p.castShadow = true;
            addTarget.add(p);
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.02, s * 0.5, 0.02), tlM.stem);
            st.position.set(px, py + s * 1.5, pz);
            st.rotation.z = 0.22;
            addTarget.add(st);
            if (carved) {
                const fm = lm(0x3a1400, 0xffb838, 1.8);
                tlFlames.push({ m: fm, ph: Math.random() * 9, base: 1.7, mesh: p });
                const fz = s * 0.88;
                [[-0.36, 0.16], [0.36, 0.16]].forEach(([ex, ey]) => {
                    const eye = new THREE.Mesh(new THREE.ConeGeometry(s * 0.18, s * 0.3, 3), fm);
                    eye.position.set(px + ex * s, py + s * (0.75 + ey), pz + fz);
                    addTarget.add(eye);
                });
                const mo = new THREE.Mesh(new THREE.BoxGeometry(s * 0.78, s * 0.14, 0.012), fm);
                mo.position.set(px, py + s * 0.5, pz + fz);
                addTarget.add(mo);
                [[-0.26, 1], [0.02, -1], [0.28, 1]].forEach(([tx, dr]) => {
                    const th = new THREE.Mesh(new THREE.BoxGeometry(s * 0.12, s * 0.12, 0.012), fm);
                    th.position.set(px + tx * s, py + s * (0.5 + dr * 0.11), pz + fz);
                    addTarget.add(th);
                });
            }
            return p;
        };
        const tlGrave = (gx, gz, ry) => {
            const lean = (Math.random() - 0.5) * 0.22;
            const round = Math.random() < 0.5;
            const slab = round
                ? new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 10, 1, false, 0, Math.PI), tlM.stone)
                : new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.07), tlM.stone);
            if (round) { slab.rotation.z = Math.PI / 2; slab.rotation.y = Math.PI / 2; }
            slab.position.set(gx, round ? 0.42 : 0.3, gz);
            slab.rotation.x = lean;
            slab.castShadow = slab.receiveShadow = true;
            addTarget.add(slab);
            if (round) box(0.38, 0.34, 0.07, tlM.stone, gx, 0.19, gz, lean, 0, 0);
            box(0.46, 0.06, 0.16, tlM.stone, gx, 0.03, gz);          // base
            box(0.2, 0.03, 0.012, lm(0x5c5c58, 0, 0, 0.95), gx, 0.36, gz + 0.04, lean, 0, 0);  // "RIP"
            box(0.13, 0.03, 0.012, lm(0x5c5c58, 0, 0, 0.95), gx, 0.29, gz + 0.04, lean, 0, 0);
        };
        const tlSkeleton = (sx, sz, ry, pose) => {
            const g = new THREE.Group();
            g.position.set(sx, 0, sz);
            g.rotation.y = ry;
            addTarget.add(g);
            const sb = (w, h, d, x, y, z, rz = 0) => {
                const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tlM.bone);
                m.position.set(x, y, z);
                m.rotation.z = rz;
                m.castShadow = true;
                g.add(m);
                return m;
            };
            const lift = pose === 'wave' ? 1 : 0;
            sb(0.24, 0.34, 0.14, 0, 1.06, 0);                   // ribcage
            for (let i = 0; i < 4; i++) {                        // rib shadow lines
                const rib = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.018, 0.005), tlM.dark);
                rib.position.set(0, 1.18 - i * 0.08, -0.072);
                g.add(rib);
            }
            sb(0.1, 0.16, 0.1, 0, 0.84, 0);                     // pelvis
            sb(0.07, 0.4, 0.07, -0.06, 0.6, 0);                 // legs
            sb(0.07, 0.4, 0.07, 0.06, 0.6, 0);
            sb(0.09, 0.06, 0.16, -0.06, 0.37, 0.03);            // feet
            sb(0.09, 0.06, 0.16, 0.06, 0.37, 0.03);
            sb(0.06, 0.34, 0.06, -0.17, 1.02, 0, lift ? -0.9 : -0.12);   // arms
            sb(0.06, 0.34, 0.06, 0.17, 1.02, 0, 0.12);
            const skull = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.2, 0.18), tlM.bone);
            skull.position.set(0, 1.36, 0);
            skull.castShadow = true;
            g.add(skull);
            [-0.045, 0.045].forEach(ex => {
                const socket = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.02), tlM.dark);
                socket.position.set(ex, 1.38, -0.09);
                g.add(socket);
            });
            const jaw2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.02), tlM.dark);
            jaw2.position.set(0, 1.28, -0.09);
            g.add(jaw2);
            return g;
        };
        const tlWeb = (wx, wy, wz, s, ry) => {
            const g = new THREE.Group();
            g.position.set(wx, wy, wz);
            g.rotation.y = ry;
            addTarget.add(g);
            for (let i = 0; i < 7; i++) {
                const a = (i / 7) * Math.PI * 0.5 + Math.PI;
                const sp = new THREE.Mesh(new THREE.BoxGeometry(s, 0.012, 0.012), tlM.web);
                sp.position.set(Math.cos(a) * s / 2, Math.sin(a) * s / 2, 0);
                sp.rotation.z = a;
                g.add(sp);
            }
            for (let r = 1; r <= 4; r++) {
                const ring = new THREE.Mesh(
                    new THREE.TorusGeometry(s * 0.12 * r, 0.008, 4, 14, Math.PI * 0.5), tlM.web);
                ring.rotation.z = Math.PI;
                g.add(ring);
            }
            return g;
        };
        const tlSpider = (sx, sy, sz, s) => {
            const g = new THREE.Group();
            g.position.set(sx, sy, sz);
            addTarget.add(g);
            const body = new THREE.Mesh(new THREE.SphereGeometry(s, 9, 7), tlM.dark);
            body.scale.set(1, 0.8, 1.3);
            body.castShadow = true;
            g.add(body);
            const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.55, 8, 6), tlM.dark);
            head.position.z = -s * 1.3;
            g.add(head);
            [[-1, 0.5], [-1, 0], [-1, -0.5], [-1, -1], [1, 0.5], [1, 0], [1, -0.5], [1, -1]].forEach(([sd2, off]) => {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(s * 1.7, 0.035, 0.035), tlM.dark);
                leg.position.set(sd2 * s * 0.9, s * 0.1, off * s * 0.7);
                leg.rotation.z = sd2 * -0.5;
                leg.rotation.y = off * 0.35;
                g.add(leg);
            });
            [[-0.22], [0.22]].forEach(([ex]) => {
                const eye = new THREE.Mesh(new THREE.SphereGeometry(s * 0.16, 6, 5), lm(0xd82020, 0xd82020, 1.6));
                eye.position.set(ex * s, s * 0.3, -s * 1.6);
                g.add(eye);
            });
            return g;
        };
        const tlGhost = (gx, gy, gz, s) => {
            const g = new THREE.Group();
            g.position.set(gx, gy, gz);
            addTarget.add(g);
            const hood = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), tlM.sheet);
            hood.castShadow = true;
            g.add(hood);
            const drape = new THREE.Mesh(new THREE.ConeGeometry(s * 1.05, s * 2.1, 10, 1, true), tlM.sheet);
            drape.position.y = -s * 0.95;
            drape.rotation.x = Math.PI;
            drape.castShadow = true;
            g.add(drape);
            [[-0.35], [0.35]].forEach(([ex]) => {
                const eye = new THREE.Mesh(new THREE.BoxGeometry(s * 0.22, s * 0.3, 0.02), tlM.dark);
                eye.position.set(ex * s, -s * 0.1, -s * 0.85);
                g.add(eye);
            });
            return g;
        };
        const tlHayBale = (hx, hz, ry) => {
            const b = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 10), tlM.hay);
            b.rotation.z = Math.PI / 2;
            b.rotation.y = ry;
            b.position.set(hx, 0.26, hz);
            b.castShadow = b.receiveShadow = true;
            addTarget.add(b);
            [-0.1, 0.1].forEach(o => box(0.44, 0.5, 0.03, lm(0x8a6a2a, 0, 0, 0.95), hx, 0.26, hz + o, 0, ry, 0));
        };
        const tlCornStalk = (cx, cz) => {
            const h = 1.1 + Math.random() * 0.4;
            box(0.05, h, 0.05, lm(0xa89050, 0, 0, 0.98), cx, h / 2, cz, 0, 0, (Math.random() - 0.5) * 0.12);
            for (let i = 0; i < 5; i++) {
                const lf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.09), lm(0x9a8a48, 0, 0, 0.98));
                lf.position.set(cx + (i % 2 ? 0.18 : -0.18), h * (0.35 + i * 0.13), cz);
                lf.rotation.z = (i % 2 ? -1 : 1) * 0.5;
                lf.rotation.y = i * 1.1;
                addTarget.add(lf);
            }
        };

        // ── The houses ──
        const tlHouse = (side, z, cfg) => {
            const x = side * TL.houseX;
            const g = new THREE.Group();
            g.position.set(x, 0, z);
            g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;   // face the street
            addTarget.add(g);
            const W = cfg.w, D = 4.2, H = cfg.stories * 1.5;
            const sideMat = new THREE.MeshStandardMaterial({ map: sidingTex, color: cfg.siding, roughness: 0.9 });
            const shutterMat = lm(cfg.door, 0, 0, 0.88);
            const hb = (w, h, d, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
                mesh.position.set(px, py, pz);
                mesh.rotation.set(rx, ry, rz);
                mesh.castShadow = mesh.receiveShadow = true;
                g.add(mesh);
                return mesh;
            };
            // body + foundation
            hb(W, H, D, sideMat, 0, H / 2, 0);
            hb(W + 0.12, 0.34, D + 0.12, tlM.stone, 0, 0.17, 0);
            // gabled roof (two slabs + end triangles)
            const rp = Math.atan2(cfg.roofH, W / 2);
            const slope = Math.hypot(W / 2, cfg.roofH);
            [-1, 1].forEach(sd2 => {
                hb(slope, 0.11, D + 0.5, tlM.roof, sd2 * W / 4, H + cfg.roofH / 2, 0, 0, 0, -sd2 * rp);
                hb(slope, 0.085, 0.09, tlM.trim, sd2 * W / 4, H + cfg.roofH / 2,
                    D / 2 + 0.28, 0, 0, -sd2 * rp);
            });
            [-1, 1].forEach(sd2 => {
                const tri = new THREE.Shape();
                tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, cfg.roofH);
                const gable = new THREE.Mesh(new THREE.ShapeGeometry(tri), sideMat);
                gable.position.set(0, H, sd2 * D / 2);
                if (sd2 < 0) gable.rotation.y = Math.PI;
                g.add(gable);
            });
            // porch: deck, posts, rail, shed roof
            const pD = 1.5;
            hb(W - 0.3, 0.14, pD, tlM.porch, 0, 0.4, D / 2 + pD / 2);
            hb(W - 0.3, 0.25, 0.13, tlM.brick, 0, 0.2, D / 2 + pD - 0.04);
            for (let i = 0; i < 4; i++) {
                const px2 = -W / 2 + 0.3 + i * ((W - 0.6) / 3);
                hb(0.11, 1.85, 0.11, tlM.trim, px2, 1.4, D / 2 + pD - 0.12);
                hb(0.2, 0.18, 0.2, tlM.stone, px2, 0.51, D / 2 + pD - 0.12);
            }
            hb(W - 0.3, 0.1, pD + 0.24, tlM.roof, 0, 2.36, D / 2 + pD / 2, -0.12, 0, 0);
            [-1, 1].forEach(sd2 => {
                hb(W / 2 - 0.62, 0.07, 0.06, tlM.trim, sd2 * (W / 4 + 0.31), 0.86, D / 2 + pD - 0.12);
                for (let j = 0; j < 5; j++)
                    hb(0.035, 0.42, 0.035, tlM.trim,
                        sd2 * (0.68 + j * (W / 2 - 0.98) / 4), 0.65, D / 2 + pD - 0.12);
            });
            [0, 1, 2].forEach(i => hb(1.0, 0.08, 0.3, tlM.stone, 0, 0.32 - i * 0.12, D / 2 + pD + 0.16 + i * 0.28));
            // door + porch light
            hb(0.72, 1.24, 0.09, lm(cfg.door, 0, 0, 0.7), 0, 1.09, D / 2 + 0.02);
            [0.65, 0.93, 1.46].forEach(y => hb(0.52, 0.04, 0.02, tlM.trim, 0, y, D / 2 + 0.08));
            [-1, 1].forEach(sd2 => hb(0.055, 1.25, 0.1, tlM.trim, sd2 * 0.39, 1.09, D / 2 + 0.02));
            const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 5, 13), tlM.hedge);
            wreath.position.set(0, 1.27, D / 2 + 0.095);
            g.add(wreath);
            [-1, 0, 1].forEach(j => hb(0.035, 0.035, 0.025, tlM.pump,
                -0.08 + j * 0.045, 1.17 + (j % 2) * 0.025, D / 2 + 0.12));
            hb(0.08, 0.08, 0.05, lm(0xd8c088, 0, 0, 0.5), 0.24, 1.05, D / 2 + 0.07);
            const pl = lm(0x443320, 0xffc070, 1.6);
            hb(0.12, 0.16, 0.12, pl, 0.62, 1.7, D / 2 + 0.06);
            tlFlames.push({ m: pl, ph: Math.random() * 9, base: 1.5 });
            // windows, lit warm on both floors
            const winMat = () => {
                const m = lm(0x2a2418, 0xffcf7a, 1.35);
                tlWindows.push({ m, ph: Math.random() * 9, base: 1.25 + Math.random() * 0.4 });
                return m;
            };
            const winAt = (wx, wy, front) => {
                const m = winMat();
                const wz = front ? D / 2 : -D / 2;
                const sd3 = front ? 1 : -1;
                hb(0.62, 0.86, 0.06, tlM.trim, wx, wy, wz + sd3 * 0.01);
                hb(0.5, 0.74, 0.05, m, wx, wy, wz + sd3 * 0.04);
                hb(0.05, 0.74, 0.06, tlM.trim, wx, wy, wz + sd3 * 0.08);
                hb(0.5, 0.05, 0.06, tlM.trim, wx, wy, wz + sd3 * 0.09);
                hb(0.7, 0.07, 0.15, tlM.trim, wx, wy - 0.46, wz + sd3 * 0.13);
                if (front) [-1, 1].forEach(s4 => {
                    hb(0.14, 0.79, 0.04, shutterMat, wx + s4 * 0.4, wy, wz + 0.09);
                    for (let k = 0; k < 4; k++)
                        hb(0.12, 0.018, 0.015, tlM.dark, wx + s4 * 0.4, wy - 0.23 + k * 0.15, wz + 0.12);
                });
            };
            winAt(-W / 2 + 0.75, 1.15, true);
            winAt(W / 2 - 0.75, 1.15, true);
            for (let i = 0; i < 3; i++) winAt(-W / 2 + 0.8 + i * ((W - 1.6) / 2), H - 0.7, true);
            // side windows
            [-1, 1].forEach(sd2 => {
                const m = winMat();
                hb(0.05, 0.74, 0.5, m, sd2 * (W / 2 + 0.03), 1.2, -0.8);
                hb(0.06, 0.86, 0.62, tlM.trim, sd2 * (W / 2 + 0.01), 1.2, -0.8);
            });
            // chimney + optional dormer
            hb(0.5, cfg.roofH + 1.1, 0.5, tlM.brick, W / 2 - 0.7, H + (cfg.roofH + 1.1) / 2 - 0.2, -0.9);
            hb(0.61, 0.08, 0.61, tlM.stone, W / 2 - 0.7, H + cfg.roofH * 0.5 + 0.38, -0.9);
            if (cfg.dormer) {
                hb(0.9, 0.7, 0.9, sideMat, 0, H + cfg.roofH * 0.42, D / 2 - 0.75);
                hb(1.05, 0.09, 1.0, tlM.roof, 0, H + cfg.roofH * 0.42 + 0.38, D / 2 - 0.75);
                const dm = winMat();
                hb(0.42, 0.42, 0.05, dm, 0, H + cfg.roofH * 0.42, D / 2 - 0.31);
            }
            // orange string lights along the porch roof edge
            for (let i = 0; i < 11; i++) {
                const om = lm(0x3a1a00, 0xff7418, 1.6);
                const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), om);
                bulb.position.set(-W / 2 + 0.25 + i * ((W - 0.5) / 10),
                    2.3 - Math.sin((i / 10) * Math.PI) * 0.12, D / 2 + pD + 0.1);
                g.add(bulb);
                tlOrange.push({ m: om, ph: i * 0.6 });
            }
            [-1, 1].forEach(sd2 => {
                hb(0.24, 0.22, 0.24, tlM.copper, sd2 * (W / 2 - 0.52), 0.57, D / 2 + 0.8);
                for (let j = 0; j < 4; j++) {
                    const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0),
                        lm(j % 2 ? 0xc47731 : 0xe3ae4a));
                    flower.position.set(sd2 * (W / 2 - 0.52) + (j % 2 ? 0.08 : -0.08),
                        0.77 + (j % 3) * 0.035, D / 2 + 0.8 + (j > 1 ? 0.07 : -0.07));
                    g.add(flower);
                }
            });
            const number = 108 + Math.round((z + TL.span * 2) / TL.span) * 12 + (side > 0 ? 1 : 0);
            const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.14),
                new THREE.MeshBasicMaterial({ map: signCv(String(number), 192, 76, '#f4e4c9', '#25403b', 43), fog: false }));
            plaque.position.set(-0.55, 1.72, D / 2 + 0.055);
            g.add(plaque);
            return { g, W, D, pD };
        };

        // ── Ten houses, five a side ──
        const tlPalette = [
            { siding: 0xb8ada0, door: 0x7a2418, roofH: 1.5, w: 5.0, stories: 2, dormer: true },
            { siding: 0x8fa4a8, door: 0x2a3a5a, roofH: 1.3, w: 4.4, stories: 2, dormer: false },
            { siding: 0xc9bda6, door: 0x3a5a3a, roofH: 1.6, w: 5.4, stories: 2, dormer: true },
            { siding: 0x9a8f9c, door: 0x5a2a4a, roofH: 1.35, w: 4.6, stories: 2, dormer: false },
            { siding: 0xa8b09a, door: 0x6a4418, roofH: 1.45, w: 4.8, stories: 2, dormer: true },
        ];
        const tlStyles = ['graveyard', 'spiders', 'witch', 'classic', 'inflatable'];
        const tlSway = [];      // inflatables that breathe
        const tlHang = [];      // ghosts hanging from trees
        const tlCauldrons = [];
        const tlLeaves = [];
        const tlLeafColors = [0x9c552c, 0xc58336, 0xd5a850, 0x813f32, 0x806d36];
        const tlAddLeaf = (x, z, size) => tlLeaves.push([x, z, size,
            tlLeafColors[(Math.random() * tlLeafColors.length) | 0], Math.random() * Math.PI * 2]);
        const tlCrown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
            lm(0xffffff, 0, 0, 1), 8 * 42);
        tlCrown.castShadow = true;
        const tlDummy = new THREE.Object3D();
        let tlCrownCount = 0;
        addTarget.add(tlCrown);

        [-1, 1].forEach((side, si) => {
            for (let i = 0; i < 5; i++) {
                const z = -TL.span * 2 + i * TL.span;
                const cfg = tlPalette[(i + si * 2) % 5];
                const h = tlHouse(side, z, cfg);
                const style = tlStyles[(i + si * 3) % 5];
                // yard coordinate helpers (world space)
                const yx = (t2) => side * (TL.lawn - t2);        // t2: distance in from lawn edge
                const front = side * (TL.houseX - (4.2 / 2 + 1.5));  // porch front edge

                // walkway from sidewalk to porch
                for (let k = 0; k < 6; k++) {
                    const wxp = side * (TL.curb + 0.4 + k * 0.72);
                    box(0.62, 0.02, 0.62, tlM.walk, wxp, 0.02, z);
                }
                // a tree on most lawns
                if (i !== 2) {
                    const tx2 = yx(3.4), tz2 = z + (i % 2 ? 2.1 : -2.2);
                    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.0, 7), tlM.bark);
                    trunk.position.set(tx2, 1.5, tz2);
                    trunk.castShadow = trunk.receiveShadow = true;
                    addTarget.add(trunk);
                    for (let b2 = 0; b2 < 5; b2++) {
                        const a2 = (b2 / 5) * Math.PI * 2;
                        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.5, 5), tlM.bark);
                        br.position.set(tx2 + Math.sin(a2) * 0.5, 2.9 + (b2 % 2) * 0.35, tz2 + Math.cos(a2) * 0.5);
                        br.rotation.set(Math.cos(a2) * 0.75, 0, -Math.sin(a2) * 0.75);
                        br.castShadow = true;
                        addTarget.add(br);
                    }
                    if (i < 3) {
                        const count = 32;
                        for (let j = 0; j < count; j++) {
                            const a = j * 2.39996, r = 0.22 + Math.sqrt(j / count) * 0.85;
                            tlDummy.position.set(tx2 + Math.cos(a) * r, 3.35 + Math.sin(j * 2.1) * 0.48,
                                tz2 + Math.sin(a) * r);
                            tlDummy.rotation.set(j * 0.37, a, j * 0.59);
                            const s = 0.19 + Math.random() * 0.22;
                            tlDummy.scale.set(s * 1.15, s * 0.7, s);
                            tlDummy.updateMatrix();
                            tlCrown.setMatrixAt(tlCrownCount, tlDummy.matrix);
                            tlCrown.setColorAt(tlCrownCount++, new THREE.Color(tlLeafColors[(j + i + si * 2) % tlLeafColors.length]));
                        }
                    }
                    for (let j = 0; j < 75; j++) {
                        const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 2.1;
                        tlAddLeaf(tx2 + Math.cos(a) * r, tz2 + Math.sin(a) * r, 0.6 + Math.random());
                    }
                    if (Math.random() < 0.6) {   // a ghost swinging from a branch
                        const gh = tlGhost(tx2 + 0.6, 2.5, tz2 + 0.4, 0.24);
                        tlHang.push({ g: gh, y0: 2.5, ph: Math.random() * 9, facing: side * Math.PI / 2 });
                    }
                }
                // mailbox + a pumpkin or two on the steps
                box(0.07, 0.9, 0.07, tlM.bark, side * (TL.curb + 0.55), 0.45, z - 1.5);
                box(0.16, 0.2, 0.34, tlM.dark, side * (TL.curb + 0.55), 1.0, z - 1.5);
                tlPumpkin(front + side * 0.3, 0.42, z - 0.55, 0.17, true);
                tlPumpkin(front + side * 0.3, 0.42, z + 0.55, 0.14, Math.random() < 0.6);

                // ── per-house decoration style ──
                if (style === 'graveyard') {
                    for (let k = 0; k < 7; k++) {
                        tlGrave(yx(0.6 + Math.random() * 3.0), z - 2.2 + Math.random() * 4.4, Math.random());
                    }
                    tlSkeleton(yx(1.6), z - 1.4, side > 0 ? -1.4 : 1.4, 'wave');
                    tlSkeleton(yx(2.8), z + 1.6, side > 0 ? -1.9 : 1.9, 'stand');
                    for (let k = 0; k < 9; k++) {   // wrought-iron fence
                        box(0.05, 0.62, 0.05, tlM.dark, yx(3.6), 0.31, z - 2.6 + k * 0.65);
                    }
                    box(0.05, 0.05, 5.4, tlM.dark, yx(3.6), 0.58, z);
                } else if (style === 'spiders') {
                    tlWeb(front + side * 0.05, 2.05, z - 1.7, 1.5, side > 0 ? -Math.PI / 2 : Math.PI / 2);
                    tlWeb(front + side * 0.05, 2.05, z + 1.7, 1.5, side > 0 ? -Math.PI / 2 : Math.PI / 2);
                    const sp2 = tlSpider(yx(2.4), 1.5, z, 0.42);
                    tlSway.push({ g: sp2, y0: 1.5, ph: Math.random() * 9, amp: 0.18 });
                    for (let k = 0; k < 5; k++) {
                        const sm = tlSpider(yx(0.9 + Math.random() * 2.7), 0.14, z - 2 + Math.random() * 4, 0.12);
                        sm.rotation.y = Math.random() * 3;
                    }
                } else if (style === 'witch') {
                    const cx9 = yx(2.2), cz9 = z + 0.4;
                    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 9), tlM.dark);
                    pot.scale.y = 0.8;
                    pot.position.set(cx9, 0.4, cz9);
                    pot.castShadow = true;
                    addTarget.add(pot);
                    const brew2 = new THREE.Mesh(new THREE.CircleGeometry(0.29, 16), lm(0x2a4a14, 0x52c832, 1.0));
                    brew2.rotation.x = -Math.PI / 2;
                    brew2.position.set(cx9, 0.63, cz9);
                    addTarget.add(brew2);
                    const cl2 = new THREE.PointLight(0x52c832, 1.6, 5);
                    cl2.position.set(cx9, 1.0, cz9);
                    addTarget.add(cl2);
                    tlCauldrons.push({ l: cl2, m: brew2.material, ph: Math.random() * 9, pot });
                    for (let k = 0; k < 3; k++) {   // logs under the pot
                        box(0.5, 0.07, 0.07, tlM.bark, cx9, 0.06, cz9, 0, k * 1.0, 0);
                    }
                    // the witch herself
                    const wg = new THREE.Group();
                    wg.position.set(yx(3.3), 0, z - 1.2);
                    wg.rotation.y = side > 0 ? -1.7 : 1.7;
                    addTarget.add(wg);
                    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.25, 9), lm(0x1e1826, 0, 0, 0.95));
                    robe.position.y = 0.62;
                    robe.castShadow = true;
                    wg.add(robe);
                    const wh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lm(0x8ab04a, 0, 0, 0.9));
                    wh.position.y = 1.36;
                    wg.add(wh);
                    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 9), lm(0x1e1826, 0, 0, 0.95));
                    hat.position.y = 1.72;
                    hat.castShadow = true;
                    wg.add(hat);
                    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 10), lm(0x1e1826, 0, 0, 0.95));
                    brim.position.y = 1.46;
                    wg.add(brim);
                    for (let k = 0; k < 4; k++) tlGrave(yx(1.0 + k * 0.9), z + 2.4, 0);
                } else if (style === 'classic') {
                    for (let k = 0; k < 8; k++)
                        tlPumpkin(yx(0.7 + Math.random() * 2.9), 0, z - 2.4 + Math.random() * 4.8,
                            0.14 + Math.random() * 0.13, Math.random() < 0.5);
                    tlHayBale(yx(1.5), z - 1.9, 0.3);
                    tlHayBale(yx(2.3), z - 1.6, 1.1);
                    for (let k = 0; k < 6; k++) tlCornStalk(yx(0.8 + Math.random() * 0.6), z + 1.4 + k * 0.4);
                    // scarecrow
                    const scz = z + 0.6, scx = yx(2.6);
                    box(0.09, 1.8, 0.09, tlM.bark, scx, 0.9, scz);
                    box(1.3, 0.08, 0.08, tlM.bark, scx, 1.42, scz, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
                    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.3), lm(0x8a5a2a, 0, 0, 0.95));
                    sc.position.set(scx, 1.2, scz);
                    sc.castShadow = true;
                    addTarget.add(sc);
                    tlPumpkin(scx, 1.62, scz, 0.19, true);
                } else {   // inflatable
                    const big = new THREE.Group();
                    big.position.set(yx(2.6), 0, z);
                    big.rotation.y = Math.atan2(8.2 - big.position.x, 11 - big.position.z);
                    addTarget.add(big);
                    const kind = i % 2;
                    if (kind === 0) {   // giant ghost
                        const bb3 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 11), tlM.sheet);
                        bb3.position.y = 1.5;
                        bb3.castShadow = true;
                        big.add(bb3);
                        const bd = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.7, 12), tlM.sheet);
                        bd.position.y = 0.72;
                        bd.castShadow = true;
                        big.add(bd);
                        [-1, 1].forEach(face => {
                            [-0.32, 0.32].forEach(ex => {
                                const e2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), tlM.dark);
                                e2.position.set(ex, 1.62, face * 0.82);
                                big.add(e2);
                            });
                            const mo2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 7, 6), tlM.dark);
                            mo2.position.set(0, 1.24, face * 0.86);
                            big.add(mo2);
                        });
                    } else {           // giant jack-o'-lantern
                        const bb3 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 11), tlM.pump);
                        bb3.scale.y = 0.8;
                        bb3.position.y = 1.0;
                        bb3.castShadow = true;
                        big.add(bb3);
                        const stm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.4, 7), tlM.stem);
                        stm.position.y = 2.0;
                        big.add(stm);
                        const faceMat = new THREE.MeshBasicMaterial({ color: 0x2d1b15, side: THREE.DoubleSide });
                        const eyeShape = new THREE.Shape();
                        eyeShape.moveTo(-0.19, -0.15); eyeShape.lineTo(0.19, -0.15);
                        eyeShape.lineTo(0.03, 0.16); eyeShape.closePath();
                        const grin = new THREE.Shape();
                        grin.moveTo(-0.52, 0.05); grin.lineTo(-0.37, -0.15);
                        grin.lineTo(-0.21, -0.12); grin.lineTo(-0.1, -0.24);
                        grin.lineTo(0.03, -0.16); grin.lineTo(0.17, -0.24);
                        grin.lineTo(0.29, -0.11); grin.lineTo(0.43, -0.14);
                        grin.lineTo(0.54, 0.05); grin.lineTo(0.21, -0.02);
                        grin.lineTo(0.0, 0.015); grin.lineTo(-0.22, -0.02); grin.closePath();
                        [-1, 1].forEach(face => {
                            [-0.4, 0.4].forEach(ex => {
                                const eye = new THREE.Mesh(new THREE.ShapeGeometry(eyeShape), faceMat);
                                eye.position.set(ex, 1.28, face * 1.18);
                                big.add(eye);
                            });
                            const mouth = new THREE.Mesh(new THREE.ShapeGeometry(grin), faceMat);
                            mouth.position.set(0, 0.77, face * 1.18);
                            big.add(mouth);
                        });
                    }
                    tlSway.push({ g: big, y0: 0, ph: Math.random() * 9, amp: 0.05, rot: true });
                    for (let k = 0; k < 4; k++)
                        tlPumpkin(yx(0.9 + Math.random() * 1.2), 0, z - 2 + Math.random() * 4, 0.15, true);
                }
            }
        });
        [-1, 1].forEach((side, si) => {
            [-19.8, -26.4].forEach((z, i) => tlHouse(side, z, tlPalette[(i + si + 1) % tlPalette.length]));
        });

        tlCrown.count = tlCrownCount;
        tlCrown.instanceMatrix.needsUpdate = true;
        if (tlCrown.instanceColor) tlCrown.instanceColor.needsUpdate = true;
        for (let i = 0; i < 440; i++) {
            const x = (Math.random() - 0.5) * 17;
            tlAddLeaf(x, (Math.random() - 0.5) * 38, 0.45 + Math.random() * 0.8);
        }
        const tlLeafMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.075),
            new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 1 }), tlLeaves.length);
        tlLeaves.forEach(([x, z, size, col, angle], i) => {
            tlDummy.position.set(x, 0.025 + Math.random() * 0.014, z);
            tlDummy.rotation.set(-Math.PI / 2, 0, angle);
            tlDummy.scale.setScalar(size);
            tlDummy.updateMatrix();
            tlLeafMesh.setMatrixAt(i, tlDummy.matrix);
            tlLeafMesh.setColorAt(i, new THREE.Color(col));
        });
        tlLeafMesh.instanceMatrix.needsUpdate = true;
        if (tlLeafMesh.instanceColor) tlLeafMesh.instanceColor.needsUpdate = true;
        tlLeafMesh.receiveShadow = true;
        addTarget.add(tlLeafMesh);

        // ── Street lamps ──
        const tlLampLights = [];
        [-28, -14, 0, 14].forEach((lz, i) => {
            const sd3 = i % 2 ? 1 : -1;
            const lx2 = sd3 * (TL.curb + 0.3);
            box(0.13, 4.4, 0.13, tlM.dark, lx2, 2.2, lz);
            box(0.9, 0.09, 0.09, tlM.dark, lx2 - sd3 * 0.45, 4.35, lz);
            const hd = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 8), tlM.dark);
            hd.position.set(lx2 - sd3 * 0.85, 4.2, lz);
            addTarget.add(hd);
            const glow = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), lm(0x4a3a10, 0xffcb70, 1.8));
            glow.position.set(lx2 - sd3 * 0.85, 4.0, lz);
            addTarget.add(glow);
            const sl = new THREE.PointLight(0xffbe66, 2.4, 13);
            sl.position.set(lx2 - sd3 * 0.85, 3.9, lz);
            addTarget.add(sl);
            tlLampLights.push(sl);
        });

        // Strings of bulbs span the road between the porches.
        [-8, 3.5, 14].forEach((z, row) => {
            const pts = [];
            for (let i = 0; i <= 18; i++) {
                const x = -4.55 + i * 9.1 / 18;
                pts.push([x, 5.05 - Math.sin(i / 18 * Math.PI) * 0.58, z]);
                if (i === 0 || i === 18) continue;
                const color = [0xff8b38, 0xffd17a, 0x9d6ba9][(i + row) % 3];
                const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 6), tlM.dark);
                socket.position.set(x, pts[i][1] - 0.04, z);
                addTarget.add(socket);
                const glowMat = lm(color, color, 1.8);
                const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), glowMat);
                bulb.position.set(x, pts[i][1] - 0.13, z);
                addTarget.add(bulb);
                tlOrange.push({ m: glowMat, ph: i * 0.45 + row });
            }
            cable(pts, 0.014);
        });

        // Municipal street blade at the near curb, readable from the opening view.
        const tlSignX = -3.55, tlSignZ = 5.5;
        box(0.065, 3.3, 0.065, tlM.copper, tlSignX, 1.65, tlSignZ);
        const tlStreetBlade = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.3),
            new THREE.MeshBasicMaterial({ map: signCv('TILLSON ST', 512, 112, '#eef6ed', '#24574d', 61), side: THREE.DoubleSide, fog: false }));
        tlStreetBlade.position.set(tlSignX + 0.62, 3.02, tlSignZ);
        addTarget.add(tlStreetBlade);
        const tlTownBlade = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.18),
            new THREE.MeshBasicMaterial({ map: signCv('ROMEO', 320, 76, '#f6e3bf', '#4a283c', 46), side: THREE.DoubleSide, fog: false }));
        tlTownBlade.position.set(tlSignX + 0.35, 2.76, tlSignZ);
        addTarget.add(tlTownBlade);

        // ── Trick-or-treaters working the street ──
        const tlKids = [];
        const kidCostumes = [
            { robe: 0xe8e6de, hat: null, name: 'ghost' },
            { robe: 0xe07818, hat: 0x4a5a2a, name: 'pumpkin' },
            { robe: 0x1e1826, hat: 0x1e1826, name: 'witch' },
            { robe: 0x24242a, hat: null, name: 'skeleton' },
            { robe: 0x8a2028, hat: null, name: 'vampire' },
        ];
        for (let i = 0; i < 7; i++) {
            const cs = kidCostumes[i % kidCostumes.length];
            const g = new THREE.Group();
            addTarget.add(g);
            const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8), lm(cs.robe, 0, 0, 0.95));
            body.position.y = 0.25;
            body.castShadow = true;
            g.add(body);
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6),
                lm(cs.name === 'skeleton' ? 0xe4e0d2 : cs.name === 'ghost' ? 0xe8e6de : 0xc08a5c, 0, 0, 0.9));
            head.position.y = 0.58;
            head.castShadow = true;
            g.add(head);
            if (cs.hat) {
                const ht = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 8), lm(cs.hat, 0, 0, 0.95));
                ht.position.y = 0.78;
                g.add(ht);
            }
            if (cs.name === 'skeleton') {
                [-0.035, 0.035].forEach(ex => {
                    const sk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.015), tlM.dark);
                    sk.position.set(ex, 0.6, -0.09);
                    g.add(sk);
                });
            }
            const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.1, 8), tlM.pump);
            pail.position.set(0.16, 0.3, 0.02);
            g.add(pail);
            const side2 = i % 2 ? 1 : -1;
            tlKids.push({
                g, side: side2, z: -18 + i * 5.4, sp: 0.7 + Math.random() * 0.5,
                dir: i % 3 === 0 ? -1 : 1, ph: Math.random() * 9,
            });
        }

        // ── Low ground fog + bats ──
        const FOG_N = 150;
        const tlFogPos = new Float32Array(FOG_N * 3);
        const tlFogBase = [];
        for (let i = 0; i < FOG_N; i++) {
            const fx6 = (Math.random() - 0.5) * 30, fz6 = (Math.random() - 0.5) * 40;
            tlFogBase.push(fx6, fz6, Math.random());
            tlFogPos[i * 3] = fx6; tlFogPos[i * 3 + 1] = 0.3; tlFogPos[i * 3 + 2] = fz6;
        }
        const tlFogGeo = new THREE.BufferGeometry();
        tlFogGeo.setAttribute('position', new THREE.BufferAttribute(tlFogPos, 3));
        // soft round sprite — raw Points render as hard squares otherwise
        const puffCv = mkCanvas(64, 64);
        {
            const pg2 = puffCv.getContext('2d');
            const pgr = pg2.createRadialGradient(32, 32, 0, 32, 32, 32);
            pgr.addColorStop(0, 'rgba(255,255,255,0.85)');
            pgr.addColorStop(0.45, 'rgba(255,255,255,0.30)');
            pgr.addColorStop(1, 'rgba(255,255,255,0)');
            pg2.fillStyle = pgr;
            pg2.fillRect(0, 0, 64, 64);
        }
        const puffTex = new THREE.CanvasTexture(puffCv);
        const tlFogMat = new THREE.PointsMaterial({
            color: 0xaebccc, size: 2.9, map: puffTex, transparent: true, opacity: 0.075,
            sizeAttenuation: true, depthWrite: false, blending: THREE.NormalBlending,
        });
        const tlFog = new THREE.Points(tlFogGeo, tlFogMat);
        addTarget.add(tlFog);
        const tlBats = [];
        for (let i = 0; i < 9; i++) {
            const g = new THREE.Group();
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.13), tlM.dark);
            g.add(body);
            const mkBat = sd4 => {
                const wg2 = new THREE.BoxGeometry(0.22, 0.012, 0.1);
                wg2.translate(sd4 * 0.11, 0, 0);
                const w = new THREE.Mesh(wg2, tlM.dark);
                g.add(w);
                return w;
            };
            addTarget.add(g);
            tlBats.push({
                g, wl: mkBat(-1), wr: mkBat(1),
                r: 4 + Math.random() * 7, h: 4.5 + Math.random() * 2.5,
                sp: 0.25 + Math.random() * 0.3, ph: Math.random() * 9,
                cz: (Math.random() - 0.5) * 20,
            });
        }

        // ── Clark in a little bat costume, on his porch blanket ──
        box(0.62, 0.026, 0.74, lm(0x3a2a4a, 0, 0, 1.0), BEDX, 0.014, BEDZ);
        box(0.5, 0.018, 0.6, lm(0xe07818, 0, 0, 1.0), BEDX, 0.034, BEDZ);

        // ── Moon + sky ──
        const tlMoonLight = new THREE.DirectionalLight(0x9fb0d8, 0);
        tlMoonLight.castShadow = true;
        tlMoonLight.shadow.mapSize.set(2048, 2048);
        tlMoonLight.shadow.camera.left = -18; tlMoonLight.shadow.camera.right = 18;
        tlMoonLight.shadow.camera.top = 18;   tlMoonLight.shadow.camera.bottom = -18;
        tlMoonLight.shadow.camera.near = 1;   tlMoonLight.shadow.camera.far = 60;
        tlMoonLight.shadow.bias = -0.0015;
        tlMoonLight.position.set(-14, 20, -18);
        addTarget.add(tlMoonLight);
        addTarget.add(tlMoonLight.target);
        const tlHouseLightL = new THREE.DirectionalLight(0xf3bc88, 0);
        tlHouseLightL.position.set(8, 10, 4);
        addTarget.add(tlHouseLightL);
        const tlHouseLightR = new THREE.DirectionalLight(0xe0b8a3, 0);
        tlHouseLightR.position.set(-8, 9, 3);
        addTarget.add(tlHouseLightR);
        const tlMoon = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32),
            new THREE.MeshBasicMaterial({ color: 0xf0e8c8, fog: false }));
        tlMoon.position.set(-17, 6.6, -22);
        addTarget.add(tlMoon);
        const tlHaloCv = mkCanvas(128, 128);
        {
            const g = tlHaloCv.getContext('2d');
            const glow = g.createRadialGradient(64, 64, 16, 64, 64, 64);
            glow.addColorStop(0, 'rgba(245,226,190,0.27)');
            glow.addColorStop(1, 'rgba(245,226,190,0)');
            g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
        }
        const tlMoonHalo = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.2),
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tlHaloCv), transparent: true,
                depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        tlMoonHalo.position.set(-17, 6.6, -22.1);
        addTarget.add(tlMoonHalo);
        const tlSkyDeep = new THREE.Color(0x191b2e);
        const tlSkyDusk = new THREE.Color(0x634253);
        const tlSkyCol  = new THREE.Color();
        let tlNextOwl = 6;

        addTarget = recallGroup;

        // ═══════════════════════════════
        //  TOTAL RECALL — a cutaway Rekall clinic, Johnny Cab, Venusville
        //  storefronts and the excavated alien machine from the 1990 film. Two
        //  sliders drive the whole world: "atmosphere" walks the planet from a
        //  red dust storm to the first blue sky, and "reactor" spins up the
        //  machine that is doing it.
        // ═══════════════════════════════

        const RC_R = 3.15, RC_CZ = 0.35;      // clinic deck radius / center offset
        const RC_PAD = 5.6;                   // graded-flat colony pad radius
        const RC_SKY_R = 33;                  // sky dome — rides with the camera
        const RC_PYR = { x: -9.5, z: -12.5, h: 8.8 };

        // ── Terrain: cratered, wind-rippled regolith, graded flat under the colony ──
        const rcCraters = [
            [13, -8, 3.6, 0.8], [-11, 9.5, 2.8, 0.55], [19, 7, 4.4, 0.9],
            [-18, -6, 3.2, 0.65], [7, 17, 3.0, 0.6], [-5, -19, 3.8, 0.75],
            [24, -14, 5.0, 1.0], [-24, 12, 4.0, 0.8],
        ];
        const rcH = (x, z) => {
            let h = Math.sin(x * 0.062 + 1.3) * 0.75 + Math.cos(z * 0.055 - 0.7) * 0.62
                  + Math.sin(x * 0.19) * Math.cos(z * 0.16) * 0.2;
            h += Math.sin(x * 0.78 + Math.cos(z * 0.26) * 2.2) * 0.05;      // wind ripples
            for (const [cx, cz, cr, cd] of rcCraters) {
                const u = Math.hypot(x - cx, z - cz) / cr;
                if (u < 2.2) {
                    if (u < 1) h -= cd * (1 - u * u) * 0.9;                  // bowl
                    h += cd * 0.5 * Math.exp(-Math.pow((u - 1) * 2.6, 2));   // raised rim
                }
            }
            return h * THREE.MathUtils.smoothstep(Math.hypot(x, z), RC_PAD, RC_PAD + 4.5);
        };
        const rcGeo = new THREE.PlaneGeometry(96, 96, 168, 168);
        {
            const p = rcGeo.attributes.position;
            for (let i = 0; i < p.count; i++) p.setZ(i, rcH(p.getX(i), -p.getY(i)));
            rcGeo.computeVertexNormals();
            // Broad tonal drift painted per-vertex: one texture tiled 16× would
            // read as wallpaper on its own, and this also sinks the crater bowls
            const cols = new Float32Array(p.count * 3);
            const cShade = new THREE.Color(0.70, 0.62, 0.57);
            const cBleach = new THREE.Color(1.18, 1.08, 0.98);
            const tmp = new THREE.Color();
            for (let i = 0; i < p.count; i++) {
                const x = p.getX(i), z = -p.getY(i), h = p.getZ(i);
                const drift = Math.sin(x * 0.13 + 2.1) * Math.cos(z * 0.11 - 1.2) * 0.5
                            + Math.sin(x * 0.041 - 0.7) * Math.cos(z * 0.037 + 2.4) * 0.5;
                const u = THREE.MathUtils.clamp(drift * 0.5 + 0.5 + h * 0.2, 0, 1);
                tmp.copy(cShade).lerp(cBleach, u);
                cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
            }
            rcGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        }
        // Regolith: broad tonal drifts, basalt blown clear of dust, grit and pebbles
        const rcgCv = mkCanvas(1024, 1024);
        {
            const g = rcgCv.getContext('2d');
            g.fillStyle = '#9a4e2c'; g.fillRect(0, 0, 1024, 1024);
            const tones = ['#b06a40', '#8a4326', '#a75c34', '#7c3a21', '#c1804f', '#93472a'];
            for (let i = 0; i < 240; i++) {
                g.fillStyle = tones[(Math.random() * tones.length) | 0];
                g.globalAlpha = 0.07 + Math.random() * 0.13;
                g.beginPath();
                g.ellipse(Math.random() * 1024, Math.random() * 1024,
                    16 + Math.random() * 60, 10 + Math.random() * 44, Math.random() * 3, 0, Math.PI * 2);
                g.fill();
            }
            for (let i = 0; i < 60; i++) {          // dark basalt, scoured bare
                g.fillStyle = Math.random() < 0.5 ? '#5a3320' : '#472616';
                g.globalAlpha = 0.09 + Math.random() * 0.13;
                g.beginPath();
                g.ellipse(Math.random() * 1024, Math.random() * 1024,
                    10 + Math.random() * 34, 6 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
                g.fill();
            }
            for (let i = 0; i < 40; i++) {          // pale wind streaks
                g.fillStyle = '#cf9366';
                g.globalAlpha = 0.06 + Math.random() * 0.10;
                g.beginPath();
                g.ellipse(Math.random() * 1024, Math.random() * 1024,
                    90 + Math.random() * 220, 4 + Math.random() * 12, Math.random() * 0.5 - 0.25, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
            speckle(g, 1024, 1024, 5500, 0.30, '#d08a5c', '#54301c');
            for (let i = 0; i < 1400; i++) {        // pebbles, each with a lit edge
                const px = Math.random() * 1024, py = Math.random() * 1024, pr = 1 + Math.random() * 3.4;
                g.globalAlpha = 0.5 + Math.random() * 0.4;
                g.fillStyle = '#4a2717';
                g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
                g.globalAlpha = 0.35;
                g.fillStyle = '#d99a6a';
                g.beginPath(); g.arc(px - pr * 0.3, py - pr * 0.35, pr * 0.55, 0, Math.PI * 2); g.fill();
            }
            g.globalAlpha = 1;
        }
        // Matching bump so the low sun rakes across the grain
        const rcgBumpCv = mkCanvas(512, 512);
        {
            const g = rcgBumpCv.getContext('2d');
            g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
            speckle(g, 512, 512, 3600, 0.5, '#c8c8c8', '#3a3a3a');
            for (let i = 0; i < 700; i++) {
                const px = Math.random() * 512, py = Math.random() * 512, pr = 1 + Math.random() * 2.6;
                g.globalAlpha = 0.7;
                g.fillStyle = '#e8e8e8';
                g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
                g.fillStyle = '#2a2a2a';
                g.beginPath(); g.arc(px + pr * 0.7, py + pr * 0.7, pr * 0.8, 0, Math.PI * 2); g.fill();
            }
            g.globalAlpha = 1;
        }
        const rcGroundMat = new THREE.MeshStandardMaterial({
            map: asTex(rcgCv, 16, 16), bumpMap: asTex(rcgBumpCv, 64, 64, false), bumpScale: 0.4,
            roughness: 0.97, metalness: 0.02, vertexColors: true,
        });
        const rcGround = new THREE.Mesh(rcGeo, rcGroundMat);
        rcGround.rotation.x = -Math.PI / 2;
        rcGround.receiveShadow = true;
        addTarget.add(rcGround);

        // ── Sky: two gradient shells cross-faded by the atmosphere slider.
        //    They ride with the camera, so they always read as the true horizon ──
        const rcSkyGrad = stops => {
            const cv = mkCanvas(8, 512), g = cv.getContext('2d');
            const grad = g.createLinearGradient(0, 0, 0, 512);   // stop 0 = zenith
            stops.forEach(([o, c]) => grad.addColorStop(o, c));
            g.fillStyle = grad; g.fillRect(0, 0, 8, 512);
            const tx = new THREE.CanvasTexture(cv);
            tx.colorSpace = THREE.SRGBColorSpace;
            return tx;
        };
        const rcSkyGeo = new THREE.SphereGeometry(RC_SKY_R, 32, 24);
        const rcSkyDust = new THREE.Mesh(rcSkyGeo, new THREE.MeshBasicMaterial({
            map: rcSkyGrad([[0, '#3d1408'], [0.22, '#6e2c12'], [0.40, '#a55427'],
                [0.48, '#cf7d3f'], [0.53, '#dd9757'], [0.62, '#7e3f20'], [1, '#2e1408']]),
            side: THREE.BackSide, depthWrite: false, fog: false,
        }));
        rcSkyDust.renderOrder = -3;
        addTarget.add(rcSkyDust);
        const rcSkyClear = new THREE.Mesh(rcSkyGeo, new THREE.MeshBasicMaterial({
            map: rcSkyGrad([[0, '#123a7e'], [0.22, '#2f63ad'], [0.40, '#6a9bd0'],
                [0.48, '#a7c8e6'], [0.53, '#cfe0ee'], [0.62, '#7d8fa0'], [1, '#3a4048']]),
            side: THREE.BackSide, depthWrite: false, fog: false, transparent: true, opacity: 0,
        }));
        rcSkyClear.renderOrder = -2;
        addTarget.add(rcSkyClear);

        // Celestial bodies live on a rig that rides with the camera too, so they
        // stay a fixed, unreachable distance away however far you orbit out
        const rcSkyRig = new THREE.Group();
        addTarget.add(rcSkyRig);
        const RC_SUN_DIR = new THREE.Vector3(9.5, 6.2, -11).normalize();
        const rcSunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.52, 26),
            new THREE.MeshBasicMaterial({ color: 0xfff0d8, fog: false, transparent: true, opacity: 0.95 }));
        rcSunDisc.position.copy(RC_SUN_DIR).multiplyScalar(RC_SKY_R - 3);
        rcSkyRig.add(rcSunDisc);
        rcSunDisc.lookAt(0, 0, 0);
        const rcSunHaloCv = mkCanvas(128, 128);
        {
            const g = rcSunHaloCv.getContext('2d');
            const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
            rg.addColorStop(0, 'rgba(255,228,190,0.85)');
            rg.addColorStop(0.35, 'rgba(255,196,140,0.28)');
            rg.addColorStop(1, 'rgba(255,180,120,0)');
            g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
        }
        const rcSunHalo = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6),
            new THREE.MeshBasicMaterial({
                map: new THREE.CanvasTexture(rcSunHaloCv), transparent: true,
                opacity: 0.8, depthWrite: false, fog: false,
            }));
        rcSunHalo.position.copy(RC_SUN_DIR).multiplyScalar(RC_SKY_R - 3.2);
        rcSkyRig.add(rcSunHalo);
        rcSunHalo.lookAt(0, 0, 0);
        // Phobos and Deimos — lumpy, tide-locked, and much too close
        const rcMoonMat = new THREE.MeshStandardMaterial({ color: 0x9c8878, roughness: 1.0 });
        rcMoonMat.fog = false;
        const rcPhobos = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), rcMoonMat);
        rcPhobos.position.set(-7, 8.5, 11).setLength(RC_SKY_R - 4);
        rcPhobos.scale.set(1, 0.78, 0.88);
        rcPhobos.rotation.set(0.6, 0.9, 0.3);
        rcSkyRig.add(rcPhobos);
        const rcDeimos = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rcMoonMat);
        rcDeimos.position.set(12, 12, 5).setLength(RC_SKY_R - 4);
        rcDeimos.rotation.set(1.2, 0.4, 0.8);
        rcSkyRig.add(rcDeimos);
        // Cloud deck — only shows up once there is enough air to hold it
        const rcCloudCv = mkCanvas(256, 128);
        {
            const g = rcCloudCv.getContext('2d');
            g.clearRect(0, 0, 256, 128);
            for (let i = 0; i < 26; i++) {
                const cx = 30 + Math.random() * 196, cy = 30 + Math.random() * 68;
                const rr = 14 + Math.random() * 34;
                const rg = g.createRadialGradient(cx, cy, 1, cx, cy, rr);
                rg.addColorStop(0, 'rgba(255,255,255,0.55)');
                rg.addColorStop(1, 'rgba(255,255,255,0)');
                g.fillStyle = rg;
                g.beginPath(); g.ellipse(cx, cy, rr, rr * 0.6, 0, 0, Math.PI * 2); g.fill();
            }
        }
        const rcCloudTex = new THREE.CanvasTexture(rcCloudCv);
        const rcClouds = [];
        for (let i = 0; i < 5; i++) {
            const cl = new THREE.Mesh(new THREE.PlaneGeometry(32, 16),
                new THREE.MeshBasicMaterial({
                    map: rcCloudTex, transparent: true, opacity: 0, depthWrite: false, fog: false,
                }));
            cl.rotation.x = -Math.PI / 2;
            cl.rotation.z = i * 1.3;
            cl.position.set(Math.cos(i * 2.1) * 21, 6.5 + i * 1.4, Math.sin(i * 2.1) * 21);
            rcSkyRig.add(cl);
            rcClouds.push(cl);
        }

        // ── Mesas and boulder fields ──
        const rcRockMat  = lm(0x6b3a24, 0, 0, 0.96, 0.03);
        const rcRockMat2 = lm(0x532b1a, 0, 0, 0.96, 0.03);
        const rcRockDark = lm(0x3e2114, 0, 0, 0.96, 0.03);
        const rcMesa = (x, z, r, h, seed) => {
            const g = new THREE.Group();
            const layers = 3 + (seed % 3);
            let cr = r, cy = 0;
            for (let i = 0; i < layers; i++) {
                const lh = (h / layers) * (0.75 + ((seed * (i + 3)) % 7) / 14);
                const m = new THREE.Mesh(
                    new THREE.CylinderGeometry(cr * 0.86, cr, lh, 7 + (seed + i) % 3, 1),
                    i % 2 ? rcRockMat2 : rcRockMat);
                m.position.y = cy + lh / 2;
                m.rotation.y = seed + i * 0.7;
                m.castShadow = m.receiveShadow = true;
                g.add(m);
                cy += lh; cr *= 0.82;
            }
            for (let i = 0; i < 5; i++) {          // talus at the foot
                const a = (i / 5) * Math.PI * 2 + seed;
                const br = 0.3 + ((seed * (i + 2)) % 9) / 12;
                const bo = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 0), rcRockDark);
                bo.position.set(Math.cos(a) * r * 1.06, br * 0.5, Math.sin(a) * r * 1.06);
                bo.rotation.set(seed + i, seed * i, i);
                bo.castShadow = bo.receiveShadow = true;
                g.add(bo);
            }
            g.position.set(x, rcH(x, z) - 0.2, z);
            addTarget.add(g);
        };
        [[17, 7, 3.0, 4.6, 3], [-18, 9, 3.8, 6.4, 7], [11, -19, 4.4, 7.2, 5],
         [-10, -20, 3.2, 5.2, 11], [23, -4, 2.8, 4.0, 2], [-24, -3, 4.2, 6.0, 9],
         [3, 22, 3.4, 4.8, 13], [-4, -26, 3.0, 4.2, 6], [28, 12, 4.6, 7.8, 4],
         [-29, 18, 3.6, 5.6, 8], [20, 24, 4.0, 6.2, 12]].forEach(a => rcMesa(...a));
        for (let i = 0; i < 60; i++) {             // scattered boulders
            const a = Math.random() * Math.PI * 2, rr = RC_PAD + 1 + Math.random() * 24;
            const s = 0.12 + Math.random() * 0.55;
            const bx = Math.cos(a) * rr, bz = Math.sin(a) * rr;
            const bo = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0),
                Math.random() < 0.5 ? rcRockDark : rcRockMat2);
            bo.position.set(bx, rcH(bx, bz) + s * 0.45, bz);
            bo.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
            bo.scale.y = 0.6 + Math.random() * 0.5;
            bo.castShadow = bo.receiveShadow = true;
            addTarget.add(bo);
        }
        for (let i = 0; i < 30; i++) {             // small rubble ringing the pad
            const a = Math.random() * Math.PI * 2, rr = RC_R + 0.6 + Math.random() * 2.1;
            const s = 0.05 + Math.random() * 0.13;
            const bo = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rcRockDark);
            bo.position.set(Math.cos(a) * rr, s * 0.4, Math.sin(a) * rr);
            bo.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
            bo.castShadow = true;
            addTarget.add(bo);
        }

        // ── Shared colony materials ──
        const rcSteel   = lm(0x8e9298, 0, 0, 0.42, 0.72);
        const rcSteelDk = lm(0x4a4e56, 0, 0, 0.55, 0.60);
        const rcPaint   = lm(0xc4beb0, 0, 0, 0.70, 0.15);
        const rcHazCv = mkCanvas(128, 32);
        {
            const g = rcHazCv.getContext('2d');
            g.fillStyle = '#d8a01c'; g.fillRect(0, 0, 128, 32);
            g.fillStyle = '#1a1a1c';
            for (let i = -1; i < 9; i++) {
                g.beginPath();
                g.moveTo(i * 16, 32); g.lineTo(i * 16 + 8, 32);
                g.lineTo(i * 16 + 24, 0); g.lineTo(i * 16 + 16, 0);
                g.closePath(); g.fill();
            }
            speckle(g, 128, 32, 260, 0.4, '#c08a4a', '#6a4a20');   // grit
        }
        const rcHazMat = new THREE.MeshStandardMaterial({
            map: asTex(rcHazCv, 12, 1), roughness: 0.78, metalness: 0.2, side: THREE.DoubleSide,
        });
        // Soft round grain — square point sprites read as pixels, not dust
        const rcDotCv = mkCanvas(64, 64);
        {
            const g = rcDotCv.getContext('2d');
            const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            rg.addColorStop(0, 'rgba(255,255,255,1)');
            rg.addColorStop(0.35, 'rgba(255,255,255,0.5)');
            rg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
        }
        const rcDotTex = new THREE.CanvasTexture(rcDotCv);

        // ── Cutaway clinic foundation: grated deck and hazard curb ──
        const rcGrateCv = mkCanvas(128, 128);
        {
            const g = rcGrateCv.getContext('2d');
            g.fillStyle = '#4c4740'; g.fillRect(0, 0, 128, 128);
            g.strokeStyle = '#8d8674'; g.lineWidth = 3;
            for (let i = 0; i <= 128; i += 16) {
                g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
                g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
            }
            g.fillStyle = '#2b2721';
            for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) g.fillRect(x + 4, y + 4, 9, 9);
            speckle(g, 128, 128, 500, 0.45, '#a09884', '#1e1b16');
        }
        const rcFloor = new THREE.Mesh(new THREE.CircleGeometry(RC_R - 0.02, 56),
            new THREE.MeshStandardMaterial({ map: asTex(rcGrateCv, 7, 7), roughness: 0.55, metalness: 0.65 }));
        rcFloor.rotation.x = -Math.PI / 2;
        rcFloor.position.set(0, 0.012, RC_CZ);
        rcFloor.receiveShadow = true;
        addTarget.add(rcFloor);
        const rcCurb = new THREE.Mesh(new THREE.CylinderGeometry(RC_R + 0.03, RC_R + 0.11, 0.30, 48, 1, true), rcHazMat);
        rcCurb.position.set(0, 0.15, RC_CZ);
        rcCurb.receiveShadow = true;
        addTarget.add(rcCurb);
        const rcCurbCap = new THREE.Mesh(new THREE.TorusGeometry(RC_R + 0.035, 0.05, 8, 52), rcSteelDk);
        rcCurbCap.rotation.x = Math.PI / 2;
        rcCurbCap.position.set(0, 0.30, RC_CZ);
        rcCurbCap.castShadow = true;
        addTarget.add(rcCurbCap);
        const rcPodLedMat = lm(0x1a2028, 0x9ec4e8, 0.75);
        const rcPodLed = new THREE.Mesh(new THREE.TorusGeometry(RC_R - 0.11, 0.022, 6, 48), rcPodLedMat);
        rcPodLed.rotation.x = Math.PI / 2;
        rcPodLed.position.set(0, 0.31, RC_CZ);
        addTarget.add(rcPodLed);
        const rcPodLight = new THREE.PointLight(0xc9ffde, 3.6, 9);
        rcPodLight.position.set(0, 2.15, RC_CZ);
        addTarget.add(rcPodLight);
        const rcPodLight2 = new THREE.PointLight(0xd8dce0, 0.5, 5);
        rcPodLight2.position.set(0, 0.5, RC_CZ);
        addTarget.add(rcPodLight2);

        // ── Airlock, front-left so it never sits between you and the desk ──
        const RC_AL_A = 2.4;
        const rcAlG = new THREE.Group();
        rcAlG.position.set(Math.cos(RC_AL_A) * (RC_R - 0.2), 0, RC_CZ + Math.sin(RC_AL_A) * (RC_R - 0.2));
        rcAlG.rotation.y = Math.atan2(Math.cos(RC_AL_A), Math.sin(RC_AL_A));   // local +Z faces out
        addTarget.add(rcAlG);
        const alAdd = m => { m.castShadow = true; m.receiveShadow = true; rcAlG.add(m); return m; };
        const rcPaintDS = lm(0xc4beb0, 0, 0, 0.70, 0.15); rcPaintDS.side = THREE.DoubleSide;
        const rcAlBody = alAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.3, 18, 1, true), rcPaintDS));
        rcAlBody.rotation.x = Math.PI / 2;
        rcAlBody.position.set(0, 0.95, 0.64);
        const rcAlBand = alAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.635, 0.635, 0.18, 18, 1, true), rcHazMat));
        rcAlBand.rotation.x = Math.PI / 2;
        rcAlBand.position.set(0, 0.95, 1.06);
        alAdd(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 8, 26), rcSteel)).position.set(0, 0.95, 1.29);
        const rcHatch = alAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.09, 22), rcSteelDk));
        rcHatch.rotation.x = Math.PI / 2;
        rcHatch.position.set(0, 0.95, 1.27);
        alAdd(new THREE.Mesh(new THREE.CircleGeometry(0.15, 18), new THREE.MeshStandardMaterial({
            color: 0x8ab4d8, emissive: 0x2a4a6a, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.3,
        }))).position.set(0, 1.03, 1.33);
        for (let i = 0; i < 6; i++) {                     // locking dogs
            const a = (i / 6) * Math.PI * 2;
            alAdd(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.07), rcSteel))
                .position.set(Math.cos(a) * 0.36, 0.95 + Math.sin(a) * 0.36, 1.33);
        }
        const rcAlWheel = alAdd(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 6, 18), rcSteel));
        rcAlWheel.position.set(0, 0.86, 1.35);
        for (let i = 0; i < 3; i++) {                     // steps down to the regolith
            alAdd(new THREE.Mesh(new THREE.BoxGeometry(0.72 - i * 0.05, 0.06, 0.26), rcSteelDk))
                .position.set(0, 0.30 - i * 0.10, 1.46 + i * 0.24);
        }
        const rcAlBeaconMat = lm(0x2a0a08, 0xff3018, 1.6);
        alAdd(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), rcAlBeaconMat)).position.set(0, 1.74, 0.9);
        const rcAlBeaconLight = new THREE.PointLight(0xff3018, 0.7, 3.2);
        rcAlBeaconLight.position.set(0, 1.74, 0.9);
        rcAlG.add(rcAlBeaconLight);

        // ── Exterior plant. Everything below sits on the graded pad, so y = 0 ──
        // Atmosphere processor: fins, intake, twin stacks venting into the thin air
        const rcProc = new THREE.Group();
        rcProc.position.set(-5.0, 0, -2.6);
        rcProc.rotation.y = 0.8;
        addTarget.add(rcProc);
        const procAdd = m => { m.castShadow = true; m.receiveShadow = true; rcProc.add(m); return m; };
        procAdd(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.2), rcSteelDk)).position.set(0, 0.07, 0);
        procAdd(new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.16, 0.92), rcPaint)).position.set(0, 0.72, 0);
        for (let i = 0; i < 7; i++)
            procAdd(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 1.04), rcSteel)).position.set(-0.6 + i * 0.2, 0.74, 0);
        procAdd(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.5, 0.05), rcSteelDk)).position.set(0, 0.74, 0.48);
        procAdd(new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 0.94), rcHazMat)).position.set(0, 1.36, 0);
        const rcStacks = [-0.42, 0.42].map(dx => {
            const s = procAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.95, 12), rcSteel));
            s.position.set(dx, 1.86, -0.18);
            return s;
        });
        const rcProcLedMat = lm(0x0a1a0a, 0x30ff60, 1.4);
        procAdd(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), rcProcLedMat)).position.set(0.5, 1.12, 0.49);
        // vapour venting from the stacks — thickens as the reactor works
        const RC_VENT_N = 40;
        const rcVentPos = new Float32Array(RC_VENT_N * 3);
        const rcVentSeed = [];
        for (let i = 0; i < RC_VENT_N; i++) rcVentSeed.push(Math.random());
        const rcVentGeo = new THREE.BufferGeometry();
        rcVentGeo.setAttribute('position', new THREE.BufferAttribute(rcVentPos, 3));
        const rcVentMat = new THREE.PointsMaterial({
            color: 0xd8d0c4, size: 0.34, map: rcDotTex, transparent: true, opacity: 0.3,
            sizeAttenuation: true, depthWrite: false,
        });
        addTarget.add(new THREE.Points(rcVentGeo, rcVentMat));
        const rcVentWorld = new THREE.Vector3();

        // Oxygen tanks on saddles
        const rcTanks = new THREE.Group();
        rcTanks.position.set(3.6, 0, -4.4);
        rcTanks.rotation.y = -0.45;
        addTarget.add(rcTanks);
        [0, 0.66].forEach(dz => {
            const tk = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.05, 6, 16), rcPaint);
            tk.rotation.z = Math.PI / 2;
            tk.position.set(0, 0.44, dz);
            tk.castShadow = tk.receiveShadow = true;
            rcTanks.add(tk);
            const band = new THREE.Mesh(new THREE.CylinderGeometry(0.268, 0.268, 0.1, 14), rcHazMat);
            band.rotation.z = Math.PI / 2;
            band.position.set(0.22, 0.44, dz);
            rcTanks.add(band);
            [-0.42, 0.42].forEach(dx => {
                const sd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.32), rcSteelDk);
                sd.position.set(dx, 0.22, dz);
                sd.castShadow = sd.receiveShadow = true;
                rcTanks.add(sd);
            });
        });

        // Solar array, canted at the low sun and filmed over with dust
        const rcSolarCv = mkCanvas(128, 128);
        {
            const g = rcSolarCv.getContext('2d');
            g.fillStyle = '#16203c'; g.fillRect(0, 0, 128, 128);
            g.fillStyle = '#22315c';
            for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) g.fillRect(x + 1, y + 1, 14, 14);
            g.strokeStyle = '#9aa8c8'; g.lineWidth = 1;
            for (let i = 0; i <= 128; i += 16) {
                g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
                g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
            }
            speckle(g, 128, 128, 420, 0.5, '#c08a5c', '#0a0e1a');
        }
        const rcPanelMat = new THREE.MeshStandardMaterial({
            map: asTex(rcSolarCv, 3, 2), roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide,
        });
        const rcSolar = new THREE.Group();
        rcSolar.position.set(6.0, 0, 1.1);
        rcSolar.rotation.y = 2.43;      // panel normal swung round to the sun
        addTarget.add(rcSolar);
        const solAdd = m => { m.castShadow = true; m.receiveShadow = true; rcSolar.add(m); return m; };
        [-1.15, 1.15].forEach(dx => {          // A-frame trestle
            solAdd(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 1.5), rcSteelDk)).position.set(dx, 0.05, 0);
            const rear = solAdd(new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.15, 0.09), rcSteel));
            rear.position.set(dx, 0.6, -0.5); rear.rotation.x = -0.22;
            const fore = solAdd(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.09), rcSteel));
            fore.position.set(dx, 0.27, 0.55); fore.rotation.x = 0.22;
        });
        const rcSolarBank = new THREE.Group();
        rcSolarBank.position.set(0, 0.82, 0);
        rcSolarBank.rotation.x = -0.62;        // canted at the low sun
        rcSolar.add(rcSolarBank);
        const bankAdd = m => { m.castShadow = true; m.receiveShadow = true; rcSolarBank.add(m); return m; };
        bankAdd(new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.07, 1.55), rcSteel));
        [-0.94, 0, 0.94].forEach(px =>
            bankAdd(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 1.42), rcPanelMat)).position.set(px, 0.06, 0));

        // Comms dish, slowly sweeping the sky for Earth
        const rcDishG = new THREE.Group();
        rcDishG.position.set(-1.0, 0, -6.0);
        addTarget.add(rcDishG);
        for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2;
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.2, 6), rcSteel);
            leg.position.set(Math.cos(a) * 0.24, 0.58, Math.sin(a) * 0.24);
            leg.rotation.set(Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24);
            leg.castShadow = true;
            rcDishG.add(leg);
        }
        const rcDishHead = new THREE.Group();
        rcDishHead.position.set(0, 1.24, 0);
        rcDishG.add(rcDishHead);
        const rcDish = new THREE.Mesh(
            new THREE.SphereGeometry(0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.4),
            new THREE.MeshStandardMaterial({ color: 0xd4d0c6, roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide }));
        rcDish.rotation.x = -1.05;
        rcDish.castShadow = true;
        rcDishHead.add(rcDish);
        const rcFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.42, 8), rcSteelDk);
        rcFeed.position.set(0, 0.3, 0.16);
        rcFeed.rotation.x = -1.05;
        rcDishHead.add(rcFeed);

        // Colony flag — limp in the thin air, livelier once there is wind to catch
        const rcFlagCv = mkCanvas(128, 80);
        {
            const g = rcFlagCv.getContext('2d');
            g.fillStyle = '#8c2318'; g.fillRect(0, 0, 128, 80);
            g.fillStyle = '#d8d2c4'; g.fillRect(0, 0, 128, 11);
            g.fillStyle = '#1c2b4a'; g.fillRect(0, 69, 128, 11);
            g.fillStyle = '#e8b44a';
            g.beginPath(); g.arc(30, 40, 12, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#f0ece0';
            g.font = 'bold 15px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
            g.fillText('MARS', 50, 41);
            speckle(g, 128, 80, 260, 0.35, '#c08a5c', '#4a1810');
        }
        const rcFlagGeo = new THREE.PlaneGeometry(0.92, 0.56, 14, 6);
        const rcFlagBase = Float32Array.from(rcFlagGeo.attributes.position.array);
        const rcFlag = new THREE.Mesh(rcFlagGeo, new THREE.MeshStandardMaterial({
            map: new THREE.CanvasTexture(rcFlagCv), roughness: 0.9, side: THREE.DoubleSide,
        }));
        rcFlag.position.set(5.66, 1.5, 3.42);
        rcFlag.castShadow = true;
        addTarget.add(rcFlag);
        box(0.05, 1.95, 0.05, rcSteel, 5.18, 0.97, 3.42);
        box(0.26, 0.06, 0.26, rcSteelDk, 5.18, 0.03, 3.42);

        // Six-wheeled rover, parked beside the excavation approach
        const rcRover = new THREE.Group();
        rcRover.position.set(-6.8, rcH(-6.8, -2.1), -2.1);
        rcRover.rotation.y = 0.9;
        addTarget.add(rcRover);
        const rovAdd = m => { m.castShadow = true; m.receiveShadow = true; rcRover.add(m); return m; };
        rovAdd(new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.3, 0.78), rcPaint)).position.y = 0.46;
        rovAdd(new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.05, 0.66), rcPanelMat)).position.y = 0.63;
        rovAdd(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.6), rcSteelDk)).position.set(-0.4, 0.76, 0);
        rovAdd(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.03), new THREE.MeshStandardMaterial({
            color: 0x7ab0d8, emissive: 0x2a5a80, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.3,
        }))).position.set(-0.4, 0.78, 0.31);
        const rcRovWheels = [];
        [-0.5, 0, 0.5].forEach(dz2 => [-0.46, 0.46].forEach(dx => {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.15, 14), rcSteelDk);
            w.rotation.z = Math.PI / 2;
            w.position.set(dz2, 0.21, dx);
            w.castShadow = true;
            rcRover.add(w);
            rcRovWheels.push(w);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.17, 8), rcSteel);
            hub.rotation.z = Math.PI / 2;
            hub.position.copy(w.position);
            rcRover.add(hub);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), rcSteel);
            arm.position.set(dz2, 0.34, dx * 0.78);
            rcRover.add(arm);
        }));
        rovAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.66, 8), rcSteel)).position.set(0.5, 0.94, 0);
        const rcRovHead = rovAdd(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.24), rcSteelDk));
        rcRovHead.position.set(0.5, 1.32, 0);
        [-0.06, 0.06].forEach(dz2 =>
            rovAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), new THREE.MeshStandardMaterial({
                color: 0x101418, emissive: 0x203040, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.6,
            }))).position.set(0.62, 1.34, dz2));
        rovAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6), rcSteel)).position.set(0.32, 1.1, -0.3);

        // Boot prints and wheel ruts pressed into the dust
        const rcTrackMat = new THREE.MeshBasicMaterial({
            color: 0x5c2f1a, transparent: true, opacity: 0.42, depthWrite: false,
        });
        const rcPrint = (x, z, rot, w, h) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rcTrackMat);
            m.rotation.set(-Math.PI / 2, 0, rot);
            m.position.set(x, 0.016, z);
            addTarget.add(m);
        };
        {   // airlock steps out to the rover
            const ax = Math.cos(RC_AL_A) * (RC_R + 1.5), az = RC_CZ + Math.sin(RC_AL_A) * (RC_R + 1.5);
            for (let i = 0; i < 16; i++) {
                const u = i / 15;
                const px = ax + (-4.7 - ax) * u, pz = az + (4.3 - az) * u;
                const side = (i % 2 ? 0.13 : -0.13);
                rcPrint(px + side * 0.9, pz - side * 0.4, 0.9 + Math.sin(i) * 0.2, 0.1, 0.2);
            }
            for (let i = 0; i < 22; i++) {   // wheel ruts trailing off the pad
                const u = i / 21;
                [-0.46, 0.46].forEach(off => rcPrint(
                    -4.7 - u * 5.2 + off * 0.6, 4.3 + u * 3.0 + off * 0.8, 0.9, 0.13, 0.34));
            }
        }

        // Conduit runs from the plant back into the pod
        cable([[-4.6, 0.18, -2.1], [-3.9, 0.06, -1.6], [-2.9, 0.06, -1.1], [-2.2, 0.14, -0.85]], 0.035);
        cable([[5.5, 0.16, 1.3], [4.6, 0.06, 1.5], [3.4, 0.06, 1.5], [2.6, 0.14, 1.4]], 0.03);
        cable([[3.3, 0.2, -3.9], [2.9, 0.06, -3.1], [2.4, 0.06, -2.2], [2.0, 0.14, -1.6]], 0.026);

        // ── The alien reactor. Dormant basalt until the sliders wake it ──
        const rcPyrG = new THREE.Group();
        rcPyrG.position.set(RC_PYR.x, rcH(RC_PYR.x, RC_PYR.z) - 0.4, RC_PYR.z);
        rcPyrG.rotation.y = 0.5;
        addTarget.add(rcPyrG);
        // Weathered basalt with carved channels running down the faces
        const rcBasaltCv = mkCanvas(256, 256);
        {
            const g = rcBasaltCv.getContext('2d');
            g.fillStyle = '#241a13'; g.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 130; i++) {
                g.fillStyle = ['#302418', '#1b130d', '#3a2c1e', '#150e09'][(Math.random() * 4) | 0];
                g.globalAlpha = 0.35 + Math.random() * 0.4;
                g.beginPath();
                g.ellipse(Math.random() * 256, Math.random() * 256,
                    10 + Math.random() * 38, 6 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
            g.strokeStyle = '#0e0906'; g.lineWidth = 3;
            for (let i = 0; i < 12; i++) {
                const x0 = Math.random() * 256;
                g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + (Math.random() - 0.5) * 36, 256); g.stroke();
            }
            speckle(g, 256, 256, 1100, 0.3, '#4a3826', '#0e0806');
        }
        const rcPyrStone = new THREE.MeshStandardMaterial({
            map: asTex(rcBasaltCv, 3, 1), roughness: 0.94, metalness: 0.08,
        });
        const rcSeamMat = lm(0x140a05, 0xff5a22, 0.4);
        const rcCoreMat = lm(0x2a1008, 0xff7030, 0.5);
        const rcReactorLight = new THREE.PointLight(0xff5a2a, 1.0, 40);
        rcReactorLight.position.set(RC_PYR.x, rcH(RC_PYR.x, RC_PYR.z) + RC_PYR.h, RC_PYR.z);
        addTarget.add(rcReactorLight);
        // Dig site at the foot: braced derricks, floodlights and spoil heaps
        const rcPyrBaseY = rcH(RC_PYR.x, RC_PYR.z);
        for (let i = 0; i < 4; i++) {
            const a = 0.9 + i * 0.5;
            const dx = RC_PYR.x + Math.cos(a) * 7.4, dz = RC_PYR.z + Math.sin(a) * 7.4;
            const der = new THREE.Group();
            der.position.set(dx, rcPyrBaseY, dz);
            der.rotation.y = a;
            addTarget.add(der);
            [-0.34, 0.34].forEach(o => {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.9, 0.11), rcSteelDk);
                leg.position.set(o, 0.95, 0);
                leg.rotation.z = -o * 0.28;
                leg.castShadow = true;
                der.add(leg);
            });
            const xb = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.09, 0.09), rcSteelDk);
            xb.position.y = 1.55;
            der.add(xb);
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.12), lm(0x2a2418, 0xffd88a, 1.3));
            lamp.position.set(0, 1.86, 0.08);
            der.add(lamp);
        }
        for (let i = 0; i < 7; i++) {          // spoil heaps from the excavation
            const a = 2.4 + i * 0.55;
            const hx = RC_PYR.x + Math.cos(a) * (8 + (i % 3)), hz = RC_PYR.z + Math.sin(a) * (8 + (i % 3));
            const hp = new THREE.Mesh(new THREE.ConeGeometry(0.7 + (i % 4) * 0.25, 0.5 + (i % 3) * 0.3, 7), rcRockDark);
            hp.position.set(hx, rcH(hx, hz) + 0.2, hz);
            hp.castShadow = hp.receiveShadow = true;
            addTarget.add(hp);
        }

        // ── Dust: a blowing field plus two devils walking the plain ──
        const RC_DUST_N = 220;
        const rcDustPos = new Float32Array(RC_DUST_N * 3);
        for (let i = 0; i < RC_DUST_N; i++) {
            rcDustPos[i * 3] = (Math.random() - 0.5) * 46;
            rcDustPos[i * 3 + 1] = Math.random() * 5.5;
            rcDustPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
        }
        const rcDustGeo = new THREE.BufferGeometry();
        rcDustGeo.setAttribute('position', new THREE.BufferAttribute(rcDustPos, 3));
        const rcDustMat = new THREE.PointsMaterial({
            color: 0xc07a4a, size: 0.42, map: rcDotTex, transparent: true, opacity: 0.4,
            sizeAttenuation: true, depthWrite: false,
        });
        addTarget.add(new THREE.Points(rcDustGeo, rcDustMat));
        const RC_DEV_N = 420;
        const rcDevilMat = new THREE.PointsMaterial({
            color: 0xba7048, size: 0.3, map: rcDotTex, transparent: true, opacity: 0.35,
            sizeAttenuation: true, depthWrite: false,
        });
        const rcDevils = [[11, -10, 1], [-16, 6, -1]].map(([dx, dz, dir]) => {
            const pos = new Float32Array(RC_DEV_N * 3);
            for (let i = 0; i < RC_DEV_N; i++) {
                const u = Math.pow(Math.random(), 0.7);            // denser at the foot
                const a = Math.random() * Math.PI * 2;
                const rr = (0.2 + u * 1.7) * (0.45 + Math.random() * 0.75);
                pos[i * 3] = Math.cos(a) * rr;
                pos[i * 3 + 1] = u * 7.5;
                pos[i * 3 + 2] = Math.sin(a) * rr;
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            const pts = new THREE.Points(geo, rcDevilMat);
            pts.position.set(dx, 0, dz);
            addTarget.add(pts);
            return { pts, dir, cx: dx, cz: dz, ph: Math.random() * 6 };
        });

        // ── Pod interior ──
        // REKALL sign: housing, glass face, and a neon tube that never quite settles
        const rcSignFaceTex = signCv('REKALL', 512, 128, '#ff3a4a', '#0e0508', 76);
        const rcSignMat = new THREE.MeshStandardMaterial({
            map: rcSignFaceTex, emissiveMap: rcSignFaceTex, emissive: 0xffffff,
            emissiveIntensity: 1.2, roughness: 0.55,
        });
        const rcSignFace = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.68), rcSignMat);
        rcSignFace.position.set(0.25, 2.72, -2.40);
        addTarget.add(rcSignFace);
        const rcSignBox = box(2.85, 0.82, 0.16, rcSteelDk, 0.25, 2.72, -2.51);
        rcSignBox.castShadow = true;
        box(0.05, 0.4, 0.05, rcSteel, -0.65, 3.22, -2.5);
        box(0.05, 0.4, 0.05, rcSteel, 1.15, 3.22, -2.5);
        const rcSignLight = new THREE.PointLight(0xff3a4a, 1.2, 3.6);
        rcSignLight.position.set(0.25, 2.7, -1.9);
        addTarget.add(rcSignLight);

        // Equipment rack: blinking gear, a status screen, cable bundle
        const rcRack = new THREE.Group();
        rcRack.position.set(-2.35, 0, -1.45);
        rcRack.rotation.y = 1.0;
        addTarget.add(rcRack);
        const rackAdd = m => { m.castShadow = true; m.receiveShadow = true; rcRack.add(m); return m; };
        rackAdd(new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.5, 0.46), rcSteelDk)).position.y = 0.75;
        rackAdd(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.5), rcSteel)).position.y = 1.53;
        const rcRackLeds = [];
        for (let u = 0; u < 5; u++) {
            rackAdd(new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 0.03), rcSteel)).position.set(0, 0.28 + u * 0.26, 0.24);
            for (let i = 0; i < 5; i++) {
                const mat = lm(0x0a1408, u % 2 ? 0x30ff70 : 0xffc030, 1.3);
                const led = rackAdd(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), mat));
                led.position.set(-0.3 + i * 0.15, 0.28 + u * 0.26, 0.262);
                rcRackLeds.push({ m: mat, ph: Math.random() * 7, rate: 1.4 + Math.random() * 5 });
            }
        }
        const rcRackScreenCv = mkCanvas(128, 96);
        {
            const g = rcRackScreenCv.getContext('2d');
            g.fillStyle = '#050c10'; g.fillRect(0, 0, 128, 96);
            g.fillStyle = '#1a4a3a'; g.fillRect(0, 0, 128, 14);
            g.fillStyle = '#7ee7b0'; g.font = 'bold 9px monospace'; g.textBaseline = 'middle';
            g.fillText('LIFE SUPPORT', 6, 8);
            const rows = ['O2      21.0%', 'CO2      0.3%', 'PRESS  1013mb', 'TEMP   20.4 C', 'SEAL     GOOD'];
            g.font = '9px monospace';
            rows.forEach((r, i) => {
                g.fillStyle = i === 4 ? '#7ee7b0' : '#a8c8d8';
                g.fillText(r, 8, 28 + i * 13);
            });
        }
        const rcRackScreen = rackAdd(new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3),
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rcRackScreenCv) })));
        rcRackScreen.position.set(0, 1.28, 0.235);

        // Supply crates
        const rcCrateCv = mkCanvas(128, 128);
        {
            const g = rcCrateCv.getContext('2d');
            g.fillStyle = '#7d7264'; g.fillRect(0, 0, 128, 128);
            g.strokeStyle = '#5a5045'; g.lineWidth = 5;
            g.strokeRect(8, 8, 112, 112);
            g.fillStyle = '#3a352e';
            g.font = 'bold 15px Arial, sans-serif'; g.textAlign = 'center';
            g.fillText('RATIONS', 64, 58);
            g.font = 'bold 11px Arial, sans-serif';
            g.fillText('MARS COL. 7', 64, 78);
            speckle(g, 128, 128, 420, 0.4, '#a09484', '#4a4238');
        }
        const rcCrateMat = new THREE.MeshStandardMaterial({ map: asTex(rcCrateCv), roughness: 0.85 });
        [[2.3, -1.75, 0.28, 0.4], [2.3, -1.75, 0.78, 0.25], [1.82, -2.0, 0.24, -0.5]].forEach(([cx, cz, cy, ry]) => {
            const s = cy > 0.3 ? 0.54 : 0.44;
            const cr = box(s, s * 0.92, s, rcCrateMat, cx, cy, cz, 0, ry, 0);
            cr.castShadow = cr.receiveShadow = true;
        });

        // ── The Rekall chair ──
        const rcChairG = new THREE.Group();
        rcChairG.position.set(2.0, 0, 1.05);
        rcChairG.rotation.y = -0.42;
        rcChairG.scale.setScalar(1.3);
        addTarget.add(rcChairG);
        const chAdd = m => { m.castShadow = true; m.receiveShadow = true; rcChairG.add(m); return m; };
        const rcUph   = lm(0x799a99, 0, 0, 0.72, 0.05);
        const rcUphDk = lm(0x334a4b, 0, 0, 0.80, 0.05);
        chAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.07, 20), rcSteelDk)).position.y = 0.035;
        chAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.38, 12), rcSteel)).position.y = 0.25;
        chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.56), rcSteelDk)).position.y = 0.47;
        chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.52), rcUph)).position.y = 0.54;
        [-0.22, 0.22].forEach(dx => chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.5), rcUphDk)).position.set(dx, 0.59, 0));
        const rcBack = chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.74, 0.1), rcSteelDk));
        rcBack.position.set(0, 0.87, -0.31); rcBack.rotation.x = 0.42;
        const rcBackPad = chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.68, 0.07), rcUph));
        rcBackPad.position.set(0, 0.88, -0.25); rcBackPad.rotation.x = 0.42;
        const rcHeadPad = chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.11), rcUph));
        rcHeadPad.position.set(0, 1.23, -0.48); rcHeadPad.rotation.x = 0.42;
        [-0.32, 0.32].forEach(dx => {
            chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.46), rcSteel)).position.set(dx, 0.71, 0.02);
            chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.44), rcUphDk)).position.set(dx, 0.745, 0.02);
            chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), rcSteel)).position.set(dx, 0.60, 0.17);
        });
        const rcFoot = chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.36), rcUph));
        rcFoot.position.set(0, 0.45, 0.44); rcFoot.rotation.x = -0.3;
        chAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 10), rcSteel)).position.set(0, 1.05, -0.8);
        const rcHaloArm = chAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.64, 10), rcSteel));
        rcHaloArm.position.set(0, 1.54, -0.6); rcHaloArm.rotation.x = 1.05;
        const rcHaloG = new THREE.Group();
        rcHaloG.position.set(0, 1.42, -0.44);
        rcHaloG.rotation.x = 0.42;
        rcChairG.add(rcHaloG);
        const rcHaloRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.036, 8, 28), rcSteel);
        rcHaloRing.castShadow = true;
        rcHaloG.add(rcHaloRing);
        const rcEmitters = [];
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const mat = lm(0x101828, 0x4a78ff, 1.2);
            const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mat);
            e.position.set(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.03);
            rcHaloG.add(e);
            rcEmitters.push(mat);
        }
        const rcHaloLight = new THREE.PointLight(0x4a78ff, 0.7, 2.8);
        rcHaloLight.position.set(0, 1.42, -0.44);
        rcChairG.add(rcHaloLight);

        // Rekall console — a live readout of whatever the chair is writing
        const rcConCv = mkCanvas(256, 160);
        const rcConCtx = rcConCv.getContext('2d');
        const rcConTex = new THREE.CanvasTexture(rcConCv);
        let rcConLast = 0;
        const rcConG = new THREE.Group();
        rcConG.position.set(2.55, 0, -0.55);
        rcConG.rotation.y = -0.95;
        addTarget.add(rcConG);
        const conAdd = m => { m.castShadow = true; m.receiveShadow = true; rcConG.add(m); return m; };
        conAdd(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.86, 0.42), rcPaint)).position.y = 0.43;
        conAdd(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.46), rcSteelDk)).position.y = 0.88;
        const rcConHead = conAdd(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 0.08), rcSteelDk));
        rcConHead.position.set(0, 1.1, 0.06); rcConHead.rotation.x = -0.42;
        const rcConScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.34),
            new THREE.MeshBasicMaterial({ map: rcConTex }));
        rcConScreen.position.set(0, 1.104, 0.115);
        rcConScreen.rotation.x = -0.42;
        rcConG.add(rcConScreen);
        for (let i = 0; i < 4; i++) {
            const mat = lm(0x1a1208, i % 2 ? 0xff8020 : 0x30d0ff, 1.1);
            conAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 10), mat))
                .position.set(-0.2 + i * 0.13, 0.9, 0.06);
            rcRackLeds.push({ m: mat, ph: i * 1.7, rate: 2.2 + i });
        }
        const rcConLight = new THREE.PointLight(0x60a0ff, 0.5, 2);
        rcConLight.position.set(2.55, 1.25, -0.35);
        addTarget.add(rcConLight);
        cable([[2.62, 0.95, -0.42], [2.72, 0.6, 0.2], [2.6, 0.3, 0.85], [2.45, 1.05, 1.3]], 0.016);

        // 1990 production-design vocabulary: tiled clinic, analog instruments,
        // exposed services and the neon storefronts of the mining colony.
        const rcTileCv = mkCanvas(512, 512);
        {
            const g = rcTileCv.getContext('2d');
            g.fillStyle = '#788e8c'; g.fillRect(0, 0, 512, 512);
            for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 128) {
                g.fillStyle = ['#bdcbc6', '#b1c2bf', '#c3cfca'][(x / 128 + y / 64) % 3];
                g.fillRect(x + 2, y + 2, 124, 60);
                g.fillStyle = '#dce4da'; g.fillRect(x + 3, y + 3, 123, 2);
                g.fillStyle = '#829a95'; g.fillRect(x + 3, y + 59, 123, 3);
            }
            speckle(g, 512, 512, 2200, 0.16, '#ffffff', '#526d69');
        }
        const rcTile = new THREE.MeshStandardMaterial({ map: asTex(rcTileCv, 2, 1), roughness: 0.48 });
        const rcEnamel = lm(0xaec3bb, 0, 0, 0.44, 0.25);
        const rcBurgundy = lm(0x491d29, 0, 0, 0.65, 0.18);
        const rcTubeWhite = lm(0xcce6dc, 0xc0ffe5, 2.1);
        const rcTubePink = lm(0xe94b79, 0xff245c, 2.1);
        const rcTubeCyan = lm(0x82c8c2, 0x2fffd8, 1.8);
        // Low front edges and an open roof preserve sightlines to the desk.
        box(6.3, 0.12, 5.8, rcSteelDk, 0, -0.07, 0.1);
        box(6.3, 3.2, 0.18, rcTile, 0, 1.6, -2.7);
        box(0.18, 2.65, 2.0, rcTile, -3.12, 1.325, -1.8);
        box(6.4, 0.2, 0.42, rcBurgundy, 0, 3.27, -2.6);
        box(6.4, 0.22, 0.24, rcBurgundy, 0, 0.22, -2.57);
        box(6.4, 0.075, 0.24, rcSteel, 0, 1.12, -2.57);
        for (const x of [-2.9, -1.9, -0.9, 1.4, 2.85]) {
            box(0.065, 2.7, 0.09, rcEnamel, x, 1.5, -2.57);
            for (const y of [0.35, 1.18, 2.35]) box(0.10, 0.10, 0.035, rcSteelDk, x, y, -2.51);
        }
        for (const x of [-2.25, 2.25]) {
            box(1.15, 0.11, 0.24, rcSteelDk, x, 2.92, -2.3);
            box(1.02, 0.035, 0.12, rcTubeWhite, x, 2.85, -2.27);
        }
        for (let i = 0; i < 3; i++) {
            cable([[-3.28, 0.2, -1.6], [-3.28, 2.8 + i * 0.12, -2.3], [-2.8, 3.5 + i * 0.12, -2.8], [2.9, 3.5 + i * 0.12, -2.8], [3.4, 0.2, -3.4]], 0.045);
        }
        // Canvas labels are diegetic signage, with restrained bloom for legibility.
        const rcPlacard = (title, sub, w, h, x, y, z, ink = '#d4f4e5', bg = '#142c2d') => {
            const cv = mkCanvas(768, 256), g = cv.getContext('2d');
            g.fillStyle = bg; g.fillRect(0, 0, 768, 256);
            g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(12, 12, 744, 232);
            g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.font = 'bold 68px Arial'; g.fillText(title, 384, 101, 704);
            g.font = '24px monospace'; g.fillText(sub, 384, 188, 704);
            const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
            const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.6 });
            box(w + 0.1, h + 0.1, 0.08, rcSteelDk, x, y, z - 0.045);
            const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            face.position.set(x, y, z); addTarget.add(face); return face;
        };
        rcPlacard('REKALL, INC.', 'MEMORY IMPLANTATION / SUITE 04', 1.35, 0.45, -2.1, 2.3, -2.55);
        rcPlacard('MARS', 'BLUE SKY ON MARS / VACATION PACKAGE', 1.2, 0.48, 2.15, 2.38, -2.55, '#ffddb0', '#713242');
        rcPlacard('TOTAL RECALL', '2084 / VENUSVILLE / MARS COLONY', 2.3, 0.55, 0.1, 0.48, 3.2, '#eef0db', '#273c3b');
        // A travel-agency lightbox: the two moons above a red Martian canyon.
        const rcTravelCv = mkCanvas(256, 384);
        {
            const g = rcTravelCv.getContext('2d');
            const sky = g.createLinearGradient(0, 0, 0, 384);
            sky.addColorStop(0, '#233a4d'); sky.addColorStop(0.6, '#e48b78'); sky.addColorStop(1, '#b43833');
            g.fillStyle = sky; g.fillRect(0, 0, 256, 384);
            g.fillStyle = '#f6c8ae'; g.beginPath(); g.arc(170, 100, 35, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#b5ccc7'; g.beginPath(); g.arc(105, 61, 12, 0, Math.PI * 2); g.fill();
            for (let layer = 0; layer < 4; layer++) {
                g.fillStyle = ['#b45558', '#974550', '#673a49', '#302b3e'][layer];
                g.beginPath(); g.moveTo(0, 384);
                for (let x = 0; x <= 256; x += 16) g.lineTo(x, 180 + layer * 37 + Math.sin(x * 0.045 + layer) * 28);
                g.lineTo(256, 384); g.fill();
            }
            g.fillStyle = '#ffecd0'; g.textAlign = 'center'; g.font = 'bold 36px Arial'; g.fillText('MARS', 128, 44);
            g.font = '12px monospace'; g.fillText('A MEMORY OF A LIFETIME', 128, 354);
        }
        const rcTravelTex = new THREE.CanvasTexture(rcTravelCv); rcTravelTex.colorSpace = THREE.SRGBColorSpace;
        box(0.82, 1.2, 0.06, rcBurgundy, -1.14, 1.9, -2.54);
        const rcTravel = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.08), new THREE.MeshBasicMaterial({ map: rcTravelTex }));
        rcTravel.position.set(-1.14, 1.9, -2.5); addTarget.add(rcTravel);
        // CRT diagnostics, patch bays, drawers and ventilation louvers.
        box(1.08, 0.85, 0.48, rcEnamel, 0.6, 0.45, -2.16);
        for (let i = 0; i < 3; i++) {
            box(0.95, 0.2, 0.035, rcPaint, 0.6, 0.2 + i * 0.25, -1.9);
            box(0.3, 0.025, 0.055, rcSteelDk, 0.6, 0.25 + i * 0.25, -1.86);
        }
        for (let i = 0; i < 2; i++) {
            box(0.5, 0.43, 0.36, rcEnamel, 0.32 + i * 0.57, 1.15, -2.14);
            const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.29), new THREE.MeshBasicMaterial({ map: rcConTex }));
            screen.position.set(0.32 + i * 0.57, 1.17, -1.951); addTarget.add(screen);
            for (let k = 0; k < 3; k++) box(0.035, 0.025, 0.025, rcTubeCyan, 0.17 + i * 0.57 + k * 0.1, 0.97, -1.95);
        }
        for (let i = 0; i < 10; i++) box(0.42, 0.025, 0.08, rcSteelDk, 2.25, 1.42 + i * 0.065, -2.54);
        // Chair upholstery seams, restraint straps, hydraulics and electrode cups.
        for (let i = 0; i < 6; i++) {
            const stitch = chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.008, 0.012), rcUphDk));
            stitch.position.set(0, 0.64 + i * 0.095, -0.12 - i * 0.041); stitch.rotation.x = 0.42;
        }
        for (const side of [-1, 1]) {
            chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.10), rcSteelDk)).position.set(side * 0.32, 0.78, 0.13);
            chAdd(new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.014, 0.07), rcSteel)).position.set(side * 0.32, 0.80, 0.13);
            const piston = chAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.48, 12), rcSteel));
            piston.position.set(side * 0.22, 0.3, 0.23); piston.rotation.x = -0.5;
            const cup = chAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.07, 0.07, 20), rcPaint));
            cup.rotation.z = Math.PI / 2; cup.position.set(side * 0.22, 1.25, -0.42);
        }
        // Articulated surgical lamp and its machined reflector.
        box(0.08, 1.9, 0.08, rcSteel, 2.85, 0.95, -0.3);
        box(0.65, 0.07, 0.08, rcSteel, 2.56, 1.92, -0.3, 0, 0, -0.22);
        const rcSurgical = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.29, 0.13, 24), rcPaint);
        rcSurgical.position.set(2.25, 1.95, -0.3); addTarget.add(rcSurgical);
        const rcSurgicalLens = new THREE.Mesh(new THREE.CircleGeometry(0.25, 24), rcTubeWhite);
        rcSurgicalLens.rotation.x = Math.PI / 2; rcSurgicalLens.position.set(2.25, 1.879, -0.3); addTarget.add(rcSurgicalLens);

        // Venusville: a layered street set, with service gantries and ribbed facades.
        const rcColonyG = new THREE.Group();
        recallGroup.add(rcColonyG); addTarget = rcColonyG;
        const rcConcreteCv = mkCanvas(256, 512);
        {
            const g = rcConcreteCv.getContext('2d');
            g.fillStyle = '#8a8880'; g.fillRect(0, 0, 256, 512);
            for (let i = 0; i < 100; i++) {
                const x = Math.random() * 256, y = Math.random() * 512;
                g.fillStyle = 'rgba(34,44,41,0.16)'; g.fillRect(x, y, 1 + Math.random() * 5, 20 + Math.random() * 180);
            }
            g.strokeStyle = '#575e58'; g.lineWidth = 2;
            for (let y = 0; y < 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
            speckle(g, 256, 512, 2300, 0.2, '#d7d5be', '#3c4946');
        }
        const rcColonyConcrete = new THREE.MeshStandardMaterial({ map: asTex(rcConcreteCv, 2, 1), roughness: 0.91, color: 0xa3ada5 });
        const rcColonyTrim = lm(0x3d514e, 0, 0, 0.66, 0.38);
        const rcWindows = [lm(0x476760, 0x8fe9c9, 0.6), lm(0x74544b, 0xffba76, 0.7), rcSteelDk];
        [[4.6, -8.6, 3.3, 4.4], [8.0, -10, 3.2, 6], [11.4, -12, 3.2, 4.8], [14, -13, 2.4, 7.2]].forEach(([x, z, w, h], b) => {
            const base = rcH(x, z);
            box(w, h, 3.2, rcColonyConcrete, x, base + h / 2, z);
            box(w + 0.2, 0.18, 3.4, rcSteelDk, x, base + h, z);
            for (let floor = 0; floor < Math.floor(h); floor++) {
                box(w + 0.12, 0.12, 0.16, rcColonyTrim, x, base + floor + 0.22, z + 1.68);
                for (let win = 0; win < 3; win++) {
                    const wx = x - w * 0.31 + win * w * 0.31, wy = base + floor + 0.64;
                    box(0.64, 0.55, 0.08, rcSteelDk, wx, wy, z + 1.63);
                    box(0.48, 0.38, 0.025, rcWindows[(floor + win + b) % 3], wx, wy, z + 1.681);
                    box(0.025, 0.4, 0.04, rcSteel, wx, wy, z + 1.704);
                }
            }
            for (const side of [-1, 1]) box(0.16, h + 0.15, 0.24, rcColonyTrim, x + side * (w / 2 - 0.18), base + h / 2, z + 1.72);
            box(0.68, 0.65, 0.7, rcSteel, x + 0.5, base + h + 0.33, z);
            for (let vent = 0; vent < 5; vent++) box(0.52, 0.03, 0.04, rcSteelDk, x + 0.5, base + h + 0.15 + vent * 0.09, z + 0.37);
            cable([[x - 0.8, base + h, z], [x - 0.8, base + h + 0.8, z], [x - 0.2, base + h + 0.8, z]], 0.09);
        });
        rcPlacard('VENUSVILLE', 'MARS FEDERAL COLONY / SECTOR 07', 4.8, 0.95, 6.6, 4.0, -6.55, '#b6ffdc', '#193a35');
        rcPlacard('LAST RESORT', 'BAR / ROOMS', 2.5, 0.65, 9.3, 2.55, -7.7, '#ff99b9', '#481d33');
        rcPlacard('OXYGEN', 'FEDERAL SUPPLY / METERED AIR', 2.0, 0.65, 4.3, 1.25, -6.9, '#f6d5a0', '#58352c');
        for (const x of [4.08, 9.12]) {
            box(0.15, 4.4, 0.22, rcSteelDk, x, 2.2, -6.65);
            box(0.035, 3.8, 0.04, rcTubeCyan, x, 2.35, -6.50);
        }
        box(4.4, 0.12, 1.0, rcSteelDk, 7.0, 2.85, -6.6);
        for (let i = 0; i < 12; i++) box(0.045, 0.65, 0.045, rcSteel, 4.95 + i * 0.37, 3.21, -6.05);
        box(4.5, 0.045, 0.045, rcSteel, 7.0, 3.55, -6.05);
        box(2.7, 0.06, 0.08, rcTubePink, 9.3, 2.98, -7.65);
        cable([[3, 4.1, -6.5], [5.6, 3.25, -5.9], [9, 4.45, -6.5]], 0.025);
        for (let rung = 0; rung < 18; rung++) box(0.42, 0.04, 0.05, rcSteel, 10.2, 0.4 + rung * 0.3, -8.3);
        for (const x of [9.98, 10.42]) box(0.05, 5.6, 0.05, rcSteelDk, x, 3, -8.3);
        for (let door = 0; door < 3; door++) {
            const x = 5.5 + door * 1.5;
            box(1.15, 1.85, 0.16, rcSteelDk, x, 0.95, -7.15);
            for (let slat = 0; slat < 14; slat++) box(1.08, 0.075, 0.06, rcColonyTrim, x, 0.15 + slat * 0.12, -7.04);
            box(0.7, 0.045, 0.08, rcTubePink, x, 1.95, -7.0);
        }
        rcColonyG.scale.setScalar(0.78);
        rcColonyG.position.set(-0.9, 0, -3.5);
        addTarget = recallGroup;

        // Johnny Cab: wedge body, glazed canopy, checker belt and robot chauffeur.
        const rcCabG = new THREE.Group();
        rcCabG.position.set(-3.1, 0.12, 4.3); rcCabG.rotation.y = 0.3;
        recallGroup.add(rcCabG); addTarget = rcCabG;
        const rcCabBlue = lm(0x448fa0, 0, 0, 0.36, 0.48);
        const rcCabRubber = lm(0x192323, 0, 0, 0.95);
        const rcCabYellow = lm(0xe4b84b, 0, 0, 0.52, 0.2);
        box(1.35, 0.52, 2.3, rcCabBlue, 0, 0.52, 0);
        box(1.4, 0.12, 2.35, rcCabRubber, 0, 0.29, 0);
        box(1.30, 0.27, 0.73, rcCabBlue, 0, 0.72, 0.8, -0.18);
        box(1.4, 0.13, 0.16, rcSteelDk, 0, 0.37, 1.22);
        box(1.35, 0.12, 0.14, rcSteelDk, 0, 0.4, -1.23);
        box(1.1, 0.12, 0.6, rcUphDk, 0, 0.67, -0.54);
        box(1.1, 0.42, 0.12, rcUphDk, 0, 0.91, -0.86);
        box(1.25, 0.10, 1.52, rcCabBlue, 0, 1.67, -0.22);
        for (const side of [-1, 1]) {
            box(0.06, 0.97, 0.065, rcSteelDk, side * 0.60, 1.18, -0.94);
            box(0.055, 0.99, 0.055, rcSteelDk, side * 0.60, 1.19, 0.47, -0.23);
            box(0.065, 0.95, 0.065, rcSteelDk, side * 0.61, 1.19, -0.26);
            box(0.035, 0.15, 2.16, rcCabYellow, side * 0.687, 0.66, 0);
            for (let i = 0; i < 16; i++) box(0.015, 0.07, 0.12, rcCabRubber, side * 0.711, 0.625 + (i % 2) * 0.075, -1 + i * 0.13);
            box(0.04, 0.035, 0.19, rcSteelDk, side * 0.71, 0.82, -0.51);
            box(0.17, 0.08, 0.1, rcCabBlue, side * 0.78, 1.0, 0.45);
            box(0.25, 0.14, 0.035, rcTubeWhite, side * 0.45, 0.64, 1.178);
            box(0.20, 0.10, 0.03, rcTubePink, side * 0.47, 0.57, -1.169);
            for (const z of [-0.76, 0.72]) {
                const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.15, 24), rcCabRubber);
                wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 0.67, 0.3, z); rcCabG.add(wheel);
                const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 12), rcSteel);
                hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); rcCabG.add(hub);
            }
        }
        const rcCabGlass = new THREE.MeshStandardMaterial({ color: 0xb7e1de, transparent: true, opacity: 0.16, roughness: 0.2, metalness: 0.25, side: THREE.DoubleSide, depthWrite: false });
        const rcWindshield = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.83), rcCabGlass);
        rcWindshield.position.set(0, 1.21, 0.485); rcWindshield.rotation.x = -0.23; rcCabG.add(rcWindshield);
        rcPlacard('JOHNNY CAB', 'AUTOMATED TAXI', 1.0, 0.28, 0, 1.85, -0.14, '#292e2b', '#e4c659');
        box(1.0, 0.14, 0.25, rcSteelDk, 0, 0.93, 0.38);
        const rcJohnny = new THREE.Group(); rcJohnny.position.set(-0.28, 0.84, 0.03); rcCabG.add(rcJohnny);
        const rcSkin = lm(0xcda27f, 0, 0, 0.86);
        const rcUniform = lm(0x648eac, 0, 0, 0.84);
        const rcFacePart = (geo, mat, x, y, z) => {
            const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); rcJohnny.add(m); return m;
        };
        rcFacePart(new THREE.CylinderGeometry(0.12, 0.17, 0.3, 10), rcUniform, 0, 0, 0);
        rcFacePart(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 10), rcSteel, 0, 0.19, 0);
        const rcJohnnyHead = rcFacePart(new THREE.SphereGeometry(0.12, 16, 12), rcSkin, 0, 0.34, 0);
        rcJohnnyHead.scale.set(0.85, 1.2, 0.9);
        rcFacePart(new THREE.BoxGeometry(0.035, 0.054, 0.046), rcSkin, 0, 0.34, 0.10);
        for (const side of [-1, 1]) {
            rcFacePart(new THREE.SphereGeometry(0.026, 8, 6), rcSkin, side * 0.11, 0.34, 0);
            rcFacePart(new THREE.SphereGeometry(0.012, 8, 6), rcSteelDk, side * 0.043, 0.37, 0.09);
        }
        rcFacePart(new THREE.BoxGeometry(0.067, 0.017, 0.014), rcPaint, 0, 0.288, 0.091);
        rcFacePart(new THREE.CylinderGeometry(0.12, 0.13, 0.065, 16), rcUniform, 0, 0.477, 0);
        rcFacePart(new THREE.BoxGeometry(0.19, 0.025, 0.10), rcUniform, 0, 0.458, 0.092);
        const rcSteering = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 6, 20), rcCabRubber);
        rcSteering.position.set(-0.28, 1.02, 0.28); rcSteering.rotation.x = -0.65; rcCabG.add(rcSteering);
        addTarget = recallGroup;
        // Inset paving and lane studs connect the vignettes into a colony street.
        box(9, 0.045, 2.5, rcColonyConcrete, -0.8, 0.03, 4.5);
        for (let i = 0; i < 16; i++) {
            box(0.022, 0.012, 2.5, rcSteelDk, -5.2 + i * 0.56, 0.057, 4.5);
            if (i % 2 === 0) box(0.22, 0.016, 0.07, rcCabYellow, -5.2 + i * 0.56, 0.06, 5.4);
        }

        // The excavated alien machine: massive fluted pistons over an ice basin.
        // Retain the reactive materials so the reactor control still wakes it.
        rcPyrG.scale.setScalar(0.78);
        const rcAlienMetal = lm(0x536763, 0, 0, 0.6, 0.55);
        const rcAlienDark = lm(0x243832, 0, 0, 0.82, 0.4);
        const rcIce = lm(0x96b8ac, 0x41695e, 0.3, 0.4, 0.18);
        const rcAlienAdd = (geo, mat, x, y, z) => {
            const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, z);
            mesh.castShadow = mesh.receiveShadow = true; rcPyrG.add(mesh); return mesh;
        };
        rcAlienAdd(new THREE.CylinderGeometry(6, 6.8, 0.7, 48), rcPyrStone, 0, 0.1, 0);
        rcAlienAdd(new THREE.CylinderGeometry(5.5, 5.5, 0.2, 48), rcIce, 0, 0.51, 0);
        const rcPistons = [];
        for (let i = 0; i < 7; i++) {
            const a = i * Math.PI * 2 / 7, px = Math.cos(a) * 4.3, pz = Math.sin(a) * 4.3;
            rcAlienAdd(new THREE.CylinderGeometry(0.9, 1.25, 1.4, 12), rcAlienDark, px, 1, pz);
            rcAlienAdd(new THREE.CylinderGeometry(0.63, 0.76, 6.2, 16), rcAlienMetal, px, 4.6, pz);
            for (let rib = 0; rib < 14; rib++) rcAlienAdd(new THREE.CylinderGeometry(0.83, 0.83, 0.13, 16), rcAlienDark, px, 1.9 + rib * 0.41, pz);
            const crown = rcAlienAdd(new THREE.CylinderGeometry(1.24, 0.86, 1.1, 12), rcAlienMetal, px, 8.0, pz);
            rcPistons.push({ mesh: crown, y: 8, phase: i * 0.7 });
            rcAlienAdd(new THREE.CylinderGeometry(1.25, 1.25, 0.08, 12), rcSeamMat, px, 8.54, pz);
            for (let flute = 0; flute < 8; flute++) {
                const fa = flute * Math.PI / 4;
                rcAlienAdd(new THREE.BoxGeometry(0.09, 0.65, 0.09), rcAlienDark, px + Math.cos(fa) * 1.08, 8.0, pz + Math.sin(fa) * 1.08);
            }
        }
        rcAlienAdd(new THREE.CylinderGeometry(1.2, 2.1, 3.4, 8), rcAlienDark, 0, 2.0, 0);
        rcAlienAdd(new THREE.CylinderGeometry(1.3, 1.3, 0.14, 24), rcCoreMat, 0, 3.76, 0);
        const rcVaporGeo = new THREE.BufferGeometry();
        const rcVaporPositions = new Float32Array(160 * 3);
        rcVaporGeo.setAttribute('position', new THREE.BufferAttribute(rcVaporPositions, 3));
        rcVaporGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 8);
        const rcVaporMat = new THREE.PointsMaterial({ map: rcDotTex, color: 0xd7f7e6, size: 0.7, transparent: true, opacity: 0.2, depthWrite: false });
        const rcVapor = new THREE.Points(rcVaporGeo, rcVaporMat); rcPyrG.add(rcVapor);
        // A palm-shaped activation plate in the foreground excavation console.
        const rcPalmCv = mkCanvas(256, 256);
        {
            const g = rcPalmCv.getContext('2d'); g.fillStyle = '#192e29'; g.fillRect(0, 0, 256, 256);
            g.strokeStyle = '#6f9c84'; g.lineWidth = 3;
            for (let r = 32; r < 125; r += 19) { g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); }
            g.fillStyle = '#b5d8ae'; g.beginPath(); g.ellipse(128, 151, 37, 43, 0, 0, Math.PI * 2); g.fill();
            g.lineCap = 'round'; g.strokeStyle = '#b5d8ae'; g.lineWidth = 15;
            [[96, 117, 85, 68], [114, 115, 111, 46], [134, 115, 138, 42], [151, 121, 163, 59], [98, 160, 65, 127]].forEach(p => {
                g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.stroke();
            });
        }
        const rcPalmTex = new THREE.CanvasTexture(rcPalmCv); rcPalmTex.colorSpace = THREE.SRGBColorSpace;
        box(0.8, 0.75, 0.62, rcAlienDark, -4.0, 0.35, 0.2);
        const rcPalm = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), new THREE.MeshStandardMaterial({ map: rcPalmTex, emissiveMap: rcPalmTex, emissive: 0x8fffc1, emissiveIntensity: 0.45 }));
        rcPalm.rotation.x = -Math.PI / 2; rcPalm.position.set(-4, 0.735, 0.2); addTarget.add(rcPalm);

        // Clark's spot — a foil thermal blanket over the deck plate
        box(0.6, 0.02, 0.44, lm(0x9a5a28, 0, 0, 0.8, 0.15), BEDX, 0.026, BEDZ);
        box(0.52, 0.014, 0.36, lm(0xd8d8dc, 0, 0, 0.45, 0.7), BEDX, 0.04, BEDZ);

        // ── Sun and colour ramps ──
        const rcSun = new THREE.DirectionalLight(0xffd0a0, 1.4);
        rcSun.castShadow = true;
        rcSun.shadow.mapSize.set(2048, 2048);
        rcSun.shadow.camera.left = -14; rcSun.shadow.camera.right = 14;
        rcSun.shadow.camera.top = 14;   rcSun.shadow.camera.bottom = -14;
        rcSun.shadow.camera.near = 1;   rcSun.shadow.camera.far = 60;
        rcSun.shadow.bias = -0.0012;
        rcSun.position.copy(RC_SUN_DIR).multiplyScalar(22);
        addTarget.add(rcSun);
        addTarget.add(rcSun.target);
        const rcHorizonDusty = new THREE.Color(0xc4763c), rcHorizonClear = new THREE.Color(0xa8c4de);
        const rcSunDusty = new THREE.Color(0xffcf9c), rcSunClear = new THREE.Color(0xfff4e2);
        const rcGrCold = new THREE.Color(0x4a2413), rcGrWarm = new THREE.Color(0x3c4a34);
        const rcBeamHot = new THREE.Color(0xff6a2a), rcBeamCold = new THREE.Color(0x9ad8ff);
        const rcSkyCol = new THREE.Color(), rcBeamCol = new THREE.Color();

        addTarget = huntGroup;

        // ═══════════════════════════════
        //  THE HUNT — Michigan woods, first light. A pack of beagles works
        //  a rabbit trail through the brush; two hunters in blaze orange
        //  walk the line behind them. The desk sits at a tailgate camp.
        //  Time walks dawn frost into late morning. The lantern is the
        //  one hanging off the truck.
        // ═══════════════════════════════

        // Soft radial-gradient point-sprite, used for mist/steam/leaf particles below
        const htDotCv = mkCanvas(64, 64);
        {
            const g = htDotCv.getContext('2d');
            const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            rg.addColorStop(0, 'rgba(255,255,255,1)');
            rg.addColorStop(0.35, 'rgba(255,255,255,0.5)');
            rg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
        }
        const htDotTex = new THREE.CanvasTexture(htDotCv);

        const HT_CLEAR = 6.4;
        const htInClearing = (x, z) => Math.hypot(x, z) < HT_CLEAR;

        // ── Autumn floor: olive duff, dirt patches, leaf flecks ──
        const htgCv = mkCanvas(512, 512), htg = htgCv.getContext('2d');
        htg.fillStyle = '#40533b'; htg.fillRect(0, 0, 512, 512);
        ['#354935', '#586445', '#303f33', '#5a4d38', '#486047'].forEach((c2, i) => {
            htg.fillStyle = c2;
            for (let n = 0; n < 280; n++) {
                htg.globalAlpha = 0.16 + Math.random() * 0.25;
                htg.beginPath();
                htg.ellipse(Math.random() * 512, Math.random() * 512,
                    2 + Math.random() * 9, 1 + Math.random() * 6, Math.random() * Math.PI, 0, Math.PI * 2);
                htg.fill();
            }
        });
        htg.globalAlpha = 1;
        for (let i = 0; i < 90; i++) {
            htg.fillStyle = `rgba(90,68,36,${0.18 + Math.random() * 0.28})`;
            htg.beginPath();
            htg.ellipse(Math.random() * 512, Math.random() * 512, 18 + Math.random() * 40, 10 + Math.random() * 22, Math.random() * 4, 0, Math.PI * 2);
            htg.fill();
        }
        for (let i = 0; i < 900; i++) {
            htg.fillStyle = ['#a46135', '#b88544', '#764a32', '#c0a063', '#596044'][(Math.random() * 5) | 0];
            htg.globalAlpha = 0.25 + Math.random() * 0.35;
            htg.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 2);
        }
        htg.globalAlpha = 1;
        const htgTex = asTex(htgCv, 8, 8);
        const htGround = new THREE.Mesh(new THREE.PlaneGeometry(84, 84),
            new THREE.MeshStandardMaterial({ map: htgTex, roughness: 1 }));
        htGround.rotation.x = -Math.PI / 2;
        htGround.receiveShadow = true;
        addTarget.add(htGround);

        // ── The line the pack works: a long closed loop well outside camp ──
        const HT_PATH = [
            [ 6.7,  4.5], [ 4.0,  7.3], [ 0.3,  8.4], [-4.2,  7.6],
            [-8.7,  4.3], [-11.7, -0.8], [-10.6, -7.5], [-5.4, -11.2],
            [ 1.0, -12.5], [ 7.6, -10.7], [11.6, -5.7], [11.4,  0.5],
        ];
        const htCurve = new THREE.CatmullRomCurve3(
            HT_PATH.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'catmullrom', 0.35);
        const htPathLen = htCurve.getLength();
        const htTrailCv = mkCanvas(256, 256), htTrailPaint = htTrailCv.getContext('2d');
        htTrailPaint.fillStyle = '#8a7350'; htTrailPaint.fillRect(0, 0, 256, 256);
        speckle(htTrailPaint, 256, 256, 3400, 0.28, '#b9a276', '#4e4736');
        for (let i = 0; i < 160; i++) {
            htTrailPaint.fillStyle = i % 3 ? 'rgba(50,48,39,0.20)' : 'rgba(220,203,159,0.22)';
            htTrailPaint.beginPath();
            htTrailPaint.ellipse(Math.random() * 256, Math.random() * 256,
                1 + Math.random() * 4, 0.5 + Math.random() * 2, Math.random() * 3, 0, Math.PI * 2);
            htTrailPaint.fill();
        }
        // Staggered beagle tracks, worn into the trail texture.
        htTrailPaint.fillStyle = 'rgba(55,32,22,.52)';
        for (let i = 0; i < 6; i++) {
            const x = 112 + (i % 2) * 22 + 12 * Math.sin(i), y = 20 + i * 42;
            for (const [dx, dy, r] of [[0, 3, 6], [-7, -2, 2], [-3, -6, 2.5], [3, -6, 2.5], [7, -2, 2]]) {
                htTrailPaint.beginPath();
                htTrailPaint.arc(x + dx, y + dy, r, 0, Math.PI * 2);
                htTrailPaint.fill();
            }
        }
        const htTrailTex = asTex(htTrailCv, 1, 1);
        const htPathN = 160, htPathPos = [], htPathUV = [], htPathCol = [], htPathIdx = [];
        const htEdgeCol = new THREE.Color(0x857257), htMidCol = new THREE.Color(0xc1aa81);
        for (let i = 0; i <= htPathN; i++) {
            const u = i / htPathN, p = htCurve.getPointAt(u % 1), tg = htCurve.getTangentAt(u % 1);
            const width = 0.85 + Math.sin(u * Math.PI * 16) * 0.08;
            [-1, 0, 1].forEach((side, k) => {
                htPathPos.push(p.x - tg.z * side * width, 0.021, p.z + tg.x * side * width);
                htPathUV.push(k / 2, u * 18);
                const col = k === 1 ? htMidCol : htEdgeCol;
                htPathCol.push(col.r, col.g, col.b);
            });
            if (i < htPathN) for (let k = 0; k < 2; k++) {
                const a = i * 3 + k, b = a + 3;
                htPathIdx.push(a, b, a + 1, a + 1, b, b + 1);
            }
        }
        const htTrailGeo = new THREE.BufferGeometry();
        htTrailGeo.setAttribute('position', new THREE.Float32BufferAttribute(htPathPos, 3));
        htTrailGeo.setAttribute('uv', new THREE.Float32BufferAttribute(htPathUV, 2));
        htTrailGeo.setAttribute('color', new THREE.Float32BufferAttribute(htPathCol, 3));
        htTrailGeo.setIndex(htPathIdx);
        htTrailGeo.computeVertexNormals();
        const htTrail = new THREE.Mesh(htTrailGeo, new THREE.MeshStandardMaterial({
            map: htTrailTex, vertexColors: true, roughness: 0.98, side: THREE.DoubleSide,
        }));
        htTrail.receiveShadow = true;
        addTarget.add(htTrail);

        const htPathDist = (x, z) => {
            let best = 99;
            for (let i = 0; i < 36; i++) {
                const p = htCurve.getPointAt(i / 36);
                const d = Math.hypot(p.x - x, p.z - z);
                if (d < best) best = d;
            }
            return best;
        };

        const htTrailDummy = new THREE.Object3D();
        const htPawMarks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 8),
            new THREE.MeshBasicMaterial({ color: 0x4c4134, transparent: true, opacity: 0.55,
                side: THREE.DoubleSide, depthWrite: false }), 52 * 4);
        for (let i = 0; i < 52; i++) {
            const p = htCurve.getPointAt((i + 0.5) / 52), tg = htCurve.getTangentAt((i + 0.5) / 52);
            const nx = -tg.z, nz = tg.x, side = i % 2 ? -0.22 : 0.22;
            [[0, 0, 0.075, 0.052], [-0.06, 0.11, 0.024, 0.025],
                [0, 0.13, 0.025, 0.026], [0.06, 0.11, 0.024, 0.025]].forEach(([across, along, w, h], j) => {
                htTrailDummy.position.set(p.x + nx * (side + across) + tg.x * along,
                    0.027, p.z + nz * (side + across) + tg.z * along);
                htTrailDummy.rotation.set(-Math.PI / 2, 0, Math.atan2(tg.x, tg.z));
                htTrailDummy.scale.set(w, h, 1);
                htTrailDummy.updateMatrix();
                htPawMarks.setMatrixAt(i * 4 + j, htTrailDummy.matrix);
            });
        }
        htPawMarks.instanceMatrix.needsUpdate = true;
        addTarget.add(htPawMarks);

        const htEdgeGrass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.045, 0.29, 3),
            lm(0xffffff, 0, 0, 1), 340);
        const htGrassCols = [0x50623d, 0x718052, 0x7a764a, 0x9a8756];
        for (let i = 0; i < 340; i++) {
            const u = (i + Math.random() * 0.8) / 340;
            const p = htCurve.getPointAt(u), tg = htCurve.getTangentAt(u);
            const side = i % 2 ? 1 : -1, off = side * (1.05 + Math.random() * 1.5);
            const h = 0.17 + Math.random() * 0.26;
            htTrailDummy.position.set(p.x - tg.z * off, h * 0.5, p.z + tg.x * off);
            htTrailDummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
            htTrailDummy.scale.set(0.7 + Math.random(), h / 0.29, 0.7 + Math.random());
            htTrailDummy.updateMatrix();
            htEdgeGrass.setMatrixAt(i, htTrailDummy.matrix);
            htEdgeGrass.setColorAt(i, new THREE.Color(htGrassCols[i % htGrassCols.length]));
        }
        htEdgeGrass.instanceMatrix.needsUpdate = true;
        if (htEdgeGrass.instanceColor) htEdgeGrass.instanceColor.needsUpdate = true;
        addTarget.add(htEdgeGrass);

        // ── Bark + canopy + rock textures for the tree kit ──
        const htBarkCv = mkCanvas(256, 256), htBark2Cv = mkCanvas(256, 256);
        [[htBarkCv, '#382a1c', '#1c130b', '#5a4a30'], [htBark2Cv, '#463420', '#241a10', '#6a5636']].forEach(([cv2, base, dk, lt]) => {
            const g2 = cv2.getContext('2d');
            g2.fillStyle = base; g2.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 50; i++) {
                let x = Math.random() * 256;
                g2.strokeStyle = Math.random() < 0.6 ? dk : lt;
                g2.globalAlpha = 0.22 + Math.random() * 0.4;
                g2.lineWidth = 2.5 + Math.random() * 8;
                g2.beginPath();
                for (let y = -12; y <= 268; y += 13) {
                    x += (Math.random() - 0.5) * 7;
                    y === -12 ? g2.moveTo(x, y) : g2.lineTo(x, y);
                }
                g2.stroke();
            }
            g2.globalAlpha = 1;
            speckle(g2, 256, 256, 1100, 0.16, lt, dk);
            for (let i = 0; i < 5; i++) {
                const mx = Math.random() * 256, my = Math.random() * 256, mr = 6 + Math.random() * 15;
                const gr = g2.createRadialGradient(mx, my, 0, mx, my, mr);
                gr.addColorStop(0, 'rgba(148,168,116,0.4)'); gr.addColorStop(1, 'rgba(148,168,116,0)');
                g2.fillStyle = gr; g2.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
            }
        });
        const htBarkTex = asTex(htBarkCv, 1, 3);
        const htBark2Tex = asTex(htBark2Cv, 1, 3);
        const htCanopyCv = mkCanvas(256, 256), htcp = htCanopyCv.getContext('2d');
        htcp.fillStyle = '#ffffff'; htcp.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 280; i++) {
            htcp.globalAlpha = 0.12 + Math.random() * 0.32;
            htcp.fillStyle = Math.random() < 0.5 ? '#000000' : '#ffffff';
            htcp.beginPath();
            htcp.ellipse(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 9, 2 + Math.random() * 6, Math.random() * Math.PI, 0, Math.PI * 2);
            htcp.fill();
        }
        htcp.globalAlpha = 1;
        const htCanopyTex = asTex(htCanopyCv, 1, 1);
        const htRockCv = mkCanvas(256, 256), htrk = htRockCv.getContext('2d');
        htrk.fillStyle = '#6c6c66'; htrk.fillRect(0, 0, 256, 256);
        speckle(htrk, 256, 256, 2200, 0.22, '#8c8c84', '#3c3c38');
        for (let i = 0; i < 34; i++) {
            htrk.strokeStyle = 'rgba(28,28,26,0.32)'; htrk.lineWidth = 1 + Math.random() * 2.2;
            htrk.beginPath();
            htrk.moveTo(Math.random() * 256, Math.random() * 256);
            htrk.lineTo(Math.random() * 256, Math.random() * 256);
            htrk.stroke();
        }
        const htRockTex = asTex(htRockCv, 1, 1);
        const htRockMat = new THREE.MeshStandardMaterial({ map: htRockTex, roughness: 0.96 });

        // ── Shared tree kit: pines + rusty oaks, lots of them ──
        const htTrunkMat = new THREE.MeshStandardMaterial({ map: htBarkTex, roughness: 0.96 });
        const htOakTrunkMat = new THREE.MeshStandardMaterial({ map: htBark2Tex, roughness: 0.94 });
        const htPineMats = [0x2e4626, 0x365234, 0x243c22].map(c =>
            new THREE.MeshStandardMaterial({ color: c, map: htCanopyTex, roughness: 0.92 }));
        const htOakMats = [0xb45a1c, 0xc87824, 0x8a3a14, 0xd49828].map(c =>
            new THREE.MeshStandardMaterial({ color: c, map: htCanopyTex, roughness: 0.9 }));
        let htTreeSeed = 0x41f3a27;
        const htTreeRand = () => ((htTreeSeed = (1664525 * htTreeSeed + 1013904223) >>> 0) / 4294967296);
        const htTrunkGeo = new THREE.CylinderGeometry(0.07, 0.11, 1, 6);
        const htConeGeos = [
            new THREE.ConeGeometry(0.64, 0.95, 7),
            new THREE.ConeGeometry(0.48, 0.82, 7),
            new THREE.ConeGeometry(0.30, 0.70, 7),
        ];
        const htOakCanopyGeo = new THREE.IcosahedronGeometry(0.55, 0);
        const htPine = (x, z, s) => {
            const tr = new THREE.Mesh(htTrunkGeo, htTrunkMat);
            tr.position.set(x, 0.5 * s, z);
            tr.scale.set(s, s, s);
            tr.castShadow = tr.receiveShadow = true;
            addTarget.add(tr);
            const mat = htPineMats[(htTreeRand() * htPineMats.length) | 0];
            [[0.95, 1.05], [0.82, 1.72], [0.70, 2.28]].forEach(([sc, y], i) => {
                const c = new THREE.Mesh(htConeGeos[i], mat);
                c.position.set(x, y * s, z);
                c.scale.setScalar(s);
                c.castShadow = c.receiveShadow = true;
                addTarget.add(c);
            });
        };
        const htOak = (x, z, s) => {
            const tr = new THREE.Mesh(htTrunkGeo, htOakTrunkMat);
            tr.position.set(x, 0.55 * s, z);
            tr.scale.set(s * 0.85, s * 1.15, s * 0.85);
            tr.castShadow = true;
            addTarget.add(tr);
            for (let k = 0; k < 4; k++) {
                const c = new THREE.Mesh(htOakCanopyGeo, htOakMats[(htTreeRand() * htOakMats.length) | 0]);
                c.position.set(x + (htTreeRand() - 0.5) * 0.55 * s, (1.35 + htTreeRand() * 0.55) * s, z + (htTreeRand() - 0.5) * 0.55 * s);
                c.scale.set(s * (0.7 + htTreeRand() * 0.5), s * (0.55 + htTreeRand() * 0.35), s * (0.7 + htTreeRand() * 0.5));
                c.castShadow = c.receiveShadow = true;
                addTarget.add(c);
            }
        };
        const htPlaceTree = (x, z, pine) => {
            if (htInClearing(x, z) || htPathDist(x, z) < 1.55 ||
                (z > 6 && z < 21 && x > -5 && x < 15)) return false;
            const s = 0.85 + htTreeRand() * 1.35;
            pine ? htPine(x, z, s) : htOak(x, z, s);
            return true;
        };
        // Inner woods
        let htTrees = 0, htGuard = 0;
        while (htTrees < 58 && htGuard < 400) {
            htGuard++;
            const a = htTreeRand() * Math.PI * 2;
            const r = 7.2 + htTreeRand() * 22;
            if (htPlaceTree(Math.sin(a) * r, Math.cos(a) * r, htTreeRand() < 0.55)) htTrees++;
        }
        // Horizon belt — closes the woods so the floor doesn't just end
        for (let i = 0; i < 42; i++) {
            const a = (i / 42) * Math.PI * 2 + htTreeRand() * 0.12;
            const r = 32 + htTreeRand() * 6;
            htPlaceTree(Math.sin(a) * r, Math.cos(a) * r, htTreeRand() < 0.7);
        }

        const htBirchBark = lm(0xd7d6c5, 0, 0, 0.95);
        const htBirchMark = lm(0x515950, 0, 0, 1);
        const htBirchLeaves = [lm(0xbdad60), lm(0xc59148), lm(0x8c9a62)];
        const htBirch = (x, z, s) => {
            const g = new THREE.Group();
            g.position.set(x, 0, z);
            g.scale.setScalar(s);
            addTarget.add(g);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 2.7, 7), htBirchBark);
            trunk.position.y = 1.35;
            trunk.castShadow = trunk.receiveShadow = true;
            g.add(trunk);
            for (let i = 0; i < 8; i++) {
                const mark = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.023, 0.012), htBirchMark);
                mark.position.set((i % 2 ? -1 : 1) * 0.017, 0.38 + i * 0.28, 0.083 - i * 0.003);
                mark.rotation.z = (i % 3 - 1) * 0.16;
                g.add(mark);
            }
            for (let i = 0; i < 4; i++) {
                const a = i * Math.PI * 0.5 + 0.3;
                const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.045, 1.05, 5), htBirchBark);
                branch.position.set(Math.cos(a) * 0.33, 2.05 + (i % 2) * 0.25, Math.sin(a) * 0.33);
                branch.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85);
                branch.castShadow = true;
                g.add(branch);
                for (let j = 0; j < 2; j++) {
                    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), htBirchLeaves[(i + j) % 3]);
                    leaf.position.set(Math.cos(a) * (0.55 + j * 0.25), 2.45 + (i % 2) * 0.22 + j * 0.2,
                        Math.sin(a) * (0.55 + j * 0.25));
                    leaf.scale.set(1.2, 0.55, 0.85);
                    leaf.castShadow = true;
                    g.add(leaf);
                }
            }
        };
        [[-7.0, -8.0, 1.2], [-2.8, -9.6, 1.05], [3.5, -9.2, 1.3],
            [7.5, -12.5, 1.1], [-13.8, 6.0, 1.25]].forEach(([x, z, s]) => {
            if (!htInClearing(x, z) && htPathDist(x, z) > 1.7) htBirch(x, z, s);
        });

        // ── Thickets the pack crashes through ──
        const htBushMat = [lm(0x2a4018), lm(0x3a4e20), lm(0x243818), lm(0x4a3a16)];
        const htBushGeo = new THREE.IcosahedronGeometry(0.22, 0);
        const htBushes = [];
        for (let i = 0; i < 48; i++) {
            const u = (i + Math.random() * 0.6) / 48;
            const p = htCurve.getPointAt(u);
            const tg = htCurve.getTangentAt(u);
            const side = i % 2 ? 1 : -1;
            const off = 1.55 + Math.random() * 1.4;
            const bx = p.x + (-tg.z) * side * off, bz = p.z + tg.x * side * off;
            if (htInClearing(bx, bz)) continue;
            const bush = new THREE.Mesh(htBushGeo, htBushMat[(Math.random() * htBushMat.length) | 0]);
            const s = 0.7 + Math.random() * 0.9;
            bush.position.set(bx, 0.16 * s, bz);
            bush.scale.set(s * (0.9 + Math.random() * 0.4), s * 0.65, s * (0.9 + Math.random() * 0.4));
            bush.castShadow = bush.receiveShadow = true;
            addTarget.add(bush);
            htBushes.push({ m: bush, x: bx, z: bz, s });
        }
        // Extra brush in the mid-woods
        for (let i = 0; i < 22; i++) {
            const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 16;
            const bx = Math.sin(a) * r, bz = Math.cos(a) * r;
            if (htInClearing(bx, bz) || htPathDist(bx, bz) < 1.1) continue;
            const bush = new THREE.Mesh(htBushGeo, htBushMat[(Math.random() * htBushMat.length) | 0]);
            const s = 0.6 + Math.random() * 0.8;
            bush.position.set(bx, 0.15 * s, bz);
            bush.scale.set(s, s * 0.6, s);
            bush.castShadow = true;
            addTarget.add(bush);
            htBushes.push({ m: bush, x: bx, z: bz, s });
        }

        // ── Stumps, rocks, a couple of fallen oaks ──
        for (let i = 0; i < 9; i++) {
            const a = Math.random() * Math.PI * 2, r = 7.5 + Math.random() * 14;
            const x = Math.sin(a) * r, z = Math.cos(a) * r;
            if (htInClearing(x, z) || htPathDist(x, z) < 1.2) continue;
            const s = 0.12 + Math.random() * 0.22;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), htRockMat);
            rock.position.set(x, s * 0.5, z);
            rock.rotation.set(Math.random(), Math.random(), Math.random());
            rock.castShadow = rock.receiveShadow = true;
            addTarget.add(rock);
        }
        [[11.2, -6.4, 1.1], [-13.5, 5.8, 0.7]].forEach(([lx, lz, ly]) => {
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.4, 8), htOakTrunkMat);
            log.rotation.z = Math.PI / 2; log.rotation.y = ly;
            log.position.set(lx, 0.14, lz);
            log.castShadow = log.receiveShadow = true;
            addTarget.add(log);
            // a shelf fungus or two on the bark
            for (let f = 0; f < 2; f++) {
                const fung = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 8, 1, false, 0, Math.PI),
                    lm(0xc8a868, 0, 0, 0.85));
                fung.rotation.x = Math.PI / 2;
                fung.rotation.z = Math.random() * Math.PI * 2;
                fung.position.set(lx + (Math.random() - 0.5) * 0.8, 0.17, lz + (Math.random() - 0.5) * 0.15);
                fung.castShadow = true;
                addTarget.add(fung);
            }
        });

        // Grass tufts in the clearing
        for (let i = 0; i < 40; i++) {
            const a = Math.random() * Math.PI * 2, r = 1.1 + Math.random() * 5.0;
            box(0.018, 0.06 + Math.random() * 0.07, 0.018, htPineMats[(Math.random() * 3) | 0],
                Math.sin(a) * r, 0.04, Math.cos(a) * r, (Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5);
        }

        // ── Fallen-leaf litter: flat cutout quads scattered near camp for foreground depth ──
        const htLeafCutCv = mkCanvas(64, 64), hlc = htLeafCutCv.getContext('2d');
        hlc.clearRect(0, 0, 64, 64);
        hlc.fillStyle = '#f4eee0';
        hlc.beginPath();
        hlc.moveTo(32, 4); hlc.bezierCurveTo(58, 14, 58, 48, 32, 60);
        hlc.bezierCurveTo(6, 48, 6, 14, 32, 4);
        hlc.fill();
        hlc.strokeStyle = 'rgba(85,76,58,0.52)'; hlc.lineWidth = 1.4;
        hlc.beginPath(); hlc.moveTo(32, 8); hlc.lineTo(32, 56); hlc.stroke();
        for (let v = 1; v < 6; v++) {
            hlc.beginPath();
            hlc.moveTo(32, 10 + v * 7);
            hlc.lineTo(32 + 12 - v, 16 + v * 7);
            hlc.moveTo(32, 10 + v * 7);
            hlc.lineTo(32 - 12 + v, 16 + v * 7);
            hlc.stroke();
        }
        const htLeafCutTex = new THREE.CanvasTexture(htLeafCutCv);
        htLeafCutTex.colorSpace = THREE.SRGBColorSpace;
        const htLitterCols = [0xb17537, 0x995a35, 0xc19b56, 0x725b38, 0x827d4d];
        const htLitter = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
            new THREE.MeshStandardMaterial({ map: htLeafCutTex, color: 0xffffff, roughness: 1,
                transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, depthWrite: false }), 640);
        let htLitterCount = 0;
        for (let i = 0; i < 640; i++) {
            let lx, lz;
            if (i < 360) {
                const p = htCurve.getPointAt((i + Math.random()) / 360);
                const tg = htCurve.getTangentAt((i + Math.random()) / 360);
                const off = (i % 2 ? 1 : -1) * (0.85 + Math.random() * 2.8);
                lx = p.x - tg.z * off; lz = p.z + tg.x * off;
            } else {
                const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 18;
                lx = Math.sin(a) * r; lz = Math.cos(a) * r;
                if (htPathDist(lx, lz) < 0.7) continue;
            }
            const s = 0.08 + Math.random() * 0.13;
            htTrailDummy.position.set(lx, 0.029 + Math.random() * 0.004, lz);
            htTrailDummy.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
            htTrailDummy.scale.set(s, s * (0.8 + Math.random() * 0.5), 1);
            htTrailDummy.updateMatrix();
            htLitter.setMatrixAt(htLitterCount, htTrailDummy.matrix);
            htLitter.setColorAt(htLitterCount++, new THREE.Color(htLitterCols[i % htLitterCols.length]));
        }
        htLitter.count = htLitterCount;
        htLitter.instanceMatrix.needsUpdate = true;
        if (htLitter.instanceColor) htLitter.instanceColor.needsUpdate = true;
        addTarget.add(htLitter);

        // ── Split-rail fence on the far side of camp ──
        const htFenceWood = woodTex('#6a5638', '#4e3e26', '#2a2012', 1);
        const htRailMat = new THREE.MeshStandardMaterial({
            map: asTex(htFenceWood.map, 1, 1), bumpMap: asTex(htFenceWood.bump, 1, 1, false),
            bumpScale: 0.5, roughness: 0.95,
        });
        for (let i = 0; i < 7; i++) {
            const fx = -4.6 + i * 1.45;
            box(0.07, 0.78, 0.07, htRailMat, fx, 0.39, -5.15);
            if (i < 6) {
                box(1.5, 0.045, 0.05, htRailMat, fx + 0.72, 0.58, -5.15, 0, 0, 0.08);
                box(1.5, 0.045, 0.05, htRailMat, fx + 0.72, 0.32, -5.15, 0, 0, -0.06);
            }
        }
        box(0.95, 0.29, 0.06, htRailMat, -3.65, 0.95, -5.14);
        const htCampLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.22),
            new THREE.MeshBasicMaterial({ map: signCv('HUNT CAMP', 384, 112, '#ede8d8', '#435843', 48), fog: false }));
        htCampLabel.position.set(-3.65, 0.95, -5.095);
        addTarget.add(htCampLabel);

        // ── Tailgate camp: faded green pickup, lantern, Clark's plaid ──
        const htTruck = new THREE.Group();
        htTruck.position.set(-3.85, 0, 2.85);
        htTruck.rotation.y = 0.62;
        addTarget.add(htTruck);
        const htAdd = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
            m.castShadow = m.receiveShadow = true;
            parent.add(m);
            return m;
        };
        // Faded, freckled paint: base coat + rust speckle + drip streaks along the rocker panels
        const mkHtPaintTex = (base, dark) => {
            const cv2 = mkCanvas(256, 256), g2 = cv2.getContext('2d');
            g2.fillStyle = base; g2.fillRect(0, 0, 256, 256);
            speckle(g2, 256, 256, 1000, 0.12, dark, base);
            for (let i = 0; i < 70; i++) {
                const rx = Math.random() * 256, ry = Math.random() * 256, rr = 1 + Math.random() * 3;
                g2.fillStyle = `rgba(${150 + ((Math.random() * 40) | 0)},${74 + ((Math.random() * 26) | 0)},${20 + ((Math.random() * 14) | 0)},${0.22 + Math.random() * 0.32})`;
                g2.beginPath(); g2.arc(rx, ry, rr, 0, Math.PI * 2); g2.fill();
            }
            for (let i = 0; i < 12; i++) {
                const rx = Math.random() * 256, ry = 190 + Math.random() * 40;
                g2.strokeStyle = 'rgba(130,64,20,0.28)'; g2.lineWidth = 1 + Math.random() * 2;
                g2.beginPath(); g2.moveTo(rx, ry); g2.lineTo(rx + (Math.random() - 0.5) * 8, ry + 22 + Math.random() * 34); g2.stroke();
            }
            return asTex(cv2, 1, 1);
        };
        const htPaint = new THREE.MeshStandardMaterial({ map: mkHtPaintTex('#3c4c2a', '#28341c'), roughness: 0.68, metalness: 0.18 });
        const htPaintDk = new THREE.MeshStandardMaterial({ map: mkHtPaintTex('#2a361c', '#1a2412'), roughness: 0.75, metalness: 0.1 });
        const htChrome = lm(0x9aa0a4, 0, 0, 0.35, 0.85);
        const htRubber = lm(0x1a1a1c, 0, 0, 0.9);
        htAdd(htTruck, 1.55, 0.12, 0.72, htPaintDk, 0.05, 0.42, 0);          // frame
        htAdd(htTruck, 0.85, 0.38, 0.78, htPaint, -0.42, 0.68, 0);           // cab
        htAdd(htTruck, 0.78, 0.28, 0.74, lm(0x1a2830, 0x223040, 0.25, 0.35), -0.40, 0.92, 0); // glass
        htAdd(htTruck, 1.05, 0.32, 0.76, htPaint, 0.52, 0.62, 0);            // bed walls
        htAdd(htTruck, 0.92, 0.04, 0.68, htPaintDk, 0.52, 0.48, 0);          // bed floor
        const htGate = htAdd(htTruck, 0.04, 0.28, 0.72, htPaint, 1.06, 0.42, 0, 0, 0);
        htGate.rotation.z = 1.15; htGate.position.set(1.18, 0.28, 0);         // tailgate down
        htAdd(htTruck, 0.22, 0.10, 0.78, htPaint, -0.92, 0.58, 0);            // nose
        [-1, 1].forEach(side => {
            htAdd(htTruck, 1.4, 0.035, 0.018, htChrome, 0.1, 0.52, side * 0.39);
            htAdd(htTruck, 0.085, 0.1, 0.028, lm(0x942c22, 0xe4482c, 0.55), 1.05, 0.65, side * 0.35);
            htAdd(htTruck, 0.11, 0.055, 0.11, htChrome, -0.77, 0.96, side * 0.46);
        });
        htAdd(htTruck, 0.03, 0.22, 0.54, htChrome, -1.045, 0.59, 0);
        htAdd(htTruck, 0.10, 0.045, 0.80, htChrome, -1.08, 0.38, 0);
        htAdd(htTruck, 0.025, 0.20, 0.70, htPaintDk, -0.1, 0.94, 0);
        [[-0.55, -0.42], [-0.55, 0.42], [0.62, -0.42], [0.62, 0.42]].forEach(([wx, wz]) => {
            const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 10), htRubber);
            wh.rotation.x = Math.PI / 2;
            wh.position.set(wx, 0.18, wz);
            wh.castShadow = true;
            htTruck.add(wh);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.13, 8), htChrome);
            hub.rotation.x = Math.PI / 2;
            hub.position.set(wx, 0.18, wz);
            htTruck.add(hub);
        });
        // ── A pair of wooden dog boxes strapped in the bed — the pack rides in these ──
        const htBoxWood = woodTex('#8a6a3c', '#6a4e28', '#3a2814', 1);
        const htDogBoxMat = new THREE.MeshStandardMaterial({
            map: asTex(htBoxWood.map, 1, 1), bumpMap: asTex(htBoxWood.bump, 1, 1, false), bumpScale: 0.35, roughness: 0.88,
        });
        const htWireMat = lm(0x2a2a28, 0, 0, 0.5, 0.55);
        const htStrawMat = lm(0xd8c068, 0, 0, 0.95);
        const mkDogBox = (dz) => {
            const bx = new THREE.Group();
            bx.position.set(0.60, 0.50, dz);
            htTruck.add(bx);
            htAdd(bx, 0.32, 0.28, 0.30, htDogBoxMat, 0, 0.14, 0);          // body
            htAdd(bx, 0.34, 0.03, 0.32, htDogBoxMat, 0, 0.295, 0);         // lid
            htAdd(bx, 0.02, 0.22, 0.22, htWireMat, 0.17, 0.14, 0);         // wire door
            htAdd(bx, 0.021, 0.045, 0.20, htStrawMat, 0.171, 0.045, 0);    // straw at the door base
            for (let h = 0; h < 3; h++) htAdd(bx, 0.32, 0.016, 0.016, lm(0x1a140a), 0, 0.09 + h * 0.06, -0.151);
            return bx;
        };
        mkDogBox(-0.19); mkDogBox(0.19);
        // ratchet straps holding the boxes down
        [-0.19, 0.19].forEach(dz => {
            htAdd(htTruck, 0.03, 0.02, 0.36, lm(0xd4a028, 0, 0, 0.7), 0.60, 0.66, dz, 0, 0);
        });

        // headlights + a blaze-orange cap on the dash
        htAdd(htTruck, 0.06, 0.06, 0.10, lm(0xeee8c8, 0xffe8a0, 0.55), -0.98, 0.58, 0.26);
        htAdd(htTruck, 0.06, 0.06, 0.10, lm(0xeee8c8, 0xffe8a0, 0.55), -0.98, 0.58, -0.26);
        htAdd(htTruck, 0.10, 0.05, 0.10, lm(0xff6a12), -0.55, 0.90, 0.12);
        htAdd(htTruck, 0.07, 0.06, 0.07, lm(0xff6a12), -0.55, 0.95, 0.12);
        // cooler + thermos + percolator on the open tailgate
        htAdd(htTruck, 0.22, 0.16, 0.28, lm(0xc8c0a4), 0.95, 0.58, -0.12);
        const htThermos = htAdd(htTruck, 0.07, 0.16, 0.07, lm(0x6a2020), 1.08, 0.60, 0.18);
        htAdd(htTruck, 0.05, 0.03, 0.05, lm(0xc8c0b0), 1.08, 0.69, 0.18);
        htAdd(htTruck, 0.09, 0.13, 0.09, lm(0x9a9a96, 0, 0, 0.35, 0.75), 0.85, 0.585, -0.30);
        htAdd(htTruck, 0.03, 0.06, 0.03, lm(0x2a2a28), 0.85, 0.685, -0.30);

        // a padded gun case leaning against the tailgate
        const htCase = htAdd(htTruck, 0.15, 0.86, 0.07, lm(0x2a3822, 0, 0, 0.85), 1.24, 0.45, -0.32);
        htCase.rotation.z = 0.15;
        htAdd(htTruck, 0.15, 0.04, 0.07, lm(0x18201a), 1.235, 0.02, -0.30, 0, 0);
        for (const zip of [0.08, -0.08]) htAdd(htTruck, 0.15, 0.012, 0.008, lm(0x605840, 0, 0, 0.6), 1.24, 0.45 + zip * 4, -0.32);
        // lantern hanging off the mirror / A-pillar
        const htLantern = new THREE.Group();
        htLantern.position.set(-0.72, 1.12, 0.42);
        htTruck.add(htLantern);
        htAdd(htLantern, 0.07, 0.10, 0.07, lm(0xc8a040, 0xffaa33, 0.7, 0.4, 0.4), 0, 0, 0);
        htAdd(htLantern, 0.08, 0.02, 0.08, lm(0x2a2a28), 0, 0.06, 0);
        const htLanternLight = new THREE.PointLight(0xffaa55, 0, 7, 1.6);
        htLanternLight.position.set(0, 0, 0);
        htLantern.add(htLanternLight);
        // steam off the thermos
        const HT_STEAM_N = 18;
        const htSteamPos = new Float32Array(HT_STEAM_N * 3);
        const htSteamSeed = [];
        for (let i = 0; i < HT_STEAM_N; i++) htSteamSeed.push(Math.random());
        const htSteamGeo = new THREE.BufferGeometry();
        htSteamGeo.setAttribute('position', new THREE.BufferAttribute(htSteamPos, 3));
        const htSteamMat = new THREE.PointsMaterial({
            color: 0xe8e0d4, map: htDotTex, size: 0.06, transparent: true, opacity: 0.35, depthWrite: false, sizeAttenuation: true,
        });
        const htSteam = new THREE.Points(htSteamGeo, htSteamMat);
        addTarget.add(htSteam);
        const htThermosWorld = new THREE.Vector3();

        // ── Folding camp chair by the fence, waiting on the hunters ──
        const htChair = new THREE.Group();
        htChair.position.set(-2.55, 0, 3.55);
        htChair.rotation.y = -0.4;
        addTarget.add(htChair);
        const htChAdd = (w, h, d, mat, x, y, z, rx = 0, rz = 0) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z); m.rotation.set(rx, 0, rz);
            m.castShadow = m.receiveShadow = true;
            htChair.add(m);
            return m;
        };
        const htChairFrame = lm(0x3a3226, 0, 0, 0.55, 0.35);
        const htChairFab = lm(0x7a2420, 0, 0, 0.88);
        [[-0.18, -0.14, 0.15], [0.18, -0.14, -0.15], [-0.18, 0.14, 0.15], [0.18, 0.14, -0.15]].forEach(([lx, lz, rz]) => {
            htChAdd(0.028, 0.52, 0.028, htChairFrame, lx, 0.26, lz, 0, rz);
        });
        htChAdd(0.42, 0.02, 0.32, htChairFab, 0, 0.46, 0);
        htChAdd(0.42, 0.46, 0.02, htChairFab, 0, 0.70, -0.16, 0.14);
        htChAdd(0.44, 0.03, 0.03, htChairFrame, 0, 0.20, 0);
        htChAdd(0.44, 0.03, 0.03, htChairFrame, 0, 0.20, 0.16);

        // Clark's buffalo-plaid blanket (same BEDX/BEDZ so the nap still works)
        const htPlaidCv = mkCanvas(128, 128), htp = htPlaidCv.getContext('2d');
        htp.fillStyle = '#6a1414'; htp.fillRect(0, 0, 128, 128);
        htp.fillStyle = '#1a1a1c';
        for (let i = 0; i < 128; i += 16) { htp.fillRect(i, 0, 6, 128); htp.fillRect(0, i, 128, 6); }
        htp.fillStyle = '#c8c8c4';
        for (let i = 0; i < 128; i += 16) { htp.fillRect(i + 5, 0, 1, 128); htp.fillRect(0, i + 5, 128, 1); }
        const htPlaid = asTex(htPlaidCv, 2, 2);
        const htBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.03, 0.58),
            new THREE.MeshStandardMaterial({ map: htPlaid, roughness: 0.92 }));
        htBlanket.position.set(BEDX, 0.018, BEDZ);
        htBlanket.rotation.y = 0.2;
        htBlanket.receiveShadow = true;
        addTarget.add(htBlanket);

        // ── Pack beagles ──
        const htDogWhite = lm(0xefe8da, 0, 0, 0.92);
        const htDogTan   = lm(0xac6c36, 0, 0, 0.92);
        const htDogTanLt = lm(0xc08a52, 0, 0, 0.92);
        const htDogBlack = lm(0x221610, 0, 0, 0.9);
        const htDogNose  = lm(0x131110, 0, 0, 0.55);
        const htD = {
            chest: new THREE.BoxGeometry(0.19, 0.175, 0.21),
            rump:  new THREE.BoxGeometry(0.175, 0.155, 0.19),
            flank: new THREE.BoxGeometry(0.20, 0.042, 0.27),
            saddle:new THREE.BoxGeometry(0.196, 0.075, 0.245),
            blaze: new THREE.BoxGeometry(0.14, 0.05, 0.05),
            neck:  new THREE.BoxGeometry(0.125, 0.095, 0.10),
            skull: new THREE.BoxGeometry(0.145, 0.135, 0.15),
            face:  new THREE.BoxGeometry(0.046, 0.137, 0.152),
            muzzle:new THREE.BoxGeometry(0.082, 0.068, 0.115),
            jaw:   new THREE.BoxGeometry(0.06, 0.026, 0.08),
            nose:  new THREE.BoxGeometry(0.04, 0.03, 0.028),
            eye:   new THREE.BoxGeometry(0.021, 0.026, 0.012),
            ear:   new THREE.BoxGeometry(0.034, 0.15, 0.072),
            tBase: new THREE.BoxGeometry(0.03, 0.03, 0.085),
            tMid:  new THREE.BoxGeometry(0.026, 0.026, 0.07),
            tTip:  new THREE.BoxGeometry(0.032, 0.032, 0.05),
            thigh: new THREE.BoxGeometry(0.055, 0.095, 0.085),
            shin:  new THREE.BoxGeometry(0.048, 0.075, 0.052),
            sock:  new THREE.BoxGeometry(0.04, 0.06, 0.044),
            paw:   new THREE.BoxGeometry(0.048, 0.028, 0.062),
            col:   new THREE.BoxGeometry(0.15, 0.036, 0.12),
        };
        const htMesh = (parent, geo, mat, x, y, z, rx = 0) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, y, z); m.rotation.x = rx;
            m.castShadow = m.receiveShadow = true;
            parent.add(m);
            return m;
        };
        const mkHuntBeagle = (collarHex, scale, lemon) => {
            const g = new THREE.Group();
            g.scale.setScalar(scale);
            const saddleMat = lemon ? htDogTan : htDogBlack;
            const body = new THREE.Group();
            g.add(body);
            htMesh(body, htD.chest, htDogWhite, 0, 0.165, 0.085);
            htMesh(body, htD.rump,  htDogWhite, 0, 0.175, -0.10);
            htMesh(body, htD.flank, htDogTan,   0, 0.215, -0.035);
            htMesh(body, htD.saddle,saddleMat,  0, 0.252, -0.045);
            htMesh(body, htD.blaze, htDogWhite, 0, 0.13, 0.20);
            htMesh(body, htD.neck,  htDogTan,   0, 0.235, 0.155);
            const collar = lm(collarHex, 0, 0, 0.7);
            htMesh(g, htD.col, collar, 0, 0.203, 0.158);
            const head = new THREE.Group();
            head.position.set(0, 0.21, 0.19);
            g.add(head);
            htMesh(head, htD.skull, htDogTan,   0, 0.02, 0.03);
            htMesh(head, htD.face,  htDogWhite, 0, 0.021, 0.032);
            htMesh(head, htD.muzzle,htDogWhite, 0, -0.025, 0.148);
            htMesh(head, htD.jaw,   htDogWhite, 0, -0.068, 0.135);
            htMesh(head, htD.nose,  htDogNose,  0, -0.004, 0.208);
            htMesh(head, htD.eye,   htDogBlack, -0.044, 0.042, 0.106);
            htMesh(head, htD.eye,   htDogBlack,  0.044, 0.042, 0.106);
            const mkEar = side => {
                const eg = new THREE.Group();
                eg.position.set(side * 0.083, 0.055, 0.03);
                head.add(eg);
                htMesh(eg, htD.ear, htDogTan, 0, -0.075, 0.008, 0.12);
                return eg;
            };
            const earL = mkEar(-1), earR = mkEar(1);
            const tail = new THREE.Group();
            tail.position.set(0, 0.245, -0.195);
            tail.rotation.x = -0.55;
            g.add(tail);
            htMesh(tail, htD.tBase, lemon ? htDogTan : htDogBlack, 0, 0, -0.035);
            htMesh(tail, htD.tMid,  htDogTan,   0, 0, -0.10);
            htMesh(tail, htD.tTip,  htDogWhite, 0, 0, -0.155);
            const mkLeg = (x, z, hind) => {
                const lg = new THREE.Group();
                lg.position.set(x, 0.115, z);
                g.add(lg);
                if (hind) htMesh(lg, htD.thigh, htDogTan, 0, -0.02, -0.008);
                htMesh(lg, htD.shin, hind ? htDogTan : htDogWhite, 0, -0.038, 0);
                htMesh(lg, htD.sock, htDogWhite, 0, -0.095, 0);
                htMesh(lg, htD.paw,  htDogWhite, 0, -0.128, 0.009);
                return lg;
            };
            addTarget.add(g);
            return {
                g, body, head, earL, earR, tail,
                legs: [mkLeg(-0.062, 0.122, false), mkLeg(0.062, 0.122, false),
                       mkLeg(-0.060, -0.115, true),  mkLeg(0.060, -0.115, true)],
            };
        };
        const HT_COLLARS = [0xc4281c, 0x1c4cc4, 0x2a8a28, 0xe0b018, 0xff6a12, 0x6a28a0, 0xf0ece4];
        const htPack = HT_COLLARS.map((col, i) => {
            const dog = mkHuntBeagle(col, 1.35 + (i % 3) * 0.07, i === 2 || i === 5);
            const u0 = (i * 0.026) % 1;           // staggered along the near side of the line
            return Object.assign(dog, {
                u: u0,
                mode: 'running',
                modeUntil: 2 + i * 1.4,
                nextSniff: 3 + i * 1.7 + Math.random() * 3,
                burstUntil: 0,
                speed: 1.35 + (i % 4) * 0.12,     // m/s along the trail
                side: (i - 3) * 0.22,             // pack spread off the centerline
            });
        });

        // ── Rabbits: freeze, hop, bolt when the pack is on them ──
        const htRabMats = [lm(0xc8b090, 0, 0, 0.92), lm(0x8a8070, 0, 0, 0.92), lm(0xe8dcc4, 0, 0, 0.92), lm(0x6a5844, 0, 0, 0.92)];
        const htRabWhite = lm(0xf2ece0, 0, 0, 0.9);
        const mkRabbit = (mat) => {
            const g = new THREE.Group();
            const add = (w, h, d, m, x, y, z, rx = 0) => {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
                mesh.position.set(x, y, z); mesh.rotation.x = rx;
                mesh.castShadow = true; g.add(mesh); return mesh;
            };
            add(0.09, 0.07, 0.13, mat, 0, 0.07, 0);
            add(0.07, 0.065, 0.07, mat, 0, 0.10, 0.075);
            const earL = add(0.018, 0.10, 0.016, mat, -0.018, 0.17, 0.07, 0.15);
            const earR = add(0.018, 0.10, 0.016, mat,  0.018, 0.17, 0.07, 0.15);
            add(0.03, 0.03, 0.03, htRabWhite, 0, 0.075, -0.07);
            add(0.014, 0.014, 0.01, htDogBlack, -0.018, 0.115, 0.108);
            add(0.014, 0.014, 0.01, htDogBlack,  0.018, 0.115, 0.108);
            addTarget.add(g);
            return { g, earL, earR };
        };
        const htRabbits = [0, 1, 2, 3].map(i => {
            const bush = htBushes[(i * 7 + 3) % htBushes.length] || { x: 10, z: -8 };
            return Object.assign(mkRabbit(htRabMats[i]), {
                x: bush.x + 0.4, z: bush.z + 0.25,
                facing: Math.random() * Math.PI * 2,
                mode: 'freeze',
                modeUntil: 1.5 + i * 1.2,
                hopPh: Math.random(),
                wp: i,
                boltUntil: 0,
            });
        });

        // ── Two hunters, blaze orange, shotguns, walking the line ──
        const htOrange = lm(0xff6a10);
        const htOrangeDk = lm(0xd4550c);
        const htCamo = lm(0x3a3a28);
        const htSkinH = lm(0xc49a72, 0, 0, 0.65);
        const htBoot = lm(0x2a2014);
        const htWoodG = lm(0x5a3a18, 0, 0, 0.7);
        const htSteel = lm(0x4a4e52, 0, 0, 0.4, 0.8);
        const mkHunter = (taller) => {
            const g = new THREE.Group();
            const sc = taller ? 1.06 : 0.96;
            g.scale.setScalar(sc);
            const add = (parent, w, h, d, m, x, y, z, rx = 0, rz = 0) => {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
                mesh.position.set(x, y, z); mesh.rotation.set(rx, 0, rz);
                mesh.castShadow = true; parent.add(mesh); return mesh;
            };
            const legL = new THREE.Group(); legL.position.set(-0.08, 0.38, 0); g.add(legL);
            const legR = new THREE.Group(); legR.position.set( 0.08, 0.38, 0); g.add(legR);
            add(legL, 0.12, 0.40, 0.13, htCamo, 0, -0.18, 0);
            add(legR, 0.12, 0.40, 0.13, htCamo, 0, -0.18, 0);
            add(legL, 0.13, 0.08, 0.20, htBoot, 0, -0.40, 0.02);
            add(legR, 0.13, 0.08, 0.20, htBoot, 0, -0.40, 0.02);
            add(g, 0.30, 0.22, 0.18, htCamo, 0, 0.68, 0);          // shirt
            add(g, 0.34, 0.28, 0.22, htOrange, 0, 0.86, 0);        // vest
            add(g, 0.32, 0.04, 0.08, htOrangeDk, 0, 0.98, 0.08);   // vest stripe
            const armL = new THREE.Group(); armL.position.set(-0.22, 0.92, 0); g.add(armL);
            const armR = new THREE.Group(); armR.position.set( 0.22, 0.92, 0); g.add(armR);
            add(armL, 0.09, 0.32, 0.09, htCamo, 0, -0.14, 0.04, 0.35);
            add(armR, 0.09, 0.32, 0.09, htCamo, 0, -0.14, 0.02, 0.55);
            add(armL, 0.07, 0.07, 0.07, htSkinH, 0, -0.30, 0.10);
            add(armR, 0.07, 0.07, 0.07, htSkinH, 0, -0.28, 0.12);
            const head = new THREE.Group(); head.position.set(0, 1.12, 0); g.add(head);
            add(head, 0.16, 0.18, 0.16, htSkinH, 0, 0, 0);
            add(head, 0.20, 0.07, 0.20, htOrange, 0, 0.12, 0);     // cap
            add(head, 0.08, 0.025, 0.10, htOrangeDk, 0, 0.09, 0.12); // brim
            if (!taller) add(head, 0.12, 0.04, 0.06, lm(0x4a3420), 0, -0.06, 0.08); // stubble
            // shotgun: broken-down carry, barrel up and across the body
            const gun = new THREE.Group();
            gun.position.set(0.10, 0.72, 0.10);
            gun.rotation.set(-0.15, 0.4, 0.85);
            g.add(gun);
            add(gun, 0.05, 0.05, 0.22, htWoodG, 0, 0, -0.16);
            add(gun, 0.045, 0.055, 0.10, htSteel, 0, 0.01, 0.00);
            add(gun, 0.028, 0.028, 0.42, htSteel, 0, 0.02, 0.24);
            add(gun, 0.022, 0.022, 0.36, htSteel, 0.018, 0.00, 0.22);
            addTarget.add(g);
            return { g, head, armL, armR, legL, legR };
        };
        const htHunters = [true, false].map((taller, i) => Object.assign(mkHunter(taller), {
            u: 0.34 - i * 0.045,
            pausedUntil: 0,
            lookUntil: 0,
            speed: 0.34 + i * 0.03,
        }));

        // ── Dawn mist + a few falling oak leaves ──
        const HT_MIST_N = 90;
        const htMistPos = new Float32Array(HT_MIST_N * 3);
        const htMistSeed = [];
        for (let i = 0; i < HT_MIST_N; i++) {
            const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 22;
            htMistSeed.push(Math.sin(a) * r, 0.2 + Math.random() * 1.4, Math.cos(a) * r, Math.random());
            htMistPos[i * 3] = htMistSeed[i * 4];
            htMistPos[i * 3 + 1] = htMistSeed[i * 4 + 1];
            htMistPos[i * 3 + 2] = htMistSeed[i * 4 + 2];
        }
        const htMistGeo = new THREE.BufferGeometry();
        htMistGeo.setAttribute('position', new THREE.BufferAttribute(htMistPos, 3));
        const htMistMat = new THREE.PointsMaterial({
            color: 0xe4edf0, map: htDotTex, size: 0.42, transparent: true, opacity: 0.075, depthWrite: false, sizeAttenuation: true,
        });
        const htMist = new THREE.Points(htMistGeo, htMistMat);
        addTarget.add(htMist);

        const HT_LEAF_N = 50;
        const htLeafPos = new Float32Array(HT_LEAF_N * 3);
        const htLeafSeed = [];
        for (let i = 0; i < HT_LEAF_N; i++) {
            const a = Math.random() * Math.PI * 2, r = Math.random() * 20;
            htLeafSeed.push(Math.sin(a) * r, Math.random() * 4.5, Math.cos(a) * r, Math.random());
            htLeafPos[i * 3] = htLeafSeed[i * 4];
            htLeafPos[i * 3 + 1] = htLeafSeed[i * 4 + 1];
            htLeafPos[i * 3 + 2] = htLeafSeed[i * 4 + 2];
        }
        const htLeafGeo = new THREE.BufferGeometry();
        htLeafGeo.setAttribute('position', new THREE.BufferAttribute(htLeafPos, 3));
        const htLeafMat = new THREE.PointsMaterial({ color: 0xc86820, map: htDotTex, size: 0.065, transparent: true, opacity: 0.7, depthWrite: false });
        const htLeaves = new THREE.Points(htLeafGeo, htLeafMat);
        addTarget.add(htLeaves);

        // ── Sun shafts breaking through the canopy, thick in the dawn mist ──
        const htShaftCv = mkCanvas(32, 128), hsf = htShaftCv.getContext('2d');
        const htShaftVg = hsf.createLinearGradient(0, 0, 0, 128);
        htShaftVg.addColorStop(0, 'rgba(255,238,196,0.95)');
        htShaftVg.addColorStop(0.55, 'rgba(255,226,172,0.3)');
        htShaftVg.addColorStop(1, 'rgba(255,226,172,0)');
        hsf.fillStyle = htShaftVg; hsf.fillRect(0, 0, 32, 128);
        hsf.globalCompositeOperation = 'destination-in';
        const htShaftHg = hsf.createLinearGradient(0, 0, 32, 0);
        htShaftHg.addColorStop(0, 'rgba(0,0,0,0)'); htShaftHg.addColorStop(0.5, 'rgba(255,255,255,1)'); htShaftHg.addColorStop(1, 'rgba(0,0,0,0)');
        hsf.fillStyle = htShaftHg; hsf.fillRect(0, 0, 32, 128);
        hsf.globalCompositeOperation = 'source-over';
        const htShaftTex = new THREE.CanvasTexture(htShaftCv);
        const htShaftGeo = new THREE.PlaneGeometry(1, 1);
        const HT_SHAFT_DEF = [
            [6.2, -9.4, 9.5, 0.62], [-8.4, -7.2, 8.2, 0.55], [3.0, -13.6, 10.5, 0.72],
            [-4.2, -11.4, 8.8, 0.6], [9.6, -4.6, 7.4, 0.5], [-11.2, -3.4, 8.4, 0.6],
        ];
        const htShafts = HT_SHAFT_DEF.map(([sx, sz, sh, sw]) => {
            const m = new THREE.Mesh(htShaftGeo, new THREE.MeshBasicMaterial({
                map: htShaftTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
            }));
            m.scale.set(sw, sh, 1);
            m.position.set(sx, sh * 0.5, sz);
            m.renderOrder = 2;
            addTarget.add(m);
            return m;
        });

        // ── Lights: low autumn sun, big shadow volume ──
        const htSun = new THREE.DirectionalLight(0xffd8a0, 2.2);
        htSun.castShadow = true;
        htSun.shadow.mapSize.set(2048, 2048);
        htSun.shadow.camera.left = -22; htSun.shadow.camera.right = 22;
        htSun.shadow.camera.top = 22;   htSun.shadow.camera.bottom = -22;
        htSun.shadow.camera.near = 2;   htSun.shadow.camera.far = 60;
        htSun.shadow.bias = -0.0015;
        htSun.shadow.camera.updateProjectionMatrix();
        addTarget.add(htSun);
        addTarget.add(htSun.target);
        const htSunDisc = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20),
            new THREE.MeshBasicMaterial({ color: 0xffe2b0, fog: false, transparent: true, opacity: 0.9 }));
        addTarget.add(htSunDisc);
        const htSkyDawn = new THREE.Color(0x687f9a), htSkyMorn = new THREE.Color(0xb6a1a2), htSkyDay = new THREE.Color(0x9fc5d8);
        const htSunDawn = new THREE.Color(0xff8a40), htSunDay = new THREE.Color(0xfff2d4);
        const htGrDawn = new THREE.Color(0x27352d), htGrDay = new THREE.Color(0x445a3c);
        const htSkyCol = new THREE.Color();
        const htSkyTop = new THREE.Color(), htSkyHorizon = new THREE.Color();
        const htSkyCv = mkCanvas(16, 512), htSkyPaint = htSkyCv.getContext('2d');
        const htSkyTex = new THREE.CanvasTexture(htSkyCv);
        htSkyTex.colorSpace = THREE.SRGBColorSpace;
        const htSkyDome = new THREE.Mesh(new THREE.SphereGeometry(78, 32, 20),
            new THREE.MeshBasicMaterial({ map: htSkyTex, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
        htSkyDome.renderOrder = -10;
        addTarget.add(htSkyDome);
        let htSkyLastTime = -1;
        let htNextBay = 4, htNextChirp = 6;

        addTarget = pastureGroup;

        // ═══════════════════════════════
        //  THE PASTURE — Blade, Frank, Murray, and Tilly.
        //  A board fence behind the desk, late light on the grass.
        //  Click a horse for its name. Click the gate and Clark comes to look.
        // ═══════════════════════════════

        const psGrassCv = mkCanvas(1024, 1024);
        {
            const g = psGrassCv.getContext('2d');
            g.fillStyle = '#5e7a38';
            g.fillRect(0, 0, 1024, 1024);
            for (let i = 0; i < 1400; i++) {
                g.fillStyle = ['#6d8a42', '#547232', '#7e9650', '#4e6830', '#8aa45a'][(Math.random() * 5) | 0];
                g.globalAlpha = 0.22 + Math.random() * 0.4;
                g.beginPath();
                g.ellipse(Math.random() * 1024, Math.random() * 1024, 4 + Math.random() * 22, 3 + Math.random() * 12, Math.random() * 3, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
            for (let i = 0; i < 500; i++) {
                g.fillStyle = Math.random() < 0.75 ? '#e7e2c0' : '#e2c84a';
                g.globalAlpha = 0.45 + Math.random() * 0.4;
                g.beginPath();
                g.arc(Math.random() * 1024, Math.random() * 1024, 1 + Math.random() * 1.5, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
        }
        const psGrassTex = new THREE.CanvasTexture(psGrassCv);
        psGrassTex.colorSpace = THREE.SRGBColorSpace;
        psGrassTex.anisotropy = MAX_ANISO;
        const psGround = new THREE.Mesh(new THREE.PlaneGeometry(52, 52),
            new THREE.MeshStandardMaterial({ map: psGrassTex, roughness: 1 }));
        psGround.rotation.x = -Math.PI / 2;
        psGround.receiveShadow = true;
        addTarget.add(psGround);

        const psDirtCv = mkCanvas(256, 128);
        {
            const g = psDirtCv.getContext('2d');
            g.fillStyle = '#5d7038';
            g.fillRect(0, 0, 256, 128);
            g.fillStyle = '#7a6240';
            g.beginPath();
            g.ellipse(128, 64, 108, 52, 0, 0, Math.PI * 2);
            g.fill();
            for (let i = 0; i < 420; i++) {
                g.fillStyle = Math.random() < 0.45 ? '#6a8a40' : (Math.random() < 0.5 ? '#8a6a42' : '#5c4a30');
                g.globalAlpha = 0.35;
                g.beginPath();
                g.ellipse(Math.random() * 256, Math.random() * 128, 4 + Math.random() * 14, 3 + Math.random() * 8, Math.random(), 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
        }
        const psDirt = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 6.5),
            new THREE.MeshStandardMaterial({ map: asTex(psDirtCv), roughness: 1 }));
        psDirt.rotation.x = -Math.PI / 2;
        psDirt.position.set(-0.5, 0.008, -6.75);
        psDirt.receiveShadow = true;
        addTarget.add(psDirt);
        const psPath = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.4),
            new THREE.MeshStandardMaterial({ color: 0xb09a6a, roughness: 1 }));
        psPath.rotation.x = -Math.PI / 2;
        psPath.position.set(0.15, 0.006, -1.9);
        psPath.receiveShadow = true;
        addTarget.add(psPath);

        // Weathered board fence. The near side has a gate, so Clark can come up to it.
        const psPost = lm(0x6b5640, 0, 0, 0.95);
        const psRail = lm(0xe4dcc8, 0, 0, 0.9);
        const psRailY = [0.42, 0.78, 1.12];
        const psPostAt = (x, z) => box(0.1, 1.28, 0.1, psPost, x, 0.64, z);
        for (let x = -7.2; x <= 6.2; x += 1.7) {
            if (Math.abs(x) < 0.9) continue;
            psPostAt(x, -3.55);
        }
        psPostAt(-7.2, -3.55);
        psPostAt(6.2, -3.55);
        for (let x = -7.2; x <= 6.2; x += 1.7) psPostAt(x, -10);
        for (let z = -10; z <= -3.55; z += 1.7) {
            psPostAt(-7.2, z);
            psPostAt(6.2, z);
        }
        psRailY.forEach(y => {
            box(6.4, 0.055, 0.045, psRail, -3.98, y, -3.55);
            box(5.4, 0.055, 0.045, psRail, 3.48, y, -3.55);
            box(13.5, 0.055, 0.045, psRail, -0.5, y, -10);
            box(0.045, 0.055, 6.5, psRail, -7.2, y, -6.78);
            box(0.045, 0.055, 6.5, psRail, 6.2, y, -6.78);
        });

        const psGate = new THREE.Group();
        psGate.position.set(0, 0, -3.55);
        addTarget.add(psGate);
        const psGateBox = (w, h, d, mat, x, y, z, rz = 0) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z);
            m.rotation.z = rz;
            m.castShadow = m.receiveShadow = true;
            psGate.add(m);
            return m;
        };
        psGateBox(0.1, 1.35, 0.1, psPost, -0.68, 0.67, 0);
        psGateBox(0.1, 1.35, 0.1, psPost, 0.68, 0.67, 0);
        psRailY.forEach(y => psGateBox(1.28, 0.055, 0.05, psRail, 0, y, 0.02));
        psGateBox(1.45, 0.06, 0.05, psPost, 0, 0.62, 0.02, 0.85);
        const psSignCv = mkCanvas(640, 280);
        {
            const g = psSignCv.getContext('2d');
            g.fillStyle = '#f3ead6';
            g.fillRect(0, 0, 640, 280);
            g.strokeStyle = '#6a5438';
            g.lineWidth = 14;
            g.strokeRect(10, 10, 620, 260);
            g.fillStyle = '#3a2c1c';
            g.textAlign = 'center';
            g.font = 'bold 54px sans-serif';
            g.fillText('THE PADDOCK', 320, 88);
            g.font = '32px sans-serif';
            g.fillText('BLADE    ·    FRANK    ·    MURRAY', 320, 162);
            g.font = 'bold 36px sans-serif';
            g.fillText('TILLY', 320, 220);
        }
        const psSign = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.68),
            new THREE.MeshStandardMaterial({ map: asTex(psSignCv), roughness: 0.9 }));
        psSign.position.set(0, 1.62, 0.06);
        psGate.add(psSign);

        // Hay, a trough, and Clark's blanket in the grass by his usual nap spot.
        const psHay = lm(0xc6a24a, 0, 0, 1);
        box(0.7, 0.38, 0.45, psHay, -5.4, 0.22, -8.7);
        box(0.55, 0.32, 0.4, psHay, -4.85, 0.5, -8.85, 0, 0.4, 0.08);
        const psTrough = lm(0x8a9290, 0, 0, 0.4, 0.55);
        box(1.35, 0.28, 0.52, psTrough, 4.5, 0.28, -5.15);
        const psWater = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.36),
            new THREE.MeshStandardMaterial({ color: 0x6a9aa4, roughness: 0.15, metalness: 0.25 }));
        psWater.rotation.x = -Math.PI / 2;
        psWater.position.set(4.5, 0.4, -5.15);
        addTarget.add(psWater);
        box(0.72, 0.025, 0.84, lm(0x3f6a44, 0, 0, 1), BEDX, 0.02, BEDZ);

        const pastureHerd = [];
        const makeEquine = opts => {
            const s = opts.scale;
            const g = new THREE.Group();
            const coat = lm(opts.coat, 0, 0, 0.93);
            const maneMat = lm(opts.mane, 0, 0, 0.96);
            const dark = lm(opts.dark || 0x241810, 0, 0, 0.8);
            const pale = lm(opts.pale || opts.coat, 0, 0, 0.93);
            const hoof = lm(0x2a2218, 0, 0, 0.55);
            const white = lm(0xf4efe6, 0, 0, 0.9);
            const put = (parent, w, h, d, mat, x, y, z) => {
                const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
                m.position.set(x, y, z);
                m.castShadow = m.receiveShadow = true;
                parent.add(m);
                return m;
            };
            const body = new THREE.Group();
            body.position.y = 1.12 * s;
            g.add(body);
            put(body, 0.36 * s, 0.40 * s, 1.08 * s, coat, 0, 0, 0);
            put(body, 0.38 * s, 0.32 * s, 0.36 * s, coat, 0, 0.03 * s, -0.42 * s);
            put(body, 0.32 * s, 0.28 * s, 0.28 * s, coat, 0, -0.04 * s, 0.50 * s);
            const neck = new THREE.Group();
            neck.position.set(0, 0.16 * s, 0.48 * s);
            neck.rotation.x = opts.graze ? 0.42 : -0.62;
            body.add(neck);
            put(neck, 0.15 * s, 0.50 * s, 0.16 * s, coat, 0, 0.24 * s, 0);
            put(neck, 0.055 * s, 0.46 * s, 0.07 * s, maneMat, 0, 0.28 * s, -0.07 * s);
            const head = new THREE.Group();
            head.position.set(0, 0.48 * s, 0.02 * s);
            head.rotation.x = opts.graze ? 0.9 : 0.52;
            neck.add(head);
            put(head, 0.15 * s, 0.18 * s, 0.28 * s, coat, 0, 0.02 * s, 0.08 * s);
            put(head, 0.11 * s, 0.09 * s, 0.18 * s, pale, 0, -0.055 * s, 0.22 * s);
            put(head, 0.09 * s, 0.045 * s, 0.03 * s, dark, 0, -0.06 * s, 0.31 * s);
            const eye = lm(0x140e0c, 0, 0, 0.35);
            put(head, 0.02 * s, 0.028 * s, 0.015 * s, eye, -0.075 * s, 0.04 * s, 0.18 * s);
            put(head, 0.02 * s, 0.028 * s, 0.015 * s, eye, 0.075 * s, 0.04 * s, 0.18 * s);
            if (opts.star) put(head, 0.04 * s, 0.07 * s, 0.012 * s, white, 0, 0.05 * s, 0.215 * s);
            const earH = (opts.donkey ? 0.24 : 0.13) * s;
            const earL = new THREE.Group();
            earL.position.set(-0.045 * s, 0.12 * s, 0);
            head.add(earL);
            put(earL, 0.03 * s, earH, 0.02 * s, coat, 0, earH * 0.5, 0);
            const earR = new THREE.Group();
            earR.position.set(0.045 * s, 0.12 * s, 0);
            head.add(earR);
            put(earR, 0.03 * s, earH, 0.02 * s, coat, 0, earH * 0.5, 0);
            if (opts.donkey) {
                put(body, 0.055 * s, 0.03 * s, 0.72 * s, dark, 0, 0.21 * s, -0.02 * s);
                put(body, 0.40 * s, 0.03 * s, 0.07 * s, dark, 0, 0.20 * s, 0.08 * s);
            }
            const tail = new THREE.Group();
            tail.position.set(0, 0.08 * s, -0.62 * s);
            body.add(tail);
            put(tail, 0.045 * s, 0.46 * s, 0.045 * s, maneMat, 0, -0.2 * s, 0);
            put(tail, 0.03 * s, 0.28 * s, 0.03 * s, maneMat, 0.03 * s, -0.28 * s, 0);
            const legs = [];
            [[-0.11, 0.34], [0.11, 0.34], [-0.12, -0.40], [0.12, -0.40]].forEach(([lx, lz]) => {
                const leg = new THREE.Group();
                leg.position.set(lx * s, -0.18 * s, lz * s);
                body.add(leg);
                put(leg, 0.09 * s, 0.92 * s, 0.09 * s, coat, 0, -0.42 * s, 0);
                if (opts.socks) put(leg, 0.096 * s, 0.18 * s, 0.096 * s, white, 0, -0.72 * s, 0);
                put(leg, 0.10 * s, 0.08 * s, 0.12 * s, hoof, 0, -0.90 * s, 0.02 * s);
                legs.push(leg);
            });
            const tagCv = mkCanvas(256, 64);
            const tg = tagCv.getContext('2d');
            tg.fillStyle = 'rgba(28, 22, 14, 0.72)';
            tg.fillRect(24, 6, 208, 52);
            tg.font = 'bold 40px sans-serif';
            tg.textAlign = 'center';
            tg.fillStyle = '#f6f1e4';
            tg.fillText(opts.name.toUpperCase(), 128, 46);
            const tag = new THREE.Sprite(new THREE.SpriteMaterial({
                map: asTex(tagCv), transparent: true, depthWrite: false,
            }));
            tag.position.set(0, (opts.donkey ? 2.45 : 2.25) * s, 0.15 * s);
            tag.scale.set(1.45, 0.38, 1);
            tag.material.depthTest = false;
            tag.renderOrder = 10;
            tag.visible = false;
            g.add(tag);
            g.position.set(opts.home[0], 0, opts.home[1]);
            g.rotation.y = opts.yaw;
            addTarget.add(g);
            const rec = {
                g, body, neck, head, earL, earR, tail, legs, tag,
                name: opts.name,
                donkey: !!opts.donkey,
                home: opts.home.slice(),
                dest: opts.home.slice(),
                phase: opts.graze ? 'graze' : 'idle',
                until: 4 + pastureHerd.length * 1.6,
                noticeUntil: 0,
                nodUntil: 0,
                labelUntil: 0,
                holdUntil: 0,
                ph: pastureHerd.length * 1.7,
            };
            pastureHerd.push(rec);
            return rec;
        };
        // Coats are just so the four of them read apart. The names are the real ones.
        makeEquine({ name: 'Blade', coat: 0x3a2416, mane: 0x1a120e, pale: 0x4a3020, star: true, scale: 1.06, yaw: 0.7, home: [-3.3, -6.6] });
        makeEquine({ name: 'Frank', coat: 0xa3532c, mane: 0xf0d2a0, pale: 0xc47a58, socks: true, graze: true, scale: 1.0, yaw: 0.15, home: [1.0, -7.5] });
        makeEquine({ name: 'Murray', coat: 0xb5b3ae, mane: 0x5c5c5a, pale: 0xd8d4cc, dark: 0x3a3a38, scale: 1.02, yaw: -0.9, home: [3.5, -6.3] });
        makeEquine({ name: 'Tilly', coat: 0x8e9498, mane: 0x3e4244, pale: 0xf0ece4, dark: 0x2c3034, donkey: true, scale: 0.74, yaw: -1.05, home: [4.35, -7.85] });

        const psInside = (x, z) => x > -6.5 && x < 5.5 && z > -9.4 && z < -4.15;

        const psTuft = lm(0x6a8a3c, 0, 0, 1);
        for (let i = 0; i < 26; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = 3.4 + Math.random() * 9;
            const x = Math.cos(a) * r, z = Math.sin(a) * r;
            if (psInside(x, z) || Math.hypot(x, z) < 2.2) continue;
            const h = 0.12 + Math.random() * 0.12;
            const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.055, h, 4), psTuft);
            tuft.position.set(x, h / 2, z);
            addTarget.add(tuft);
        }

        const shadeTree = (x, z, s) => {
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.18 * s, 1.5 * s, 6), lm(0x5a4030, 0, 0, 0.95));
            trunk.position.set(x, 0.75 * s, z);
            trunk.castShadow = trunk.receiveShadow = true;
            addTarget.add(trunk);
            for (let k = 0; k < 3; k++) {
                const c = new THREE.Mesh(new THREE.IcosahedronGeometry((0.75 + k * 0.12) * s, 0), lm(k === 1 ? 0x6f8f3a : 0x7ea04a, 0, 0, 0.95));
                c.position.set(x + (k - 1) * 0.35 * s, (1.55 + k * 0.2) * s, z + (k === 2 ? 0.15 : 0) * s);
                c.castShadow = true;
                addTarget.add(c);
            }
        };
        shadeTree(-9.4, -4.0, 1.35);
        shadeTree(8.6, -8.2, 1.55);
        shadeTree(-12.5, 7.5, 1.25);
        [[-13, -6, 1.7], [-11, 4, 1.4], [12, -2, 1.6], [13, 6, 1.3], [-4, -14, 1.8], [5, -14, 1.5], [-14, -12, 1.4], [10, -12, 1.6]].forEach(([x, z, s]) => pine(x, z, s));

        const psClouds = [];
        const psCloudMat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 1 });
        for (let i = 0; i < 5; i++) {
            const cg = new THREE.Group();
            cg.position.set(-16 + i * 8, 8.2 + (i % 3) * 0.6, -14 - (i % 2) * 3);
            for (let k = 0; k < 4; k++) {
                const p = new THREE.Mesh(new THREE.SphereGeometry(0.7 + (k % 2) * 0.35, 8, 6), psCloudMat);
                p.position.set((k - 1.5) * 0.75, (k % 2) * 0.25, 0);
                cg.add(p);
            }
            addTarget.add(cg);
            psClouds.push({ g: cg, spd: 0.12 + i * 0.03 });
        }
        const psBirds = [];
        const mkBird = (x, y, z) => {
            const g = new THREE.Group();
            g.position.set(x, y, z);
            const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), lm(0x1c1a18, 0, 0, 0.8));
            body.scale.set(1, 0.72, 1.45);
            g.add(body);
            const beak = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, 0.045), lm(0xd4a017));
            beak.position.set(0, 0.005, 0.07);
            g.add(beak);
            addTarget.add(g);
            psBirds.push({ g, y, hop: psBirds.length * 2.1 });
        };
        mkBird(-2.5, 1.2, -3.55);
        mkBird(2.7, 1.2, -3.55);

        const psSun = new THREE.DirectionalLight(0xffe0b0, 0);
        psSun.castShadow = true;
        psSun.shadow.mapSize.set(1024, 1024);
        psSun.shadow.camera.left = -16;
        psSun.shadow.camera.right = 16;
        psSun.shadow.camera.top = 16;
        psSun.shadow.camera.bottom = -16;
        psSun.shadow.camera.near = 1;
        psSun.shadow.camera.far = 48;
        psSun.shadow.bias = -0.002;
        psSun.target.position.set(0, 0, -3);
        addTarget.add(psSun);
        addTarget.add(psSun.target);
        const psDisc = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12),
            new THREE.MeshBasicMaterial({ color: 0xffe2a8, fog: false }));
        addTarget.add(psDisc);
        const psSkyMorn = new THREE.Color(0x8eb8d8);
        const psSkyAft = new THREE.Color(0xf2d2a6);
        const psSky = new THREE.Color();

        addTarget = shopGroup;

        // ═══════════════════════════════
        //  THE SHOP — a December bench of used gear.
        //  Amps against the back wall, snow past the window.
        //  Click a pedal and the card flips to the next one.
        //  Click the amp and Clark looks over.
        // ═══════════════════════════════

        const shopFloorMat = new THREE.MeshStandardMaterial({
            map: asTex(planks.map, 4, 4),
            bumpMap: asTex(planks.bump, 4, 4, false), bumpScale: 0.55,
            roughnessMap: asTex(planks.rough, 4, 4, false), roughness: 0.86,
        });
        const shopFloor = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 14.8), shopFloorMat);
        shopFloor.rotation.x = -Math.PI / 2;
        shopFloor.position.set(0, 0, -3.1);
        shopFloor.receiveShadow = true;
        shopGroup.add(shopFloor);

        const shopPlaster = plasterTex('#5c534a', '#675e54', '#4a433c');
        const shopWallMat = new THREE.MeshStandardMaterial({
            map: asTex(shopPlaster.map, 2.2, 1.4),
            bumpMap: asTex(shopPlaster.bump, 2.2, 1.4, false), bumpScale: 0.02,
            roughness: 0.94,
        });
        const shopTrim = lm(0x2c261f, 0, 0, 0.8);
        const shopTolex = lm(0x1c1e22, 0, 0, 0.72, 0.08);
        const shopGrilleMat = lm(0x4a342c, 0, 0, 0.96);
        const shopWall = (w, h, d, x, y, z) => box(w, h, d, shopWallMat, x, y, z);
        // Back wall, with a window left open for the snow.
        shopWall(6.25, 3.6, 0.16, -4.48, 1.8, -9.22);
        shopWall(6.25, 3.6, 0.16, 4.48, 1.8, -9.22);
        shopWall(2.7, 1.22, 0.16, 0, 0.61, -9.22);
        shopWall(2.7, 1.12, 0.16, 0, 3.04, -9.22);
        shopWall(0.16, 3.6, 10.4, -7.6, 1.8, -4.05);
        shopWall(0.16, 3.6, 10.4, 7.6, 1.8, -4.05);
        box(15.2, 0.1, 0.14, shopTrim, 0, 0.05, -9.12);
        box(0.1, 0.1, 10.2, shopTrim, -7.5, 0.05, -4.05);
        box(0.1, 0.1, 10.2, shopTrim, 7.5, 0.05, -4.05);
        for (let i = 0; i < 4; i++) box(15.2, 0.1, 0.14, shopTrim, 0, 3.42, -1.4 - i * 2.15);

        const shopFrame = lm(0x3a3028, 0, 0, 0.7);
        box(2.86, 0.06, 0.08, shopFrame, 0, 1.22, -9.08);
        box(2.86, 0.06, 0.08, shopFrame, 0, 2.48, -9.08);
        box(0.06, 1.32, 0.08, shopFrame, -1.4, 1.85, -9.08);
        box(0.06, 1.32, 0.08, shopFrame, 1.4, 1.85, -9.08);
        const shopGlassMat = new THREE.MeshStandardMaterial({
            color: 0xb7c8d4, emissive: 0x1a3058, emissiveIntensity: 0.55,
            roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.28,
        });
        const shopGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 1.16), shopGlassMat);
        shopGlass.position.set(0, 1.85, -9.06);
        shopGroup.add(shopGlass);
        const shopOutside = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 7),
            new THREE.MeshBasicMaterial({ color: 0x10182c, fog: false })
        );
        shopOutside.position.set(0, 2.3, -12.2);
        shopGroup.add(shopOutside);
        box(2.5, 0.045, 0.22, lm(0xf3f7fb, 0, 0, 0.92), 0, 1.27, -9.42);

        const flakeCv = mkCanvas(128, 128);
        {
            const g = flakeCv.getContext('2d');
            g.strokeStyle = 'rgba(255,255,255,0.92)';
            g.lineWidth = 3;
            g.lineCap = 'round';
            for (let i = 0; i < 6; i++) {
                const a = i * Math.PI / 3;
                g.beginPath();
                g.moveTo(64, 64);
                g.lineTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48);
                g.stroke();
                const bx = 64 + Math.cos(a) * 28, by = 64 + Math.sin(a) * 28;
                g.beginPath();
                g.moveTo(bx, by);
                g.lineTo(bx + Math.cos(a + 0.7) * 14, by + Math.sin(a + 0.7) * 14);
                g.moveTo(bx, by);
                g.lineTo(bx + Math.cos(a - 0.7) * 14, by + Math.sin(a - 0.7) * 14);
                g.stroke();
            }
        }
        const shopFlake = new THREE.Mesh(
            new THREE.PlaneGeometry(0.28, 0.28),
            new THREE.MeshBasicMaterial({ map: asTex(flakeCv), transparent: true, depthWrite: false, fog: false })
        );
        shopFlake.position.set(-0.72, 2.05, -9.02);
        shopGroup.add(shopFlake);

        const SHOP_SNOW = 90;
        const shopSnowGeo = new THREE.BufferGeometry();
        const shopSnowPos = new Float32Array(SHOP_SNOW * 3);
        const shopSnowSeed = new Float32Array(SHOP_SNOW);
        for (let i = 0; i < SHOP_SNOW; i++) {
            shopSnowPos[i * 3] = -1.15 + Math.random() * 2.3;
            shopSnowPos[i * 3 + 1] = 1.32 + Math.random() * 1.15;
            shopSnowPos[i * 3 + 2] = -11.4 + Math.random() * 2.1;
            shopSnowSeed[i] = Math.random() * Math.PI * 2;
        }
        shopSnowGeo.setAttribute('position', new THREE.BufferAttribute(shopSnowPos, 3));
        const shopSnow = new THREE.Points(shopSnowGeo, new THREE.PointsMaterial({
            color: 0xf7fbff, size: 0.05, transparent: true, opacity: 0.92,
            depthWrite: false, sizeAttenuation: true, fog: false,
        }));
        shopGroup.add(shopSnow);

        const shopNeonCv = mkCanvas(768, 320);
        {
            const g = shopNeonCv.getContext('2d');
            g.fillStyle = '#140e0a';
            g.fillRect(0, 0, 768, 320);
            g.strokeStyle = '#ff9a4a';
            g.lineWidth = 10;
            g.strokeRect(18, 18, 732, 284);
            g.fillStyle = '#ffb067';
            g.textAlign = 'center';
            g.font = 'bold 92px sans-serif';
            g.fillText('USED GEAR', 384, 168);
            g.font = '36px sans-serif';
            g.fillStyle = '#ffd7a8';
            g.fillText('cash  ·  trade', 384, 236);
        }
        const shopNeonMat = new THREE.MeshStandardMaterial({
            map: asTex(shopNeonCv), emissive: 0xff8a3a, emissiveMap: asTex(shopNeonCv),
            emissiveIntensity: 1.35, roughness: 0.45,
        });
        const shopNeon = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.98), shopNeonMat);
        shopNeon.position.set(0, 3.02, -9.06);
        shopGroup.add(shopNeon);
        const shopNeonLight = new THREE.PointLight(0xff8a3a, 0, 6.5, 2);
        shopNeonLight.position.set(0, 2.7, -7.6);
        shopGroup.add(shopNeonLight);
        let shopNeonDip = 1;

        const shopHoursCv = mkCanvas(512, 300);
        {
            const g = shopHoursCv.getContext('2d');
            g.fillStyle = '#243028';
            g.fillRect(0, 0, 512, 300);
            g.strokeStyle = '#d9c89a';
            g.lineWidth = 12;
            g.strokeRect(14, 14, 484, 272);
            g.fillStyle = '#f0ead4';
            g.textAlign = 'center';
            g.font = 'bold 52px sans-serif';
            g.fillText('TUE – SAT', 256, 88);
            g.font = '36px sans-serif';
            g.fillText('noon to seven', 256, 158);
            g.font = '26px sans-serif';
            g.fillText('sunday, by the amp', 256, 220);
        }
        const shopHours = new THREE.Mesh(
            new THREE.PlaneGeometry(1.15, 0.67),
            new THREE.MeshStandardMaterial({ map: asTex(shopHoursCv), roughness: 0.9 })
        );
        shopHours.position.set(0, 0.68, -9.06);
        shopGroup.add(shopHours);

        // A row of combos. The middle one is the one Clark can hear.
        const shopAmpPart = (parent, w, h, d, mat, x, y, z) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z);
            m.castShadow = m.receiveShadow = true;
            parent.add(m);
            return m;
        };
        const shopStack = new THREE.Group();
        shopStack.position.set(-5.55, 0, -6.55);
        shopStack.rotation.y = 0.22;
        shopStack.scale.setScalar(1.55);
        shopGroup.add(shopStack);
        shopAmpPart(shopStack, 0.7, 0.62, 0.48, shopTolex, 0, 0.31, 0);
        shopAmpPart(shopStack, 0.58, 0.46, 0.02, shopGrilleMat, 0, 0.32, 0.24);
        shopAmpPart(shopStack, 0.66, 0.22, 0.36, shopTolex, 0, 0.74, -0.02);
        for (let k = 0; k < 4; k++) {
            const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.016, 10), lm(0xc8b48a, 0, 0, 0.4, 0.45));
            knob.rotation.x = Math.PI / 2;
            knob.position.set(-0.18 + k * 0.12, 0.74, 0.17);
            shopStack.add(knob);
        }

        const shopAmp = new THREE.Group();
        shopAmp.position.set(-2.05, 0, -5.35);
        shopAmp.rotation.y = 0.28;
        shopAmp.scale.setScalar(1.65);
        shopGroup.add(shopAmp);
        const shopAmpAt = [shopAmp.position.x, shopAmp.position.z];
        shopAmpPart(shopAmp, 0.64, 0.58, 0.4, shopTolex, 0, 0.32, 0);
        const shopGrille = shopAmpPart(shopAmp, 0.5, 0.42, 0.02, shopGrilleMat, 0, 0.34, 0.2);
        for (let i = 0; i < 6; i++) shopAmpPart(shopAmp, 0.46, 0.008, 0.012, lm(0x241810), 0, 0.18 + i * 0.064, 0.214);
        const shopJewelMat = new THREE.MeshStandardMaterial({
            color: 0x3a1408, emissive: 0xff6a2a, emissiveIntensity: 0.9, roughness: 0.28,
        });
        const shopJewel = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), shopJewelMat);
        shopJewel.position.set(0.24, 0.56, 0.2);
        shopAmp.add(shopJewel);
        const shopHandle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 6, 14, Math.PI), lm(0xc6b48a, 0, 0, 0.35, 0.6));
        shopHandle.rotation.z = Math.PI;
        shopHandle.position.set(0, 0.6, 0.16);
        shopAmp.add(shopHandle);
        for (let k = 0; k < 3; k++) {
            const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.018, 10), lm(0x111214, 0, 0, 0.4, 0.35));
            knob.position.set(-0.16 + k * 0.1, 0.62, 0.08);
            shopAmp.add(knob);
        }
        const shopAmpHit = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, 0.9, 0.7),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        shopAmpHit.position.set(0, 0.4, 0);
        shopAmpHit.castShadow = shopAmpHit.receiveShadow = false;
        shopAmp.add(shopAmpHit);
        let shopThumpUntil = -10;
        let shopGlanceUntil = 0;

        const shopLittle = new THREE.Group();
        shopLittle.position.set(-2.15, 0, -6.45);
        shopLittle.rotation.y = -0.15;
        shopLittle.scale.setScalar(1.7);
        shopGroup.add(shopLittle);
        shopAmpPart(shopLittle, 0.42, 0.36, 0.28, lm(0x6a3a28, 0, 0, 0.7), 0, 0.2, 0);
        shopAmpPart(shopLittle, 0.3, 0.24, 0.016, shopGrilleMat, 0, 0.2, 0.145);
        const littleJewel = new THREE.Mesh(
            new THREE.SphereGeometry(0.012, 8, 6),
            new THREE.MeshStandardMaterial({ color: 0x102010, emissive: 0x7dff9a, emissiveIntensity: 1.4, roughness: 0.3 })
        );
        littleJewel.position.set(0.14, 0.34, 0.14);
        shopLittle.add(littleJewel);

        const shopCable = lm(0x222428, 0, 0, 0.65);
        const shopTube = points => {
            const mesh = new THREE.Mesh(
                new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 16, 0.012, 5, false),
                shopCable
            );
            mesh.castShadow = true;
            shopGroup.add(mesh);
            return mesh;
        };
        shopTube([[-2.05, 0.02, -4.9], [-2.2, 0.02, -4.35], [-2.55, 0.02, -3.9]]);
        box(0.42, 0.035, 0.09, lm(0x2a2c30, 0, 0, 0.45, 0.35), -2.55, 0.02, -3.85);
        for (let i = 0; i < 4; i++) {
            const socket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.03), lm(0x111214, 0, 0, 0.4, 0.2));
            socket.position.set(-2.68 + i * 0.09, 0.04, -3.85);
            shopGroup.add(socket);
        }

        // The bench the pedals live on. The card is the price.
        const shopWood = new THREE.MeshStandardMaterial({
            map: asTex(shelfWood.map, 1.2, 0.8),
            bumpMap: asTex(shelfWood.bump, 1.2, 0.8, false), bumpScale: 0.3,
            roughness: 0.74,
        });
        const shopBench = new THREE.Group();
        shopBench.position.set(2.85, 0, -3.45);
        shopBench.rotation.y = -0.42;
        shopGroup.add(shopBench);
        const benchBox = (w, h, d, mat, x, y, z) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z);
            m.castShadow = m.receiveShadow = true;
            shopBench.add(m);
            return m;
        };
        for (const x of [-0.58, 0.58]) for (const z of [-0.28, 0.28]) benchBox(0.06, 0.74, 0.06, shopWood, x, 0.37, z);
        benchBox(1.4, 0.06, 0.72, shopWood, 0, 0.76, 0);
        const SHOP_LISTINGS = [
            { name: 'orange distortion', price: '$45', note: 'works. a little noisy.', freq: 92 },
            { name: 'scratchy wah', price: '$60', note: 'the sweep still sweeps.', freq: 140 },
            { name: 'honest tuner', price: '$35', note: 'stays put, mostly.', freq: 196 },
            { name: 'small chorus', price: '$80', note: 'seasick, in a good way.', freq: 165 },
            { name: 'loud fuzz', price: '$90', note: 'bring cash, or a trade.', freq: 73 },
        ];
        let shopListing = 0;
        const shopCardCv = mkCanvas(512, 680);
        const shopCardCtx = shopCardCv.getContext('2d');
        const shopCardTex = asTex(shopCardCv);
        const paintShopCard = () => {
            const item = SHOP_LISTINGS[shopListing];
            const g = shopCardCtx;
            g.fillStyle = '#f4e7c8';
            g.fillRect(0, 0, 512, 680);
            g.strokeStyle = '#8a5a30';
            g.lineWidth = 18;
            g.strokeRect(14, 14, 484, 652);
            g.fillStyle = '#7a5330';
            g.textAlign = 'center';
            g.font = '28px sans-serif';
            g.fillText('DECEMBER BENCH', 256, 80);
            g.fillStyle = '#8a5a30';
            g.fillRect(70, 108, 372, 3);
            g.fillStyle = '#2a1c10';
            let size = 42;
            g.font = `bold ${size}px sans-serif`;
            while (size > 24 && g.measureText(item.name).width > 420) {
                size -= 2;
                g.font = `bold ${size}px sans-serif`;
            }
            g.fillText(item.name, 256, 210);
            g.font = 'bold 72px sans-serif';
            g.fillText(item.price, 256, 340);
            g.font = '26px sans-serif';
            g.fillStyle = '#5c4630';
            const note = item.note;
            g.fillText(note, 256, 470);
            g.font = '24px sans-serif';
            g.fillStyle = '#8a5a30';
            g.fillText(`${shopListing + 1}  of  ${SHOP_LISTINGS.length}`, 256, 590);
            shopCardTex.needsUpdate = true;
        };
        paintShopCard();
        const shopCard = new THREE.Mesh(
            new THREE.PlaneGeometry(0.5, 0.66),
            new THREE.MeshStandardMaterial({ map: shopCardTex, roughness: 0.9, side: THREE.DoubleSide })
        );
        shopCard.position.set(0, 1.12, -0.18);
        shopCard.castShadow = true;
        shopBench.add(shopCard);
        const shopLeds = [];
        const pedalColors = [0xe07028, 0xc43c3c, 0x3d8a62, 0x3a6ec4, 0x7a4aa8];
        pedalColors.forEach((hex, i) => {
            const p = new THREE.Group();
            p.position.set(-0.46 + i * 0.23, 0.83, 0.12);
            p.rotation.y = (i - 2) * 0.06;
            shopBench.add(p);
            const body = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.07, 0.24, 2, 0.012), lm(hex, 0, 0, 0.42, 0.18));
            body.castShadow = body.receiveShadow = true;
            p.add(body);
            for (let k = 0; k < 3; k++) {
                const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.018, 8), lm(0x16171a, 0, 0, 0.4, 0.3));
                knob.position.set(-0.04 + k * 0.04, 0.044, -0.05);
                p.add(knob);
            }
            const ledMat = new THREE.MeshStandardMaterial({
                color: 0x140802, emissive: 0xffc27a, emissiveIntensity: i === 0 ? 2.1 : 0.12, roughness: 0.3,
            });
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), ledMat);
            led.position.set(0, 0.04, 0.02);
            p.add(led);
            shopLeds.push(ledMat);
            const sw = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 10), lm(0xe8e4dc, 0, 0, 0.32, 0.25));
            sw.position.set(0, 0.042, 0.07);
            p.add(sw);
        });
        const shopTagCv = mkCanvas(640, 128);
        const shopTagCtx = shopTagCv.getContext('2d');
        const shopTagTex = new THREE.CanvasTexture(shopTagCv);
        shopTagTex.colorSpace = THREE.SRGBColorSpace;
        const shopTag = new THREE.Sprite(new THREE.SpriteMaterial({
            map: shopTagTex, transparent: true, opacity: 0, depthWrite: false,
        }));
        shopTag.position.set(0.15, 1.95, 0.35);
        shopTag.scale.set(2.05, 0.41, 1);
        shopTag.visible = false;
        shopBench.add(shopTag);
        let shopTagUntil = -10;
        const paintShopTag = () => {
            const item = SHOP_LISTINGS[shopListing];
            const g = shopTagCtx;
            g.clearRect(0, 0, 640, 128);
            g.textAlign = 'center';
            g.font = 'bold 42px sans-serif';
            g.lineWidth = 8;
            g.strokeStyle = 'rgba(12, 8, 4, 0.88)';
            g.strokeText(`${item.name}   ${item.price}`, 320, 78);
            g.fillStyle = '#ffe6b8';
            g.fillText(`${item.name}   ${item.price}`, 320, 78);
            shopTagTex.needsUpdate = true;
        };
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16), shopCable);
        coil.rotation.x = Math.PI / 2.4;
        coil.position.set(0.52, 0.82, -0.12);
        coil.castShadow = true;
        shopBench.add(coil);

        const shopCord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.15, 6), shopCable);
        shopCord.position.set(2.85, 2.55, -3.45);
        shopGroup.add(shopCord);
        const shopShade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 16, 1, true), lm(0x3a342e, 0, 0, 0.45, 0.45));
        shopShade.rotation.x = Math.PI;
        shopShade.position.set(2.85, 2.02, -3.45);
        shopGroup.add(shopShade);
        const shopBulbMat = new THREE.MeshStandardMaterial({
            color: 0xffe2c0, emissive: 0xffb060, emissiveIntensity: 1.8, roughness: 0.25,
        });
        const shopBulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), shopBulbMat);
        shopBulb.position.set(2.85, 1.9, -3.45);
        shopGroup.add(shopBulb);
        const shopBulbLight = new THREE.PointLight(0xffc090, 0, 7.5, 2);
        shopBulbLight.position.set(2.85, 1.82, -3.45);
        shopGroup.add(shopBulbLight);

        const caseMat = lm(0x2a2420, 0, 0, 0.82);
        [[6.15, -6.1, 0.18], [6.45, -4.55, -0.05], [6.2, -3.05, 0.12]].forEach(([x, z, lean], i) => {
            const c = new THREE.Group();
            c.position.set(x, 0, z);
            c.rotation.y = -0.7;
            c.rotation.z = lean;
            shopGroup.add(c);
            const body = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1.12, 0.4, 2, 0.04), i === 1 ? lm(0x6a3030, 0, 0, 0.8) : caseMat);
            body.position.y = 0.56;
            body.castShadow = body.receiveShadow = true;
            c.add(body);
            const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 5, 10, Math.PI), lm(0xc6b48a, 0, 0, 0.35, 0.55));
            handle.position.set(0, 1.02, 0);
            c.add(handle);
            const latch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.08), lm(0xd4c4a0, 0, 0, 0.35, 0.55));
            latch.position.set(0.07, 0.7, 0);
            c.add(latch);
        });

        const shopKey = new THREE.DirectionalLight(0xffd2a8, 0);
        shopKey.castShadow = true;
        shopKey.shadow.mapSize.set(1024, 1024);
        shopKey.shadow.camera.left = -10;
        shopKey.shadow.camera.right = 10;
        shopKey.shadow.camera.top = 10;
        shopKey.shadow.camera.bottom = -10;
        shopKey.shadow.camera.near = 0.5;
        shopKey.shadow.camera.far = 26;
        shopKey.shadow.bias = -0.0018;
        shopKey.position.set(3.2, 6.4, 1.5);
        shopKey.target.position.set(0, 0.6, -4);
        shopGroup.add(shopKey);
        shopGroup.add(shopKey.target);
        const shopSkyNight = new THREE.Color(0x070b16);
        const shopSkyDusk = new THREE.Color(0x243456);
        const shopSky = new THREE.Color();

        // Small scenery uses one instanced draw per shape and world. Keep the
        // scatter independent of the random stream used by the animations.
        {
            let seed = 24631;
            const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
            const pebble = new THREE.IcosahedronGeometry(1, 0);
            const stalk = new THREE.CylinderGeometry(0.82, 1, 1, 7);
            const brick = new THREE.BoxGeometry();
            const point = new THREE.ConeGeometry(1, 1, 6);
            const matte = new THREE.MeshStandardMaterial({ roughness: 0.86, flatShading: true });
            const glow = new THREE.MeshBasicMaterial();
            const stamp = new THREE.Object3D();
            function scatter(parent, geometry, populate, material = matte) {
                const parts = [];
                populate((color, x, y, z, w, h, d, tilt = 0, yaw = 0) => {
                    stamp.position.set(x, y, z);
                    stamp.scale.set(w, h, d);
                    stamp.rotation.set(0, yaw, tilt, 'YXZ');
                    stamp.updateMatrix();
                    parts.push([stamp.matrix.clone(), new THREE.Color(color)]);
                });
                const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
                parts.forEach(([matrix, color], i) => {
                    mesh.setMatrixAt(i, matrix);
                    mesh.setColorAt(i, color);
                });
                mesh.receiveShadow = material === matte;
                parent.add(mesh);
            }

            // Mossy islands, shelf-like caps and cream speckles.
            scatter(forestGroup, pebble, add => {
                for (let i = 0; i < 19; i++) {
                    const angle = i * 2.4, r = 2.5 + rand() * 3.6;
                    const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
                    for (let j = 0; j < 9; j++) {
                        add(j % 2 ? 0x374d26 : 0x44592a, x + rand() * .7 - .35, .01,
                            z + rand() * .45 - .22, .18, .065, .15, 0, j);
                    }
                    for (let k = 0; k < 5; k++) {
                        const u = x + rand() * .6 - .3, v = z + rand() * .44 - .22;
                        const h = .09 + rand() * .14;
                        add(0xffdeb0, u, .05 + h / 2, v, .04, h * .78, .04);
                        add(i % 2 ? 0xcf4324 : 0xf49337, u, .08 + h, v, h * .61, h * .36, h * .61);
                        add(0xffedc6, u + .02, .08 + h * 1.29, v, .024, .015, .024);
                    }
                }
            });

            // Blue refraction bands and icicles along the platform faces.
            scatter(northPoleGroup, point, add => {
                for (const { l, r, t, b, ice } of npSolids) {
                    for (let x = l + .1; x < r - .05; x += .14) {
                        const h = Math.min(t - b, .12 + rand() * .38);
                        add(ice ? 0x65b7da : 0xb7ddf9, x, t - h / 2, .46, .105, h, .058, Math.PI);
                        add(0xf4ffff, x, t - h * .28, .49, .086, h * .52, .04, Math.PI);
                    }
                }
            });

            scatter(riverGroup, stalk, add => {
                for (let i = 0; i < 112; i++) {
                    const z = rand() * 12 - 4;
                    const x = i % 2 ? rvLeft(z) - rand() * .35 : rvRight(z) + rand() * .35;
                    const y = rivH(x, z), h = .35 + rand() * .66;
                    add(0x77833b, x, y + h * .5, z, .014, h, .014);
                    add(0x813e25, x, y + h, z, .042, .21, .042);
                    add(0xd9bc7d, x, y + h + .12, z, .011, .05, .011);
                }
            });

            // Lavender spires in loose drifts around the hives.
            scatter(apiaryGroup, pebble, add => {
                for (let i = 0; i < 24; i++) {
                    const x = Math.sin(i * 2.4) * (2.6 + rand() * 3);
                    const z = Math.cos(i * 2.4) * (2.3 + rand() * 2);
                    for (let k = 0; k < 16; k++) {
                        const u = x + rand() * 1.35, v = z + rand() * .84;
                        if (Math.hypot(u, v) < 2) continue;
                        const h = .15 + rand() * .32;
                        add(0x537845, u, h / 2, v, .026, h * .6, .024);
                        add(k % 3 ? 0x865bbe : 0xd8adff, u, h, v, .047, .11, .047);
                        add(0xffdf93, u, h + .09, v, .022, .027, .022);
                    }
                }
            });

            // Candle bags with punched faces along both curbs.
            for (const lit of [false, true]) {
                scatter(tillsonGroup, brick, add => {
                    for (const side of [-1, 1]) for (let z = -28; z < 16; z += 1.8) {
                        const x = side * (TL.half + .12);
                        if (lit) {
                            add(0xffb640, x, .33, z, .23, .34, .23);
                            add(0xffe5a0, x, .5, z, .24, .025, .24);
                        } else {
                            for (const offset of [-.05, .05])
                                add(0x472033, x - side * .117, .38, z + offset, .01, .05, .035);
                            add(0x472033, x - side * .117, .27, z, .01, .034, .12);
                        }
                    }
                }, lit ? glow : matte);
            }

            // Striated basalt outcrops at the edge of the landing pad.
            scatter(recallGroup, stalk, add => {
                for (const [x, z] of [[5, 3], [-6, 4], [7, -5], [-8, -3], [3, 8]]) {
                    for (let i = 0; i < 24; i++) {
                        const u = x + rand() * 2, v = z + rand() * 1.3;
                        const h = .22 + rand() ** 2 * 1.34, y = rcH(u, v);
                        add(0x583336, u, y + h / 2 - .1, v, .21, h + .2, .21);
                        add(0xef8852, u, y + h, v, .18, .07, .18);
                    }
                }
            });

            // Bundles of cut hay, with two dark binding straps per bale.
            scatter(pastureGroup, brick, add => {
                for (const [x, z] of [[-5, -1], [5, -2], [8, -8], [-8, -5]]) {
                    for (const [dx, y] of [[-.68, .31], [.68, .31], [0, .93]]) {
                        for (let i = 0; i < 10; i++)
                            add(i % 2 ? 0xd39b44 : 0xeab955, x + dx, y + i * .061 - .275, z, 1.28 + rand() * .07, .065, .77 + rand() * .05);
                        for (const offset of [-.36, .36])
                            add(0x745637, x + dx + offset, y, z, .045, .624, .83);
                    }
                }
            });

            // Inlaid floor pieces. Paint once, then let the scene lights and
            // moving shadows fall across the woven and printed surfaces.
            function mat(parent, x, z, w, d, base, edge, ink, label) {
                const cv = mkCanvas(768, 384), g = cv.getContext('2d');
                g.fillStyle = base;
                g.fillRect(0, 0, 768, 384);
                for (const pad of [12, 25, 48]) {
                    g.strokeStyle = pad === 25 ? edge : ink;
                    g.lineWidth = pad === 25 ? 12 : 4;
                    g.strokeRect(pad, pad, 768 - 2 * pad, 384 - 2 * pad);
                }
                if (label) {
                    g.textAlign = 'center';
                    g.fillStyle = ink;
                    g.font = '900 78px sans-serif';
                    g.fillText(label, 384, 219, 560);
                    for (let i = 0; i < 3; i++) {
                        g.fillStyle = ['#ff655b', '#ffbd40', '#47cec6'][i];
                        for (const y of [96, 280]) g.fillRect(172 + 142 * i, y, 138, 13);
                    }
                } else {
                    for (let i = 0; i < 5; i++) {
                        g.save();
                        g.translate(128 + i * 128, 192);
                        g.scale(.65, 1.25);
                        g.rotate(Math.PI / 4);
                        for (const r of [70, 52, 35, 14]) {
                            g.fillStyle = r === 70 || r === 14 ? ink : r === 52 ? edge : base;
                            g.fillRect(-r, -r, 2 * r, 2 * r);
                        }
                        g.restore();
                    }
                }
                speckle(g, 768, 384, 24000, .2, '#fff0cf', '#201327');
                const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
                    new THREE.MeshStandardMaterial({ map: asTex(cv), roughness: .93 }));
                mesh.rotation.x = -Math.PI / 2;
                mesh.position.set(x, .009, z);
                mesh.receiveShadow = true;
                parent.add(mesh);
            }
            mat(shopGroup, 0, -.35, 4.6, 2.65, '#78372e', '#324453', '#edbe76');
            mat(tavernGroup, 0, -.25, 4, 2.5, '#225151', '#9a4030', '#efc686');
            mat(videoGroup, -.4, 3.3, 3.2, 1.4, '#162859', '#bf3257', '#ffeda7', 'REWIND');
        }

        addTarget = scene; // ── shared lights ──

        // Hemisphere: sky color tints down from above, ground color up from below
        const hemiLight = new THREE.HemisphereLight(0x2233aa, 0x111122, 5.0);
        addTarget.add(hemiLight);

        // Broad overhead fill — illuminates the whole scene evenly
        const fillLight = new THREE.DirectionalLight(0x3344bb, 3.5);
        fillLight.position.set(0, 6, 3);
        addTarget.add(fillLight);

        // Monitor glow — main colored light source
        const monLight = new THREE.PointLight(0x2244ee, 7.0, 0);
        monLight.position.set(MOX, MOY, MOZ + 0.65);
        addTarget.add(monLight);

        // MacBook glow — between screen and person
        const mbLight = new THREE.PointLight(0x1133cc, 2.8, 0);
        mbLight.position.set(MBX, DY + 0.18, MBZ + 0.06);
        addTarget.add(mbLight);

        // Rim — separates person from background
        const rimLight = new THREE.PointLight(0x1a1a44, 3.0, 0);
        rimLight.position.set(0, 2.2, -1.8);
        addTarget.add(rimLight);

        addTarget = roomGroup; // lamp lights belong to the room

        // Floor lamp — warm pool, casts downward
        const lampLight = new THREE.PointLight(0xff8833, 4.0, 0);
        lampLight.position.set(LX, 1.62, LZ);
        addTarget.add(lampLight);

        // Lamp spotlight — shadow-casting warm cone onto the floor
        const lampSpot = new THREE.SpotLight(0xff8833, 6.0, 5.0, Math.PI * 0.40, 0.55, 1.1);
        lampSpot.position.set(LX, 1.68, LZ);
        lampSpot.target.position.set(LX, 0, LZ);
        lampSpot.castShadow = true;
        lampSpot.shadow.mapSize.set(1024, 1024);
        lampSpot.shadow.bias = -0.003;
        addTarget.add(lampSpot);
        addTarget.add(lampSpot.target);

        addTarget = scene; // dust drifts in both worlds

        // ── Dust motes drifting through the air ──
        const DUST_N = 110;
        const dustPos = new Float32Array(DUST_N * 3);
        const dustBase = [], dustPhase = [];
        for (let i = 0; i < DUST_N; i++) {
            // Cluster a third of them near the lamp's warm cone
            const nearLamp = i % 3 === 0;
            const bx = nearLamp ? LX + (Math.random() - 0.5) * 0.7 : (Math.random() - 0.5) * 5.2;
            const bz = nearLamp ? LZ + (Math.random() - 0.5) * 0.7 : (Math.random() - 0.5) * 4.6;
            dustBase.push(bx, bz);
            dustPhase.push(Math.random());
            dustPos[i*3] = bx;
            dustPos[i*3+1] = 0.05 + Math.random() * 3.0;
            dustPos[i*3+2] = bz;
        }
        const dustGeo = new THREE.BufferGeometry();
        dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
        const dustMat = new THREE.PointsMaterial({
            color: 0xaab2cc, size: 0.013, transparent: true, opacity: 0.20,
            sizeAttenuation: true,
        });
        const dustPoints = new THREE.Points(dustGeo, dustMat);
        addTarget.add(dustPoints);

        // ═══════════════════════════════
        //  UI CONTROLS
        // ═══════════════════════════════

        const params = { brightness: 1.0, color: 0.1, lampBrightness: 1.0, lampColor: 0.0, time: 1.0, season: 0.33 };

        document.getElementById('time-slider').addEventListener('input', e => {
            params.time = parseFloat(e.target.value);
        });
        document.getElementById('season-slider').addEventListener('input', e => {
            params.season = parseFloat(e.target.value);
        });

        // ── Scenery toggle ──
        const worldBtns = document.querySelectorAll('#worlds .world');
        const rvSavedCamera = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
        const tlSavedCamera = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
        const htSavedCamera = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
        const rcSavedCamera = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
        const vSavedCamera = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
        const vOpeningCamera = () => {
            const portrait = camera.aspect < 0.8;
            controls.target.set(0, 1.05, -1.1);
            camera.position.set(portrait ? 2.2 : 8, portrait ? 19 : 8.4, portrait ? 32 : 12.3);
            controls.update();
        };
        const rcOpeningCamera = () => {
            const portrait = camera.aspect < 0.8;
            controls.target.set(portrait ? -0.7 : 0, portrait ? 1.5 : 1.8, -1.8);
            camera.position.set(portrait ? 5 : 9.2, portrait ? 11.5 : 7.3, portrait ? 26 : 13.2);
            controls.update();
        };
        const tlFraming = () => window.innerWidth / window.innerHeight < 0.8 ? 1.45 : 1;
        const htOpeningCamera = () => {
            const portrait = camera.aspect < 0.8;
            controls.target.set(0, 1, portrait ? 3.7 : 5);
            camera.position.set(portrait ? 3.4 : 5.3, portrait ? 8.0 : 5.8, portrait ? 19.0 : 11.6);
            controls.update();
        };
        const psSavedCamera = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
        const psOpeningCamera = () => {
            const portrait = camera.aspect < 0.8;
            controls.target.set(0, portrait ? 0.85 : 1.15, portrait ? -5.8 : -4.4);
            camera.position.set(portrait ? 0.15 : 7.6, portrait ? 13.2 : 4.4, portrait ? 14.2 : 8.6);
            controls.update();
        };
        const shopSavedCamera = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
        const shopOpeningCamera = () => {
            const portrait = camera.aspect < 0.8;
            controls.target.set(portrait ? 0.25 : 0.15, portrait ? 1.2 : 1.05, portrait ? -3.05 : -3.3);
            camera.position.set(portrait ? 0.2 : 2.55, portrait ? 6.8 : 3.25, portrait ? 8.2 : 5.5);
            controls.update();
        };
        // Shareable world URLs. Picking a world writes #northpole (and the rest);
        // loading that hash, or using back/forward, opens it. An unknown hash
        // — including a retired world — stays on the room and leaves the bar alone.
        const WORLD_SLUG = {
            room: 'room', forest: 'forest', northPole: 'northpole', river: 'river',
            apiary: 'apiary', tavern: 'tavern', video: 'video', tillson: 'tillson',
            recall: 'recall', hunt: 'hunt', pasture: 'pasture', shop: 'shop',
            hockey: 'hockey',
            coldFront: 'coldfront',
            yardDash: 'yarddash',
            bridleRoad: 'bridleroad',
            saltLine: 'saltline',
            coldAisle: 'coldaisle',
            squallLine: 'squallline',
            win31: 'win31',
        };
        const HASH_TO_THEME = {
            room: 'room', forest: 'forest', woods: 'forest',
            northpole: 'northPole', pole: 'northPole', christmas: 'northPole',
            river: 'river', apiary: 'apiary', bees: 'apiary', tavern: 'tavern',
            video: 'video', videostore: 'video', tillson: 'tillson', halloween: 'tillson',
            recall: 'recall', totalrecall: 'recall', mars: 'recall',
            hunt: 'hunt', beagles: 'hunt', rabbits: 'hunt', pack: 'hunt',
            pasture: 'pasture', paddock: 'pasture', horses: 'pasture',
            blade: 'pasture', frank: 'pasture', murray: 'pasture', tilly: 'pasture',
            shop: 'shop', gear: 'shop', used: 'shop', pedals: 'shop',
            hockey: 'hockey', rink: 'hockey', blueline: 'hockey', ice: 'hockey',
            coldfront: 'coldFront', street: 'coldFront', brawl: 'coldFront', reed: 'coldFront',
            yarddash: 'yardDash', yard: 'yardDash', dash: 'yardDash', clarkrun: 'yardDash',
            bridleroad: 'bridleRoad', bridle: 'bridleRoad', wren: 'bridleRoad', road: 'bridleRoad',
            saltline: 'saltLine', salt: 'saltLine', nell: 'saltLine', nightride: 'saltLine',
            coldaisle: 'coldAisle', aisle: 'coldAisle', june: 'coldAisle', hall4: 'coldAisle',
            squallline: 'squallLine', squall: 'squallLine', mara: 'squallLine', kestrel: 'squallLine',
            win31: 'win31', win311: 'win31', windows: 'win31', wfw: 'win31', workgroups: 'win31',
        };
        const hashSlug = () => {
            const raw = location.hash.startsWith('#') ? location.hash.slice(1) : '';
            if (!raw) return '';
            try { return decodeURIComponent(raw.replace(/\+/g, ' ')).trim().toLowerCase(); }
            catch { return raw.trim().toLowerCase(); }
        };
        const themeFromHash = () => {
            const slug = hashSlug();
            if (!slug) return 'room';
            return HASH_TO_THEME[slug] || null;
        };
        // The phone row scrolls. Keep the lit world in view after a tap,
        // a shared link, or a turn from portrait to landscape.
        const revealActiveWorld = (instant) => {
            const nav = document.getElementById('worlds');
            const active = nav.querySelector('.world.active');
            if (!active || nav.scrollWidth <= nav.clientWidth + 8) return;
            const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
            nav.scrollTo({
                left: Math.max(0, left),
                behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth',
            });
        };
        const setTheme = (th, opts = {}) => {
            if (!WORLD_SLUG[th]) th = 'room';
            const fromHash = opts.fromHash === true;
            // Back/forward and the address bar can notify twice for one change.
            if (fromHash && th === theme) return;
            controls.minPolarAngle = th === 'room' ? 0.25 : 0;
            controls.maxPolarAngle = th === 'room' ? 1.48 : (th === 'recall' || th === 'video') ? 1.43 : Math.PI*0.8;
            controls.minAzimuthAngle = th === 'room' ? -0.15 : th === 'video' ? -0.65 : -Infinity;
            controls.maxAzimuthAngle = th === 'room' ? 1.35 : th === 'video' ? 1.15 : Infinity;
            if (th !== 'northPole' && theme === 'northPole' && npCamSave.active) {
                camera.fov = npCamSave.fov;
                camera.updateProjectionMatrix();
                camera.position.copy(npCamSave.pos);
                controls.target.copy(npCamSave.tgt);
                npCamSave.active = false;
                controls.enabled = true;
                controls.autoRotate = !prefersReducedMotion();
                controls.update();
            }
            if (th !== 'river' && rvSavedCamera.active) {
                camera.position.copy(rvSavedCamera.position); controls.target.copy(rvSavedCamera.target);
                rvSavedCamera.active = false; controls.update();
            }
            if (th !== 'tillson' && tlSavedCamera.active) {
                camera.position.copy(tlSavedCamera.position); controls.target.copy(tlSavedCamera.target);
                tlSavedCamera.active = false; controls.update();
            }
            if (th !== 'hunt' && htSavedCamera.active) {
                camera.position.copy(htSavedCamera.position); controls.target.copy(htSavedCamera.target);
                htSavedCamera.active = false; controls.update();
            }
            if (th !== 'pasture' && psSavedCamera.active) {
                camera.position.copy(psSavedCamera.position); controls.target.copy(psSavedCamera.target);
                psSavedCamera.active = false; controls.update();
            }
            if (th !== 'shop' && shopSavedCamera.active) {
                camera.position.copy(shopSavedCamera.position); controls.target.copy(shopSavedCamera.target);
                shopSavedCamera.active = false; controls.update();
            }
            if (th !== 'recall' && rcSavedCamera.active) {
                camera.position.copy(rcSavedCamera.position); controls.target.copy(rcSavedCamera.target);
                rcSavedCamera.active = false; controls.update();
            }
            if (th !== 'video' && vSavedCamera.active) {
                camera.position.copy(vSavedCamera.position); controls.target.copy(vSavedCamera.target);
                vSavedCamera.active = false; controls.update();
            }
            if (th === 'video' && theme !== 'video') {
                vSavedCamera.position.copy(camera.position); vSavedCamera.target.copy(controls.target); vSavedCamera.active = true;
                controls.maxDistance = 38;
                vOpeningCamera();
            }
            if (th === 'recall' && theme !== 'recall') {
                rcSavedCamera.position.copy(camera.position); rcSavedCamera.target.copy(controls.target); rcSavedCamera.active = true;
                controls.maxDistance = 42;
                rcOpeningCamera();
            }
            if (th === 'river' && theme !== 'river') {
                rvSavedCamera.position.copy(camera.position); rvSavedCamera.target.copy(controls.target); rvSavedCamera.active = true;
                controls.maxDistance = 38;
                controls.target.set(-2.4, 1.0, -1.1);
                const distance = camera.aspect < 0.8 ? 1.55 : 1;
                camera.position.set(controls.target.x + 7.8 * distance, 1 + 6.7 * distance, controls.target.z + 12.8 * distance);
                controls.update();
            }
            if (th === 'tillson' && theme !== 'tillson') {
                tlSavedCamera.position.copy(camera.position); tlSavedCamera.target.copy(controls.target); tlSavedCamera.active = true;
                controls.maxDistance = 50;
                controls.target.set(0, 1.25, -2.4);
                const distance = tlFraming();
                camera.position.set(8.2 * distance, 1.25 + 4.5 * distance, -2.4 + 13.4 * distance);
                controls.update();
            }
            if (th === 'hunt' && theme !== 'hunt') {
                htSavedCamera.position.copy(camera.position); htSavedCamera.target.copy(controls.target); htSavedCamera.active = true;
                controls.maxDistance = 38;
                htOpeningCamera();
            }
            if (th === 'pasture' && theme !== 'pasture') {
                psSavedCamera.position.copy(camera.position); psSavedCamera.target.copy(controls.target); psSavedCamera.active = true;
                controls.maxDistance = 42;
                psOpeningCamera();
            }
            if (th === 'shop' && theme !== 'shop') {
                shopSavedCamera.position.copy(camera.position); shopSavedCamera.target.copy(controls.target); shopSavedCamera.active = true;
                controls.maxDistance = 36;
                shopOpeningCamera();
            }
            const overlayGame = name => name === 'hockey' || name === 'coldFront' || name === 'yardDash' || name === 'bridleRoad' || name === 'saltLine' || name === 'coldAisle' || name === 'squallLine' || name === 'win31';
            if (overlayGame(th) && !overlayGame(theme)) {
                controls.enabled = false;
                controls.autoRotate = false;
            }
            if (!overlayGame(th) && overlayGame(theme)) {
                controls.enabled = true;
                controls.autoRotate = !prefersReducedMotion();
            }
            if (th === 'room' && theme !== 'room') {
                controls.maxDistance=22;
                controls.target.set(0,1.2,-0.4);
                camera.position.set(4.8*rmFraming(),1.2+2.8*rmFraming(),-0.4+7.4*rmFraming());
                controls.update();
            }
            if (th === 'northPole' && theme !== 'northPole') {
                npCamSave.pos.copy(camera.position);
                npCamSave.tgt.copy(controls.target);
                npCamSave.fov = camera.fov;
                npCamSave.active = true;
                npResetPlayer();
            }
            if (th !== theme && (th === 'forest' || th === 'apiary' || th === 'tavern')) {
                const portrait = camera.aspect < .8;
                controls.target.set(0, 1.05, -.6);
                if (th === 'tavern') camera.position.set(2.8, 2.42, portrait ? 10 : 7.2);
                else camera.position.set(3.65, portrait ? 5.6 : 3.35, portrait ? 7 : 5.65);
                controls.update();
            }
            theme = th;
            const isRoom      = th === 'room';
            const isForest    = th === 'forest';
            const isNP        = th === 'northPole';
            const isSP        = th === 'spaceship';
            const isRiver     = th === 'river';
            const isLH        = th === 'lighthouse';
            const isApiary    = th === 'apiary';
            const isTavern    = th === 'tavern';
            const isVideo     = th === 'video';
            const isTillson   = th === 'tillson';
            const isRecall    = th === 'recall';
            const isHunt      = th === 'hunt';
            const isPasture   = th === 'pasture';
            const isShop      = th === 'shop';
            const isHockey    = th === 'hockey';
            const isColdFront = th === 'coldFront';
            const isYardDash  = th === 'yardDash';
            const isBridle    = th === 'bridleRoad';
            const isSalt      = th === 'saltLine';
            const isAisle     = th === 'coldAisle';
            const isSquall    = th === 'squallLine';
            const isWin31     = th === 'win31';
            const isCart      = isHockey || isColdFront || isYardDash || isBridle || isSalt || isAisle || isSquall || isWin31;
            const isBeach     = th === 'beach';
            roomGroup.visible      = isRoom;
            forestGroup.visible    = isForest;
            northPoleGroup.visible = isNP;
            spaceshipGroup.visible = isSP;
            riverGroup.visible     = isRiver;
            lighthouseGroup.visible = isLH;
            apiaryGroup.visible    = isApiary;
            tavernGroup.visible    = isTavern;
            videoGroup.visible     = isVideo;
            tillsonGroup.visible   = isTillson;
            recallGroup.visible    = isRecall;
            huntGroup.visible      = isHunt;
            pastureGroup.visible   = isPasture;
            shopGroup.visible      = isShop;
            beachGroup.visible     = isBeach;
            if (window.AlanHockey) window.AlanHockey.setActive(isHockey);
            if (window.AlanColdFront) window.AlanColdFront.setActive(isColdFront);
            if (window.AlanYardDash) window.AlanYardDash.setActive(isYardDash);
            else if (isYardDash) ensureYardDash();
            if (window.AlanBridleRoad) window.AlanBridleRoad.setActive(isBridle);
            else if (isBridle) ensureBridleRoad();
            if (window.AlanSaltLine) window.AlanSaltLine.setActive(isSalt);
            else if (isSalt) ensureSaltLine();
            if (window.AlanColdAisle) window.AlanColdAisle.setActive(isAisle);
            else if (isAisle) ensureColdAisle();
            if (window.AlanSquallLine) window.AlanSquallLine.setActive(isSquall);
            else if (isSquall) ensureSquallLine();
            if (window.AlanWin31) window.AlanWin31.setActive(isWin31);
            renderer.domElement.style.visibility = isCart ? 'hidden' : '';
            document.getElementById('time-row').classList.toggle('hidden', isRoom || isSP || isTavern || isVideo);
            document.getElementById('color-row').classList.toggle('hidden', !isRoom);
            document.getElementById('lamp-tint-row').classList.toggle('hidden', !isRoom);
            document.getElementById('lamp-row').classList.toggle('hidden', isRiver);
            document.getElementById('season-row').classList.toggle('hidden', !isForest);
            if (isForest) {
                document.getElementById('lamp-label').textContent = 'campfire';
                document.getElementById('time-label').textContent = 'time';
            } else if (isNP) {
                document.getElementById('lamp-label').textContent = 'lantern';
                document.getElementById('time-label').textContent = 'aurora';
                params.time = 0.75;
                document.getElementById('time-slider').value = 0.75;
            } else if (isSP) {
                document.getElementById('lamp-label').textContent = 'thrusters';
            } else if (isRiver) {
                document.getElementById('time-label').textContent = 'time';
                params.time = 0.58;
                document.getElementById('time-slider').value = 0.58;
            } else if (isLH) {
                document.getElementById('lamp-label').textContent = 'beacon';
                document.getElementById('time-label').textContent = 'storm';
                params.time = 0.7;
                document.getElementById('time-slider').value = 0.7;
            } else if (isApiary) {
                document.getElementById('lamp-label').textContent = 'smoker';
                document.getElementById('time-label').textContent = 'time';
                params.time = 0.75;
                document.getElementById('time-slider').value = 0.75;
            } else if (isTavern) {
                document.getElementById('lamp-label').textContent = 'hearth';
            } else if (isTillson) {
                document.getElementById('lamp-label').textContent = 'decorations';
                document.getElementById('time-label').textContent = 'time';
                params.time = 0.25;
                document.getElementById('time-slider').value = 0.25;
            } else if (isVideo) {
                document.getElementById('lamp-label').textContent = 'neon';
            } else if (isRecall) {
                document.getElementById('lamp-label').textContent = 'reactor';
                document.getElementById('time-label').textContent = 'atmosphere';
                params.time = 0.15;
                document.getElementById('time-slider').value = 0.15;
            } else if (isHunt) {
                document.getElementById('lamp-label').textContent = 'lantern';
                document.getElementById('time-label').textContent = 'time';
                params.time = 0.32;
                document.getElementById('time-slider').value = 0.32;
            } else if (isPasture) {
                document.getElementById('lamp-label').textContent = 'sun';
                document.getElementById('time-label').textContent = 'time';
                params.time = 0.62;
                document.getElementById('time-slider').value = 0.62;
            } else if (isShop) {
                document.getElementById('lamp-label').textContent = 'bulb';
                document.getElementById('time-label').textContent = 'evening';
                params.time = 0.32;
                document.getElementById('time-slider').value = 0.32;
            } else if (isHockey) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isColdFront) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isYardDash) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isBridle) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isSalt) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isAisle) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isSquall) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isWin31) {
                document.getElementById('lamp-label').textContent = 'lamp';
            } else if (isBeach) {
                document.getElementById('lamp-label').textContent = 'torches';
                document.getElementById('time-label').textContent = 'time';
                params.time = 0.72;
                document.getElementById('time-slider').value = 0.72;
            } else {
                document.getElementById('lamp-label').textContent = 'lamp';
            }
            worldBtns.forEach(w => {
                const on = w.dataset.world === th;
                if (on) document.getElementById('ui').style.setProperty('--accent', getComputedStyle(w).getPropertyValue('--wc'));
                w.classList.toggle('active', on);
                w.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            revealActiveWorld(false);
            requestAnimationFrame(() => revealActiveWorld(true));
            document.getElementById('sound-btn').classList.remove('hidden');
            // the module interior is tight — keep the camera inside its hull
            controls.maxDistance = isSP ? 3.0 : isTillson ? 50 : (isRecall || isPasture) ? 42 : isShop ? 36 : (isHunt || isBeach || isRiver || isVideo) ? 38 : 22;
            // Mars needs a much deeper view — the sky shell and the reactor sit
            // far past where every other world's far plane cuts off.
            // The hunt is a big woods; the far plane has to reach the tree belt.
            // The beach needs the lagoon and the island on the horizon.
            const wantFar = isRecall ? 72 : isVideo ? 60 : isShop ? 48 : (isHunt || isBeach || isRiver || isTillson || isPasture) ? 90 : 30;
            if (camera.far !== wantFar) { camera.far = wantFar; camera.updateProjectionMatrix(); }
            document.getElementById('ui').classList.toggle('np-mode', isNP);
            document.getElementById('ui').classList.toggle('hk-mode', isHockey);
            document.getElementById('ui').classList.toggle('cf-mode', isColdFront);
            document.getElementById('ui').classList.toggle('yd-mode', isYardDash);
            document.getElementById('ui').classList.toggle('br-mode', isBridle);
            document.getElementById('ui').classList.toggle('sl-mode', isSalt);
            document.getElementById('ui').classList.toggle('ca-mode', isAisle);
            document.getElementById('ui').classList.toggle('sq-mode', isSquall);
            document.getElementById('ui').classList.toggle('w31-mode', isWin31);
            const hint = document.getElementById('hint');
            if (!hint.dataset.orbit) hint.dataset.orbit = hint.innerHTML;
            hint.innerHTML = isNP
                ? 'arrows or a/d to walk &nbsp;·&nbsp; space to jump'
                : isHockey
                ? 'enter to start &nbsp;·&nbsp; arrows to skate &nbsp;·&nbsp; z shoot &nbsp;·&nbsp; x pass &nbsp;·&nbsp; c check &nbsp;·&nbsp; tab switch'
                : isColdFront
                ? 'enter to start &nbsp;·&nbsp; arrows to move &nbsp;·&nbsp; z punch &nbsp;·&nbsp; x kick &nbsp;·&nbsp; c jump'
                : isYardDash
                ? 'enter to start &nbsp;·&nbsp; arrows to run &nbsp;·&nbsp; z jump &nbsp;·&nbsp; x dash &nbsp;·&nbsp; down roll'
                : isBridle
                ? 'enter to start &nbsp;·&nbsp; arrows to move &nbsp;·&nbsp; z axe &nbsp;·&nbsp; x jump or mount &nbsp;·&nbsp; c magic'
                : isSalt
                ? 'enter to start &nbsp;·&nbsp; arrows to steer &nbsp;·&nbsp; up gas &nbsp;·&nbsp; down brake &nbsp;·&nbsp; z kick &nbsp;·&nbsp; x draft'
                : isAisle
                ? 'enter to start &nbsp;·&nbsp; arrows to move and aim &nbsp;·&nbsp; z fire &nbsp;·&nbsp; x jump &nbsp;·&nbsp; c lock &nbsp;·&nbsp; down crouch'
                : isSquall
                ? 'enter to start &nbsp;·&nbsp; arrows to fly &nbsp;·&nbsp; z fire &nbsp;·&nbsp; x bomb &nbsp;·&nbsp; c swap &nbsp;·&nbsp; up or down picks easy or normal'
                : isWin31
                ? 'ok to log on &nbsp;·&nbsp; open a group &nbsp;·&nbsp; file, exit windows returns to the room'
                : isPasture
                ? 'click a horse or the gate &nbsp;·&nbsp; clark comes to look'
                : isShop
                ? 'click a pedal for the price &nbsp;·&nbsp; click the amp and clark looks over'
                : isRoom ? hint.dataset.orbit
                : 'drag to orbit &nbsp;·&nbsp; scroll to zoom &nbsp;·&nbsp; pet clark &nbsp;·&nbsp; click the monitor';
            refreshTouchHint(th);
            renderer.domElement.setAttribute('aria-label', isHockey
                ? 'Blue Line. A 16-bit ice hockey game. Enter to start, arrows to skate, Z to shoot, X to pass, C to check, Tab to switch.'
                : isColdFront
                ? 'Cold Front. A 16-bit street brawler. Enter to start, arrows to move, Z to punch, X to kick, C to jump.'
                : isYardDash
                ? 'Yard Dash. A 16-bit backyard run. Enter to start, arrows to run, Z to jump, X to dash, Down to roll.'
                : isBridle
                ? 'Bridle Road. A 16-bit pasture hack-and-slash. Enter to start, arrows to move, Z to swing, X to jump or mount, C for magic.'
                : isSalt
                ? 'Salt Line. A 16-bit night road race. Enter to start, arrows to steer, Up for gas, Down to brake, Z to kick, X for a draft burst.'
                : isAisle
                ? 'Cold Aisle. A 16-bit run-and-gun. Enter to start, arrows to move and aim, Z to fire, X to jump, C to lock, Down to crouch.'
                : isSquall
                ? 'Squall Line. A 16-bit flying shooter. Enter to start, arrows to fly, Z to fire, X to bomb, C to swap weapons.'
                : isWin31
                ? 'Windows for Workgroups 3.11. Log on, then open Program Manager apps. File, Exit Windows returns to the room.'
                : isPasture
                ? 'The pasture. Blade, Frank, Murray, and Tilly. Click a horse, or click the gate and Clark comes to the fence.'
                : isShop
                ? 'The shop. A December bench of used gear. Click a pedal for the price, or click the amp and Clark looks over.'
                : isRoom
                ? 'Interactive 3D scene. Drag to orbit, scroll to zoom, pet Clark, click his bed, click the monitor, the guitar, the window, the lights, or the rack.'
                : 'Interactive 3D scene. Drag to orbit, scroll to zoom, pet Clark, click the monitor.');
            if (isNP) {
                controls.enabled = false;
                controls.autoRotate = false;
                npFrameCamera();
            }
            if (isCart) {
                controls.enabled = false;
                controls.autoRotate = false;
            }
            // Button clicks and `theme` in the terminal push a history entry.
            // Hash-driven calls (load, back, forward, a typed hash) do not,
            // so a shared alias like #christmas is left as the visitor sent it.
            if (!fromHash && themeFromHash() !== th) {
                history.pushState({ world: th }, '', '#' + WORLD_SLUG[th]);
            }
        };
        let yardDashLoad = null;
        const ensureYardDash = () => {
            if (window.AlanYardDash) {
                if (theme === 'yardDash') window.AlanYardDash.setActive(true);
                return;
            }
            if (yardDashLoad) return;
            yardDashLoad = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = '/yarddash.js';
                s.onload = () => resolve(window.AlanYardDash);
                s.onerror = reject;
                document.body.appendChild(s);
            }).then(api => {
                if (theme === 'yardDash' && api) api.setActive(true);
            }).catch(() => { yardDashLoad = null; });
        };
        let bridleRoadLoad = null;
        const ensureBridleRoad = () => {
            if (window.AlanBridleRoad) {
                if (theme === 'bridleRoad') window.AlanBridleRoad.setActive(true);
                return;
            }
            if (bridleRoadLoad) return;
            bridleRoadLoad = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = '/bridleroad.js';
                s.onload = () => resolve(window.AlanBridleRoad);
                s.onerror = reject;
                document.body.appendChild(s);
            }).then(api => {
                if (theme === 'bridleRoad' && api) api.setActive(true);
            }).catch(() => { bridleRoadLoad = null; });
        };
        let saltLineLoad = null;
        const ensureSaltLine = () => {
            if (window.AlanSaltLine) {
                if (theme === 'saltLine') window.AlanSaltLine.setActive(true);
                return;
            }
            if (saltLineLoad) return;
            saltLineLoad = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = '/saltline.js';
                s.onload = () => resolve(window.AlanSaltLine);
                s.onerror = reject;
                document.body.appendChild(s);
            }).then(api => {
                if (theme === 'saltLine' && api) api.setActive(true);
            }).catch(() => { saltLineLoad = null; });
        };
        let coldAisleLoad = null;
        const ensureColdAisle = () => {
            if (window.AlanColdAisle) {
                if (theme === 'coldAisle') window.AlanColdAisle.setActive(true);
                return;
            }
            if (coldAisleLoad) return;
            coldAisleLoad = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = '/coldaisle.js';
                s.onload = () => resolve(window.AlanColdAisle);
                s.onerror = reject;
                document.body.appendChild(s);
            }).then(api => {
                if (theme === 'coldAisle' && api) api.setActive(true);
            }).catch(() => { coldAisleLoad = null; });
        };
        let squallLineLoad = null;
        const ensureSquallLine = () => {
            if (window.AlanSquallLine) {
                if (theme === 'squallLine') window.AlanSquallLine.setActive(true);
                return;
            }
            if (squallLineLoad) return;
            squallLineLoad = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = '/squallline.js';
                s.onload = () => resolve(window.AlanSquallLine);
                s.onerror = reject;
                document.body.appendChild(s);
            }).then(api => {
                if (theme === 'squallLine' && api) api.setActive(true);
            }).catch(() => { squallLineLoad = null; });
        };
        worldBtns.forEach(btn => btn.addEventListener('click', () => setTheme(btn.dataset.world)));
        if (window.AlanWin31) window.AlanWin31.bindHost({
            goWorld: name => setTheme(name),
            soundOn: () => soundOn,
        });

        // ── River soundscape: synthesized, no audio files ──
        // Brown noise through a lowpass = the constant spillway rush;
        // short descending oscillator sweeps = songbirds on the banks.
        let audioCtx = null, rushGain = null, windGain = null, buzzGain = null, crackleGain = null, humGain = null, cityGain = null, engineGain = null, noiseBuf = null, soundOn = false;
        let rmNextSiren = 25, fsNextChirp = 4, fsNextOwl = 14, npNextBells = 18, spNextBeep = 6;
        let psNextBird = 6;
        let rmMusicGain=null;
        const rmPlayChord=()=>{
            const chords=[[130.81,164.81,196,246.94],[110,164.81,220,261.63],[87.31,146.83,174.61,220],[98,146.83,196,246.94]];
            const st=audioCtx.currentTime+0.02,notes=chords[rmChordIndex++%chords.length];
            notes.forEach((f,i)=>{
                const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
                osc.type='sine';osc.frequency.value=f;
                gain.gain.setValueAtTime(0,st+i*0.15);gain.gain.linearRampToValueAtTime(0.035,st+i*0.15+0.04);
                gain.gain.exponentialRampToValueAtTime(0.0001,st+3.7);
                osc.connect(gain).connect(rmMusicGain);osc.start(st+i*0.15);osc.stop(st+3.8);
                osc.onended=()=>{osc.disconnect();gain.disconnect();};
            });
        };
        // A short down-strum. Triangle through a closing lowpass, plus a pick click.
        const rmPlayGuitar = notes => {
            if (!audioCtx || !noiseBuf) return;
            const st = audioCtx.currentTime + 0.02;
            notes.forEach((f, i) => {
                const t0 = st + i * 0.02;
                const osc = audioCtx.createOscillator();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(f, t0);
                osc.frequency.exponentialRampToValueAtTime(f * 0.985, t0 + 0.45);
                const lp = audioCtx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(2200, t0);
                lp.frequency.exponentialRampToValueAtTime(700, t0 + 0.35);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0.0001, t0);
                g.gain.exponentialRampToValueAtTime(0.04, t0 + 0.012);
                g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
                osc.connect(lp).connect(g).connect(audioCtx.destination);
                osc.start(t0);
                osc.stop(t0 + 1.2);
                osc.onended = () => { osc.disconnect(); lp.disconnect(); g.disconnect(); };
            });
            const noise = audioCtx.createBufferSource();
            noise.buffer = noiseBuf;
            const hp = audioCtx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.value = 1600;
            const ng = audioCtx.createGain();
            ng.gain.setValueAtTime(0.0001, st);
            ng.gain.exponentialRampToValueAtTime(0.025, st + 0.006);
            ng.gain.exponentialRampToValueAtTime(0.0001, st + 0.05);
            noise.connect(hp).connect(ng).connect(audioCtx.destination);
            noise.start(st);
            noise.stop(st + 0.06);
            noise.onended = () => { noise.disconnect(); hp.disconnect(); ng.disconnect(); };
        };
        // A short gated note for whichever pedal is on the card, plus the footswitch.
        const shopPlayListing = freq => {
            if (!audioCtx || !noiseBuf) return;
            const st = audioCtx.currentTime + 0.02;
            const osc = audioCtx.createOscillator();
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, st);
            osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.92), st + 0.28);
            const lp = audioCtx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(1800, st);
            lp.frequency.exponentialRampToValueAtTime(280, st + 0.3);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0.0001, st);
            g.gain.exponentialRampToValueAtTime(0.03, st + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, st + 0.42);
            osc.connect(lp).connect(g).connect(audioCtx.destination);
            osc.start(st);
            osc.stop(st + 0.45);
            osc.onended = () => { osc.disconnect(); lp.disconnect(); g.disconnect(); };
            const noise = audioCtx.createBufferSource();
            noise.buffer = noiseBuf;
            const hp = audioCtx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.value = 900;
            const ng = audioCtx.createGain();
            ng.gain.setValueAtTime(0.0001, st);
            ng.gain.exponentialRampToValueAtTime(0.02, st + 0.004);
            ng.gain.exponentialRampToValueAtTime(0.0001, st + 0.03);
            noise.connect(hp).connect(ng).connect(audioCtx.destination);
            noise.start(st);
            noise.stop(st + 0.04);
            noise.onended = () => { noise.disconnect(); hp.disconnect(); ng.disconnect(); };
        };
        // The combo coughing out one low note.
        const shopThump = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.01;
            const osc = audioCtx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(78, st);
            osc.frequency.exponentialRampToValueAtTime(42, st + 0.28);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0.0001, st);
            g.gain.exponentialRampToValueAtTime(0.05, st + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, st + 0.4);
            osc.connect(g).connect(audioCtx.destination);
            osc.start(st);
            osc.stop(st + 0.42);
            osc.onended = () => { osc.disconnect(); g.disconnect(); };
        };
        // A small click when the string lights change. Quiet, so the room stays a room.
        const rmPlayLightTick = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.01;
            const osc = audioCtx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(740, st);
            osc.frequency.exponentialRampToValueAtTime(360, st + 0.07);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0.0001, st);
            g.gain.exponentialRampToValueAtTime(0.028, st + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
            osc.connect(g).connect(audioCtx.destination);
            osc.start(st);
            osc.stop(st + 0.1);
            osc.onended = () => { osc.disconnect(); g.disconnect(); };
        };
        // A low hum and a few soft clicks. Quiet, and only while sound is on.
        const rmPlayTrace = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.015;
            const osc = audioCtx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(96, st);
            osc.frequency.linearRampToValueAtTime(128, st + 0.4);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0.0001, st);
            g.gain.exponentialRampToValueAtTime(0.02, st + 0.05);
            g.gain.exponentialRampToValueAtTime(0.0001, st + 1.3);
            osc.connect(g).connect(audioCtx.destination);
            osc.start(st);
            osc.stop(st + 1.35);
            osc.onended = () => { osc.disconnect(); g.disconnect(); };
            for (let i = 0; i < 4; i++) {
                const t0 = st + 0.1 + i * 0.24;
                const click = audioCtx.createOscillator();
                click.type = 'sine';
                click.frequency.setValueAtTime(920 - i * 50, t0);
                click.frequency.exponentialRampToValueAtTime(380, t0 + 0.03);
                const cg = audioCtx.createGain();
                cg.gain.setValueAtTime(0.0001, t0);
                cg.gain.exponentialRampToValueAtTime(0.014, t0 + 0.004);
                cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
                click.connect(cg).connect(audioCtx.destination);
                click.start(t0);
                click.stop(t0 + 0.05);
                click.onended = () => { click.disconnect(); cg.disconnect(); };
            }
        };
        const buildAudio = () => {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            rmMusicGain=audioCtx.createGain();rmMusicGain.gain.value=0;rmMusicGain.connect(audioCtx.destination);
            const len = audioCtx.sampleRate * 2;
            noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
            const d = noiseBuf.getChannelData(0);
            let last = 0;
            for (let i = 0; i < len; i++) {
                const w = Math.random() * 2 - 1;
                last = (last + 0.02 * w) / 1.02;
                d[i] = last * 3.5;
            }
            // spillway rush: brown noise, low and heavy
            const src = audioCtx.createBufferSource();
            src.buffer = noiseBuf;
            src.loop = true;
            const lp = audioCtx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 650;
            lp.Q.value = 0.4;
            rushGain = audioCtx.createGain();
            rushGain.gain.value = 0;
            src.connect(lp).connect(rushGain).connect(audioCtx.destination);
            src.start();
            // storm wind: the same noise pushed up into a hiss
            const wsrc = audioCtx.createBufferSource();
            wsrc.buffer = noiseBuf;
            wsrc.loop = true;
            wsrc.playbackRate.value = 1.7;
            const bp = audioCtx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.value = 800;
            bp.Q.value = 0.5;
            windGain = audioCtx.createGain();
            windGain.gain.value = 0;
            wsrc.connect(bp).connect(windGain).connect(audioCtx.destination);
            wsrc.start();
            // bee chorus: detuned saws around wingbeat frequency, softly filtered
            buzzGain = audioCtx.createGain();
            buzzGain.gain.value = 0;
            const buzzLp = audioCtx.createBiquadFilter();
            buzzLp.type = 'lowpass';
            buzzLp.frequency.value = 520;
            buzzLp.connect(buzzGain).connect(audioCtx.destination);
            [196, 207, 221].forEach(f => {
                const o = audioCtx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.value = f;
                const og = audioCtx.createGain();
                og.gain.value = 0.33;
                const wob = audioCtx.createOscillator();
                wob.frequency.value = 0.6 + Math.random();
                const wobG = audioCtx.createGain();
                wobG.gain.value = 5;
                wob.connect(wobG).connect(o.frequency);
                o.connect(og).connect(buzzLp);
                o.start();
                wob.start();
            });
            // hearth fire: bright filtered noise, jittered in the gain loop
            const csrc = audioCtx.createBufferSource();
            csrc.buffer = noiseBuf;
            csrc.loop = true;
            csrc.playbackRate.value = 2.3;
            const chp = audioCtx.createBiquadFilter();
            chp.type = 'highpass';
            chp.frequency.value = 1400;
            crackleGain = audioCtx.createGain();
            crackleGain.gain.value = 0;
            csrc.connect(chp).connect(crackleGain).connect(audioCtx.destination);
            csrc.start();
            // fluorescent ballast hum: mains frequency plus its first overtone
            humGain = audioCtx.createGain();
            humGain.gain.value = 0;
            [120, 240].forEach((hf, hi) => {
                const ho = audioCtx.createOscillator();
                ho.type = 'sine';
                ho.frequency.value = hf;
                const hg = audioCtx.createGain();
                hg.gain.value = hi === 0 ? 0.7 : 0.3;
                ho.connect(hg).connect(humGain);
                ho.start();
            });
            humGain.connect(audioCtx.destination);
            // distant city hum: low, barely-there traffic rumble through the window
            const citySrc = audioCtx.createBufferSource();
            citySrc.buffer = noiseBuf;
            citySrc.loop = true;
            citySrc.playbackRate.value = 0.55;
            const cityLp = audioCtx.createBiquadFilter();
            cityLp.type = 'lowpass';
            cityLp.frequency.value = 220;
            cityGain = audioCtx.createGain();
            cityGain.gain.value = 0;
            citySrc.connect(cityLp).connect(cityGain).connect(audioCtx.destination);
            citySrc.start();
            // spaceship engine: a low detuned drone plus filtered air-handling hiss
            engineGain = audioCtx.createGain();
            engineGain.gain.value = 0;
            [55, 82.5].forEach((ef, ei) => {
                const eo = audioCtx.createOscillator();
                eo.type = 'sawtooth';
                eo.frequency.value = ef;
                const eg = audioCtx.createGain();
                eg.gain.value = ei === 0 ? 0.6 : 0.25;
                eo.connect(eg).connect(engineGain);
                eo.start();
            });
            const esrc = audioCtx.createBufferSource();
            esrc.buffer = noiseBuf;
            esrc.loop = true;
            const elp = audioCtx.createBiquadFilter();
            elp.type = 'bandpass';
            elp.frequency.value = 1800;
            elp.Q.value = 0.6;
            const eHissGain = audioCtx.createGain();
            eHissGain.gain.value = 0.15;
            esrc.connect(elp).connect(eHissGain).connect(engineGain);
            esrc.start();
            engineGain.connect(audioCtx.destination);
        };
        // a VHS rewinding behind the counter: rising whirr, clunk at the end
        const rewind = () => {
            if (!audioCtx || !noiseBuf) return;
            const st = audioCtx.currentTime + 0.05;
            const rsrc = audioCtx.createBufferSource();
            rsrc.buffer = noiseBuf;
            rsrc.loop = true;
            rsrc.playbackRate.setValueAtTime(0.8, st);
            rsrc.playbackRate.exponentialRampToValueAtTime(2.6, st + 1.6);
            const rbp = audioCtx.createBiquadFilter();
            rbp.type = 'bandpass';
            rbp.frequency.setValueAtTime(600, st);
            rbp.frequency.exponentialRampToValueAtTime(2400, st + 1.6);
            rbp.Q.value = 2.5;
            const rg = audioCtx.createGain();
            rg.gain.setValueAtTime(0, st);
            rg.gain.linearRampToValueAtTime(0.05, st + 0.25);
            rg.gain.setValueAtTime(0.05, st + 1.55);
            rg.gain.linearRampToValueAtTime(0, st + 1.72);
            rsrc.connect(rbp).connect(rg).connect(audioCtx.destination);
            rsrc.start(st);
            rsrc.stop(st + 1.8);
            // the clunk
            const ko = audioCtx.createOscillator();
            ko.type = 'square';
            ko.frequency.value = 90;
            const kg = audioCtx.createGain();
            kg.gain.setValueAtTime(0, st + 1.72);
            kg.gain.linearRampToValueAtTime(0.05, st + 1.74);
            kg.gain.exponentialRampToValueAtTime(0.001, st + 1.82);
            ko.connect(kg).connect(audioCtx.destination);
            ko.start(st + 1.7);
            ko.stop(st + 1.85);
        };
        let vNextRewind = 9;
        // a fat bubble breaking the surface of the brew
        const gloop = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            const o = audioCtx.createOscillator();
            o.type = 'sine';
            const f0 = 260 + Math.random() * 160;
            o.frequency.setValueAtTime(f0, st);
            o.frequency.exponentialRampToValueAtTime(f0 * 0.45, st + 0.16);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0, st);
            g.gain.linearRampToValueAtTime(0.07, st + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.18);
            o.connect(g).connect(audioCtx.destination);
            o.start(st);
            o.stop(st + 0.2);
        };
        // thunder: a delayed low rumble that decays slowly
        const thunder = (delay, level = 0.9) => {
            if (!audioCtx || !noiseBuf) return;
            const st = audioCtx.currentTime + delay;
            const tsrc = audioCtx.createBufferSource();
            tsrc.buffer = noiseBuf;
            tsrc.loop = true;
            tsrc.playbackRate.value = 0.4;
            const tlp = audioCtx.createBiquadFilter();
            tlp.type = 'lowpass';
            tlp.frequency.value = 140;
            const tg = audioCtx.createGain();
            tg.gain.setValueAtTime(0, st);
            tg.gain.linearRampToValueAtTime(level, st + 0.08);
            tg.gain.exponentialRampToValueAtTime(0.001, st + 2.4 + Math.random() * 1.5);
            tsrc.connect(tlp).connect(tg).connect(audioCtx.destination);
            tsrc.start(st);
            tsrc.stop(st + 4.5);
        };
        const chirp = () => {
            if (!audioCtx) return;
            const t0 = audioCtx.currentTime;
            const notes = 2 + (Math.random() * 3 | 0);
            for (let i = 0; i < notes; i++) {
                const st = t0 + i * (0.16 + Math.random() * 0.1);
                const o = audioCtx.createOscillator();
                const g = audioCtx.createGain();
                const f0 = 2400 + Math.random() * 1400;
                o.frequency.setValueAtTime(f0, st);
                o.frequency.exponentialRampToValueAtTime(f0 * (0.6 + Math.random() * 0.25), st + 0.12);
                g.gain.setValueAtTime(0, st);
                g.gain.linearRampToValueAtTime(0.045, st + 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, st + 0.15);
                o.connect(g).connect(audioCtx.destination);
                o.start(st);
                o.stop(st + 0.17);
            }
        };
        // A horse's nicker is a soft flutter. Tilly gets the longer bray.
        const nicker = (donkey = false) => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            if (donkey) {
                const o = audioCtx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.setValueAtTime(170, st);
                o.frequency.linearRampToValueAtTime(390, st + 0.32);
                o.frequency.linearRampToValueAtTime(150, st + 0.85);
                o.frequency.setValueAtTime(210, st + 1.0);
                o.frequency.linearRampToValueAtTime(130, st + 1.65);
                const lp = audioCtx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.value = 880;
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0, st);
                g.gain.linearRampToValueAtTime(0.04, st + 0.08);
                g.gain.setValueAtTime(0.035, st + 0.7);
                g.gain.linearRampToValueAtTime(0.045, st + 1.0);
                g.gain.exponentialRampToValueAtTime(0.001, st + 1.8);
                o.connect(lp).connect(g).connect(audioCtx.destination);
                o.start(st);
                o.stop(st + 1.95);
                return;
            }
            for (let i = 0; i < 6; i++) {
                const t0 = st + i * 0.09;
                const o = audioCtx.createOscillator();
                o.type = 'sine';
                const f = 230 + Math.sin(i * 1.7) * 28;
                o.frequency.setValueAtTime(f, t0);
                o.frequency.exponentialRampToValueAtTime(f * 0.86, t0 + 0.08);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0, t0);
                g.gain.linearRampToValueAtTime(0.035, t0 + 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
                o.connect(g).connect(audioCtx.destination);
                o.start(t0);
                o.stop(t0 + 0.12);
            }
        };
        // foghorn: two slow detuned saws — deep, mournful, far away
        const foghorn = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.05;
            [86, 90.5].forEach(f => {
                const o = audioCtx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.value = f;
                const flp = audioCtx.createBiquadFilter();
                flp.type = 'lowpass';
                flp.frequency.value = 250;
                flp.Q.value = 0.7;
                const fg = audioCtx.createGain();
                fg.gain.setValueAtTime(0, st);
                fg.gain.linearRampToValueAtTime(0.16, st + 0.4);
                fg.gain.setValueAtTime(0.16, st + 1.9);
                fg.gain.exponentialRampToValueAtTime(0.001, st + 2.8);
                o.connect(flp).connect(fg).connect(audioCtx.destination);
                o.start(st);
                o.stop(st + 3);
            });
        };
        // Clark's howl: a swooping sine with vibrato — the classic beagle aroo
        const aroo = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            const o = audioCtx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(340, st);
            o.frequency.exponentialRampToValueAtTime(640, st + 0.35);
            o.frequency.setValueAtTime(640, st + 0.9);
            o.frequency.exponentialRampToValueAtTime(430, st + 1.5);
            const vib = audioCtx.createOscillator();
            vib.frequency.value = 6.5;
            const vibG = audioCtx.createGain();
            vibG.gain.value = 14;
            vib.connect(vibG).connect(o.frequency);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0, st);
            g.gain.linearRampToValueAtTime(0.055, st + 0.15);
            g.gain.setValueAtTime(0.055, st + 1.1);
            g.gain.exponentialRampToValueAtTime(0.001, st + 1.65);
            o.connect(g).connect(audioCtx.destination);
            o.start(st); vib.start(st);
            o.stop(st + 1.8); vib.stop(st + 1.8);
        };
        // a tropical gull over the lagoon: two falling cries
        const gull = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            [0, 0.38].forEach((off, i) => {
                const o = audioCtx.createOscillator();
                o.type = 'sine';
                const f0 = i ? 780 : 920;
                o.frequency.setValueAtTime(f0, st + off);
                o.frequency.exponentialRampToValueAtTime(f0 * 0.62, st + off + 0.28);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0, st + off);
                g.gain.linearRampToValueAtTime(0.038, st + off + 0.03);
                g.gain.exponentialRampToValueAtTime(0.001, st + off + 0.32);
                o.connect(g).connect(audioCtx.destination);
                o.start(st + off);
                o.stop(st + off + 0.35);
            });
        };
        // a coconut or pelican hitting the lagoon
        const splash = () => {
            if (!audioCtx || !noiseBuf) return;
            const st = audioCtx.currentTime + 0.02;
            const src = audioCtx.createBufferSource();
            src.buffer = noiseBuf;
            src.playbackRate.value = 1.8;
            const hp = audioCtx.createBiquadFilter();
            hp.type = 'highpass'; hp.frequency.value = 600;
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0, st);
            g.gain.linearRampToValueAtTime(0.07, st + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
            src.connect(hp).connect(g).connect(audioCtx.destination);
            src.start(st); src.stop(st + 0.32);
        };
        // a pack beagle opening on the line — shorter, pitched aroo
        const bay = (pitch = 1) => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            const o = audioCtx.createOscillator();
            o.type = 'sine';
            const p = 0.85 + pitch * 0.35;
            o.frequency.setValueAtTime(280 * p, st);
            o.frequency.exponentialRampToValueAtTime(560 * p, st + 0.18);
            o.frequency.setValueAtTime(560 * p, st + 0.45);
            o.frequency.exponentialRampToValueAtTime(360 * p, st + 0.85);
            const vib = audioCtx.createOscillator();
            vib.frequency.value = 7.2;
            const vibG = audioCtx.createGain();
            vibG.gain.value = 16;
            vib.connect(vibG).connect(o.frequency);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0, st);
            g.gain.linearRampToValueAtTime(0.042, st + 0.08);
            g.gain.setValueAtTime(0.042, st + 0.5);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.95);
            o.connect(g).connect(audioCtx.destination);
            o.start(st); vib.start(st);
            o.stop(st + 1.05); vib.stop(st + 1.05);
        };
        // two-tone hunting whistle
        const whistle = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            [0, 0.16].forEach((off, i) => {
                const o = audioCtx.createOscillator();
                o.type = 'sine';
                const f0 = i ? 1760 : 1480;
                o.frequency.setValueAtTime(f0, st + off);
                o.frequency.linearRampToValueAtTime(f0 * 1.06, st + off + 0.11);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0, st + off);
                g.gain.linearRampToValueAtTime(0.04, st + off + 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, st + off + 0.14);
                o.connect(g).connect(audioCtx.destination);
                o.start(st + off);
                o.stop(st + off + 0.16);
            });
        };
        // an owl up in the maples: two soft breathy hoots
        const owl = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            [0, 0.62].forEach((off, i) => {
                const o = audioCtx.createOscillator();
                o.type = 'sine';
                const f0 = i ? 300 : 340;
                o.frequency.setValueAtTime(f0, st + off);
                o.frequency.linearRampToValueAtTime(f0 * 0.86, st + off + 0.32);
                const vib2 = audioCtx.createOscillator();
                vib2.frequency.value = 11;
                const vg2 = audioCtx.createGain();
                vg2.gain.value = 5;
                vib2.connect(vg2).connect(o.frequency);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0, st + off);
                g.gain.linearRampToValueAtTime(i ? 0.05 : 0.038, st + off + 0.09);
                g.gain.exponentialRampToValueAtTime(0.001, st + off + 0.42);
                o.connect(g).connect(audioCtx.destination);
                o.start(st + off); vib2.start(st + off);
                o.stop(st + off + 0.45); vib2.stop(st + off + 0.45);
            });
        };
        // a witch's cackle: three descending warbly blips
        const cackle = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            [0, 0.14, 0.28].forEach((off, i) => {
                const o = audioCtx.createOscillator();
                o.type = 'sawtooth';
                const f0 = 620 - i * 90;
                o.frequency.setValueAtTime(f0, st + off);
                o.frequency.setValueAtTime(f0 * 0.7, st + off + 0.05);
                o.frequency.setValueAtTime(f0 * 0.85, st + off + 0.09);
                const lp5 = audioCtx.createBiquadFilter();
                lp5.type = 'lowpass';
                lp5.frequency.value = 1400;
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0, st + off);
                g.gain.linearRampToValueAtTime(0.045, st + off + 0.015);
                g.gain.exponentialRampToValueAtTime(0.001, st + off + 0.16);
                o.connect(lp5).connect(g).connect(audioCtx.destination);
                o.start(st + off);
                o.stop(st + off + 0.18);
            });
        };
        // a police siren, far off across the rooftops
        const siren = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.05;
            const o = audioCtx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(520, st);
            o.frequency.linearRampToValueAtTime(760, st + 1.1);
            o.frequency.linearRampToValueAtTime(520, st + 2.2);
            o.frequency.linearRampToValueAtTime(760, st + 3.3);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0, st);
            g.gain.linearRampToValueAtTime(0.018, st + 0.3);
            g.gain.setValueAtTime(0.018, st + 3.0);
            g.gain.linearRampToValueAtTime(0, st + 3.6);
            o.connect(g).connect(audioCtx.destination);
            o.start(st);
            o.stop(st + 3.7);
        };
        // A quiet breath while Clark is curled up. Only if sound is already on.
        const snore = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            const o = audioCtx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(78, st);
            o.frequency.linearRampToValueAtTime(128, st + 0.28);
            o.frequency.linearRampToValueAtTime(64, st + 0.85);
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0.0001, st);
            g.gain.exponentialRampToValueAtTime(0.018, st + 0.16);
            g.gain.exponentialRampToValueAtTime(0.0001, st + 0.95);
            o.connect(g).connect(audioCtx.destination);
            o.start(st);
            o.stop(st + 1);
            o.onended = () => { o.disconnect(); g.disconnect(); };
        };
        // sleigh bells jingling somewhere near the workshop
        const bells = () => {
            if (!audioCtx) return;
            const st0 = audioCtx.currentTime + 0.02;
            const n = 4 + (Math.random() * 3 | 0);
            for (let i = 0; i < n; i++) {
                const st = st0 + i * (0.09 + Math.random() * 0.05);
                [1400, 2100].forEach(f => {
                    const o = audioCtx.createOscillator();
                    o.type = 'sine';
                    o.frequency.value = f * (0.98 + Math.random() * 0.04);
                    const g = audioCtx.createGain();
                    g.gain.setValueAtTime(0, st);
                    g.gain.linearRampToValueAtTime(0.05, st + 0.005);
                    g.gain.exponentialRampToValueAtTime(0.001, st + 0.3);
                    o.connect(g).connect(audioCtx.destination);
                    o.start(st);
                    o.stop(st + 0.32);
                });
            }
        };
        // a soft electronic blip from the console
        const beep = () => {
            if (!audioCtx) return;
            const st = audioCtx.currentTime + 0.02;
            const o = audioCtx.createOscillator();
            o.type = 'sine';
            o.frequency.value = 880 + Math.random() * 440;
            const g = audioCtx.createGain();
            g.gain.setValueAtTime(0, st);
            g.gain.linearRampToValueAtTime(0.032, st + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
            o.connect(g).connect(audioCtx.destination);
            o.start(st);
            o.stop(st + 0.16);
        };
        const soundBtn = document.getElementById('sound-btn');
        soundBtn.addEventListener('click', () => {
            soundOn = !soundOn;
            if (soundOn && !audioCtx) buildAudio();
            if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
            soundBtn.classList.toggle('on', soundOn);
            soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
        });

        // ═══════════════════════════════
        //  CLICK INTERACTIONS
        // ═══════════════════════════════

        // Hearts that float up when the beagle gets pets
        const heartCv = mkCanvas(64, 64);
        {
            const hc = heartCv.getContext('2d');
            hc.fillStyle = '#ff6fa0';
            hc.beginPath();
            hc.moveTo(32, 56);
            hc.bezierCurveTo(4, 34, 10, 8, 32, 22);
            hc.bezierCurveTo(54, 8, 60, 34, 32, 56);
            hc.fill();
        }
        const heartTex = new THREE.CanvasTexture(heartCv);
        const hearts = [];
        for (let i = 0; i < 3; i++) {
            const spr = new THREE.Sprite(new THREE.SpriteMaterial({
                map: heartTex, transparent: true, opacity: 0, depthWrite: false }));
            spr.scale.setScalar(0.11);
            spr.visible = false;
            scene.add(spr);
            hearts.push(spr);
        }
        let petStart = -10, petUntil = -10;

        // Name tag that hovers over Clark for a bit after a click
        const clarkTagCv = mkCanvas(220, 72);
        {
            const tc = clarkTagCv.getContext('2d');
            tc.textAlign = 'center';
            tc.font = 'bold 34px sans-serif';
            tc.lineWidth = 8;
            tc.strokeStyle = 'rgba(10,10,14,0.85)';
            tc.strokeText('Clark', 110, 46);
            tc.fillStyle = '#ffe8b0';
            tc.fillText('Clark', 110, 46);
        }
        const clarkTagTex = new THREE.CanvasTexture(clarkTagCv);
        const clarkTag = new THREE.Sprite(new THREE.SpriteMaterial({
            map: clarkTagTex, transparent: true, opacity: 0, depthWrite: false }));
        clarkTag.scale.set(0.42, 0.14, 1);
        clarkTag.visible = false;
        scene.add(clarkTag);
        let labelUntil = -10;
        const petDog = () => {
            const tn = clock.getElapsedTime();
            petStart = tn;
            petUntil = tn + 2.6;
            labelUntil = tn + 15;
            // A pet wakes him. The dream can wait.
            if (dogState.mode === 'inBed' || dogState.mode === 'goingToBed') {
                dogState.mode = 'walking';
                dogState.modeStart = tn;
                dogState.walkUntil = tn + 24;
            }
        };

        // While he sleeps, a thought of some other world floats up beside him.
        const paintDream = (title, draw) => {
            const cv = mkCanvas(400, 360);
            const g = cv.getContext('2d');
            const blob = (x, y, rx, ry, rot = 0) => {
                g.beginPath();
                g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
                g.fill();
            };
            g.fillStyle = 'rgba(28, 22, 16, 0.28)';
            blob(208, 168, 146, 108);
            blob(104, 268, 28, 20, 0.4);
            blob(72, 312, 13, 11);
            g.fillStyle = '#f4ead8';
            blob(200, 156, 140, 100);
            blob(88, 186, 50, 38);
            blob(308, 178, 48, 36);
            blob(200, 82, 64, 38);
            blob(96, 258, 24, 16, 0.3);
            blob(68, 304, 11, 9);
            draw(g);
            g.fillStyle = 'rgba(92, 112, 158, 0.92)';
            g.textAlign = 'left';
            g.font = '700 26px sans-serif';
            g.fillText('z', 274, 92);
            g.font = '700 18px sans-serif';
            g.fillText('z', 296, 74);
            g.font = '700 13px sans-serif';
            g.fillText('z', 312, 60);
            g.fillStyle = '#3c342c';
            g.textAlign = 'center';
            let size = 42;
            g.font = `600 ${size}px sans-serif`;
            while (size > 22 && g.measureText(title).width > 250) {
                size -= 2;
                g.font = `600 ${size}px sans-serif`;
            }
            g.fillText(title, 200, 232);
            const tex = new THREE.CanvasTexture(cv);
            tex.colorSpace = THREE.SRGBColorSpace;
            return { tex, pixels: g.getImageData(0, 0, cv.width, cv.height) };
        };
        const dreamCards = [
            ['room', 'the room', g => {
                g.strokeStyle = '#ff4d9a';
                g.lineWidth = 9;
                g.beginPath();
                g.arc(176, 124, 30, 0, Math.PI * 2);
                g.stroke();
                g.strokeStyle = '#3ad7ff';
                g.beginPath();
                g.arc(218, 124, 24, 0, Math.PI * 2);
                g.stroke();
            }],
            ['forest', 'the woods', g => {
                g.fillStyle = '#1e7a3a';
                g.beginPath();
                g.moveTo(200, 78);
                g.lineTo(242, 138);
                g.lineTo(158, 138);
                g.fill();
                g.beginPath();
                g.moveTo(200, 108);
                g.lineTo(256, 168);
                g.lineTo(144, 168);
                g.fill();
                g.fillStyle = '#6b4428';
                g.fillRect(190, 168, 20, 24);
            }],
            ['northPole', 'north pole', g => {
                g.strokeStyle = '#2f6f9a';
                g.lineWidth = 7;
                g.lineCap = 'round';
                g.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = i * Math.PI / 3 - Math.PI / 2;
                    g.moveTo(200, 128);
                    g.lineTo(200 + Math.cos(a) * 40, 128 + Math.sin(a) * 40);
                }
                g.stroke();
                g.fillStyle = '#e2b43a';
                g.beginPath();
                g.arc(200, 128, 7, 0, Math.PI * 2);
                g.fill();
            }],
            ['river', 'the river', g => {
                g.strokeStyle = '#1d6e86';
                g.lineWidth = 8;
                g.lineCap = 'round';
                [0, 18, 36].forEach(dy => {
                    g.beginPath();
                    g.moveTo(142, 112 + dy);
                    g.bezierCurveTo(168, 94 + dy, 184, 132 + dy, 210, 112 + dy);
                    g.bezierCurveTo(234, 96 + dy, 242, 132 + dy, 262, 114 + dy);
                    g.stroke();
                });
            }],
            ['apiary', 'the apiary', g => {
                g.fillStyle = '#e2a122';
                g.strokeStyle = '#8a5a10';
                g.lineWidth = 5;
                g.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = Math.PI / 6 + i * Math.PI / 3;
                    const x = 186 + Math.cos(a) * 32;
                    const y = 128 + Math.sin(a) * 32;
                    if (i) g.lineTo(x, y);
                    else g.moveTo(x, y);
                }
                g.closePath();
                g.fill();
                g.stroke();
                g.fillStyle = '#2a241c';
                g.fillRect(220, 118, 26, 9);
                g.fillRect(220, 132, 26, 9);
                g.beginPath();
                g.ellipse(232, 108, 10, 5, -0.5, 0, Math.PI * 2);
                g.fill();
            }],
            ['tavern', 'the tavern', g => {
                g.fillStyle = '#c46a32';
                g.fillRect(162, 104, 48, 58);
                g.fillStyle = '#f3e2c4';
                g.fillRect(168, 98, 36, 12);
                g.strokeStyle = '#c46a32';
                g.lineWidth = 7;
                g.beginPath();
                g.arc(214, 128, 14, -1.15, 1.15);
                g.stroke();
            }],
            ['video', 'video store', g => {
                g.fillStyle = '#1a1c22';
                g.fillRect(146, 104, 108, 58);
                g.fillStyle = '#f4e27a';
                g.fillRect(168, 114, 64, 30);
                g.fillStyle = '#ececf2';
                g.beginPath();
                g.arc(164, 132, 8, 0, Math.PI * 2);
                g.arc(236, 132, 8, 0, Math.PI * 2);
                g.fill();
            }],
            ['tillson', 'tillson st', g => {
                g.fillStyle = '#e06a18';
                g.beginPath();
                g.arc(200, 136, 36, 0, Math.PI * 2);
                g.fill();
                g.strokeStyle = '#9a4010';
                g.lineWidth = 4;
                g.beginPath();
                g.moveTo(200, 102);
                g.lineTo(200, 170);
                g.moveTo(180, 108);
                g.quadraticCurveTo(186, 136, 180, 164);
                g.moveTo(220, 108);
                g.quadraticCurveTo(214, 136, 220, 164);
                g.stroke();
                g.fillStyle = '#2f6a32';
                g.fillRect(192, 88, 16, 18);
            }],
            ['recall', 'total recall', g => {
                g.fillStyle = '#d24a32';
                g.beginPath();
                g.arc(200, 130, 38, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = '#8e2e22';
                g.beginPath();
                g.ellipse(188, 118, 18, 9, -0.4, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = '#f0d2a8';
                g.beginPath();
                g.arc(218, 112, 5, 0, Math.PI * 2);
                g.fill();
            }],
            ['hunt', 'the hunt', g => {
                g.fillStyle = '#f4f1ea';
                g.fillRect(176, 78, 16, 46);
                g.fillRect(206, 78, 16, 46);
                g.fillStyle = '#f4b4c4';
                g.fillRect(180, 112, 8, 24);
                g.fillRect(210, 112, 8, 24);
                g.fillStyle = '#f4f1ea';
                g.beginPath();
                g.arc(200, 146, 22, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = '#2a241c';
                g.beginPath();
                g.arc(192, 144, 3, 0, Math.PI * 2);
                g.arc(208, 144, 3, 0, Math.PI * 2);
                g.fill();
            }],
            ['pasture', 'the pasture', g => {
                g.fillStyle = '#6a3d22';
                g.beginPath();
                g.ellipse(178, 140, 40, 18, 0, 0, Math.PI * 2);
                g.fill();
                g.fillRect(200, 114, 14, 30);
                g.beginPath();
                g.ellipse(222, 110, 18, 11, 0.2, 0, Math.PI * 2);
                g.fill();
                g.fillRect(232, 106, 18, 7);
                [146, 162, 186, 202].forEach(x => g.fillRect(x, 150, 7, 26));
                g.fillStyle = '#2c1810';
                g.fillRect(204, 96, 8, 22);
            }],
            ['shop', 'the shop', g => {
                g.fillStyle = '#1c1e22';
                g.fillRect(156, 100, 88, 72);
                g.fillStyle = '#5a4034';
                g.fillRect(166, 110, 68, 48);
                g.fillStyle = '#ff8a3a';
                g.beginPath();
                g.arc(228, 116, 5, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = '#e07028';
                g.fillRect(188, 164, 30, 16);
            }],
            ['hockey', 'blue line', g => {
                g.fillStyle = '#d7e7f4';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#d02030';
                g.fillRect(150, 128, 100, 4);
                g.fillStyle = '#2450d0';
                g.fillRect(150, 108, 100, 3);
                g.fillRect(150, 150, 100, 3);
                g.fillStyle = '#3d7dff';
                g.fillRect(188, 118, 10, 14);
                g.fillStyle = '#e23a32';
                g.fillRect(206, 136, 10, 14);
                g.fillStyle = '#111';
                g.fillRect(198, 130, 5, 3);
            }],
            ['win31', 'win 3.11', g => {
                g.fillStyle = '#008080';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#c0c0c0';
                g.fillRect(162, 102, 76, 58);
                g.fillStyle = '#000080';
                g.fillRect(162, 102, 76, 10);
                g.fillStyle = '#ffffff';
                g.fillRect(166, 105, 6, 4);
                g.fillStyle = '#c0c0c0';
                g.fillRect(228, 105, 6, 4);
                g.fillStyle = '#000';
                g.fillRect(170, 120, 18, 14);
                g.fillRect(194, 120, 18, 14);
                g.fillRect(170, 140, 18, 12);
            }],
            ['saltLine', 'salt line', g => {
                g.fillStyle = '#0c1020';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#c47848';
                g.fillRect(150, 88, 100, 28);
                g.fillStyle = '#3a4454';
                g.fillRect(168, 116, 64, 60);
                g.fillStyle = '#d8d0b0';
                g.fillRect(196, 124, 6, 44);
                g.fillStyle = '#c45a28';
                g.fillRect(186, 148, 22, 12);
            }],
            ['bridleRoad', 'bridle road', g => {
                g.fillStyle = '#1a1430';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#3a4a28';
                g.fillRect(150, 148, 100, 28);
                g.fillStyle = '#2a2420';
                g.fillRect(168, 132, 28, 14);
                g.fillStyle = '#c45a28';
                g.fillRect(176, 122, 10, 12);
                g.fillStyle = '#d8c8a8';
                g.fillRect(190, 128, 8, 6);
            }],
            ['yardDash', 'yard dash', g => {
                g.fillStyle = '#c47848';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#3d4f7a';
                g.fillRect(150, 88, 100, 52);
                g.fillStyle = '#4a6a2c';
                g.fillRect(150, 148, 100, 28);
                g.fillStyle = '#ac6c36';
                g.fillRect(176, 132, 22, 14);
                g.fillStyle = '#efe8da';
                g.fillRect(190, 128, 10, 10);
                g.fillStyle = '#b42c20';
                g.fillRect(186, 136, 10, 3);
                g.fillStyle = '#221610';
                g.fillRect(178, 128, 14, 5);
            }],
            ['squallLine', 'squall line', g => {
                g.fillStyle = '#6aa0d8';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#c4a04a';
                g.fillRect(150, 148, 100, 28);
                g.fillStyle = '#3d7a28';
                g.fillRect(150, 144, 100, 6);
                g.fillStyle = '#e8c040';
                g.fillRect(176, 118, 28, 8);
                g.fillStyle = '#c45a28';
                g.fillRect(172, 120, 8, 5);
                g.fillStyle = '#7ce8ff';
                g.fillRect(196, 116, 6, 4);
                g.fillStyle = '#f4f0e0';
                g.fillRect(204, 114, 3, 12);
            }],
            ['coldAisle', 'cold aisle', g => {
                g.fillStyle = '#070b16';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#1a2844';
                g.fillRect(150, 88, 100, 52);
                g.fillStyle = '#2a3348';
                g.fillRect(150, 148, 100, 28);
                g.fillStyle = '#5ec8d0';
                g.fillRect(150, 148, 100, 3);
                g.fillStyle = '#2a6a78';
                g.fillRect(176, 122, 10, 18);
                g.fillStyle = '#e8c8a0';
                g.fillRect(178, 116, 6, 6);
                g.fillStyle = '#f0d060';
                g.fillRect(188, 128, 10, 3);
            }],
            ['coldFront', 'cold front', g => {
                g.fillStyle = '#1a2438';
                g.fillRect(150, 88, 100, 88);
                g.fillStyle = '#2a3348';
                g.fillRect(150, 140, 100, 36);
                g.fillStyle = '#d8e4f0';
                g.fillRect(150, 140, 100, 3);
                g.fillStyle = '#2ec8c0';
                g.fillRect(176, 118, 10, 18);
                g.fillStyle = '#c45a28';
                g.fillRect(206, 122, 10, 16);
                g.fillStyle = '#f0d878';
                g.fillRect(162, 104, 8, 8);
                g.fillRect(228, 108, 8, 8);
            }],
        ];
        const dreamPainted = dreamCards.map((card, i) => paintDream(card[1], dreamCards[i][2]));
        const dreamTextures = dreamPainted.map(p => p.tex);
        const dreamPixels = dreamPainted.map(p => p.pixels);
        const dreamThemes = dreamCards.map(card => card[0]);
        const dreamSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: dreamTextures[0], transparent: true, opacity: 0, depthWrite: false, fog: false,
        }));
        dreamSprite.center.set(0.17, 0.12);
        dreamSprite.visible = false;
        dreamSprite.renderOrder = 4;
        scene.add(dreamSprite);
        const dreamRight = new THREE.Vector3();
        let dreamCursor = -1;
        let dreamShown = 0;
        let dreamUntil = 0;
        let dreamOpacity = 0;
        let clarkSnoreAt = 0;
        const nextDreamIndex = () => {
            const start = dreamCursor < 0 ? (Math.random() * dreamThemes.length) | 0 : dreamCursor;
            for (let i = 1; i <= dreamThemes.length; i++) {
                const idx = (start + i) % dreamThemes.length;
                if (dreamThemes[idx] !== theme) return idx;
            }
            return (start + 1) % dreamThemes.length;
        };

        // Lamp click toggles it, remembering the last brightness
        const lampSliderEl = document.getElementById('lamp-slider');
        let lampPrev = 1.0;
        const toggleLamp = () => {
            if (params.lampBrightness > 0.03) {
                lampPrev = params.lampBrightness;
                params.lampBrightness = 0;
            } else {
                params.lampBrightness = lampPrev || 1.0;
            }
            lampSliderEl.value = params.lampBrightness;
        };

        // Tap the river → a startled salmon leaps right there
        let spook = null;
        const spookFish = p => {
            const z = THREE.MathUtils.clamp(p.z, RIV.damZ + 3.1, 28.6);
            spook = {
                x: THREE.MathUtils.clamp(p.x, rvLeft(z) + 0.3, rvRight(z) - 0.3),
                z,
                t0: null,
            };
        };

        // ═══════════════════════════════
        //  INTERACT FRAMEWORK — hover glow + click registry, shared by
        //  every world below. addInteract() registers a mesh/group as
        //  clickable; addEffect() runs a one-off timed animation.
        // ═══════════════════════════════
        const interactRecords = [];
        const interactMeshMap = new Map();
        const addInteract = (objOrArray, opts) => {
            const roots = Array.isArray(objOrArray) ? objOrArray : [objOrArray];
            const meshes = [];
            roots.forEach(o => o.traverse(c => { if (c.isMesh) meshes.push(c); }));
            const box3 = new THREE.Box3();
            meshes.forEach(m => box3.expandByObject(m));
            const sphere = box3.isEmpty() ? { radius: 0.14 } : box3.getBoundingSphere(new THREE.Sphere());
            const rec = {
                meshes, theme: opts.theme || 'global', onClick: opts.onClick,
                radius: Math.max(0.14, sphere.radius),
                followObj: opts.followObj || roots[0],
                when: opts.when || null,
            };
            interactRecords.push(rec);
            meshes.forEach(m => interactMeshMap.set(m, rec));
            return rec;
        };
        const activeEffects = [];
        const addEffect = fn => activeEffects.push(fn);

        // Clicks only — a drag that orbits the camera never triggers anything
        const raycaster = new THREE.Raycaster();
        const pointerV = new THREE.Vector2();
        let downX = 0, downY = 0;
        let hoverRec = null;
        const pickInteract = (clientX, clientY) => {
            pointerV.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
            raycaster.setFromCamera(pointerV, camera);
            const candidates = [];
            for (const rec of interactRecords) {
                if (rec.when && !rec.when()) continue;
                if (rec.theme === 'global' || rec.theme === theme) candidates.push(...rec.meshes);
            }
            const hits = raycaster.intersectObjects(candidates, false);
            // The dream is a picture, not a button. Opaque parts of it sit in
            // front of whatever is behind, so a click there doesn't fall through.
            if (dreamSprite.visible && dreamOpacity > 0.35 && dreamPixels[dreamShown]) {
                const bubbleHits = raycaster.intersectObject(dreamSprite, false);
                if (bubbleHits.length && (!hits.length || bubbleHits[0].distance < hits[0].distance)) {
                    const uv = bubbleHits[0].uv;
                    const img = dreamPixels[dreamShown];
                    if (uv && img) {
                        const x = Math.min(img.width - 1, Math.max(0, (uv.x * img.width) | 0));
                        const y = Math.min(img.height - 1, Math.max(0, ((1 - uv.y) * img.height) | 0));
                        if (img.data[(y * img.width + x) * 4 + 3] > 48) return null;
                    }
                }
            }
            return hits.length ? { rec: interactMeshMap.get(hits[0].object), point: hits[0].point } : null;
        };
        renderer.domElement.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
        renderer.domElement.addEventListener('pointermove', e => {
            if (monZoom || lapZoom || e.buttons !== 0) return;
            const hit = pickInteract(e.clientX, e.clientY);
            const rec = hit ? hit.rec : null;
            if (rec !== hoverRec) {
                hoverRec = rec;
                renderer.domElement.style.cursor = rec ? 'pointer' : '';
            }
        });
        renderer.domElement.addEventListener('pointerup', e => {
            const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
            if (moved > 18) dismissTouchHint();
            if (moved > 6) return;
            if (monZoom) {   // any click flies back out
                monZoom = false;
                snakeActive = false;
                invActive = false;
                return;
            }
            if (lapZoom) {   // any click flies back out
                lapZoom = false;
                return;
            }
            const hit = pickInteract(e.clientX, e.clientY);
            if (hit) hit.rec.onClick(hit.point);
        });

        // ── Global: the beagle and the monitor exist in every world ──
        addInteract(dogGroup, { theme: 'global', onClick: petDog });
        addInteract(mbScrMesh, {
            theme: 'global',
            onClick: () => {
                if (monZoom || lapZoom) return;
                zoomSaved = { cam: camera.position.clone(), tgt: controls.target.clone(), auto: controls.autoRotate };
                controls.enabled = false;
                controls.autoRotate = false;
                zoomSavedFrom = 'lap';
                lapZoom = true;
                lapZoomStart = clock.getElapsedTime();
            },
        });
        addInteract(monHit, {
            theme: 'global',
            onClick: () => {
                if (monZoom || lapZoom) return;
                zoomSaved = { cam: camera.position.clone(), tgt: controls.target.clone(), auto: controls.autoRotate };
                controls.enabled = false;
                controls.autoRotate = false;
                zoomSavedFrom = 'mon';
                monZoom = true;
                monZoomStart = clock.getElapsedTime();
            },
        });
        // Fetch: throw Clark's ball and he'll chase it down and bring it back
        let fetchToss = 0;
        const settleFetchBall = () => {
            fetchToss++;
            fetchBall.position.set(fetchHome[0], ballRestY, fetchHome[1]);
            fetchBall.rotation.set(0, 0, 0);
            fetchBall.visible = true;
        };
        const triggerFetch = () => {
            if (dogState.mode === 'fetching') return;   // already on it
            const ang = Math.random() * Math.PI * 2;
            const dist = 1.1 + Math.random() * 0.9;
            const tx = fetchHome[0] + Math.cos(ang) * dist;
            const tz = fetchHome[1] + Math.sin(ang) * dist;
            dogState.mode = 'fetching';
            dogState.fetchPhase = 'toBall';
            dogState.fetchTarget = [tx, tz];
            dogState.modeStart = clock.getElapsedTime();
            const start = clock.getElapsedTime();
            const from = fetchBall.position.clone();
            const to = new THREE.Vector3(tx, from.y, tz);
            const toss = ++fetchToss;
            fetchBall.visible = true;
            addEffect(t2 => {
                if (toss !== fetchToss) return false;
                const el = t2 - start, dur = 0.6, k = Math.min(1, el / dur);
                fetchBall.position.lerpVectors(from, to, k);
                fetchBall.position.y = from.y + Math.sin(k * Math.PI) * 0.9;
                fetchBall.rotation.x += 0.3;
                fetchBall.rotation.z += 0.2;
                return k < 1;
            });
        };
        addInteract(fetchBall, { theme: 'global', onClick: triggerFetch });
        // Click the cushion and he comes back to it. Click again, once he's
        // curled up, and he gets up. A pet does that too.
        const tuckClark = () => {
            const ds = dogState;
            const tn = clock.getElapsedTime();
            if (ds.mode === 'inBed') {
                ds.mode = 'walking';
                ds.modeStart = tn;
                ds.walkUntil = tn + 24;
                return;
            }
            if (ds.mode === 'goingToBed') return;
            if (ds.mode === 'fetching') settleFetchBall();
            ds.listenPhase = null;
            ds.fetchPhase = null;
            ds.mode = 'goingToBed';
            ds.modeStart = tn;
        };
        addInteract(bedHit, { theme: 'global', when: () => theme !== 'northPole', onClick: tuckClark });

        // ── ROOM ──
        addInteract(lampShade, { theme: 'room', onClick: toggleLamp });
        addInteract([rmTurntable,rmDisc,rmSleeve],{theme:'room',onClick:()=>{rmRecordPlaying=!rmRecordPlaying;rmNextChord=0;}});
        const strumGuitar = () => {
            const tn = clock.getElapsedTime();
            const chord = RM_GUITAR_CHORDS[rmGuitarChord % RM_GUITAR_CHORDS.length];
            rmGuitarChord++;
            rmStrumUntil = tn + 0.9;
            paintChord(chord.name);
            rmChordSprite.visible = true;
            rmGuitarLabelUntil = tn + 8;
            if (soundOn) {
                if (!audioCtx) buildAudio();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                rmPlayGuitar(chord.notes);
            }
            const ds = dogState;
            if (!(ds.mode === 'listening' && ds.listenPhase === 'sitting')) {
                ds.mode = 'listening';
                ds.listenPhase = 'toGuitar';
                ds.modeStart = tn;
            }
            ds.listenUntil = tn + 14;
        };
        addInteract(rmGuitar, { theme: 'room', onClick: strumGuitar });
        // The window: rain thickens, the city dims, and lightning crosses it.
        // Reduced motion keeps the weather and skips the flashes.
        const startRoomStorm = () => {
            const tn = clock.getElapsedTime();
            rmStormUntil = tn + RM_STORM_DUR;
            rmStormLabelUntil = tn + 7;
            rmNextBolt = prefersReducedMotion() ? 1e9 : tn + 0.2;
            rmStormSprite.visible = true;
            if (soundOn) {
                if (!audioCtx) buildAudio();
                if (audioCtx.state === 'suspended') audioCtx.resume();
            }
        };
        addInteract([rmWinHit, rmRain, glassMesh], { theme: 'room', onClick: startRoomStorm });
        const cycleStringLights = () => {
            rmLightMode = (rmLightMode + 1) % RM_LIGHT_MODES.length;
            const mode = RM_LIGHT_MODES[rmLightMode];
            paintLightLabel(mode.name, mode.ink);
            rmLightLabelUntil = clock.getElapsedTime() + 7;
            rmLightSprite.visible = true;
            if (soundOn) {
                if (!audioCtx) buildAudio();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                rmPlayLightTick();
            }
        };
        addInteract([rmLightHit, ...rmBulbs], { theme: 'room', onClick: cycleStringLights });
        addInteract(rmRack, { theme: 'room', onClick: startRoomTrace });
        // Neon sign: click any shape, the whole sign hue-shifts and buzzes to life
        const neonPaletteShift = () => {
            const hsl = { h: 0, s: 0, l: 0 };
            const seenMat = new Set();
            neonMeshes.forEach(m => {
                if (seenMat.has(m.material)) return;
                seenMat.add(m.material);
                m.material.color.getHSL(hsl);
                m.material.color.setHSL((hsl.h + 0.13) % 1, hsl.s, hsl.l);
            });
            const hsl2 = { h: 0, s: 0, l: 0 };
            neonLightsArr.forEach(L => {
                L.color.getHSL(hsl2);
                L.color.setHSL((hsl2.h + 0.13) % 1, hsl2.s, hsl2.l);
            });
        };
        addInteract(neonMeshes, {
            theme: 'room',
            onClick: () => {
                neonPaletteShift();
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 0.45) { neonMeshes.forEach(m => { m.visible = true; }); return false; }
                    neonMeshes.forEach(m => { m.visible = Math.random() < 0.8; });
                    return true;
                });
            },
        });
        // Coffee mug: a little sip — tilt, then a fresh puff of steam
        addInteract([mugMesh, cofMesh, rimMesh], {
            theme: 'room',
            onClick: () => {
                const start = clock.getElapsedTime();
                const baseRZ = mugMesh.rotation.z;
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.1) { mugMesh.rotation.z = cofMesh.rotation.z = rimMesh.rotation.z = baseRZ; return false; }
                    const k = Math.sin((el / 1.1) * Math.PI) * 0.28;
                    mugMesh.rotation.z = cofMesh.rotation.z = rimMesh.rotation.z = baseRZ + k;
                    return true;
                });
                steamMat.opacity = Math.min(0.9, steamMat.opacity + 0.3);
                steamMat2.opacity = Math.min(0.7, steamMat2.opacity + 0.25);
            },
        });
        // Trash bin: toss another crumpled page in
        addInteract(binMesh, {
            theme: 'room',
            onClick: () => {
                const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(0.028, 0), lm(0xc9c4b4));
                const from = new THREE.Vector3(binMesh.position.x - 0.5, 0.75, binMesh.position.z - 0.3);
                const to = binMesh.position.clone().setY(0.22);
                scene.add(ball);
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start, dur = 0.55, k = Math.min(1, el / dur);
                    if (k >= 1) { ball.position.copy(to); return false; }
                    ball.position.lerpVectors(from, to, k);
                    ball.position.y += Math.sin(k * Math.PI) * 0.35;
                    ball.rotation.x += 0.3; ball.rotation.y += 0.22;
                    return true;
                });
            },
        });

        // ── FOREST ──
        addInteract(flames, {
            theme: 'forest',
            onClick: () => {
                const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 7), lm(0x2e1c10, 0x8a2a04, 0.2));
                log2.position.set(FX, 0.9, FZ);
                log2.rotation.set(0, Math.random() * 3, Math.PI / 2 + 0.3);
                scene.add(log2);
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 0.5) { log2.position.y = 0.22; return false; }
                    log2.position.y = THREE.MathUtils.lerp(0.9, 0.22, el / 0.5);
                    return true;
                });
                fireLight.intensity += 3.5;
            },
        });
        mushroomCaps.forEach(cap => addInteract(cap, {
            theme: 'forest',
            onClick: pt => {
                const N = 8;
                const pos = new Float32Array(N * 3);
                for (let i = 0; i < N; i++) { pos[i*3]=pt.x; pos[i*3+1]=pt.y; pos[i*3+2]=pt.z; }
                const geo = new THREE.BufferGeometry();
                geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
                const mat = new THREE.PointsMaterial({ color: 0xd8c8a0, size: 0.03, transparent: true, opacity: 0.8, depthWrite: false });
                const puff = new THREE.Points(geo, mat);
                scene.add(puff);
                const dirs = Array.from({ length: N }, () => new THREE.Vector3((Math.random()-0.5), Math.random()*0.6+0.2, (Math.random()-0.5)));
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.1) { scene.remove(puff); return false; }
                    const arr = geo.attributes.position.array;
                    for (let i = 0; i < N; i++) {
                        arr[i*3]   = pt.x + dirs[i].x * el * 0.3;
                        arr[i*3+1] = pt.y + dirs[i].y * el * 0.3;
                        arr[i*3+2] = pt.z + dirs[i].z * el * 0.3;
                    }
                    geo.attributes.position.needsUpdate = true;
                    mat.opacity = 0.8 * (1 - el / 1.1);
                    return true;
                });
            },
        }));
        forestTreeTrunks.forEach(trunk => addInteract(trunk, {
            theme: 'forest',
            onClick: () => {
                const bird = new THREE.Group();
                const bMat = lm(0x2a2420, 0, 0, 0.85);
                const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.1), bMat);
                bird.add(body);
                const mkWing = s => {
                    const wg = new THREE.BoxGeometry(0.16, 0.01, 0.06);
                    wg.translate(s * 0.08, 0, 0);
                    return new THREE.Mesh(wg, bMat);
                };
                const wl = mkWing(-1), wr = mkWing(1);
                bird.add(wl, wr);
                bird.position.set(trunk.position.x, 2.4, trunk.position.z);
                scene.add(bird);
                const dir = Math.random() < 0.5 ? -1 : 1;
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.8) { scene.remove(bird); return false; }
                    bird.position.y += 0.028;
                    bird.position.x += dir * 0.02;
                    const flap = Math.sin(t2 * 26) * 0.9;
                    wl.rotation.z = flap; wr.rotation.z = -flap;
                    return true;
                });
            },
        }));

        // ── RIVER ──
        addInteract(riverWater, { theme: 'river', onClick: spookFish });
        anglers.forEach(a => addInteract(a.rodGrp, {
            theme: 'river',
            onClick: () => {
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 2.4) return false;
                    a.rodGrp.rotation.x = a.baseRX + 0.5 + Math.sin(t2 * 16) * 0.07;
                    return true;
                });
            },
        }));
        addInteract(spillSheets, {
            theme: 'river',
            onClick: pt => {
                const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.09, 20),
                    new THREE.MeshBasicMaterial({ color: 0xe4f4f2, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
                ring2.rotation.x = -Math.PI / 2;
                ring2.position.set(pt.x, RIV.water + 0.02, pt.z);
                scene.add(ring2);
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 0.9) { scene.remove(ring2); return false; }
                    const k = el / 0.9;
                    ring2.scale.setScalar(0.5 + k * 3.5);
                    ring2.material.opacity = 0.7 * (1 - k);
                    return true;
                });
            },
        });

        // ── APIARY ──
        hiveGroups.forEach(hg => addInteract(hg, {
            theme: 'apiary',
            onClick: () => {
                const wp = new THREE.Vector3();
                hg.getWorldPosition(wp);
                const N = 12;
                const pos = new Float32Array(N * 3);
                for (let i = 0; i < N; i++) { pos[i*3]=wp.x; pos[i*3+1]=wp.y+0.3; pos[i*3+2]=wp.z; }
                const geo = new THREE.BufferGeometry();
                geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
                const mat = new THREE.PointsMaterial({ color: 0xe8b428, size: 0.035, transparent: true, opacity: 0.9, depthWrite: false });
                const burst = new THREE.Points(geo, mat);
                scene.add(burst);
                const dirs = Array.from({ length: N }, () => new THREE.Vector3((Math.random()-0.5)*2, Math.random(), (Math.random()-0.5)*2));
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.3) { scene.remove(burst); return false; }
                    const arr = geo.attributes.position.array;
                    for (let i = 0; i < N; i++) {
                        arr[i*3]   = wp.x + dirs[i].x * el * 0.8 + Math.sin(t2*10+i)*0.05;
                        arr[i*3+1] = wp.y + 0.3 + dirs[i].y * el * 0.5;
                        arr[i*3+2] = wp.z + dirs[i].z * el * 0.8;
                    }
                    geo.attributes.position.needsUpdate = true;
                    mat.opacity = 0.9 * (1 - el / 1.3);
                    return true;
                });
            },
        }));
        flowerBlooms.forEach((bloom, i) => addInteract(bloom, {
            theme: 'apiary',
            onClick: () => {
                const hb = heroBees[(Math.random() * heroBees.length) | 0];
                hb.fl = flowerSpots[i];
            },
        }));
        addInteract(bk, {
            theme: 'apiary',
            onClick: () => {
                const origRZ = bkArmR.rotation.z;
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.4) { bkArmR.rotation.z = origRZ; return false; }
                    bkArmR.rotation.z = origRZ + Math.sin(t2 * 10) * 0.4;
                    return true;
                });
            },
        });

        // ── TAVERN ──
        addInteract(cauldron, {
            theme: 'tavern',
            onClick: () => {
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.0) return false;
                    const k = Math.sin((el / 1.0) * Math.PI);
                    brewLight.intensity += k * 1.8;
                    brew.material.emissiveIntensity += k * 0.6;
                    bubMat.opacity = Math.min(0.95, bubMat.opacity + k * 0.2);
                    return true;
                });
            },
        });
        jacks.forEach(j => addInteract(j.g, {
            theme: 'tavern',
            onClick: () => {
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 0.16) return false;
                    j.l.intensity = 0;
                    return true;
                });
            },
        }));
        addInteract(cat, {
            theme: 'tavern',
            onClick: () => {
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 0.9) { catTail.scale.setScalar(1); return false; }
                    catTail.rotation.y = Math.sin(t2 * 24) * 0.6;
                    catTail.scale.setScalar(1 + Math.sin(el * 12) * 0.15);
                    catHead.rotation.z = Math.sin(t2 * 20) * 0.1;
                    return true;
                });
            },
        });
        // Pull a beer engine and it draws a pint, briefly
        let tvTapPullUntil = -10;
        addInteract(tvTaps, { theme: 'tavern', onClick: () => { tvTapPullUntil = clock.getElapsedTime() + 1.1; } });
        // Give the chandelier a push and it swings
        let tvChandPush = 0;
        addInteract(tvChand, { theme: 'tavern', onClick: () => { tvChandPush += 0.5; } });

        // ── VIDEO STORE ──
        // Browse a rack and a box slides out like someone's considering it
        const vPullTape = (choices = vHeroTapes) => {
            const available = choices.filter(h => !h.busy);
            const h = available[(Math.random() * available.length) | 0];
            if (!h || h.busy) return;
            h.busy = true;
            const axis = h.axis === 'x' ? 'x' : 'z';
            const home = h.m.position[axis];
            const start = clock.getElapsedTime();
            addEffect(t2 => {
                const el = t2 - start;
                if (el > 1.9) { h.m.position[axis] = home; h.busy = false; return false; }
                const k = el < 0.35 ? el / 0.35 : el < 1.45 ? 1 : 1 - (el - 1.45) / 0.45;
                h.m.position[axis] = home + Math.max(0, k) * 0.14 * h.dir;
                return true;
            });
        };
        vGondolas.forEach(g => addInteract(g, { theme: 'video', onClick: () => vPullTape(vHeroTapes.filter(h => g.getObjectById(h.m.id))) }));
        addInteract(vFeature, { theme: 'video', onClick: () => vPullTape(vFeaturedTapes) });
        vHeroTapes.forEach(h => addInteract(h.m, { theme: 'video', onClick: () => vPullTape([h]) }));
        let crtForceBlue = 0, vCrtChannel = 0;
        addInteract([crt, vPreview], {
            theme: 'video',
            onClick: () => { vCrtChannel = (vCrtChannel + 1) % 4; crtForceBlue = clock.getElapsedTime() + 0.45; },
        });
        addInteract(openSign, {
            theme: 'video',
            onClick: () => {
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 0.7) return false;
                    openSign.material.opacity = Math.random() < 0.6 ? 0 : 0.9;
                    return true;
                });
            },
        });
        // Thump the popcorn machine and the kettle goes off
        addInteract(vGameG, { theme: 'video', onClick: () => { vGameBoostUntil = clock.getElapsedTime() + 3.0; } });
        addInteract(vReturnTape, { theme: 'video', onClick: () => { vReturnUntil = clock.getElapsedTime() + 1.2; } });
        addInteract(vPop, { theme: 'video', onClick: () => { vPopBurstUntil = clock.getElapsedTime() + 2.2; } });
        // Ring up a rental: the drawer kicks open
        addInteract(vRegHead, { theme: 'video', onClick: () => { vRegOpenUntil = clock.getElapsedTime() + 1.8; } });
        // Give the spinner a shove
        addInteract(vSpinHead, {
            theme: 'video',
            onClick: () => {
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 2.4) return false;
                    vSpinHead.rotation.y += (1 - el / 2.4) * 0.11;
                    return true;
                });
            },
        });
        // Nudge a standee and it rocks on its easel
        [vStandeeA, vStandeeB].forEach(st => addInteract(st, {
            theme: 'video',
            onClick: () => {
                const start = clock.getElapsedTime();
                const baseZ = st.rotation.z;
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.5) { st.rotation.z = baseZ; return false; }
                    st.rotation.z = baseZ + Math.sin(el * 13) * 0.07 * (1 - el / 1.5);
                    return true;
                });
            },
        }));

        // ── TILLSON ST ──
        tlFlames.filter(f => f.mesh).forEach(f => addInteract(f.mesh, {
            theme: 'tillson',
            onClick: () => { f.boostUntil = clock.getElapsedTime() + 2; },
        }));
        tlKids.forEach(kd => addInteract(kd.g, {
            theme: 'tillson',
            onClick: () => { kd.waveUntil = clock.getElapsedTime() + 1.8; },
        }));
        tlCauldrons.filter(c => c.pot).forEach(c => addInteract(c.pot, {
            theme: 'tillson',
            onClick: () => {
                if (soundOn && audioCtx) cackle();
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.2) return false;
                    const k = Math.sin((el / 1.2) * Math.PI);
                    c.l.intensity += k * 2.2;
                    c.m.emissiveIntensity += k * 0.6;
                    return true;
                });
            },
        }));
        tlBats.forEach(bt => addInteract(bt.g, {
            theme: 'tillson',
            onClick: () => {
                const start = clock.getElapsedTime();
                const baseY = bt.g.position.y;
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.2) return false;
                    const k = Math.sin((el / 1.2) * Math.PI);
                    bt.g.position.y = baseY - k * 2.0;
                    return true;
                });
            },
        }));

        // ── TOTAL RECALL ──
        // Knock the sign and the tube drops out for a beat before catching again
        let rcSignOutUntil = -10;
        addInteract(rcSignFace, {
            theme: 'recall',
            onClick: () => { rcSignOutUntil = clock.getElapsedTime() + 0.9 + Math.random() * 1.2; },
        });
        // Sit under the halo and the machine writes you a memory — Clark disputes it
        let rcImplantUntil = -10;
        addInteract([rcChairG, rcConG], {
            theme: 'recall',
            onClick: () => {
                rcImplantUntil = clock.getElapsedTime() + 3.2;
                dogState.mode = 'howling';
                dogState.howlUntil = clock.getElapsedTime() + 2.4;
                if (soundOn && audioCtx) aroo();
            },
        });
        // The five-finger plate activates the excavated atmosphere machine.
        addInteract([rcPalm, rcPyrG], {
            theme: 'recall',
            onClick: () => {
                const start = clock.getElapsedTime();
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 1.6) return false;
                    const k = Math.sin((el / 1.6) * Math.PI);
                    rcReactorLight.intensity += k * 9;
                    rcCoreMat.emissiveIntensity += k * 1.6;
                    rcVaporMat.opacity += k * 0.25;
                    return true;
                });
            },
        });
        // The rover's mast camera swivels over to look at whoever poked it
        let rcRoverLookUntil = -10;
        let rcCabLookUntil = -10;
        addInteract(rcCabG, {
            theme: 'recall',
            onClick: () => { rcCabLookUntil = clock.getElapsedTime() + 3; },
        });
        addInteract(rcRover, {
            theme: 'recall',
            onClick: () => { rcRoverLookUntil = clock.getElapsedTime() + 3.5; },
        });

        // ── THE HUNT ──
        // Poke a hound and they open on the line, then tear off
        htPack.forEach((d, i) => addInteract(d.g, {
            theme: 'hunt',
            onClick: () => {
                d.mode = 'baying';
                d.modeUntil = clock.getElapsedTime() + 1.3;
                d.burstUntil = clock.getElapsedTime() + 2.6;
                if (soundOn && audioCtx) bay(i / 7);
            },
        }));
        // Flush a rabbit — it bolts for the next thicket
        htRabbits.forEach(rb => addInteract(rb.g, {
            theme: 'hunt',
            onClick: () => {
                rb.mode = 'bolt';
                rb.boltUntil = clock.getElapsedTime() + 2.4;
                rb.wp = (rb.wp + 3 + ((Math.random() * 4) | 0)) % Math.max(1, htBushes.length);
            },
        }));
        // Kick a bush and anything in it comes out
        htBushes.forEach((b, i) => addInteract(b.m, {
            theme: 'hunt',
            onClick: () => {
                const start = clock.getElapsedTime();
                const baseY = b.m.position.y;
                addEffect(t2 => {
                    const el = t2 - start;
                    if (el > 0.45) { b.m.position.y = baseY; return false; }
                    b.m.position.y = baseY + Math.sin(el * 28) * 0.04 * (1 - el / 0.45);
                    return true;
                });
                const near = htRabbits.find(rb => Math.hypot(rb.x - b.x, rb.z - b.z) < 2.4);
                if (near) {
                    near.mode = 'bolt';
                    near.boltUntil = clock.getElapsedTime() + 2.2;
                    near.wp = (i + 5) % Math.max(1, htBushes.length);
                }
            },
        }));
        // Whistle the pack — hunters pause and look, hounds burst
        htHunters.forEach(h => addInteract(h.g, {
            theme: 'hunt',
            onClick: () => {
                const tn = clock.getElapsedTime();
                h.lookUntil = tn + 2.2;
                h.pausedUntil = tn + 1.4;
                if (soundOn && audioCtx) whistle();
                htPack.forEach((d, i) => {
                    if (d.mode === 'sniffing') {
                        d.mode = 'running';
                        d.burstUntil = tn + 2.0 + i * 0.08;
                    }
                });
            },
        }));
        addInteract(htTruck, {
            theme: 'hunt',
            onClick: () => {
                if (params.lampBrightness > 0.03) {
                    lampPrev = params.lampBrightness;
                    params.lampBrightness = 0;
                } else {
                    params.lampBrightness = lampPrev || 1.0;
                }
                lampSliderEl.value = params.lampBrightness;
            },
        });

        // ── THE PASTURE ──
        pastureHerd.forEach(a => addInteract(a.g, {
            theme: 'pasture',
            onClick: () => {
                const tn = clock.getElapsedTime();
                a.labelUntil = tn + 4.5;
                a.noticeUntil = tn + 3.2;
                a.nodUntil = tn + 1.3;
                if (soundOn && audioCtx) nicker(a.donkey);
            },
        }));
        addInteract(psGate, {
            theme: 'pasture',
            onClick: () => {
                const tn = clock.getElapsedTime();
                if (dogState.mode === 'fetching') settleFetchBall();
                dogState.mode = 'greeting';
                dogState.greetPhase = 'toGate';
                dogState.modeStart = tn;
                dogState.walkUntil = Math.max(dogState.walkUntil, tn + 28);
            },
        });

        // ── THE SHOP ──
        const cycleShopListing = () => {
            shopListing = (shopListing + 1) % SHOP_LISTINGS.length;
            paintShopCard();
            paintShopTag();
            shopTag.visible = true;
            shopTagUntil = clock.getElapsedTime() + 7;
            if (soundOn) {
                if (!audioCtx) buildAudio();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                shopPlayListing(SHOP_LISTINGS[shopListing].freq);
            }
        };
        const thumpShopAmp = () => {
            shopThumpUntil = clock.getElapsedTime() + 0.55;
            shopGlanceUntil = readWall() + 3.8;
            if (soundOn) {
                if (!audioCtx) buildAudio();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                shopThump();
            }
        };
        addInteract(shopBench, { theme: 'shop', onClick: cycleShopListing });
        addInteract(shopAmp, { theme: 'shop', onClick: thumpShopAmp });

        // ?clean hides the UI chrome — for screenshots and embeds
        if (new URLSearchParams(location.search).has('clean'))
            document.getElementById('ui').style.display = 'none';

        // Open the world named in the hash. A blank hash is the room.
        // Anything unrecognized is also the room, with no message and no rewrite.
        const openingTheme = themeFromHash();
        if (openingTheme && openingTheme !== 'room') setTheme(openingTheme, { fromHash: true });
        else refreshTouchHint(theme);
        const onWorldHistory = () => {
            const next = themeFromHash();
            setTheme(next || 'room', { fromHash: true });
        };
        window.addEventListener('hashchange', onWorldHistory);
        window.addEventListener('popstate', onWorldHistory);

        document.getElementById('brightness-slider').addEventListener('input', e => {
            params.brightness = parseFloat(e.target.value);
        });
        document.getElementById('color-slider').addEventListener('input', e => {
            params.color = parseFloat(e.target.value);
        });
        document.getElementById('lamp-slider').addEventListener('input', e => {
            params.lampBrightness = parseFloat(e.target.value);
        });
        document.getElementById('lamp-color-slider').addEventListener('input', e => {
            params.lampColor = parseFloat(e.target.value);
        });

        // Base intensities (before multipliers)
        const BASE = { hemi: 1.7, fill: 1.15, mon: 10.5, mb: 4.2, rim: 4.5, lamp: 4.5, lampSpot: 8.0, kb: 2.2, moon: 1.8 };

        // Scene color endpoints: cool blue → warm amber
        const coolSky    = new THREE.Color(0x9eafb5);
        const warmSky    = new THREE.Color(0xc8b397);
        const coolGround = new THREE.Color(0x494f43);
        const warmGround = new THREE.Color(0x665446);
        const coolFill   = new THREE.Color(0xadbfc4);
        const warmFill   = new THREE.Color(0xddbf98);
        const coolMon    = new THREE.Color(0x1133cc);
        const warmMon    = new THREE.Color(0xdd7711);
        const rmScreenCool=new THREE.Color(0xa4c7d4),rmScreenWarm=new THREE.Color(0xe7c092);
        const tintColor  = new THREE.Color();

        // Lamp color endpoints: warm incandescent → cool daylight
        const lampWarm  = new THREE.Color(0xff8833);
        const lampCool  = new THREE.Color(0xbbccff);
        const lampTint  = new THREE.Color();

        // ═══════════════════════════════
        //  EVENTS & LOOP
        // ═══════════════════════════════

        window.addEventListener('resize', () => {
            const previousRiverFrame = camera.aspect < 0.8 ? 1.55 : 1;
            const previousRoomFrame = camera.aspect < 0.8 ? 1.95 : 1;
            const previousTillsonFrame = camera.aspect < 0.8 ? 1.45 : 1;
            const previousHuntPortrait = camera.aspect < 0.8;
            camera.aspect = window.innerWidth / window.innerHeight;
            if (theme === 'river' && !monZoom && !lapZoom) {
                const nextRiverFrame = camera.aspect < 0.8 ? 1.55 : 1;
                camera.position.sub(controls.target).multiplyScalar(nextRiverFrame / previousRiverFrame).add(controls.target);
            }
            if(theme==='room' && !monZoom && !lapZoom) camera.position.sub(controls.target).multiplyScalar(rmFraming()/previousRoomFrame).add(controls.target);
            if(theme==='tillson' && !monZoom && !lapZoom) camera.position.sub(controls.target).multiplyScalar(tlFraming()/previousTillsonFrame).add(controls.target);
            if(theme==='hunt' && !monZoom && !lapZoom && previousHuntPortrait !== (camera.aspect < 0.8)) htOpeningCamera();
            if(theme==='recall' && !monZoom && !lapZoom && previousHuntPortrait !== (camera.aspect < 0.8)) rcOpeningCamera();
                if(theme==='video' && !monZoom && !lapZoom && previousHuntPortrait !== (camera.aspect < 0.8)) vOpeningCamera();
            if(theme==='shop' && !monZoom && !lapZoom && previousHuntPortrait !== (camera.aspect < 0.8)) shopOpeningCamera();
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            composer.setSize(window.innerWidth, window.innerHeight);
            revealActiveWorld(true);
        });

        const clock = new THREE.Clock();
        // Wall time stays available for the walk, the terminal games, and
        // the monitor zoom. Calm runs everything else on a slower clock so
        // weather, critters, and idle motion ease off without a jump.
        const readWall = clock.getElapsedTime.bind(clock);
        const CALM_RATE = 0.4;
        let decorT = 0;
        let lastWallT = 0;
        let wallT = 0;
        let wallDt = 0;
        clock.getElapsedTime = () => decorT;

        function animate() {
            requestAnimationFrame(animate);
            const sample = readWall();
            const rawDt = sample - lastWallT;
            lastWallT = sample;
            wallT = sample;
            wallDt = Math.min(Math.max(rawDt, 0), 0.1);
            const calm = prefersReducedMotion();
            decorT += calm ? wallDt * CALM_RATE : wallDt;
            const t = decorT;
            const dt = calm ? wallDt * CALM_RATE : wallDt;
            perfWatch(rawDt);
            const b = params.brightness;
            const c = params.color;

            // ── Dog AI/animation ──
            const ds = dogState;
            let moveTarget = null;
            if (ds.mode === 'walking') {
                moveTarget = ds.waypoints[ds.wpIndex];
                if (t > ds.walkUntil) {
                    ds.mode = 'goingToBed';
                    ds.modeStart = t;
                }
            } else if (ds.mode === 'goingToBed') {
                moveTarget = [BEDX, BEDZ];
                const dx = moveTarget[0] - ds.pos[0], dz = moveTarget[1] - ds.pos[1];
                if (Math.hypot(dx, dz) < 0.04) {
                    ds.mode = 'inBed';
                    ds.modeStart = t;
                    ds.bedUntil = t + 28 + Math.random() * 18;
                    ds.pos[0] = BEDX; ds.pos[1] = BEDZ;
                    ds.facing = Math.PI * 0.6;
                    clarkSnoreAt = t + 1.6;
                    moveTarget = null;
                }
            } else if (ds.mode === 'inBed') {
                moveTarget = null;
                if (t > ds.bedUntil) {
                    ds.mode = 'walking';
                    ds.modeStart = t;
                    ds.wpIndex = 0;
                    ds.walkUntil = t + 25 + Math.random() * 20;
                }
            } else if (ds.mode === 'sniffing') {
                moveTarget = null;
                if (t > ds.sniffUntil) {
                    // sometimes whatever he smelled deserves a full aroo
                    if (Math.random() < 0.25) {
                        ds.mode = 'howling';
                        ds.howlUntil = t + 2.4;
                        if (soundOn && audioCtx) aroo();
                    } else {
                        ds.mode = 'walking';
                    }
                    ds.modeStart = t;
                }
            } else if (ds.mode === 'howling') {
                moveTarget = null;
                if (t > ds.howlUntil) {
                    ds.mode = 'walking';
                    ds.modeStart = t;
                }
            } else if (ds.mode === 'zoomies') {
                moveTarget = null;
                if (t > ds.zoomUntil) {
                    ds.mode = 'walking';
                    ds.modeStart = t;
                } else {
                    const zr = 0.8, zSpeed = 2.4;
                    ds.zoomAngle += ds.zoomDir * dt * (zSpeed / zr);
                    const nx = ds.zoomCenter[0] + Math.sin(ds.zoomAngle) * zr;
                    const nz = ds.zoomCenter[1] + Math.cos(ds.zoomAngle) * zr;
                    ds.facing = Math.atan2(nx - ds.pos[0], nz - ds.pos[1]);
                    ds.pos[0] = nx; ds.pos[1] = nz;
                }
            } else if (ds.mode === 'roll') {
                moveTarget = null;
                if (t > ds.rollUntil) {
                    ds.mode = 'walking';
                    ds.modeStart = t;
                }
            } else if (ds.mode === 'shake') {
                moveTarget = null;
                if (t > ds.shakeUntil) {
                    ds.mode = 'walking';
                    ds.modeStart = t;
                }
            } else if (ds.mode === 'greeting') {
                if (theme !== 'pasture') {
                    ds.mode = 'walking';
                    ds.modeStart = t;
                } else if (ds.greetPhase !== 'looking') {
                    moveTarget = [0.2, -2.72];
                    const gdx = moveTarget[0] - ds.pos[0], gdz = moveTarget[1] - ds.pos[1];
                    if (Math.hypot(gdx, gdz) < 0.2) {
                        ds.greetPhase = 'looking';
                        ds.greetUntil = t + 3.4;
                        ds.facing = Math.PI;
                        let best = null, bestD = 1e9;
                        for (const a of pastureHerd) {
                            const d = Math.hypot(a.g.position.x - ds.pos[0], a.g.position.z - ds.pos[1]);
                            if (d < bestD) { best = a; bestD = d; }
                        }
                        if (best) {
                            best.labelUntil = t + 3.6;
                            best.noticeUntil = t + 3.6;
                            best.nodUntil = t + 1.2;
                            if (soundOn && audioCtx) nicker(best.donkey);
                        }
                    }
                } else {
                    moveTarget = null;
                    ds.facing = Math.PI;
                    if (t > ds.greetUntil) {
                        ds.mode = 'walking';
                        ds.modeStart = t;
                        ds.walkUntil = Math.max(ds.walkUntil, t + 20);
                    }
                }
            } else if (ds.mode === 'listening') {
                if (theme !== 'room' || t > ds.listenUntil) {
                    ds.mode = 'walking';
                    ds.modeStart = t;
                    ds.walkUntil = Math.max(ds.walkUntil, t + 20);
                    ds.listenPhase = null;
                } else if (ds.listenPhase !== 'sitting') {
                    moveTarget = rmGuitarSpot;
                    const ldx = rmGuitarSpot[0] - ds.pos[0], ldz = rmGuitarSpot[1] - ds.pos[1];
                    if (Math.hypot(ldx, ldz) < 0.18) {
                        ds.listenPhase = 'sitting';
                        ds.pos[0] = rmGuitarSpot[0];
                        ds.pos[1] = rmGuitarSpot[1];
                        moveTarget = null;
                        ds.facing = Math.atan2(rmGuitar.position.x - ds.pos[0], rmGuitar.position.z - ds.pos[1]);
                    }
                } else {
                    moveTarget = null;
                    ds.facing = Math.atan2(rmGuitar.position.x - ds.pos[0], rmGuitar.position.z - ds.pos[1]);
                }
            } else if (ds.mode === 'fetching') {
                if (ds.fetchPhase === 'toBall') {
                    moveTarget = ds.fetchTarget;
                    const dx = moveTarget[0] - ds.pos[0], dz = moveTarget[1] - ds.pos[1];
                    if (Math.hypot(dx, dz) < 0.14) {
                        ds.fetchPhase = 'returning';
                        fetchBall.visible = false;   // scooped up
                    }
                } else {
                    moveTarget = fetchHome;
                    const dx = moveTarget[0] - ds.pos[0], dz = moveTarget[1] - ds.pos[1];
                    if (Math.hypot(dx, dz) < 0.1) {
                        fetchBall.position.set(fetchHome[0], ballRestY, fetchHome[1]);
                        fetchBall.rotation.set(0, 0, 0);
                        fetchBall.visible = true;
                        ds.mode = 'walking';
                        ds.modeStart = t;
                    }
                }
            }
            const speed = ds.mode === 'fetching' ? 0.95 : ds.mode === 'greeting' ? 0.85 : ds.mode === 'listening' ? 0.72 : 0.55;
            if (moveTarget) {
                const dx = moveTarget[0] - ds.pos[0], dz = moveTarget[1] - ds.pos[1];
                const dist = Math.hypot(dx, dz);
                if (dist < 0.08 && ds.mode === 'walking') {
                    ds.wpIndex = (ds.wpIndex + 1) % ds.waypoints.length;
                    // Something smells interesting here… or maybe he's just feeling it
                    const roll4 = Math.random();
                    if (roll4 < 0.42) {
                        ds.mode = 'sniffing';
                        ds.sniffUntil = t + 1.4 + Math.random() * 2.4;
                    } else if (roll4 < 0.54 && !prefersReducedMotion()) {
                        // The zoomies — a tight, fast lap that starts exactly where he's standing
                        const side = Math.random() < 0.5 ? 1 : -1;
                        const zr = 0.8;
                        const perpAngle = ds.facing + side * Math.PI / 2;
                        const cx = ds.pos[0] + Math.sin(perpAngle) * zr;
                        const cz = ds.pos[1] + Math.cos(perpAngle) * zr;
                        ds.mode = 'zoomies';
                        ds.zoomCenter = [cx, cz];
                        ds.zoomAngle = Math.atan2(ds.pos[0] - cx, ds.pos[1] - cz);
                        ds.zoomDir = side;
                        ds.zoomUntil = t + 2.6 + Math.random() * 1.6;
                    } else if (roll4 < 0.64 && !prefersReducedMotion()) {
                        ds.mode = 'roll';
                        ds.rollUntil = t + 2.6 + Math.random() * 1.0;
                    } else if (roll4 < 0.72 && !prefersReducedMotion()) {
                        ds.mode = 'shake';
                        ds.shakeUntil = t + 0.9 + Math.random() * 0.3;
                    } else if (theme === 'pasture' && !prefersReducedMotion()) {
                        ds.mode = 'greeting';
                        ds.greetPhase = 'toGate';
                    }
                    ds.modeStart = t;
                } else if (dist > 0.01) {
                    ds.pos[0] += (dx / dist) * speed * dt;
                    ds.pos[1] += (dz / dist) * speed * dt;
                    const targetFacing = Math.atan2(dx, dz);
                    let df = targetFacing - ds.facing;
                    while (df > Math.PI) df -= 2 * Math.PI;
                    while (df < -Math.PI) df += 2 * Math.PI;
                    ds.facing += df * Math.min(1, dt * 6);
                }
            }
            dogGroup.position.x = ds.pos[0];
            dogGroup.position.z = ds.pos[1];
            dogGroup.rotation.y = ds.facing;

            const isMoving = (ds.mode === 'walking' || ds.mode === 'goingToBed' || ds.mode === 'fetching' || ds.mode === 'zoomies' || (ds.mode === 'greeting' && ds.greetPhase !== 'looking') || (ds.mode === 'listening' && ds.listenPhase !== 'sitting'));
            const lerpK = Math.min(1, dt * 5);
            let headPitch = 0, headYaw = 0;
            if (isMoving) {
                const trotHz = ds.mode === 'zoomies' ? 17 : ds.mode === 'fetching' ? 11 : 9;
                const sw = Math.sin(t * trotHz) * 0.55;
                legFL.rotation.x = sw;
                legBR.rotation.x = sw;
                legFR.rotation.x = -sw;
                legBL.rotation.x = -sw;
                dogGroup.position.y = Math.abs(Math.sin(t * trotHz)) * 0.012;
                tail.rotation.y = Math.sin(t * (trotHz + 3)) * 0.4;
                // Ears flop with the trot, slight head bob
                earL.rotation.x = Math.sin(t * trotHz) * 0.16;
                earR.rotation.x = Math.sin(t * trotHz + 0.6) * 0.16;
                headPitch = Math.sin(t * trotHz * 2) * 0.04;
            } else if (ds.mode === 'roll') {
                // Flop onto a side and wiggle around, then settle back up
                const el = t - ds.modeStart;
                const total = Math.max(0.6, ds.rollUntil - ds.modeStart);
                const env = Math.sin(Math.min(1, el / total) * Math.PI);
                dogGroup.rotation.z = env * 1.25 + Math.sin(t * 7) * 0.16 * env;
                dogGroup.position.y += (-0.055 - dogGroup.position.y) * Math.min(1, dt * 4);
                legFL.rotation.x += (0.7 - legFL.rotation.x) * Math.min(1, dt * 3);
                legFR.rotation.x += (-0.5 - legFR.rotation.x) * Math.min(1, dt * 3);
                legBL.rotation.x += (0.6 - legBL.rotation.x) * Math.min(1, dt * 3);
                legBR.rotation.x += (-0.4 - legBR.rotation.x) * Math.min(1, dt * 3);
                tail.rotation.y = Math.sin(t * 9) * 0.5;
                headPitch = Math.sin(t * 4.5) * 0.22;
                earL.rotation.x = Math.sin(t * 6) * 0.22;
                earR.rotation.x = Math.sin(t * 6 + 0.5) * 0.22;
            } else if (ds.mode === 'shake') {
                // A brisk full-body shake, ears flopping, that dies down fast
                const el = t - ds.modeStart;
                const total = Math.max(0.4, ds.shakeUntil - ds.modeStart);
                const remain = Math.max(0, 1 - el / total);
                dogGroup.rotation.z = Math.sin(t * 26) * 0.32 * remain;
                [legFL, legFR, legBL, legBR].forEach(l => l.rotation.x += (0 - l.rotation.x) * Math.min(1, dt * 6));
                dogGroup.position.y += (0 - dogGroup.position.y) * lerpK;
                earL.rotation.x = Math.sin(t * 26) * 0.5 * remain;
                earR.rotation.x = Math.sin(t * 26 + 0.5) * 0.5 * remain;
                tail.rotation.y = Math.sin(t * 10) * 0.3;
                headPitch = Math.sin(t * 20) * 0.08 * remain;
            } else if (ds.mode === 'sniffing') {
                // Nose to the ground, sweeping side to side
                const tuckK = Math.min(1, dt * 4);
                [legFL, legFR, legBL, legBR].forEach(l => l.rotation.x += (0 - l.rotation.x) * tuckK);
                dogGroup.position.y += (0 - dogGroup.position.y) * lerpK;
                headPitch = 0.85 + Math.sin(t * 5.2) * 0.07;
                headYaw = Math.sin(t * 2.3) * 0.30;
                tail.rotation.y = Math.sin(t * 8) * 0.32;        // excited wag
                earL.rotation.x = Math.sin(t * 5.2) * 0.10;
                earR.rotation.x = Math.sin(t * 5.2 + 0.5) * 0.10;
            } else if (ds.mode === 'howling') {
                // Nose to the sky, steady on all fours, a slight tremble
                const setK = Math.min(1, dt * 5);
                [legFL, legFR, legBL, legBR].forEach(l => l.rotation.x += (0 - l.rotation.x) * setK);
                dogGroup.position.y += (0 - dogGroup.position.y) * lerpK;
                headPitch = -0.66 + Math.sin(t * 9) * 0.02;
                tail.rotation.y = Math.sin(t * 2.2) * 0.12;
                earL.rotation.x += (-0.28 - earL.rotation.x) * setK;   // ears swept back
                earR.rotation.x += (-0.28 - earR.rotation.x) * setK;
            } else if (ds.mode === 'inBed') {
                // Curl up: legs tuck forward, body settles into the cushion
                const tuckK = Math.min(1, dt * 3);
                [legFL, legFR, legBL, legBR].forEach(l => l.rotation.x += (1.45 - l.rotation.x) * tuckK);
                dogGroup.position.y += (-0.040 - dogGroup.position.y) * tuckK;
                headPitch = 0.32 + Math.sin(t * 1.9) * 0.015;    // resting, gentle breathing
                tail.rotation.y = Math.sin(t * 1.5) * 0.15;
                earL.rotation.x += (0 - earL.rotation.x) * tuckK;
                earR.rotation.x += (0 - earR.rotation.x) * tuckK;
                dogBody.scale.y = 1 + Math.sin(t * 2.1) * 0.035;
                if (theme !== 'northPole' && soundOn && audioCtx && t > clarkSnoreAt) {
                    clarkSnoreAt = t + 4.6;
                    snore();
                }
            } else if (ds.mode === 'greeting') {
                // At the gate, looking up at whoever came over, tail going
                const setK = Math.min(1, dt * 5);
                [legFL, legFR, legBL, legBR].forEach(l => l.rotation.x += (0 - l.rotation.x) * setK);
                dogGroup.position.y += (0 - dogGroup.position.y) * setK;
                tail.rotation.y = Math.sin(t * 16) * 0.55;
                headPitch = -0.32;
                earL.rotation.x = Math.sin(t * 7) * 0.1;
                earR.rotation.x = Math.sin(t * 7 + 0.4) * 0.1;
            } else if (ds.mode === 'listening' && ds.listenPhase === 'sitting') {
                // On his feet, looking up at the guitar, tail going
                const setK = Math.min(1, dt * 5);
                [legFL, legFR, legBL, legBR].forEach(l => l.rotation.x += (0 - l.rotation.x) * setK);
                dogGroup.position.y += (0 - dogGroup.position.y) * setK;
                headPitch = -0.34;
                headYaw = Math.sin(t * 0.6) * 0.1;
                tail.rotation.y = Math.sin(t * 4.5) * 0.48;
                earL.rotation.x = 0.1 + Math.sin(t * 2.1) * 0.05;
                earR.rotation.x = 0.1 + Math.sin(t * 2.1 + 0.4) * 0.05;
            } else {
                [legFL, legFR, legBL, legBR].forEach(l => l.rotation.x += (0 - l.rotation.x) * lerpK);
                dogGroup.position.y += (0 - dogGroup.position.y) * lerpK;
                tail.rotation.y = 0;
            }
            if (ds.mode !== 'inBed') dogBody.scale.y += (1 - dogBody.scale.y) * lerpK;
            dogBody.rotation.x += (0 - dogBody.rotation.x) * lerpK;
            const glanceAt = (theme === 'room' && wallT < rmGlanceUntil) ? rmRackAt
                : (theme === 'shop' && wallT < shopGlanceUntil) ? shopAmpAt
                : null;
            if (glanceAt && ds.mode !== 'roll' && ds.mode !== 'shake' && ds.mode !== 'howling' && ds.mode !== 'listening' && ds.mode !== 'fetching') {
                const ang = Math.atan2(glanceAt[0] - ds.pos[0], glanceAt[1] - ds.pos[1]);
                let turn = ang - ds.facing;
                while (turn > Math.PI) turn -= Math.PI * 2;
                while (turn < -Math.PI) turn += Math.PI * 2;
                headYaw = Math.max(-0.9, Math.min(0.9, turn));
                headPitch = ds.mode === 'inBed' ? -0.05 : -0.25;
                earL.rotation.x = -0.2;
                earR.rotation.x = -0.16;
                if (!isMoving) tail.rotation.y = Math.sin(wallT * 5.5) * 0.4;
            }
            dogHeadGrp.rotation.x += (headPitch - dogHeadGrp.rotation.x) * lerpK;
            dogHeadGrp.rotation.y += (headYaw - dogHeadGrp.rotation.y) * lerpK;

            // A good dog, petted: happy hops, blur-speed tail, hearts rising
            if (t < petUntil) {
                const pe = t - petStart;
                dogGroup.position.y += Math.abs(Math.sin(pe * 9)) * 0.05;
                tail.rotation.y = Math.sin(t * 24) * 0.5;
                earL.rotation.x = Math.sin(t * 12) * 0.2;
                earR.rotation.x = Math.sin(t * 12 + 0.4) * 0.2;
                for (let i = 0; i < hearts.length; i++) {
                    const hp = ((pe + i * 0.5) % 1.6) / 1.6;
                    hearts[i].visible = true;
                    hearts[i].position.set(
                        dogGroup.position.x + Math.sin(i * 2.4 + pe) * 0.13,
                        dogGroup.position.y + 0.34 + hp * 0.45,
                        dogGroup.position.z + Math.cos(i * 1.7) * 0.10);
                    hearts[i].material.opacity = (1 - hp) * 0.9;
                }
            } else if (hearts[0].visible) {
                hearts.forEach(h => h.visible = false);
            }

            // Name tag hovers over Clark for 15s after a click, then fades
            if (t < labelUntil) {
                clarkTag.visible = true;
                clarkTag.position.set(dogGroup.position.x, dogGroup.position.y + 0.52, dogGroup.position.z);
                const remain = labelUntil - t;
                clarkTag.material.opacity = Math.min(1, remain / 2.5);
            } else if (clarkTag.visible) {
                clarkTag.visible = false;
            }

            // Asleep, and not being fussed over: a dream of somewhere else.
            const dreaming = ds.mode === 'inBed' && theme !== 'northPole' && t >= petUntil;
            if (dreaming) {
                if (dreamCursor < 0 || t >= dreamUntil) {
                    dreamCursor = nextDreamIndex();
                    dreamShown = dreamCursor;
                    dreamSprite.material.map = dreamTextures[dreamCursor];
                    dreamUntil = t + 5.6;
                }
                dreamOpacity += (1 - dreamOpacity) * Math.min(1, dt * 2.2);
                const bob = Math.sin(t * 1.25) * 0.018;
                const e = camera.matrixWorld.elements;
                dreamRight.set(e[0], e[1], e[2]);
                dreamSprite.position.set(dogGroup.position.x, dogGroup.position.y + 0.26 + bob, dogGroup.position.z);
                dreamSprite.position.addScaledVector(dreamRight, 0.05);
                const dist = Math.max(1, camera.position.distanceTo(dogGroup.position));
                const dreamH = THREE.MathUtils.clamp(dist * 0.145, 0.85, 2.4);
                dreamSprite.scale.set(dreamH * (400 / 360), dreamH, 1);
                dreamSprite.visible = true;
                dreamSprite.material.opacity = dreamOpacity;
            } else {
                dreamCursor = -1;
                dreamUntil = 0;
                dreamOpacity += (0 - dreamOpacity) * Math.min(1, dt * 3.2);
                dreamSprite.material.opacity = Math.max(0, dreamOpacity);
                dreamSprite.visible = dreamOpacity > 0.03;
            }

            // Zero-g: dog floats and gently tumbles in spaceship
            if (theme === 'spaceship') {
                dogGroup.position.y += 0.14 + Math.sin(t * 0.28) * 0.04;
                dogGroup.rotation.z = Math.sin(t * 0.16) * 0.13;
                dogGroup.rotation.x = Math.sin(t * 0.11) * 0.06;
            } else {
                if (ds.mode !== 'roll' && ds.mode !== 'shake') dogGroup.rotation.z = 0;   // roll/shake own this axis while active
                dogGroup.rotation.x = 0;   // otherwise only zero-g ever touches this axis, and it must not linger
            }

            tintColor.copy(coolMon).lerp(warmMon, c);

            if (theme === 'room') {
                const stormLeft = rmStormUntil - t;
                if (stormLeft > 0) {
                    const age = RM_STORM_DUR - stormLeft;
                    rmStormEnv = Math.min(Math.min(1, age / 0.7), Math.min(1, stormLeft / 2.4));
                } else rmStormEnv = 0;
                if (!prefersReducedMotion() && stormLeft > 0.4 && t >= rmNextBolt) {
                    rmBoltAt = t;
                    rmNextBolt = t + 2.5 + Math.random() * 2.4;
                    if (soundOn && audioCtx) thunder(0.08, 0.16);
                }
                const boltAge = t - rmBoltAt;
                const fl = (boltAge >= 0 && boltAge < 0.55)
                    ? (boltAge < 0.12 ? 1 : Math.max(0, 1 - (boltAge - 0.12) / 0.43))
                    : 0;
                rmFlash = fl;
                scene.background.copy(rmSkyRest).lerp(rmSkyBolt, rmFlash * 0.5);
                scene.fog.color.copy(scene.background);
                scene.fog.density = 0.018 + rmStormEnv * 0.01;
                tintColor.copy(rmScreenCool).lerp(rmScreenWarm,c);
                rmRainBoost += dt * rmStormEnv * 0.16;
                rmRainTex.offset.y = t * 0.022 + rmRainBoost;
                rmRain.material.opacity = 0.75 + rmStormEnv * 0.22;
                const sway = 0.008 + rmStormEnv * 0.045;
                rmCurtains.forEach((curtain,i)=>{curtain.rotation.z=Math.sin(t*(0.42+rmStormEnv*1.6)+i)*sway;});
                cityMesh.material.color.setScalar(Math.min(2.6, 1 - rmStormEnv * 0.78 + rmFlash * 2.3));
                if (rmStormEnv < 0.01 && rmFlash < 0.01) {
                    glassMesh.material.color.setHex(0x99bbff);
                    glassMesh.material.opacity = 0.05;
                } else {
                    glassMesh.material.color.setHex(rmFlash > 0.35 ? 0xf4f7ff : 0x7f98b4);
                    glassMesh.material.opacity = 0.05 + rmStormEnv * 0.2 + rmFlash * 0.62;
                }
                rmStormLight.intensity = rmFlash * 28;
                if (t < rmStormLabelUntil) {
                    rmStormSprite.visible = true;
                    rmStormSprite.material.opacity = Math.min(1, (rmStormLabelUntil - t) / 1.1);
                } else if (rmStormSprite.visible) {
                    rmStormSprite.visible = false;
                    rmStormSprite.material.opacity = 0;
                }
                rmRecordSpeed=THREE.MathUtils.lerp(rmRecordSpeed,rmRecordPlaying?1:0,Math.min(1,dt*2));
                rmRecord.rotation.y-=dt*3.49*rmRecordSpeed;
                rmTonearm.rotation.y=THREE.MathUtils.lerp(rmTonearm.rotation.y,rmRecordPlaying?-0.40:0.25,Math.min(1,dt*3));
                rmRecordLED.material.emissiveIntensity=rmRecordPlaying?0.8:0.05;
                rmShelfGlow.intensity=1.3*b;
                const now=new Date(),seconds=now.getSeconds()+now.getMilliseconds()/1000;
                rmClockHands[0].rotation.z=-(now.getHours()%12+now.getMinutes()/60)*Math.PI/6;
                rmClockHands[1].rotation.z=-(now.getMinutes()+seconds/60)*Math.PI/30;
                rmClockHands[2].rotation.z=-seconds*Math.PI/30;
                if(controls.autoRotate) {
                    const azimuth=controls.getAzimuthalAngle();
                    if(azimuth< -0.12) controls.autoRotateSpeed=-0.18;
                    if(azimuth>1.32) controls.autoRotateSpeed=0.18;
                }
                if(soundOn && audioCtx && rmRecordPlaying && t>rmNextChord){rmNextChord=t+4.1;rmPlayChord();}
                if (t < rmGuitarLabelUntil) {
                    rmChordSprite.visible = true;
                    rmChordSprite.material.opacity = Math.min(1, (rmGuitarLabelUntil - t) / 1.2);
                } else if (rmChordSprite.visible) {
                    rmChordSprite.visible = false;
                    rmChordSprite.material.opacity = 0;
                }
                const strumLeft = rmStrumUntil - t;
                rmGuitarStrings.forEach((s, i) => {
                    const env = strumLeft > 0 && !prefersReducedMotion() ? Math.exp(-(0.9 - strumLeft) * 5) : 0;
                    s.position.x = s.userData.homeX + Math.sin(t * 55 + i * 1.3) * 0.0035 * env;
                });

                // String lights. Calm holds a steady glow; a storm dims them
                // and a bolt glints off the glass.
                const lightMode = RM_LIGHT_MODES[rmLightMode];
                const lightStorm = 1 - rmStormEnv * 0.5;
                rmBulbMats.forEach((mat, i) => {
                    if (lightMode.hi === 0) {
                        mat.emissive.setHex(0x4a3a28);
                        mat.emissiveIntensity = 0.18;
                    } else {
                        const tw = calm ? 1 : 0.7 + 0.3 * Math.sin(t * (1.2 + (i % 5) * 0.18) + rmLightPhases[i]);
                        mat.emissive.setHex(lightMode.color);
                        mat.emissiveIntensity = (1.15 + 1.35 * tw) * lightStorm + rmFlash * 6;
                    }
                });
                const lightPulse = (lightMode.hi === 0 || calm) ? 1 : 0.88 + 0.12 * Math.sin(t * 1.1);
                rmStringLight.color.setHex(lightMode.light);
                rmStringFill.color.setHex(lightMode.light);
                rmStringLight.intensity = lightMode.hi * b * lightPulse * lightStorm + rmFlash * 4;
                rmStringFill.intensity = lightMode.fill * b * lightPulse * lightStorm;
                if (t < rmLightLabelUntil) {
                    rmLightSprite.visible = true;
                    rmLightSprite.material.opacity = Math.min(1, (rmLightLabelUntil - t) / 1.1);
                } else if (rmLightSprite.visible) {
                    rmLightSprite.visible = false;
                    rmLightSprite.material.opacity = 0;
                }

                // Rack ports stay lit. Calm holds them steady; otherwise they blink softly.
                const traceMoving = rmTraceActive && !calm && rmTraceT0 >= 0;
                if (traceMoving) {
                    const u = (wallT - rmTraceT0) / 4.6;
                    for (let i = 0; i < rmPackets.length; i++) {
                        const s = u - i * 0.1;
                        const p = rmPackets[i];
                        if (s > 0.02 && s < 0.985) {
                            p.visible = true;
                            p.position.copy(rmTraceCurve.getPoint(s));
                            rmTraceCurve.getTangent(s, rmPacketTangent);
                            p.lookAt(rmPacketTangent.add(p.position));
                            p.material.emissiveIntensity = 3.6 + Math.sin(wallT * 9 + i) * 0.7;
                        } else p.visible = false;
                    }
                } else if (rmPackets[0].visible) {
                    rmPackets.forEach(p => { p.visible = false; });
                }
                const ledDim = 0.5 + 0.5 * Math.min(b, 1.6);
                rackLeds.forEach(led => {
                    const blink = calm ? 1 : 0.62 + 0.38 * Math.sin(t * led.rate + led.phase);
                    led.mat.emissiveIntensity = led.base * blink * ledDim * (1 - rmStormEnv * 0.25);
                });

                // Hemisphere — whole-scene ambient fill, color-shifted.
                // A storm pulls it down, and a bolt punches it back up.
                const stormDim = 1 - rmStormEnv * 0.38;
                hemiLight.intensity = BASE.hemi * b * stormDim + rmFlash * 8;
                hemiLight.color.copy(coolSky).lerp(warmSky, c);
                hemiLight.groundColor.copy(coolGround).lerp(warmGround, c);

                // Directional fill — broad even illumination, color-shifted
                fillLight.intensity = BASE.fill * b * stormDim + rmFlash * 3.2;
                fillLight.color.copy(coolFill).lerp(warmFill, c);

                // A siren wails somewhere out in the city, rare and distant
                if (soundOn && audioCtx && t > rmNextSiren) {
                    rmNextSiren = t + 35 + Math.random() * 40;
                    siren();
                }
            } else {
                rmStormEnv = 0;
                rmFlash = 0;
                rmStormLight.intensity = 0;
                rmStringLight.intensity = 0;
                rmStringFill.intensity = 0;
            }
            if (theme === 'forest') {
                // ── Forest day/night cycle (time slider: 0 night → 1 noon) ──
                const td = params.time;
                if (td < 0.5) skyCol.copy(skyNight).lerp(skyDusk, td * 2);
                else skyCol.copy(skyDusk).lerp(skyDay, (td - 0.5) * 2);
                scene.background.copy(skyCol);
                scene.fog.color.copy(skyCol).multiplyScalar(0.92);
                scene.fog.density = 0.028 + (1 - td) * 0.018;

                hemiLight.intensity = (0.9 + td * 3.6) * b;
                hemiLight.color.copy(skyCol);
                hemiLight.groundColor.copy(grNight).lerp(grDay, td);
                fillLight.intensity = 0.4 * b;
                fillLight.color.copy(skyCol);

                // Sun climbs from the horizon to overhead
                const el = -0.10 + td * 1.35;
                const sy = Math.sin(el), sc = Math.cos(el);
                forestSun.position.set(-sc * 9, sy * 10 + 0.3, -4.5);
                forestSun.intensity = Math.max(0, td - 0.07) * 5.5 * b;
                forestSun.color.copy(sunWarm).lerp(sunNoon, Math.min(1, td * 1.4));
                sunDisc.position.set(-sc * 10.5, sy * 11 + 0.3, -5.2);
                sunDisc.material.opacity = THREE.MathUtils.clamp((td - 0.08) * 4, 0, 1);
                sunDisc.lookAt(camera.position);

                // Moon + stars take over after dark
                moonDisc.material.opacity = THREE.MathUtils.clamp((0.5 - td) * 3.2, 0, 1);
                moonDisc.lookAt(camera.position);
                forestMoonLight.intensity = Math.max(0, 0.5 - td) * 3.6 * b;
                starMat.opacity = THREE.MathUtils.clamp((0.45 - td) * 2.6, 0, 1);

                // Fireflies wander once the light fades
                ffMat.opacity = THREE.MathUtils.clamp((0.4 - td) * 3, 0, 1) * (0.7 + Math.sin(t * 3.1) * 0.3);
                if (ffMat.opacity > 0.01) {
                    const fp = fireflies.geometry.attributes.position.array;
                    for (let i = 0; i < FF_N; i++) {
                        const s = ffSeed[i*4+3];
                        fp[i*3]   = ffSeed[i*4]   + Math.sin(t * 0.35 + s) * 0.5;
                        fp[i*3+1] = ffSeed[i*4+1] + Math.sin(t * 0.8 + s * 2) * 0.18;
                        fp[i*3+2] = ffSeed[i*4+2] + Math.cos(t * 0.3 + s) * 0.5;
                    }
                    fireflies.geometry.attributes.position.needsUpdate = true;
                }

                // Campfire — flicker scaled by the campfire slider
                const fb = params.lampBrightness;
                const fFlick = Math.sin(t * 11) * 0.18 + Math.sin(t * 23.7) * 0.12 + Math.sin(t * 5.3) * 0.10;
                fireLight.intensity = Math.max(0, (1.6 + fFlick) * fb * 2.2);
                for (let i = 0; i < flames.length; i++) {
                    const f = flames[i];
                    const sFl = fb < 0.05 ? 0.001 : 0.75 + Math.sin(t * 9 + i * 2.4) * 0.18 + fb * 0.25;
                    f.scale.set(sFl, sFl * (1 + Math.sin(t * 13 + i) * 0.12), sFl);
                    f.position.y = f.userData.baseY * f.scale.y;
                    f.rotation.y = t * (1.2 + i * 0.5);
                }
                ember.material.color.setHSL(0.03, 1.0, 0.10 + 0.14 * Math.min(fb, 1.5) + Math.sin(t * 7) * 0.03);

                // ── Seasons (season slider: spring 0 → summer .33 → autumn .66 → winter 1) ──
                const sv = params.season;
                const seasonW = center => Math.max(0, 1 - Math.abs(sv - center) / (1 / 3));
                const wSpring = seasonW(0), wSummer = seasonW(1 / 3), wAutumn = seasonW(2 / 3), wWinter = seasonW(1);
                const { spring: gSp, summer: gSu, autumn: gAu, winter: gWi } = seasonGroundCols;
                forestGround.material.color.setRGB(
                    gSp.r * wSpring + gSu.r * wSummer + gAu.r * wAutumn + gWi.r * wWinter,
                    gSp.g * wSpring + gSu.g * wSummer + gAu.g * wAutumn + gWi.g * wWinter,
                    gSp.b * wSpring + gSu.b * wSummer + gAu.b * wAutumn + gWi.b * wWinter,
                );
                for (const bl of seasonBlossoms) {
                    bl.visible = wSpring > 0.02;
                    bl.scale.setScalar(wSpring);
                }
                for (const cap2 of seasonSnowCaps) {
                    cap2.visible = wWinter > 0.02;
                    cap2.scale.setScalar(wWinter);
                }
                for (const leaf of leafLitter) {
                    leaf.visible = wAutumn > 0.02;
                    leaf.scale.setScalar(wAutumn);
                }
                // Falling leaves in autumn, snow in winter — one shared system
                fallMat.opacity = Math.max(wAutumn, wWinter) * 0.7;
                fallMat.color.copy(leafFallCol).lerp(snowFallCol, wWinter / Math.max(0.001, wAutumn + wWinter));
                const fallSpeed = 0.35 + wWinter * 0.15;
                const driftAmt = 0.35 * wAutumn + 0.06 * wWinter;
                const fp3 = fallGeo.attributes.position.array;
                for (let i = 0; i < FALL_N; i++) {
                    const seed = fallSeed[i*4+3];
                    fp3[i*3]   = fallSeed[i*4]   + Math.sin(t * 0.6 + seed * 9) * driftAmt;
                    fp3[i*3+1] = ((fallSeed[i*4+1] - t * fallSpeed) % 3.6 + 3.6) % 3.6;
                    fp3[i*3+2] = fallSeed[i*4+2] + Math.cos(t * 0.5 + seed * 7) * driftAmt;
                }
                fallGeo.attributes.position.needsUpdate = true;

                // Songbirds by day, an owl once the sky goes dark
                if (soundOn && audioCtx) {
                    if (td > 0.4 && t > fsNextChirp) {
                        fsNextChirp = t + 3 + Math.random() * 6;
                        chirp();
                    }
                    if (td < 0.35 && t > fsNextOwl) {
                        fsNextOwl = t + 12 + Math.random() * 14;
                        owl();
                    }
                }
            } else if (theme === 'northPole') {
                scene.background.setHex(0x071833);
                scene.fog.color.setHex(0x0c2748);
                scene.fog.density = 0.018;
                hemiLight.intensity = 1.25 * b;
                hemiLight.color.setHex(0xb7d4ff);
                hemiLight.groundColor.setHex(0xf3f7ff);
                fillLight.intensity = 0.9 * b;
                fillLight.color.setHex(0xfff1d6);
                fillLight.position.set(-6, 8, 8);
                npPlayStep(calm ? wallDt : dt, calm ? wallT : t, decorT);
                if (soundOn && audioCtx && t > npNextBells) {
                    npNextBells = t + 14 + Math.random() * 16;
                    bells();
                }
            } else if (theme === 'spaceship') {
                // ── Spaceship: orbital module, clean white cabin light ──
                scene.background.setHex(0x000208);
                scene.fog.color.setHex(0x05070c);
                scene.fog.density = 0.030;

                // Even white LED cabin lighting with a soft cool bounce
                hemiLight.intensity = 3.4 * b;
                hemiLight.color.setHex(0xe8ecf4);
                hemiLight.groundColor.setHex(0x6e7278);
                fillLight.intensity = 1.7 * b;
                fillLight.color.setHex(0xf4f6fa);
                spCockpitLight.intensity = 2.4 * b;

                // Engine thruster glow (lamp slider = "thrusters")
                const thrStr = params.lampBrightness;
                const thrFlick = Math.sin(t*11.3)*0.10 + Math.sin(t*23.7)*0.06 + Math.sin(t*7.1)*0.08;
                spEngineLight.intensity  = Math.max(0, (1.4 + thrFlick) * thrStr * 1.8) * b;
                spEngineLight2.intensity = Math.max(0, (1.1 + thrFlick*0.8) * thrStr * 1.2) * b;
                // Pulse thruster mesh color
                const thrBright = 0.4 + thrStr * 0.6 + thrFlick * 0.2;
                spThrusterMesh.material.color.setHSL(0.06, 1.0, Math.min(0.65, thrBright));
                spThrusterMesh2.material.color.setHSL(0.62, 1.0, Math.min(0.60, thrBright*0.9));

                // Emergency strips slow pulse
                const pulse = Math.sin(t * 1.5) * 0.5 + 0.5;
                spAlertMat.emissiveIntensity = 0.15 + pulse * 0.60;

                // Status LEDs blink at individual rates
                for (const led of spStatusLEDs) {
                    led.material.emissiveIntensity = (Math.sin(t * led.userData.blinkRate) > 0) ? 1.4 : 0.12;
                }

                // Zero-g floating objects bob and slowly tumble
                for (const grp of spFloatItems) {
                    const ph = grp.userData.floatPhase;
                    grp.position.y = grp.userData.floatBase + Math.sin(t*0.32 + ph)*0.055;
                    grp.rotation.x = Math.sin(t*0.18 + ph*1.3)*0.14;
                    grp.rotation.z = Math.sin(t*0.24 + ph*0.8)*0.10;
                }

                // A soft electronic blip from the console now and then
                if (soundOn && audioCtx && t > spNextBeep) {
                    spNextBeep = t + 4 + Math.random() * 8;
                    beep();
                }
            } else if (theme === 'river') {
                // ── River day cycle (time slider: 0 misty dawn → 1 clear noon) ──
                const td = params.time;
                rSkyCol.copy(rSkyDawn).lerp(rSkyNoon, td);
                scene.background.copy(rSkyCol);
                scene.fog.color.copy(rSkyCol).multiplyScalar(0.96);
                scene.fog.density = 0.006 + (1 - td) * 0.021;

                hemiLight.intensity = (1.25 + td * 1.2) * b;
                hemiLight.color.copy(rSkyCol);
                hemiLight.groundColor.copy(rGrDawn).lerp(rGrNoon, td);
                fillLight.intensity = 0.7 * b;
                fillLight.color.copy(rSkyCol);

                // Sun climbs over the far bank behind the dam
                const el = 0.13 + td * 1.22;
                const sy = Math.sin(el), sc = Math.cos(el);
                riverSun.position.set(-sc * 8.5, sy * 10 + 0.4, -6.5);
                riverSun.intensity = (0.65 + td * 3.0) * b;
                riverSun.color.copy(rSunDawn).lerp(rSunNoon, Math.min(1, td * 1.35));
                riverSunDisc.position.set(-sc * 10.5, sy * 11.5 + 0.5, -8.5);
                riverSunDisc.material.opacity = 0.6 + (1 - td) * 0.35;
                riverSunDisc.lookAt(camera.position);

                // Current slides downstream; spillway churns
                rvWaterTime.value = t;
                rivTex.offset.y -= dt * 0.055;
                rapidsTex.offset.y -= dt * 0.55;
                rapids2Tex.offset.y -= dt * 0.3;
                resTex.offset.x += dt * 0.006;
                for (let i = 0; i < spillSheets.length; i++) {
                    spillSheets[i].material.map.offset.y -= dt * (1.0 + i * 0.09);
                    spillSheets[i].material.opacity = 0.8 + Math.sin(t * 7 + i * 2.1) * 0.08;
                }
                for (let i=0;i<rvFoamSeeds.length;i++) {
                    const f=rvFoamSeeds[i],z=-2.8+(f.z+t*f.speed)%26;
                    const x=THREE.MathUtils.lerp(rvLeft(z),rvRight(z),f.u)+Math.sin(z*1.2+i)*0.05;
                    rvDummy.position.set(x,RIV.water+0.028,z);rvDummy.rotation.set(-Math.PI/2,0,Math.sin(z+i)*0.14);
                    rvDummy.scale.set(f.s,f.s*(2+Math.sin(i)*0.7),1);rvDummy.updateMatrix();rvFoam.setMatrixAt(i,rvDummy.matrix);
                }
                rvFoam.instanceMatrix.needsUpdate=true;
                for(let i=0;i<rvLeafSeeds.length;i++) {
                    const leaf=rvLeafSeeds[i],p=(leaf.phase+t*0.045)%1;
                    const x=leaf.x+Math.sin(t*0.3+i)*0.65,z=leaf.z+p*1.6;
                    const floor=Math.max(RIV.water+0.045,rivH(x,z)+0.05);
                    rvDummy.position.set(x,floor+Math.max(0,1-p*1.35)*3.5,z);
                    rvDummy.rotation.set(p>0.74?-Math.PI/2:t*1.3+i,t*0.5+i,p>0.74?i:Math.sin(t+i)*0.7);
                    rvDummy.scale.setScalar(leaf.s);rvDummy.updateMatrix();rvFalling.setMatrixAt(i,rvDummy.matrix);
                }
                rvFalling.instanceMatrix.needsUpdate=true;
                rvEddies.forEach((wake,i)=>{wake.material.opacity=0.42+Math.sin(t*1.7+i)*0.10;});

                // Spray mist rises off the stilling basin, thicker at dawn
                const mp = mistPoints.geometry.attributes.position.array;
                for (let i = 0; i < MIST_N; i++) {
                    const ph = (mistBase[i * 3 + 2] + t * 0.16) % 1;
                    mp[i * 3]     = mistBase[i * 3] + Math.sin(t * 0.7 + i) * 0.12;
                    mp[i * 3 + 1] = 0.05 + ph * 1.5;
                    mp[i * 3 + 2] = mistBase[i * 3 + 1] + ph * 0.8 + Math.cos(t * 0.5 + i) * 0.08;
                }
                mistPoints.geometry.attributes.position.needsUpdate = true;
                mistMat.opacity = 0.16 + (1 - td) * 0.22;

                // Anglers: rods bob with the drift, an occasional recast flick,
                // and every so often a fish on — rod slams down and shakes
                for (let i = 0; i < anglers.length; i++) {
                    const a = anglers[i];
                    const hk = (t + a.phase * 4.1) % 27;
                    if (hk < 2.6) {
                        a.rodGrp.rotation.x = a.baseRX + 0.5 + Math.sin(t * 16) * 0.07;
                    } else {
                        const bob = Math.sin(t * 1.25 + a.phase) * 0.045;
                        const cp = (t + a.phase * 2.3) % 12;
                        const flick = cp < 0.85 ? Math.sin((cp / 0.85) * Math.PI) * 0.55 : 0;
                        a.rodGrp.rotation.x = a.baseRX + bob + flick;
                    }
                    const rp = ((t * 0.6 + a.phase) % 1.9) / 1.9;
                    a.ring.scale.setScalar(0.4 + rp * 2.6);
                    a.ring.material.opacity = (1 - rp) * 0.45;
                }

                // Salmon leap at the dam, wriggle, and splash back in
                const LEAP = 1.0;
                for (let i = 0; i < salmon.length; i++) {
                    const s = salmon[i];
                    const cyc = (t + s.phase) % s.period;
                    const cycleIdx = Math.floor((t + s.phase) / s.period);
                    const h1 = Math.abs(Math.sin(cycleIdx * 12.9898 + i * 78.233));
                    const lx = RIV.x0 + 0.7 + h1 * (RIV.x1 - RIV.x0 - 1.4);
                    const lz = RIV.damZ + 2.7 + Math.abs(Math.sin(cycleIdx * 3.7 + i)) * 1.7;
                    if (cyc < LEAP) {
                        const p = cyc / LEAP;
                        s.f.visible = true;
                        s.f.position.set(lx, RIV.water - 0.16 + Math.sin(p * Math.PI) * 1.05, lz - p * 0.55);
                        s.f.rotation.x = 0.95 - p * 2.0;      // nose-up out of the water, over, nose-down in
                        s.f.rotation.z = Math.sin(p * 17) * 0.14;   // mid-air wriggle
                    } else {
                        s.f.visible = false;
                    }
                    const spT = (cyc - LEAP) / 0.7;
                    if (spT >= 0 && spT < 1) {
                        s.splash.visible = true;
                        s.splash.position.set(lx, RIV.water + 0.018, lz - 0.55);
                        s.splash.scale.setScalar(0.4 + spT * 3.0);
                        s.splash.material.opacity = (1 - spT) * 0.65;
                    } else {
                        s.splash.visible = false;
                    }
                }

                // A tapped spot on the water spooks a fish into the air
                if (spook) {
                    if (spook.t0 === null) spook.t0 = t;
                    const el2 = t - spook.t0;
                    if (el2 < 0.9) {
                        const p2 = el2 / 0.9;
                        spookSalmon.f.visible = true;
                        spookSalmon.f.position.set(spook.x, RIV.water - 0.16 + Math.sin(p2 * Math.PI) * 0.85, spook.z - p2 * 0.4);
                        spookSalmon.f.rotation.x = 0.95 - p2 * 2.0;
                        spookSalmon.f.rotation.z = Math.sin(p2 * 17) * 0.14;
                    } else {
                        spookSalmon.f.visible = false;
                        const st2 = (el2 - 0.9) / 0.7;
                        if (st2 < 1) {
                            spookSalmon.splash.visible = true;
                            spookSalmon.splash.position.set(spook.x, RIV.water + 0.018, spook.z - 0.4);
                            spookSalmon.splash.scale.setScalar(0.4 + st2 * 3.0);
                            spookSalmon.splash.material.opacity = (1 - st2) * 0.65;
                        } else {
                            spookSalmon.splash.visible = false;
                            spook = null;
                        }
                    }
                }

                // Dawn chorus — sparse songbird phrases, thickest in the mist
                if (soundOn && audioCtx && Math.random() < dt * (0.08 + (1 - td) * 0.3)) chirp();
            } else if (theme === 'lighthouse') {
                // ── Storm cycle (slider: 0 brooding dusk → 1 full gale) ──
                const storm = params.time;

                // Lightning: schedule strikes, flash the world, roll thunder after.
                // Calm holds the next bolt off and lets a flash already in the sky die.
                if (prefersReducedMotion()) {
                    if (t + 4 > lhNextStrike) lhNextStrike = t + 6;
                    if (t - lhFlashT < 0.4) lhFlashT = t - 1;
                } else if (t > lhNextStrike) {
                    lhFlashT = t;
                    lhNextStrike = t + 4 + Math.random() * (18 - storm * 13);
                    bolt.position.set(-10 - Math.random() * 9, 4.5, -12 + Math.random() * 22);
                    bolt.rotation.y = Math.random() * 0.8 - 0.4;
                    if (soundOn && audioCtx) thunder(0.4 + Math.random() * 1.6);
                }
                const fl = Math.max(0, 1 - (t - lhFlashT) / 0.30);
                const flash = fl * fl * (0.7 + storm * 0.5);
                bolt.material.opacity = fl > 0.55 ? (fl - 0.55) * 2.2 : 0;
                bolt.lookAt(camera.position.x, bolt.position.y, camera.position.z);

                lhSkyCol.copy(lhSkyCalm).lerp(lhSkyStorm, storm);
                lhSkyCol.lerp(new THREE.Color(0xaab8d0), flash * 0.55);
                scene.background.copy(lhSkyCol);
                scene.fog.color.copy(lhSkyCol).multiplyScalar(0.9);
                scene.fog.density = 0.020 + storm * 0.016 - flash * 0.012;

                hemiLight.intensity = (1.7 - storm * 0.5 + flash * 5.5) * b;
                hemiLight.color.set(0x5a6a84).lerp(lhSkyCol, 0.5);
                hemiLight.groundColor.copy(lhGrCalm).lerp(lhGrStorm, storm);
                fillLight.intensity = (0.75 + flash * 3.5) * b;
                fillLight.color.set(0x6a7890);

                // Beacon sweeps; brightness rides the beacon slider
                const beacon = params.lampBrightness;
                beaconGrp.rotation.y = t * 0.55 * (beaconFast ? 2.6 : 1);
                beamMat.opacity = 0.022 + beacon * 0.04 + storm * 0.01;
                beaconSpot.intensity = beacon * 9;
                lanternLight.intensity = 2.0 + beacon * 3.0 + Math.sin(t * 0.55 * 4) * 0.3;
                buoyLamp.material.emissiveIntensity = (Math.sin(t * 2.4) > 0.55 ? 2.4 : 0.15);

                // Sea swell rolls in; the whole surface heaves
                const sp3 = seaGeo.attributes.position;
                for (let i = 0; i < sp3.count; i++) {
                    const wx = sp3.getX(i) + seaMesh.position.x;
                    const wz = -sp3.getY(i);
                    sp3.setZ(i, swellH(wx, wz, t, storm));
                }
                sp3.needsUpdate = true;
                seaGeo.computeVertexNormals();
                seaTex.offset.x += dt * (0.02 + storm * 0.03);
                buoyGrp.position.y = SEA.level + swellH(-12.5, 3.5, t, storm);
                buoyGrp.rotation.z = Math.sin(t * 1.1) * 0.16 * (0.4 + storm);
                buoyGrp.rotation.x = Math.sin(t * 0.8 + 1) * 0.13 * (0.4 + storm);

                // Breakers surge and retreat at the cliff base
                for (let i = 0; i < breakers.length; i++) {
                    const ph = Math.sin(t * 0.85 + i * 2.1) * 0.5 + 0.5;
                    breakers[i].material.opacity = (0.08 + ph * 0.32) * (0.4 + storm * 0.6);
                    breakers[i].position.x = SEA.cliffX - 0.9 - i * 0.85 - ph * 0.5;
                }
                lhFoamTex.offset.y += dt * 0.12;

                // Rain drives sideways in the gusts
                const rp3 = rainPoints.geometry.attributes.position.array;
                for (let i = 0; i < RAIN_N; i++) {
                    rp3[i * 3]     += dt * (2.2 + storm * 2.6);
                    rp3[i * 3 + 1] -= dt * (6.5 + storm * 4);
                    if (rp3[i * 3 + 1] < 0) rp3[i * 3 + 1] = 9;
                    if (rp3[i * 3] > 11) rp3[i * 3] = -11;
                }
                rainPoints.geometry.attributes.position.needsUpdate = true;
                rainMat.opacity = storm * 0.42;

                // Cottage window flickers warmly against the dark
                cottageWin.material.emissiveIntensity = 1.35 + Math.sin(t * 6.2) * 0.1 + Math.sin(t * 13.7) * 0.06;
                cottageLight.intensity = 1.4 + Math.sin(t * 6.2) * 0.15;

                // Hearth smoke streams sideways off the chimney, flattened by the wind
                lhSmokeMat.opacity = 0.16 + storm * 0.22;
                const lsp = lhSmokeGeo.attributes.position.array;
                for (let i = 0; i < HT_LHSMOKE_N; i++) {
                    const ph = (lhSmokeSeed[i] + t * 0.10) % 1;
                    lsp[i * 3]     = lhChimneyTop.x - ph * (0.9 + storm * 1.6) + Math.sin(t * 0.6 + i) * 0.05;
                    lsp[i * 3 + 1] = lhChimneyTop.y + ph * 0.9 + Math.sin(t * 0.4 + i) * 0.06;
                    lsp[i * 3 + 2] = lhChimneyTop.z + Math.sin(t * 0.5 + i * 2) * 0.12 * (1 + ph);
                }
                lhSmokeGeo.attributes.position.needsUpdate = true;

                // Gulls wheel over the break, blown ragged as the storm builds
                for (let i = 0; i < gulls.length; i++) {
                    const gl = gulls[i];
                    const a = (t * gl.sp * (0.6 + storm * 0.9) + gl.ph) * gl.dir;
                    gl.g.position.set(
                        gl.cx + Math.cos(a) * gl.r,
                        gl.h + Math.sin(t * 0.9 + gl.ph) * (0.15 + storm * 0.4) + Math.sin(t * 3.1 + gl.ph * 2) * storm * 0.1,
                        gl.cz + Math.sin(a) * gl.r * 0.7);
                    gl.g.rotation.y = -(a + Math.PI / 2 * gl.dir);
                    gl.g.rotation.z = gl.dir * 0.16 + Math.sin(t * 2 + gl.ph) * (0.08 + storm * 0.12);
                    const flap = Math.sin(t * (5.5 + storm * 5) + gl.ph * 3) * (0.45 + storm * 0.25);
                    gl.wl.rotation.z = flap;
                    gl.wr.rotation.z = -flap;
                }

                // The freighter plods across the horizon, riding the swell
                shipGrp.position.z = ((t * 0.10 + 10) % 34) - 17;
                shipGrp.position.y = SEA.level + swellH(-21, shipGrp.position.z, t, storm) * 0.6;
                shipGrp.rotation.x = Math.sin(t * 0.5) * 0.02 * (1 + storm);
                shipGrp.rotation.z = Math.sin(t * 0.7 + 2) * 0.03 * (1 + storm);

                // Foghorn sounds through the murk on a long interval
                if (soundOn && audioCtx && t > lhNextHorn) {
                    lhNextHorn = t + 24 + Math.random() * 12;
                    foghorn();
                }
            } else if (theme === 'apiary') {
                // ── Apiary: golden morning → clear afternoon ──
                const td = params.time;
                apSkyCol.copy(apSkyMorn).lerp(apSkyNoon, td);
                scene.background.copy(apSkyCol);
                scene.fog.color.copy(apSkyCol).multiplyScalar(0.97);
                scene.fog.density = 0.008 + (1 - td) * 0.012;

                hemiLight.intensity = (1.9 + td * 1.7) * b;
                hemiLight.color.copy(apSkyCol);
                hemiLight.groundColor.copy(apGrMorn).lerp(apGrNoon, td);
                fillLight.intensity = 0.75 * b;
                fillLight.color.copy(apSkyCol);
                const el = 0.2 + td * 1.1;
                apSun.position.set(Math.cos(el) * 8, Math.sin(el) * 10 + 0.5, -3.5);
                apSun.intensity = (0.9 + td * 2.6) * b;
                apSun.color.setHex(td < 0.4 ? 0xffdca0 : 0xfff2d8);

                // Ambient bees loop between their flower and their hive door
                const bp2 = beePoints.geometry.attributes.position.array;
                for (let i = 0; i < BEE_N; i++) {
                    const bs = beeSeed[i];
                    const k = Math.sin(t * bs.sp + bs.ph) * 0.5 + 0.5;   // 0 flower ↔ 1 entrance
                    const wig = 0.10 + (1 - Math.abs(k - 0.5) * 2) * 0.5; // wander widest mid-flight
                    bp2[i * 3]     = bs.fl[0] + (bs.ent.x - bs.fl[0]) * k + Math.sin(t * 2.2 + bs.ph * 3) * wig;
                    bp2[i * 3 + 1] = bs.fl[1] + (bs.ent.y - bs.fl[1]) * k + 0.25 + Math.sin(t * 3.1 + bs.ph * 2) * wig * 0.5;
                    bp2[i * 3 + 2] = bs.fl[2] + (bs.ent.z - bs.fl[2]) * k + Math.cos(t * 1.9 + bs.ph) * wig;
                }
                beePoints.geometry.attributes.position.needsUpdate = true;

                // Hero bees: fly to a flower, LAND and sit, fly home, hover at
                // the door — wings blur in flight and fold when perched
                const ss2 = (a2, b2, x2) => {
                    const u2 = THREE.MathUtils.clamp((x2 - a2) / (b2 - a2), 0, 1);
                    return u2 * u2 * (3 - 2 * u2);
                };
                for (let i = 0; i < heroBees.length; i++) {
                    const hb = heroBees[i];
                    const cyc2 = ((t * hb.sp * 3 + hb.ph) % 1 + 1) % 1;
                    let k, perched = false;
                    if (cyc2 < 0.30)      k = 1 - ss2(0, 0.30, cyc2);          // hive → flower
                    else if (cyc2 < 0.52) { k = 0; perched = true; }           // sitting on the bloom
                    else if (cyc2 < 0.82) k = ss2(0.52, 0.82, cyc2);           // flower → hive
                    else                  k = 1;                                // hovering at the door
                    const wig = perched ? 0 : (1 - Math.abs(k - 0.5) * 2) * 0.3;
                    const nx = hb.fl[0] + (hb.ent.x - hb.fl[0]) * k + Math.sin(t * 1.1 + hb.ph) * wig;
                    const ny = perched ? hb.fl[1] + 0.02
                        : hb.fl[1] + (hb.ent.y + 0.15 - hb.fl[1]) * k + 0.25 * (1 - Math.abs(k - 0.5) * 2) + (k === 1 ? Math.sin(t * 5 + hb.ph) * 0.04 : 0);
                    const nz = hb.fl[2] + (hb.ent.z - hb.fl[2]) * k + Math.cos(t * 0.9 + hb.ph) * wig;
                    if (!perched) hb.g.rotation.y = Math.atan2(nx - hb.g.position.x, nz - hb.g.position.z) + Math.PI;
                    hb.g.position.set(nx, ny, nz);
                    const flap = perched ? 0 : Math.sin(t * 46 + hb.ph) * 0.9;
                    hb.wL.rotation.z = perched ? 0.15 : 0.3 + flap;
                    hb.wR.rotation.z = perched ? -0.15 : -0.3 - flap;
                }

                // The bear shifts its weight and sniffs toward the hives
                bear.rotation.z = Math.sin(t * 0.4) * 0.02;
                bearHead.rotation.y = Math.sin(t * 0.27) * 0.35;
                bearHead.rotation.x = -0.1 + Math.max(0, Math.sin(t * 0.9)) * 0.12;   // nose lifts, scenting

                // Clark clocks any bee buzzing too close — tracks it, then snaps
                if (dogState.mode !== 'inBed') {
                    let nearBee = null, nearD = 0.9;
                    for (const hb of heroBees) {
                        const d2 = Math.hypot(hb.g.position.x - dogGroup.position.x, hb.g.position.z - dogGroup.position.z);
                        if (d2 < nearD) { nearD = d2; nearBee = hb; }
                    }
                    if (nearBee) {
                        const ldx = nearBee.g.position.x - dogGroup.position.x;
                        const ldz = nearBee.g.position.z - dogGroup.position.z;
                        let yaw2 = Math.atan2(ldx, ldz) - dogState.facing;
                        while (yaw2 > Math.PI) yaw2 -= 2 * Math.PI;
                        while (yaw2 < -Math.PI) yaw2 += 2 * Math.PI;
                        dogHeadGrp.rotation.y = THREE.MathUtils.clamp(yaw2, -1.1, 1.1);
                        dogHeadGrp.rotation.x = THREE.MathUtils.clamp(
                            -Math.atan2(nearBee.g.position.y - 0.30, Math.max(0.1, nearD)), -0.7, 0.6);
                        const snapC = (t * 1.4 + nearBee.ph) % 2.6;
                        if (snapC < 0.18) {   // the snap: quick lunge of the head
                            dogHeadGrp.rotation.x += Math.sin((snapC / 0.18) * Math.PI) * 0.35;
                            dogGroup.position.y += Math.sin((snapC / 0.18) * Math.PI) * 0.03;
                        }
                        tail.rotation.y = Math.sin(t * 14) * 0.4;   // very interested
                    }
                }

                // Smoker puffs drift from the spout (smoker slider)
                smoker.getWorldPosition(smokerWorld);
                const smk = params.lampBrightness;
                const smp = smokePoints.geometry.attributes.position.array;
                for (let i = 0; i < SMOKE_N; i++) {
                    const ph = (smokeSeed[i] + t * 0.14) % 1;
                    smp[i * 3]     = smokerWorld.x + Math.sin(t * 0.8 + i) * 0.06 + ph * 0.35;
                    smp[i * 3 + 1] = smokerWorld.y + 0.08 + ph * (0.7 + smk * 0.5);
                    smp[i * 3 + 2] = smokerWorld.z + Math.cos(t * 0.7 + i) * 0.06 + ph * 0.2;
                }
                smokePoints.geometry.attributes.position.needsUpdate = true;
                smokeMat.opacity = Math.min(0.55, smk * 0.4) * (0.7 + Math.sin(t * 2.6) * 0.3);
            } else if (theme === 'tavern') {
                // ── Tavern: firelit dark, everything breathes with the hearth ──
                scene.background.setHex(0x0a0604);
                scene.fog.color.setHex(0x0e0805);
                scene.fog.density = 0.05;

                const hearth = params.lampBrightness;
                const flick2 = Math.sin(t * 11) * 0.16 + Math.sin(t * 23.7) * 0.10 + Math.sin(t * 5.3) * 0.09;
                hemiLight.intensity = (2.3 + hearth * 1.15) * b;
                hemiLight.color.setHex(0xd49a65);
                hemiLight.groundColor.setHex(0x2c1a0a);
                fillLight.intensity = 0.7 * b;
                fillLight.color.setHex(0xffb471);
                for (const s of tvSconces) s.intensity = (0.95 + hearth * 0.45) * b;
                hearthLight.intensity = Math.max(0.1, (1.7 + flick2) * hearth * 2.6) * b;
                hearthLight2.intensity = Math.max(0.05, (0.8 + flick2 * 1.4) * hearth * 1.8) * b;

                // flames lick and sway; logs shift and pop under them
                for (let i = 0; i < tvFlames.length; i++) {
                    const f2 = tvFlames[i];
                    const s4 = hearth < 0.05 ? 0.02 : 0.55 + Math.sin(t * 9.5 + i * 2.1) * 0.22 + hearth * 0.32;
                    f2.scale.set(s4, s4 * (1 + Math.sin(t * 13 + i) * 0.15), s4);
                    f2.position.y = f2.userData.baseY + f2.scale.y * 0.16;
                    f2.rotation.y = t * (1.1 + i * 0.4);
                    f2.material.opacity = hearth < 0.05 ? 0.05 : 0.65 + Math.sin(t * 17 + i) * 0.2;
                }
                for (let i = 0; i < tvLogs.length; i++) {
                    tvLogs[i].position.y += Math.sin(t * 0.7 + i) * 0.0002;
                }
                // embers ride the draught up the flue and wink out
                const eb = tvEmbGeo.attributes.position.array;
                for (let i = 0; i < TV_EMB; i++) {
                    const seed = tvEmbSeed[i * 3], ox = tvEmbSeed[i * 3 + 1], oz = tvEmbSeed[i * 3 + 2];
                    const ph = (seed + t * (0.12 + hearth * 0.08)) % 1;
                    eb[i * 3]     = FPX2 + ox + Math.sin(t * 0.9 + i) * 0.08;
                    eb[i * 3 + 1] = 0.4 + ph * 2.5;
                    eb[i * 3 + 2] = FPZ2 + 0.32 + oz + Math.cos(t * 0.8 + i) * 0.06;
                }
                tvEmbGeo.attributes.position.needsUpdate = true;
                tvEmbMat.opacity = Math.min(0.95, hearth * 0.9) * (0.6 + Math.sin(t * 6) * 0.2);
                // the copper kettle sways very slightly on its crane
                tvKettle.rotation.z = Math.sin(t * 0.6) * 0.03;

                // candles gutter independently of the fire; the doorway lantern flickers slower
                for (const c2 of candleLights) {
                    const g3 = 0.75 + Math.sin(t * 13 + c2.ph) * 0.15 + Math.sin(t * 31 + c2.ph * 2) * 0.08;
                    if (c2.lantern) {
                        c2.l.intensity = 0.7 + Math.sin(t * 3 + c2.ph) * 0.1 + Math.sin(t * 7.3 + c2.ph) * 0.06;
                        c2.f.material.emissiveIntensity = 0.8 + Math.sin(t * 3 + c2.ph) * 0.15;
                    } else {
                        c2.l.intensity = 0.5 * g3 * b;
                        c2.f.material.emissiveIntensity = 1.6 + g3;
                    }
                }
                // the chandelier settles after a push, candlelight swaying with it
                if (Math.abs(tvChandPush) > 0.001) {
                    tvChand.rotation.z = tvChandPush * Math.sin(t * 2.4);
                    tvChandPush *= Math.pow(0.22, dt);
                } else {
                    tvChand.rotation.z = 0;
                }

                // the cauldron simmers: brew pulses, bubbles climb and pop
                brewLight.intensity = (2.2 + Math.sin(t * 2.7) * 0.6 + Math.sin(t * 6.1) * 0.3) * b;
                brew.material.emissiveIntensity = 1.1 + Math.sin(t * 2.7) * 0.3;
                const bub = bubPoints.geometry.attributes.position.array;
                for (let i = 0; i < BUB_N; i++) {
                    const ph = (bubSeed[i * 3 + 2] + t * 0.5) % 1;
                    bub[i * 3]     = CAX + Math.sin(bubSeed[i * 3] + t * 0.6) * bubSeed[i * 3 + 1];
                    bub[i * 3 + 1] = 0.74 + ph * 0.18;
                    bub[i * 3 + 2] = CAZ + Math.cos(bubSeed[i * 3] * 2 + t * 0.5) * bubSeed[i * 3 + 1];
                }
                bubPoints.geometry.attributes.position.needsUpdate = true;
                bubMat.opacity = 0.5 + Math.sin(t * 4) * 0.2;

                // gloops on the sound toggle
                if (soundOn && audioCtx && t > tvNextGloop) {
                    tvNextGloop = t + 1.2 + Math.random() * 2.8;
                    gloop();
                }

                // jack-o'-lanterns gutter like real candle stubs
                for (const j of jacks) {
                    j.l.intensity = (0.45 + Math.sin(t * 9 + j.ph) * 0.15 + Math.sin(t * 27 + j.ph * 3) * 0.10) * b;
                }
                // the bar cat breathes; one ear twitches now and then
                catBody.scale.y = 0.62 + Math.sin(t * 1.6) * 0.025;
                catHead.position.y = 0.06 + Math.sin(t * 1.6) * 0.004;
                // rain slides down both panes
                for (const rs of rainStreaks) {
                    const p3 = (rs.userData.ph + t * rs.userData.sp) % 1;
                    rs.position.y = 2.35 - p3 * 1.1;
                    rs.position.z = rs.userData.z0;
                    rs.material.opacity = 0.15 + (1 - p3) * 0.3;
                }
                // pull a tap and the lever dips, then springs back
                for (const lever of tvTaps) {
                    const pulled = t < tvTapPullUntil;
                    lever.rotation.x += ((pulled ? 0.55 : -0.35) - lever.rotation.x) * Math.min(1, dt * (pulled ? 9 : 4));
                }
                // motes drift and turn through the firelight
                const mp = tvMoteGeo.attributes.position.array;
                for (let i = 0; i < TV_MOTE; i++) {
                    const s5 = tvMoteSeed[i * 3];
                    mp[i * 3]     += Math.sin(t * 0.3 + s5) * dt * 0.06;
                    mp[i * 3 + 1] += dt * 0.03;
                    mp[i * 3 + 2] += Math.cos(t * 0.25 + s5) * dt * 0.05;
                    if (mp[i * 3 + 1] > 2.9) mp[i * 3 + 1] = 0.1;
                }
                tvMoteGeo.attributes.position.needsUpdate = true;
                tvMoteMat.opacity = 0.25 + hearth * 0.2;
            } else if (theme === 'video') {
                // ── Video store: fluorescent Friday night ──
                scene.background.setHex(0x202a2e);
                scene.fog.color.setHex(0x202a2e);
                scene.fog.density = 0.008;

                hemiLight.intensity = 1.75 * b;
                hemiLight.color.setHex(0xf0f2ea);
                hemiLight.groundColor.setHex(0x3a4258);
                fillLight.intensity = 0.8 * b;
                fillLight.color.setHex(0xeef0e8);

                // one tube is always dying — flicker a random panel
                if (t > vNextFlicker) {
                    vNextFlicker = t + 3 + Math.random() * 7;
                    vFlickerPanel = (Math.random() * fluoros.length) | 0;
                }
                for (let i = 0; i < fluoros.length; i++) {
                    fluoros[i].material.emissiveIntensity = i === vFlickerPanel
                        ? (Math.random() < 0.25 ? 0.25 : 1.0)
                        : 1.0;
                }

                // neon slider: OPEN sign + marquee glow
                const neon2 = params.lampBrightness;
                vNeonTube.emissiveIntensity = 0.1 + neon2 * 1.4;
                const returnHop = t < vReturnUntil ? Math.sin((1.2 - (vReturnUntil - t)) / 1.2 * Math.PI) : 0;
                vReturnTape.position.y = 0.99 + returnHop * 0.2;
                vReturnTape.rotation.z = returnHop * 0.22;
                vNeonLight.intensity = neon2 * 1.4 * b;
                vMarqLight.intensity = neon2 * 1.1 * b;
                openSign.material.opacity = 0.4 + Math.min(1, neon2) * 0.55 + Math.sin(t * 30) * 0.02;
                marquee.material.emissiveIntensity = 0.15 + neon2 * 0.3;

                // the rewinder never stops, and the register drawer bangs shut
                vRewHubs.forEach((h, i) => { h.rotation.y += dt * (i ? -13 : 9); });
                const drawerOut = t < vRegOpenUntil ? 0.62 : 0.36;
                vRegDrawer.position.z += (drawerOut - vRegDrawer.position.z) * Math.min(1, dt * 9);
                // kernels tumble, and jump when the kettle fires
                const popping = t < vPopBurstUntil;
                for (const k of vPopKernels) {
                    const hop = popping ? Math.abs(Math.sin(t * 9 + k.ph)) * 0.16 : Math.abs(Math.sin(t * 2.2 + k.ph)) * 0.012;
                    k.m.position.y = k.base + hop;
                    k.m.rotation.x += dt * (popping ? 6 : 0.5);
                    k.m.rotation.z += dt * (popping ? 4 : 0.3);
                }
                vPopLight.intensity = (0.5 + (popping ? 0.6 + Math.sin(t * 22) * 0.3 : 0)) * b;
                vSpinHead.rotation.y += dt * 0.09;
                vCrtLight.intensity = 0.55 + Math.sin(t * 7.3) * 0.12;

                // CRT: whatever tape is in the deck behind the counter
                if (t - vCrtLast > 0.05) {
                    vCrtLast = t;
                    const g = crtCtx, W = 160, H = 120;
                    if (t < crtForceBlue) {                       // channel change snow
                        g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, W, H);
                        for (let i = 0; i < 420; i++) {
                            const v2 = 30 + Math.random() * 210 | 0;
                            g.fillStyle = `rgb(${v2},${v2},${v2})`;
                            g.fillRect(Math.random() * W, Math.random() * H, 3, 1.6);
                        }
                    } else if (vCrtChannel === 0) {               // feature presentation bumper
                        g.fillStyle = '#0d1a63'; g.fillRect(0, 0, W, H);
                        g.fillStyle = '#ffc81e';
                        g.font = 'italic 900 15px Arial'; g.textAlign = 'center';
                        g.fillText('FEATURE', W / 2, 48);
                        g.fillText('PRESENTATION', W / 2, 68);
                        g.fillStyle = '#e8f0ff'; g.font = '9px Arial';
                        g.fillText('· be kind, rewind ·', W / 2, 96);
                    } else if (vCrtChannel === 1) {               // a car chase, sort of
                        const sky = g.createLinearGradient(0, 0, 0, H);
                        sky.addColorStop(0, '#20304e'); sky.addColorStop(1, '#0a0c12');
                        g.fillStyle = sky; g.fillRect(0, 0, W, H);
                        g.fillStyle = '#2a2c34'; g.fillRect(0, 74, W, 46);
                        g.strokeStyle = '#e8e0b0'; g.lineWidth = 3;
                        for (let i = 0; i < 5; i++) {
                            const u = ((t * 1.4 + i * 0.2) % 1);
                            g.beginPath(); g.moveTo(W / 2 - u * 90, 78 + u * 42);
                            g.lineTo(W / 2 - u * 96, 84 + u * 42); g.stroke();
                        }
                        g.fillStyle = '#c02020';
                        const bx = W / 2 + Math.sin(t * 2.1) * 26;
                        g.beginPath(); g.roundRect(bx - 20, 82, 40, 14, 5); g.fill();
                        g.beginPath(); g.roundRect(bx - 12, 74, 24, 10, 4); g.fill();
                        g.fillStyle = '#ffd070'; g.fillRect(bx - 19, 92, 6, 4); g.fillRect(bx + 13, 92, 6, 4);
                    } else if (vCrtChannel === 2) {               // rental info card
                        g.fillStyle = '#08120a'; g.fillRect(0, 0, W, H);
                        g.fillStyle = '#7ee7a0'; g.font = 'bold 10px monospace'; g.textAlign = 'left';
                        g.fillText('NEW THIS WEEK', 8, 16);
                        g.font = '9px monospace';
                        ['THE LONG DRIVE', 'CRIMSON HARBOUR', 'DOG DAYS  (staff)', 'ORBIT NINE'].forEach((r, i) =>
                            g.fillText(`${i + 1}. ${r}`, 8, 36 + i * 15));
                        g.fillStyle = 'rgba(126,231,160,0.5)';
                        g.fillRect(8, 104, 60 + Math.sin(t * 2) * 40, 3);
                    } else {                                       // colour bars
                        ['#c8c8c8', '#c8c820', '#20c8c8', '#20c820', '#c820c8', '#c82020', '#2020c8'].forEach((c2, i) => {
                            g.fillStyle = c2; g.fillRect(i * (W / 7), 0, W / 7 + 1, 88);
                        });
                        g.fillStyle = '#101014'; g.fillRect(0, 88, W, 32);
                    }
                    g.fillStyle = 'rgba(255,255,255,0.10)';
                    g.fillRect(0, ((t * 70) % H), W, 3);          // rolling bar
                    for (let y = 0; y < H; y += 3) {              // scanlines
                        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, y, W, 1);
                    }
                    crtTex.needsUpdate = true;
                    const gg = vGameCtx, boosting = t < vGameBoostUntil;
                    gg.fillStyle = '#101e31'; gg.fillRect(0, 0, 256, 192);
                    for (let i = 0; i < 45; i++) {
                        const sx = (i * 47) % 256, sy = (i * 31 + t * (boosting ? 110 : 24)) % 192;
                        gg.fillStyle = i % 3 ? '#75bfc3' : '#fae59f'; gg.fillRect(sx, sy, 2, boosting ? 9 : 2);
                    }
                    const shipX = 128 + Math.sin(t * 1.1) * 55;
                    gg.fillStyle = '#bacdd6'; gg.fillRect(shipX - 7, 134, 14, 27); gg.fillRect(shipX - 21, 152, 42, 8);
                    gg.fillStyle = '#d4536f'; gg.fillRect(shipX - 4, 139, 8, 12);
                    gg.fillStyle = '#f7c05c'; gg.fillRect(shipX - 4, 162, 8, boosting ? 22 : 8);
                    for (let i = 0; i < 4; i++) { gg.fillStyle = '#bc799b'; gg.fillRect(38 + i * 53 + Math.sin(t + i) * 12, 47 + (i % 2) * 25, 18, 8); }
                    gg.fillStyle = '#e6dfaa'; gg.font = 'bold 11px monospace'; gg.textAlign = 'left'; gg.fillText('1UP  024800', 12, 17);
                    gg.textAlign = 'right'; gg.fillText(boosting ? 'HYPERDRIVE' : 'DEMO PLAY', 244, 17);
                    gg.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 0; y < 192; y += 3) gg.fillRect(0, y, 256, 1);
                    vGameTex.needsUpdate = true;
                }

                // somebody's always rewinding
                if (soundOn && audioCtx && t > vNextRewind) {
                    vNextRewind = t + 11 + Math.random() * 14;
                    rewind();
                }
            } else if (theme === 'tillson') {
                // ── Tillson St: deep night → last of the dusk ──
                const td = params.time;
                tlSkyCol.copy(tlSkyDeep).lerp(tlSkyDusk, td);
                scene.background.copy(tlSkyCol);
                scene.fog.color.copy(tlSkyCol).multiplyScalar(1.05);
                scene.fog.density = 0.013 - td * 0.003;
                hemiLight.intensity = (1.1 + td * 1.1) * b;
                hemiLight.color.setHex(0xabb4c2);
                hemiLight.groundColor.setHex(0x30362f);
                fillLight.intensity = (0.45 + td * 0.4) * b;
                fillLight.color.setHex(0xa5b2c9);
                tlMoonLight.intensity = (1.65 - td * 0.4) * b;
                tlHouseLightL.intensity = (0.9 + td * 0.4) * b;
                tlHouseLightR.intensity = (0.68 + td * 0.3) * b;
                tlMoon.material.opacity = 1;

                // decorations slider drives every glowing prop
                const deco = params.lampBrightness;
                for (const f4 of tlFlames) {
                    f4.m.emissiveIntensity = deco * f4.base *
                        (0.75 + Math.sin(t * 11 + f4.ph) * 0.16 + Math.sin(t * 27 + f4.ph * 2) * 0.09) *
                        (f4.boostUntil && f4.boostUntil > t ? 1.7 : 1);
                }
                for (const w4 of tlWindows) {
                    // most windows hold steady; a few flicker like a TV is on
                    w4.m.emissiveIntensity = w4.base * (0.9 + Math.sin(t * 0.7 + w4.ph) * 0.06)
                        + (Math.sin(w4.ph * 5) > 0.8 ? Math.sin(t * 14 + w4.ph) * 0.25 : 0);
                }
                for (const o3 of tlOrange) {
                    o3.m.emissiveIntensity = deco * (1.2 + Math.sin(t * 2.2 - o3.ph) * 0.5);
                }
                for (const lp2 of tlLampLights) lp2.intensity = 2.2 * b;
                for (const c7 of tlCauldrons) {
                    const pulse2 = 0.75 + Math.sin(t * 2.6 + c7.ph) * 0.22 + Math.sin(t * 6.3) * 0.1;
                    c7.l.intensity = deco * 2.2 * pulse2 * b;
                    c7.m.emissiveIntensity = deco * 1.2 * pulse2;
                }
                // inflatables breathe, hung ghosts swing
                for (const sw of tlSway) {
                    sw.g.position.y = sw.y0 + Math.sin(t * 0.9 + sw.ph) * sw.amp;
                    if (sw.rot) {
                        sw.g.rotation.z = Math.sin(t * 0.7 + sw.ph) * 0.045;
                        sw.g.scale.set(1 + Math.sin(t * 1.3 + sw.ph) * 0.02, 1 + Math.sin(t * 1.1 + sw.ph) * 0.03, 1);
                    }
                }
                for (const hg3 of tlHang) {
                    hg3.g.position.y = hg3.y0 + Math.sin(t * 1.2 + hg3.ph) * 0.14;
                    hg3.g.rotation.z = Math.sin(t * 0.8 + hg3.ph) * 0.2;
                    hg3.g.rotation.y = hg3.facing + Math.sin(t * 0.5 + hg3.ph) * 0.5;
                }
                // fog rolls slowly down the street
                const fp2 = tlFog.geometry.attributes.position.array;
                for (let i = 0; i < FOG_N; i++) {
                    const dr2 = tlFogBase[i * 3 + 2];
                    fp2[i * 3] = tlFogBase[i * 3] + Math.sin(t * 0.15 + dr2 * 9) * 1.4;
                    fp2[i * 3 + 1] = 0.3 + Math.sin(t * 0.5 + dr2 * 6) * 0.07;
                    fp2[i * 3 + 2] = ((tlFogBase[i * 3 + 1] + t * (0.25 + dr2 * 0.3) + 22) % 44) - 22;
                }
                tlFog.geometry.attributes.position.needsUpdate = true;
                // bats wheel over the rooftops
                for (const bt4 of tlBats) {
                    const a7 = t * bt4.sp + bt4.ph;
                    bt4.g.position.set(Math.cos(a7) * bt4.r, bt4.h + Math.sin(t * 1.6 + bt4.ph) * 0.5,
                        bt4.cz + Math.sin(a7) * bt4.r * 0.8);
                    bt4.g.rotation.y = -a7 + Math.PI / 2;
                    const fl4 = Math.sin(t * 15 + bt4.ph) * 0.9;
                    bt4.wl.rotation.z = fl4;
                    bt4.wr.rotation.z = -fl4;
                }
                // trick-or-treaters work their way along the sidewalks
                for (const kd of tlKids) {
                    const waving = kd.waveUntil > t;
                    if (!waving) kd.z += kd.sp * kd.dir * dt;
                    if (kd.z > 22) kd.z = -22;
                    if (kd.z < -22) kd.z = 22;
                    const bounce = waving ? Math.abs(Math.sin(t * 9 + kd.ph)) * 0.07 : Math.abs(Math.sin(t * 5 + kd.ph)) * 0.035;
                    kd.g.position.set(kd.side * (TL.curb - 0.05), 0.155 + bounce, kd.z);
                    kd.g.rotation.y = waving ? (kd.side > 0 ? Math.PI / 2 : -Math.PI / 2) : (kd.dir > 0 ? 0 : Math.PI);
                    kd.g.rotation.z = waving ? Math.sin(t * 9 + kd.ph) * 0.22 : Math.sin(t * 5 + kd.ph) * 0.05;
                }
                // an owl somewhere up in the maples
                if (soundOn && audioCtx && t > tlNextOwl) {
                    tlNextOwl = t + 14 + Math.random() * 16;
                    owl();
                }
            } else if (theme === 'recall') {
                // ── Total Recall: a red dust storm, or — once the reactor is
                //    running — the first blue break in the Martian sky ──
                const atmo = params.time;                              // 0 storm → 1 terraformed
                const rx = Math.min(1, params.lampBrightness / 2.0);   // reactor output
                const dusty = 1 - atmo;

                // The sky shells and everything hung in them ride with the camera,
                // so the horizon stays out of reach however far you orbit
                rcSkyDust.position.copy(camera.position);
                rcSkyClear.position.copy(camera.position);
                rcSkyRig.position.copy(camera.position);
                rcSkyClear.material.opacity = atmo;
                rcSkyCol.copy(rcHorizonDusty).lerp(rcHorizonClear, atmo);
                scene.background.copy(rcSkyCol);
                scene.fog.color.copy(rcSkyCol).multiplyScalar(0.96);
                scene.fog.density = 0.019 - atmo * 0.013;

                // Sun burns through as the dust settles out of the air
                rcSun.intensity = (1.7 + atmo * 1.8) * b;
                rcSun.color.copy(rcSunDusty).lerp(rcSunClear, atmo);
                rcSunDisc.material.opacity = 0.45 + atmo * 0.5;
                rcSunHalo.material.opacity = 0.85 - atmo * 0.45;
                hemiLight.intensity = (0.55 + atmo * 0.75) * b;
                hemiLight.color.copy(rcSkyCol);
                hemiLight.groundColor.copy(rcGrCold).lerp(rcGrWarm, atmo);
                fillLight.intensity = (0.22 + atmo * 0.22) * b;
                fillLight.color.copy(rcSkyCol);
                rcClouds.forEach((cl, i) => {
                    cl.material.opacity = Math.max(0, (atmo - 0.35) / 0.65) * 0.5;
                    cl.position.x += dt * (0.12 + i * 0.03);
                    if (cl.position.x > 26) cl.position.x = -26;
                });

                // Pistons and sublimating ice respond to reactor output.
                const pulse = 0.82 + Math.sin(t * 1.15) * 0.12 + Math.sin(t * 3.3) * 0.06;
                for (const piston of rcPistons) piston.mesh.position.y = piston.y - rx * (0.25 + Math.sin(t * 0.65 + piston.phase) * 0.22);
                for (let i = 0; i < 160; i++) {
                    const life = (i / 160 + t * (0.025 + rx * 0.06)) % 1;
                    const angle = i * 2.39996 + life * 1.6;
                    const radius = 0.8 + (i % 7) * 0.32 + life * 1.2;
                    rcVaporPositions[i * 3] = Math.cos(angle) * radius;
                    rcVaporPositions[i * 3 + 1] = 0.9 + life * (2 + rx * 5);
                    rcVaporPositions[i * 3 + 2] = Math.sin(angle) * radius;
                }
                rcVaporGeo.attributes.position.needsUpdate = true;
                rcVaporMat.opacity = rx * 0.3;
                rcJohnny.rotation.y += ((t < rcCabLookUntil ? 1.6 : Math.sin(t * 0.5) * 0.12) - rcJohnny.rotation.y) * Math.min(1, dt * 4);
                rcBeamCol.copy(rcBeamHot).lerp(rcBeamCold, atmo);
                rcSeamMat.emissiveIntensity = (0.05 + rx * 1.3) * pulse;
                rcCoreMat.emissiveIntensity = (0.1 + rx * 2.4) * pulse;
                rcCoreMat.emissive.copy(rcBeamCol);
                rcSeamMat.emissive.copy(rcBeamCol);
                rcReactorLight.intensity = (0.4 + rx * 7) * pulse * b;
                rcReactorLight.color.copy(rcBeamCol);

                // Blowing dust, and two devils walking the plain
                rcDustMat.opacity = 0.05 + dusty * 0.4;
                const dp = rcDustGeo.attributes.position.array;
                const drift = dt * (0.8 + dusty * 2.6);
                for (let i = 0; i < RC_DUST_N; i++) {
                    dp[i * 3] += drift;
                    dp[i * 3 + 1] += Math.sin(t * 0.8 + i) * dt * 0.12;
                    if (dp[i * 3] > 23) { dp[i * 3] = -23; dp[i * 3 + 1] = Math.random() * 5.5; }
                }
                rcDustGeo.attributes.position.needsUpdate = true;
                rcDevils.forEach((d, i) => {
                    d.pts.rotation.y += dt * (2.6 + i * 0.7) * d.dir;
                    const a = t * 0.06 * d.dir + d.ph;
                    d.pts.position.set(d.cx + Math.cos(a) * 4.5, 0, d.cz + Math.sin(a) * 4.5);
                    d.pts.visible = dusty > 0.12;
                    d.pts.scale.setScalar(0.5 + dusty * 0.8);
                });

                // Processor stacks vent harder the more work the reactor is doing
                const vent = 0.25 + rx * 0.55;
                rcVentMat.opacity = vent * 0.4;
                const vp = rcVentGeo.attributes.position.array;
                for (let i = 0; i < RC_VENT_N; i++) {
                    const ph = (rcVentSeed[i] + t * 0.19) % 1;
                    const src = rcStacks[i % 2];
                    rcProc.localToWorld(rcVentWorld.copy(src.position));
                    vp[i * 3]     = rcVentWorld.x + Math.sin(t * 0.7 + i) * 0.1 + ph * 0.5;
                    vp[i * 3 + 1] = rcVentWorld.y + 0.5 + ph * (1.4 + vent * 1.6);
                    vp[i * 3 + 2] = rcVentWorld.z + Math.cos(t * 0.6 + i) * 0.1 + ph * 0.3;
                }
                rcVentGeo.attributes.position.needsUpdate = true;

                // The flag only has air to move it once the reactor has made some
                const fp = rcFlagGeo.attributes.position;
                const wind = 0.1 + atmo * 0.9;
                for (let i = 0; i < fp.count; i++) {
                    const bx = rcFlagBase[i * 3], by = rcFlagBase[i * 3 + 1];
                    const u = (bx + 0.46) / 0.92;
                    fp.setZ(i, Math.sin(t * 3.4 - u * 5.5) * 0.1 * u * wind);
                    fp.setY(i, by - u * u * 0.05 * (1 - wind));
                }
                fp.needsUpdate = true;

                // The dish sweeps for Earth; the rover looks over when prodded
                rcDishHead.rotation.y = Math.sin(t * 0.12) * 0.8;
                const roverLook = t < rcRoverLookUntil;
                rcRovHead.rotation.y += ((roverLook ? -1.15 : Math.sin(t * 0.2) * 0.25) - rcRovHead.rotation.y) * Math.min(1, dt * 3);

                // Rack and console telltales
                for (const l of rcRackLeds) l.m.emissiveIntensity = Math.sin(t * l.rate + l.ph) > 0 ? 1.4 : 0.1;
                rcAlBeaconMat.emissiveIntensity = 0.15 + Math.pow(Math.max(0, Math.sin(t * 2.1)), 6) * 2.2;
                rcAlBeaconLight.intensity = 0.1 + Math.pow(Math.max(0, Math.sin(t * 2.1)), 6) * 1.6;
                rcPodLedMat.emissiveIntensity = 0.7 + Math.sin(t * 0.9) * 0.08;

                // Halo emitters chase around the ring, and run hot mid-implant
                const implanting = t < rcImplantUntil;
                for (let i = 0; i < rcEmitters.length; i++) {
                    const chase = Math.pow(Math.max(0, Math.sin(t * (implanting ? 7 : 2) - i * 0.8)), 4);
                    rcEmitters[i].emissiveIntensity = 0.5 + chase * (implanting ? 4.5 : 1.6);
                }
                rcHaloLight.intensity = implanting ? 2.4 + Math.sin(t * 22) * 0.8 : 0.6;

                // Console readout — cheap redraw, and only while you're in this world
                if (t - rcConLast > 0.08) {
                    rcConLast = t;
                    const g = rcConCtx;
                    g.fillStyle = '#060a12'; g.fillRect(0, 0, 256, 160);
                    g.fillStyle = implanting ? '#4a1018' : '#141c2c'; g.fillRect(0, 0, 256, 18);
                    g.fillStyle = implanting ? '#ff6a7a' : '#7aa8ff';
                    g.font = 'bold 11px monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
                    g.fillText('REKALL  MEMORY IMPLANT', 7, 9);
                    g.textAlign = 'right';
                    g.fillText(implanting ? 'WRITING' : 'STANDBY', 249, 9);
                    g.textAlign = 'left';
                    // live trace
                    g.strokeStyle = implanting ? '#ff8a5a' : '#3ad0a0';
                    g.lineWidth = 1.6;
                    g.beginPath();
                    for (let x = 0; x < 240; x++) {
                        const amp = implanting ? 22 : 7;
                        const yy = 56 + Math.sin(x * 0.14 + t * 7) * amp * Math.sin(x * 0.031 + t * 1.7)
                                 + Math.sin(x * 0.4 + t * 15) * (implanting ? 6 : 1.6);
                        x === 0 ? g.moveTo(8 + x, yy) : g.lineTo(8 + x, yy);
                    }
                    g.stroke();
                    // channel bars
                    for (let i = 0; i < 8; i++) {
                        const lv = (Math.sin(t * (1.6 + i * 0.4) + i) * 0.5 + 0.5) * (implanting ? 1 : 0.4);
                        g.fillStyle = '#16202e'; g.fillRect(10 + i * 30, 92, 22, 34);
                        g.fillStyle = implanting ? '#ff7a4a' : '#2f9ad0';
                        g.fillRect(10 + i * 30, 126 - lv * 34, 22, lv * 34);
                    }
                    g.fillStyle = '#5d7590'; g.font = '9px monospace';
                    g.fillText(implanting ? 'SUBJECT: QUAID   PKG: BLUE SKIES / MARS' : 'SUBJECT: —       PKG: SELECT PACKAGE', 9, 143);
                    rcConTex.needsUpdate = true;
                }

                // REKALL neon: a steady hum, the odd dropout, and a hard cut-out
                // for a beat after you knock it
                const signOut = t < rcSignOutUntil;
                const signLv = signOut ? (Math.random() < 0.25 ? 0.35 : 0.03)
                    : 1 + Math.sin(t * 23) * 0.06 + (Math.random() < 0.015 ? -0.55 : 0);
                rcSignMat.emissiveIntensity = Math.max(0, signLv) * 1.25;
                rcSignLight.intensity = Math.max(0, signLv) * 1.3;
            } else if (theme === 'hunt') {
                // ── The hunt: frost dawn → sunrise gold → late morning ──
                const td = params.time;
                if (td < 0.35) htSkyCol.copy(htSkyDawn).lerp(htSkyMorn, td / 0.35);
                else htSkyCol.copy(htSkyMorn).lerp(htSkyDay, (td - 0.35) / 0.65);
                if (Math.abs(td - htSkyLastTime) > 0.005) {
                    htSkyTop.copy(htSkyDawn).lerp(htSkyDay, td * 0.7);
                    htSkyHorizon.setHex(0xdba983).lerp(new THREE.Color(0xe7dcc6), td);
                    const skyGradient = htSkyPaint.createLinearGradient(0, 0, 0, 512);
                    skyGradient.addColorStop(0, htSkyTop.getStyle());
                    skyGradient.addColorStop(0.54, htSkyCol.getStyle());
                    skyGradient.addColorStop(1, htSkyHorizon.getStyle());
                    htSkyPaint.fillStyle = skyGradient; htSkyPaint.fillRect(0, 0, 16, 512);
                    htSkyTex.needsUpdate = true;
                    htSkyLastTime = td;
                }
                htSkyDome.position.copy(camera.position);
                scene.background.copy(htSkyCol);
                scene.fog.color.copy(htSkyCol).multiplyScalar(0.92);
                scene.fog.density = 0.008 + (1 - td) * 0.008;

                hemiLight.intensity = (1.3 + td * 2.0) * b;
                hemiLight.color.setHex(0xb6c9d2).lerp(new THREE.Color(0xe1d6c2), td);
                hemiLight.groundColor.copy(htGrDawn).lerp(htGrDay, td);
                fillLight.intensity = 0.55 * b;
                fillLight.color.setHex(0x9eb6c5);

                const el = 0.08 + td * 1.15;
                const sy = Math.sin(el), sc = Math.cos(el);
                htSun.position.set(-sc * 18, sy * 16 + 0.4, -8);
                htSun.intensity = (0.8 + td * 2.6) * b;
                htSun.color.copy(htSunDawn).lerp(htSunDay, Math.min(1, td * 1.4));
                htSunDisc.position.set(-sc * 22, sy * 18 + 0.5, -10);
                htSunDisc.material.opacity = 0.55 + td * 0.4;
                htSunDisc.lookAt(camera.position);

                // Shafts of light through the canopy — thickest in the dawn mist, gone by mid-morning
                const shaftBase = Math.max(0, 0.3 - td * 0.32);
                htShafts.forEach((m, i) => {
                    const ang = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
                    m.rotation.y = ang;
                    m.material.opacity = shaftBase * (0.65 + 0.35 * Math.sin(t * 0.13 + i * 2.1));
                });

                // Lantern on the truck + steam off the thermos
                const lb = params.lampBrightness;
                const flick = Math.sin(t * 9.2) * 0.08 + Math.sin(t * 17) * 0.05;
                htLanternLight.intensity = Math.max(0, (0.9 + flick) * lb * 2.4);
                htThermos.getWorldPosition(htThermosWorld);
                htSteamMat.opacity = Math.min(0.45, 0.08 + lb * 0.28);
                const smp = htSteamGeo.attributes.position.array;
                for (let i = 0; i < HT_STEAM_N; i++) {
                    const ph = (htSteamSeed[i] + t * 0.35) % 1;
                    smp[i * 3]     = htThermosWorld.x + Math.sin(t * 0.8 + i) * 0.03 * ph;
                    smp[i * 3 + 1] = htThermosWorld.y + 0.1 + ph * 0.38;
                    smp[i * 3 + 2] = htThermosWorld.z + Math.cos(t * 0.7 + i) * 0.03 * ph;
                }
                htSteamGeo.attributes.position.needsUpdate = true;

                // Pack heading as a circular mean, so hunters can follow the line
                let su = 0, sv = 0;
                for (const d of htPack) {
                    su += Math.sin(d.u * Math.PI * 2);
                    sv += Math.cos(d.u * Math.PI * 2);
                }
                const packU = (Math.atan2(su, sv) / (Math.PI * 2) + 1) % 1;

                for (const d of htPack) {
                    if (d.mode === 'running') {
                        if (t > d.nextSniff) {
                            d.mode = 'sniffing';
                            d.modeUntil = t + 1.35 + Math.random() * 1.55;
                        }
                    } else if (d.mode === 'sniffing') {
                        if (t > d.modeUntil) {
                            if (Math.random() < 0.58) {
                                d.mode = 'baying';
                                d.modeUntil = t + 1.05 + Math.random() * 0.45;
                                if (soundOn && audioCtx) bay(Math.random());
                            } else {
                                d.mode = 'running';
                                d.burstUntil = t + 1.5;
                                d.nextSniff = t + 4.2 + Math.random() * 6.5;
                            }
                        }
                    } else if (d.mode === 'baying' && t > d.modeUntil) {
                        d.mode = 'running';
                        d.burstUntil = t + 1.85;
                        d.nextSniff = t + 5 + Math.random() * 6;
                    }

                    const burst = t < d.burstUntil;
                    if (d.mode === 'running') {
                        d.u = (d.u + (d.speed * (burst ? 1.75 : 1) / htPathLen) * dt + 1) % 1;
                    }
                    const p = htCurve.getPointAt(Math.max(0, Math.min(0.9999, d.u)));
                    const tg = htCurve.getTangentAt(Math.max(0, Math.min(0.9999, d.u)));
                    d.g.position.x = p.x + (-tg.z) * d.side;
                    d.g.position.z = p.z + tg.x * d.side;
                    d.g.rotation.y = Math.atan2(tg.x, tg.z);

                    const hk = Math.min(1, dt * 6);
                    if (d.mode === 'running') {
                        const hz = burst ? 16.5 : 13.2;
                        const sw = Math.sin(t * hz + d.u * 18) * 0.62;
                        d.legs[0].rotation.x = sw;
                        d.legs[3].rotation.x = sw;
                        d.legs[1].rotation.x = -sw;
                        d.legs[2].rotation.x = -sw;
                        d.g.position.y = Math.abs(Math.sin(t * hz)) * 0.02;
                        d.tail.rotation.y = Math.sin(t * (hz + 4)) * 0.48;
                        d.earL.rotation.x = Math.sin(t * hz) * 0.22;
                        d.earR.rotation.x = Math.sin(t * hz + 0.55) * 0.22;
                        d.head.rotation.x += (Math.sin(t * hz * 2) * 0.05 - d.head.rotation.x) * hk;
                        d.head.rotation.y += (0 - d.head.rotation.y) * hk;
                    } else if (d.mode === 'sniffing') {
                        // Nose slammed to the dirt, working the line hard —
                        // head yaws, front paws scrabble, tail still flags
                        d.head.rotation.x += ((1.08 + Math.sin(t * 16.5) * 0.16) - d.head.rotation.x) * hk;
                        d.head.rotation.y += (Math.sin(t * 8.8) * 0.52 - d.head.rotation.y) * hk;
                        d.g.position.y += (0 - d.g.position.y) * hk;
                        d.body.position.y = -0.025 + Math.sin(t * 16.5) * 0.01;
                        d.tail.rotation.y = Math.sin(t * 15) * 0.42;
                        d.earL.rotation.x = Math.sin(t * 16.5) * 0.14;
                        d.earR.rotation.x = Math.sin(t * 16.5 + 0.4) * 0.14;
                        d.legs[0].rotation.x = 0.15 + Math.sin(t * 19) * 0.38;
                        d.legs[1].rotation.x = 0.15 + Math.sin(t * 19 + 1.3) * 0.38;
                        d.legs[2].rotation.x += (0.12 - d.legs[2].rotation.x) * hk;
                        d.legs[3].rotation.x += (0.12 - d.legs[3].rotation.x) * hk;
                    } else {
                        d.legs.forEach(lg => lg.rotation.x += (0 - lg.rotation.x) * hk);
                        d.head.rotation.x += ((-0.64 + Math.sin(t * 11) * 0.03) - d.head.rotation.x) * hk;
                        d.head.rotation.y += (0 - d.head.rotation.y) * hk;
                        d.g.position.y += (0 - d.g.position.y) * hk;
                        d.tail.rotation.y = Math.sin(t * 3.1) * 0.16;
                        d.earL.rotation.x += (-0.26 - d.earL.rotation.x) * hk;
                        d.earR.rotation.x += (-0.26 - d.earR.rotation.x) * hk;
                    }
                    if (d.mode !== 'sniffing') d.body.position.y += (0 - d.body.position.y) * hk;
                }

                if (soundOn && audioCtx && t > htNextBay) {
                    htNextBay = t + 5.5 + Math.random() * 8;
                    const runners = htPack.filter(d => d.mode === 'running');
                    if (runners.length) {
                        const d = runners[(Math.random() * runners.length) | 0];
                        d.mode = 'baying';
                        d.modeUntil = t + 1.15;
                        bay(Math.random());
                    }
                }

                htHunters.forEach((h, i) => {
                    const targetU = (packU - 0.145 - i * 0.042 + 1) % 1;
                    let du = targetU - h.u;
                    while (du > 0.5) du -= 1;
                    while (du < -0.5) du += 1;
                    const paused = t < h.pausedUntil;
                    if (!paused) {
                        const follow = THREE.MathUtils.clamp(0.28 + du * 1.8, 0.12, 0.55);
                        h.u = (h.u + (follow / htPathLen) * dt + 1) % 1;
                    }
                    const hu = Math.max(0, Math.min(0.9999, h.u));
                    const p = htCurve.getPointAt(hu);
                    const tg = htCurve.getTangentAt(hu);
                    const side = i === 0 ? 0.58 : -0.72;
                    h.g.position.x = p.x + (-tg.z) * side;
                    h.g.position.z = p.z + tg.x * side;
                    h.g.rotation.y = Math.atan2(tg.x, tg.z);
                    const walk = !paused;
                    const hz = 3.15;
                    const sw = walk ? Math.sin(t * hz + i) * 0.38 : 0;
                    const lk = Math.min(1, dt * 6);
                    h.legL.rotation.x += (sw - h.legL.rotation.x) * lk;
                    h.legR.rotation.x += (-sw - h.legR.rotation.x) * lk;
                    h.armL.rotation.x = walk ? -sw * 0.45 : 0;
                    h.g.position.y = walk ? Math.abs(Math.sin(t * hz * 2 + i)) * 0.015 : 0;
                    h.head.rotation.y = t < h.lookUntil ? Math.sin(t * 2.2) * 0.38 : Math.sin(t * 0.18 + i) * 0.08;
                    if (!paused && Math.random() < dt * 0.07) h.pausedUntil = t + 1.5 + Math.random() * 1.2;
                });

                htRabbits.forEach(rb => {
                    let nearest = 99;
                    for (const d of htPack) {
                        const dist = Math.hypot(d.g.position.x - rb.x, d.g.position.z - rb.z);
                        if (dist < nearest) nearest = dist;
                    }
                    if (rb.mode !== 'bolt' && nearest < 3.3) {
                        rb.mode = 'bolt';
                        rb.boltUntil = t + 2.5;
                        rb.wp = (rb.wp + 4) % Math.max(1, htBushes.length);
                    }
                    if (rb.mode === 'freeze' && t > rb.modeUntil) {
                        rb.mode = 'hop';
                        rb.modeUntil = t + 1.3 + Math.random() * 1.3;
                        rb.wp = (rb.wp + 1) % Math.max(1, htBushes.length);
                    } else if (rb.mode === 'hop' && t > rb.modeUntil) {
                        rb.mode = 'freeze';
                        rb.modeUntil = t + 2.4 + Math.random() * 3.2;
                    } else if (rb.mode === 'bolt' && t > rb.boltUntil) {
                        rb.mode = 'freeze';
                        rb.modeUntil = t + 3 + Math.random() * 2.2;
                    }
                    const target = htBushes[rb.wp] || htBushes[0];
                    if (target && (rb.mode === 'hop' || rb.mode === 'bolt')) {
                        const dx = target.x - rb.x, dz = target.z - rb.z;
                        const dist = Math.hypot(dx, dz) || 1;
                        const spd = rb.mode === 'bolt' ? 4.4 : 1.45;
                        rb.hopPh += dt * (rb.mode === 'bolt' ? 8.2 : 5.1);
                        const hop = rb.hopPh % 1;
                        const air = hop < 0.5;
                        const lift = air ? Math.sin((hop / 0.5) * Math.PI) * (rb.mode === 'bolt' ? 0.22 : 0.12) : 0;
                        if (air) { rb.x += (dx / dist) * spd * dt; rb.z += (dz / dist) * spd * dt; }
                        rb.facing = Math.atan2(dx, dz);
                        rb.g.position.set(rb.x, lift, rb.z);
                        rb.g.rotation.y = rb.facing;
                        rb.earL.rotation.x = 0.15 + lift * 2.1;
                        rb.earR.rotation.x = 0.15 + lift * 2.1;
                    } else {
                        rb.g.position.set(rb.x, 0, rb.z);
                        rb.g.rotation.y = rb.facing;
                        rb.earL.rotation.x = 0.1;
                        rb.earR.rotation.x = 0.1;
                    }
                });

                htMistMat.opacity = (1 - td) * 0.17;
                const mp = htMistGeo.attributes.position.array;
                for (let i = 0; i < HT_MIST_N; i++) {
                    mp[i * 3]     = htMistSeed[i * 4]     + Math.sin(t * 0.08 + htMistSeed[i * 4 + 3] * 8) * 0.85;
                    mp[i * 3 + 1] = htMistSeed[i * 4 + 1] + Math.sin(t * 0.15 + i) * 0.12;
                    mp[i * 3 + 2] = htMistSeed[i * 4 + 2] + Math.cos(t * 0.07 + htMistSeed[i * 4 + 3] * 6) * 0.85;
                }
                htMistGeo.attributes.position.needsUpdate = true;
                const lp = htLeafGeo.attributes.position.array;
                for (let i = 0; i < HT_LEAF_N; i++) {
                    const seed = htLeafSeed[i * 4 + 3];
                    lp[i * 3]     = htLeafSeed[i * 4]     + Math.sin(t * 0.5 + seed * 9) * 0.42;
                    lp[i * 3 + 1] = ((htLeafSeed[i * 4 + 1] - t * 0.32) % 4.6 + 4.6) % 4.6;
                    lp[i * 3 + 2] = htLeafSeed[i * 4 + 2] + Math.cos(t * 0.4 + seed * 7) * 0.42;
                }
                htLeafGeo.attributes.position.needsUpdate = true;

                if (soundOn && audioCtx && td > 0.35 && t > htNextChirp) {
                    htNextChirp = t + 4 + Math.random() * 7;
                    chirp();
                }
            } else if (theme === 'beach') {
                // ── The beach: pink dawn → gold sunrise → hard noon → magenta dusk ──
                const td = params.time;
                if (td < 0.28) bhSkyCol.copy(bhSkyDawn).lerp(bhSkySun, td / 0.28);
                else if (td < 0.55) bhSkyCol.copy(bhSkySun).lerp(bhSkyNoon, (td - 0.28) / 0.27);
                else bhSkyCol.copy(bhSkyNoon).lerp(bhSkyDusk, (td - 0.55) / 0.45);
                scene.background.copy(bhSkyCol);
                scene.fog.color.copy(bhSkyCol).multiplyScalar(0.9);
                scene.fog.density = 0.009 + (td > 0.55 ? (td - 0.55) * 0.014 : (0.28 - Math.min(td, 0.28)) * 0.018);

                hemiLight.intensity = (1.55 + td * 1.85) * b;
                hemiLight.color.copy(bhSkyCol);
                hemiLight.groundColor.copy(bhGrA).lerp(bhGrB, Math.min(1, td * 1.2));
                fillLight.intensity = 0.55 * b;
                fillLight.color.copy(bhSkyCol);

                const el = 0.05 + td * 1.28;
                const sy = Math.sin(el), sc = Math.cos(el);
                bhSun.position.set(-sc * 22, sy * 16 + 0.5, 8);
                bhSun.intensity = (1.05 + td * 2.5) * b;
                bhSun.color.copy(bhSunColA).lerp(bhSunColB, Math.min(1, td * 1.3));
                bhSunDisc.position.set(-sc * 26, sy * 18 + 0.6, 10);
                bhSunDisc.material.opacity = 0.55 + td * 0.4;
                bhSunDisc.lookAt(camera.position);
                const warm = td < 0.35 || td > 0.68;
                bhSunDisc.material.color.setHex(warm ? 0xffb060 : 0xfff6d0);
                bhBounce.intensity = (0.25 + td * 0.55) * b;
                bhBounce.color.setHex(warm ? 0xf0c070 : 0x88e0d0);

                // Dual water: quiet lagoon + bigger outer swell
                const lp = bhLagoonGeo.attributes.position;
                for (let i = 0; i < lp.count; i++) {
                    const wx = lp.getX(i) + bhLagoon.position.x;
                    const wz = -lp.getY(i) + bhLagoon.position.z;
                    lp.setZ(i, bhLagoonBase[i] + bhSwell(wx, wz, t) * 0.45);
                }
                lp.needsUpdate = true;
                bhLagoonGeo.computeVertexNormals();
                const sp = bhSeaGeo.attributes.position;
                for (let i = 0; i < sp.count; i++) {
                    const wx = sp.getX(i) + bhSea.position.x;
                    const wz = -sp.getY(i) + bhSea.position.z;
                    sp.setZ(i, bhSeaBase[i] + bhSwell(wx, wz, t));
                }
                sp.needsUpdate = true;
                bhSeaGeo.computeVertexNormals();
                bhSeaTex.offset.x += dt * 0.01;
                bhLagoonTex.offset.x += dt * 0.006;
                bhCausTex.offset.set(t * 0.03, t * 0.02);
                bhCaustics.material.opacity = (0.08 + td * 0.22) * (0.7 + Math.sin(t * 1.7) * 0.3);

                bhFoams.forEach(f => {
                    const ph = Math.sin(t * 0.9 + f.ph) * 0.5 + 0.5;
                    f.m.material.opacity = 0.16 + ph * 0.42;
                    f.m.position.z = bhShore(f.x) + 0.35 + ph * 1.05;
                    f.m.position.y = BH.waterY + 0.04 + ph * 0.02;
                });
                const dusk = Math.max(0, td - 0.62) / 0.38;
                const dawnG = Math.max(0, 0.32 - td) / 0.32;
                bhGlitter.material.opacity = (dusk * 0.22 + dawnG * 0.12) * (0.6 + Math.sin(t * 9) * 0.4);
                bhGlitter.position.set(-sc * 4, BH.waterY + 0.05, 14);
                bhGlitter.rotation.z = Math.atan2(-sc, 1) * 0.4;

                const sprayP = bhSprayGeo.attributes.position.array;
                for (let i = 0; i < BH_SPRAY_N; i++) {
                    const ph = (bhSpraySeed[i * 2] + t * 0.55) % 1;
                    const x = bhSpraySeed[i * 2 + 1];
                    const z = bhShore(x) + 0.4 + ph * 1.2;
                    sprayP[i * 3]     = x + Math.sin(t + i) * 0.15;
                    sprayP[i * 3 + 1] = BH.waterY + 0.05 + ph * 0.55;
                    sprayP[i * 3 + 2] = z;
                }
                bhSprayGeo.attributes.position.needsUpdate = true;
                bhSprayMat.opacity = 0.18 + Math.sin(t * 0.9) * 0.1;

                // Torches + palapa lantern
                const lb = params.lampBrightness;
                const flick = Math.sin(t * 11) * 0.14 + Math.sin(t * 23) * 0.08;
                bhTorchLights.forEach((L, i) => {
                    L.intensity = Math.max(0, (0.85 + flick + Math.sin(t * 9 + i) * 0.1) * lb * 2.15);
                });
                bhFlames.forEach((f, i) => {
                    const sFl = lb < 0.04 ? 0.001 : 0.8 + Math.sin(t * 12 + i * 2) * 0.2 + lb * 0.2;
                    f.scale.set(sFl, sFl * (1 + Math.sin(t * 15 + i) * 0.14), sFl);
                    f.position.y = f.userData.baseY + (sFl - 1) * 0.04;
                    f.visible = lb > 0.04;
                });

                bhPalms.forEach(p => {
                    p.fronds.forEach(fr => {
                        fr.g.rotation.x = fr.baseX + Math.sin(t * 1.35 + fr.ph) * 0.08;
                        fr.g.rotation.z = Math.sin(t * 0.95 + fr.ph * 1.3) * 0.055;
                    });
                });

                for (let i = bhFalling.length - 1; i >= 0; i--) {
                    const n = bhFalling[i];
                    n.vy -= 9.2 * dt;
                    n.m.position.x += n.vx * dt;
                    n.m.position.y += n.vy * dt;
                    n.m.position.z += n.vz * dt;
                    n.m.rotation.x += n.spin * dt;
                    n.m.rotation.z += n.spin * 0.6 * dt;
                    const inWater = n.m.position.z > bhShore(n.m.position.x) + 0.2;
                    const ground = inWater ? BH.waterY + 0.05 : bhH(n.m.position.x, n.m.position.z) + 0.055;
                    if (n.m.position.y <= ground) {
                        n.m.position.y = ground;
                        if (inWater && n.vy < -1 && soundOn && audioCtx) splash();
                        n.vy *= inWater ? -0.15 : -0.28;
                        n.vx *= 0.5; n.vz *= 0.5;
                        if (Math.abs(n.vy) < 0.35) { n.vy = 0; bhFalling.splice(i, 1); }
                    }
                }

                bhTurtles.forEach((tu, i) => {
                    tu.a += tu.spd * dt;
                    const diving = t < tu.diveUntil;
                    const blow = !diving && Math.sin(t * 0.22 + i) > 0.92;
                    if (blow) tu.blowUntil = t + 0.6;
                    const diveK = diving ? Math.sin(Math.min(1, (tu.diveUntil - t) / 2.8) * Math.PI) : 0;
                    const surface = t < tu.blowUntil;
                    tu.g.position.set(
                        Math.cos(tu.a) * tu.r,
                        tu.y - diveK * 0.6 + (surface ? 0.12 : 0) + Math.sin(t * 1.4 + i) * 0.03,
                        10.2 + Math.sin(tu.a) * tu.r * 0.52);
                    tu.g.rotation.y = tu.a + Math.PI / 2;
                    tu.g.rotation.x = diving ? 0.5 : (surface ? -0.28 : Math.sin(t * 1.4 + i) * 0.08);
                    tu.flips.forEach((fl, fi) => {
                        fl.g.rotation.y = Math.sin(t * 3.6 + fi + i) * 0.45 * fl.sign;
                    });
                    if (tu.head) tu.head.rotation.x = surface ? -0.25 : 0.08;
                });

                bhRayState.a += dt * 0.28;
                bhRay.position.set(
                    Math.cos(bhRayState.a) * bhRayState.r,
                    -0.18 + Math.sin(t * 1.6) * 0.04,
                    11.5 + Math.sin(bhRayState.a) * 3.5);
                bhRay.rotation.y = bhRayState.a + Math.PI / 2;
                bhRayBody.scale.y = 0.18 + Math.sin(t * 4.5) * 0.04;
                bhRayTail.rotation.y = Math.sin(t * 4.5) * 0.25;

                bhCrabs.forEach((c, i) => {
                    const bolt = c.mode === 'bolt' && t < c.next;
                    if (t > c.next) {
                        c.mode = Math.random() < 0.55 ? 'walk' : 'pause';
                        c.next = t + (c.mode === 'pause' ? 1.2 + Math.random() : 1.6 + Math.random() * 2);
                        c.facing += (Math.random() - 0.5) * 1.4;
                    }
                    if (c.mode === 'walk' || bolt) {
                        const spd = bolt ? 1.65 : 0.38;
                        c.x += Math.sin(c.facing) * spd * dt;
                        c.x = THREE.MathUtils.clamp(c.x, -16, 16);
                    }
                    const shoreZ = bhShore(c.x) - 0.85 - (i % 3) * 0.2;
                    c.z += (shoreZ - c.z) * Math.min(1, dt * 2);
                    c.g.position.set(c.x, bhH(c.x, c.z) + 0.04 + (c.mode !== 'pause' ? Math.abs(Math.sin(t * 18 + i)) * 0.012 : 0), c.z);
                    c.g.rotation.y = c.facing;
                });

                bhSchool.a += dt * 0.35;
                bhSchool.x = 2.2 + Math.sin(bhSchool.a) * 3.5;
                bhSchool.z = 8.5 + Math.cos(bhSchool.a * 0.7) * 2.4;
                if (t > bhNextJump) {
                    bhNextJump = t + 5 + Math.random() * 7;
                    const jumper = bhFish[(Math.random() * bhFish.length) | 0];
                    jumper.jumpUntil = t + 0.7;
                }
                bhFish.forEach((f, i) => {
                    const a = bhSchool.a * 2.2 + f.ph;
                    const jumping = t < f.jumpUntil;
                    const jp = jumping ? Math.sin((1 - (f.jumpUntil - t) / 0.7) * Math.PI) : 0;
                    f.m.position.set(
                        bhSchool.x + Math.cos(a) * f.r,
                        f.y + Math.sin(t * 3 + f.ph) * 0.03 + jp * 0.45,
                        bhSchool.z + Math.sin(a) * f.r * 0.7);
                    f.m.rotation.y = a + Math.PI / 2;
                    f.m.rotation.z = Math.sin(t * 8 + f.ph) * 0.2;
                    f.m.rotation.x = jumping ? -0.6 + jp : 0;
                });

                bhBirds.forEach((bd, i) => {
                    if (bd.dive && bd.mode === 'circle' && t > bd.nextDive) {
                        bd.mode = 'dive'; bd.diveT = 0;
                    }
                    if (bd.mode === 'dive') {
                        bd.diveT += dt;
                        const p = Math.min(1, bd.diveT / 2.4);
                        const drop = Math.sin(Math.min(1, p / 0.45) * Math.PI);
                        const x = Math.cos(bd.a) * bd.r, z = 8 + Math.sin(bd.a) * bd.r * 0.7;
                        bd.g.position.set(x, THREE.MathUtils.lerp(bd.y, BH.waterY + 0.2, drop), z);
                        bd.g.rotation.x = drop * 0.9;
                        bd.g.rotation.y = bd.a + Math.PI / 2;
                        if (p > 0.42 && p < 0.48 && soundOn && audioCtx) splash();
                        if (p >= 1) { bd.mode = 'circle'; bd.nextDive = t + 11 + Math.random() * 8; bd.g.rotation.x = 0; }
                    } else {
                        bd.a += bd.spd * dt;
                        bd.g.position.set(Math.cos(bd.a) * bd.r, bd.y + Math.sin(t * 0.8 + i) * 0.15, 8 + Math.sin(bd.a) * bd.r * 0.7);
                        bd.g.rotation.y = bd.a + Math.PI / 2;
                        bd.g.rotation.x = 0;
                    }
                    const flap = Math.sin(t * (bd.mode === 'dive' ? 12 : 8) + i) * 0.38;
                    bd.wingL.rotation.z = flap;
                    bd.wingR.rotation.z = -flap;
                });

                bhClouds.forEach(cl => {
                    cl.g.position.x += cl.spd * dt;
                    if (cl.g.position.x > 32) cl.g.position.x = -30;
                });

                bhBoat.position.y = BH.waterY + 0.07 + bhSwell(6.5, 8.3, t);
                bhBoat.rotation.x = Math.sin(t * 0.9) * 0.05;
                if (Math.abs(bhBoat.rotation.z) < 0.02) bhBoat.rotation.z = Math.sin(t * 0.7) * 0.04;

                bhCoolerLid.rotation.x = THREE.MathUtils.lerp(bhCoolerLid.rotation.x, bhCoolerOpen ? -1.15 : 0, Math.min(1, dt * 5));
                bhHibiscus.forEach((h, i) => { h.rotation.y = Math.sin(t * 0.3 + i) * 0.15; });

                // Island crater smoke
                const isp = bhIsleSmokeGeo.attributes.position.array;
                for (let i = 0; i < BH_SMOKE_N; i++) {
                    const ph = (bhIsleSmokeSeed[i] + t * 0.08) % 1;
                    isp[i * 3]     = 11 + Math.sin(t * 0.3 + i) * 0.4 + ph * 0.8;
                    isp[i * 3 + 1] = 6.0 + ph * 4.5;
                    isp[i * 3 + 2] = 47 + Math.cos(t * 0.25 + i) * 0.35;
                }
                bhIsleSmokeGeo.attributes.position.needsUpdate = true;

                if (soundOn && audioCtx && t > bhNextGull) {
                    bhNextGull = t + 7 + Math.random() * 10;
                    Math.random() < 0.55 ? gull() : chirp();
                }
            } else if (theme === 'pasture') {
                const td = params.time;
                psSky.copy(psSkyMorn).lerp(psSkyAft, td);
                scene.background.copy(psSky);
                scene.fog.color.copy(psSky).multiplyScalar(0.96);
                scene.fog.density = 0.012 + (1 - td) * 0.008;
                hemiLight.intensity = (1.5 + td * 1.1) * b;
                hemiLight.color.copy(psSky);
                hemiLight.groundColor.setHex(0x6a7a42);
                fillLight.intensity = 0.6 * b;
                fillLight.color.copy(psSky);
                const ang = 0.45 + td * 1.05;
                psSun.position.set(Math.cos(ang) * 16, Math.sin(ang) * 14 + 1.5, 6);
                psSun.intensity = (0.45 + params.lampBrightness * 0.85) * b * (0.55 + td * 0.55);
                psSun.color.setHex(td < 0.45 ? 0xfff0d0 : 0xffd0a0);
                psDisc.position.set(Math.cos(ang) * 20, Math.sin(ang) * 16 + 1, -16);

                const calm = prefersReducedMotion();
                const clarkNear = dogState.mode === 'greeting';
                for (const a of pastureHerd) {
                    const watch = t < a.noticeUntil || (clarkNear && Math.hypot(a.g.position.x - dogGroup.position.x, a.g.position.z - dogGroup.position.z) < 4.2);
                    if (t > a.until && t > a.holdUntil) {
                        const roll = Math.random();
                        if (calm || roll < 0.5) {
                            a.phase = 'idle';
                            a.until = t + 2.4 + Math.random() * 3;
                        } else if (roll < 0.78) {
                            a.phase = 'graze';
                            a.until = t + 3 + Math.random() * 3;
                        } else {
                            let dx = a.home[0], dz = a.home[1], tries = 0;
                            do {
                                dx = a.home[0] + (Math.random() - 0.5) * 3.4;
                                dz = a.home[1] + (Math.random() - 0.5) * 2.6;
                                tries++;
                            } while (!psInside(dx, dz) && tries < 8);
                            if (!psInside(dx, dz)) { dx = a.home[0]; dz = a.home[1]; }
                            a.dest = [dx, dz];
                            a.phase = 'walk';
                            a.until = t + 8;
                        }
                    }
                    if (calm && a.phase === 'walk') a.phase = 'idle';
                    const walking = a.phase === 'walk' && !watch;
                    if (walking) {
                        const dx = a.dest[0] - a.g.position.x;
                        const dz = a.dest[1] - a.g.position.z;
                        const dist = Math.hypot(dx, dz);
                        if (dist < 0.12) {
                            a.phase = 'idle';
                            a.until = t + 2;
                        } else {
                            const step = 0.55 * dt;
                            a.g.position.x += (dx / dist) * step;
                            a.g.position.z += (dz / dist) * step;
                            const face = Math.atan2(dx, dz);
                            let df = face - a.g.rotation.y;
                            while (df > Math.PI) df -= 2 * Math.PI;
                            while (df < -Math.PI) df += 2 * Math.PI;
                            a.g.rotation.y += df * Math.min(1, dt * 4);
                            const sw = Math.sin(t * 8 + a.ph) * 0.45;
                            a.legs[0].rotation.x = sw;
                            a.legs[3].rotation.x = sw;
                            a.legs[1].rotation.x = -sw;
                            a.legs[2].rotation.x = -sw;
                        }
                    } else {
                        a.legs.forEach(leg => { leg.rotation.x += (0 - leg.rotation.x) * Math.min(1, dt * 4); });
                        if (watch) {
                            const dx = dogGroup.position.x - a.g.position.x;
                            const dz = dogGroup.position.z - a.g.position.z;
                            const face = Math.atan2(dx, dz);
                            let df = face - a.g.rotation.y;
                            while (df > Math.PI) df -= 2 * Math.PI;
                            while (df < -Math.PI) df += 2 * Math.PI;
                            a.g.rotation.y += df * Math.min(1, dt * 1.6);
                        }
                    }
                    const neckTarget = (a.phase === 'graze' && !watch) ? 0.4 : (watch ? -0.78 : -0.62);
                    a.neck.rotation.x += (neckTarget - a.neck.rotation.x) * Math.min(1, dt * 2.2);
                    if (walking) a.neck.rotation.x += Math.sin(t * 8 + a.ph) * 0.03;
                    let headTarget = (a.phase === 'graze' && !watch) ? 0.9 : 0.52;
                    if (t < a.nodUntil) headTarget = 0.35 + Math.sin((a.nodUntil - t) * 9) * 0.35;
                    a.head.rotation.x += (headTarget - a.head.rotation.x) * Math.min(1, dt * 2.6);
                    a.earL.rotation.z = Math.sin(t * 1.6 + a.ph) * (a.donkey ? 0.12 : 0.06);
                    a.earR.rotation.z = Math.sin(t * 1.3 + a.ph) * (a.donkey ? -0.14 : -0.06);
                    a.tail.rotation.z = Math.sin(t * (watch ? 2.4 : 1.3) + a.ph) * (watch ? 0.35 : 0.18);
                    a.tag.visible = t < a.labelUntil;
                    a.body.scale.y = 1 + Math.sin(t * 1.5 + a.ph) * 0.012;
                }
                if (!calm) {
                    psClouds.forEach(cl => {
                        cl.g.position.x += cl.spd * dt;
                        if (cl.g.position.x > 24) cl.g.position.x = -24;
                    });
                    psBirds.forEach(b => {
                        const hop = Math.max(0, Math.sin(t * 2.2 + b.hop));
                        b.g.position.y = b.y + hop * hop * 0.05;
                        b.g.rotation.y = Math.sin(t * 0.6 + b.hop) * 0.5;
                    });
                }
                if (soundOn && audioCtx && t > psNextBird) {
                    psNextBird = t + 9 + Math.random() * 12;
                    if (Math.random() < 0.22) nicker(Math.random() < 0.3);
                    else chirp();
                }
            } else if (theme === 'shop') {
                shopSky.copy(shopSkyNight).lerp(shopSkyDusk, params.time);
                scene.background.copy(shopSky);
                scene.fog.color.copy(shopSky).multiplyScalar(0.72);
                scene.fog.density = 0.02 - params.time * 0.004;
                shopOutside.material.color.copy(shopSky);
                hemiLight.color.setHex(0xffe2c4);
                hemiLight.groundColor.setHex(0x3a3228);
                hemiLight.intensity = (0.9 + params.time * 0.4) * b;
                fillLight.color.setHex(0xffd8b0);
                fillLight.intensity = 0.38 * b;
                shopGlassMat.emissive.copy(shopSky);
                shopGlassMat.emissiveIntensity = 0.3 + params.time * 0.85;
                const bulb = params.lampBrightness * (calm ? 1 : 0.92 + Math.sin(t * 1.3) * 0.08);
                shopBulbLight.intensity = 8.2 * bulb * b;
                shopBulbMat.emissiveIntensity = 1.7 * bulb;
                shopKey.intensity = (0.55 + params.time * 0.35) * b;
                shopKey.color.setHex(params.time > 0.55 ? 0xffe0c0 : 0xffc090);
                if (!calm && Math.random() < 0.008) shopNeonDip = 0.42;
                shopNeonDip += (1 - shopNeonDip) * Math.min(1, dt * 3.5);
                const neonFlick = calm ? 1 : shopNeonDip * (0.9 + Math.sin(t * 5.2) * 0.08);
                shopNeonMat.emissiveIntensity = 1.25 * neonFlick;
                shopNeonLight.intensity = 2.1 * neonFlick * b;
                shopLeds.forEach((mat, i) => {
                    const on = i === shopListing;
                    const pulse = on && !calm ? 0.72 + 0.28 * Math.sin(t * 6) : 1;
                    mat.emissiveIntensity = (on ? 2.3 : 0.1) * pulse;
                });
                const ampLeft = shopThumpUntil - t;
                const ampEnv = ampLeft > 0 ? Math.sin(Math.min(1, (0.55 - ampLeft) / 0.55) * Math.PI) : 0;
                if (!calm) shopGrille.position.z = 0.2 + ampEnv * 0.04;
                shopJewelMat.emissiveIntensity = 0.8 + ampEnv * 4.2 + (calm ? 0 : Math.sin(t * 2.2) * 0.18);
                if (t < shopTagUntil) {
                    shopTag.visible = true;
                    shopTag.material.opacity = Math.min(1, (shopTagUntil - t) / 1.15);
                } else if (shopTag.visible) {
                    shopTag.visible = false;
                    shopTag.material.opacity = 0;
                }
                if (!calm) {
                    const sp = shopSnowGeo.attributes.position.array;
                    for (let i = 0; i < SHOP_SNOW; i++) {
                        sp[i * 3 + 1] -= dt * (0.18 + (i % 5) * 0.035);
                        sp[i * 3] += Math.sin(t * 0.7 + shopSnowSeed[i]) * dt * 0.06;
                        if (sp[i * 3 + 1] < 1.3) {
                            sp[i * 3 + 1] = 2.46;
                            sp[i * 3] = -1.15 + Math.random() * 2.3;
                        }
                    }
                    shopSnowGeo.attributes.position.needsUpdate = true;
                }
            }

            // Spillway rush fades in only while the river is on screen
            if (rushGain) {
                const target = (soundOn && theme === 'river') ? 0.55
                    : (soundOn && theme === 'beach') ? 0.18 + Math.sin(t * 0.85) * 0.04
                    : (soundOn && theme === 'room') ? rmStormEnv * 0.09
                    : 0;
                rushGain.gain.value += (target - rushGain.gain.value) * Math.min(1, dt * 2.5);
            }
            // Storm wind gusts at the lighthouse, swelling with the slider —
            // the same bed doubles as a leaf-rustle breeze in the woods and
            // a colder arctic gust at the pole
            if (windGain) {
                const gust = 0.75 + Math.sin(t * 0.6) * 0.15 + Math.sin(t * 1.7) * 0.10;
                const wt = soundOn
                    ? (theme === 'lighthouse' ? (0.06 + params.time * 0.30) * gust
                        : theme === 'tillson' ? 0.055 * gust
                        : theme === 'forest' ? 0.03 * gust
                        : theme === 'hunt' ? 0.04 * gust
                        : theme === 'beach' ? 0.038 * gust
                        : theme === 'northPole' ? 0.075 * gust
                        : theme === 'recall' ? (0.11 - params.time * 0.08) * gust
                        : theme === 'pasture' ? 0.028 * gust
                        : theme === 'shop' ? 0.012 * gust
                        : theme === 'room' ? rmStormEnv * 0.12 * gust : 0)
                    : 0;
                windGain.gain.value += (wt - windGain.gain.value) * Math.min(1, dt * 2);
            }
            // The apiary hums — swells slightly as bees pass near
            if (buzzGain) {
                const swell = 0.8 + Math.sin(t * 0.9) * 0.12 + Math.sin(t * 2.3) * 0.08;
                const bt2 = (soundOn && theme === 'apiary') ? 0.055 * swell : 0;
                buzzGain.gain.value += (bt2 - buzzGain.gain.value) * Math.min(1, dt * 2);
            }
            // Hearth crackle — random flutter over a soft bed, pops and all
            if (crackleGain) {
                const ct2 = (soundOn && theme === 'tavern')
                    ? params.lampBrightness * (0.015 + Math.random() * 0.05 + (Math.random() < 0.02 ? 0.10 : 0))
                    : (soundOn && theme === 'beach')
                        ? params.lampBrightness * (0.008 + Math.random() * 0.025)
                    : 0;
                crackleGain.gain.value += (ct2 - crackleGain.gain.value) * Math.min(1, dt * 9);
            }
            // Fluorescent ballast hum in the video store
            if (humGain) {
                const ht2 = (soundOn && theme === 'video') ? 0.012 : (soundOn && theme === 'shop') ? 0.006 : 0;
                humGain.gain.value += (ht2 - humGain.gain.value) * Math.min(1, dt * 2);
            }
            // Distant city traffic hums through the room's window at night
            if (cityGain) {
                const ct3 = (soundOn && theme === 'room') ? 0.05 + rmStormEnv * 0.04 : 0;
                cityGain.gain.value += (ct3 - cityGain.gain.value) * Math.min(1, dt * 1.5);
            }
            // Spaceship engine drone — swells slightly with the thruster slider
            if (engineGain) {
                const et3 = (soundOn && theme === 'spaceship') ? 0.028 + params.lampBrightness * 0.02 : 0;
                engineGain.gain.value += (et3 - engineGain.gain.value) * Math.min(1, dt * 2);
            }

            // Monitor flicker × brightness
            const flicker = Math.sin(t * 1.1) * 0.18 + Math.sin(t * 13.3) * 0.06;
            const rmScreenPower=theme==='room'?0.22:1;
            monLight.intensity = (BASE.mon + flicker) * b * rmScreenPower;
            monLight.color.copy(tintColor);

            mbLight.intensity = BASE.mb * b * rmScreenPower;
            mbLight.color.copy(tintColor).multiplyScalar(0.65);

            rimLight.intensity = BASE.rim * b * rmScreenPower;
            rimLight.color.copy(tintColor).multiplyScalar(0.4);

            // Screen emissive tracks tint
            M.monScreen.emissive.copy(tintColor).multiplyScalar(0.45);
            M.macScreen.emissive.copy(tintColor).multiplyScalar(0.3);

            // Floor lamp
            lampTint.copy(lampWarm).lerp(lampCool, params.lampColor);
            lampLight.intensity = BASE.lamp * params.lampBrightness;
            lampLight.color.copy(lampTint);
            lampSpot.intensity = BASE.lampSpot * params.lampBrightness;
            lampSpot.color.copy(lampTint);
            lampShadeMat.emissive.copy(lampTint).multiplyScalar(0.25 * params.lampBrightness);

            // Moonlight follows overall brightness
            moonLight.intensity = BASE.moon * Math.min(b, 1.4) * (theme === 'room' ? 1 - rmStormEnv * 0.55 : 1);
            if (theme === 'room') {
                moonLight.intensity += rmFlash * 8;
                const stormLamp = 1 - rmStormEnv * 0.12 + rmFlash * 0.35;
                lampLight.intensity *= stormLamp;
                lampSpot.intensity *= stormLamp;
            }
            if (theme === 'northPole') {
                lampLight.intensity = 0;
                lampSpot.intensity = 0;
                monLight.intensity = 0;
                mbLight.intensity = 0;
                rimLight.intensity = 0;
                kbLight.intensity = 0;
                moonLight.intensity = 0;
            }
            if(rmMusicGain) rmMusicGain.gain.setTargetAtTime(soundOn && theme==='room' && rmRecordPlaying?0.65:0,audioCtx.currentTime,0.15);

            // Steam animation — layer 1: tight rising wisps
            const mugTopY = mugBase + mugH;
            const sp = steamPoints.geometry.attributes.position.array;
            for (let i = 0; i < STEAM_N; i++) {
                const phase = (steamPhases[i] + t * 0.33) % 1;
                const spread = 0.008 + phase * 0.028;
                sp[i*3]   = CFX + steamXZ[i*2]   + Math.sin(t * 0.60 + i * 0.92) * spread;
                sp[i*3+1] = mugTopY + phase * 0.26;
                sp[i*3+2] = CFZ + steamXZ[i*2+1] + Math.cos(t * 0.50 + i * 1.15) * spread * 0.7;
            }
            steamPoints.geometry.attributes.position.needsUpdate = true;

            // Steam animation — layer 2: high diffuse fade
            const sp2 = steamPoints2.geometry.attributes.position.array;
            for (let i = 0; i < STEAM_N2; i++) {
                const phase = (steamPhases2[i] + t * 0.27) % 1;
                const spread = 0.020 + phase * 0.038;
                sp2[i*3]   = CFX + steamXZ2[i*2]   + Math.sin(t * 0.42 + i * 1.30) * spread;
                sp2[i*3+1] = mugTopY + 0.13 + phase * 0.22;
                sp2[i*3+2] = CFZ + steamXZ2[i*2+1] + Math.cos(t * 0.37 + i * 0.78) * spread * 0.8;
            }
            steamPoints2.geometry.attributes.position.needsUpdate = true;

            // Keyboard RGB — slow hue cycle
            const kbHue = (t * 0.04) % 1;
            kbKeyMat.emissive.setHSL(kbHue, 0.90, 0.32);
            kbLight.color.setHSL(kbHue, 0.90, 0.50);
            kbLight.intensity = BASE.kb * b * (theme==='room'?0.30:1);

            // ── Person idle animation ──
            const breath = (Math.sin(t * 1.25) + 1) * 0.5;
            torso.scale.y = 1 + 0.012 * breath;
            torso.scale.z = 1 + 0.035 * breath;
            // Glances between the monitor, the MacBook, and back
            headGroup.rotation.y = Math.sin(t * 0.16) * 0.20 + Math.sin(t * 0.047) * 0.11;
            headGroup.rotation.x = 0.16 + Math.sin(t * 0.30) * 0.018 + 0.010 * breath;
            if (theme === 'spaceship') {
                // Zero-g: head drifts with a slight roll, body bobs off the seat
                headGroup.rotation.z = Math.sin(t * 0.19) * 0.055;
                headGroup.rotation.x += Math.sin(t * 0.13) * 0.030;
                torso.position.y = torso.userData.baseY + Math.sin(t * 0.28) * 0.018;
                torso.rotation.z = Math.sin(t * 0.22) * 0.022;
            } else {
                headGroup.rotation.z = 0;
                torso.position.y = torso.userData.baseY;
                torso.rotation.z = 0;
            }
            // Fingers pecking at the keys
            for (let i = 0; i < fingerMeshes.length; i++) {
                const f = fingerMeshes[i];
                f.position.y = f.userData.baseY - Math.max(0, Math.sin(t * 12.5 + i * 1.93)) * 0.0075;
            }

            // ── Monitor / MacBook: fly-in zoom, app view when close, idle otherwise ──
            if (monZoom) {
                const halfFov=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
                const fitDistance=Math.max(MOH/(2*halfFov),MOW/(2*halfFov*camera.aspect))*1.14;
                zoomCamTo.set(MOX,MOY+0.01,MOZ+fitDistance);
                camera.position.lerp(zoomCamTo, Math.min(1, wallDt * 4));
                controls.target.lerp(zoomTgtTo, Math.min(1, wallDt * 4));
            } else if (lapZoom) {
                camera.position.lerp(mbZoomCamPos(), Math.min(1, wallDt * 4));
                controls.target.lerp(zoomTgtToMB, Math.min(1, wallDt * 4));
            } else if (zoomSaved) {
                camera.position.lerp(zoomSaved.cam, Math.min(1, wallDt * 4));
                controls.target.lerp(zoomSaved.tgt, Math.min(1, wallDt * 4));
                if (camera.position.distanceTo(zoomSaved.cam) < 0.04) {
                    controls.enabled = true;
                    controls.autoRotate = !!zoomSaved.auto && !prefersReducedMotion();
                    zoomSaved = null;
                    if (zoomSavedFrom === 'lap') { drawMBIdle(); mbTex.needsUpdate = true; }
                    zoomSavedFrom = null;
                }
            }
            if (rmTraceActive) {
                const calmTrace = prefersReducedMotion();
                const paced = 1 + Math.floor((wallT - rmTraceT0) / 0.42);
                const count = calmTrace
                    ? rmTraceLines.length
                    : Math.min(rmTraceLines.length, Math.max(rmTraceShown, paced));
                if (count !== rmTraceShown) paintTrace(count);
                const hopSpan = calmTrace ? 0.3 : rmTraceLines.length * 0.42;
                traceEl.classList.toggle('hidden', monZoom || lapZoom || theme !== 'room');
                if (theme !== 'room' || wallT > rmTraceT0 + hopSpan + 6.4) endTrace();
            }
            const showDesk = theme !== 'northPole' && theme !== 'hockey' && theme !== 'coldFront' && theme !== 'yardDash' && theme !== 'bridleRoad' && theme !== 'saltLine' && theme !== 'coldAisle' && theme !== 'squallLine' && theme !== 'win31';
            deskGroup.visible = showDesk;
            deskOccupant.visible = showDesk && !(monZoom || lapZoom || zoomSaved);
            dogGroup.visible = showDesk;
            dustPoints.visible = theme !== 'northPole' && theme !== 'hockey' && theme !== 'coldFront' && theme !== 'yardDash' && theme !== 'bridleRoad' && theme !== 'saltLine' && theme !== 'coldAisle' && theme !== 'squallLine' && theme !== 'win31';
            if (monZoom && snakeActive) stepSnake(wallT);
            if (monZoom && invActive) { stepInvaders(wallT); stepInvBullets(wallT, wallDt); }
            if (wallT - monLastDraw > ((snakeActive || invActive) ? 0.05 : monZoom ? 0.2 : 0.5)) {
                monLastDraw = wallT;
                if (monZoom || (zoomSaved && zoomSavedFrom === 'mon')) drawAbout(t - monZoomStart);
                else if (!monZoom) drawMonitor(t);
                monTex.needsUpdate = true;
            }
            if (lapZoom || (zoomSaved && zoomSavedFrom === 'lap')) {
                if (wallT - lapLastDraw > (lapZoom ? 0.2 : 0.5)) {
                    lapLastDraw = wallT;
                    drawSlack(t - lapZoomStart);
                    mbTex.needsUpdate = true;
                }
            }
            monScrMat.color.copy(scrCool).lerp(scrWarm, c);

            // Show the on-screen keyboard bar only on touch devices, only while typing matters
            const wantMobileBar = isTouchDevice && (monZoom || lapZoom);
            if (wantMobileBar !== mobileBarShown) {
                mobileBarShown = wantMobileBar;
                mobileBar.classList.toggle('hidden', !wantMobileBar);
                if (wantMobileBar) { mobileInputEl.value = ''; mobileInputEl.focus(); }
                else { mobileInputEl.blur(); }
            }
            const mobileBarGameMode = snakeActive ? 'snake' : invActive ? 'invaders' : 'none';
            if (mobileBarShown && mobileBarGameMode !== mobileBarSnakeMode) {
                mobileBarSnakeMode = mobileBarGameMode;
                mobileInputEl.placeholder = mobileBarGameMode === 'snake' ? 'w/a/s/d to steer, q to quit'
                    : mobileBarGameMode === 'invaders' ? 'a/d to move, f to fire, q to quit'
                    : 'type a command…';
                mobileInputEl.setAttribute('aria-label', mobileInputEl.placeholder);
            }

            // ── Dust motes — slow rise with lateral drift ──
            const dp = dustPoints.geometry.attributes.position.array;
            for (let i = 0; i < DUST_N; i++) {
                const ph = (dustPhase[i] + t * 0.009) % 1;
                dp[i*3]   = dustBase[i*2]   + Math.sin(t * 0.10 + i * 1.37) * 0.09;
                dp[i*3+1] = 0.05 + ph * 3.0;
                dp[i*3+2] = dustBase[i*2+1] + Math.cos(t * 0.085 + i * 0.71) * 0.09;
            }
            dustPoints.geometry.attributes.position.needsUpdate = true;

            // Bloom sits heavier on glowing night worlds; in the daylight
            // worlds it follows the sun — glowy at dawn, nearly off at noon
            bloomPass.strength =
                theme === 'room' ? 0.26 :
                theme === 'northPole' ? 0.16 :
                theme === 'spaceship' ? 0.32 :
                theme === 'lighthouse' ? 0.45 :
                theme === 'tavern' ? 0.5 :
                theme === 'video' ? 0.35 :
                theme === 'tillson' ? 0.42 :
                theme === 'recall' ? 0.5 :
                theme === 'beach' ? 0.10 + Math.max(0, params.time - 0.62) * 0.45 + Math.max(0, 0.28 - params.time) * 0.35 :
                theme === 'shop' ? 0.32 :
                0.08 + (1 - params.time) * 0.3;
            // The laptop screen fills nearly the whole frame up close — bloom
            // smears its fine UI text into blown-out streaks, so ease off while zoomed
            if (monZoom || lapZoom || zoomSaved) bloomPass.strength = 0;

            // ── One-off click reactions ──
            for (let i = activeEffects.length - 1; i >= 0; i--) {
                if (activeEffects[i](t, dt) === false) activeEffects.splice(i, 1);
            }

            if (theme === 'hockey' || theme === 'coldFront' || theme === 'yardDash' || theme === 'bridleRoad' || theme === 'saltLine' || theme === 'coldAisle' || theme === 'squallLine' || theme === 'win31') {
                controls.enabled = false;
            } else if (theme === 'northPole') {
                controls.enabled = false;
                composer.passes[0].camera = npOrtho;
            } else {
                if (composer.passes[0].camera !== camera) composer.passes[0].camera = camera;
                if (controls.enabled) controls.update();
                else camera.lookAt(controls.target);
            }
            if (theme !== 'hockey' && theme !== 'coldFront' && theme !== 'yardDash' && theme !== 'bridleRoad' && theme !== 'saltLine' && theme !== 'coldAisle' && theme !== 'squallLine' && theme !== 'win31') composer.render();
        }

        const npHold = (btn, key) => {
            const down = e => {
                e.preventDefault();
                if (key === 'jump') {
                    if (!npKeys.jump) npKeys.jumpPressed = true;
                    npKeys.jump = true;
                } else npKeys[key] = true;
            };
            const up = () => { npKeys[key] = false; };
            btn.addEventListener('pointerdown', down);
            btn.addEventListener('pointerup', up);
            btn.addEventListener('pointercancel', up);
            btn.addEventListener('pointerleave', up);
        };
        npHold(document.getElementById('np-left'), 'left');
        npHold(document.getElementById('np-right'), 'right');
        npHold(document.getElementById('np-jump'), 'jump');
        window.addEventListener('keydown', e => {
            if (theme !== 'northPole' || monZoom || lapZoom) return;
            const tag = e.target && e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { npKeys.left = true; e.preventDefault(); }
            else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { npKeys.right = true; e.preventDefault(); }
            else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                if (!e.repeat && !npKeys.jump) npKeys.jumpPressed = true;
                npKeys.jump = true;
                e.preventDefault();
            }
        });
        window.addEventListener('keyup', e => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') npKeys.left = false;
            else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') npKeys.right = false;
            else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') npKeys.jump = false;
        });

        animate();
