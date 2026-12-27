import * as THREE from 'three';

const { smoothstep } = THREE.MathUtils;
const headY = 1.81434, headZ = 1.4168;
const cos = .916515, sin = .4;

// Construct the three displacement fields once on the herd's shared skin.
// Each animal controls its own weights. Three applies them before skinning,
// so the features continue to follow the neck even with the nose in the grass.
function expressions(geometry) {
    const { position: p, normal: n } = geometry.attributes;
    const target = () => new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    const lids = target(), jaw = target(), nostrils = target();
    for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i) - headZ;
        if (z < -.04) continue;
        const y = p.getY(i) - headY;
        const x = Math.abs(p.getX(i)), side = Math.sign(p.getX(i));

        // The outer corner sits higher than the inner corner. Draw the upper
        // lid over the cornea, meeting the lower lid just below the pupil.
        if (x > .094 && z > .127 && z < .207 && y > -.077 && y < .004) {
            const u = THREE.MathUtils.clamp((z - .135) / .065, 0, 1);
            const arc = Math.sin(Math.PI * u);
            const edge = -.029 - .015 * u - .016 * arc;
            const weight = smoothstep(y, -.077, -.058) * (1 - smoothstep(y, -.027, .004))
                * smoothstep(z, .127, .147) * (1 - smoothstep(z, .19, .207));
            const surface = .143 - .035 * u + .014 * arc;
            lids.setXYZ(i, side * Math.max(0, surface - x) * weight,
                (edge - y) * weight, .003 * arc * weight);
        }

        // Work in the plane of the nasal bridge. The closed lips overlap in
        // profile, so their facing normals distinguish the lower lip.
        const along = sin * z - cos * y;
        const depth = cos * z + sin * y;
        if (along < .105) continue;
        const lower = depth < .048 || (depth < .074 && cos * n.getZ(i) + sin * n.getY(i) > 0);
        const open = lower ? smoothstep(along, .436, .59) : 0;
        const lip = smoothstep(along, .54, .61) * (1 - open);
        const cheek = (1 - smoothstep(Math.abs(along - .295), .04, .19))
            * (1 - smoothstep(depth, -.01, .085));
        jaw.setXYZ(i, .011 * open - .002 * lip + side * .003 * cheek,
            -.007 * open + .002 * lip, -.015 * open + .002 * lip);

        // Spread the two nostril rims out from their respective centres.
        const dx = x - .046, dy = along - .532, dz = depth - .17;
        const flare = 1 - smoothstep(Math.hypot(dx, dy, dz), .014, .048);
        nostrils.setXYZ(i, side * dx * .43 * flare, (-cos * dy + sin * dz) * .35 * flare,
            (cos * dz + sin * dy) * .35 * flare);
    }
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [lids, jaw, nostrils];
}

// One taper per selected upper-lip vertex. The whiskers start just under
// the skin to stay rooted through the small movement of the upper lip.
function whiskers(geometry, animal) {
    const { position: p, normal: n } = geometry.attributes;
    const points = [];
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i) - headY, z = p.getZ(i) - headZ;
        if (y > -.47 || z < .31 || z > .359 || Math.abs(x) < .01) continue;
        const length = .015 + .006 * Math.sin(i * 32);
        const u = x - .002 * n.getX(i), v = y - .002 * n.getY(i), w = z - .002 * n.getZ(i);
        points.push(u - .00036, v, w + .00042, u + .00036, v, w - .00042,
            x + n.getX(i) * length, y + (n.getY(i) - .42) * length, z + n.getZ(i) * length);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const brush = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: animal.donkey ? 0xcfc7bf : 0x5a4439, side: THREE.DoubleSide,
        transparent: true, opacity: .55, depthWrite: false, forceSinglePass: true,
    }));
    brush.raycast = () => {};
    return brush;
}

export function rigFace(model, animal) {
    let body, eyes;
    model.traverse(part => {
        if (part.material?.name === 'body') body = part;
        if (part.material?.name === 'eyes') eyes = part;
    });
    if (!body.geometry.morphAttributes.position) expressions(body.geometry);
    body.updateMorphTargets();
    const head = model.getObjectByName('head');
    const glints = head.children.filter(o => o.material?.isMeshBasicMaterial);
    const brush = whiskers(body.geometry, animal);
    head.add(brush);
    return (blink, chew, breath) => {
        const weights = body.morphTargetInfluences;
        weights[0] = blink ** 1.48;
        weights[1] = chew;
        weights[2] = breath;
        eyes.visible = blink < .91;
        brush.position.set(-.002 * chew, .002 * chew, .002 * chew);
        const shine = 1 - smoothstep(weights[0], .21, .48);
        for (const spot of glints) {
            spot.visible = shine > 0;
            spot.scale.set(shine, .72 * shine, shine);
        }
    };
}
