import { finishCover } from '../world/field-art.js?v=4.14.113';
import { smoothPropMesh } from '../world/smooth-prop.js?v=4.14.113';
import { BUILDING_MATERIALS } from '../object-catalog.js?v=4.14.113';
import { authoredYaw, collisionDebugShapes } from '../geometry-contract.js?v=4.14.113';
import { matchAllowsLobbyEdits } from '../gameplay-phase.js?v=4.14.113';
import { MAX_PLAYER_PHYSICS_STEP_SEC } from '../movement-model.js?v=4.14.113';
export function installBuilderSystem({
  widgetsSystem,
  builderSystem,
  mapsSystem,
  graphicsSystem,
  configSystem,
  librarySystem,
  tuningSystem,
  controlsSystem,
  identitySystem,
  hudSystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  feedbackSystem,
  traversalSystem,
  lobbySystem,
  effectsSystem,
  trajectorySystem,
  devicesSystem,
  lifecycleSystem,
  roomsSystem,
  scenerySystem,
  terrainSystem,
  touchSystem,
  loopSystem,
  reticleSystem,
}) {
  let opening = false,
    EditorScene,
    collisionOverlay,
    builderGameRuntime;
  builderSystem.integratedMapBuilder = null;
  builderSystem.builderSession = null;
  collisionOverlay = null;
  builderSystem.collisionOverlayMode = 'off';
  builderSystem.editorThumbnailCache = new Map();
  function ensureIntegratedMapBuilder(createIntegratedMapBuilder) {
    if (builderSystem.integratedMapBuilder) return builderSystem.integratedMapBuilder;
    builderSystem.integratedMapBuilder = createIntegratedMapBuilder({
      host: widgetsSystem.browserDocument.body,
      inputOwner: widgetsSystem.inputOwner,
      apiBase: configSystem.ONLINE_API,
      gameRuntime: builderGameRuntime,
      getIdentity: () => ({
        client: identitySystem.clientId,
        auth: identitySystem.clientAuth,
      }),
      onSaved: ({ mapId, published, map } = {}) => {
        if (mapId) {
          librarySystem.mapGalleryTab = 'mine';
          librarySystem.selectedLibraryMap = {
            id: mapId,
            name: map?.name || librarySystem.selectedLibraryMap?.name || 'Saved Map',
            revision: Number(map?.publishedRevision) || Number(librarySystem.selectedLibraryMap?.revision) || 0,
          };
          widgetsSystem.tree
            .querySelectorAll('[data-map-gallery-tab]')
            .forEach((btn) => btn.classList.toggle('active', btn.dataset.mapGalleryTab === 'mine'));
        }
        void librarySystem.refreshMapLibrary({
          quiet: true,
        });
        if (published) feedbackSystem.showToast('MAP PUBLISHED');
      },
      onExit: ({ mapId } = {}) => {
        lifecycleSystem.shell.exitBuilder();
        lobbySystem.switchLobbySide('map');
        if (mapId) librarySystem.mapGalleryTab = 'mine';
        widgetsSystem.tree
          .querySelectorAll('[data-map-gallery-tab]')
          .forEach((btn) =>
            btn.classList.toggle('active', btn.dataset.mapGalleryTab === librarySystem.mapGalleryTab),
          );
        void librarySystem.refreshMapLibrary({
          quiet: true,
        });
        librarySystem.renderMapGallery();
        lobbySystem.setLobbyActionState();
      },
    });
    return builderSystem.integratedMapBuilder;
  }
  function canOpenBuilder() {
    const shell = lifecycleSystem.shell;
    return (
      !shell.connecting &&
      !shell.inBuilder &&
      !shell.inMatch &&
      (!shell.inLobby || (sessionSystem.isMatchAdmin && matchAllowsLobbyEdits(matchSystem.matchState)))
    );
  }
  async function openIntegratedMapBuilder(mapId = '') {
    if (opening || !canOpenBuilder()) return;
    const room = sessionSystem.currentRoom;
    opening = true;
    const errorUI = controlsSystem.$('mapBuilderError');
    if (errorUI) {
      errorUI.hidden = true;
      errorUI.textContent = '';
    }
    try {
      const [ready, editor, scene] = await Promise.all([
        graphicsSystem.ensureThreeEngine(),
        import('../map-builder.js?v=4.14.113'),
        import('../editor-scene.js?v=4.14.113'),
      ]);
      if (!canOpenBuilder() || room !== sessionSystem.currentRoom) return;
      if (!ready)
        throw new Error('The 3D engine could not start. Check that WebGL is available in this browser.');
      EditorScene = scene.EditorScene;
      const builder = ensureIntegratedMapBuilder(editor.createIntegratedMapBuilder);
      lifecycleSystem.shell.enterBuilder();
      await builder.open({
        mapId,
      });
    } catch (error) {
      builderGameRuntime.close();
      if (lifecycleSystem.shell.inBuilder) lifecycleSystem.shell.exitBuilder();
      console.error('Map builder startup failed.', error);
      if (errorUI) {
        errorUI.textContent = `Could not open Map Builder: ${String(error?.message || 'Unknown startup error')}`;
        errorUI.hidden = false;
      }
      roomsSystem.setStatus(`Map Builder: ${String(error?.message || 'Could not start')}`, 'error');
    } finally {
      opening = false;
    }
  }
  // Map editing is another local world session in the game engine. No second
  // first-person renderer, controller, movement simulation or network player.
  function builderControlsAvailable() {
    const e = builderSystem.builderSession?.editor;
    return !!(
      e?.play.active &&
      e.state.phase === 'test' &&
      !e.panel &&
      !e.hud?.focusActive &&
      !e.dragging &&
      e.state.camera === 'perspective'
    );
  }
  function resetBuilderMotion() {
    movementSystem.keys.clear();
    touchSystem.resetTouchInput();
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    traversalSystem.traversal = null;
    traversalSystem.ladderState = null;
    playerSystem.moveVelocityX =
      playerSystem.moveVelocityZ =
      playerSystem.verticalVelocity =
      playerSystem.knockX =
      playerSystem.knockZ =
        0;
    playerSystem.onGround = false;
    movementSystem.crouched = movementSystem.crouchWanted = false;
    movementSystem.crouchBlend = 0;
    playerSystem.jumpBufferedUntil = traversalSystem.traversalIntentUntil = 0;
    predictionSystem.correctionViewX = predictionSystem.correctionViewY = predictionSystem.correctionViewZ = 0;
    opticsSystem.adsWanted = false;
    opticsSystem.adsBlend = 0;
    opticsSystem.sniperSwayYaw = opticsSystem.sniperSwayPitch = 0;
  }
  function addBuilderSelectionOutline(group, parts) {
    const bounds = new graphicsSystem.THREE.Box3();
    for (const p of parts) {
      const lo = p.minY ?? p.bottomY,
        hi = p.maxY ?? p.topY,
        w = p.w || p.r * 2,
        d = p.d || p.r * 2,
        a = ((p.rot || 0) * Math.PI) / 180;
      if (!Number.isFinite(lo + hi + w + d)) continue;
      for (const u of [-1, 1])
        for (const v of [-1, 1])
          for (const y of [lo, hi])
            bounds.expandByPoint(
              new graphicsSystem.THREE.Vector3(
                p.x + ((u * w) / 2) * Math.cos(a) - ((v * d) / 2) * Math.sin(a),
                y,
                p.z + ((u * w) / 2) * Math.sin(a) + ((v * d) / 2) * Math.cos(a),
              ),
            );
    }
    if (bounds.isEmpty()) return;
    const size = bounds.getSize(new graphicsSystem.THREE.Vector3()),
      center = bounds.getCenter(new graphicsSystem.THREE.Vector3()),
      box = new graphicsSystem.THREE.BoxGeometry(size.x + 0.06, size.y + 0.06, size.z + 0.06),
      edges = new graphicsSystem.THREE.EdgesGeometry(box);
    box.dispose();
    const outline = new graphicsSystem.THREE.LineSegments(
      edges,
      new graphicsSystem.THREE.LineBasicMaterial({
        color: 0x65c6ff,
        depthTest: false,
        transparent: true,
        opacity: 0.85,
      }),
    );
    outline.position.copy(center);
    outline.renderOrder = 100;
    group.add(outline);
  }
  function clearBuilderGhost() {
    const b = builderSystem.builderSession;
    if (!b?.ghost) return;
    graphicsSystem.scene.remove(b.ghost);
    b.ghost.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    b.ghost = null;
    b.ghostSource = null;
  }
  function editorThumbnail(item) {
    if (['spawn', 'ladder', 'road', 'roadcurve', 'prefab'].includes(item.type)) return null;
    const e = builderSystem.builderSession?.editor;
    if (!e) return null;
    const object = {
        ...item,
        id: 'asset-preview',
        x: 0,
        z: 0,
        rot: 0,
        yOffset: 0,
      },
      candidate = e.previewObject(object),
      parts = candidate.parts,
      previewScene = new graphicsSystem.THREE.Scene(),
      group = new graphicsSystem.THREE.Group();
    previewScene.background = null;
    previewScene.add(group);
    previewScene.add(new graphicsSystem.THREE.AmbientLight(0xffffff, 3));
    previewScene.add(new graphicsSystem.THREE.HemisphereLight(0xffffff, 0x555566, 2));
    const light = new graphicsSystem.THREE.DirectionalLight(0xffffff, 3);
    light.position.set(-20, 40, 30);
    previewScene.add(light);
    const styles = BUILDING_MATERIALS[item.style] || BUILDING_MATERIALS.industrial,
      materials =
        item.type === 'building'
          ? {
              wall: scenerySystem.worldMat(styles[0], scenerySystem.buildingWallTexture(item.style), 0.92),
              trim: scenerySystem.worldMat(styles[1], 'paintedMetal', 0.78, 0.1),
              floor: scenerySystem.worldMat(styles[2], 'concrete', 0.97),
            }
          : terrainSystem.authoredPropMaterials();
    if (Object.values(materials).some((m) => m.map && !m.map.image)) {
      for (const m of Object.values(materials)) m.dispose();
      return null;
    }
    for (const p of parts) {
      if(p.smoothVisual)group.add(smoothPropMesh(graphicsSystem.THREE,p.smoothVisual,item.type==='building'?materials.trim:materials[terrainSystem.authoredPropRole(p.role)] || materials.default));
      if(p.smoothSlice)continue;
      const lo = p.minY ?? p.bottomY,
        hi = p.maxY ?? p.topY;
      if (!(hi > lo)) continue;
      const role =
          item.type === 'building'
            ? p.role === 'wall'
              ? 'wall'
              : ['trim', 'rail', 'roof', 'roofPitch','awning','stairSide'].includes(p.role)
                ? 'trim'
                : 'floor'
            : terrainSystem.authoredPropRole(p.role),
        mesh = new graphicsSystem.THREE.Mesh(
          p.wheelAxis
            ? new graphicsSystem.THREE.CylinderGeometry(.5,.5,1,18)
            : p.type === 'round'
            ? new graphicsSystem.THREE.CylinderGeometry(p.r, p.r, hi - lo, 14)
            : new graphicsSystem.THREE.BoxGeometry(p.w, hi - lo, p.d),
          materials[role] || materials.default,
        );
      mesh.position.set(p.x, (lo + hi) / 2, p.z);
      mesh.rotation.y = authoredYaw(p.rot);
      if(p.wheelAxis){mesh.rotation.y+=p.wheelAxis==='x'?Math.PI/2:0;mesh.rotateX(Math.PI/2);mesh.scale.set(p.wheelAxis==='z'?p.w:p.d,p.wheelAxis==='z'?p.d:p.w,hi-lo);}
      if(item.type!=='building'&&!p.wheelAxis&&p.type!=='round')finishCover(graphicsSystem.THREE,mesh,role==='crate'?'woodenCrate':role);
      group.add(mesh);
    }
    if (item.type === 'natural') {
      for (const mesh of [...group.children]) {
        group.remove(mesh);
        mesh.geometry.dispose();
      }
      const batches = terrainSystem.naturalVisualBatches(
          [
            {
              ...object,
              type: item.kind,
            },
          ],
          () => candidate.geometry.terrainHeight(0, 0),
        ),
        geos = terrainSystem.naturalVisualGeometries(),
        colors = [0x594333, 0x41582e, 0x465b2c, 0x77776d];
      for (let i = 0; i < 4; i++) {
        const material = new graphicsSystem.THREE.MeshStandardMaterial({
          color: colors[i],
          roughness: 1,
        });
        materials['nature' + i] = material;
        for (const t of batches[i]) {
          const mesh = new graphicsSystem.THREE.Mesh(geos[i], material);
          mesh.position.set(t.x, t.y, t.z);
          mesh.scale.set(t.sx, t.sy, t.sz);
          mesh.rotation.y = t.ry || 0;
          group.add(mesh);
        }
      }
    }
    const bounds = new graphicsSystem.THREE.Box3().setFromObject(group),
      center = bounds.getCenter(new graphicsSystem.THREE.Vector3()),
      size = bounds.getSize(new graphicsSystem.THREE.Vector3()),
      span = Math.max(2, size.x, size.y, size.z) * 0.85,
      cam = new graphicsSystem.THREE.OrthographicCamera(-span * 1.3, span * 1.3, span, -span, 0.1, 1000);
    cam.position.copy(center).add(new graphicsSystem.THREE.Vector3(60, 48, 70));
    cam.lookAt(center);
    // Fit the actual projected extents, so short and wide props remain legible.
    cam.updateMatrixWorld();
    const frame = bounds
      .clone()
      .applyMatrix4(cam.matrixWorldInverse)
      .getSize(new graphicsSystem.THREE.Vector3());
    cam.zoom = ((2 * span) / Math.max(0.1, frame.y, frame.x / 1.3)) * 0.9;
    cam.updateProjectionMatrix();
    const target = new graphicsSystem.THREE.WebGLRenderTarget(192, 144),
      prior = graphicsSystem.renderer.getRenderTarget(),
      oldAlpha = graphicsSystem.renderer.getClearAlpha(),
      oldColor = graphicsSystem.renderer.getClearColor(new graphicsSystem.THREE.Color());
    target.texture.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    const bytes = new Uint8Array(192 * 144 * 4);
    try {
      graphicsSystem.renderer.setRenderTarget(target);
      graphicsSystem.renderer.setClearColor(0x000000, 0);
      graphicsSystem.renderer.clear();
      graphicsSystem.renderer.render(previewScene, cam);
      graphicsSystem.renderer.readRenderTargetPixels(target, 0, 0, 192, 144, bytes);
    } finally {
      graphicsSystem.renderer.setRenderTarget(prior);
      graphicsSystem.renderer.setClearColor(oldColor, oldAlpha);
      target.dispose();
      group.traverse((o) => o.geometry?.dispose());
      for (const material of Object.values(materials)) material.dispose();
    }
    const c = widgetsSystem.tree.createElement('canvas');
    c.width = 192;
    c.height = 144;
    const context = c.getContext('2d'),
      image = context.createImageData(192, 144);
    for (let y = 0; y < 144; y++)
      image.data.set(bytes.subarray((143 - y) * 192 * 4, (144 - y) * 192 * 4), y * 192 * 4);
    context.putImageData(image, 0, 0);
    return c;
  }
  function builderTestShot() {
    const b = builderSystem.builderSession;
    if (!b || b.editor.state.phase !== 'test') return null;
    const ray = b.adapter.ray(),
      end = {
        x: ray.origin.x + ray.dir.x * 250,
        y: ray.origin.y + ray.dir.y * 250,
        z: ray.origin.z + ray.dir.z * 250,
      };
    let hit = null,
      previous = {
        ...ray.origin,
      };
    for (let distance = 1; distance <= 250 && !hit; distance++) {
      const next = {
        x: ray.origin.x + ray.dir.x * distance,
        y: ray.origin.y + ray.dir.y * distance,
        z: ray.origin.z + ray.dir.z * distance,
      };
      hit = trajectorySystem.trajectorySegmentHit(
        previous.x,
        previous.y,
        previous.z,
        next.x,
        next.y,
        next.z,
        previous.y - mapsSystem.terrainHeight(previous.x, previous.z) - 0.08,
        next.y - mapsSystem.terrainHeight(next.x, next.z) - 0.08,
        0,
      );
      previous = next;
    }
    const point = hit || end;
    if (b.shot) {
      graphicsSystem.scene.remove(b.shot);
      b.shot.geometry.dispose();
      b.shot.material.dispose();
    }
    const geometry = new graphicsSystem.THREE.BufferGeometry().setFromPoints([
      ray.origin.clone(),
      new graphicsSystem.THREE.Vector3(point.x, point.y, point.z),
    ]);
    b.shot = new graphicsSystem.THREE.Line(geometry, effectsSystem.tracerMaterial(hit ? 0xffaa55 : 0x66eebb));
    b.shotUntil = performance.now() + 600;
    graphicsSystem.scene.add(b.shot);
    b.editor.toast(
      hit
        ? 'Projectile hit · ' +
            Math.hypot(point.x - ray.origin.x, point.y - ray.origin.y, point.z - ray.origin.z).toFixed(1) +
            ' m'
        : 'Projectile path clear',
    );
    return {
      hit: !!hit,
      point,
    };
  }
  function frameBuilderRuntime(dt) {
    const b = builderSystem.builderSession,
      e = b.editor;
    if (!e.play.active) return;
    e.flushBrush?.();
    if (b.shot && performance.now() > b.shotUntil) {
      graphicsSystem.scene.remove(b.shot);
      b.shot.geometry.dispose();
      b.shot.material.dispose();
      b.shot = null;
    }
    if (b.revision !== e.sceneRev) {
      const runtime = e.runtimePhysical();
      clearBuilderGhost();
      mapsSystem.currentMapId = 'custom-map';
      mapsSystem.applyWorldGeometry(runtime.geometry, runtime.collision);
      scenerySystem.rebuildWorldVisuals();
      b.revision = e.sceneRev;
      if (
        e.state.phase === 'test' &&
        mapsSystem.activeWorldCollision.worldBlockedAt(
          movementSystem.position.x,
          movementSystem.position.z,
          movementSystem.position.y,
          playerSystem.currentPlayerHeight(),
          mapsSystem.PLAYER_RADIUS,
        )
      ) {
        const sp = e.doc.spawns.find(
          (s) =>
            !mapsSystem.activeWorldCollision.worldBlockedAt(
              s.x,
              s.z,
              mapsSystem.terrainHeight(s.x, s.z),
              mapsSystem.PLAYER_HEIGHT,
              mapsSystem.PLAYER_RADIUS,
            ),
        );
        movementSystem.position.set(
          sp?.x || 0,
          mapsSystem.terrainHeight(sp?.x || 0, sp?.z || 0) + (sp?.yOffset || 0),
          sp?.z || 0,
        );
        playerSystem.resetViewVertical(movementSystem.position.y);
        resetBuilderMotion();
      }
    }
    if (builderControlsAvailable()) {
      const steps = Math.max(
        1,
        Math.min(
          tuningSystem.CLIENT_MAX_SIM_STEPS,
          Math.ceil(dt / (tuningSystem.CLIENT_FIXED_STEP_SEC * 1.35)),
        ),
      );
      for (let i = 0; i < steps; i++) {
        movementSystem.updateCrouchState(dt / steps);
        movementSystem.updateMovement(Math.min(MAX_PLAYER_PHYSICS_STEP_SEC, dt / steps));
      }
    } else {
      movementSystem.keys.clear();
      touchSystem.resetTouchInput();
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    }
    loopSystem.updateGameFrame(Math.min(dt, MAX_PLAYER_PHYSICS_STEP_SEC));
    Object.assign(e.play, {
      x: graphicsSystem.camera.position.x,
      y: graphicsSystem.camera.position.y,
      z: graphicsSystem.camera.position.z,
      yaw: -graphicsSystem.camera.rotation.y,
      pitch: graphicsSystem.camera.rotation.x,
      feetY: movementSystem.position.y,
      bodyHeight: playerSystem.currentPlayerHeight(),
    });
    e.update();
    b.adapter.update(scenerySystem.terrain);
    const src = e.state.phase === 'edit' && !e.panel ? e.ghost : null;
    if (src !== b.ghostSource) {
      clearBuilderGhost();
      b.ghostSource = src;
      if (src) {
        b.ghost = new graphicsSystem.THREE.Group();
        for (const p of src.protected || []) {
          const a = ((p.rot || 0) * Math.PI) / 180,
            points = [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
              [-1, -1],
            ].map(([u, v]) => {
              const lx = u * (p.w / 2 + p.pad),
                lz = v * (p.d / 2 + p.pad),
                x = p.x + lx * Math.cos(a) - lz * Math.sin(a),
                z = p.z + lx * Math.sin(a) + lz * Math.cos(a);
              return new graphicsSystem.THREE.Vector3(x, mapsSystem.terrainHeight(x, z) + 0.12, z);
            });
          const line = new graphicsSystem.THREE.Line(
            new graphicsSystem.THREE.BufferGeometry().setFromPoints(points),
            new graphicsSystem.THREE.LineBasicMaterial({
              color: 0xffad55,
              depthTest: false,
            }),
          );
          line.renderOrder = 101;
          b.ghost.add(line);
        }
        const selecting = !!src.selection,
          color = selecting ? 0x65c6ff : src.valid !== false ? 0xd7ff58 : 0xff5f67;
        if (selecting)
          for (const group of src.outlineGroups || [src.parts]) addBuilderSelectionOutline(b.ghost, group);
        for (const p of selecting ? [] : src.parts) {
          if (src.brush) {
            const points = [];
            for (let i = 0; i <= 64; i++) {
              const a = (i / 64) * Math.PI * 2,
                x = p.x + (Math.cos(a) * p.w) / 2,
                z = p.z + (Math.sin(a) * p.d) / 2;
              points.push(new graphicsSystem.THREE.Vector3(x, mapsSystem.terrainHeight(x, z) + 0.09, z));
            }
            const ring = new graphicsSystem.THREE.Line(
              new graphicsSystem.THREE.BufferGeometry().setFromPoints(points),
              new graphicsSystem.THREE.LineBasicMaterial({
                color: 0xd7ff58,
                depthTest: false,
              }),
            );
            ring.renderOrder = 100;
            b.ghost.add(ring);
            continue;
          }
          const lo = p.minY ?? p.bottomY,
            hi = p.maxY ?? p.topY,
            w = p.w || p.r * 2,
            d = p.d || p.r * 2;
          if (!Number.isFinite(lo + hi + w + d) || hi <= lo) continue;
          const mesh = new graphicsSystem.THREE.Mesh(
            p.type === 'round'
              ? new graphicsSystem.THREE.CylinderGeometry(p.r, p.r, hi - lo, 12)
              : new graphicsSystem.THREE.BoxGeometry(w, hi - lo, d),
            new graphicsSystem.THREE.MeshBasicMaterial({
              color,
              wireframe: false,
              transparent: true,
              opacity: 0.28,
              depthWrite: false,
            }),
          );
          mesh.position.set(p.x, (lo + hi) / 2, p.z);
          mesh.rotation.y = (-(p.rot || 0) * Math.PI) / 180;
          b.ghost.add(mesh);
        }
        graphicsSystem.scene.add(b.ghost);
      }
    }
    const c = hudSystem.hudCtx;
    c.setTransform(hudSystem.hudScale, 0, 0, hudSystem.hudScale, 0, 0);
    c.clearRect(0, 0, hudSystem.viewW, hudSystem.viewH);
    c.textBaseline = 'middle';
    if (devicesSystem.touchGameplayControlsVisible())
      reticleSystem.drawTouchControls(
        c,
        hudSystem.hudLayout || hudSystem.computeHudLayout(),
        performance.now(),
        e.state.phase === 'edit' ? 'fly' : true,
      );
    hudSystem.hudTexture.needsUpdate = true;
    graphicsSystem.renderer.autoClear = true;
    const savedFog = graphicsSystem.scene.fog;
    if (e.state.camera === 'top') graphicsSystem.scene.fog = null;
    graphicsSystem.renderer.render(graphicsSystem.scene, b.adapter.activeCamera());
    graphicsSystem.scene.fog = savedFog;
    graphicsSystem.renderer.autoClear = false;
    graphicsSystem.renderer.clearDepth();
    graphicsSystem.renderer.render(hudSystem.hudScene, hudSystem.hudCamera);
    graphicsSystem.renderer.autoClear = true;
  }

  // Old map-builder links reopen the integrated native workspace without a second UI.
  function registerEditor() {
    window.breachCollisionDebug = (mode = 'player') => {
      builderSystem.collisionOverlayMode = mode || 'off';
      if (collisionOverlay) {
        collisionOverlay.removeFromParent();
        collisionOverlay.traverse((o) => {
          o.geometry?.dispose();
          o.material?.dispose();
        });
        collisionOverlay = null;
      }
      if (!mode || mode === 'off') return;
      const root = new graphicsSystem.THREE.Group();
      collisionOverlay = root;
      for (const p of collisionDebugShapes(mapsSystem.worldGeometry, mode)) {
        let mesh;
        const material = new graphicsSystem.THREE.MeshBasicMaterial({
          color: (p.channel || mode) === 'player' ? 0x00ffff : 0xff44cc,
          wireframe: true,
          depthTest: false,
          transparent: true,
          opacity: 0.65,
        });
        if (p.type === 'box') {
          mesh = new graphicsSystem.THREE.Mesh(
            new graphicsSystem.THREE.BoxGeometry(p.w, p.maxY - p.minY, p.d),
            material,
          );
          mesh.position.set(p.x, (p.minY + p.maxY) / 2, p.z);
          mesh.rotation.y = authoredYaw(p.rot);
        } else if (p.type === 'round') {
          mesh = new graphicsSystem.THREE.Mesh(
            new graphicsSystem.THREE.CylinderGeometry(p.r, p.r, p.maxY - p.minY, 16),
            material,
          );
          mesh.position.set(p.x, (p.minY + p.maxY) / 2, p.z);
        } else if (p.type === 'pyramid') {
          mesh = new graphicsSystem.THREE.Mesh(
            new graphicsSystem.THREE.ConeGeometry(p.base / Math.sqrt(2), p.h, 4),
            material,
          );
          mesh.position.set(p.x, p.minY + p.h / 2, p.z);
          mesh.rotation.y = Math.PI / 4;
        } else if (p.type === 'ramp') {
          const dx = p.x2 - p.x1,
            dz = (p.z2 ?? p.z) - (p.z1 ?? p.z),
            len = Math.hypot(dx, dz),
            nx = ((-dz / len) * p.w) / 2,
            nz = ((dx / len) * p.w) / 2,
            base = p.bottomY ?? Math.min(p.y0, p.y1),
            a = p.z1 ?? p.z,
            b = p.z2 ?? p.z;
          const v = [
            [p.x1 + nx, base, a + nz],
            [p.x1 - nx, base, a - nz],
            [p.x2 - nx, base, b - nz],
            [p.x2 + nx, base, b + nz],
            [p.x1 + nx, p.y0, a + nz],
            [p.x1 - nx, p.y0, a - nz],
            [p.x2 - nx, p.y1, b - nz],
            [p.x2 + nx, p.y1, b + nz],
          ];
          const geom = new graphicsSystem.THREE.BufferGeometry();
          geom.setAttribute('position', new graphicsSystem.THREE.Float32BufferAttribute(v.flat(), 3));
          geom.setIndex([
            0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4,
            3, 4, 0,
          ]);
          mesh = new graphicsSystem.THREE.Mesh(geom, material);
        }
        if (mesh) {
          mesh.renderOrder = 10000;
          root.add(mesh);
        } else material.dispose();
      }
      graphicsSystem.worldRoot.add(root);
      return {
        mode,
        shapes: root.children.length,
      };
    };

    // Map editing is another local world session in the game engine. No second
    // first-person renderer, controller, movement simulation or network player.
    builderGameRuntime = {
      attach(editor) {
        if (!graphicsSystem.engineReady) throw new Error('Game engine is not ready');
        if (!builderSystem.builderSession) {
          builderSystem.builderSession = {
            editor,
            revision: -1,
            parent: widgetsSystem.canvas.parentNode,
            next: widgetsSystem.canvas.nextSibling,
            style: widgetsSystem.canvas.getAttribute('style'),
            map: mapsSystem.currentMapId,
            pose: movementSystem.position.clone(),
            yaw: playerSystem.yaw,
            pitch: playerSystem.pitch,
            hp: playerSystem.hp,
            hidden: [],
          };
          for (const o of [
            graphicsSystem.pistolGroup,
            graphicsSystem.akimboLeftGroup,
            graphicsSystem.akimboRightGroup,
            graphicsSystem.assaultGroup,
            graphicsSystem.umpGroup,
            graphicsSystem.machineGunGroup,
            graphicsSystem.shotgunGroup,
            graphicsSystem.semiShotgunGroup,
            graphicsSystem.battleRifleGroup,
            graphicsSystem.sniperGroup,
            graphicsSystem.grenadeLauncherGroup,
            graphicsSystem.rpgGroup,
            graphicsSystem.mantleHands,
            graphicsSystem.firstPersonHands,
          ])
            if (o) {
              builderSystem.builderSession.hidden.push([o, o.visible]);
              o.visible = false;
            }
        }
        builderSystem.builderSession.editor = editor;
        builderSystem.builderSession.revision = -1;
        builderSystem.builderSession.adapter?.dispose();
        builderSystem.builderSession.adapter = new EditorScene(
          editor,
          graphicsSystem.scene,
          graphicsSystem.camera,
          editor.stage,
        );
        widgetsSystem.canvas.classList.add('builder-game-canvas');
        widgetsSystem.canvas.style.cssText =
          'position:fixed;inset:0;width:100%;height:100%;display:block;z-index:0;touch-action:none';
        editor.stage.classList.add('uses-game-runtime');
        resetBuilderMotion();
        playerSystem.hp = 100;
        this.teleport(editor.play);
        hudSystem.onResize();
      },
      teleport(p) {
        if (!builderSystem.builderSession) return;
        movementSystem.position.set(p.x, p.y - mapsSystem.PLAYER_HEIGHT, p.z);
        playerSystem.yaw = -p.yaw;
        playerSystem.pitch = p.pitch;
        playerSystem.resetViewVertical(movementSystem.position.y);
        resetBuilderMotion();
      },
      suspend() {
        if (!builderSystem.builderSession) return;
        resetBuilderMotion();
        widgetsSystem.canvas.style.display = 'none';
        clearBuilderGhost();
        if (lifecycleSystem.playerPointerLocked()) widgetsSystem.tree.exitPointerLock?.();
      },
      close() {
        const b = builderSystem.builderSession;
        if (!b) return;
        this.suspend();
        if (b.shot) {
          graphicsSystem.scene.remove(b.shot);
          b.shot.geometry.dispose();
          b.shot.material.dispose();
        }
        b.adapter?.dispose();
        widgetsSystem.canvas.classList.remove('builder-game-canvas');
        b.editor.stage.classList.remove('uses-game-runtime');
        if (widgetsSystem.canvas.parentNode !== widgetsSystem.browserDocument.body)
          widgetsSystem.browserDocument.body.appendChild(widgetsSystem.canvas);
        if (b.style === null) widgetsSystem.canvas.removeAttribute('style');
        else widgetsSystem.canvas.setAttribute('style', b.style);
        builderSystem.builderSession = null;
        mapsSystem.setActiveMap(b.map, {
          rebuild: false,
        });
        scenerySystem.rebuildWorldVisuals();
        movementSystem.position.copy(b.pose);
        playerSystem.yaw = b.yaw;
        playerSystem.pitch = b.pitch;
        playerSystem.hp = b.hp;
        playerSystem.resetViewVertical(movementSystem.position.y);
        for (const [o, visible] of b.hidden) o.visible = visible;
        hudSystem.onResize();
      },
      jump: () => movementSystem.tryJump(),
      crouch: () => movementSystem.toggleCrouch(),
      testShot: builderTestShot,
      thumbnail: editorThumbnail,
      thumbnailCache: builderSystem.editorThumbnailCache,
      debugCollision: (mode) => window.breachCollisionDebug(mode),
      ray(point) {
        return builderSystem.builderSession?.adapter.ray(point);
      },
      pointer(kind, event) {
        if (kind === 'down' || kind === 'pointerdown') touchSystem.onCanvasPointerDown(event);
        else if (kind === 'move' || kind === 'pointermove') touchSystem.onCanvasPointerMove(event);
        else touchSystem.onCanvasPointerEnd(event);
      },
      transformPointer(kind, event) {
        return builderSystem.builderSession?.adapter.pointer(kind, event) || false;
      },
      cancelTransform() {
        builderSystem.builderSession?.adapter.cancel();
      },
      project(point) {
        return builderSystem.builderSession?.adapter.project(point);
      },
      pauseInput() {
        movementSystem.keys.clear();
        touchSystem.resetTouchInput();
        movementSystem.cancelSprint();
        if (lifecycleSystem.playerPointerLocked()) widgetsSystem.tree.exitPointerLock?.();
      },
    };
    // Old map-builder links reopen the integrated native workspace without a second UI.
    if (new URL(location.href).searchParams.get('builder') === '1')
      queueMicrotask(
        () => void openIntegratedMapBuilder(new URL(location.href).searchParams.get('mapId') || ''),
      );
  }
  Object.assign(builderSystem, {
    openIntegratedMapBuilder,
    builderControlsAvailable,
    frameBuilderRuntime,
    registerEditor,
  });
}
