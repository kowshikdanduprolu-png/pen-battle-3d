import { DESK_DEPTH, DESK_TOP_Y, DESK_WIDTH } from './classroomBuilder';
import { PEN_LENGTH, PEN_RADIUS } from './penBuilder';

export interface PenBody {
  id: 'player' | 'opponent';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number; // yaw around Y axis (radians)
  omega: number; // angular velocity around Y axis
  tiltX: number; // tumble when falling off desk
  tiltZ: number;
  vTiltX: number;
  vTiltZ: number;
  mass: number;
  fallen: boolean;
  hitFloor: boolean;
}

export interface PhysicsStepEvents {
  collided: boolean;
  collisionIntensity: number;
  collisionX: number;
  collisionZ: number;
  playerFell: boolean;
  opponentFell: boolean;
}

const HALF_LEN = PEN_LENGTH / 2;
const HALF_DESK_W = DESK_WIDTH / 2;
const HALF_DESK_D = DESK_DEPTH / 2;
const GRAVITY = -9.8;
const LINEAR_DRAG = 2.45; // smooth wooden desk sliding friction
const ANGULAR_DRAG = 3.2;
const RESTITUTION = 0.72; // crisp plastic-on-plastic bounce

/** Starting rest positions matching Image 1 diagonal battle composition */
export function createInitialPenBodies(playerWeight: number, opponentWeight = 1.0): {
  player: PenBody;
  opponent: PenBody;
} {
  return {
    player: {
      id: 'player',
      x: -0.06,
      y: DESK_TOP_Y + PEN_RADIUS,
      z: 0.28,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: 0.34, // slight natural diagonal angle like Image 1
      omega: 0,
      tiltX: 0,
      tiltZ: 0,
      vTiltX: 0,
      vTiltZ: 0,
      mass: playerWeight,
      fallen: false,
      hitFloor: false,
    },
    opponent: {
      id: 'opponent',
      x: 0.14,
      y: DESK_TOP_Y + PEN_RADIUS,
      z: -0.28,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: -0.14,
      omega: 0,
      tiltX: 0,
      tiltZ: 0,
      vTiltX: 0,
      vTiltZ: 0,
      mass: opponentWeight,
      fallen: false,
      hitFloor: false,
    },
  };
}

/** Closest points between two 2D line segments (A1-A2) and (B1-B2) */
function closestPointsOnSegments2D(
  ax1: number, az1: number, ax2: number, az2: number,
  bx1: number, bz1: number, bx2: number, bz2: number
): { px: number; pz: number; qx: number; qz: number; distSq: number } {
  const d1x = ax2 - ax1;
  const d1z = az2 - az1;
  const d2x = bx2 - bx1;
  const d2z = bz2 - bz1;
  const rx = ax1 - bx1;
  const rz = az1 - bz1;
  const a = d1x * d1x + d1z * d1z;
  const e = d2x * d2x + d2z * d2z;
  const f = d2x * rx + d2z * rz;

  let s = 0;
  let t = 0;
  const EPS = 1e-6;

  if (a <= EPS && e <= EPS) {
    s = 0;
    t = 0;
  } else if (a <= EPS) {
    s = 0;
    t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = d1x * rx + d1z * rz;
    if (e <= EPS) {
      t = 0;
      s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = d1x * d2x + d1z * d2z;
      const denom = a * e - b * b;
      if (denom !== 0) {
        s = Math.max(0, Math.min(1, (b * f - c * e) / denom));
      } else {
        s = 0;
      }
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.max(0, Math.min(1, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.max(0, Math.min(1, (b - c) / a));
      }
    }
  }

  const px = ax1 + d1x * s;
  const pz = az1 + d1z * s;
  const qx = bx1 + d2x * t;
  const qz = bz1 + d2z * t;
  const dx = px - qx;
  const dz = pz - qz;
  return { px, pz, qx, qz, distSq: dx * dx + dz * dz };
}

/**
 * Advances both pen bodies by dt seconds using sub-stepping for crisp,
 * tunnel-free collisions on the wooden desk surface.
 * Structured cleanly so Rapier 3D can swap in seamlessly in Phase 3.
 */
export interface PhysicsTuning {
  playerLinearDragScale?: number;
  playerAngularDragScale?: number;
}

export function stepDeskPhysics(
  a: PenBody,
  b: PenBody,
  dt: number,
  tuning?: PhysicsTuning
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    collided: false,
    collisionIntensity: 0,
    collisionX: 0,
    collisionZ: 0,
    playerFell: false,
    opponentFell: false,
  };

  const subSteps = 6;
  const h = Math.min(dt, 0.05) / subSteps;
  const minDist = PEN_RADIUS * 2.02;

  for (let step = 0; step < subSteps; step++) {
    // 1. Integrate motion
    [a, b].forEach((p) => {
      if (!p.fallen) {
        p.x += p.vx * h;
        p.z += p.vz * h;
        p.angle += p.omega * h;

        const linScale = p.id === 'player' ? (tuning?.playerLinearDragScale ?? 1) : 1;
        const angScale = p.id === 'player' ? (tuning?.playerAngularDragScale ?? 1) : 1;

        // Smooth desk Coulomb + viscous friction
        const speed = Math.hypot(p.vx, p.vz);
        if (speed > 0.002) {
          const decel = Math.min(speed, (0.58 + speed * LINEAR_DRAG) * linScale * h);
          const scale = (speed - decel) / speed;
          p.vx *= scale;
          p.vz *= scale;
        } else {
          p.vx = 0;
          p.vz = 0;
        }

        const angSpeed = Math.abs(p.omega);
        if (angSpeed > 0.02) {
          const angDecel = Math.min(angSpeed, (1.4 + angSpeed * ANGULAR_DRAG) * angScale * h);
          p.omega -= Math.sign(p.omega) * angDecel;
        } else {
          p.omega = 0;
        }

        // Check desk boundary drop-off (center-of-mass crossing edge)
        const outsideX = Math.abs(p.x) > HALF_DESK_W + 0.02;
        const outsideZ = Math.abs(p.z) > HALF_DESK_D + 0.02;
        if (outsideX || outsideZ) {
          p.fallen = true;
          p.vTiltX = outsideZ ? Math.sign(p.z) * 5.2 : (Math.random() - 0.5) * 3;
          p.vTiltZ = outsideX ? -Math.sign(p.x) * 5.2 : (Math.random() - 0.5) * 3;
          if (p.id === 'player') events.playerFell = true;
          else events.opponentFell = true;
        }
      } else if (!p.hitFloor) {
        // Gravity fall and tumble off the desk
        p.vy += GRAVITY * h;
        p.x += p.vx * h;
        p.y += p.vy * h;
        p.z += p.vz * h;
        p.angle += p.omega * h;
        p.tiltX += p.vTiltX * h;
        p.tiltZ += p.vTiltZ * h;

        if (p.y <= PEN_RADIUS) {
          p.y = PEN_RADIUS;
          if (Math.abs(p.vy) > 0.8) {
            p.vy = -p.vy * 0.25;
            p.vx *= 0.45;
            p.vz *= 0.45;
            p.vTiltX *= 0.35;
            p.vTiltZ *= 0.35;
          } else {
            p.vy = 0;
            p.vx = 0;
            p.vz = 0;
            p.omega = 0;
            p.tiltX = 0;
            p.tiltZ = 0;
            p.hitFloor = true;
          }
        }
      }
    });

    // 2. Capsule-segment collision between the two pens while both on desk
    if (!a.fallen && !b.fallen) {
      const ca = Math.cos(a.angle);
      const sa = Math.sin(a.angle);
      const cb = Math.cos(b.angle);
      const sb = Math.sin(b.angle);

      // Pen visual mesh aligns along local +X, rotated around Y by angle:
      // worldX = cos(angle)*lx, worldZ = -sin(angle)*lx
      const res = closestPointsOnSegments2D(
        a.x - ca * HALF_LEN, a.z + sa * HALF_LEN,
        a.x + ca * HALF_LEN, a.z - sa * HALF_LEN,
        b.x - cb * HALF_LEN, b.z + sb * HALF_LEN,
        b.x + cb * HALF_LEN, b.z - sb * HALF_LEN
      );

      if (res.distSq < minDist * minDist) {
        const dist = Math.sqrt(res.distSq) || 0.0001;
        let nx = (res.px - res.qx) / dist;
        let nz = (res.pz - res.qz) / dist;
        if (!Number.isFinite(nx) || !Number.isFinite(nz)) {
          nx = 0;
          nz = 1;
        }

        // Positional separation
        const overlap = minDist - dist;
        const invMassA = 1 / a.mass;
        const invMassB = 1 / b.mass;
        const invSum = invMassA + invMassB;
        a.x += nx * overlap * (invMassA / invSum);
        a.z += nz * overlap * (invMassA / invSum);
        b.x -= nx * overlap * (invMassB / invSum);
        b.z -= nz * overlap * (invMassB / invSum);

        // Contact lever arms from each center of mass
        const rax = res.px - a.x;
        const raz = res.pz - a.z;
        const rbx = res.qx - b.x;
        const rbz = res.qz - b.z;

        // Moment of inertia for thin rod around center: I = (1/12) * m * L^2
        const invIA = 12 / (a.mass * PEN_LENGTH * PEN_LENGTH * 0.9);
        const invIB = 12 / (b.mass * PEN_LENGTH * PEN_LENGTH * 0.9);

        // Velocity at contact points (in XZ plane, positive omega rotates +X toward -Z)
        const vax = a.vx + a.omega * raz;
        const vaz = a.vz - a.omega * rax;
        const vbx = b.vx + b.omega * rbz;
        const vbz = b.vz - b.omega * rbx;

        const rvx = vax - vbx;
        const rvz = vaz - vbz;
        const velAlongNormal = rvx * nx + rvz * nz;

        if (velAlongNormal < 0) {
          const raCrossN = -(rax * nz - raz * nx);
          const rbCrossN = -(rbx * nz - rbz * nx);
          const denom =
            invMassA +
            invMassB +
            raCrossN * raCrossN * invIA +
            rbCrossN * rbCrossN * invIB;

          const j = (-(1 + RESTITUTION) * velAlongNormal) / denom;
          const ix = j * nx;
          const iz = j * nz;

          a.vx += ix * invMassA;
          a.vz += iz * invMassA;
          b.vx -= ix * invMassB;
          b.vz -= iz * invMassB;

          a.omega += raCrossN * j * invIA * 0.72;
          b.omega -= rbCrossN * j * invIB * 0.72;

          events.collided = true;
          const impact = Math.abs(velAlongNormal);
          if (impact > events.collisionIntensity) {
            events.collisionIntensity = impact;
            events.collisionX = (res.px + res.qx) * 0.5;
            events.collisionZ = (res.pz + res.qz) * 0.5;
          }
        }
      }
    }
  }

  return events;
}

export function isPenMoving(p: PenBody): boolean {
  if (p.fallen && !p.hitFloor) return true;
  if (p.fallen && p.hitFloor) return false;
  return Math.hypot(p.vx, p.vz) > 0.015 || Math.abs(p.omega) > 0.08;
}
