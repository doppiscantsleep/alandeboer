import * as THREE from 'three';

const { smoothstep } = THREE.MathUtils;

// The hair leaves the dock almost horizontally, then falls away from the rump.
const sweep = y => -1.22 + .252 * Math.exp(-6.3 * (1.61 - y)) + .14 * (1 - smoothstep(y, .26, 1.29));

export function combTail(part, animal) {
    const donkey = animal.donkey;
    const pos = part.geometry.attributes.position;
    // Keep a dense core to cast a coherent shadow. Bury the coarse points
    // of the original locks inside the finer, uneven fringe.
    for (let i = 0; i < pos.count; i++) {
        if (pos.getZ(i) >= 0) continue;
        const y = pos.getY(i) + .14 * (1 - smoothstep(pos.getY(i), .28, .88));
        const core = donkey ? .095 : .33;
        pos.setXYZ(i, pos.getX(i) * (donkey ? .32 : core), y,
            sweep(y) + core * (pos.getZ(i) - sweep(y)));
    }
    const tail = part.skeleton.bones.findIndex(b => b.name === 'tail');
    const tip = part.skeleton.bones.findIndex(b => b.name === 'tail_tip');
    const base = new THREE.Color(animal.chestnut ? 0x66301e : 0x1d171b);
    const tint = new THREE.Color();
    const vertices = [], colors = [], joints = [], weights = [], index = [];
    let seed = animal.mask ? 8271 : 3697;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    // Neighbouring strands share a wave but differ in length and brightness.
    // Their tips lag the dock using the same blend as the underlying hair.
    for (let i = 0; i < (donkey ? 95 : 190); i++) {
        const angle = i * 2.4;
        const spread = .34 + .66 * Math.sqrt(random());
        const phase = 2 * Math.cos(angle) + random() * .8;
        const length = 1.38 - .25 * random() ** 2 - (donkey ? .085 : 0);
        const width = (donkey ? .0028 : .004) * (.65 + random());
        const brightness = .44 + 1.9 * random() ** 2;
        const lag = (random() - .5) * .14;
        for (let j = 0; j <= 13; j++) {
            const t = j / 13;
            const y = 1.615 - length * t;
            const brush = donkey ? 1 - smoothstep(y, .48, .86) : 1;
            const radius = donkey ? .028 + .07 * brush : .078 + .049 * Math.sin(t * Math.PI * .84);
            const wave = angle + .23 * Math.sin(9 * t + phase) + .08 * Math.sin(17 * t + phase);
            const x = radius * spread * Math.cos(wave);
            const z = sweep(y) + radius * spread * Math.sin(wave) * .82;
            const w = width * (1 - .97 * t ** 4);
            const dx = w * Math.sin(wave), dz = w * Math.cos(wave);
            const k = vertices.length / 3;
            vertices.push(x - dx, y, z + dz, x + dx, y, z - dz);
            const root = smoothstep(y + lag, .882, 1.234);
            tint.copy(base).multiplyScalar(brightness * (1 + t * .36) * (donkey ? 3 - 2 * brush : 1));
            for (let e = 0; e < 2; e++) {
                tint.toArray(colors, colors.length);
                joints.push(tail, tip, 0, 0);
                weights.push(root, 1 - root, 0, 0);
            }
            if (j) index.push(k-2, k-1, k, k, k-1, k+1);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const hair = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({
        roughness: .66, vertexColors: true, side: THREE.DoubleSide,
    }));
    hair.bind(part.skeleton, part.bindMatrix);
    hair.boundingSphere = part.boundingSphere;
    hair.receiveShadow = true;
    hair.raycast = () => {};
    return hair;
}
