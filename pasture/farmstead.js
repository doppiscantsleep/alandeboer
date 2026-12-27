import * as THREE from 'three';

// The raised deck of the walkout faces the paddock. The pole barn sits
// forward of it, with its gable and stable doors turned toward the lane.
export const house = { x: -30.6, z: -73.5, yaw: -.215, w: 12.6, d: 8, wall: 5.45, ridge: 7.75 };
export const barn = { x: -10.6, z: -67, yaw: -.578, w: 13.3, d: 8.6, wall: 4.17, ridge: 6.18 };
export const yardLevel = .38;

// Greyscale siding, roofs and metal. Keep the painted colour per instance,
// including the side in shade and the weathering at the bottom of a wall.
function surface(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    const grey = n => `rgb(${n},${n},${n})`;
    let seed = 3717;
    const rnd = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    if (kind === 'window') {
        // Soft reflections of the field, with pale curtains at the jambs.
        const sky = ctx.createLinearGradient(0, 0, 0, 384);
        sky.addColorStop(0, '#a0b5c6');
        sky.addColorStop(.48, '#728699');
        sky.addColorStop(.58, '#363837');
        sky.addColorStop(1, '#192528');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 768, 384);
        for (let x = 0; x < 768; x += 38) {
            ctx.fillStyle = grey(36 + rnd() * 22);
            ctx.beginPath();
            ctx.arc(x, 247, 39 + rnd() * 49, 0, Math.PI * 2);
            ctx.fill();
        }
        for (const x of [0, 768]) {
            const curtain = ctx.createLinearGradient(x, 0, x === 0 ? 145 : 594, 0);
            curtain.addColorStop(0, '#e9e2d585');
            curtain.addColorStop(.35, '#bdbab472');
            curtain.addColorStop(.62, '#f4eede89');
            curtain.addColorStop(1, '#bdbab400');
            ctx.fillStyle = curtain;
            ctx.fillRect(0, 0, 768, 384);
        }
    } else if (kind === 'shingle') {
        for (let y = 0; y < 384; y += 16) {
            for (let x = -32 * rnd(); x < 768; x += 32) {
                ctx.fillStyle = grey(168 + rnd() * 60);
                ctx.fillRect(x, y, 33, 16);
                ctx.fillStyle = grey(112);
                ctx.fillRect(x, y, 1, 16);
            }
            ctx.fillStyle = grey(111);
            ctx.fillRect(0, y, 768, 2);
        }
    } else if (kind === 'clapboard') {
        for (let y = 0; y < 384; y += 12) {
            const coat = ctx.createLinearGradient(0, y, 0, y + 12);
            coat.addColorStop(0, '#999');
            coat.addColorStop(.23, '#dedede');
            coat.addColorStop(1, '#fafafa');
            ctx.fillStyle = coat;
            ctx.fillRect(0, y, 768, 12);
        }
    } else {
        for (let i = 0; i < 768; i += 16) {
            ctx.fillStyle = grey(209 + rnd() * 29);
            ctx.fillRect(i, 0, 16, 384);
            ctx.fillStyle = '#fff';
            ctx.fillRect(i, 0, 2, 384);
            ctx.fillStyle = '#888';
            ctx.fillRect(i + 2, 0, 2, 384);
        }
    }
    if (kind === 'metal' || kind === 'clapboard') {
        const overhang = ctx.createLinearGradient(0, 0, 0, 384);
        overhang.addColorStop(0, '#061527cb');
        overhang.addColorStop(.12, '#06152779');
        overhang.addColorStop(.2, '#06152700');
        overhang.addColorStop(.81, '#211e1a00');
        overhang.addColorStop(1, '#211e1a59');
        ctx.fillStyle = overhang;
        ctx.fillRect(0, 0, 768, 384);
    }
    const pixels = ctx.getImageData(0, 0, 768, 384);
    for (let i = 0; i < pixels.data.length; i += 4) {
        const v = (rnd() - .5) * (kind === 'shingle' ? 55 : 24);
        for (let j = i; j < i + 3; j++) pixels.data[j] += v;
    }
    ctx.putImageData(pixels, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
}

export function createFarmstead(group) {
    // Batch well over a hundred separate boards, frames and fittings per
    // building into a handful of draws. Each frame uses +Z as its front.
    const cube = new THREE.BoxGeometry();
    const batches = [];
    const local = new THREE.Matrix4(), origin = new THREE.Matrix4(), frame = new THREE.Matrix4();
    const axis = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    function batch(geometry, material) {
        const parts = [];
        batches.push({ geometry, material, parts });
        return (color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => {
            local.makeRotationFromEuler(euler.set(rx, ry, rz));
            local.scale(axis.set(w, h, d)).setPosition(x, y, z);
            parts.push({ matrix: new THREE.Matrix4().multiplyMatrices(frame, local), color });
        };
    }
    const simple = new THREE.MeshLambertMaterial();
    const box = batch(cube, simple);
    const boards = batch(cube, new THREE.MeshLambertMaterial({ map: surface('clapboard') }));
    const shingles = batch(cube, new THREE.MeshLambertMaterial({ map: surface('shingle') }));
    const metal = batch(cube, new THREE.MeshStandardMaterial({
        map: surface('metal'), roughness: .57, metalness: .1,
    }));
    const reflection = surface('window');
    const glass = new THREE.MeshStandardMaterial({
        map: reflection, roughness: .18, emissive: 0xffae5f, emissiveMap: reflection,
    });
    const pane = batch(cube, glass);
    const round = batch(new THREE.CylinderGeometry(.5, .5, 1, 12), simple);
    const cap = batch(new THREE.SphereGeometry(.5, 12, 8), simple);
    const gable = new THREE.BufferGeometry();
    gable.setAttribute('position', new THREE.Float32BufferAttribute([-.5,0,0, .5,0,0, 0,1,0], 3));
    gable.computeVertexNormals();
    const peak = batch(gable, simple);
    const trim = 0xf4efe2, grey = 0x999a93, shadow = 0x34353a, wood = 0x855636;
    const halfPi = Math.PI / 2;
    const face = yaw => frame.multiplyMatrices(origin, local.makeRotationY(yaw));

    function windowAt(x, y, z, width, height, lit = false) {
        box(shadow, x, y - .045, z + .02, width + .24, height + .32, .06);
        box(trim, x, y, z + .07, width + .17, height + .19, .09);
        (lit ? pane : box)(lit ? 0x95b0ca : 0x213446, x, y, z + .125, width, height, .04);
        box(trim, x, y, z + .16, .053, height, .05);
        box(trim, x, y + .07, z + .16, width, .048, .05);
        box(trim, x, y - height / 2 - .095, z + .105, width + .29, .083, .23);
    }

    function shell(b, isHouse) {
        origin.makeRotationY(b.yaw).setPosition(b.x, yardLevel, b.z);
        face(0);
        const { w, d, wall, ridge } = b;
        const pitch = Math.atan2(ridge - wall, d / 2);
        const run = d / 2 + .52;
        const roof = isHouse ? shingles : metal;
        const siding = isHouse ? 0xb5b9b6 : 0x619ec6;
        (isHouse ? boards : metal)(siding, 0, wall / 2, 0, w, wall, d);
        box(0x716f6a, 0, -.15, 0, w + .13, .68, d + .13);
        // Extended eaves, fascia, rain gutters and a folded ridge cap.
        for (const side of [0, Math.PI]) {
            face(side);
            roof(isHouse ? 0x504c4b : 0x555e66, 0, ridge - run / 2 * Math.tan(pitch), run / 2,
                w + .87, .17, run / Math.cos(pitch), pitch);
            const low = wall - .52 * Math.tan(pitch);
            box(trim, 0, low - .1, run, w + .9, .19, .11);
            box(grey, 0, low - .085, run + .085, w + .91, .106, .108);
            box(isHouse ? 0x747571 : 0x28485e, 0, wall - .36, d / 2 + .014, w, .56, .04);
            for (const s of [-1, 1]) {
                box(trim, s * (w / 2 - .054), wall / 2 - .21, d / 2 + .045, .145, wall - .26, .102);
                round(grey, s * (w / 2 - .17), wall / 2, d / 2 + .13, .107, wall - .37, .107);
            }
        }
        for (const side of [-halfPi, halfPi]) {
            face(side);
            const z = w / 2;
            peak(isHouse ? 0x959995 : 0x42789e, 0, wall - .015, z, d, ridge - wall + .01, 1);
            for (const s of [-1, 1]) {
                box(trim, s * run / 2, ridge - run * .5 * Math.tan(pitch) - .082, z + .44,
                    run / Math.cos(pitch), .234, .09, 0, 0, -s * pitch);
                windowAt(s * 2.03, isHouse ? 3.81 : 2.61, z, 1.18, isHouse ? 1.42 : .81, isHouse);
            }
            box(trim, 0, wall + .76, z + .043, 1.32, .95, .12);
            box(shadow, 0, wall + .76, z + .112, 1.13, .75, .06);
            for (let i = 0; i < 5; i++) box(grey, 0, wall + .46 + i * .151, z + .169, 1.14, .074, .095);
        }
        face(0);
        box(0x4c5155, 0, ridge + .06, 0, w + .96, .13, .32);
    }

    shell(house, true);
    const front = house.d / 2;
    for (const x of [-4.82, -2.42, 4.5]) {
        windowAt(x, 3.91, front, 1.23, 1.38, x !== -2.42);
        windowAt(x, 1.28, front, 1.11, .98);
    }
    windowAt(1.09, 3.7, front, 2.14, 2.03, true);
    windowAt(1.09, 1.24, front, 1.86, 1.99);
    // Walkout balcony with timber piers, balusters and a flight of stairs.
    box(0x533727, .94, 2.5, 5.25, 5.78, .32, 2.52);
    for (const x of [-1.8, .9, 3.68]) {
        box(wood, x, 1.8, 6.39, .18, 3.6, .18);
        box(0x806f5e, x, .12, 6.39, .36, .47, .36);
    }
    for (let i = 0; i < 27; i++) box(wood, -1.8 + i * .21, 3.1, 6.4, .069, .99, .069);
    for (const y of [2.78, 3.61]) {
        box(wood, .94, y, 6.41, 5.77, .11, .14);
        box(wood, 3.68, y, 5.24, .12, .11, 2.55);
    }
    for (let i = 0; i < 14; i++) box(wood, -2 - i * .277, 2.53 - i * .187, 5.65, .293, .181, 1.24);
    box(wood, -3.83, 2.26, 6.27, 4.64, .124, .123, 0, 0, .59);
    for (const x of [-2.63, -4.12, -5.61]) box(wood, x, 1.84 + (x + 3.83) * .67, 6.27, .11, 1.18, .11);
    // Side railing and raised timber planters.
    for (let i = 0; i < 11; i++) box(wood, 3.68, 3.11, 4.15 + i * .211, .073, 1, .073);
    for (const x of [-.86, 2.45]) {
        box(0x633b25, x, 3.34, 6.58, 1.26, .25, .31);
        for (let i = 0; i < 6; i++) {
            const px = x - .52 + i * .211;
            cap(i % 2 ? 0x426131 : 0x4e7931, px, 3.51, 6.58, .35, .34, .35);
            cap(i % 2 ? 0xb92c24 : 0xe56245, px + .059, 3.58, 6.7, .19, .18, .17);
        }
    }
    // Brick chimney and cap.
    box(0x945945, -3.8, 7.32, -.4, .94, 2.24, .84);
    box(0x65605c, -3.8, 8.42, -.4, 1.12, .17, 1.01);
    for (const x of [-3.99, -3.58]) round(shadow, x, 8.65, -.4, .294, .36, .294);
    face(Math.PI);
    for (const x of [-4.6, -2.45, 2.55, 4.77]) windowAt(x, 3.88, front, 1.21, 1.34);
    windowAt(0, 1.32, front, 1.04, 2.28, true);

    shell(barn, false);
    const z = barn.d / 2;
    // Sliding doors on an overhead track, one left open to the hay loft.
    box(0x1e2020, -.95, 1.86, z + .05, 5.18, 3.45, .105);
    for (const x of [-3.12, .57]) {
        metal(0x467eab, x, 1.86, z + .154, 2.61, 3.42, .145);
        for (const s of [-1, 1]) {
            box(trim, x + s * 1.247, 1.86, z + .25, .139, 3.41, .084);
            box(trim, x, 1.86 + s * 1.627, z + .25, 2.63, .145, .084);
            box(trim, x, 1.86, z + .26, 3.939, .114, .07, 0, 0, s * .916);
        }
    }
    box(shadow, -1, 3.72, z + .195, 9.61, .15, .15);
    box(trim, -1, 3.83, z + .28, 9.85, .11, .4);
    for (const x of [-4.1, -2.21, .04, 1.45]) {
        box(0x25262a, x, 3.54, z + .36, .13, .39, .1);
        cap(grey, x, 3.71, z + .38, .18, .18, .09);
    }
    for (const x of [-1.93, -.61]) box(0x272727, x, 1.67, z + .33, .074, .44, .076);
    box(trim, -5.55, 1.36, z + .05, 1.33, 2.47, .095);
    metal(0x447495, -5.55, 1.32, z + .116, 1.13, 2.39, .065);
    windowAt(-5.55, 1.99, z + .12, .71, .63);
    for (const x of [3.17, 5.17]) windowAt(x, 2.19, z, 1.29, 1.11, true);
    // White cylindrical propane tank with domed end caps.
    round(0xe8e4d6, 4.29, .69, z + 1, .91, 2.39, .91, 0, 0, halfPi);
    for (const s of [-1, 1]) {
        cap(0xe8e4d6, 4.29 + 1.196 * s, .69, z + 1, .57, .91, .91);
        box(grey, 4.29 + .79 * s, .16, z + 1, .17, .43, .76);
    }
    cap(trim, 4.29, 1.15, z + 1, .48, .29, .44);
    // Louvered cupola and a slim weather vane above the ridge.
    box(trim, 0, 6.41, 0, 1.18, 1.52, 1.18);
    for (let j = 0; j < 4; j++) {
        face(j * halfPi);
        box(shadow, 0, 6.69, .602, .86, .641, .045);
        for (let i = 0; i < 4; i++) box(grey, 0, 6.46 + .149 * i, .641, .9, .067, .09);
    }
    const spire = batch(new THREE.ConeGeometry(.71, 1, 4), simple);
    spire(0x414c52, 0, 7.53, 0, 1.57, .8, 1.57, 0, Math.PI / 4);
    round(shadow, 0, 8.21, 0, .056, .96, .056);
    box(shadow, 0, 8.43, 0, 1.06, .056, .063);
    box(shadow, .39, 8.43, 0, .31, .24, .056);

    // The secondary light on the siding falls off near the foundations.
    // Keep a little aerial perspective without washing out the trim.
    for (const material of new Set(batches.map(b => b.material))) {
        material.onBeforeCompile = shader => {
            shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
                #include <color_vertex>
                float height = (instanceMatrix * vec4(position, 1.)).y;
                vColor *= .44 + .56 * smoothstep(.35, 2.7, height);
            `);
            shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
                #ifdef USE_FOG
                    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, .32 * smoothstep(30., 93., vFogDepth));
                #endif
            `);
        };
    }
    for (const { geometry, material, parts } of batches) {
        const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
        parts.forEach(({ matrix, color }, i) => {
            mesh.setMatrixAt(i, matrix);
            mesh.setColorAt(i, new THREE.Color(color));
        });
        group.add(mesh);
    }
    return (late, brightness) => {
        glass.emissiveIntensity = brightness * THREE.MathUtils.smoothstep(late, .23, .91) * 4.2;
    };
}
