import {soccerBallModel} from '../soccer-model.js?v=4.14.105';
import { baseGameplayQuality } from './adaptive-quality.js?v=4.14.105';
import {
  resolveWeaponRules,
  WEAPON_ORDER,
  weaponFamily,
  WEAPON_SPECS,
  normalizeWeaponAttachments,
  EQUIPMENT_SPECS,
  modGravity,
  TACTICAL_GRAVITY,
  equipmentCollisionRadius,
  SMOKE_GROW_MS,
  SMOKE_START_SCALE,
} from '../game-config.js?v=4.14.105';
import { dressLight } from '../lighting.js?v=4.14.105';
export function installEffectsSystem({
  replaysSystem,
  widgetsSystem,
  graphicsSystem,
  rulesSystem,
  identitySystem,
  settingsSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  feedbackSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  effectsSystem,
  controllerSystem,
  modelsSystem,
  scenerySystem,
  avatarsSystem,
  reticleSystem,
}) {
  let liveTransientRoots,
    sharedSmokeTexture,
    lastSmokeVisibilityAt,
    launcherTargetScratch,
    launcherDirectionScratch,
    launcherUpScratch;
  effectsSystem.bullets = new Map();
  effectsSystem.throwables = new Map();
  effectsSystem.surfaceAt = undefined;
  effectsSystem.liveEffects = undefined;
  effectsSystem.replayEffects = undefined;
  effectsSystem.sceneLight = undefined;
  effectsSystem.killstreakFx = [];
  effectsSystem.solarBurnFx = [];
  effectsSystem.solarEnvironmentBaseline = null;
  effectsSystem.smokeClouds = new Map();
  effectsSystem.rocketTrailPuffs = [];
  liveTransientRoots = new Map();
  sharedSmokeTexture = null;
  lastSmokeVisibilityAt = 0;
  launcherTargetScratch = null;
  launcherDirectionScratch = null;
  launcherUpScratch = null;
  function pruneLiveTransientRoots() {
    for (const [root] of liveTransientRoots) if (!root?.parent) liveTransientRoots.delete(root);
  }
  function addLiveTransient(root, kind = 'fx') {
    if (!root) return root;
    graphicsSystem.scene?.add(root);
    liveTransientRoots.set(root, {
      kind,
      restoreVisible: null,
    });
    if (replaysSystem.replayPlayback) {
      const meta = liveTransientRoots.get(root);
      meta.restoreVisible = !!root.visible;
      root.visible = false;
    }
    if (liveTransientRoots.size > 160) pruneLiveTransientRoots();
    return root;
  }
  function removeLiveTransient(root) {
    if (!root) return;
    liveTransientRoots.delete(root);
    try {
      root.parent?.remove(root);
    } catch {
      try {
        graphicsSystem.scene?.remove(root);
      } catch {}
    }
  }
  function suppressLiveTransientPresentation() {
    pruneLiveTransientRoots();
    for (const [root, meta] of liveTransientRoots) {
      if (meta.restoreVisible === null) meta.restoreVisible = !!root.visible;
      root.visible = false;
    }
  }
  function restoreLiveTransientPresentation() {
    for (const [root, meta] of [...liveTransientRoots]) {
      if (!root?.parent) {
        liveTransientRoots.delete(root);
        continue;
      }
      if (meta.restoreVisible !== null) {
        root.visible = !!meta.restoreVisible;
        meta.restoreVisible = null;
      }
    }
  }
  function remoteAttachmentsForWeapon(r, weapon) {
    return weapon === r.primaryWeapon
      ? normalizeWeaponAttachments(weapon, r.primaryAttachments)
      : weapon === r.secondaryWeapon
        ? normalizeWeaponAttachments(weapon, r.secondaryAttachments)
        : normalizeWeaponAttachments(weapon, {});
  }
  function ensureRemoteWeapon(r, weapon) {
    if (r.weaponViews[weapon] || !WEAPON_SPECS[weapon]) return;
    const view = modelsSystem.buildArsenalWeapon(weapon, 0.6),
      old = r[weapon];
    r.weaponViews[weapon] = view;
    r.model.remove(old);
    if (weapon === 'akimbo1887') {
      const left = modelsSystem.buildArsenalWeapon(weapon, 0.6);
      r.weaponViews.akimboLeft = left;
      r.akimboLeft = left.group;
      r.akimboRight = view.group;
      r.akimbo1887 = new graphicsSystem.THREE.Group();
      r.akimboLeft.position.set(-0.30, 0, 0);
      r.akimboRight.position.set(0.30, 0, 0);
      r.akimbo1887.add(r.akimboLeft, r.akimboRight);
      r.model.add(r.akimbo1887);
    } else {
      r[weapon] = view.group;
      r.model.add(view.group);
      if (weaponFamily(weapon) === 'battleRifle') r.battleRifleView = view;
    }
    r[weapon].traverse((node) => {
      if (node.material?.isMeshStandardMaterial && !node.material.transparent)
        dressLight(node.material, r.rig.sun);
    });
  }
  function syncRemoteWeapon(r) {
    if (!r) return;
    ensureRemoteWeapon(r, r.weapon);
    for (const name of WEAPON_ORDER) {
      if (!r[name]) continue;
      r[name].visible = !r.zombie && r.weapon === name;
      const attachments = remoteAttachmentsForWeapon(r, name);
      if (name === 'akimbo1887') {
        for (const gun of [r.akimboLeft, r.akimboRight])
          if (gun) modelsSystem.syncWeaponAttachmentVisuals(gun, name, attachments);
      } else modelsSystem.syncWeaponAttachmentVisuals(r[name], name, attachments);
    }
  }
  function tracerMaterial(color) {
    return new graphicsSystem.THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
  }
  function localMuzzleObject(weapon, hand = 'right') {
    if(weapon==='soccerBall')return null;
    if (weapon === 'akimbo1887')
      return hand === 'left' ? graphicsSystem.akimboLeftFlash : graphicsSystem.akimboRightFlash;
    return graphicsSystem.weaponViews?.[weapon]?.flash || graphicsSystem.pistolFlash;
  }
  function tracerHash(id) {
    let h = 0;
    for (const ch of String(id || '')) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    return h;
  }
  function shotPacketPrimary(m) {
    return m.primaryShot === true || (m.primaryShot == null && m.consumeAmmo !== false);
  }
  function shouldShowTracer(m) {
    if (['battleRifle', 'sniper', 'pistol', 'grenadeLauncher', 'rpg'].includes(m.weapon)) return true;
    if (weaponFamily(m.weapon) === 'shotgun' || weaponFamily(m.weapon) === 'semiShotgun' || m.weapon === 'akimbo1887')
      return shotPacketPrimary(m);
    return tracerHash(m.id) % 2 === 0;
  }
  function createTracer(m) {
    if (!shouldShowTracer(m) || ['grenadeLauncher', 'rpg'].includes(m.weapon)) return null;
    const velocity = new graphicsSystem.THREE.Vector3(Number(m.vx) || 0, Number(m.vy) || 0, Number(m.vz) || 0),
      speed = Math.max(0.01, velocity.length()),
      dir = velocity.clone().multiplyScalar(1 / speed),
      serverStart = new graphicsSystem.THREE.Vector3(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0),
      start = serverStart.clone();
    if (m.ownerId === identitySystem.clientId) {
      const muzzle = localMuzzleObject(m.weapon, m.hand || 'right');
      if (muzzle) {
        graphicsSystem.camera.updateMatrixWorld(true);
        muzzle.getWorldPosition(start);
      }
    }
    let visualDir = dir.clone();
    if (m.ownerId === identitySystem.clientId) {
      const converge = serverStart.clone().addScaledVector(dir, 9);
      visualDir = converge.sub(start).normalize();
    }
    const geometry = new graphicsSystem.THREE.BufferGeometry(),
      positions = new Float32Array(6);
    geometry.setAttribute('position', new graphicsSystem.THREE.BufferAttribute(positions, 3));
    const color =
        weaponFamily(m.weapon) === 'sniper'
          ? 0xb8efff
          : weaponFamily(m.weapon) === 'shotgun' || weaponFamily(m.weapon) === 'semiShotgun' || m.weapon === 'akimbo1887'
            ? 0xffc482
            : weaponFamily(m.weapon) === 'assault' || weaponFamily(m.weapon) === 'ump' || weaponFamily(m.weapon) === 'machineGun'
              ? 0xffdc96
              : 0xffedbd,
      line = new graphicsSystem.THREE.Line(geometry, tracerMaterial(color));
    line.frustumCulled = false;
    addLiveTransient(line, 'tracer');
    const gravity = Math.max(0, Number(m.gravity) || 0);
    return {
      type: 'tracer',
      mesh: line,
      geometry,
      start,
      dir: visualDir,
      speed,
      gravity,
      born: performance.now() - Math.min(500, Math.max(0, Number(m.visualAgeMs) || 0)),
      lifeMs:
        weaponFamily(m.weapon) === 'sniper'
          ? 125
          : weaponFamily(m.weapon) === 'pistol'
            ? 105
            : weaponFamily(m.weapon) === 'shotgun' || weaponFamily(m.weapon) === 'semiShotgun' || m.weapon === 'akimbo1887'
              ? 62
              : 92,
      length:
        weaponFamily(m.weapon) === 'sniper'
          ? 2.8
          : weaponFamily(m.weapon) === 'assault' || weaponFamily(m.weapon) === 'ump' || weaponFamily(m.weapon) === 'machineGun'
            ? 1.55
            : weaponFamily(m.weapon) === 'pistol'
              ? 0.95
              : 0.75,
    };
  }
  function getSharedSmokeTexture() {
    if (sharedSmokeTexture || !graphicsSystem.THREE) return sharedSmokeTexture;
    const q = widgetsSystem.tree.createElement('canvas');
    q.width = 96;
    q.height = 96;
    const c = q.getContext('2d'),
      g = c.createRadialGradient(48, 48, 3, 48, 48, 47);
    g.addColorStop(0, 'rgba(255,255,255,.98)');
    g.addColorStop(0.34, 'rgba(255,255,255,.92)');
    g.addColorStop(0.66, 'rgba(235,235,235,.58)');
    g.addColorStop(0.86, 'rgba(210,210,210,.20)');
    g.addColorStop(1, 'rgba(190,190,190,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
    sharedSmokeTexture = new graphicsSystem.THREE.CanvasTexture(q);
    sharedSmokeTexture.userData.preserveTransient = true;
    sharedSmokeTexture.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    sharedSmokeTexture.minFilter = graphicsSystem.THREE.LinearFilter;
    sharedSmokeTexture.magFilter = graphicsSystem.THREE.LinearFilter;
    return sharedSmokeTexture;
  }
  function spawnRocketTrailPuff(position, velocity) {
    if (!graphicsSystem.scene || !graphicsSystem.THREE) return;
    const speed = Math.max(0.01, velocity.length()),
      dir = velocity.clone().multiplyScalar(1 / speed),
      mat = new graphicsSystem.THREE.SpriteMaterial({
        map: getSharedSmokeTexture(),
        color: 0xb8b8b4,
        transparent: true,
        opacity: 0.56,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      }),
      sprite = new graphicsSystem.THREE.Sprite(mat);
    sprite.position.copy(position).addScaledVector(dir, -0.28);
    const startScale = 0.3 + Math.random() * 0.1;
    sprite.scale.set(startScale, startScale, 1);
    addLiveTransient(sprite, 'rocket-puff');
    effectsSystem.rocketTrailPuffs.push({
      sprite,
      age: 0,
      life: 0.72 + Math.random() * 0.18,
      startScale,
      driftX: (Math.random() - 0.5) * 0.12,
      driftY: 0.08 + Math.random() * 0.08,
      driftZ: (Math.random() - 0.5) * 0.12,
    });
    const cap =
      baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch || identitySystem.performanceConsole) === 'low'
        ? 16
        : baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch || identitySystem.performanceConsole) === 'medium'
          ? 24
          : 34;
    while (effectsSystem.rocketTrailPuffs.length > cap) {
      const old = effectsSystem.rocketTrailPuffs.shift();
      removeLiveTransient(old.sprite);
      disposeObject3D(old.sprite);
    }
  }
  function updateRocketTrailPuffs(dt) {
    for (let i = effectsSystem.rocketTrailPuffs.length - 1; i >= 0; i--) {
      const p = effectsSystem.rocketTrailPuffs[i];
      p.age += dt;
      const q = Math.min(1, p.age / p.life),
        scale = p.startScale * (1 + q * 3.0);
      p.sprite.scale.set(scale, scale, 1);
      p.sprite.material.opacity = 0.56 * Math.pow(1 - q, 1.25);
      p.sprite.position.x += p.driftX * dt;
      p.sprite.position.y += p.driftY * dt;
      p.sprite.position.z += p.driftZ * dt;
      if (q >= 1) {
        effectsSystem.rocketTrailPuffs.splice(i, 1);
        removeLiveTransient(p.sprite);
        disposeObject3D(p.sprite);
      }
    }
  }
  function clearRocketTrailPuffs() {
    const pending = effectsSystem.rocketTrailPuffs.splice(0);
    for (const p of pending) {
      removeLiveTransient(p.sprite);
      disposeObject3D(p.sprite);
    }
  }
  function createLauncherProjectile(m) {
    if (!graphicsSystem.scene || !graphicsSystem.THREE) return null;
    const weapon = m.weapon === 'soccerBall' ? 'soccerBall' : m.weapon === 'rpg' ? 'rpg' : 'grenadeLauncher',
      root = new graphicsSystem.THREE.Group(),
      bodyColor = weapon === 'grenadeLauncher' ? 0x536140 : 0x50534d,
      bandColor = weapon === 'grenadeLauncher' ? 0xc5aa62 : 0x8a8d87;
    // Launcher rounds are intentionally oversized in first/third person so the
    // player can read their arc and impact point, like an arcade/CoD-style 40 mm
    // grenade rather than a thin rifle tracer.
    if(weapon==='soccerBall')root.add(soccerBallModel(graphicsSystem.THREE));
    else if (weapon === 'grenadeLauncher') {
      const body = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.115, 0.125, 0.34, 12),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: bodyColor,
        }),
      );
      root.add(body);
      const nose = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.SphereGeometry(0.118, 10, 7),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0x626f4f,
        }),
      );
      nose.scale.y = 0.75;
      nose.position.y = 0.2;
      root.add(nose);
      const band = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.132, 0.132, 0.055, 12),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: bandColor,
        }),
      );
      band.position.y = -0.07;
      root.add(band);
    } else {
      const body = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.075, 0.09, 0.48, 12),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: bodyColor,
        }),
      );
      root.add(body);
      const nose = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.ConeGeometry(0.09, 0.22, 12),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0x6d716b,
        }),
      );
      nose.position.y = 0.35;
      root.add(nose);
      const tail = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.11, 0.075, 0.12, 10),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0x343733,
        }),
      );
      tail.position.y = -0.3;
      root.add(tail);
    }
    const serverPos = new graphicsSystem.THREE.Vector3(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0),
      velocity = new graphicsSystem.THREE.Vector3(Number(m.vx) || 0, Number(m.vy) || 0, Number(m.vz) || 0),
      visualStart = serverPos.clone();
    if (m.ownerId === identitySystem.clientId && weapon!=='soccerBall') {
      const muzzle = localMuzzleObject(weapon);
      if (muzzle) {
        graphicsSystem.camera.updateMatrixWorld(true);
        muzzle.getWorldPosition(visualStart);
      }
    }
    root.position.copy(visualStart);
    addLiveTransient(root, 'launcher');
    return {
      type: 'launcher',
      weapon,
      mesh: root,
      root,
      snapshotPos: serverPos,
      snapshotVel: velocity,
      snapshotAt: Number(m.at) || matchSystem.serverNow(),
      gravity: Math.max(0, Number(m.gravity) || 0),
      born: performance.now(),
      lifeMs: Math.max(900, Number(m.lifetimeMs) || 3000),
      visualVelocity: velocity.clone(),
      lastTrailAt: 0,
    };
  }
  function updateLauncherProjectileState(m) {
    const b = effectsSystem.bullets.get(m?.id);
    if (!b || b.type !== 'launcher') return;
    const at = Number(m.at) || matchSystem.serverNow();
    if (at + 2 < b.snapshotAt) return;
    if(b.weapon==='soccerBall'&&!b.curved&&!replaysSystem.replayPlayback){
      const v=b.snapshotVel;
      const angle=Math.abs(Math.atan2(v.x*m.vz-v.z*m.vx,v.x*m.vx+v.z*m.vz));
      if(angle>.035){
        b.curved=true;
        b.whistle=soundSystem.playSpatialCue('curve',m.x,m.y,m.z,42,.58);
      }
    }
    b.snapshotPos.set(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0);
    b.snapshotVel.set(Number(m.vx) || 0, Number(m.vy) || 0, Number(m.vz) || 0);
    b.snapshotAt = at;
    b.gravity = Math.max(0, Number(m.gravity) || b.gravity || 0);
  }
  function handleShot(m) {
    if (!m?.id) return;
    if (shotPacketPrimary(m)) replaysSystem.recordReplayShot(m);
    if (effectsSystem.bullets.has(m.id)) return;
    const packetAge = Number.isFinite(Number(m.at)) ? Math.max(0, matchSystem.serverNow() - Number(m.at)) : 0;
    if (packetAge > 520) return;
    // Backdate tracer animation by packet age so network latency does not make a
    // server-authoritative projectile appear to start traveling only after it
    // reaches this client.
    const visualPacket =
      packetAge > 0
        ? {
            ...m,
            visualAgeMs: packetAge,
          }
        : m;
    const projectile = ['grenadeLauncher', 'rpg','soccerBall'].includes(m.weapon)
      ? createLauncherProjectile(visualPacket)
      : createTracer(visualPacket);
    if (projectile) {
      projectile.remoteShot=m.ownerId!==identitySystem.clientId;
      effectsSystem.bullets.set(m.id, projectile);
      if(m.weapon==='soccerBall'&&!replaysSystem.replayPlayback)
        soundSystem.playSpatialCue('soccer_flight',m.x,m.y,m.z,24,.55);
    }
    if (m.ownerId === identitySystem.clientId) {
      // Local sound, muzzle flash, ammo presentation and weapon kick were already
      // predicted on the trigger frame. The server echo is only authoritative
      // projectile/reconciliation data; replaying feedback here caused the
      // noticeable round-trip-time firing delay.
    } else if (shotPacketPrimary(m) && !replaysSystem.replayPlayback) {
      const r = actorsSystem.remotes.get(m.ownerId);
      if (r) {
        const shotNow = performance.now();
        r.shotAt = shotNow;
        if (!r.godMode) {
          if (Number.isFinite(r.ammo[m.weapon])) r.ammo[m.weapon] = Math.max(0, r.ammo[m.weapon] - 1);
          else if (m.weapon === 'rpg' || m.weapon === 'grenadeLauncher') r.ammo[m.weapon] = 0;
        }
        if (weaponFamily(m.weapon) === 'battleRifle') {
          r.battleRifleCycleStartedAt = shotNow;
          r.battleRifleCycleDuration = resolveWeaponRules(
            rulesSystem.worldSettings,
            m.weapon,
            remoteAttachmentsForWeapon(r, m.weapon),
          ).cooldownMs;
        }
        if (m.weapon === 'akimbo1887' && r.akimboCycleStartedAt)
          r.akimboCycleStartedAt[m.hand === 'left' ? 'left' : 'right'] = shotNow;
        if (!m.suppressed) r.revealedUntil = shotNow + 1500;
        {
          const v = soundSystem.weaponShotVariation(m.weapon),
            mods = remoteAttachmentsForWeapon(r, m.weapon),
            tone = soundSystem.attachmentShotTone(m.weapon, mods),
            soundScale = m.suppressed ? 0.9 : 1;
          soundSystem.playSpatialCue(
            reticleSystem.weaponShotSoundId(m.weapon, !!m.suppressed),
            m.x,
            m.y,
            m.z,
            soundSystem.weaponAudibleDistance(m.weapon, !!m.suppressed),
            0.95 * v.volume * soundScale * tone.volume,
            {
              playbackRate: v.playbackRate * (m.suppressed ? 0.99 : 1) * tone.rate,
              priority: 1,
            },
          );
        }
      }
    }
  }
  function removeBullet(id) {
    const b = effectsSystem.bullets.get(id);
    if (!b) return;
    b.whistle?.stop();effectsSystem.bullets.delete(id);
    const root = b.root || b.mesh;
    removeLiveTransient(root);
    if (b.type === 'launcher') disposeObject3D(root);
    else {
      try {
        b.geometry?.dispose?.();
      } catch {}
      disposeMaterialResources(b.mesh?.material);
    }
  }
  function clearBullets() {
    for (const id of [...effectsSystem.bullets.keys()]) removeBullet(id);
  }
  function updateBullets(dt = 1 / 60) {
    const now = performance.now(),
      srv = matchSystem.serverNow();
    if (!launcherTargetScratch && graphicsSystem.THREE) {
      launcherTargetScratch = new graphicsSystem.THREE.Vector3();
      launcherDirectionScratch = new graphicsSystem.THREE.Vector3();
      launcherUpScratch = new graphicsSystem.THREE.Vector3(0, 1, 0);
    }
    const trailInterval =
      baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch || identitySystem.performanceConsole) === 'low'
        ? 72
        : baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch) === 'medium'
          ? 56
          : 42;
    for (const [id, b] of effectsSystem.bullets) {
      const age = now - b.born;
      if (age > b.lifeMs + 250) {
        removeBullet(id);
        continue;
      }
      if (b.type === 'launcher') {
        const predictionAge = Math.max(0, Math.min(0.12, (srv - b.snapshotAt) / 1000)),
          target = launcherTargetScratch.copy(b.snapshotPos).addScaledVector(b.snapshotVel, predictionAge);
        target.y -= 0.5 * b.gravity * predictionAge * predictionAge;
        const error = b.root.position.distanceTo(target),
          blend = error > 1.5 ? 1 : 1 - Math.exp(-Math.max(0.001, dt) * 28);
        b.root.position.lerp(target, blend);
        b.visualVelocity.copy(b.snapshotVel);
        b.visualVelocity.y -= b.gravity * predictionAge;
        if(b.weapon==='soccerBall'){b.root.rotation.x-=dt*12;b.root.rotation.y+=dt*5;}
        else if (b.visualVelocity.lengthSq() > 0.0001)
          b.root.quaternion.setFromUnitVectors(
            launcherUpScratch,
            launcherDirectionScratch.copy(b.visualVelocity).normalize(),
          );
        if (b.weapon === 'rpg' && now - b.lastTrailAt >= trailInterval) {
          b.lastTrailAt = now;
          spawnRocketTrailPuff(b.root.position, b.visualVelocity);
        }
        continue;
      }
      const t = Math.max(0.001, age / 1000),
        tailT = Math.max(0, t - b.length / Math.max(0.01, b.speed)),
        speed = b.speed,
        gravity = b.gravity;
      const headX = b.start.x + b.dir.x * speed * t,
        headY = b.start.y + b.dir.y * speed * t - 0.5 * gravity * t * t,
        headZ = b.start.z + b.dir.z * speed * t;
      const tailX = b.start.x + b.dir.x * speed * tailT,
        tailY = b.start.y + b.dir.y * speed * tailT - 0.5 * gravity * tailT * tailT,
        tailZ = b.start.z + b.dir.z * speed * tailT;
      if(b.remoteShot&&!b.passedListener&&!replaysSystem.replayPlayback){
        const p=graphicsSystem.camera.position;
        const q=(p.x-b.start.x)*b.dir.x+(p.y-b.start.y)*b.dir.y+(p.z-b.start.z)*b.dir.z;
        if(q>1 && speed*t>=q){
          b.passedListener=true;
          const x=b.start.x+b.dir.x*q,y=b.start.y+b.dir.y*q-.5*gravity*(q/speed)**2,z=b.start.z+b.dir.z*q;
          if(Math.hypot(p.x-x,p.y-y,p.z-z)<2.4)soundSystem.playSpatialCue('near_miss',x,y,z,4,.8);
        }
      }
      const attr = b.geometry.getAttribute('position');
      attr.setXYZ(0, tailX, tailY, tailZ);
      attr.setXYZ(1, headX, headY, headZ);
      attr.needsUpdate = true;
      b.mesh.material.opacity = 0.82 * Math.max(0, 1 - age / b.lifeMs);
    }
  }
  function equipmentFuseMs(kind) {
    return kind === 'sticky' ? 1850 : kind === 'frag' ? 2300 : kind === 'smoke' ? 1300 : 1650;
  }
  function spawnThrowableVisual(m) {
    if (!m?.id) return;
    const existing = effectsSystem.throwables.get(m.id);
    if (existing) {
      updateThrowableVisual(m);
      return;
    }
    const root = new graphicsSystem.THREE.Group(),
      kind = EQUIPMENT_SPECS[m.kind] ? m.kind : 'flash',
      flash = kind === 'flash',
      smoke = kind === 'smoke',
      frag = kind === 'frag',
      sticky = kind === 'sticky';
    const color = EQUIPMENT_SPECS[kind]?.color ?? (flash ? 0xd7dde0 : smoke ? 0x5d6468 : frag ? 0x46513b : 0x4b5632),
      bodyMat = new graphicsSystem.THREE.MeshStandardMaterial({
        color,
        roughness: 0.7,
        metalness: flash ? 0.42 : 0.26,
        emissive: sticky ? 0x130900 : 0x050505,
        emissiveIntensity: sticky ? 0.12 : 0.04,
      });
    let geometry;
    if (flash || smoke) geometry = new graphicsSystem.THREE.CylinderGeometry(0.1, 0.1, 0.24, 10);
    else if (frag) geometry = new graphicsSystem.THREE.DodecahedronGeometry(0.14, 0);
    else geometry = new graphicsSystem.THREE.OctahedronGeometry(0.14, 1);
    const body = new graphicsSystem.THREE.Mesh(geometry, bodyMat);
    if (flash || smoke) body.rotation.z = Math.PI / 2;
    root.add(body);
    const cap = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.CylinderGeometry(0.045, 0.055, 0.075, 8),
      new graphicsSystem.THREE.MeshStandardMaterial({
        color: 0x252a2c,
        roughness: 0.55,
        metalness: 0.7,
      }),
    );
    cap.position.y = 0.13;
    root.add(cap);
    let indicator = null;
    if (sticky) {
      indicator = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.SphereGeometry(0.025, 6, 5),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0xff4b29,
          transparent: true,
          opacity: 1,
        }),
      );
      indicator.position.set(0.1, 0.04, 0.07);
      root.add(indicator);
    }
    root.position.set(m.x, m.y, m.z);
    addLiveTransient(root, 'throwable');
    const at = Number(m.at) || matchSystem.serverNow(),
      fuseAt = Number(m.fuseAt) || at + equipmentFuseMs(kind);
    effectsSystem.throwables.set(m.id, {
      root,
      mesh: root,
      body,
      indicator,
      kind,
      ownerId: m.ownerId,
      radius: equipmentCollisionRadius(kind),
      target: new graphicsSystem.THREE.Vector3(m.x, m.y, m.z),
      snapshotPos: new graphicsSystem.THREE.Vector3(m.x, m.y, m.z),
      snapshotVel: new graphicsSystem.THREE.Vector3(m.vx || 0, m.vy || 0, m.vz || 0),
      snapshotAt: at,
      fuseAt,
      nextBeepAt: sticky ? at + 170 : 0,
      born: performance.now(),
      stuck: !!m.stuck,
      rolling: !!m.rolling,
    });
    if (!replaysSystem.replayPlayback) {
      if (m.ownerId === identitySystem.clientId) soundSystem.soundThrowableThrow(kind);
      else soundSystem.playSpatialCue(sticky || frag ? 'stickyThrow' : 'flashThrow', m.x, m.y, m.z, 30, 0.55);
    }
  }
  function updateThrowableVisual(m) {
    const g = effectsSystem.throwables.get(m.id);
    if (!g) return;
    g.snapshotPos.set(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0);
    g.target.copy(g.snapshotPos);
    g.snapshotAt = Number(m.at) || matchSystem.serverNow();
    if (Number.isFinite(Number(m.fuseAt))) g.fuseAt = Number(m.fuseAt);
    g.stuck = !!m.stuck;
    g.rolling = !!m.rolling;
    if (g.stuck) g.snapshotVel.set(0, 0, 0);
    else g.snapshotVel.set(Number(m.vx) || 0, Number(m.vy) || 0, Number(m.vz) || 0);
  }
  function handleThrowableImpact(m) {
    if (!replaysSystem.replayPlayback) soundSystem.soundThrowableImpact(m.kind || 'flash', m);
    updateThrowableVisual(m);
  }
  function disposeMaterialResources(material) {
    const materials = Array.isArray(material) ? material : [material];
    for (const mat of materials) {
      if (!mat) continue;
      controllerSystem.thermalOpticMaterialStates.delete(mat);
      // Transient gameplay effects own their materials. Dispose any texture-like
      // resources defensively, then the material itself. Cleanup must never throw
      // into the animation loop.
      for (const value of Object.values(mat)) {
        if (value?.isTexture && !value.userData?.preserveTransient && !value.userData?.preserveWorldTexture) {
          try {
            value.dispose?.();
          } catch {}
        }
      }
      try {
        mat.dispose?.();
      } catch {}
    }
  }
  function disposeObject3D(root) {
    if (!root) return;
    const disposeNode = (node) => {
      if (!node) return;
      try {
        if (!node.geometry?.userData?.operatorShared && !node.geometry?.userData?.sharedArt)
          node.geometry?.dispose?.();
        if (node.isInstancedMesh) node.dispose();
        node.skeleton?.dispose?.();
      } catch {}
      disposeMaterialResources(node.material);
    };
    try {
      if (typeof root.traverse === 'function') root.traverse(disposeNode);
      else disposeNode(root);
    } catch (error) {
      console.warn('Transient object cleanup failed', error);
    }
  }
  function removeThrowableVisual(id) {
    const g = effectsSystem.throwables.get(id);
    if (!g) return;
    effectsSystem.throwables.delete(id);
    const root = g.root || g.mesh;
    removeLiveTransient(root);
    disposeObject3D(root);
  }
  function clearThrowables() {
    for (const id of [...effectsSystem.throwables.keys()]) removeThrowableVisual(id);
  }
  function updateThrowables(dt) {
    const now = performance.now(),
      srv = matchSystem.serverNow();
    for (const g of effectsSystem.throwables.values()) {
      let px = g.snapshotPos.x,
        py = g.snapshotPos.y,
        pz = g.snapshotPos.z;
      if (!g.stuck) {
        const age = Math.max(0, Math.min(0.34, (srv - g.snapshotAt) / 1000));
        px += g.snapshotVel.x * age;
        pz += g.snapshotVel.z * age;
        if (!g.rolling)
          py +=
            g.snapshotVel.y * age - 0.5 * modGravity(TACTICAL_GRAVITY, rulesSystem.worldSettings) * age * age;
      }
      g.target.set(px, py, pz);
      const error = g.root.position.distanceTo(g.target);
      if (error > 2.5) g.root.position.copy(g.target);
      else g.root.position.lerp(g.target, 1 - Math.exp(-dt * 18));
      if (g.rolling) {
        g.root.rotation.x += g.snapshotVel.z * dt * 8;
        g.root.rotation.z -= g.snapshotVel.x * dt * 8;
      } else if (!g.stuck) {
        g.root.rotation.x += dt * 7;
        g.root.rotation.z += dt * 5;
      }
      if (g.kind === 'sticky' && Number.isFinite(g.fuseAt) && srv >= g.nextBeepAt && srv < g.fuseAt - 45) {
        const remaining = Math.max(0, g.fuseAt - srv);
        soundSystem.soundSemtexBeep(g, remaining);
        g.nextBeepAt = srv + soundSystem.semtexBeepInterval(remaining);
      }
      if (g.indicator) {
        const remaining = Number.isFinite(g.fuseAt) ? Math.max(0, g.fuseAt - srv) : 900,
          pulseRate = remaining < 650 ? 0.035 : 0.02,
          pulse = 0.45 + 0.55 * Math.sin((now - g.born) * pulseRate);
        g.indicator.scale.setScalar(0.72 + pulse * 0.55);
        g.indicator.material.opacity = 0.65 + pulse * 0.35;
      }
    }
  }
  function playBulletImpactSound(kind, x, y, z) {
    soundSystem.playSpatialCue(kind==='player'?'impactPlayer':kind==='soccerBall'?'soccer_impact':['metal','wood','glass'].includes(kind)?kind+'_hit':'impactWall', Number(x) || 0, Number(y) || 0, Number(z) || 0, kind==='player'?18:30, kind==='player'?.38:.58, {
      playbackRate: 0.94 + Math.random() * 0.1,
    });
  }
  function spawnBulletImpactFx(m) {
    if (!effectsSystem.liveEffects) return;
    const { x, y, z } = m;
    if (![x, y, z].every(Number.isFinite)) return;
    const actor = m.kind === 'player',
      normal = actor
        ? {
            nx: 0,
            ny: 0,
            nz: 0,
          }
        : effectsSystem.surfaceAt(x, y, z);
    const event = {
      type: 'impact',
      at: replaysSystem.replayEventTime(m),
      id: m.id,
      x,
      y,
      z,
      normal,
      kind: actor ? 'player' : normal.kind,
    };
    effectsSystem.liveEffects.impact(event, event.kind);
    replaysSystem.recordReplayEvent(event);
    if (!replaysSystem.replayPlayback) playBulletImpactSound(m.weapon==='soccerBall'?'soccerBall':event.kind, x, y, z);
  }
  function updateSceneWeather(dt, rate = 1) {
    scenerySystem.mapDetailView?.update(dt);
    if (!effectsSystem.liveEffects) return;
    const quiet = !!avatarsSystem.reduceMotion?.matches;
    const offset = scenerySystem.modSkyRoot?.material?.uniforms?.cloudOffset;
    if (offset && !quiet) offset.value = (offset.value + dt * rate * 0.002) % 5;
    const active = replaysSystem.replayPlayback ? effectsSystem.replayEffects : effectsSystem.liveEffects;
    active.configure(baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch), quiet);
    // The live batch ages silently during playback. Never let it light the replay.
    if (replaysSystem.replayPlayback)
      effectsSystem.liveEffects.render(dt, null, graphicsSystem.camera.position);
    active.render(dt * rate, effectsSystem.sceneLight, graphicsSystem.camera.position);
    if (opticsSystem.thermalOpticWorldAmount() > 0.01) effectsSystem.sceneLight.origin.value.w = 0;
  }
  function clearSceneEffects() {
    effectsSystem.liveEffects?.clear();
    if (effectsSystem.sceneLight) effectsSystem.sceneLight.origin.value.w = 0;
  }
  function applyExplosionFeedback(kind, m) {
    if (!movementSystem.position || !m) return;
    const radius = Math.max(1, Number(m.radius) || 6),
      dx = (Number(m.x) || 0) - movementSystem.position.x,
      dy = (Number(m.y) || 0) - (graphicsSystem.camera?.position?.y || movementSystem.position.y),
      dz = (Number(m.z) || 0) - movementSystem.position.z,
      dist = Math.hypot(dx, dy, dz),
      reach = radius * 2.65,
      power = graphicsSystem.THREE.MathUtils.clamp(1 - dist / Math.max(1, reach), 0, 1);
    if (power <= 0.01) return;
    const now = performance.now();
    feedbackSystem.blastFeedbackPower = Math.max(feedbackSystem.blastFeedbackPower, power);
    feedbackSystem.blastFeedbackUntil = Math.max(
      feedbackSystem.blastFeedbackUntil,
      now + graphicsSystem.THREE.MathUtils.lerp(150, 420, power),
    );
    feedbackSystem.blastFeedbackSeed = (Number(m.x) || 0) * 0.73 + (Number(m.z) || 0) * 1.19 + now * 0.001;
    if (diagnosticsSystem.diagnosticsRecordingEnabled())
      diagnosticsSystem.diagnosticsRecordEvent('explosion_nearby', {
        kind: String(kind || ''),
        distance: diagnosticsSystem.diagnosticsRound(dist, 2),
        radius: diagnosticsSystem.diagnosticsRound(radius, 2),
        power: diagnosticsSystem.diagnosticsRound(power, 3),
      });
  }
  function explosionVisualRoll(now = performance.now()) {
    if (now >= feedbackSystem.blastFeedbackUntil || feedbackSystem.blastFeedbackPower <= 0.001) {
      feedbackSystem.blastFeedbackPower = 0;
      return 0;
    }
    const remaining = graphicsSystem.THREE.MathUtils.clamp(
        (feedbackSystem.blastFeedbackUntil - now) / 420,
        0,
        1,
      ),
      p = feedbackSystem.blastFeedbackPower * remaining;
    return Math.sin(now * 0.071 + feedbackSystem.blastFeedbackSeed) * p * 0.026;
  }
  function makeUfoVisual() {
    const root = new graphicsSystem.THREE.Group(),
      disc = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(2.15, 2.55, 0.42, 24),
        new graphicsSystem.THREE.MeshStandardMaterial({
          color: 0x8f9ca5,
          metalness: 0.72,
          roughness: 0.28,
          emissive: 0x16262c,
          emissiveIntensity: 0.32,
        }),
      ),
      dome = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.SphereGeometry(1.05, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new graphicsSystem.THREE.MeshStandardMaterial({
          color: 0x6edff5,
          emissive: 0x1f91ac,
          emissiveIntensity: 0.88,
          transparent: true,
          opacity: 0.78,
          roughness: 0.18,
          metalness: 0.15,
        }),
      ),
      ring = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.TorusGeometry(2.35, 0.11, 8, 32),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0xd7ff58,
          transparent: true,
          opacity: 0.92,
        }),
      ),
      underGlow = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.RingGeometry(0.85, 2.05, 28),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0x78efff,
          transparent: true,
          opacity: 0.34,
          side: graphicsSystem.THREE.DoubleSide,
          depthWrite: false,
          blending: graphicsSystem.THREE.AdditiveBlending,
        }),
      );
    dome.position.y = 0.22;
    ring.rotation.x = Math.PI / 2;
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = -0.24;
    root.add(disc, dome, ring, underGlow);
    root.userData.underGlow = underGlow;
    return root;
  }
  function jaggedLightningPoints(start, end, segments = 18, jitter = 1) {
    const out = [],
      direction = end.clone().sub(start),
      side = new graphicsSystem.THREE.Vector3(1, 0, 0),
      cross = new graphicsSystem.THREE.Vector3().crossVectors(direction, side);
    if (cross.lengthSq() < 0.01) cross.set(0, 0, 1);
    cross.normalize();
    const side2 = new graphicsSystem.THREE.Vector3().crossVectors(direction, cross).normalize();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        p = start.clone().lerp(end, t);
      if (i > 0 && i < segments) {
        const taper = Math.sin(Math.PI * t),
          j = jitter * taper;
        p.addScaledVector(cross, (Math.random() - 0.5) * j).addScaledVector(side2, (Math.random() - 0.5) * j);
      }
      out.push(p);
    }
    return out;
  }
  function updateSmokeCloudVisibility(now = performance.now()) {
    if (now - lastSmokeVisibilityAt < 240) return;
    lastSmokeVisibilityAt = now;
    const limit =
        baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch) === 'low'
          ? 8
          : baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch) === 'medium'
            ? 12
            : 16,
      clouds = [...effectsSystem.smokeClouds.values()];
    if (clouds.length <= limit) {
      for (const c of clouds) if (c.root) c.root.visible = true;
      return;
    }
    const cx = Number(graphicsSystem.camera?.position?.x) || 0,
      cy = Number(graphicsSystem.camera?.position?.y) || 0,
      cz = Number(graphicsSystem.camera?.position?.z) || 0;
    clouds.sort((a, b) => {
      const ap = a.root?.position,
        bp = b.root?.position,
        ad = ap ? (ap.x - cx) ** 2 + (ap.y - cy) ** 2 + (ap.z - cz) ** 2 : Infinity,
        bd = bp ? (bp.x - cx) ** 2 + (bp.y - cy) ** 2 + (bp.z - cz) ** 2 : Infinity;
      return ad - bd;
    });
    for (let i = 0; i < clouds.length; i++) if (clouds[i].root) clouds[i].root.visible = i < limit;
  }
  function radiusVisualDrift(radius) {
    return Math.min(0.08, Math.max(0.025, (Number(radius) || 9.6) * 0.006));
  }
  function updateSmokeClouds(dt) {
    const now = performance.now(),
      srv = matchSystem.serverNow(),
      thermalSmokeScale = graphicsSystem.THREE.MathUtils.lerp(1, 0.18, opticsSystem.thermalOpticWorldAmount());
    updateSmokeCloudVisibility(now);
    for (const [id, c] of effectsSystem.smokeClouds) {
      const ageMs = Math.max(0, srv - (Number(c.bornAt) || srv)),
        grow = Math.min(1, ageMs / SMOKE_GROW_MS),
        remaining = c.expiresAt - srv;
      if (remaining <= 0) {
        effectsSystem.smokeClouds.delete(id);
        removeLiveTransient(c.root);
        disposeObject3D(c.root);
        continue;
      }
      if (c.root.visible === false) continue;
      const fade = Math.min(1, remaining / 1800),
        visualScale = SMOKE_START_SCALE + (1 - SMOKE_START_SCALE) * grow;
      c.root.scale.setScalar(visualScale);
      c.root.rotation.y += dt * 0.018;
      for (const layer of c.layers) {
        const u = layer.userData || {},
          pulse = 0.97 + 0.03 * Math.sin(now * 0.0007 + (u.phase || 0));
        layer.material.opacity = (u.baseOpacity || 0.62) * pulse * grow * fade * thermalSmokeScale;
        layer.position.x = Math.sin(now * 0.00019 + (u.phase || 0)) * radiusVisualDrift(c.radius);
        layer.position.y = Math.sin(now * 0.00024 + (u.phase || 0)) * 0.018;
        layer.position.z = Math.cos(now * 0.00017 + (u.phase || 0)) * radiusVisualDrift(c.radius);
      }
    }
  }
  function clearSmokeClouds() {
    const pending = [...effectsSystem.smokeClouds.values()];
    effectsSystem.smokeClouds.clear();
    lastSmokeVisibilityAt = 0;
    for (const c of pending) {
      removeLiveTransient(c.root);
      disposeObject3D(c.root);
    }
  }
  function applyFlashEffect(m) {
    const power = Math.max(0, Math.min(1, Number(m.power) || 0));
    if (power <= 0) return;
    const now = performance.now(),
      duration = Math.max(350, Number(m.durationMs) || 700 + power * 2600);
    playerSystem.flashPeakUntil = Math.max(playerSystem.flashPeakUntil, now + 180 + power * 520);
    playerSystem.flashUntil = Math.max(playerSystem.flashUntil, now + duration);
  }
  Object.assign(effectsSystem, {
    addLiveTransient,
    removeLiveTransient,
    suppressLiveTransientPresentation,
    restoreLiveTransientPresentation,
    remoteAttachmentsForWeapon,
    syncRemoteWeapon,
    tracerMaterial,
    localMuzzleObject,
    tracerHash,
    shotPacketPrimary,
    getSharedSmokeTexture,
    updateRocketTrailPuffs,
    clearRocketTrailPuffs,
    updateLauncherProjectileState,
    handleShot,
    removeBullet,
    clearBullets,
    updateBullets,
    spawnThrowableVisual,
    updateThrowableVisual,
    handleThrowableImpact,
    disposeMaterialResources,
    disposeObject3D,
    removeThrowableVisual,
    clearThrowables,
    updateThrowables,
    spawnBulletImpactFx,
    updateSceneWeather,
    clearSceneEffects,
    applyExplosionFeedback,
    explosionVisualRoll,
    makeUfoVisual,
    jaggedLightningPoints,
    updateSmokeClouds,
    clearSmokeClouds,
    applyFlashEffect,
  });
}
