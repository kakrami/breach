import { normalizeWeaponAttachments } from '../game-config.js?v=4.14.100';
export function installPreviewSystem({
  widgetsSystem,
  graphicsSystem,
  loadoutSystem,
  modelsSystem,
  previewSystem,
}) {
  function cloneLoadoutPreviewNode(source) {
    // Preview only the geometry that is actually active. Hidden attachment meshes
    // must not affect weapon framing or the preview bounding box.
    if (!source || source.visible === false || source.userData?.previewSkip) return null;
    let clone;
    if (source.isMesh) {
      clone = new graphicsSystem.THREE.Mesh(source.geometry, source.material);
      clone.castShadow = false;
      clone.receiveShadow = false;
    } else clone = new graphicsSystem.THREE.Group();
    clone.position.copy(source.position);
    clone.quaternion.copy(source.quaternion);
    clone.scale.copy(source.scale);
    clone.visible = true;
    clone.renderOrder = source.renderOrder || 0;
    for (const child of source.children || []) {
      const copy = cloneLoadoutPreviewNode(child);
      if (copy) clone.add(copy);
    }
    return clone;
  }
  function loadoutPreviewSightPoint(source, weapon, attachments) {
    if (!source) return null;
    const normalized = normalizeWeaponAttachments(weapon, attachments),
      opticId = String(normalized.optic || ''),
      optic = opticId ? source.userData?.attachmentVisuals?.[opticId] : null,
      aim = optic?.userData?.aimPoint;
    if (aim?.getWorldPosition) {
      source.updateWorldMatrix(true, true);
      aim.updateWorldMatrix(true, false);
      const p = new graphicsSystem.THREE.Vector3();
      aim.getWorldPosition(p);
      return source.worldToLocal(p);
    }
    const rear = source.userData?.adsSightRear;
    if (rear)
      return new graphicsSystem.THREE.Vector3(Number(rear.x) || 0, Number(rear.y) || 0, Number(rear.z) || 0);
    if (weapon === 'sniper') return new graphicsSystem.THREE.Vector3(0, 0.14, 0.05);
    return null;
  }
  function loadoutPreviewNodePoint(source, node) {
    if (!source || !node?.getWorldPosition) return null;
    source.updateWorldMatrix(true, true);
    const bounds = new graphicsSystem.THREE.Box3(),
      part = new graphicsSystem.THREE.Box3(),
      p = new graphicsSystem.THREE.Vector3();
    // Use the same visibility contract as the visual clone. Effect geometry such
    // as a 24 m laser beam must never move a hardware callout away from its part.
    const visit = (n) => {
      if (n.visible === false || n.userData?.previewSkip) return;
      if (n.isMesh && n.geometry) {
        if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
        if (n.geometry.boundingBox) bounds.union(part.copy(n.geometry.boundingBox).applyMatrix4(n.matrixWorld));
      }
      for (const child of n.children || []) visit(child);
    };
    visit(node);
    if (bounds.isEmpty()) node.getWorldPosition(p);
    else bounds.getCenter(p);
    return source.worldToLocal(p);
  }
  function loadoutPreviewCalloutPoints(source, weapon, attachments) {
    if (!source) return {};
    const normalized = normalizeWeaponAttachments(weapon, attachments),
      visuals = source.userData?.attachmentVisuals || {},
      points = {},
      opticId = String(normalized.optic || ''),
      optic = opticId ? visuals[opticId] : null,
      opticAim = optic?.userData?.aimPoint;
    if(weapon==='soccerBall')return {foot:loadoutPreviewNodePoint(source,visuals[normalized.foot||'plain'])};
    points.optic =
      loadoutPreviewNodePoint(source, opticAim || optic) ||
      (() => {
        const rear = source.userData?.adsSightRear;
        return rear
          ? new graphicsSystem.THREE.Vector3(Number(rear.x) || 0, Number(rear.y) || 0, Number(rear.z) || 0)
          : null;
      })();
    points.muzzle =
      loadoutPreviewNodePoint(source, source.userData?.attachmentFlash) ||
      (() => {
        const m = source.userData?.attachmentMuzzle;
        return m
          ? new graphicsSystem.THREE.Vector3(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0)
          : null;
      })();
    points.barrel = loadoutPreviewNodePoint(source, source.userData?.attachmentBarrel?.mesh);
    points.magazine = loadoutPreviewNodePoint(source, source.userData?.attachmentMagazine);
    const underId = String(normalized.underbarrel || ''),
      under = underId ? visuals[underId] : null;
    points.underbarrel =
      loadoutPreviewNodePoint(source, under) || loadoutPreviewNodePoint(source, source.userData?.fpLeftGrip);
    const stockId = String(normalized.stock || ''),
      stock = source.userData.componentView?.stockSet?.[stockId || 'standard'],
      stockBase = (source.userData?.attachmentStockBaseParts || [])[0];
    points.stock =
      loadoutPreviewNodePoint(source, stock) ||
      loadoutPreviewNodePoint(source, stockBase) ||
      loadoutPreviewNodePoint(source, source.userData?.fpRightGrip);
    return Object.fromEntries(Object.entries(points).filter(([, v]) => v));
  }
  function buildLoadoutPreviewModel(weapon, attachments) {
    const root = new graphicsSystem.THREE.Group(),
      referenceRoot = new graphicsSystem.THREE.Group(),
      sources = graphicsSystem.armoryModelSources(weapon);
    let sightPoint = null,
      calloutPoints = {};
    const appendVisibleSource = (target, source) => {
      const copy = new graphicsSystem.THREE.Group();
      for (const child of source.children) {
        const node = cloneLoadoutPreviewNode(child);
        if (node) copy.add(node);
      }
      target.add(copy);
    };
    const poseAkimbo = (target) => {
      if (weapon === 'akimbo1887') {
        target.children[0].position.x = -0.19;
        target.children[0].rotation.y = 0.08;
        target.children[1].position.x = 0.19;
        target.children[1].rotation.y = -0.08;
      }
    };
    for (const source of sources) {
      modelsSystem.syncWeaponAttachmentVisuals(source, weapon, attachments);
      if (sources.length === 1) {
        sightPoint = loadoutPreviewSightPoint(source, weapon, attachments);
        calloutPoints = loadoutPreviewCalloutPoints(source, weapon, attachments);
      }
      appendVisibleSource(root, source);
      modelsSystem.syncWeaponAttachmentVisuals(source, weapon, {});
      appendVisibleSource(referenceRoot, source);
    }
    poseAkimbo(root);
    poseAkimbo(referenceRoot);
    const frameRoot = referenceRoot.children.length ? referenceRoot : root,
      box = new graphicsSystem.THREE.Box3().setFromObject(frameRoot),
      size = box.getSize(new graphicsSystem.THREE.Vector3()),
      center = box.getCenter(new graphicsSystem.THREE.Vector3()),
      maxDim = Math.max(0.01, size.x, size.y, size.z),
      scale = 2.16 / maxDim;
    root.position.sub(center);
    const wrapper = new graphicsSystem.THREE.Group();
    wrapper.add(root);
    wrapper.scale.setScalar(scale);
    if (sightPoint) wrapper.userData.adsPoint = sightPoint.sub(center).multiplyScalar(scale);
    wrapper.userData.calloutPoints = {};
    for (const [slot, point] of Object.entries(calloutPoints))
      wrapper.userData.calloutPoints[slot] = point.clone().sub(center).multiplyScalar(scale);
    return wrapper;
  }
  function adjustLoadoutPreviewAngle(ctx, horizontalDelta) {
    if (!ctx) return false;
    const delta = Number(horizontalDelta) || 0;
    if (!delta) return false;
    ctx.angle += delta * 0.012;
    ctx.interacted = true;
    return true;
  }
  function createLoadoutPreviewContext(key, canvas) {
    const previewScene = new graphicsSystem.THREE.Scene(),
      previewCamera = new graphicsSystem.THREE.PerspectiveCamera(28, 1, 0.05, 20),
      previewRenderer = new graphicsSystem.THREE.WebGLRenderer({
        canvas: canvas.source || canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    previewRenderer.setPixelRatio(1);
    previewRenderer.outputColorSpace = graphicsSystem.THREE.SRGBColorSpace;
    previewRenderer.toneMapping = graphicsSystem.THREE.ACESFilmicToneMapping;
    previewRenderer.toneMappingExposure = 1.08;
    previewRenderer.setClearColor(0x000000, 0);
    previewCamera.position.set(0, 0.18, 4.6);
    previewCamera.lookAt(0, 0, 0);
    previewScene.add(new graphicsSystem.THREE.HemisphereLight(0xeaf6ff, 0x29322d, 2.5));
    const keyLight = new graphicsSystem.THREE.DirectionalLight(0xffffff, 2.3);
    keyLight.position.set(-3, 4, 4);
    previewScene.add(keyLight);
    const rim = new graphicsSystem.THREE.DirectionalLight(0x9bc7da, 1.1);
    rim.position.set(4, 1, -3);
    previewScene.add(rim);
    const pivot = new graphicsSystem.THREE.Group();
    previewScene.add(pivot);
    const ctx = {
      key,
      canvas,
      scene: previewScene,
      camera: previewCamera,
      renderer: previewRenderer,
      pivot,
      signature: '',
      angle: 0.16,
      dragging: false,
      lastX: 0,
      interacted: false,
      lastRenderedAt: 0,
      adsPreview: loadoutSystem.loadoutPreviewAdsKeys.has(key),
    };
    widgetsSystem.uiGestures.bind(canvas, {
      start: () => {
        ctx.dragging = true;
        ctx.interacted = true;
      },
      move: (state) => adjustLoadoutPreviewAngle(ctx, state.dx),
      finish: () => {
        ctx.dragging = false;
      },
      cancel: () => {
        ctx.dragging = false;
      },
    });
    return ctx;
  }
  async function ensureLoadoutPreviewEngine() {
    if (graphicsSystem.engineReady) return true;
    for (const preview of widgetsSystem.tree.querySelectorAll('[data-loadout-preview]'))
      preview.dataset.previewStatus = 'Preparing 3D preview…';
    const ready = await graphicsSystem.ensureThreeEngine();
    for (const preview of widgetsSystem.tree.querySelectorAll('[data-loadout-preview]'))
      preview.dataset.previewStatus = ready ? '' : '3D preview unavailable';
    return ready;
  }
  function updateLoadoutCalloutLines(key, ctx, model, w, h) {
    const host = widgetsSystem.tree.querySelector(`[data-gunsmith-callouts="${key}"]`);
    if (!host || !model) return;
    host.classList.toggle('ads-hidden', !!ctx.adsPreview);
    if (ctx.adsPreview) return;
    const svg = host.querySelector('.gunsmith-callout-lines');
    if (!svg) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    ctx.pivot.updateMatrixWorld(true);
    ctx.camera.updateMatrixWorld(true);
    const canvasRect = ctx.canvas.getBoundingClientRect(),
      points = model.userData?.calloutPoints || {};
    for (const button of host.querySelectorAll('[data-callout-slot]')) {
      const slot = button.dataset.calloutSlot,
        point = points[slot],
        line = svg.querySelector(`[data-callout-line="${slot}"]`),
        dot = svg.querySelector(`[data-callout-dot="${slot}"]`);
      if (!point || !line) {
        if (line) line.style.display = 'none';
        if (dot) dot.style.display = 'none';
        continue;
      }
      const projected = point.clone();
      ctx.pivot.localToWorld(projected);
      projected.project(ctx.camera);
      const x = (projected.x * 0.5 + 0.5) * w,
        y = (-projected.y * 0.5 + 0.5) * h,
        br = button.getBoundingClientRect(),
        bx = br.left - canvasRect.left + br.width * 0.5,
        by = br.top - canvasRect.top + br.height * 0.5,
        visible =
          projected.z >= -1 &&
          projected.z <= 1 &&
          x >= -w * 0.15 &&
          x <= w * 1.15 &&
          y >= -h * 0.2 &&
          y <= h * 1.2;
      line.style.display = visible ? '' : 'none';
      line.setAttribute('x1', String(x));
      line.setAttribute('y1', String(y));
      line.setAttribute('x2', String(bx));
      line.setAttribute('y2', String(by));
      if (dot) {
        dot.style.display = visible ? '' : 'none';
        dot.setAttribute('cx', String(x));
        dot.setAttribute('cy', String(y));
      }
    }
  }
  function updateLoadoutPreviewFrame(now, dt) {
    if (!graphicsSystem.engineReady || !graphicsSystem.THREE) return;
    for (const [key, desired] of loadoutSystem.loadoutPreviewDesired) {
      const canvas = widgetsSystem.tree.querySelector(`[data-loadout-preview="${key}"]`);
      if (!canvas || !canvas.getClientRects().length || canvas.closest('[hidden]')) continue;
      let ctx = loadoutSystem.loadoutPreviewContexts.get(key);
      if (!ctx) {
        ctx = createLoadoutPreviewContext(key, canvas);
        loadoutSystem.loadoutPreviewContexts.set(key, ctx);
      }
      if (ctx.signature !== desired.signature) {
        while (ctx.pivot.children.length) ctx.pivot.remove(ctx.pivot.children[0]);
        const model = buildLoadoutPreviewModel(desired.weapon, desired.attachments);
        ctx.pivot.add(model);
        ctx.signature = desired.signature;
      }
      const w = Math.max(2, Math.round(canvas.clientWidth || 2)),
        h = Math.max(2, Math.round(canvas.clientHeight || 2));
      if (canvas.width !== w || canvas.height !== h) ctx.renderer.setSize(w, h, false);
      ctx.camera.aspect = w / h;
      ctx.adsPreview = loadoutSystem.loadoutPreviewAdsKeys.has(key);
      const model = ctx.pivot.children[0],
        adsPoint = model?.userData?.adsPoint;
      if (ctx.adsPreview) {
        ctx.camera.fov = 23;
        ctx.camera.position.set(0, 0, 3.75);
        ctx.pivot.rotation.set(0, 0, 0);
        ctx.pivot.position.set(-(adsPoint?.x || 0), -(adsPoint?.y || 0), 0);
      } else {
        ctx.camera.fov = 28;
        ctx.camera.position.set(0, 0.12, Math.max(2.2, 5.8 / Math.max(0.6, ctx.camera.aspect)));
        ctx.camera.lookAt(0, 0, 0);
        ctx.pivot.position.set(0, 0, 0);
        if (!ctx.dragging && !ctx.interacted) ctx.angle += Math.max(0, Number(dt) || 0) * 0.1;
        ctx.pivot.rotation.set(-0.1, Math.PI / 2 + ctx.angle, 0.02);
      }
      ctx.camera.updateProjectionMatrix();
      ctx.renderer.render(ctx.scene, ctx.camera);
      updateLoadoutCalloutLines(key, ctx, model, w, h);
      ctx.lastRenderedAt = now;
    }
  }
  Object.assign(previewSystem, {
    cloneLoadoutPreviewNode,
    buildLoadoutPreviewModel,
    adjustLoadoutPreviewAngle,
    ensureLoadoutPreviewEngine,
    updateLoadoutPreviewFrame,
  });
}
