// Pasture coordinates are metres. The two ends of a route can be free
// while the line between them would run straight through another animal.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const between = (lo, hi) => lo + Math.random() * (hi - lo);
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function resetRange(a, i, portrait) {
    Object.assign(a, {
        portrait, walk: false, visit: false, atRail: false, requested: false, blocked: 0,
        speed: 0, restYaw: a.g.rotation.y, yawRate: 0, pace: 0, stride: i * .25, lowered: +!!a.graze,
        until: [6.1, 1.65, 5, 3.2][i], nextVisit: [29, 1.65, 12, 43][i],
        labelUntil: 0, noticeUntil: 0, nodUntil: 0,
    });
}

// At the fence, stop with the nose just over the rail. Tilly is shorter
// than the top rail, so she looks through the gap from a little further back.
function route(a, herd, t, visit) {
    const p = a.g.position;
    const margin = a.scale;
    const others = herd.filter(b => b !== a);
    const clear = (x, z) => {
        const dx = x - p.x, dz = z - p.z;
        const len2 = dx * dx + dz * dz;
        if (len2 < .16) return false;
        // Leave room to turn at both ends, including by the tank and hay.
        for (const [ox, oz, radius] of [[5.55,-9.2,1.05], [-5.46,-14.15,1.65]]) {
            const u = clamp(((ox - p.x) * dx + (oz - p.z) * dz) / len2, 0, 1);
            if (u > 0 && Math.hypot(ox - p.x - u * dx, oz - p.z - u * dz) < radius + 1.62 * margin) return false;
        }
        return others.every(b => {
            const q = b.g.position;
            const gap = (a.scale + b.scale) * 1.29;
            if (b.walk && Math.hypot(x - b.destX, z - b.destZ) < gap) return false;
            const u = clamp(((q.x - p.x) * dx + (q.z - p.z) * dz) / len2, 0, 1);
            // Already shoulder to shoulder? Allow a step away.
            if (u < .001) return true;
            return Math.hypot(q.x - p.x - u * dx, q.z - p.z - u * dz) > gap;
        });
    };
    const sign = p.x < 0 ? -1 : 1;
    const rails = [.46, 1.24, .12, 1.68, -.52, -1.27, -1.65];
    for (let i = 0; i < (visit ? rails.length : 26); i++) {
        let x, z;
        if (visit) {
            z = -3.61 - (a.donkey ? 1.68 : 1.48) * margin;
            x = sign * rails[i];
            if (a.portrait && Math.abs(x) > 1.24) continue;
        } else {
            // A patch in easy reach, or a longer walk towards the back
            // hedge. Favour a forward step when changing grazing patches.
            const deep = i % 4 === 3 && !herd.some(b => b !== a && b.g.position.z < -11.8);
            z = deep ? between(-15.9, -11.4) : between(-11.6, -7.05);
            const width = Math.min(a.portrait ? 3.14 : 4.15, (-z - 1.7) * (a.portrait ? .405 : .62));
            x = between(-width - .35, Math.min(width, 3.2));
            if (Math.hypot(x - p.x, z - p.z) < 2.1) continue;
            if (i < 6 && !a.atRail && Math.abs(turnTo(a.g.rotation.y, Math.atan2(x - p.x, z - p.z))) > 1.85) continue;
        }
        if (!clear(x, z)) continue;
        a.destX = x;
        a.destZ = z;
        a.walk = true;
        a.visit = visit;
        a.atRail = a.graze = false;
        a.blocked = 0;
        a.cruise = between(.83, 1.18) * Math.sqrt(margin) * (a.requested ? 1.19 : 1);
        a.leaveAt = t + (a.lowered > .45 ? .67 : .12);
        a.requested = false;
        return true;
    }
    return false;
}

function choose(a, herd, t) {
    const busy = herd.some(b => b !== a && b.visit);
    const due = t >= a.nextVisit;
    if (due && !busy && !a.atRail && route(a, herd, t, true)) return;
    if (due && busy && !a.atRail && t - a.nextVisit < 4) {
        a.until = t + 1;
        return;
    }
    if (t > 4 && !a.atRail && !due && !a.graze && Math.random() < .52) {
        a.graze = true;
        a.until = t + between(4, 9);
        return;
    }
    if (!route(a, herd, t, false)) {
        a.graze = !a.atRail;
        a.until = t + between(1.2, 3);
    }
}

// Check the swept path as well as the chosen destination. Two animals
// might start across the same patch from opposite ends while it's empty.
function freeStep(a, herd, x, z) {
    const p = a.g.position;
    for (const b of herd) {
        if (b === a) continue;
        const q = b.g.position;
        const dx = q.x - x, dz = q.z - z;
        const distance = Math.hypot(dx, dz);
        const gap = (a.scale + b.scale) * 1.24;
        if (distance < gap && distance < Math.hypot(q.x - p.x, q.z - p.z)) return false;
    }
    return true;
}

export function range(a, herd, t, dt) {
    const g = a.g, p = g.position;
    if (a.requested) {
        if (a.atRail) {
            a.until = t + 7;
            a.requested = false;
        } else if (!a.visit && !herd.some(b => b.visit)) {
            // If the approach isn't clear, finish the current leg first.
            if (!route(a, herd, t, true)) {
                a.nextVisit = t;
                a.requested = false;
            }
        } else a.requested = false;
    }
    if (!a.walk && t >= a.until) choose(a, herd, t);

    let yaw = a.walk ? g.rotation.y : a.restYaw, speed = 0;
    if (a.walk && t >= a.leaveAt) {
        const dx = a.destX - p.x, dz = a.destZ - p.z;
        const remaining = Math.hypot(dx, dz);
        yaw = Math.atan2(dx, dz);
        const offset = turnTo(g.rotation.y, yaw);
        // Follow an arc at a walk and use shorter pivot steps for a U turn.
        speed = Math.min(a.cruise, remaining * 2.3) * clamp(1.22 - Math.abs(offset) * .85, 0, 1);
        if (remaining > .095 && !freeStep(a, herd, p.x + dx * .24 / remaining, p.z + dz * .24 / remaining)) {
            speed = 0;
            a.blocked += dt;
        } else a.blocked = 0;
        if (remaining < .095 || a.blocked > 1.45) {
            a.walk = false;
            speed = 0;
            a.visit = a.atRail = a.visit && remaining < .42;
            // Often take the last few steps broadside to the hedge. This
            // opens a sightline back to the group while grazing.
            const heading = turnTo(0, g.rotation.y);
            const away = Math.abs(heading) > 2.02;
            a.restYaw = away && Math.random() < .86 ? Math.sign(heading) * between(1.27, 1.83) : heading;
            a.graze = !a.atRail && Math.random() < .79;
            a.until = t + (a.blocked ? 1.2 : a.atRail ? between(4.8, 7.6) : between(4.4, 10.5));
            if (a.atRail) a.nextVisit = t + between(32, 53);
        }
    }
    if (a.atRail) yaw = -p.x * .205;
    const error = turnTo(g.rotation.y, yaw);
    const targetRate = clamp(error * 3.4, -1.17, 1.17);
    a.yawRate += (targetRate - a.yawRate) * (1 - Math.exp(-10 * dt));
    const turn = a.yawRate * dt;
    g.rotation.y += turn;
    a.speed += clamp(speed - a.speed, -2.4 * dt, 1.45 * dt);
    const step = a.speed * dt;
    p.x += Math.sin(g.rotation.y) * step;
    p.z += Math.cos(g.rotation.y) * step;
}
