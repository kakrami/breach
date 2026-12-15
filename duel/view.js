import * as T from '../vendor/three.module.min.js?v=4.0.0';
import { stage, boxes } from './world.js?v=4.0.0';
import { createOperator, createHands, poseOperator } from './art/operator.js?v=4.0.0';
import { STEP } from '../duel/motion.js?v=4.0.0';
import { advanceDrive, handOffset, pulseMotion } from './art/locomotion.js?v=4.0.0';

import { contacts } from './contacts.js?v=4.0.0';
import { resolution } from './resolution.js?v=4.0.0';
import { EYE, floorAt, lineOfSight } from '../duel/arena.js?v=4.0.0';

const ink = 0x192936,
  cream = 0xdbe6df;
const cyan = 0x47eeef,
  orange = 0xff7740;
function emitter() {
  const accent = 0xffffff;
  const obj = new T.Group(),
    solid = [],
    detail = [];
  solid.push([ink, 0, 0, -0.14, 0.118, 0.14, 0.45]);
  solid.push([cream, 0, 0.024, -0.215, 0.138, 0.084, 0.27]);
  solid.push([0x3f5664, 0, 0.05, -0.02, 0.125, 0.08, 0.15]);
  for (const s of [-1, 1]) {
    detail.push([accent, 0.069 * s, 0.013, -0.21, 0.008, 0.017, 0.19]);
    solid.push([ink, 0.048 * s, 0.111, -0.07, 0.014, 0.066, 0.03]);
  }
  solid.push([ink, 0, 0.145, -0.07, 0.107, 0.012, 0.03]);
  detail.push([accent, 0, 0.109, -0.071, 0.009, 0.009, 0.01]);
  for (let i = 0; i < 4; i++) solid.push([ink, 0, 0.07, -0.17 - 0.04 * i, 0.075, 0.012, 0.021]);
  detail.push([accent, 0, 0.049, 0.061, 0.072, 0.021, 0.009]);
  solid.push([ink, 0, 0, -0.39, 0.139, 0.155, 0.08]);
  const flash = boxes([[accent, 0, 0, -0.46, 0.11, 0.11, 0.082]], false);
  const trim = boxes(detail, false);
  flash.material = trim.material;
  obj.add(boxes(solid), trim, flash);
  obj.userData.tint = trim.material.color;
  obj.userData.flash = flash;
  for (const s of [-1, 1]) {
    const anchor = new T.Object3D();
    anchor.position.set(s * 0.054, -0.07, s < 0 ? -0.23 : 0.008);
    obj.add(anchor);
    obj.userData[s < 0 ? 'fpLeftGrip' : 'fpRightGrip'] = anchor;
  }
  return obj;
}
export function createView(canvas, marker) {
  const markerPos = new T.Vector3();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.autoClear = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(70, 1, 0.045, 140);
  stage(scene);
  const drawContacts = contacts(scene);
  const hands = new T.Scene(),
    viewCam = new T.PerspectiveCamera(56, 1, 0.02, 4);
  hands.add(new T.HemisphereLight(0xfffaff, 0xc4d6ec, 2));
  const key = new T.DirectionalLight(0xffffff, 1.7);
  key.position.set(-1, 2, 1);
  hands.add(key);
  const item = emitter();
  hands.add(item);
  for (const s of [-1, 1]) {
    const { arm, glove } = createHands(T, s);
    item.add(arm, glove);
    const x = s > 0 ? 0.062 : -0.076,
      z = s > 0 ? 0.034 : -0.28;
    glove.position.set(x, -0.027, z);
    glove.rotation.x = -1.38;
    const wrist = glove.position.clone().add(new T.Vector3(0, -0.025, 0.038));
    const elbow = new T.Vector3(s < 0 ? -0.51 : 0.32, -0.245, 0.12);
    const axis = wrist.clone().sub(elbow);
    arm.scale.y = axis.length();
    arm.position.lerpVectors(wrist, elbow, 0.5);
    arm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
  }
  const model = new T.Group();
  scene.add(model);
  const uniform = { base: 0xbe4b29, dark: 0x2b3540, light: 0xf5c492, pattern: 'oxide' };
  const homeKit = { base: 0x168da9, dark: 0x192c40, light: 0xa3f4ff, pattern: 'lagoon' };
  const rig = createOperator(T, model, uniform, false);
  const remote = emitter();
  model.add(remote);
  const actor = { model, rig, pulse: remote };
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.49, 24),
    new T.MeshBasicMaterial({ color: 0x0b1922, transparent: true, opacity: 0.4 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  let scale, ratio, viewHeight, ceiling;
  // Resizing an active WebGL canvas can block on unfinished GPU work. Keep its
  // allocation fixed between resizes and draw into a top-left subrectangle.
  function setResolution(next) {
    ratio = next;
    const width = Math.max(1, Math.floor(innerWidth * ratio));
    viewHeight = Math.max(1, Math.floor(innerHeight * ratio));
    const y = canvas.height - viewHeight;
    renderer.setViewport(0, y, width, viewHeight);
    renderer.setScissor(0, y, width, viewHeight);
    renderer.setScissorTest(width !== canvas.width || y !== 0);
    canvas.style.width = (100 * canvas.width) / width + '%';
    canvas.style.height = (100 * canvas.height) / viewHeight + '%';
  }
  function resize() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight);
    scale = resolution(Math.min(devicePixelRatio || 1, 1.65, Math.sqrt(1700000 / (w * h))), Math.min(w, h));
    ceiling = scale(0);
    viewCam.fov = w < h ? 68 : 56;
    renderer.setSize(Math.max(1, Math.floor(w * ceiling)), Math.max(1, Math.floor(h * ceiling)), false);
    setResolution(ceiling);
    for (const cam of [camera, viewCam]) {
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
  }
  resize();
  window.addEventListener('resize', resize);
  let drive,
    local,
    lastSeq,
    lastStream,
    lastOpponent,
    wasReplay = false;
  let impactStart;
  return function draw(now, dt, session, replay, input, feedback) {
    const s = session?.state,
      me = s?.players[session.id],
      p = replay?.from ?? session?.predict.camera();
    const opponent = s?.players[1 - session.id];
    const changed = wasReplay !== !!replay || lastOpponent !== opponent?.stream || lastStream !== me?.stream;
    if (changed) {
      drive = local = null;
      lastSeq = undefined;
      lastStream = me?.stream;
      lastOpponent = opponent?.stream;
      wasReplay = !!replay;
    }
    const playing = !!replay || (s && s.phase !== 'waiting' && s.phase !== 'ended');
    if (!playing && ratio !== ceiling) setResolution(ceiling);
    if (playing && !replay && !document.hidden) {
      const next = scale(dt);
      if (next !== ratio) setResolution(next);
    }
    const q = playing
      ? (replay?.to ?? session.opponent(now))
      : { x: 0, y: 0, z: 0, yaw: Math.PI - 0.45, pitch: 0.025, grounded: true };
    // Use the existing lightweight skin for distant silhouettes. Different
    // entry and exit thresholds avoid toggling detail at a single distance.
    // The replay shows the local player from the scorer's perspective.
    // Narrow the lens for distant contacts without moving either recorded pose.
    if (!replay?.impact) impactStart = undefined;
    else impactStart ??= now;
    const range = playing ? Math.hypot(p.x - q.x, p.z - q.z) : 0;
    const focus = replay ? Math.min(1, replay.progress) * Math.min(1, Math.max(0, (range - 4) / 9)) : 0;
    const fov = (innerWidth < innerHeight ? 89 : 69) - focus * focus * (3 - 2 * focus) * 21;
    const projectedHeight = playing
      ? (viewHeight * 0.95) / (Math.tan((fov * Math.PI) / 360) * range)
      : Infinity;
    const showLocal = !!replay || (s?.phase === 'ended' && s.winner === session.id);
    item.userData.tint.setHex(replay ? orange : cyan);
    remote.userData.tint.setHex(showLocal ? cyan : orange);
    rig.uniform(showLocal ? homeKit : uniform, false, projectedHeight < (rig.far ? 64 : 48));
    const flashHit = playing && !replay ? Math.max(0, (feedback.hitUntil - now) / 150) : 0;
    rig.material.emissive.setHex(playing && !replay && opponent.protected ? 0x146681 : 0xff8b39);
    rig.material.emissiveIntensity =
      playing && !replay && opponent.protected ? 0.65 : flashHit * flashHit * 0.7;
    model.position.set(q.x, q.y, q.z);
    model.rotation.y = q.yaw;
    model.visible = shadow.visible = !!replay || !playing || !!opponent.hp;
    shadow.position.set(q.x, Math.min(q.y, floorAt(q.x, q.z)) + 0.012, q.z);
    if (!drive || !replay?.impact || impactStart === now)
      drive = advanceDrive(drive, q, q.yaw, dt, !q.grounded, 0, 0);
    const remoteAge = playing && !replay ? now - feedback.remotePulseAt : Infinity;
    poseOperator(actor, impactStart ?? now, {
      crouch: 0,
      slide: 0,
      run: drive.pace * drive.weight * Math.max(0, drive.forward) * (1 - drive.air),
      speed: drive.weight,
      phase: 0,
      action: -0.038 * pulseMotion(remoteAge),
      air: !q.grounded,
      special: false,
      pitch: q.pitch,
      zombie: false,
      dead: false,
      weapon: 'pulse',
      aim: !!playing,
      drive,
    });
    remote.userData.flash.visible = remoteAge >= 0 && remoteAge < 65;
    drawContacts(feedback.contacts, now, changed || !playing || !!replay || !!session?.status);
    const previousFov = camera.fov;
    if (playing) {
      camera.fov = fov;
      camera.position.set(p.x, p.y + EYE, p.z);
      // Camera rotation can refresh between simulation ticks. Replays always use the saved view.
      const look = !replay && me.hp && !session.status ? input : p;
      camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
    } else {
      const portrait = innerWidth / innerHeight < 1.12;
      camera.fov = portrait ? 43 : 36;
      camera.position.set(0.08, 1.28, portrait ? 3.25 : 2.8);
      camera.rotation.set(portrait ? -0.148 : -0.056, portrait ? 0.035 : 0.25, 0, 'YXZ');
    }
    if (previousFov !== camera.fov) camera.updateProjectionMatrix();
    // The solid scene background clears color and depth in the world pass.
    renderer.render(scene, camera);
    // Only mark a visible player. The projection uses this frame's drawn
    // camera, including the recorded replay position and lens.
    let visible = false;
    if (playing && (replay || (opponent.hp && me.hp)) && lineOfSight(p, q)) {
      markerPos.set(q.x, q.y + 2.01, q.z).project(camera);
      visible =
        markerPos.z >= -1 && markerPos.z <= 1 && Math.abs(markerPos.x) < 0.96 && Math.abs(markerPos.y) < 0.94;
      if (visible) {
        const x = Math.round(((1 + markerPos.x) * innerWidth) / 2);
        const y = Math.round(((1 - markerPos.y) * innerHeight) / 2);
        marker.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      }
    }
    marker.hidden = !visible;
    if (playing && (me.hp || replay)) {
      // Advance once per predicted movement sample. Extra display frames
      // should not be interpreted as a stop between two steps.
      const seq = session.predict.seq + session.predict.idle;
      if (!local || (replay ? !replay.impact : lastSeq !== seq)) {
        const elapsed = replay ? dt : (seq - (lastSeq ?? seq - 1)) * STEP;
        local = advanceDrive(local, p, p.yaw, elapsed, !p.grounded, 0, 0);
        lastSeq = seq;
      }
      const offset = handOffset(local);
      const age = replay ? now - (impactStart ?? Infinity) : now - feedback.localPulseAt;
      const pulse = pulseMotion(age);
      const rest = (1 - local.weight) * (1 - local.air);
      const breath = Math.sin((impactStart ?? now) * 0.0028) * 0.0026 * rest;
      item.position.set(
        Math.min(0.21, viewCam.aspect * 0.22) + offset.x,
        (viewCam.aspect < 1 ? -0.306 : -0.222) + offset.y + breath + 0.009 * pulse,
        -0.54 + pulse * 0.045,
      );
      item.rotation.set(0.035 + offset.pitch + 0.065 * pulse, 0.14, -0.042 + offset.roll - 0.02 * pulse);
      item.userData.flash.visible = age >= 0 && age < 55;
      renderer.clearDepth();
      renderer.render(hands, viewCam);
    }
  };
}
