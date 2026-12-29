import { createContacts } from '../lighting.js?v=4.14.130';
import { WEAPON_ORDER, weaponFamily } from '../game-config.js?v=4.14.130';
export function installGeometrySystem({
  widgetsSystem,
  graphicsSystem,
  identitySystem,
  hudSystem,
  modelsSystem,
  handsSystem,
  geometrySystem,
  scenerySystem,
  touchSystem,
}) {
  geometrySystem.WORLD_TEXTURE_ASSET_REV = 'textures-20260826-1';
  geometrySystem.worldTextureCache = new Map();
  geometrySystem.worldThermalTextureCache = new Map();
  function init3D() {
    graphicsSystem.scene = new graphicsSystem.THREE.Scene();
    graphicsSystem.scene.background = new graphicsSystem.THREE.Color(0x9acde6);
    graphicsSystem.scene.fog = new graphicsSystem.THREE.Fog(0x9acde6, 95, 285);
    const initialView = touchSystem.getViewSize();
    hudSystem.viewW = initialView.w;
    hudSystem.viewH = initialView.h;
    graphicsSystem.camera = new graphicsSystem.THREE.PerspectiveCamera(
      70,
      hudSystem.viewW / hudSystem.viewH,
      0.05,
      360,
    );
    graphicsSystem.camera.rotation.order = 'YXZ';
    graphicsSystem.renderer = new graphicsSystem.THREE.WebGLRenderer({
      canvas: widgetsSystem.canvas,
      antialias: !identitySystem.performanceConsole,
      powerPreference: 'high-performance',
    });
    graphicsSystem.renderer.setPixelRatio(1);
    graphicsSystem.renderer.setSize(hudSystem.viewW, hudSystem.viewH, false);
    graphicsSystem.renderer.outputColorSpace = graphicsSystem.THREE.SRGBColorSpace;
    graphicsSystem.renderer.shadowMap.enabled = false;
    graphicsSystem.renderer.shadowMap.type = graphicsSystem.THREE.PCFShadowMap;
    graphicsSystem.renderer.toneMapping = graphicsSystem.THREE.ACESFilmicToneMapping;
    graphicsSystem.renderer.toneMappingExposure = 1.05;
    graphicsSystem.applyGraphicsQuality();
    hudSystem.initHudOverlay();
    graphicsSystem.worldHemiLight = new graphicsSystem.THREE.HemisphereLight(0xdaf4ff, 0x52604c, 2.2);
    graphicsSystem.scene.add(graphicsSystem.worldHemiLight);
    graphicsSystem.worldSunLight = new graphicsSystem.THREE.DirectionalLight(0xffffff, 2.15);
    graphicsSystem.worldSunLight.position.set(26, 38, 18);
    graphicsSystem.worldSunLight.castShadow = !identitySystem.isTouch;
    if (!identitySystem.isTouch) {
      graphicsSystem.worldSunLight.shadow.mapSize.set(1536, 1536);
      graphicsSystem.worldSunLight.shadow.camera.left = -125;
      graphicsSystem.worldSunLight.shadow.camera.right = 125;
      graphicsSystem.worldSunLight.shadow.camera.top = 125;
      graphicsSystem.worldSunLight.shadow.camera.bottom = -125;
      graphicsSystem.worldSunLight.shadow.camera.near = 5;
      graphicsSystem.worldSunLight.shadow.camera.far = 460;
      graphicsSystem.worldSunLight.shadow.autoUpdate = false;
      graphicsSystem.worldSunLight.shadow.radius = 0.82;
      graphicsSystem.worldSunLight.shadow.camera.updateProjectionMatrix();
      graphicsSystem.worldSunLight.shadow.bias = -0.00035;
    }
    graphicsSystem.scene.add(graphicsSystem.worldSunLight);
    scenerySystem.contacts = createContacts(graphicsSystem.THREE, graphicsSystem.scene);
    scenerySystem.buildWorldVisuals();
    graphicsSystem.weaponViews = Object.fromEntries(
      WEAPON_ORDER.filter((id) => id !== 'akimbo1887').map((id) => [
        id,
        modelsSystem.buildArsenalWeapon(id, weaponFamily(id) === 'battleRifle' ? 0.8 : 1),
      ]),
    );
    for (const view of Object.values(graphicsSystem.weaponViews)) view.group.visible = false;
    graphicsSystem.pistolGroup = graphicsSystem.weaponViews.pistol.group;
    graphicsSystem.pistolGroup.visible = false;
    graphicsSystem.pistolFlash = graphicsSystem.weaponViews.pistol.flash;
    graphicsSystem.pistolMag = graphicsSystem.weaponViews.pistol.mag;
    graphicsSystem.assaultGroup = graphicsSystem.weaponViews.assault.group;
    graphicsSystem.assaultGroup.visible = false;
    graphicsSystem.assaultFlash = graphicsSystem.weaponViews.assault.flash;
    graphicsSystem.assaultMag = graphicsSystem.weaponViews.assault.mag;
    graphicsSystem.umpGroup = graphicsSystem.weaponViews.ump.group;
    graphicsSystem.umpGroup.visible = false;
    graphicsSystem.umpFlash = graphicsSystem.weaponViews.ump.flash;
    graphicsSystem.umpMag = graphicsSystem.weaponViews.ump.mag;
    graphicsSystem.machineGunGroup = graphicsSystem.weaponViews.machineGun.group;
    graphicsSystem.machineGunGroup.visible = false;
    graphicsSystem.machineGunFlash = graphicsSystem.weaponViews.machineGun.flash;
    graphicsSystem.machineGunBox = graphicsSystem.weaponViews.machineGun.mag;
    graphicsSystem.shotgunGroup = graphicsSystem.weaponViews.shotgun.group;
    graphicsSystem.shotgunGroup.visible = false;
    graphicsSystem.shotgunFlash = graphicsSystem.weaponViews.shotgun.flash;
    graphicsSystem.semiShotgunGroup = graphicsSystem.weaponViews.semiShotgun.group;
    graphicsSystem.semiShotgunGroup.visible = false;
    graphicsSystem.semiShotgunFlash = graphicsSystem.weaponViews.semiShotgun.flash;
    graphicsSystem.semiShotgunMag = graphicsSystem.weaponViews.semiShotgun.mag;
    graphicsSystem.battleRifleGroup = graphicsSystem.weaponViews.battleRifle.group;
    graphicsSystem.battleRifleGroup.visible = false;
    graphicsSystem.sniperGroup = graphicsSystem.weaponViews.sniper.group;
    graphicsSystem.sniperGroup.visible = false;
    graphicsSystem.sniperFlash = graphicsSystem.weaponViews.sniper.flash;
    graphicsSystem.grenadeLauncherGroup = graphicsSystem.weaponViews.grenadeLauncher.group;
    graphicsSystem.grenadeLauncherGroup.visible = false;
    graphicsSystem.grenadeLauncherFlash = graphicsSystem.weaponViews.grenadeLauncher.flash;
    graphicsSystem.rpgGroup = graphicsSystem.weaponViews.rpg.group;
    graphicsSystem.rpgGroup.visible = false;
    graphicsSystem.rpgFlash = graphicsSystem.weaponViews.rpg.flash;
    graphicsSystem.battleRifleView = graphicsSystem.weaponViews.battleRifle;
    graphicsSystem.shotgunPump = graphicsSystem.weaponViews.shotgun.pump;
    graphicsSystem.sniperBolt = graphicsSystem.weaponViews.sniper.bolt;
    graphicsSystem.machineGunBolt = graphicsSystem.weaponViews.machineGun.bolt;
    graphicsSystem.weaponViews.akimbo1887 = modelsSystem.buildArsenalWeapon('akimbo1887');
    graphicsSystem.weaponViews.akimboLeft = modelsSystem.buildArsenalWeapon('akimbo1887');
    graphicsSystem.akimboLeftGroup = graphicsSystem.weaponViews.akimboLeft.group;
    graphicsSystem.akimboRightGroup = graphicsSystem.weaponViews.akimbo1887.group;
    graphicsSystem.akimboLeftFlash = graphicsSystem.weaponViews.akimboLeft.flash;
    graphicsSystem.akimboRightFlash = graphicsSystem.weaponViews.akimbo1887.flash;
    graphicsSystem.akimboLeftLever = graphicsSystem.weaponViews.akimboLeft.lever;
    graphicsSystem.akimboRightLever = graphicsSystem.weaponViews.akimbo1887.lever;
    graphicsSystem.akimboLeftGroup.visible = graphicsSystem.akimboRightGroup.visible = false;
    modelsSystem.syncLocalAttachmentVisuals();
    graphicsSystem.camera.add(...Object.values(graphicsSystem.weaponViews).map((v) => v.group));
    handsSystem.initFirstPersonHandRig();
    // First-person traversal view model. Keep this geometry entirely in camera
    // space and well in front of the near plane. The old capsule arms extended
    // back toward the eye and could fill the screen during mantle/vault motion,
    // creating the appearance that the camera had entered the player's body.
    graphicsSystem.mantleHands = new graphicsSystem.THREE.Group();
    const mantleGloveMat = new graphicsSystem.THREE.MeshStandardMaterial({
      color: 0x171c20,
      roughness: 0.92,
      depthTest: false,
      depthWrite: false,
    });
    const mantleSleeveMat = new graphicsSystem.THREE.MeshStandardMaterial({
      color: 0x344047,
      roughness: 0.96,
      depthTest: false,
      depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const limb = new graphicsSystem.THREE.Group();
      const forearm = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.038, 0.05, 0.3, 8),
        mantleSleeveMat,
      );
      forearm.rotation.x = Math.PI / 2;
      forearm.position.set(0, -0.035, 0.1);
      forearm.renderOrder = 1000;
      const hand = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.SphereGeometry(0.05, 10, 7),
        mantleGloveMat,
      );
      hand.scale.set(1.12, 0.66, 1.24);
      hand.position.set(0, 0.025, -0.105);
      hand.renderOrder = 1001;
      limb.position.set(side * 0.27, -0.34, -0.82);
      limb.rotation.z = side * 0.06;
      limb.userData.side = side;
      limb.userData.forearm = forearm;
      limb.userData.hand = hand;
      limb.add(forearm, hand);
      const claws = new graphicsSystem.THREE.Group();
      claws.visible = false;
      const clawMat = new graphicsSystem.THREE.MeshStandardMaterial({
        color: 0x9ba778,
        roughness: 0.8,
        depthTest: false,
        depthWrite: false,
      });
      for (let i = 0; i < 3; i++) {
        const claw = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.ConeGeometry(0.013, 0.14, 5),
          clawMat,
        );
        claw.rotation.x = -Math.PI / 2;
        claw.position.set((i - 1) * 0.031, 0.018, -0.21);
        claw.renderOrder = 1002;
        claws.add(claw);
      }
      limb.userData.claws = claws;
      limb.add(claws);
      graphicsSystem.mantleHands.add(limb);
    }
    graphicsSystem.mantleHands.visible = false;
    graphicsSystem.mantleHands.renderOrder = 1000;
    graphicsSystem.camera.add(graphicsSystem.mantleHands);
    graphicsSystem.scene.add(graphicsSystem.camera);
  }
  geometrySystem.WORLD_TEXTURE_DEFS = Object.freeze({
    concrete: Object.freeze({
      file: 'concrete.png',
      repeat: [2.4, 2.4],
    }),
    plaster: Object.freeze({
      file: 'plaster.png',
      repeat: [2.8, 2.8],
    }),
    brick: Object.freeze({
      file: 'brick.png',
      repeat: [2.0, 2.0],
    }),
    stone: Object.freeze({
      file: 'stone.png',
      repeat: [2.2, 2.2],
    }),
    paintedMetal: Object.freeze({
      file: 'painted_metal.png',
      repeat: [3.0, 3.0],
    }),
    corrugatedMetal: Object.freeze({
      file: 'corrugated_metal.png',
      repeat: [4.0, 2.0],
    }),
    rustedMetal: Object.freeze({
      file: 'rusted_metal.png',
      repeat: [3.0, 3.0],
    }),
    charredMetal: Object.freeze({
      file: 'charred_metal.png',
      repeat: [3.0, 3.0],
    }),
    wood: Object.freeze({
      file: 'wood.png',
      repeat: [2.0, 3.0],
    }),
    sandbag: Object.freeze({
      file: 'sandbag_fabric.png',
      repeat: [4.0, 4.0],
    }),
    bark: Object.freeze({
      file: 'bark.png',
      repeat: [2.0, 3.0],
    }),
    foliage: Object.freeze({
      file: 'foliage.png',
      repeat: [3.0, 3.0],
    }),
    rock: Object.freeze({
      file: 'rock.png',
      repeat: [2.0, 2.0],
    }),
    glass: Object.freeze({
      file: 'glass_grime.png',
      repeat: [2.0, 2.0],
    }),
  });
  Object.assign(geometrySystem, { init3D });
}
