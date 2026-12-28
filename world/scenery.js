import { baseGameplayQuality } from '../engine/adaptive-quality.js?v=4.14.120';
import {buildDevourerBoundaries} from './devourer-boundaries.js?v=4.14.120';
import { mapDetails } from '../map-detail.js?v=4.14.120';
import { buildMapDetails } from './map-detail-view.js?v=4.14.120';
import { addTreeLine } from './field-art.js?v=4.14.120';
import { addMeadow } from './finish.js?v=4.14.120';
import { createLabelPicker } from '../presentation.js?v=4.14.120';
import { createEffects, indexSurfaces, surfaceLight } from '../environment-fx.js?v=4.14.120';
import { sunlight } from '../lighting.js?v=4.14.120';
import { bakeInteriorLight, interiorLight } from './interior-light.js?v=4.14.120';
import { createSky, createGroundLight } from '../atmosphere.js?v=4.14.120';
import { appendTerrainRoad, roadPolygon, subtractRoadPolygon } from '../road-path.js?v=4.14.120';
import { createMoonSky } from '../mod-environment.js?v=4.14.120';
import { gameModSpec } from '../game-config.js?v=4.14.120';
import {
  authoredRoadSurfacePolicy,
  AUTHORED_ROAD_MARKING_POLICY,
} from '../authored-world-geometry.js?v=4.14.120';
export function installScenerySystem({
  replaysSystem,
  widgetsSystem,
  builderSystem,
  mapsSystem,
  graphicsSystem,
  rulesSystem,
  infectionSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  opticsSystem,
  actorsSystem,
  effectsSystem,
  trajectorySystem,
  minimapSystem,
  lifecycleSystem,
  controllerSystem,
  geometrySystem,
  scenerySystem,
  terrainSystem,
  rewardEffectsSystem,
}) {
  let boundaryRoot, boundaryWorld;
  function updateDevourerBoundaries(active){
    if(!active){if(boundaryRoot)boundaryRoot.visible=false;return;}
    const g=mapsSystem.detailBaseGeometry||mapsSystem.worldGeometry,root=graphicsSystem.worldRoot;
    if(!g||!root||!mapsSystem.activeWorldCollision?.worldBlockerAt)return;
    if(boundaryWorld!==g||boundaryRoot?.parent!==root){
      if(boundaryRoot?.parent===root){root.remove(boundaryRoot);effectsSystem.disposeObject3D(boundaryRoot);}
      boundaryRoot=buildDevourerBoundaries(graphicsSystem.THREE,g,mapsSystem.activeWorldCollision);root.add(boundaryRoot);boundaryWorld=g;
    }
    boundaryRoot.visible=true;
  }
  let worldTextureLoader, groundLight, sunField, panorama, scree, shelterLight, meadow;
  function landscapeTexture(file, wrap) {
    worldTextureLoader ||= new graphicsSystem.THREE.TextureLoader();
    const t = worldTextureLoader.load('textures/' + file);
    t.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    t.wrapS = graphicsSystem.THREE.RepeatWrapping;
    if (wrap) t.wrapT = t.wrapS;
    t.userData.preserveWorldTexture = true;
    return t;
  }
  worldTextureLoader = null;
  scenerySystem.modSkyRoot = null;
  groundLight = null;
  scenerySystem.contacts = null;
  sunField = null;
  function configureWorldTexture(tex, def) {
    tex.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = graphicsSystem.THREE.RepeatWrapping;
    tex.repeat.set(def.repeat[0], def.repeat[1]);
    tex.minFilter = graphicsSystem.THREE.LinearMipmapLinearFilter;
    tex.magFilter = graphicsSystem.THREE.LinearFilter;
    tex.anisotropy = Math.min(
      identitySystem.isTouch ? 1 : 8,
      graphicsSystem.renderer?.capabilities?.getMaxAnisotropy?.() || 1,
    );
    tex.userData.preserveWorldTexture = true;
    return tex;
  }
  function getWorldTexture(name) {
    if (!graphicsSystem.THREE || !name) return null;
    if (geometrySystem.worldTextureCache.has(name)) return geometrySystem.worldTextureCache.get(name);
    const def = geometrySystem.WORLD_TEXTURE_DEFS[name];
    if (!def) return null;
    worldTextureLoader ||= new graphicsSystem.THREE.TextureLoader();
    const tex = configureWorldTexture(
      worldTextureLoader.load(`textures/${def.file}?rev=${geometrySystem.WORLD_TEXTURE_ASSET_REV}`, () => {
        builderSystem.editorThumbnailCache.clear();
        builderSystem.builderSession?.editor.syncUI();
      }),
      def,
    );
    tex.userData.worldTextureName = name;
    geometrySystem.worldTextureCache.set(name, tex);
    return tex;
  }
  function getWorldThermalTexture(name) {
    if (!graphicsSystem.THREE || !name) return null;
    if (geometrySystem.worldThermalTextureCache.has(name))
      return geometrySystem.worldThermalTextureCache.get(name);
    const def = geometrySystem.WORLD_TEXTURE_DEFS[name];
    if (!def) return null;
    worldTextureLoader ||= new graphicsSystem.THREE.TextureLoader();
    const tex = configureWorldTexture(
      worldTextureLoader.load(`textures/thermal/${def.file}?rev=${geometrySystem.WORLD_TEXTURE_ASSET_REV}`),
      def,
    );
    tex.userData.worldThermalTexture = true;
    geometrySystem.worldThermalTextureCache.set(name, tex);
    return tex;
  }
  function worldMat(color, texture, roughness = 0.9, metalness = 0, extra = {}) {
    return new graphicsSystem.THREE.MeshStandardMaterial({
      color,
      map: getWorldTexture(texture),
      roughness,
      metalness,
      ...extra,
    });
  }
  function buildingWallTexture(style) {
    return (
      {
        plaster: 'plaster',
        brick: 'brick',
        stone: 'stone',
        office: 'concrete',
        industrial: 'corrugatedMetal',
        warehouse: 'corrugatedMetal',
        tower: 'stone',
        utility: 'plaster',
      }[style] || 'concrete'
    );
  }
  function updateShadows() {
    if (!scenerySystem.contacts || !sunField) return;
    const power =
      graphicsSystem.worldSunLight.position.y > 0
        ? Math.min(1, graphicsSystem.worldSunLight.intensity / 2.4)
        : 0;
    scenerySystem.contacts(
      actorsSystem.remotes.values(),
      graphicsSystem.camera.position,
      mapsSystem.terrainHeight,
      replaysSystem.replayLocalActor,
      mapsSystem.worldSupportHeight,
      sunField,
      power,
      graphicsSystem.graphicsPresentation().decoration
        ? baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch)
        : 'low',
    );
  }
  function updateDecorativeQuality() {
    if (meadow) meadow.visible = graphicsSystem.graphicsPresentation().decoration;
  }
  function tuneGroundLight() {
    if (groundLight)
      groundLight.strength.value =
        graphicsSystem.renderer.shadowMap.enabled || graphicsSystem.worldSunLight.position.y <= 0
          ? 0
          : Math.min(1, graphicsSystem.worldSunLight.intensity / 2.1);
  }
  function applyWorldEnvironment() {
    if (!graphicsSystem.scene || !graphicsSystem.THREE) return;
    rewardEffectsSystem.restoreSolarEnvironment();
    if (scenerySystem.modSkyRoot) {
      graphicsSystem.scene.remove(scenerySystem.modSkyRoot);
      effectsSystem.disposeObject3D(scenerySystem.modSkyRoot);
      scenerySystem.modSkyRoot = null;
    }
    const moon = gameModSpec(rulesSystem.worldSettings.mod).environment === 'moon',
      depot = mapsSystem.currentMapId === 'depot',
      yard = ['yard','foundry'].includes(mapsSystem.currentMapId),
      rig = mapsSystem.currentMapId === 'rig',
      custom =
        (mapsSystem.currentMapId === 'custom-map' || mapsSystem.currentMapId === 'switchback') &&
        mapsSystem.authoredEnvironment &&
        Object.keys(mapsSystem.authoredEnvironment).length;
    let sky = moon ? 0x02040b : rig ? 0xb9a27f : yard ? 0x7e878d : depot ? 0x89979d : 0x9acde6,
      fogNear = rig ? 72 : yard ? 58 : depot ? 90 : 95,
      fogFar = rig ? 205 : yard ? 145 : depot ? 260 : 285,
      hemiIntensity = moon ? 1.65 : 2.2,
      sunIntensity = moon ? 2.4 : 2.15,
      hemiColor = moon ? 0xb4caff : 0xdaf4ff,
      groundColor = moon ? 0x444b65 : 0x52604c,
      sunColor = moon ? 0xd3e2ff : 0xffffff;
    graphicsSystem.worldSunLight.position.set(26, 38, 18);
    if (!moon && !custom) {
      sky = rig ? 0xeec398 : 0xafa6a6;
      hemiColor = 0xb8d6ff;
      groundColor = 0xad9479;
      hemiIntensity = 2.28;
      sunIntensity = 4.48;
      sunColor = 0xffc38b;
      fogNear = yard ? 14 : rig ? 22 : 24;
      fogFar = yard ? 125 : rig ? 173 : 232;
      graphicsSystem.worldSunLight.position.set(32, 20, 49);
    }
    if (custom && !moon) {
      const e = mapsSystem.authoredEnvironment,
        night = Number(e.sunElevation) < 0,
        storm = e.weather === 'storm',
        overcast = e.weather === 'overcast' || Number(e.cloudAmount) > 0.7;
      if (night) sky = 0x0b1427;
      else if (storm) sky = 0x3d464c;
      else if (overcast) sky = 0x76848a;
      else if (Number(e.sunElevation) < 20) sky = 0xca9167;
      else sky = 0x7eb0cc;
      const fog = Math.max(0, Math.min(0.85, Number(e.fogAmount) || 0));
      fogFar = Math.max(70, 285 - fog * 235);
      fogNear = Math.max(18, fogFar * (0.28 + fog * 0.1));
      hemiIntensity = Math.max(0.35, Math.min(2.7, (Number(e.ambient) || 0.72) * 3));
      sunIntensity = night
        ? 0.55
        : Math.max(0.65, 2.25 * (0.55 + Math.max(0, Number(e.sunElevation) || 0) / 120));
      hemiColor = night ? 0x889bc2 : overcast ? 0xd5e1e4 : 0xdaf4ff;
      const warmMasonry=(mapsSystem.worldGeometry?.STATIC_BOXES||[]).some(o=>o.kind==='ochreWall'||o.kind==='stoneArch');
      groundColor = night ? 0x283044 : warmMasonry ? 0xa88f73 : 0x52604c;
      sunColor = night ? 0xc9d8eb : Number(e.sunElevation) < 20 ? 0xffbe73 : 0xffedbe;
      if (graphicsSystem.worldSunLight) {
        const az = ((Number(e.sunAzimuth) || 0) * Math.PI) / 180,
          el = ((Number(e.sunElevation) || 0) * Math.PI) / 180,
          r = 55;
        graphicsSystem.worldSunLight.position.set(
          Math.cos(el) * Math.cos(az) * r,
          Math.sin(el) * r,
          Math.cos(el) * Math.sin(az) * r,
        );
      }
    }
    if (rulesSystem.currentGameMode() === 'infection' && lifecycleSystem.shell.inMatch) {
      sky = 0x15202a;
      hemiIntensity = infectionSystem.localInfected ? 1.6 : 0.75;
      sunIntensity = 0.6;
      hemiColor = infectionSystem.localInfected ? 0xb8d7aa : 0xc9dbea;
      fogNear = 45;
      fogFar = 170;
    }
    graphicsSystem.scene.background = new graphicsSystem.THREE.Color(sky);
    graphicsSystem.scene.fog = moon ? null : new graphicsSystem.THREE.Fog(sky, fogNear, fogFar);
    if (graphicsSystem.worldHemiLight) {
      graphicsSystem.worldHemiLight.color.set(hemiColor);
      graphicsSystem.worldHemiLight.groundColor.set(groundColor);
      graphicsSystem.worldHemiLight.intensity = hemiIntensity;
      controllerSystem.thermalOpticLightStates.delete(graphicsSystem.worldHemiLight);
    }
    if (graphicsSystem.worldSunLight) {
      graphicsSystem.worldSunLight.color.set(sunColor);
      graphicsSystem.worldSunLight.intensity = sunIntensity;
      controllerSystem.thermalOpticLightStates.delete(graphicsSystem.worldSunLight);
    }
    opticsSystem.thermalOpticBackgroundState = null;
    opticsSystem.thermalOpticFogState = null;
    const dark = sunIntensity < 0.7;
    scenerySystem.modSkyRoot = moon
      ? createMoonSky(graphicsSystem.THREE)
      : createSky(
          graphicsSystem.THREE,
          sky,
          graphicsSystem.worldSunLight.position,
          custom ? Number(mapsSystem.authoredEnvironment.cloudAmount ?? 0.45) : 0.46,
          dark,
          custom ? null : (panorama ??= landscapeTexture('divide.webp', false)),
        );
    graphicsSystem.scene.add(scenerySystem.modSkyRoot);
    const lightDirection = graphicsSystem.worldSunLight.position.clone();
    sunField = sunlight(mapsSystem.worldGeometry.WORLD_PLAYER_COLLIDERS, lightDirection);
    if (!groundLight || !groundLight.direction.equals(lightDirection)) {
      const next = createGroundLight(
        graphicsSystem.THREE,
        mapsSystem.TERRAIN_SIZE,
        mapsSystem.worldGeometry.WORLD_PLAYER_COLLIDERS,
        mapsSystem.terrainHeight,
        lightDirection,
        mapsSystem.worldGeometry,
      );
      if (groundLight) {
        groundLight.map.image = next.map.image;
        groundLight.map.needsUpdate = true;
        next.map.dispose();
      } else groundLight = next;
      groundLight.direction = lightDirection;
    }
    if (graphicsSystem.worldSunLight.castShadow) {
      graphicsSystem.worldSunLight.position.setLength(230);
      graphicsSystem.worldSunLight.shadow.needsUpdate = true;
    }
    tuneGroundLight();
  }
  function buildWorldVisuals() {
    if (!graphicsSystem.scene || !graphicsSystem.THREE) return;
    effectsSystem.surfaceAt = indexSurfaces(
      mapsSystem.worldGeometry.STATIC_PARTS,
      mapsSystem.terrainHeight,
      mapsSystem.worldGeometry,
    );
    if (!effectsSystem.sceneLight) {
      effectsSystem.sceneLight = surfaceLight(graphicsSystem.THREE);
      effectsSystem.liveEffects = createEffects(graphicsSystem.THREE);
      effectsSystem.replayEffects = createEffects(graphicsSystem.THREE);
      effectsSystem.addLiveTransient(effectsSystem.liveEffects.root, 'world-fx');
      graphicsSystem.scene.add(effectsSystem.replayEffects.root);
    }
    trajectorySystem.mapObstacles.length = 0;
    graphicsSystem.worldRoot = new graphicsSystem.THREE.Group();
    graphicsSystem.worldRoot.name = `world:${mapsSystem.currentMapId}`;
    graphicsSystem.scene.add(graphicsSystem.worldRoot);
    const depot = mapsSystem.currentMapId === 'depot',
      yard = ['yard','foundry'].includes(mapsSystem.currentMapId),
      rig = mapsSystem.currentMapId === 'rig';
    groundLight?.map.dispose();
    groundLight = null;
    applyWorldEnvironment();
    addTerrain();
    meadow = null;
    if (mapsSystem.currentMapId === 'highlands' && baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch) !== 'low') {
      meadow = addMeadow(
        graphicsSystem.THREE,
        graphicsSystem.worldRoot,
        mapsSystem.terrainHeight,
        mapsSystem.TERRAIN_SIZE * 0.49,
        groundLight,
      );
      updateDecorativeQuality();
    }
    if (depot || mapsSystem.currentMapId === 'highlands')
      addTreeLine(
        graphicsSystem.THREE,
        graphicsSystem.worldRoot,
        mapsSystem.terrainHeight,
        mapsSystem.TERRAIN_SIZE / 2,
      );
    addRoadsBatch();
    const wallMat = worldMat(
      rig ? 0x6d5d49 : yard ? 0x454c50 : depot ? 0x626a6e : 0xd8d4cc,
      yard ? 'paintedMetal' : rig ? 'stone' : 'concrete',
      0.9,
      yard ? 0.08 : 0,
    );
    terrainSystem.addBoundaryWallsBatch(wallMat);
    const blockMat = worldMat(
      rig ? 0x756a59 : yard ? 0x6f777a : depot ? 0x697983 : 0xb8c0c5,
      'concrete',
      0.88,
      0,
    );
    const pyramidMat = worldMat(rig ? 0x9b8058 : depot ? 0x88775f : 0xc8a86b, 'stone', 0.94, 0);
    terrainSystem.addStaticBoxesBatch(blockMat);
    terrainSystem.addPyramidsBatch(pyramidMat);
    const trunkMat = worldMat(0x60452f, 'bark', 1, 0),
      leafMat = worldMat(depot ? 0x405b3f : 0x315f37, 'foliage', 1, 0),
      bushMat = worldMat(depot ? 0x53664b : 0x3f7441, 'foliage', 1, 0),
      rockMat = worldMat(rig ? 0x8b7459 : depot ? 0x777b78 : 0x6b706f, 'rock', 0.98, 0);
    terrainSystem.addNaturalObstaclesBatch(trunkMat, leafMat, bushMat, rockMat);
    terrainSystem.addBuildingsBatch();
    terrainSystem.addLaddersBatch();
    scenerySystem.mapDetailView = buildMapDetails(graphicsSystem.THREE,graphicsSystem.worldRoot,mapsSystem.detailBaseGeometry||mapsSystem.worldGeometry,mapsSystem.detailState || {});
    const markerMat = worldMat(depot ? 0x303a40 : 0x49606f, 'paintedMetal', 0.78, 0.15);
    if (!yard && !rig) terrainSystem.addMarkersBatch(markerMat);
    shelterLight?.map.dispose();
    shelterLight = interiorLight(graphicsSystem.THREE,bakeInteriorLight(mapsSystem.worldGeometry.STATIC_BOXES || [],mapsSystem.terrainHeight,mapsSystem.TERRAIN_SIZE/2));
    const lit = new Set();
    graphicsSystem.worldRoot.traverse((node) => {
      const mat = node.material;
      if (!mat?.isMeshStandardMaterial || lit.has(mat)) return;
      lit.add(mat);
      shelterLight?.attach(mat);
      effectsSystem.sceneLight.attach(mat);
    });
    minimapSystem.minimapStaticCache = null;
    syncDevouredScenery(mapsSystem.detailState);
    // Publish only a complete scene. Lobby selections may already have changed physics.
    scenerySystem.renderedWorld = {
      root:graphicsSystem.worldRoot, geometry:mapsSystem.detailBaseGeometry || mapsSystem.worldGeometry,
      id:mapsSystem.currentMapId, fingerprint:mapsSystem.activeCustomMapFingerprint,
    };
  }
  function syncDevouredScenery(state={}){
    const T=graphicsSystem.THREE;if(!T)return;
    const hidden=new T.Matrix4().makeScale(0,0,0);
    const vehicleIds=new Map(mapDetails(mapsSystem.detailBaseGeometry||mapsSystem.worldGeometry).vehicles.map(v=>[v.edibleId,v.id]));
    const burntColor=new T.Color(0x3b3029),normalColor=new T.Color(0xffffff);
    graphicsSystem.worldRoot?.traverse(node=>{
      if(node.userData.edibleId){
        const id=node.userData.edibleId;
        node.visible=state[id]!==0;
        if(vehicleIds.has(id)&&node.material?.isMaterial){
          if(!node.userData.intactMaterial){node.material=node.material.clone();node.userData.intactMaterial={color:node.material.color.clone(),map:node.material.map,roughness:node.material.roughness};}
          const burnt=state[vehicleIds.get(id)]===0,original=node.userData.intactMaterial;
          if(burnt!==node.userData.vehicleBurnt){
            node.userData.vehicleBurnt=burnt;
            node.material.color.copy(burnt?burntColor:original.color);node.material.roughness=burnt?.98:original.roughness;
            controllerSystem.thermalOpticMaterialStates?.delete(node.material);
          }
        }
      }
      for(const part of node.userData.edibleInstances||[]){
        const h=state[part.id]===0;
        if(h!==part.hidden){part.hidden=h;node.setMatrixAt(part.index,h?hidden:part.matrix);node.instanceMatrix.needsUpdate=true;}
        if(vehicleIds.has(part.id)){
          const burnt=state[vehicleIds.get(part.id)]===0;
          if(burnt!==part.burnt){part.burnt=burnt;node.setColorAt(part.index,burnt?burntColor:normalColor);node.instanceColor.needsUpdate=true;}
        }
      }
    });
  }
  function rebuildWorldVisuals() {
    scenerySystem.renderedWorld=null;
    scenerySystem.mapDetailView=null;
    if (graphicsSystem.worldRoot) {
      try {
        graphicsSystem.scene.remove(graphicsSystem.worldRoot);
      } catch {}
      effectsSystem.disposeObject3D(graphicsSystem.worldRoot);
      graphicsSystem.worldRoot = null;
    }
    buildWorldVisuals();
    if (builderSystem.collisionOverlayMode !== 'off')
      window.breachCollisionDebug(builderSystem.collisionOverlayMode);
    actorsSystem.clearRemotes();
    effectsSystem.clearBullets();
    effectsSystem.clearThrowables();
    effectsSystem.clearSmokeClouds();
    effectsSystem.clearSceneEffects();
    effectsSystem.clearRocketTrailPuffs();
    trajectorySystem.hideTrajectory();
  }
  function addTerrain() {
    const size = mapsSystem.TERRAIN_SIZE,
      segments = mapsSystem.TERRAIN_SEGMENTS,
      geo = new graphicsSystem.THREE.PlaneGeometry(size, size, segments, segments),
      pos = geo.attributes.position,
      colors = [], groundMaterials = [];
    const theme = mapsSystem.worldGeometry.TERRAIN_THEME || mapsSystem.currentMapId,
      moon = theme === 'moon',
      depot = theme === 'depot',
      yard = theme === 'yard',
      rig = theme === 'rig',
      customMaterials =
        ['custom-map','switchback','foundry'].includes(mapsSystem.currentMapId) && mapsSystem.worldGeometry.AUTHORED_MATERIAL_SURFACE,
      wet = Math.max(0, Math.min(1, Number(mapsSystem.authoredEnvironment?.wetness) || 0)),
      low = new graphicsSystem.THREE.Color(
        moon ? 0x565b62 : rig ? 0x8f7957 : yard ? 0x686c6d : depot ? 0x62655f : 0x587552,
      ),
      mid = new graphicsSystem.THREE.Color(
        moon ? 0x82858b : rig ? 0xa58d66 : yard ? 0x747878 : depot ? 0x777972 : 0x78915f,
      ),
      high = new graphicsSystem.THREE.Color(
        moon ? 0x9b9da2 : rig ? 0xb59a70 : yard ? 0x7d8080 : depot ? 0x756d60 : 0x807a65,
      ),
      peak = new graphicsSystem.THREE.Color(
        moon ? 0xb4b6ba : rig ? 0xc0a77c : yard ? 0x858888 : depot ? 0x8b8375 : 0x9a9586,
      ),
      materialPalette = [
        0x6c7b62, 0x557947, 0x80664a, 0xb79b6b, 0x777a76, 0x858b8c, 0x5f4c3d, 0x696a65, 0xd9e1e2, 0xb49b7a,
      ];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = -pos.getY(i),
        h = mapsSystem.terrainHeight(x, z);
      pos.setZ(i, h);
      let color;
      let materialCode = 0;
      if (customMaterials) {
        const code = Math.max(0, Math.min(9, Math.round(mapsSystem.groundMaterialCode(x, z) || 0)));
        materialCode = code;
        if (code) {
          color = new graphicsSystem.THREE.Color(materialPalette[code]);
          const noise = 0.94 + (Math.sin(x * 1.73 + z * 2.91) + Math.cos(x * 0.57 - z * 1.31)) * 0.025;
          color.multiplyScalar(noise * (1 - wet * 0.18));
        } else {
          color = new graphicsSystem.THREE.Color();
          if (h < 1.5) color.lerpColors(low, mid, graphicsSystem.THREE.MathUtils.clamp((h + 2.4) / 3.9, 0, 1));
          else if (h < 7) color.lerpColors(mid, high, (h - 1.5) / 5.5);
          else color.lerpColors(high, peak, graphicsSystem.THREE.MathUtils.clamp((h - 7) / 6.8, 0, 1));
        }
      } else {
        color = new graphicsSystem.THREE.Color();
        if (h < 1.5) color.lerpColors(low, mid, graphicsSystem.THREE.MathUtils.clamp((h + 2.4) / 3.9, 0, 1));
        else if (h < 7) color.lerpColors(mid, high, (h - 1.5) / 5.5);
        else color.lerpColors(high, peak, graphicsSystem.THREE.MathUtils.clamp((h - 7) / 6.8, 0, 1));
      }
      if (!moon && !customMaterials && mapsSystem.currentMapId !== 'custom-map') {
        const zone =
          Math.sin(0.24 * x + Math.cos(0.27 * z) * 1.1) +
          0.71 * Math.sin(0.19 * z - 0.13 * x) +
          0.4 * Math.cos(0.59 * x + 0.44 * z);
        if (!depot && !rig && !yard) {
          color.r *= 1.15;
          color.g *= 0.86;
          color.b *= 0.78;
        }
        color.multiplyScalar(1.07 + zone * 0.15);
      }
      colors.push(color.r, color.g, color.b);
      groundMaterials.push(materialCode === 9 ? 1 : 0);
    }
    geo.setAttribute('color', new graphicsSystem.THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('sandstone', new graphicsSystem.THREE.Float32BufferAttribute(groundMaterials, 1));
    geo.computeVertexNormals();
    const terrainTexture = makeTerrainTexture(),
      mat = new graphicsSystem.THREE.MeshStandardMaterial({
        vertexColors: true,
        map: terrainTexture,
        roughness: 1,
        metalness: 0,
      }),
      ground = new graphicsSystem.THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    groundLight.apply(
      mat,
      !moon && !customMaterials && mapsSystem.currentMapId !== 'custom-map'
        ? (scree ??= landscapeTexture('scree.webp', true))
        : null,
    );
    if (groundMaterials.includes(1)) {
      const previous = mat.onBeforeCompile, cache = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => cache + '-sandstone-paving-v1';
      mat.onBeforeCompile = function(shader, ...args) {
        previous.call(this, shader, ...args);
        shader.vertexShader = 'attribute float sandstone; varying float vSandstone; varying vec2 vPaving;\n' +
          shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSandstone=sandstone;vPaving=(modelMatrix*vec4(transformed,1.)).xz;');
        shader.fragmentShader = 'varying float vSandstone; varying vec2 vPaving;\n' +
          shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            vec2 p=vPaving/vec2(1.24,.82);
            p.x+=mod(floor(p.y),2.)*.5;
            vec2 tile=floor(p), q=fract(p);
            float grain=fract(sin(dot(tile,vec2(127.1,311.7)))*43758.5453);
            float edge=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
            float joint=smoothstep(.006,.025,edge);
            float paving=mix(.73,.91+grain*.17,joint);
            diffuseColor.rgb*=mix(1.,paving,smoothstep(.38,.62,vSandstone));
          `);
      };
    }
    // The procedural ground tint survives the ordinary thermal texture swap.
    const infrared={value:0}, compile=mat.onBeforeCompile, key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-aerial';
    mat.onBeforeCompile=function(shader,...args){
      compile.call(this,shader,...args);
      shader.uniforms.aerialIR=infrared;
      shader.fragmentShader='uniform float aerialIR;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        'if(aerialIR>0.5) outgoingLight=vec3(dot(outgoingLight,vec3(.21,.72,.07))*2.1+.018);\n#include <opaque_fragment>');
    };
    ground.aerialIR=infrared;
    ground.receiveShadow = !identitySystem.isTouch;
    scenerySystem.terrain = ground;
    graphicsSystem.worldRoot.add(ground);
    hudSystem.labelPicker ??= createLabelPicker(graphicsSystem.THREE);
    hudSystem.labelPicker.setTerrain(ground);
    graphicsSystem.scene.onBeforeRender = hudSystem.labelPicker.prepareTerrain;
  }
  function makeTerrainTexture() {
    const size = 256,
      c = widgetsSystem.tree.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    const image = x.createImageData(size, size),
      theme = mapsSystem.worldGeometry.TERRAIN_THEME || mapsSystem.currentMapId,
      moon = theme === 'moon',
      depot = theme === 'depot',
      yard = theme === 'yard',
      rig = theme === 'rig',
      customMaterials =
        ['custom-map','switchback','foundry'].includes(mapsSystem.currentMapId) && mapsSystem.worldGeometry.AUTHORED_MATERIAL_SURFACE;
    let seed = rig ? 0x9f5e2b : yard ? 0x413c37 : depot ? 0x6d4f23 : 0x51f15e;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let py = 0; py < size; py++)
      for (let px = 0; px < size; px++) {
        const i = (py * size + px) * 4,
          n = rand(),
          wave = Math.sin(px * 0.19 + Math.sin(py * 0.07)) * 5 + Math.cos(py * 0.15) * 4;
        if (moon || customMaterials) {
          const v = Math.max(202, Math.min(246, 226 + (n - 0.5) * 20 + wave * 0.18));
          image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
          image.data[i + 3] = 255;
        } else if (rig && !customMaterials) {
          const v = Math.max(142, Math.min(205, 176 + (n - 0.5) * 34 + wave * 0.42));
          image.data[i] = v;
          image.data[i + 1] = Math.round(v * 0.86);
          image.data[i + 2] = Math.round(v * 0.64);
          image.data[i + 3] = 255;
        } else if (yard) {
          const v = Math.max(118, Math.min(174, 145 + (n - 0.5) * 24 + wave * 0.35));
          image.data[i] = v;
          image.data[i + 1] = v + 2;
          image.data[i + 2] = v + 3;
          image.data[i + 3] = 255;
        } else {
          const v = Math.max(
            depot ? 128 : 168,
            Math.min(depot ? 202 : 238, (depot ? 168 : 211) + (n - 0.5) * (depot ? 36 : 30) + wave),
          );
          image.data[i] = Math.round(v * (depot ? 0.94 : 0.96));
          image.data[i + 1] = Math.round(v * (depot ? 0.93 : 1));
          image.data[i + 2] = Math.round(v * (depot ? 0.89 : 0.88));
          image.data[i + 3] = 255;
        }
      }
    x.putImageData(image, 0, 0);
    if (moon) {
      x.globalAlpha = 0.12;
      x.fillStyle = '#74767b';
      for (let i = 0; i < 520; i++) {
        const px = rand() * size,
          py = rand() * size,
          r = 0.4 + rand() * 1.2;
        x.fillRect(px, py, r, r);
      }
    } else if (rig && !customMaterials) {
      x.globalAlpha = 0.18;
      x.strokeStyle = '#8a7251';
      x.lineWidth = 1;
      for (let i = 0; i < 28; i++) {
        const y = (i * 29 + 13) % size;
        x.beginPath();
        x.moveTo(0, y);
        x.bezierCurveTo(80, y + 3, 170, y - 4, size, y + 2);
        x.stroke();
      }
      x.globalAlpha = 0.2;
      x.fillStyle = '#715d43';
      for (let i = 0; i < 520; i++) {
        const px = rand() * size,
          py = rand() * size,
          r = 0.3 + rand() * 1.0;
        x.fillRect(px, py, r, r);
      }
    } else if (yard) {
      x.globalAlpha = 0.22;
      x.strokeStyle = '#575d60';
      x.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const y = (i * 31 + 9) % size;
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(size, y + ((i % 3) - 1) * 2);
        x.stroke();
      }
      x.globalAlpha = 0.18;
      x.fillStyle = '#4e5355';
      for (let i = 0; i < 420; i++) {
        const px = rand() * size,
          py = rand() * size,
          r = 0.35 + rand() * 1.2;
        x.fillRect(px, py, r, r);
      }
    } else if (!depot && !customMaterials && mapsSystem.currentMapId !== 'custom-map') {
      // Fine broken, wind-aligned tufts in the albedo only; no collision silhouettes.
      for (let i = 0; i < 8300; i++) {
        const x0 = rand() * size,
          y0 = rand() * size;
        x.globalAlpha = 0.1 + rand() * 0.48;
        x.strokeStyle = rand() > 0.45 ? '#82735d' : '#f8e7b4';
        x.lineWidth = 0.4 + rand() * 1.3;
        x.beginPath();
        x.moveTo(x0, y0);
        x.lineTo(x0 + rand() * 3 - 1, y0 + rand() * 3);
        x.stroke();
      }
    } else if (!customMaterials) {
      x.globalAlpha = depot ? 0.28 : 0.22;
      x.strokeStyle = depot ? '#575d5b' : '#758064';
      x.lineWidth = 1;
      for (let i = 0; i < 34; i++) {
        const y = (i * 37) % size;
        x.beginPath();
        x.moveTo(0, y);
        x.bezierCurveTo(70, y + 10, 150, y - 12, size, y + 4);
        x.stroke();
      }
      x.globalAlpha = 0.16;
      x.fillStyle = depot ? '#777064' : '#5d674d';
      for (let i = 0; i < 520; i++) {
        const px = rand() * size,
          py = rand() * size,
          r = 0.4 + rand() * 1.5;
        x.beginPath();
        x.arc(px, py, r, 0, Math.PI * 2);
        x.fill();
      }
    }
    const tex = new graphicsSystem.THREE.CanvasTexture(c);
    tex.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = graphicsSystem.THREE.RepeatWrapping;
    tex.repeat.set(yard ? 34 : rig ? 30 : 28, yard ? 34 : rig ? 30 : 28);
    tex.anisotropy = Math.min(8, graphicsSystem.renderer.capabilities.getMaxAnisotropy?.() || 1);
    tex.userData.preserveWorldTexture = true;
    const tc = widgetsSystem.tree.createElement('canvas');
    tc.width = tc.height = size;
    const tx = tc.getContext('2d');
    tx.drawImage(c, 0, 0);
    const td = tx.getImageData(0, 0, size, size);
    for (let i = 0; i < td.data.length; i += 4) {
      const g = Math.round(td.data[i] * 0.2126 + td.data[i + 1] * 0.7152 + td.data[i + 2] * 0.0722);
      td.data[i] = td.data[i + 1] = td.data[i + 2] = g;
    }
    tx.putImageData(td, 0, 0);
    const thermalTex = new graphicsSystem.THREE.CanvasTexture(tc);
    thermalTex.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    thermalTex.wrapS = thermalTex.wrapT = graphicsSystem.THREE.RepeatWrapping;
    thermalTex.repeat.copy(tex.repeat);
    thermalTex.anisotropy = tex.anisotropy;
    thermalTex.userData.preserveWorldTexture = true;
    thermalTex.userData.worldThermalTexture = true;
    tex.userData.thermalTexture = thermalTex;
    return tex;
  }
  function addStaticInstancedMesh(
    geometry,
    material,
    transforms,
    { castShadow = true, receiveShadow = true } = {},
  ) {
    if (!transforms.length) return null;
    if (geometry.type === 'BoxGeometry' && !geometry.getAttribute('color')) {
      const pos = geometry.getAttribute('position'),
        rgb = [];
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) + 0.5,
          shade = 0.49 + 0.62 * y;
        rgb.push(shade, shade + 0.03 * (1 - y), shade + 0.1 * (1 - y));
      }
      geometry.setAttribute('color', new graphicsSystem.THREE.Float32BufferAttribute(rgb, 3));
    }
    if (!geometry.getAttribute('color') && geometry.type === 'ConeGeometry') {
      const pos = geometry.getAttribute('position'),
        rgb = [];
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) + 0.5;
        rgb.push(0.42 + y * 1.58, 0.54 + y * 1.1, 0.79 + y * 0.59);
      }
      geometry.setAttribute('color', new graphicsSystem.THREE.Float32BufferAttribute(rgb, 3));
    }
    if (geometry.getAttribute('color')) {
      material = material.clone();
      material.vertexColors = true;
    }
    const mesh = new graphicsSystem.THREE.InstancedMesh(geometry, material, transforms.length),
      dummy = new graphicsSystem.THREE.Object3D();
    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      dummy.position.set(t.x || 0, t.y || 0, t.z || 0);
      dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
      dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    const edibleInstances=[];
    for(let i=0;i<transforms.length;i++)if(transforms[i].edibleId){
      const matrix=new graphicsSystem.THREE.Matrix4();mesh.getMatrixAt(i,matrix);
      edibleInstances.push({index:i,id:transforms[i].edibleId,matrix,hidden:false});
    }
    if(edibleInstances.length)mesh.userData.edibleInstances=edibleInstances;
    mesh.instanceMatrix.setUsage(edibleInstances.length?graphicsSystem.THREE.DynamicDrawUsage:graphicsSystem.THREE.StaticDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = castShadow && !identitySystem.isTouch;
    mesh.receiveShadow = receiveShadow && !identitySystem.isTouch;
    // Instance transforms live in the instance buffer. The batch itself
    // stays at the origin even when individual props disappear.
    mesh.updateMatrix();
    mesh.matrixAutoUpdate=false;
    mesh.computeBoundingBox?.();
    mesh.computeBoundingSphere?.();
    graphicsSystem.worldRoot.add(mesh);
    return mesh;
  }
  function appendRoadSurface(data, road, { width = road.d, offset = 0.018, patches = null } = {}) {
    const terrain = {
      TERRAIN_SIZE: mapsSystem.TERRAIN_SIZE,
      TERRAIN_SEGMENTS: mapsSystem.TERRAIN_SEGMENTS,
      terrainHeight: mapsSystem.terrainHeight,
    };
    if (patches) {
      const angle = ((road.rot || 0) * Math.PI) / 180;
      for (const q of patches) {
        const x = q.x || 0,
          z = q.z || 0,
          r = {
            ...road,
            x: road.x + x * Math.cos(angle) - z * Math.sin(angle),
            z: road.z + x * Math.sin(angle) + z * Math.cos(angle),
            w: q.w,
            d: q.d,
          };
        let polygons = [roadPolygon(r)];
        if (road.kind !== 'crosswalk')
          for (const other of mapsSystem.ROADS) {
            if (other === road || (road.sourceRoad != null && other.sourceRoad === road.sourceRoad)) continue;
            if (
              Math.hypot(other.x - r.x, other.z - r.z) >
              (Math.hypot(other.w, other.d) + Math.hypot(r.w, r.d)) / 2
            )
              continue;
            polygons = polygons.flatMap((p) => subtractRoadPolygon(p, roadPolygon(other)));
            if (!polygons.length) break;
          }
        for (const polygon of polygons) appendTerrainRoad(data, polygon, terrain, offset);
      }
      return;
    }
    appendTerrainRoad(data, roadPolygon(road, width), terrain, offset);
    // Cap authored paths at both ends, and bridge every bend on the same terrain surface.
    if (road.pathIndex != null) {
      const a = ((road.rot || 0) * Math.PI) / 180,
        dx = (Math.cos(a) * road.w) / 2,
        dz = (Math.sin(a) * road.w) / 2;
      const final = !mapsSystem.ROADS.some(
        (other) => other.sourceRoad === road.sourceRoad && other.pathIndex > road.pathIndex,
      );
      const centers = [
        {
          x: road.x - dx,
          z: road.z - dz,
        },
        ...(final
          ? [
              {
                x: road.x + dx,
                z: road.z + dz,
              },
            ]
          : []),
      ];
      for (const center of centers) {
        const poly = Array.from(
          {
            length: 20,
          },
          (_, i) => ({
            x: center.x + (Math.cos((i * Math.PI) / 10) * width) / 2,
            z: center.z + (Math.sin((i * Math.PI) / 10) * width) / 2,
          }),
        );
        appendTerrainRoad(data, poly, terrain, offset);
      }
    }
  }
  function roadGeometryFromData(data) {
    const geo = new graphicsSystem.THREE.BufferGeometry();
    geo.setAttribute('position', new graphicsSystem.THREE.Float32BufferAttribute(data.positions, 3));
    geo.setAttribute('uv', new graphicsSystem.THREE.Float32BufferAttribute(data.uvs, 2));
    geo.setIndex(data.indices);
    geo.computeVertexNormals();
    return geo;
  }
  function addRoadsBatch() {
    if (!mapsSystem.ROADS.length) return;
    const colors = {
        street: 0x2e3336,
        alley: 0x3c4244,
        service: 0x353a3d,
        dirt: 0x806b4e,
        sidewalk: 0x777d80,
        crosswalk: 0x44494c,
      },
      groups = new Map(),
      markGroups = new Map(),
      dataFor = (map, key) => {
        if (!map.has(key))
          map.set(key, {
            positions: [],
            uvs: [],
            indices: [],
          });
        return map.get(key);
      };
    for (const road of mapsSystem.ROADS) {
      const kind = colors[road.kind] != null ? road.kind : 'street',
        surface = authoredRoadSurfacePolicy(kind);
      appendRoadSurface(dataFor(groups, kind), road, {
        offset: surface.surfaceOffset,
      });
      const patches = [];
      let markKey = 'white';
      if (kind === 'street' || kind === 'service') {
        markKey = kind === 'street' ? 'yellow' : 'white';
        const dash = 2.1,
          gap = 2.0,
          total = dash + gap;
        for (let start = -(road.distance || 0) % total; start < road.w; start += total) {
          const lo = Math.max(0, start),
            hi = Math.min(road.w, start + dash);
          if (hi > lo)
            patches.push({
              x: -road.w / 2 + (lo + hi) / 2,
              z: 0,
              w: hi - lo,
              d: 0.13,
            });
        }
      } else if (kind === 'crosswalk') {
        const stripeCount = Math.max(3, Math.floor(road.d / 0.65)),
          stripeD = (road.d / stripeCount) * 0.52;
        for (let i = 0; i < stripeCount; i++)
          patches.push({
            x: 0,
            z: -road.d / 2 + ((i + 0.5) * road.d) / stripeCount,
            w: Math.min(road.w, 4.5),
            d: stripeD,
          });
      }
      if (patches.length)
        appendRoadSurface(dataFor(markGroups, markKey), road, {
          offset: AUTHORED_ROAD_MARKING_POLICY.surfaceOffset,
          patches,
        });
    }
    const orderedGroups = [...groups.entries()].sort(
      (a, b) => authoredRoadSurfacePolicy(a[0]).priority - authoredRoadSurfacePolicy(b[0]).priority,
    );
    for (const [kind, data] of orderedGroups) {
      const surface = authoredRoadSurfacePolicy(kind),
        mat = worldMat(colors[kind], 'concrete', kind === 'dirt' ? 1 : 0.98, 0).clone();
      groundLight.apply(mat);
      mat.depthTest = true;
      mat.depthWrite = false;
      mat.depthFunc = graphicsSystem.THREE.LessDepth;
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = surface.polygonOffsetFactor;
      mat.polygonOffsetUnits = surface.polygonOffsetUnits;
      const mesh = new graphicsSystem.THREE.Mesh(roadGeometryFromData(data), mat);
      mesh.receiveShadow = !identitySystem.isTouch;
      mesh.castShadow = false;
      mesh.renderOrder = surface.renderOrder;
      graphicsSystem.worldRoot.add(mesh);
    }
    for (const [key, data] of markGroups) {
      const mat = worldMat(key === 'yellow' ? 0xd0ad49 : 0xd8dcda, 'paintedMetal', 0.92, 0).clone();
      groundLight.apply(mat);
      mat.depthTest = true;
      mat.depthWrite = false;
      mat.depthFunc = graphicsSystem.THREE.LessDepth;
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = AUTHORED_ROAD_MARKING_POLICY.polygonOffsetFactor;
      mat.polygonOffsetUnits = AUTHORED_ROAD_MARKING_POLICY.polygonOffsetUnits;
      const mesh = new graphicsSystem.THREE.Mesh(roadGeometryFromData(data), mat);
      mesh.receiveShadow = false;
      mesh.castShadow = false;
      mesh.renderOrder = AUTHORED_ROAD_MARKING_POLICY.renderOrder;
      graphicsSystem.worldRoot.add(mesh);
    }
  }
  Object.assign(scenerySystem, {
    updateDevourerBoundaries,
    getWorldThermalTexture,
    worldMat,
    buildingWallTexture,
    updateShadows,
    tuneGroundLight,
    updateDecorativeQuality,
    applyWorldEnvironment,
    buildWorldVisuals,
    rebuildWorldVisuals,
    syncDevouredScenery,
    addStaticInstancedMesh,
  });
}
