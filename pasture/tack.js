import * as THREE from 'three';

// The fabric has a fine weave up close. Mipmaps let it resolve into a single
// colour from the far side of the field.
function cloth(draw) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    draw(ctx);
    ctx.fillStyle = 'rgba(255,243,217,.08)';
    for (let i = 0; i < 512; i += 4) ctx.fillRect(0, i, 512, 1);
    ctx.fillStyle = 'rgba(29,16,17,.16)';
    for (let i = 0; i < 512; i += 3) ctx.fillRect(i, 0, 1, 512);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map, roughness: .82 });
}

// Cross sections are measured in millimetres in the rest frame of each bone.
function fit(bone, material, rows, columns, point) {
    const vertices = [], uv = [], index = [];
    for (let i = 0; i <= rows; i++) {
        for (let j = 0; j <= columns; j++) {
            const [x, y, z, u] = point(i, j);
            vertices.push(x * .001, y * .001, z * .001);
            uv.push(u, 1 - i / rows);
            if (i && j) {
                const a = vertices.length / 3 - 1, b = a - columns - 1;
                index.push(b - 1, a - 1, b, b, a - 1, a);
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    bone.add(mesh);
}

function flyScreen(ctx) {
    ctx.fillStyle = '#d30b27';
    ctx.fillRect(0, 0, 512, 512);
    // The insect screen is taut over each eye, with a bound and stitched edge.
    ctx.beginPath();
    ctx.moveTo(276, 89);
    ctx.bezierCurveTo(366, 74, 454, 137, 457, 212);
    ctx.bezierCurveTo(464, 286, 367, 378, 263, 416);
    ctx.bezierCurveTo(179, 447, 140, 371, 145, 290);
    ctx.bezierCurveTo(151, 187, 191, 102, 276, 89);
    ctx.save();
    ctx.clip();
    ctx.clearRect(0, 0, 512, 512);
    const net = ctx.createRadialGradient(288, 185, 5, 303, 246, 188);
    net.addColorStop(0, 'rgba(26,24,24,.6)');
    net.addColorStop(.55, 'rgba(46,43,40,.78)');
    net.addColorStop(1, 'rgba(19,18,19,.94)');
    ctx.fillStyle = net;
    ctx.fillRect(0, 0, 512, 512);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(12,11,14,.48)';
    for (let i = 0; i < 720; i += 5) {
        ctx.fillRect(0, i - 360, 720, 1.4);
        ctx.fillRect(i, -360, 1.4, 720);
    }
    ctx.restore();
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#37131a';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#88535a';
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#9c0a20';
    ctx.fillRect(0, 0, 5, 512);
    ctx.strokeStyle = '#960d21';
    ctx.lineWidth = 22;
    ctx.strokeRect(-32, 0, 544, 512);
    ctx.strokeStyle = '#ff7783';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(9, 9, 495, 494);
}

export function addFlyMask(model) {
    const mask = cloth(flyScreen);
    mask.transparent = true;
    mask.depthWrite = false;
    // Each row starts with height along the bridge of the nose, followed by
    // pairs of lateral distance and depth from the centre seam to the cheek.
    const rows = [
        [ 151, 0,194, 24,192, 45,189, 64,180,  79,158,  80,131,  82, 91],
        [  84, 0,226, 43,223, 78,211, 98,191, 116,147, 142,103, 158, 61],
        [  31, 0,239, 55,235, 92,222,121,194, 157,148, 176, 96, 186, 29],
        [ -26, 0,246, 61,240,104,230,144,212, 178,168, 202, 98, 202, 10],
        [ -81, 0,249, 69,244,111,236,154,213, 196,164, 215, 91, 208,  1],
        [-140, 0,242, 56,235, 97,214,144,180, 179,134, 196, 74, 198,-14],
        [-200, 0,236, 48,224, 81,198,114,162, 143,114, 163, 49, 166,-28],
        [-254, 0,245, 43,233, 74,207,102,165, 126,113, 140, 48, 136,-26],
        [-300, 0,251, 40,240, 70,211, 94,168, 111,120, 117, 53, 102,-10],
        [-337, 0,250, 36,243, 63,221, 88,182, 103,134, 110, 87,  98, 36],
        [-365, 0,248, 34,241, 60,221, 83,184,  98,140, 108, 91,  93, 38]
    ];
    const curves = rows.map((row, i) => new THREE.CatmullRomCurve3(
        Array.from({ length: 7 }, (_, k) => {
            const x = row[1 + k * 2], d = row[2 + k * 2];
            const t = row[0] + (i === rows.length - 1 ? 16 * Math.cos(k) : 0);
            return new THREE.Vector3(x, .9165 * t + .4 * d, .9165 * d - .4 * t);
        })
    ));
    // Interpolate both ways to round the bulge that keeps the mesh off the eyes.
    const panels = Array.from({ length: 19 }, (_, k) =>
        new THREE.CatmullRomCurve3(curves.map(curve => curve.getPoint(k / 18))).getPoints(30));
    fit(model.getObjectByName('head'), mask, 30, 36, (i, j) => {
        const k = Math.abs(j - 18), p = panels[k][i];
        return [Math.sign(j - 18) * p.x, p.y, p.z, k / 18];
    });
}

export function addWraps(model) {
    const wrap = cloth(ctx => {
        ctx.fillStyle = '#c8a03b';
        ctx.fillRect(0, 0, 512, 512);
        for (const y of [0, 412]) {
            ctx.fillStyle = '#522332';
            ctx.fillRect(0, y, 512, 100);
            ctx.fillStyle = '#702f3b';
            ctx.fillRect(156, y + 5, 200, 90);
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#c49571';
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(162, y + 12, 188, 76);
            ctx.fillStyle = '#d8bb79';
            ctx.fillRect(177, y + 19, 24, 62);
        }
        ctx.fillStyle = '#552331';
        ctx.fillRect(0, 0, 76, 512);
        ctx.fillRect(436, 0, 76, 512);
    });
    for (const leg of ['back_l', 'back_r', 'front_l']) {
        const front = leg.startsWith('front'), sign = leg.endsWith('l') ? 1 : -1;
        const bone = model.getObjectByName(leg + '_knee');
        fit(bone, wrap, 20, 20, (i, j) => {
            const t = i / 20, a = 2 * Math.PI * (j / 20 - .5);
            const edge = i === 0 || i === 20 ? -3 : i < 4 || i > 16 ? 5 : 0;
            const x = front ? 19 + 16 * t : -39;
            const z = front ? 4 - 60 * t : -13 + 62 * t;
            const rx = (front ? 65 - 9 * t : 58 + t ** 4 * 9) + edge;
            const rz = (front ? 65 : 81 + 14 * t) + edge;
            return [x * sign + rx * Math.sin(a), -100 - 205 * t, z + rz * Math.cos(a), j / 20];
        });
    }
}

export function addCatchlights(model) {
    const geometry = new THREE.SphereGeometry(.004, 8, 5);
    const sky = new THREE.MeshBasicMaterial({ color: 0xb3cbe0 });
    for (const side of [-1, 1]) {
        const glint = new THREE.Mesh(geometry, sky);
        glint.position.set(side * .128, -.042, .183);
        glint.scale.y = .72;
        model.getObjectByName('head').add(glint);
    }
}
