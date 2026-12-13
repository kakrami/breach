export function installGraphicsSystem({
  builderSystem,
  graphicsSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  playerSystem,
  movementSystem,
  soundSystem,
  benchmarkSystem,
  lifecycleSystem,
  roomsSystem,
  modelsSystem,
  geometrySystem,
  scenerySystem,
}) {
  let armoryWeaponViews,
    akimboLeftBarrel,
    akimboRightBarrel,
    akimboLeftStock,
    akimboRightStock,
    ENGINE_MODULE_URL,
    engineLoadPromise;
  graphicsSystem.THREE = null;
  graphicsSystem.weaponViews = {};
  armoryWeaponViews = new Map();
  graphicsSystem.scene = undefined;
  graphicsSystem.camera = undefined;
  graphicsSystem.renderer = undefined;
  graphicsSystem.clock = undefined;
  graphicsSystem.worldRoot = undefined;
  graphicsSystem.worldHemiLight = undefined;
  graphicsSystem.worldSunLight = undefined;
  graphicsSystem.pistolGroup = undefined;
  graphicsSystem.pistolFlash = undefined;
  graphicsSystem.pistolMag = undefined;
  graphicsSystem.akimboLeftGroup = undefined;
  graphicsSystem.akimboRightGroup = undefined;
  graphicsSystem.akimboLeftFlash = undefined;
  graphicsSystem.akimboRightFlash = undefined;
  graphicsSystem.akimboLeftLever = undefined;
  graphicsSystem.akimboRightLever = undefined;
  graphicsSystem.assaultGroup = undefined;
  graphicsSystem.assaultFlash = undefined;
  graphicsSystem.assaultMag = undefined;
  graphicsSystem.umpGroup = undefined;
  graphicsSystem.umpFlash = undefined;
  graphicsSystem.umpMag = undefined;
  graphicsSystem.machineGunGroup = undefined;
  graphicsSystem.machineGunFlash = undefined;
  graphicsSystem.machineGunBox = undefined;
  graphicsSystem.machineGunBolt = undefined;
  graphicsSystem.shotgunGroup = undefined;
  graphicsSystem.shotgunFlash = undefined;
  graphicsSystem.shotgunPump = undefined;
  graphicsSystem.semiShotgunGroup = undefined;
  graphicsSystem.semiShotgunFlash = undefined;
  graphicsSystem.semiShotgunMag = undefined;
  graphicsSystem.battleRifleGroup = undefined;
  graphicsSystem.battleRifleView = undefined;
  graphicsSystem.sniperGroup = undefined;
  graphicsSystem.sniperFlash = undefined;
  graphicsSystem.sniperBolt = undefined;
  graphicsSystem.grenadeLauncherGroup = undefined;
  graphicsSystem.grenadeLauncherFlash = undefined;
  graphicsSystem.rpgGroup = undefined;
  graphicsSystem.rpgFlash = undefined;
  graphicsSystem.mantleHands = undefined;
  graphicsSystem.firstPersonHands = undefined;
  graphicsSystem.fpLeftHand = undefined;
  graphicsSystem.fpRightHand = undefined;
  graphicsSystem.fpLeftForearm = undefined;
  graphicsSystem.fpRightForearm = undefined;
  graphicsSystem.fpEquipmentProp = undefined;
  graphicsSystem.fpRigScratch = undefined;
  graphicsSystem.graphicsContextAvailable = true;
  ENGINE_MODULE_URL = '../vendor/three.module.min.js?v=3.0.0';
  graphicsSystem.engineReady = false;
  engineLoadPromise = null;
  graphicsSystem.engineInitialized = false;
  function armoryModelSources(weapon) {
    if (!armoryWeaponViews.has(weapon))
      armoryWeaponViews.set(
        weapon,
        (weapon === 'akimbo1887' ? [0, 1] : [0]).map(() => modelsSystem.buildArsenalWeapon(weapon).group),
      );
    return armoryWeaponViews.get(weapon);
  }
  async function ensureThreeEngine() {
    if (graphicsSystem.engineReady) return true;
    if (engineLoadPromise) return engineLoadPromise;
    engineLoadPromise = (async () => {
      try {
        const mod = await import(ENGINE_MODULE_URL);
        builderSystem.EditorScene ||= (await import('../editor-scene.js?v=3.0.0')).EditorScene;
        if (!mod?.WebGLRenderer || !mod?.Scene || !mod?.Vector3)
          throw new Error('Bundled 3D engine is invalid');
        graphicsSystem.THREE = mod;
        movementSystem.position = new graphicsSystem.THREE.Vector3(0, 0, 0);
        if (!graphicsSystem.engineInitialized) {
          geometrySystem.init3D();
          graphicsSystem.engineInitialized = true;
          hudSystem.onResize();
        }
        graphicsSystem.engineReady = true;
        return true;
      } catch (error) {
        console.error('Breach could not initialize its bundled 3D engine.', error);
        const webglError = /webgl|context/i.test(String(error?.message || error));
        if (!lifecycleSystem.shell.inMatch)
          roomsSystem.setStatus(webglError ? 'WEBGL2 UNAVAILABLE' : '3D ENGINE UNAVAILABLE', 'error');
        return false;
      }
    })().finally(() => {
      engineLoadPromise = null;
    });
    return engineLoadPromise;
  }
  async function prepareGameRuntime() {
    // Keep decoding work out of live gameplay. Only the small movement/current-
    // weapon set is warmed before play; everything else stays lazy on first use.
    const unlockPromise = soundSystem.ensureAudio();
    const engineOk = await ensureThreeEngine();
    if (!engineOk) return false;
    void unlockPromise
      .then((unlocked) => {
        if (unlocked) return soundSystem.warmGameplayAudio(playerSystem.currentWeapon);
      })
      .catch(() => {});
    return true;
  }
  function targetPixelRatio() {
    const quality = settingsSystem.playerSettings.graphics,
      maxRatio =
        quality === 'low'
          ? 1
          : quality === 'medium'
            ? identitySystem.isTouch
              ? 1.25
              : 1.5
            : identitySystem.isTouch
              ? 1.5
              : 2;
    return Math.min(devicePixelRatio || 1, maxRatio);
  }
  function applyGraphicsQuality() {
    if (
      benchmarkSystem.benchmark.active?.meta &&
      benchmarkSystem.benchmark.active.meta.graphics !== settingsSystem.playerSettings.graphics
    )
      benchmarkSystem.benchmark.finish('graphics changed');
    if (!graphicsSystem.renderer) return;
    const ratio = targetPixelRatio();
    if (Math.abs(graphicsSystem.renderer.getPixelRatio() - ratio) > 0.001)
      graphicsSystem.renderer.setPixelRatio(ratio);
    graphicsSystem.renderer.shadowMap.enabled =
      settingsSystem.playerSettings.graphics === 'high' && !identitySystem.isTouch;
    if (graphicsSystem.worldSunLight && graphicsSystem.renderer.shadowMap.enabled)
      graphicsSystem.worldSunLight.shadow.needsUpdate = true;
    scenerySystem.tuneGroundLight();
    if (hudSystem.hudCanvas) hudSystem.resizeHudOverlay();
  }
  Object.assign(graphicsSystem, {
    armoryModelSources,
    ensureThreeEngine,
    prepareGameRuntime,
    targetPixelRatio,
    applyGraphicsQuality,
  });
}
