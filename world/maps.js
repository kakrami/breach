import * as HighlandsGeometry from '../world-geometry.js?v=4.14.130';
import * as DepotGeometry from '../world-geometry-depot.js?v=4.14.130';
import * as YardGeometry from '../world-geometry-yard.js?v=4.14.130';
import * as MoonGeometry from '../world-geometry-moon.js?v=4.14.130';
import * as MoonWorldCollision from '../world-collision-moon.js?v=4.14.130';
import * as RigGeometry from '../world-geometry-rig.js?v=4.14.130';
import * as HighlandsWorldCollision from '../world-collision.js?v=4.14.130';
import * as DepotWorldCollision from '../world-collision-depot.js?v=4.14.130';
import * as YardWorldCollision from '../world-collision-yard.js?v=4.14.130';
import * as RigWorldCollision from '../world-collision-rig.js?v=4.14.130';
import { DEFAULT_MAP_ID, normalizeMapId, mapSpec } from '../game-config.js?v=4.14.130';
import { createProjectileCollisionGrid } from '../collision-grid.js?v=4.14.130';
import { CUSTOM_MAP_DEFINITION } from '../authored-map-custom.js?v=4.14.130';
import { createAuthoredWorldGeometry } from '../authored-world-geometry.js?v=4.14.130';
import { createAuthoredWorldCollision } from '../authored-world-collision.js?v=4.14.130';
import {
  sanitizeUploadedMapDefinition,
  customMapSummary,
  customMapFingerprint,
} from '../uploaded-map.js?v=4.14.130';
import { geometryWithBrokenCover, isSolidDetailId } from '../map-detail.js?v=4.14.130';
import { compileInfectionWorld } from '../infection-world.js?v=4.14.130';
import { SWITCHBACK_MAP } from '../authored-map-switchback.js?v=4.14.130';
import { FOUNDRY_MAP } from '../authored-map-foundry.js?v=4.14.130';
export function installMapsSystem({
  builderSystem,
  preferencesSystem,
  mapsSystem,
  graphicsSystem,
  infectionSystem,
  hudSystem,
  feedbackSystem,
  lobbySystem,
  trajectorySystem,
  minimapSystem,
  scenerySystem,
}) {
  let FALLBACK_CUSTOM_MAP_DEFINITION, initialCustom;
  mapsSystem.customMapLoaded = false;
  mapsSystem.customMapSource = 'fallback';
  mapsSystem.activeCustomMapFingerprint = '';
  function compileCustomClientBundle(definition) {
    const safe = sanitizeUploadedMapDefinition(definition),
      geometry = createAuthoredWorldGeometry(safe),
      collision = createAuthoredWorldCollision(geometry);
    return {
      safe,
      bundle: Object.freeze({
        geometry,
        collision,
      }),
      summary: customMapSummary(safe),
      fingerprint: customMapFingerprint(safe),
    };
  }
  function installCustomMapDefinition(raw, { persist = false, source = 'local', quiet = false } = {}) {
    const safe = sanitizeUploadedMapDefinition(raw),
      fingerprint = customMapFingerprint(safe);
    let summary;
    if (mapsSystem.customMapLoaded && fingerprint === mapsSystem.customMapFingerprintValue) {
      mapsSystem.customMapDefinition = safe;
      summary = customMapSummary(safe);
    } else {
      const geometry = createAuthoredWorldGeometry(safe),
        collision = createAuthoredWorldCollision(geometry);
      mapsSystem.customMapDefinition = safe;
      mapsSystem.customMapFingerprintValue = fingerprint;
      mapsSystem.CLIENT_WORLD_BUNDLES['custom-map'] = Object.freeze({
        geometry,
        collision,
      });
      minimapSystem.minimapStaticCache = null;
      summary = customMapSummary(safe);
    }
    mapsSystem.customMapLoaded = true;
    mapsSystem.customMapSource = source;
    if (persist) {
      try {
        preferencesSystem.preferences.setItem('breachCustomMap', JSON.stringify(safe));
      } catch {}
    }
    lobbySystem.updateCustomMapLobbyUi?.();
    if (!quiet) feedbackSystem.showToast?.(`CUSTOM MAP LOADED · ${summary.name}`);
    return summary;
  }
  function restoreSavedCustomMap() {
    try {
      const raw = preferencesSystem.preferences.getItem('breachCustomMap');
      if (!raw) return false;
      installCustomMapDefinition(JSON.parse(raw), {
        persist: false,
        source: 'saved',
        quiet: true,
      });
      return true;
    } catch {
      try {
        preferencesSystem.preferences.removeItem?.('breachCustomMap');
      } catch {}
      return false;
    }
  }
  function displayMapSpec(value) {
    const id = normalizeMapId(value);
    if (id === 'custom-map' && mapsSystem.customMapLoaded) {
      const base = mapSpec(id),
        name = String(mapsSystem.customMapDefinition?.meta?.name || 'CUSTOM MAP').slice(0, 64);
      return {
        ...base,
        name,
        short: name.length > 18 ? name.slice(0, 17) + '…' : name,
      };
    }
    return mapSpec(id);
  }
  function worldBlockedAt(...args) {
    return mapsSystem.activeWorldCollision.worldBlockedAt(...args);
  }
  function worldMoveBlockedAt(...args) {
    return mapsSystem.activeWorldCollision.worldMoveBlockedAt(...args);
  }
  function worldHeightExpansionBlockedAt(...args) {
    return mapsSystem.activeWorldCollision.worldHeightExpansionBlockedAt(...args);
  }
  function findTraversalCandidate(...args) {
    return mapsSystem.activeWorldCollision.findTraversalCandidate(...args);
  }

  // Change only this line if Cloudflare gives your Worker a different URL.
  function rebuildTrajectoryCollision() {
    trajectorySystem.trajectoryCollision = createProjectileCollisionGrid({
      staticBoxes: mapsSystem.STATIC_BOXES,
      staticColliders: mapsSystem.STATIC_PROJECTILE_COLLIDERS,
      pyramids: mapsSystem.PYRAMIDS,
      naturalObstacles: mapsSystem.NATURAL_OBSTACLES,
      buildingParts: mapsSystem.BUILDING_PARTS,
      terrainHeight: mapsSystem.terrainHeight,
      naturalGroundBase: mapsSystem.naturalGroundBase,
      cellSize: 8,
      cellHeight: 3,
    });
  }
  function applyWorldGeometry(geometry, collision) {
    mapsSystem.ARENA_LIMIT = geometry.ARENA_LIMIT;
    mapsSystem.worldGeometry = geometry;
    mapsSystem.detailBaseGeometry=geometry;
    infectionSystem.infectionFieldView.dispose();
    infectionSystem.infectionBaseWorld = null;
    infectionSystem.infectionFieldCompiled = null;
    infectionSystem.infectionFieldKey = '';
    infectionSystem.infectionFieldData = {
      sockets: [],
      barricades: [],
      supplies: [],
      ladders: [],
      pings: [],
    };
    mapsSystem.activeWorldCollision = collision;
    mapsSystem.ROADS = mapsSystem.worldGeometry.ROADS || [];
    mapsSystem.STATIC_BOXES = mapsSystem.worldGeometry.STATIC_BOXES;
    mapsSystem.STATIC_PROJECTILE_COLLIDERS = mapsSystem.worldGeometry.STATIC_PROJECTILE_COLLIDERS || null;
    mapsSystem.BUILDINGS = mapsSystem.worldGeometry.BUILDINGS;
    mapsSystem.PYRAMIDS = mapsSystem.worldGeometry.PYRAMIDS;
    mapsSystem.NATURAL_OBSTACLES = mapsSystem.worldGeometry.NATURAL_OBSTACLES;
    mapsSystem.LADDERS = mapsSystem.worldGeometry.LADDERS || [];
    mapsSystem.TERRAIN_SIZE = mapsSystem.worldGeometry.TERRAIN_SIZE;
    mapsSystem.TERRAIN_SEGMENTS = mapsSystem.worldGeometry.TERRAIN_SEGMENTS;
    mapsSystem.BUILDING_GEOMETRY = mapsSystem.worldGeometry.BUILDING_GEOMETRY;
    mapsSystem.BUILDING_PARTS = mapsSystem.worldGeometry.BUILDING_PARTS;
    mapsSystem.terrainHeight = mapsSystem.worldGeometry.terrainHeight;
    mapsSystem.naturalGroundBase = mapsSystem.worldGeometry.naturalGroundBase;
    mapsSystem.worldSupportHeight = mapsSystem.worldGeometry.worldSupportHeight;
    mapsSystem.worldStepUpHeight = mapsSystem.worldGeometry.worldStepUpHeight;
    mapsSystem.resolveCeilingCollision = (...args) => mapsSystem.activeWorldCollision.resolveCeilingCollision(...args);
    mapsSystem.groundMaterialCode = mapsSystem.worldGeometry.groundMaterialCode || (() => 0);
    mapsSystem.authoredEnvironment = mapsSystem.worldGeometry.AUTHORED_ENVIRONMENT || null;
    rebuildTrajectoryCollision();
    minimapSystem.minimapStaticCache = null;
    hudSystem.invalidate();
  }
  function worldReady() {
    const built=scenerySystem.renderedWorld;
    return !!built && built.root===graphicsSystem.worldRoot && built.root.parent===graphicsSystem.scene &&
      built.id===mapsSystem.currentMapId && built.fingerprint===mapsSystem.activeCustomMapFingerprint &&
      built.geometry===(mapsSystem.detailBaseGeometry||mapsSystem.worldGeometry);
  }
  function ensureWorldReady() {
    if (!graphicsSystem.engineInitialized || !graphicsSystem.scene || builderSystem.builderSession) return false;
    if (!worldReady()) scenerySystem.rebuildWorldVisuals();
    return worldReady();
  }
  function setActiveMap(value, { rebuild = true } = {}) {
    if (builderSystem.builderSession) {
      builderSystem.builderSession.map = normalizeMapId(value);
      return false;
    }
    const nextId = normalizeMapId(value),
      nextCustomFingerprint = nextId === 'custom-map' ? mapsSystem.customMapFingerprintValue : '',
      changed =
        nextId !== mapsSystem.currentMapId ||
        (nextId === 'custom-map' && nextCustomFingerprint !== mapsSystem.activeCustomMapFingerprint);
    if (changed) mapsSystem.detailState = {};
    mapsSystem.currentMapId = nextId;
    mapsSystem.activeCustomMapFingerprint = nextCustomFingerprint;
    const bundle = mapsSystem.CLIENT_WORLD_BUNDLES[nextId] || mapsSystem.CLIENT_WORLD_BUNDLES[DEFAULT_MAP_ID];
    applyWorldGeometry(bundle.geometry, bundle.collision);
    if (rebuild) ensureWorldReady();
    return changed;
  }
  function syncCoverCollision(){
    const base=mapsSystem.detailBaseGeometry || mapsSystem.CLIENT_WORLD_BUNDLES[mapsSystem.currentMapId]?.geometry;
    if(!base)return;
    const geometry=geometryWithBrokenCover(base,mapsSystem.detailState);
    if(infectionSystem.infectionBaseWorld){
      infectionSystem.infectionBaseWorld=geometry;
      const compiled=compileInfectionWorld(geometry,infectionSystem.infectionFieldData);
      infectionSystem.infectionFieldCompiled=compiled;
      mapsSystem.worldGeometry=compiled.geometry;
      mapsSystem.activeWorldCollision=compiled.worldCollision;
    }else{
      mapsSystem.worldGeometry=geometry;
      mapsSystem.activeWorldCollision=geometry===base?mapsSystem.CLIENT_WORLD_BUNDLES[mapsSystem.currentMapId].collision:createAuthoredWorldCollision(geometry);
    }
    mapsSystem.STATIC_PROJECTILE_COLLIDERS=mapsSystem.worldGeometry.STATIC_PROJECTILE_COLLIDERS;
    mapsSystem.STATIC_BOXES=mapsSystem.worldGeometry.STATIC_BOXES;
    mapsSystem.NATURAL_OBSTACLES=mapsSystem.worldGeometry.NATURAL_OBSTACLES;
    mapsSystem.worldSupportHeight=mapsSystem.worldGeometry.worldSupportHeight;
    mapsSystem.worldStepUpHeight=mapsSystem.worldGeometry.worldStepUpHeight;
    scenerySystem.syncDevouredScenery?.(mapsSystem.detailState);
    mapsSystem.rebuildTrajectoryCollision();
    minimapSystem.minimapStaticCache=null;
  }
  function setMapDetailState(state={}) {
    const coverChanged=[...Object.keys(mapsSystem.detailState||{}),...Object.keys(state||{})].some(id=>isSolidDetailId(id)&&((state?.[id]===0)!==(mapsSystem.detailState?.[id]===0)));
    mapsSystem.detailState = Object.assign(Object.create(null),state);
    if(coverChanged||Object.keys(mapsSystem.detailState).some(id=>isSolidDetailId(id)&&mapsSystem.detailState[id]===0))syncCoverCollision();
    scenerySystem.syncDevouredScenery?.(mapsSystem.detailState);
    scenerySystem.mapDetailView?.sync(mapsSystem.detailState,false);
  }
  function applyMapDetail(m) {
    if(typeof m.id!=='string'||!Number.isInteger(m.hp)||m.hp<0||m.hp>4)return;
    mapsSystem.detailState ||= Object.create(null);
    const changed=isSolidDetailId(m.id)&&((mapsSystem.detailState[m.id]===0)!==(m.hp===0));
    mapsSystem.detailState[m.id]=m.hp;
    if(changed)syncCoverCollision();
    else if(m.id.startsWith('vehicle-'))scenerySystem.syncDevouredScenery?.(mapsSystem.detailState);
    scenerySystem.mapDetailView?.sync(mapsSystem.detailState,true);
  }
  function loadWorld() {
    mapsSystem.detailState=Object.create(null);
    FALLBACK_CUSTOM_MAP_DEFINITION = sanitizeUploadedMapDefinition(CUSTOM_MAP_DEFINITION);
    mapsSystem.customMapDefinition = FALLBACK_CUSTOM_MAP_DEFINITION;
    mapsSystem.customMapFingerprintValue = customMapFingerprint(FALLBACK_CUSTOM_MAP_DEFINITION);
    initialCustom = compileCustomClientBundle(FALLBACK_CUSTOM_MAP_DEFINITION);
    ({
      PLAYER_HEIGHT: mapsSystem.PLAYER_HEIGHT,
      PLAYER_RADIUS: mapsSystem.PLAYER_RADIUS,
      MAX_STEP_HEIGHT: mapsSystem.MAX_STEP_HEIGHT,
    } = HighlandsGeometry);
    mapsSystem.ARENA_LIMIT = HighlandsGeometry.ARENA_LIMIT;
    const switchbackGeometry = createAuthoredWorldGeometry(SWITCHBACK_MAP);
    const foundryGeometry = createAuthoredWorldGeometry(FOUNDRY_MAP);
    mapsSystem.CLIENT_WORLD_BUNDLES = {
      foundry: Object.freeze({ geometry: foundryGeometry, collision: createAuthoredWorldCollision(foundryGeometry) }),
      switchback: Object.freeze({
        geometry: switchbackGeometry,
        collision: createAuthoredWorldCollision(switchbackGeometry),
      }),
      moon: Object.freeze({
        geometry: MoonGeometry,
        collision: MoonWorldCollision,
      }),
      highlands: Object.freeze({
        geometry: HighlandsGeometry,
        collision: HighlandsWorldCollision,
      }),
      depot: Object.freeze({
        geometry: DepotGeometry,
        collision: DepotWorldCollision,
      }),
      yard: Object.freeze({
        geometry: YardGeometry,
        collision: YardWorldCollision,
      }),
      rig: Object.freeze({
        geometry: RigGeometry,
        collision: RigWorldCollision,
      }),
      'custom-map': initialCustom.bundle,
    };
    mapsSystem.currentMapId = DEFAULT_MAP_ID;
    mapsSystem.worldGeometry = HighlandsGeometry;
    mapsSystem.activeWorldCollision = HighlandsWorldCollision;
    mapsSystem.ROADS = mapsSystem.worldGeometry.ROADS || [];
    mapsSystem.STATIC_BOXES = mapsSystem.worldGeometry.STATIC_BOXES;
    mapsSystem.STATIC_PROJECTILE_COLLIDERS = mapsSystem.worldGeometry.STATIC_PROJECTILE_COLLIDERS || null;
    mapsSystem.BUILDINGS = mapsSystem.worldGeometry.BUILDINGS;
    mapsSystem.PYRAMIDS = mapsSystem.worldGeometry.PYRAMIDS;
    mapsSystem.NATURAL_OBSTACLES = mapsSystem.worldGeometry.NATURAL_OBSTACLES;
    mapsSystem.LADDERS = mapsSystem.worldGeometry.LADDERS || [];
    mapsSystem.TERRAIN_SIZE = mapsSystem.worldGeometry.TERRAIN_SIZE;
    mapsSystem.TERRAIN_SEGMENTS = mapsSystem.worldGeometry.TERRAIN_SEGMENTS;
    mapsSystem.BUILDING_GEOMETRY = mapsSystem.worldGeometry.BUILDING_GEOMETRY;
    mapsSystem.BUILDING_PARTS = mapsSystem.worldGeometry.BUILDING_PARTS;
    mapsSystem.terrainHeight = mapsSystem.worldGeometry.terrainHeight;
    mapsSystem.naturalGroundBase = mapsSystem.worldGeometry.naturalGroundBase;
    mapsSystem.worldSupportHeight = mapsSystem.worldGeometry.worldSupportHeight;
    mapsSystem.worldStepUpHeight = mapsSystem.worldGeometry.worldStepUpHeight;
    mapsSystem.resolveCeilingCollision = (...args) => mapsSystem.activeWorldCollision.resolveCeilingCollision(...args);
    mapsSystem.groundMaterialCode = mapsSystem.worldGeometry.groundMaterialCode || (() => 0);
    mapsSystem.authoredEnvironment = mapsSystem.worldGeometry.AUTHORED_ENVIRONMENT || null;
  }
  function restoreCustomMap() {
    restoreSavedCustomMap();
  }
  Object.assign(mapsSystem, {
    installCustomMapDefinition,
    displayMapSpec,
    worldBlockedAt,
    worldMoveBlockedAt,
    worldHeightExpansionBlockedAt,
    findTraversalCandidate,
    rebuildTrajectoryCollision,
    applyWorldGeometry,
    setActiveMap, worldReady, ensureWorldReady,
    loadWorld,
    restoreCustomMap,
    setMapDetailState,
    applyMapDetail,
  });
}
