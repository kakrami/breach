import { weaponFamily } from './game-config.js?v=4.14.109';
// The clocks come from the visible frame (live or replay). No animation state
// accumulates here, so seeking to the same instant yields the same pose.
function ease(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}
export function handTransfer(weapon, progress, side, empty = false, bolt = 0) {
  weapon = weaponFamily(weapon);
  if (side > 0 && weapon === 'battleRifle') return bolt;
  const both = weapon === 'akimbo1887';
  if (side > 0 && !both && !empty) return 0;
  const right = side > 0 && !both;
  const start = right ? 0.66 : 0.02,
    end = right ? 0.99 : weapon === 'battleRifle' ? 0.61 : 0.94;
  const edge = right ? 0.06 : weapon === 'battleRifle' ? 0.09 : 0.1;
  return ease((progress - start) / edge) * ease((end - progress) / edge);
}
export function recoil(age) {
  if (!(age >= 0 && age < 170)) return 0;
  return ease(age / 27) * ease((170 - age) / 143) ** 2;
}

// Reconstruct the eye in model space from the posed spine. The barrel pivots
// at the sight line, so changing elevation moves the stock with the shoulder.
export function placeWeapon(
  b,
  held,
  weapon,
  sightHeight,
  pitch,
  aim,
  carry,
  slide,
  action,
  reload,
  kick,
  stride,
  lift,
) {
  weapon = weaponFamily(weapon);
  const pistol = weapon === 'pistol',
    dual = weapon === 'akimbo1887',
    tube = weapon === 'rpg';
  const eye = b.goal
    .set(0.042, 0.078, -0.115)
    .applyQuaternion(b.head.quaternion)
    .add(b.head.position)
    .multiply(b.body.scale)
    .applyQuaternion(b.body.quaternion)
    .add(b.body.position)
    .add(b.hips.position);
  const up = Math.cos(pitch),
    raise = Math.sin(pitch);
  const distance = pistol ? 0.415 : 0.215;
  const sight = sightHeight * held.scale.y;
  const ready = 1 - aim;
  const sway = carry * stride;
  const x = (tube ? 0.195 : 0.105) + 0.031 * sway;
  const y = eye.y - 0.3 - 0.074 * carry - 0.036 * slide + lift * 0.33;
  const z = eye.z - (pistol ? 0.37 : 0.23) + 0.044 * carry;
  const drop = action + 0.094 * reload;
  const angle = pitch - (0.023 + 0.38 * carry - 0.06 * sway) * ready + 0.065 * kick + 0.18 * reload;
  if (dual) {
    held.position.set(0, y + 0.15 * aim - drop, z - 0.205);
    held.rotation.set(angle + 0.08, 0, -0.09 * reload);
    return;
  }
  held.position.set(
    x + (eye.x + (tube ? 0.05 : 0) - x) * aim - 0.046 * reload,
    y + (eye.y + distance * raise - sight * up - y) * aim + 0.12 * (tube ? ready : 0) - drop + 0.009 * kick,
    z + (eye.z - distance * up - sight * raise - z) * aim + 0.034 * kick - 0.037 * reload,
  );
  held.rotation.set(
    angle,
    (0.015 + 0.49 * carry + 0.095 * sway) * ready + 0.16 * reload,
    -0.07 * ready - 0.27 * carry - 0.38 * reload - action + 0.053 * kick,
    'YXZ',
  );
}

// Keep the magazine well in view as the support hand moves. The reseat
// impulse lands when poseWeaponModel finishes inserting the magazine.
const atRest = Object.freeze({ turn: 0, yaw: 0, x: 0, drop: 0, z: 0, roll: 0 });
export function reloadPose(weapon, p) {
  weapon = weaponFamily(weapon);
  if (!(p > 0 && p < 1)) return atRest;
  const mag = ['assault', 'ump', 'machineGun', 'semiShotgun', 'sniper', 'pistol'].includes(weapon);
  if (!mag) {
    const turn = Math.sin(Math.PI * p);
    return { turn, yaw: 0, x: 0, drop: 0.19 * turn, z: 0.08 * turn, roll: 0.48 * turn };
  }
  const raise = ease(p / 0.23) * ease((1 - p) / 0.225);
  const seat = ease((p - 0.7) / 0.06) * ease((0.87 - p) / 0.11);
  const pull = ease((p - 0.13) / 0.19) * ease((0.76 - p) / 0.23);
  const heavy = weapon === 'machineGun' || weapon === 'sniper';
  return {
    turn: 0.22 * raise + 0.14 * seat,
    yaw: (weapon === 'pistol' ? 0.18 : 0.32) * raise,
    x: -0.072 * raise + 0.018 * pull,
    drop: -(heavy ? 0.106 : 0.119) * raise - 0.023 * seat + 0.019 * pull,
    z: -0.266 * raise + 0.034 * pull,
    roll: (heavy ? 0.82 : 1.03) * raise + 0.057 * pull - 0.052 * seat,
  };
}
