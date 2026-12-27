import { createAdaptiveQuality, baseGameplayQuality, renderRatio } from './adaptive-quality.js?v=4.14.108';
export function installGraphicsSystem({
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
  ENGINE_MODULE_URL = '../vendor/three.module.min.js?v=4.14.108';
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
    if (!engineOk || !graphicsSystem.graphicsContextAvailable || graphicsSystem.renderer?.getContext?.()?.isContextLost?.()) return false;
    void unlockPromise
      .then((unlocked) => {
        if (unlocked) return soundSystem.warmGameplayAudio(playerSystem.currentWeapon);
      })
      .catch(() => {});
    return true;
  }
  let adaptive, previousQuality, previousPlatform;
  function autoQuality() {
    const platform = identitySystem.performanceConsole ? 'console' : identitySystem.isTouch ? 'touch' : 'desktop';
    if (platform !== previousPlatform) {
      adaptive = createAdaptiveQuality(identitySystem.isTouch, !!identitySystem.performanceConsole);
      previousPlatform = platform;
    }
    return adaptive;
  }
  function gameplayQuality() {
    // Auto never lowers actor detail or changes the visibility of gameplay FX.
    const quality = settingsSystem.playerSettings.graphics;
    return baseGameplayQuality(quality, identitySystem.isTouch || identitySystem.performanceConsole);
  }
  function graphicsPresentation() {
    const quality = settingsSystem.playerSettings.graphics;
    if (quality === 'auto') {
      const p = autoQuality().profile;
      return {
        name: p.name,
        ratio: renderRatio(Math.min(devicePixelRatio || 1, identitySystem.isTouch ? p.touch : p.desktop),
          hudSystem.viewW || globalThis.innerWidth || 1, hudSystem.viewH || globalThis.innerHeight || 1, p.pixels),
        shadows: p.shadows && !identitySystem.isTouch,
        decoration: p.decoration,
      };
    }
    // Manual presets remain detail ceilings. Only reduce world resolution under sustained pressure.
    const high = quality === 'high';
    const controller=autoQuality(), tier=controller.tier;
    const limited=tier<(identitySystem.performanceConsole||identitySystem.isTouch?2:3);
    const budget=controller.profile;
    const cap = quality === 'low' ? 1 : quality === 'medium'
      ? (identitySystem.isTouch ? 1.25 : 1.5) : (identitySystem.isTouch ? 1.5 : 2);
    return {
      name: high ? 'Detail' : quality === 'low' ? 'Performance' : 'Balanced',
      ratio: renderRatio(Math.min(devicePixelRatio || 1, cap, limited?(identitySystem.isTouch?budget.touch:budget.desktop):Infinity), hudSystem.viewW || globalThis.innerWidth || 1,
        hudSystem.viewH || globalThis.innerHeight || 1,
        limited ? (budget.pixels??(tier===0?640*360:tier===1?960*540:1600*900)) : identitySystem.performanceConsole ? (high ? 2560 * 1440 : quality === 'medium' ? 1920 * 1080 : 1280 * 720) : Infinity),
      shadows: high && !identitySystem.isTouch && !limited,
      decoration: quality !== 'low',
    };
  }
  function targetPixelRatio() { return graphicsPresentation().ratio; }
  function applyGraphicsQuality() {
    const quality = settingsSystem.playerSettings.graphics;
    if (previousQuality !== quality) {
      autoQuality().reset();
      previousQuality = quality;
    }
    if (benchmarkSystem.benchmark?.active?.meta &&
        benchmarkSystem.benchmark.active.meta.graphics !== quality)
      benchmarkSystem.benchmark.finish('graphics changed');
    if (!graphicsSystem.renderer) return;
    const profile = graphicsPresentation();
    const renderer = graphicsSystem.renderer;
    if (Math.abs(renderer.getPixelRatio() - profile.ratio) > 0.001)
      renderer.setPixelRatio(profile.ratio);
    const shadowsChanged = renderer.shadowMap.enabled !== profile.shadows;
    renderer.shadowMap.enabled = profile.shadows;
    if (graphicsSystem.worldSunLight && profile.shadows && shadowsChanged)
      graphicsSystem.worldSunLight.shadow.needsUpdate = true;
    scenerySystem.tuneGroundLight();
    scenerySystem.updateDecorativeQuality?.();
    if (hudSystem.hudCanvas) hudSystem.resizeHudOverlay();
  }
  function sampleAdaptiveFrame(dt, eligible) {

    if (autoQuality().sample(dt, eligible && !benchmarkSystem.benchmark.active))
      applyGraphicsQuality();
  }
  Object.assign(graphicsSystem, {
    armoryModelSources,
    ensureThreeEngine,
    prepareGameRuntime,
    targetPixelRatio,
    gameplayQuality,
    isAutoGraphics: () => settingsSystem.playerSettings.graphics === 'auto',
    graphicsPresentation,
    diagnosticTier:()=>adaptive?.tier,
    sampleAdaptiveFrame,
    applyGraphicsQuality,
  });
}
