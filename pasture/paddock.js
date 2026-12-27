import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { meadowHeight } from './meadow.js';

function paint(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d', { willReadFrequently: true }));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
}

// Grain follows each board. Vary the width of the growth rings around
// knots and break up the long fibres with weathering and small checks.
function timber(random) {
    const map = paint(1024, 192, ctx => {
        ctx.fillStyle = '#aa8b6d';
        ctx.fillRect(0, 0, 1024, 192);
        const knots = [[209, 43, 11], [782, 122, 18]];
        function grain(x, y) {
            let v = y + 4 * Math.sin(x / 131 + y / 57) + Math.sin(y / 93 - x / 58);
            for (const [u, w, r] of knots) {
                const dx = (x - u) / (r * 3), dy = (y - w) / r;
                v += 0.92 * r * Math.sign(dy) / (1 + dx * dx + dy * dy * 0.7);
            }
            return v;
        }
        for (let i = 0; i < 2200; i++) {
            const x = random() * 1380 - 356, y = random() * 216 - 12;
            const length = 20 + random() ** 2 * 560;
            ctx.lineWidth = i < 130 ? 3 + random() * 12 : 0.3 + random() ** 3 * 1.9;
            ctx.globalAlpha = 0.05 + random() ** 2 * 0.32;
            ctx.strokeStyle = random() < 0.58 ? '#261b14' : '#f9f3e8';
            ctx.beginPath();
            ctx.moveTo(x, grain(x, y));
            for (let u = x + 11; u <= x + length; u += 11) {
                ctx.lineTo(u, grain(u, y) + random() * 0.8);
            }
            ctx.stroke();
        }
        ctx.globalAlpha = 0.75;
        for (const [x, y, r] of knots) {
            for (let i = 1; i < r; i++) {
                ctx.fillStyle = random() < 0.45 ? '#4b3625' : '#83664d';
                ctx.beginPath();
                ctx.ellipse(x, grain(x, y), (r - i) * 1.64, (r - i) * 0.89, 0.04, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        const image = ctx.getImageData(0, 0, 1024, 192);
        for (let i = 0; i < image.data.length; i += 4) {
            const fleck = (random() - 0.5) * 44;
            for (let j = 0; j < 3; j++) image.data[i + j] += fleck;
        }
        ctx.putImageData(image, 0, 0);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.89, bumpMap: map, bumpScale: 0.19 });
}

function enamel(random) {
    const map = paint(1024, 256, ctx => {
        ctx.fillStyle = '#133530';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = '#e3be78';
        for (const pad of [12, 23]) {
            ctx.lineWidth = pad === 12 ? 7 : 2;
            ctx.strokeRect(pad, pad, 1024 - pad * 2, 256 - pad * 2);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff4cf';
        ctx.font = 'bold 101px Georgia, serif';
        ctx.fillText('THE PASTURE', 512, 131, 780);
        ctx.fillStyle = '#ecd09b';
        ctx.font = 'bold 47px Georgia, serif';
        ctx.fillText('Blade    ·    Frank    ·    Murray    ·    Tilly', 512, 202, 800);
        for (let i = 0; i < 4500; i++) {
            ctx.fillStyle = random() < 0.5 ? '#f7e8ba29' : '#0b17152f';
            ctx.fillRect(random() * 1024, random() * 256, 1 + random() * 3, 1);
        }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.12 });
}

export function createPaddock(group) {
    const gate = new THREE.Group();
    gate.position.z = -3.55;
    group.add(gate);
    let seed = 1533;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const halfPi = Math.PI / 2;

    // Keep gate instances separate from the perimeter so only the gate
    // and its hardware participate in Clark's click target.
    const batches = [];
    function batch(parent, shape, material) {
        const pieces = [];
        batches.push({ parent, shape, material, pieces });
        return (color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => {
            const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
            m.scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
            pieces.push({ color, m });
        };
    }
    const wood = timber(random);
    const patina = paint(256, 128, ctx => {
        ctx.fillStyle = '#e1dcd8';
        ctx.fillRect(0, 0, 256, 128);
        for (let i = 0; i < 850; i++) {
            ctx.fillStyle = random() < 0.45 ? '#ffffffaa' : '#8c593f80';
            ctx.fillRect(random() * 256, random() * 128, 0.5 + random() ** 2 * 9, 1);
        }
    });
    const steel = new THREE.MeshStandardMaterial({ map: patina, roughness: 0.47, metalness: 0.39 });
    const board = new RoundedBoxGeometry(1.5, 0.12, 0.09, 1, 0.006);
    board.scale(1 / 1.5, 1 / 0.12, 1 / 0.09);
    const plank = batch(gate, board, wood);
    const post = batch(group, board, wood);
    const strap = batch(gate, new THREE.BoxGeometry(), steel);
    const bolt = batch(gate, new THREE.CylinderGeometry(0.5, 0.5, 1, 8), steel);
    const dark = 0x554e4c, zinc = 0xd9d5ce, oak = 0xd5cdc1;
    for (const side of [-1, 1]) {
        plank(0x9b9da1, side * 0.87, 0.54, 0, 1.18, 0.159, 0.163, 0, 0, side * halfPi);
        plank(oak, side * 0.716, 0.574, -0.038, 0.9, 0.101, 0.085, 0, 0, side * halfPi);
        strap(dark, side * 0.87, 1.123, 0, 0.167, 0.031, 0.171);
        strap(0x68605a, side * 0.87, 1.139, 0, 0.176, 0.006, 0.18);
    }
    plank(0xb6b6ad, 0, 0.566, -0.039, 1.485, 0.089, 0.066, 0, 0, 0.487);
    for (const y of [0.194, 0.435, 0.675, 0.937]) {
        const end = y === 0.194 || y === 0.937;
        plank(end ? oak : 0xbdbdb8, 0, y, 0.033, 1.518, end ? 0.146 : 0.092, 0.056, end ? 0 : Math.PI, 0, y < 0.5 ? Math.PI : 0);
        if (end) {
            strap(dark, -0.624, y, 0.066, 0.31, 0.053, 0.01);
            strap(dark, -0.866, y, 0.087, 0.148, 0.072, 0.012);
            bolt(dark, -0.778, y, 0.089, 0.047, 0.099, 0.047);
            bolt(zinc, -0.778, y, 0.089, 0.028, 0.121, 0.028);
            for (const x of [-0.913, -0.833, -0.716, -0.507, 0.716]) {
                bolt(zinc, x, y, x < -0.8 ? 0.097 : x > 0 ? 0.065 : 0.075, 0.022, 0.014, 0.022, halfPi);
            }
        } else {
            for (const x of [-0.716, 0.716]) bolt(dark, x, y, 0.065, 0.022, 0.012, 0.022, halfPi);
        }
    }
    strap(dark, 0.686, 0.886, 0.067, 0.141, 0.042, 0.012);
    strap(dark, 0.878, 0.886, 0.089, 0.11, 0.076, 0.016);
    bolt(zinc, 0.766, 0.887, 0.112, 0.023, 0.258, 0.023, 0, 0, halfPi);
    bolt(zinc, 0.646, 0.921, 0.112, 0.021, 0.09, 0.021);
    for (const x of [0.686, 0.741, 0.865]) strap(dark, x, 0.886, 0.104, 0.022, 0.045, 0.05);

    strap(0xb89957, 0, 0.91, 0.072, 0.73, 0.184, 0.022);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.725, 0.18), enamel(random));
    sign.position.set(0, 0.91, 0.084);
    sign.receiveShadow = true;
    gate.add(sign);
    for (const x of [-0.32, 0.32]) bolt(0xe1be7d, x, 0.91, 0.086, 0.017, 0.008, 0.017, halfPi);

    // Low-tension woven tape between dark posts. Reuse one parabolic
    // profile at different spans, heights and inclines, even over the hill.
    const ribbon = new THREE.BoxGeometry(1, 1, 1, 6);
    const pos = ribbon.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - (1 - 4 * pos.getX(i) ** 2) * 1.23);
    ribbon.computeVertexNormals();
    const weave = paint(4, 32, ctx => {
        ctx.fillStyle = '#d1c5c3';
        ctx.fillRect(0, 0, 4, 32);
        for (let i = 0; i < 32; i++) {
            ctx.fillStyle = i % 9 === 2 ? '#fff' : '#7c7271';
            ctx.fillRect(0, i, 4, i % 9 === 2 ? 1 : 0.3);
        }
    });
    const tape = batch(group, ribbon, new THREE.MeshStandardMaterial({ map: weave, roughness: 0.65 }));
    const clips = batch(group, new THREE.BoxGeometry(), steel);
    function fence(x1, z1, x2, z2, spans, far = false) {
        const dx = (x2 - x1) / spans, dz = (z2 - z1) / spans;
        const length = Math.hypot(dx, dz), yaw = -Math.atan2(dz, dx);
        for (let i = 0; i <= spans; i++) {
            const x = x1 + i * dx, z = z1 + i * dz;
            const y = meadowHeight(x, z);
            const corner = i === 0 || i === spans;
            const atGate = z === -3.55 && Math.abs(x) < 1;
            // The cross fences already own the corner posts.
            const hasPost = !atGate && (!corner || dz === 0);
            if (hasPost) {
                const h = 1.23 + random() * 0.105, w = corner ? 0.141 : 0.099;
                post(random() < 0.5 ? 0x77757a : 0x665e5b, x, y + h / 2 - 0.09, z, h, w, w, 0, yaw, halfPi + random() * 0.026 - 0.013);
            }
            const rise = meadowHeight(x + dx, z + dz) - y;
            for (const level of far ? [0.58, 1.04] : [0.325, 0.665, 1.025]) {
                if (hasPost && !far) clips(0x3d3530, x, level + y, z, 0.121, 0.052, 0.125, 0, yaw);
                if (i < spans) {
                    tape(level > 1 ? 0x725d58 : 0x574b48, x + dx / 2, level + y + rise / 2, z + dz / 2,
                        Math.hypot(length, rise), level > 1 ? 0.033 : 0.022, 0.006, 0, yaw, Math.atan2(rise, length));
                }
            }
        }
    }
    fence(-7.2, -3.55, -0.87, -3.55, 3);
    fence(0.87, -3.55, 6.2, -3.55, 2);
    for (const x of [-7.2, 6.2]) fence(x, -3.55, x, -19, 6);
    fence(-7.2, -19, 6.2, -19, 5);
    fence(-30, -32, 32, -32, 21, true);

    // Rolled lip and pressed ribs on an oval galvanized stock tank.
    const profile = [[0, 0.012], [0.39, 0.012], [0.412, 0.021], [0.412, 0.04]];
    for (const y of [0.10, 0.21, 0.32]) profile.push([0.401, y - 0.016], [0.41, y], [0.401, y + 0.016]);
    profile.push([0.403, 0.43], [0.416, 0.439], [0.414, 0.453], [0.399, 0.46], [0.389, 0.451], [0.392, 0.32]);
    const tank = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 48),
        new THREE.MeshStandardMaterial({ color: 0x92958f, roughness: 0.37, metalness: 0.39 }));
    tank.position.set(5.55, 0, -9.2);
    tank.scale.z = 2.25;
    tank.castShadow = tank.receiveShadow = true;
    group.add(tank);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.396, 48),
        new THREE.MeshStandardMaterial({ color: 0x506e71, roughness: 0.13 }));
    water.rotation.x = -halfPi;
    water.position.set(5.55, 0.404, -9.2);
    water.scale.y = 2.25;
    water.receiveShadow = true;
    group.add(water);

    const straw = paint(512, 256, ctx => {
        ctx.fillStyle = '#927038';
        ctx.fillRect(0, 0, 512, 256);
        const palette = ['#665026', '#c6ad62', '#ebcf83', '#9e813a', '#cec17d'];
        for (let i = 0; i < 8600; i++) {
            const x = random() * 556 - 44, y = random() * 272 - 8;
            ctx.strokeStyle = palette[i % palette.length];
            ctx.lineWidth = 0.6 + random() * 1.8;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + random() * 48, y + random() * 28 - 14);
            ctx.stroke();
        }
    });
    const bale = batch(group, new RoundedBoxGeometry(1.14, 0.49, 0.63, 2, 0.067),
        new THREE.MeshStandardMaterial({ map: straw, bumpMap: straw, bumpScale: 0.31, roughness: 1 }));
    const twine = batch(group, new RoundedBoxGeometry(0.017, 0.502, 0.637, 1, 0.008),
        new THREE.MeshStandardMaterial({ color: 0x6a542d, roughness: 1 }));
    for (const [x, z, layer, angle] of [[-5.92, -14.8, 0, 0.08], [-4.71, -14.9, 0, 0.09],
            [-5.26, -14.85, 1, 0.034], [-6.28, -13.65, 0, -1.32]]) {
        const y = 0.246 + 0.49 * layer;
        bale(0xfff5df, x, y, z, 1, 1, 1, 0, angle);
        for (const u of [-0.318, 0.318]) {
            twine(0xffffff, x + u * Math.cos(angle), y, z - u * Math.sin(angle), 1, 1, 1, 0, angle);
        }
    }

    for (const { parent, shape, material, pieces } of batches) {
        const mesh = new THREE.InstancedMesh(shape, material, pieces.length);
        pieces.forEach(({ m, color }, i) => {
            mesh.setMatrixAt(i, m);
            mesh.setColorAt(i, new THREE.Color(color));
        });
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
    }
    return gate;
}
