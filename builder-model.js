import { resolveLadderAttachment } from './movement-model.js?v=4.14.105';
import { supportProfile as canonicalSupportProfile } from './terrain-support.js?v=4.14.105';
import { cleanRoadPath, roadNodes, roadSegments } from './road-path.js?v=4.14.105';
import { boxesOverlap } from './editor-spatial.js?v=4.14.105';
import { safeTerrainBrush } from './safe-terrain.js?v=4.14.105';
import { OFFICIAL_MAP_DEFINITIONS } from './official-map-definitions.js?v=4.14.105';
import { FOUNDRY_MAP } from './authored-map-foundry.js?v=4.14.105';
import { SWITCHBACK_MAP } from './authored-map-switchback.js?v=4.14.105';
import { geometrySignature } from './geometry-contract.js?v=4.14.105';
import {
  BUILDING_MATERIALS,
  BUILDING_ASSETS,
  PROP_ASSETS, ARCHITECTURAL_PROP_MIN, exactArchitecturalBase,
  ELEVATION_ASSETS,
  resolveAsset,
  assetResizeMode,
} from './object-catalog.js?v=4.14.105';
import { sanitizeUploadedMapDefinition, canonicalPropKind } from './uploaded-map.js?v=4.14.105';
import { createAuthoredWorldGeometry, authoredRoadSurfacePolicy } from './authored-world-geometry.js?v=4.14.105';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.105';
import { GAMEPAD_BUTTON } from './gamepad-input.js?v=4.14.105';
const DEFAULT_SPAWN_POLICY = {
  allowTeamFlip: true,
  minActorSeparation: 2.2,
  occupiedSpawnPenalty: 750000,
  minEnemyDistance: 30,
  lineOfSightDistance: 58,
  facingThreatDistance: 72,
  approachThreatDistance: 78,
  nearEnemyDistance: 42,
  zoneRadius: 58,
  recentDeathRadius: 24,
  recentSpawnRadius: 18,
  projectileThreatRadius: 13,
  throwableThreatRadius: 16,
  gunfireRadius: 38,
  explosionRadius: 30,
  enemyDistanceCap: 220,
  enemyDistanceWeight: 120,
  visibleEnemyPenalty: 42000,
  facingEnemyPenalty: 9500,
  approachingEnemyPenalty: 16000,
  nearEnemyPenalty: 4500,
  zoneControlWeight: 9000,
  allyIdealMin: 11,
  allyIdealMax: 30,
  allySupportWeight: 6500,
  allyTooCloseDistance: 5,
  emergencyProtectionMs: 700,
  facingThreatCos: 0.573576436351046,
  approachThreatCos: 0.32,
  enemyPredictionSec: 0.8,
  predictedEnemyDistance: 34,
  minProjectedEnemyDistance: 21,
  predictedEnemyWeight: 25000,
  allyAnchorIdeal: 22,
  allyAnchorRange: 18,
  allyAnchorWeight: 8500,
  recentDeathWindowMs: 9000,
  recentSpawnWindowMs: 6500,
  projectileThreatWeight: 30000,
  throwableThreatWeight: 38000,
  gunfireWindowMs: 3000,
  gunfireWeight: 28000,
  explosionWindowMs: 4200,
  explosionWeight: 40000,
  recentDeathWeight: 52000,
  recentSpawnWeight: 18000,
  anyDistanceCap: 60,
  anyDistanceWeight: 5,
  allySupportFade: 48,
  allyTooClosePenalty: 9000,
  projectileLookaheadSec: 0.38,
  throwableLookaheadSec: 0.65,
};
let releaseTemplatesCache = null;
const templateMetadata = {
  highlands: {
    id: 'highlands',
    name: 'HIGHLANDS',
    spawns: {
      blue: [
        [-112, -50],
        [-112, 50],
        [-92, -82],
        [-98, 74],
        [-104, 0],
        [-66, 24],
        [-28, -96],
        [-76, -48],
        [-50, -112],
        [-50, 112],
      ],
      red: [
        [112, 50],
        [112, -50],
        [92, 82],
        [98, -74],
        [104, 0],
        [66, -24],
        [28, 96],
        [76, 48],
        [50, 112],
        [50, -112],
      ],
      ffa: [
        [-112, -50],
        [-112, 50],
        [-92, -82],
        [-98, 74],
        [-104, 0],
        [-66, 24],
        [-28, -96],
        [-76, -48],
        [-50, -112],
        [-50, 112],
        [112, 50],
        [112, -50],
        [92, 82],
        [98, -74],
        [104, 0],
        [66, -24],
        [28, 96],
        [76, 48],
        [50, 112],
        [50, -112],
      ],
    },
    spawnPolicy: {
      allowTeamFlip: true,
      minActorSeparation: 2.2,
      occupiedSpawnPenalty: 750000,
      minEnemyDistance: 30,
      lineOfSightDistance: 58,
      facingThreatDistance: 72,
      approachThreatDistance: 78,
      nearEnemyDistance: 42,
      zoneRadius: 58,
      recentDeathRadius: 24,
      recentSpawnRadius: 18,
      projectileThreatRadius: 13,
      throwableThreatRadius: 16,
      gunfireRadius: 38,
      explosionRadius: 30,
      enemyDistanceCap: 220,
      enemyDistanceWeight: 120,
      visibleEnemyPenalty: 42000,
      facingEnemyPenalty: 9500,
      approachingEnemyPenalty: 16000,
      nearEnemyPenalty: 4500,
      zoneControlWeight: 9000,
      allyIdealMin: 11,
      allyIdealMax: 30,
      allySupportWeight: 6500,
      allyTooCloseDistance: 5,
      emergencyProtectionMs: 700,
      facingThreatCos: 0.573576436351046,
      approachThreatCos: 0.32,
      enemyPredictionSec: 0.8,
      predictedEnemyDistance: 34,
      minProjectedEnemyDistance: 21,
      predictedEnemyWeight: 25000,
      allyAnchorIdeal: 22,
      allyAnchorRange: 18,
      allyAnchorWeight: 8500,
      recentDeathWindowMs: 9000,
      recentSpawnWindowMs: 6500,
      projectileThreatWeight: 30000,
      throwableThreatWeight: 38000,
      gunfireWindowMs: 3000,
      gunfireWeight: 28000,
      explosionWindowMs: 4200,
      explosionWeight: 40000,
      recentDeathWeight: 52000,
      recentSpawnWeight: 18000,
      anyDistanceCap: 60,
      anyDistanceWeight: 5,
      allySupportFade: 48,
      allyTooClosePenalty: 9000,
      projectileLookaheadSec: 0.38,
      throwableLookaheadSec: 0.65,
    },
  },
  depot: {
    id: 'depot',
    name: 'FREIGHT DEPOT',
    spawns: {
      blue: [
        [-108, -72],
        [-110, -38],
        [-110, 4],
        [-108, 48],
        [-92, 88],
        [-76, -90],
        [-70, 24],
        [-54, -56],
        [-46, 88],
        [-88, 64],
      ],
      red: [
        [108, 72],
        [110, 38],
        [110, -4],
        [108, -48],
        [92, -88],
        [76, 90],
        [70, -24],
        [54, 56],
        [46, -88],
        [88, -64],
      ],
      ffa: [
        [-108, -72],
        [-110, -38],
        [-110, 4],
        [-108, 48],
        [-92, 88],
        [-76, -90],
        [-70, 24],
        [-54, -56],
        [-46, 88],
        [-88, 64],
        [108, 72],
        [110, 38],
        [110, -4],
        [108, -48],
        [92, -88],
        [76, 90],
        [70, -24],
        [54, 56],
        [46, -88],
        [88, -64],
      ],
    },
    spawnPolicy: {
      allowTeamFlip: true,
      minActorSeparation: 2.2,
      occupiedSpawnPenalty: 750000,
      minEnemyDistance: 30,
      lineOfSightDistance: 58,
      facingThreatDistance: 72,
      approachThreatDistance: 78,
      nearEnemyDistance: 42,
      zoneRadius: 58,
      recentDeathRadius: 24,
      recentSpawnRadius: 18,
      projectileThreatRadius: 13,
      throwableThreatRadius: 16,
      gunfireRadius: 38,
      explosionRadius: 30,
      enemyDistanceCap: 220,
      enemyDistanceWeight: 120,
      visibleEnemyPenalty: 42000,
      facingEnemyPenalty: 9500,
      approachingEnemyPenalty: 16000,
      nearEnemyPenalty: 4500,
      zoneControlWeight: 9000,
      allyIdealMin: 11,
      allyIdealMax: 30,
      allySupportWeight: 6500,
      allyTooCloseDistance: 5,
      emergencyProtectionMs: 700,
      facingThreatCos: 0.573576436351046,
      approachThreatCos: 0.32,
      enemyPredictionSec: 0.8,
      predictedEnemyDistance: 34,
      minProjectedEnemyDistance: 21,
      predictedEnemyWeight: 25000,
      allyAnchorIdeal: 22,
      allyAnchorRange: 18,
      allyAnchorWeight: 8500,
      recentDeathWindowMs: 9000,
      recentSpawnWindowMs: 6500,
      projectileThreatWeight: 30000,
      throwableThreatWeight: 38000,
      gunfireWindowMs: 3000,
      gunfireWeight: 28000,
      explosionWindowMs: 4200,
      explosionWeight: 40000,
      recentDeathWeight: 52000,
      recentSpawnWeight: 18000,
      anyDistanceCap: 60,
      anyDistanceWeight: 5,
      allySupportFade: 48,
      allyTooClosePenalty: 9000,
      projectileLookaheadSec: 0.38,
      throwableLookaheadSec: 0.65,
    },
  },
  yard: {
    id: 'yard',
    name: 'CONTAINER YARD',
    spawns: {
      blue: [
        [-30, -29],
        [-30, -16],
        [-30, 15],
        [-29, 29],
        [-18, -30],
        [-15, 30],
        [-7, -30],
        [-29, 6],
        [-22, 29],
        [-30, -4],
      ],
      red: [
        [30, 29],
        [30, 16],
        [30, -15],
        [29, -29],
        [18, 30],
        [15, -30],
        [7, 30],
        [29, -6],
        [22, -29],
        [30, 4],
      ],
      ffa: [
        [-30, -29],
        [-30, -16],
        [-30, 15],
        [-29, 29],
        [-18, -30],
        [-15, 30],
        [-7, -30],
        [-29, 6],
        [-22, 29],
        [-30, -4],
        [30, 29],
        [30, 16],
        [30, -15],
        [29, -29],
        [18, 30],
        [15, -30],
        [7, 30],
        [29, -6],
        [22, -29],
        [30, 4],
        [-7, 29],
        [7, -29],
        [-29, 23],
        [29, -23],
        [-23, -29],
        [23, 29],
      ],
    },
    spawnPolicy: {
      allowTeamFlip: true,
      minActorSeparation: 2.2,
      occupiedSpawnPenalty: 750000,
      minEnemyDistance: 13,
      lineOfSightDistance: 32,
      facingThreatDistance: 38,
      approachThreatDistance: 42,
      nearEnemyDistance: 19,
      zoneRadius: 27,
      recentDeathRadius: 12,
      recentSpawnRadius: 10,
      projectileThreatRadius: 8,
      throwableThreatRadius: 10,
      gunfireRadius: 21,
      explosionRadius: 17,
      enemyDistanceCap: 120,
      enemyDistanceWeight: 195,
      visibleEnemyPenalty: 66000,
      facingEnemyPenalty: 17000,
      approachingEnemyPenalty: 24000,
      nearEnemyPenalty: 9000,
      zoneControlWeight: 14500,
      allyIdealMin: 7,
      allyIdealMax: 16,
      allySupportWeight: 6500,
      allyTooCloseDistance: 3.6,
      emergencyProtectionMs: 850,
      facingThreatCos: 0.5299192642332049,
      approachThreatCos: 0.32,
      enemyPredictionSec: 0.65,
      predictedEnemyDistance: 16,
      minProjectedEnemyDistance: 9.5,
      predictedEnemyWeight: 32000,
      allyAnchorIdeal: 11,
      allyAnchorRange: 8,
      allyAnchorWeight: 9000,
      recentDeathWindowMs: 9000,
      recentSpawnWindowMs: 6500,
      projectileThreatWeight: 30000,
      throwableThreatWeight: 38000,
      gunfireWindowMs: 3000,
      gunfireWeight: 28000,
      explosionWindowMs: 4200,
      explosionWeight: 40000,
      recentDeathWeight: 52000,
      recentSpawnWeight: 18000,
      anyDistanceCap: 45,
      anyDistanceWeight: 8,
      allySupportFade: 30,
      allyTooClosePenalty: 9000,
      projectileLookaheadSec: 0.38,
      throwableLookaheadSec: 0.65,
    },
  },
  rig: {
    id: 'rig',
    name: 'DUST RIG',
    spawns: {
      blue: [
        [-46, -43],
        [-45, -28],
        [-46, -10],
        [-31, -45],
        [-16, -46],
        [-45, 11],
        [-41, 29],
        [-28, 43],
        [-10, 46],
        [-43, 42],
      ],
      red: [
        [46, 43],
        [45, 28],
        [46, 10],
        [31, 45],
        [16, 46],
        [45, -11],
        [45, -27],
        [28, -43],
        [10, -46],
        [43, -42],
      ],
      ffa: [
        [-46, -43],
        [-45, -28],
        [-46, -10],
        [-31, -45],
        [-16, -46],
        [-45, 11],
        [-41, 29],
        [-28, 43],
        [-10, 46],
        [-43, 42],
        [46, 43],
        [45, 28],
        [46, 10],
        [31, 45],
        [16, 46],
        [45, -11],
        [45, -27],
        [28, -43],
        [10, -46],
        [43, -42],
        [-46, 25],
        [46, -25],
        [-25, -46],
        [25, 46],
        [-45, 0],
        [45, 0],
        [0, -46],
        [0, 46],
      ],
    },
    spawnPolicy: {
      allowTeamFlip: true,
      minActorSeparation: 2.2,
      occupiedSpawnPenalty: 750000,
      minEnemyDistance: 16,
      lineOfSightDistance: 44,
      facingThreatDistance: 48,
      approachThreatDistance: 52,
      nearEnemyDistance: 21,
      zoneRadius: 34,
      recentDeathRadius: 14,
      recentSpawnRadius: 12,
      projectileThreatRadius: 9,
      throwableThreatRadius: 11,
      gunfireRadius: 25,
      explosionRadius: 20,
      enemyDistanceCap: 120,
      enemyDistanceWeight: 190,
      visibleEnemyPenalty: 62000,
      facingEnemyPenalty: 16000,
      approachingEnemyPenalty: 22000,
      nearEnemyPenalty: 8500,
      zoneControlWeight: 13000,
      allyIdealMin: 8,
      allyIdealMax: 19,
      allySupportWeight: 7000,
      allyTooCloseDistance: 4,
      emergencyProtectionMs: 800,
      facingThreatCos: 0.5299192642332049,
      approachThreatCos: 0.32,
      enemyPredictionSec: 0.72,
      predictedEnemyDistance: 20,
      minProjectedEnemyDistance: 11.5,
      predictedEnemyWeight: 30000,
      allyAnchorIdeal: 14,
      allyAnchorRange: 10,
      allyAnchorWeight: 9000,
      recentDeathWindowMs: 9000,
      recentSpawnWindowMs: 6500,
      projectileThreatWeight: 30000,
      throwableThreatWeight: 38000,
      gunfireWindowMs: 3000,
      gunfireWeight: 28000,
      explosionWindowMs: 4200,
      explosionWeight: 40000,
      recentDeathWeight: 52000,
      recentSpawnWeight: 18000,
      anyDistanceCap: 45,
      anyDistanceWeight: 8,
      allySupportFade: 30,
      allyTooClosePenalty: 9000,
      projectileLookaheadSec: 0.38,
      throwableLookaheadSec: 0.65,
    },
  },
};
const releaseTemplates = () =>
  releaseTemplatesCache ||
  (releaseTemplatesCache = Object.fromEntries(
    Object.entries({...OFFICIAL_MAP_DEFINITIONS,switchback:SWITCHBACK_MAP,foundry:FOUNDRY_MAP}).map(([id, d]) => [
      id,
      { ...d, ...templateMetadata[id], naturals: d.naturalObstacles, flowNodes: d.combatFlowNodes },
    ]),
  ));
const VERSION = '4.14.105';
const QUALITY_BASELINE = Object.freeze({
  spawnSlopeWarn: 0.45,
  roadGradeWarn: 0.22,
  roadGradeBlock: 0.35,
  dirtGradeWarn: 0.25,
  dirtGradeBlock: 0.4,
  roadCrossSlopeWarn: 0.15,
  roadCrossSlopeBlock: 0.25,
  buildingReliefBlock: 4.0,
  propReliefWarn: 2.0,
  rockReliefWarn: 1.2,
  connectivityLargestPctWarn: 88,
  losReviewMin: 100,
  losReviewMax: 140,
  losReviewScale: 1.9,
});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const clone = (v) =>
  typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v));
const escHtml = (v) =>
  String(v ?? '').replace(
    /[&<>\"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' })[m],
  );
const slug = (s) =>
  String(s || 'map')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'map';
const uid = (p) => {
  const r = globalThis.crypto?.randomUUID?.();
  return `${p}_${r ? r.replace(/-/g, '').slice(0, 10) : Math.random().toString(36).slice(2, 12)}`;
};
const normalizeRot = (v) => { const r=num(v)%360; return r<0?r+360:r; };
const rad = (d) => (d * Math.PI) / 180;
const ladderSideNormal = (side) =>
  side === 'w'
    ? { nx: -1, nz: 0 }
    : side === 'n'
      ? { nx: 0, nz: -1 }
      : side === 's'
        ? { nx: 0, nz: 1 }
        : { nx: 1, nz: 0 };
const canonicalLadderFrame = (nx, nz, side = 'e') => {
  let x = num(nx, NaN),
    z = num(nz, NaN),
    len = Math.hypot(x, z);
  if (!Number.isFinite(len) || len < 0.25) {
    const fallback = ladderSideNormal(side);
    x = fallback.nx;
    z = fallback.nz;
    len = 1;
  }
  x /= len;
  z /= len;
  return { nx: x, nz: z, tx: -z, tz: x };
};
const applyLadderFrame = (ladder, nx = ladder?.nx, nz = ladder?.nz) =>
  Object.assign(ladder, canonicalLadderFrame(nx, nz, ladder?.side || 'e'));
const COLORS = {
  road: '#555d63',
  street: '#4f565b',
  alley: '#60676b',
  service: '#596166',
  dirt: '#76664f',
  sidewalk: '#8b8f90',
  crosswalk: '#d9d6c2',
  building: '#aeb7bd',
  crate: '#8d6b4b',
  woodenCrate: '#8d6b4b',
  supplyCase: '#687258',
  barrier: '#707b83',
  lowwall: '#87929a',
  pillar: '#79838a',
  container: '#53646e',
  car: '#69564f',
  bus: '#66564a',
  sandbag: '#8b7657',
  dumpster: '#526266',
  fueltank: '#737d79',
  checkpoint: '#7d715b',
  pipebank: '#667278',
  tank: '#6f7771',
  shed: '#797467',
  tree: '#517245',
  bush: '#68814f',
  rock: '#77736b',
  platform: '#7d8791',
  ramp: '#758491',
  stairs: '#849099',
  overpass: '#697781',
  blue: '#4ba3ff',
  red: '#ff5968',
  ffa: '#61d98b',
  ladder: '#d9e0e3',
  flow: '#56d8da',
};
const ROAD_TYPES = {
  street: { label: 'Street', width: 9, icon: '═' },
  alley: { label: 'Alley', width: 4.5, icon: '━' },
  service: { label: 'Service Road', width: 7, icon: '═' },
  dirt: { label: 'Dirt Road', width: 7, icon: '≈' },
  sidewalk: { label: 'Sidewalk', width: 3, icon: '━' },
  crosswalk: { label: 'Crosswalk', width: 5, icon: '▥' },
};
const BUILDINGS = BUILDING_ASSETS;
const PROPS = PROP_ASSETS;
const PROP_ALIASES = {
  box: 'crate',
  containerBlue: 'container',
  containerRed: 'container',
  containerGreen: 'container',
  containerTan: 'container',
  burntCar: 'car',
  burntBus: 'bus',
  brokenWall: 'brokenwall',
  fuelTank: 'fueltank',
  pipe: 'pipebank',
};
const PROP_RUNTIME_KIND = Object.freeze({
  car: 'burntCar',
  bus: 'burntBus',
  brokenwall: 'brokenWall',
  fueltank: 'fuelTank',
  pipebank: 'pipe',
});
const internalPropKind = (value) => {
  const raw = String(value || 'crate');
  if (/^container(Blue|Red|Green|Tan)$/.test(raw)) return raw;
  if (PROP_ALIASES[raw]) return PROP_ALIASES[raw];
  if (PROPS[raw]) return raw;
  const lower = raw.toLowerCase();
  return PROPS[lower] ? lower : raw;
};
const runtimePropKind = (value) => PROP_RUNTIME_KIND[String(value || '')] || canonicalPropKind(value);
const propDef = (kind) =>
  PROPS[kind] || PROPS[PROP_ALIASES[kind]] || PROPS[String(kind || '').toLowerCase()] || PROPS.crate;
const propColor = (kind) =>
  ({breakableCrate:'#94734d',breakableFence:'#94734d',stoneShelter:'#c8ab82',loadingShelter:'#687d81',serviceShelter:'#667b80',lunarHabitat:'#b8c4ca',openContainerBlue:'#426e8b',openContainerRed:'#99564b',openContainerGreen:'#5e7866',openContainerTan:'#a29a74'}[kind] || null) || COLORS[kind] || COLORS[PROP_ALIASES[kind]] || COLORS[String(kind || '').toLowerCase()] || '#777';
const ELEVATION = ELEVATION_ASSETS;
const CATALOG = {
  roads: Object.entries(ROAD_TYPES).map(([kind, d]) => ({
    type: 'road',
    kind,
    label: d.label,
    icon: d.icon,
    desc:
      kind === 'street'
        ? 'Main road'
        : kind === 'alley'
          ? 'Narrow lane'
          : kind === 'service'
            ? 'Medium roadway'
            : kind === 'dirt'
              ? 'Unpaved route'
              : kind === 'sidewalk'
                ? 'Walkway'
                : 'Road marking',
  })),
  build: [
    ...Object.entries(BUILDINGS).map(([archetype, d]) => ({
      type: 'building',
      archetype,
      label: d.label,
      icon: '▣',
      desc: `${d.levels} floor${d.levels > 1 ? 's' : ''}`,
    })),
    ...Object.entries(ELEVATION).map(([kind, d]) => ({
      type: 'elevation',
      kind,
      label: d.label,
      icon: '▱',
      desc:
        kind === 'platform'
          ? 'Raised fighting area'
          : kind === 'ramp'
            ? 'Walkable incline'
            : kind === 'stairs'
              ? 'Walkable stairs'
              : 'Raised crossing',
    })),
    { type: 'mound', label: 'Mound', icon: '▲', desc: 'Raised terrain feature' },
  ],
  props: [
    ...Object.entries(PROPS).map(([kind, d]) => ({
      type: 'prop',
      kind,
      label: d.label,
      icon: '▰',
      desc: ['crate', 'barrier', 'lowwall', 'sandbag'].includes(kind) ? 'Quick cover' : 'Scenery / cover',
    })),
    { type: 'natural', kind: 'tree', label: 'Tree', icon: '♣', desc: 'Natural cover' },
    { type: 'natural', kind: 'bush', label: 'Bush', icon: '●', desc: 'Low natural cover' },
    { type: 'natural', kind: 'rock', label: 'Rock', icon: '◆', desc: 'Hard cover' },
  ],
  gameplay: [
    { type: 'spawn', team: 'blue', label: 'Alpha Start', icon: '●', desc: 'Where Alpha begins' },
    { type: 'spawn', team: 'red', label: 'Bravo Start', icon: '●', desc: 'Where Bravo begins' },
    { type: 'spawn', team: 'ffa', label: 'FFA Start', icon: '●', desc: 'Free-for-all starting point' },
    { type: 'ladder', label: 'Ladder', icon: '≡', desc: 'Snaps to a climbable edge' },
  ],
};
CATALOG.roads.push({
  type: 'roadcurve',
  kind: 'street',
  label: 'Curved Street',
  icon: '⌒',
  desc: 'Draw a path, drag bends, then Finish',
});

const MATERIALS = {
  auto: { label: 'Auto / Theme', color: '#6c7b62' },
  grass: { label: 'Grass', color: '#557947' },
  dirt: { label: 'Dirt', color: '#80664a' },
  sand: { label: 'Sand', color: '#b79b6b' },
  gravel: { label: 'Gravel', color: '#777a76' },
  concrete: { label: 'Concrete', color: '#858b8c' },
  mud: { label: 'Mud', color: '#5f4c3d' },
  rock: { label: 'Rock', color: '#696a65' },
  snow: { label: 'Snow', color: '#d9e1e2' },
  sandstone: { label: 'Sandstone paving', color: '#b49b7a' },
};
const MATERIAL_KEYS = Object.keys(MATERIALS);
const ENV_PRESETS = {
  day: {
    label: 'Clear Day',
    weather: 'clear',
    sunAzimuth: 135,
    sunElevation: 48,
    cloudAmount: 0.18,
    fogAmount: 0.03,
    rainIntensity: 0,
    ambient: 0.72,
    wetness: 0,
    wind: 0.18,
  },
  golden: {
    label: 'Golden Hour',
    weather: 'clear',
    sunAzimuth: 245,
    sunElevation: 14,
    cloudAmount: 0.24,
    fogAmount: 0.06,
    rainIntensity: 0,
    ambient: 0.62,
    wetness: 0,
    wind: 0.18,
  },
  overcast: {
    label: 'Overcast',
    weather: 'overcast',
    sunAzimuth: 170,
    sunElevation: 38,
    cloudAmount: 0.82,
    fogAmount: 0.14,
    rainIntensity: 0.05,
    ambient: 0.58,
    wetness: 0.18,
    wind: 0.28,
  },
  night: {
    label: 'Night',
    weather: 'clear',
    sunAzimuth: 220,
    sunElevation: -18,
    cloudAmount: 0.28,
    fogAmount: 0.06,
    rainIntensity: 0,
    ambient: 0.24,
    wetness: 0.05,
    wind: 0.16,
  },
  storm: {
    label: 'Storm',
    weather: 'storm',
    sunAzimuth: 190,
    sunElevation: 24,
    cloudAmount: 1,
    fogAmount: 0.28,
    rainIntensity: 0.9,
    ambient: 0.38,
    wetness: 0.92,
    wind: 0.82,
  },
};
class EnvironmentRules {
  static normalize(raw = {}) {
    const preset = ENV_PRESETS[raw.preset] ? raw.preset : raw.preset === 'custom' ? 'custom' : 'day',
      base = ENV_PRESETS[preset] || ENV_PRESETS.day;
    return {
      preset,
      weather: ['clear', 'overcast', 'rain', 'storm'].includes(raw.weather) ? raw.weather : base.weather,
      sunAzimuth: normalizeRot(num(raw.sunAzimuth, base.sunAzimuth)),
      sunElevation: clamp(num(raw.sunElevation, base.sunElevation), -30, 85),
      cloudAmount: clamp(num(raw.cloudAmount, base.cloudAmount), 0, 1),
      fogAmount: clamp(num(raw.fogAmount, base.fogAmount), 0, 0.85),
      rainIntensity: clamp(num(raw.rainIntensity, base.rainIntensity), 0, 1),
      ambient: clamp(num(raw.ambient, base.ambient), 0.12, 1),
      wetness: clamp(num(raw.wetness, base.wetness), 0, 1),
      wind: clamp(num(raw.wind, base.wind), 0, 1),
    };
  }
  static preset(name) {
    return this.normalize({ preset: name, ...(ENV_PRESETS[name] || ENV_PRESETS.day) });
  }
  static defaultMaterial(theme) {
    return theme === 'highlands'
      ? 'grass'
      : theme === 'rig'
        ? 'sand'
        : theme === 'yard'
          ? 'concrete'
          : theme === 'depot'
            ? 'gravel'
            : 'grass';
  }
  static materialKey(doc, x, z) {
    const i = doc.materials?.sample(x, z) || 0;
    return MATERIAL_KEYS[i] || this.defaultMaterial(doc.theme);
  }
  static noise(x, z) {
    const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return n - Math.floor(n);
  }
  static hexRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  static materialRgb(doc, x, z) {
    const key = this.materialKey(doc, x, z),
      base = this.hexRgb(MATERIALS[key]?.color || MATERIALS.grass.color),
      wet = doc.environment?.wetness || 0,
      n1 = this.noise(x * 0.83, z * 0.83) - 0.5,
      n2 = this.noise(x * 2.7 + 17, z * 2.7 - 9) - 0.5,
      n3 = this.noise(x * 0.22 - 31, z * 0.22 + 13) - 0.5;
    let shade = 1 + n1 * 0.1,
      add = [0, 0, 0];
    if (key === 'grass') {
      shade += n2 * 0.09;
      const fleck = this.noise(x * 5.8, z * 5.8) > 0.84 ? -0.16 : 0;
      shade += fleck;
      add = [-3, 5, -2];
    } else if (key === 'dirt') {
      shade += n3 * 0.13 + n2 * 0.05;
      add = [5, 0, -4];
    } else if (key === 'sand') {
      shade += Math.sin((x + z) * 1.15) * 0.035 + n2 * 0.035;
      add = [8, 5, -2];
    } else if (key === 'gravel') {
      shade += n2 * 0.19;
      const peb = this.noise(x * 6.4 + 4, z * 6.4 - 7) > 0.7 ? 0.12 : -0.035;
      shade += peb;
    } else if (key === 'concrete') {
      shade += n1 * 0.035;
      const gx = Math.abs((((x % 8) + 8) % 8) - 4),
        gz = Math.abs((((z % 8) + 8) % 8) - 4);
      if (gx > 3.88 || gz > 3.88) shade -= 0.1;
    } else if (key === 'mud') {
      shade += n3 * 0.16 + n2 * 0.06;
      add = [-7, -5, -2];
    } else if (key === 'rock') {
      shade += n3 * 0.18 + n2 * 0.07;
      add = [2, 2, 0];
    } else if (key === 'sandstone') {
      shade += n2 * 0.07;
      const gx = Math.abs((((x % 1.6) + 1.6) % 1.6) - .8), gz = Math.abs((((z % .8) + .8) % .8) - .4);
      if (gx > .77 || gz > .37) shade -= .14;
    } else if (key === 'snow') {
      shade += n1 * 0.035 + n2 * 0.02;
      add = [2, 5, 9];
    }
    return base.map((v, i) => clamp((v + add[i]) * shade * (1 - wet * 0.18) + (i === 2 ? wet * 7 : 0), 0, 255));
  }
  static materialHex(doc, x, z) {
    const c = this.materialRgb(doc, x, z);
    return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  static skyRgb(env) {
    const e = this.normalize(env),
      night = e.sunElevation < 0;
    if (night) return [7 + e.cloudAmount * 15, 14 + e.cloudAmount * 16, 29 + e.cloudAmount * 18];
    if (e.weather === 'storm') return [61, 70, 76];
    if (e.weather === 'overcast' || e.cloudAmount > 0.7) return [118, 132, 138];
    if (e.sunElevation < 20) return [202, 145, 103];
    return [126, 176, 204];
  }
  static fogRgb(env) {
    const sky = this.skyRgb(env);
    return sky.map((v) => clamp(v * 0.88 + 18, 0, 255));
  }
  static sunRgb(env) {
    return env.sunElevation < 0 ? [201, 216, 235] : env.sunElevation < 20 ? [255, 190, 115] : [255, 237, 190];
  }
}
class MaterialSurface {
  constructor(size = 97, extent = 120, values) {
    this.size = size;
    this.extent = extent;
    this.values = values instanceof Uint8Array ? values : new Uint8Array(values || size * size);
  }
  index(ix, iz) {
    return iz * this.size + ix;
  }
  world(ix, iz) {
    const cell = (this.extent * 2) / (this.size - 1);
    return { x: -this.extent + ix * cell, z: -this.extent + iz * cell };
  }
  sample(x, z) {
    const n = this.size,
      e = this.extent,
      ix = clamp(Math.round(((x + e) / (2 * e)) * (n - 1)), 0, n - 1),
      iz = clamp(Math.round(((z + e) / (2 * e)) * (n - 1)), 0, n - 1);
    return this.values[this.index(ix, iz)] || 0;
  }
  resample(extent) {
    const next = new MaterialSurface(this.size, extent),
      cell = (extent * 2) / (this.size - 1);
    for (let z = 0; z < this.size; z++)
      for (let x = 0; x < this.size; x++) {
        const w = { x: -extent + x * cell, z: -extent + z * cell };
        next.values[next.index(x, z)] = this.sample(w.x, w.z);
      }
    return next;
  }
  serialize() {
    return { size: this.size, extent: +this.extent.toFixed(2), values: Array.from(this.values) };
  }
  static from(raw, extent, size = 97) {
    if (
      raw &&
      Number.isFinite(+raw.size) &&
      Array.isArray(raw.values) &&
      raw.values.length === Math.round(+raw.size) ** 2
    )
      return new MaterialSurface(
        Math.round(+raw.size),
        num(raw.extent, extent),
        new Uint8Array(raw.values.map((v) => clamp(Math.round(num(v)), 0, MATERIAL_KEYS.length - 1))),
      );
    return new MaterialSurface(size, extent);
  }
}
class TerrainSurface {
  constructor(size = 65, extent = 120, values) {
    this.size = size;
    this.extent = extent;
    this.values = values instanceof Float32Array ? values : new Float32Array(values || size * size);
  }
  clone() {
    return new TerrainSurface(this.size, this.extent, new Float32Array(this.values));
  }
  index(ix, iz) {
    return iz * this.size + ix;
  }
  sample(x, z) {
    const n = this.size,
      e = this.extent,
      u = clamp(((x + e) / (2 * e)) * (n - 1), 0, n - 1),
      v = clamp(((z + e) / (2 * e)) * (n - 1), 0, n - 1),
      x0 = Math.floor(u),
      z0 = Math.floor(v),
      x1 = Math.min(n - 1, x0 + 1),
      z1 = Math.min(n - 1, z0 + 1),
      tx = u - x0,
      tz = v - z0,
      a = this.values[this.index(x0, z0)],
      b = this.values[this.index(x1, z0)],
      c = this.values[this.index(x0, z1)],
      d = this.values[this.index(x1, z1)];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
  world(ix, iz) {
    const cell = (this.extent * 2) / (this.size - 1);
    return { x: -this.extent + ix * cell, z: -this.extent + iz * cell };
  }
  resample(extent, size = this.size) {
    const n = size,
      next = new TerrainSurface(n, extent),
      cell = (extent * 2) / (n - 1);
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++) {
        const w = { x: -extent + x * cell, z: -extent + z * cell };
        next.values[next.index(x, z)] = this.sample(w.x, w.z);
      }
    return next;
  }
  serialize() {
    return {
      size: this.size,
      extent: +this.extent.toFixed(2),
      values: Array.from(this.values, (v) => (Math.abs(v) < 0.005 ? 0 : +v.toFixed(2))),
    };
  }
  static from(raw, extent) {
    if (
      raw &&
      Number.isFinite(+raw.size) &&
      Array.isArray(raw.values) &&
      raw.values.length === Math.round(+raw.size) ** 2
    )
      return new TerrainSurface(
        Math.round(+raw.size),
        num(raw.extent, extent),
        new Float32Array(raw.values.map((v) => clamp(num(v), -30, 30))),
      );
    return new TerrainSurface(97, extent);
  }
}

class MapDocument {
  constructor(data = {}) {
    this.meta = {
      id: slug(data.meta?.id || data.id || 'custom-map'),
      name: String(data.meta?.name || data.name || 'NEW MAP').slice(0, 64),
    };
    this.theme = ['highlands', 'depot', 'yard', 'rig', 'flat'].includes(data.theme) ? data.theme : 'flat';
    this.arenaLimit = clamp(num(data.arenaLimit, 120), 30, 300);
    this.minimapLimit = clamp(num(data.minimapLimit, Math.min(120, this.arenaLimit)), 20, this.arenaLimit);
    this.terrainModifiers = clone(data.terrain?.modifiers || data.terrainModifiers || []);
    this.terrain = TerrainSurface.from(data.terrain?.heightfield || data.heightfield, this.arenaLimit);
    this.materials = MaterialSurface.from(
      data.terrain?.materials || data.materials,
      this.arenaLimit,
      this.terrain.size,
    );
    this.environment = EnvironmentRules.normalize(data.environment);
    this.roads = (data.roads || []).map((o) => this.normRect(o, 'road'));
    this.buildings = (data.buildings || []).map((o) => this.normBuilding(o));
    this.props = (data.props || data.staticBoxes || []).map((o) => this.normProp(o));
    this.elevation = (data.elevation || data.elevationObjects || []).map((o) => this.normElevation(o));
    this.mounds = (data.mounds || data.pyramids || []).map((o) => this.normMound(o));
    this.naturals = (data.naturals || data.naturalObstacles || []).map((o) => this.normNatural(o));
    this.spawns = this.normSpawns(data);
    this.ladders = (data.ladders || []).map((o) => this.normLadder(o));
    this.flow = (data.flow || data.flowNodes || data.combatFlowNodes || []).map((o) => ({
      id: o.id || uid('flow'),
      type: 'flow',
      groupId: o.groupId || null,
      x: num(o.x),
      z: num(o.z),
    }));
    this.spawnPolicy = clone(data.spawnPolicy || DEFAULT_SPAWN_POLICY);
    this.resolveIds();
  }
  resolveIds() {
    for (const arr of [
      this.roads,
      this.buildings,
      this.props,
      this.elevation,
      this.mounds,
      this.naturals,
      this.spawns,
      this.ladders,
      this.flow,
    ])
      for (const o of arr) if (!o.id) o.id = uid(o.type || 'o');
  }
  normRect(o, type) {
    return {
      ...(cleanRoadPath(o.path) ? { path: cleanRoadPath(o.path), smooth: !!o.smooth } : {}),
      id: o.id || uid(type),
      type,
      groupId: o.groupId || null,
      kind: o.kind || 'street',
      x: num(o.x),
      z: num(o.z),
      w: Math.max(1, num(o.w, 20)),
      d: Math.max(1, num(o.d, 8)),
      rot: normalizeRot(o.rot),
      yOffset: num(o.yOffset),
    };
  }
  normBuilding(o) {
    o = resolveAsset(o, 'building');
    const a = o.archetype && BUILDINGS[o.archetype] ? o.archetype : 'custom';
    return {
      id: o.id || uid('building'),
      type: 'building',
      groupId: o.groupId || null,
      assetId: o.assetId,
      archetype: a,
      x: num(o.x),
      z: num(o.z),
      w: clamp(num(o.w, 16), 8, 80),
      d: clamp(num(o.d, 12), 6, 80),
      levels: clamp(Math.round(num(o.levels, 2)), 1, 8),
      floorH: clamp(num(o.floorH, 3.1), 2.2, 5),
      balcony: clamp(num(o.balcony, 0), 0, 10),
      style: o.style || 'industrial',
      rot: normalizeRot(o.rot),
      yOffset: clamp(num(o.yOffset), -12, 30),
      tall: !!o.tall,
    };
  }
  normProp(o) {
    o = resolveAsset(o, 'prop');
    const kind = internalPropKind(o.kind),
      d = propDef(kind);
    return {
      id: o.id || uid('prop'),
      type: 'prop',
      groupId: o.groupId || null,
      assetId: o.assetId,
      kind,
      x: num(o.x),
      z: num(o.z),
      w: clamp(num(o.w, d.w), ARCHITECTURAL_PROP_MIN, 80),
      d: clamp(num(o.d, d.d), ARCHITECTURAL_PROP_MIN, 80),
      h: clamp(num(o.h, d.h), 0.2, 40),
      ...(exactArchitecturalBase(o) ? {exactBase:true} : {}),
      ...(kind==='slopedWall' ? {lean:clamp(num(o.lean,1),-8,8)} : {}),
      ...(kind==='stoneArch' ? {opening:clamp(num(o.opening,.72),.35,.95),spring:clamp(num(o.spring,.66),.25,.86),crown:clamp(num(o.crown,.22),.05,.50)} : {}),
      rot: normalizeRot(o.rot),
      yOffset: clamp(num(o.yOffset), -12, 30),
    };
  }
  normElevation(o) {
    o = resolveAsset(o, 'elevation');
    const kind = ELEVATION[o.kind] ? o.kind : 'platform',
      d = ELEVATION[kind];
    return {
      id: o.id || uid('elevation'),
      type: 'elevation',
      groupId: o.groupId || null,
      assetId: o.assetId,
      kind,
      x: num(o.x),
      z: num(o.z),
      w: clamp(num(o.w, d.w), 2, 80),
      d: clamp(num(o.d, d.d), kind==='stairs' ? .75 : 2, 100),
      rise: clamp(num(o.rise, d.rise), 0.2, 24),
      ...(kind === 'stairs' ? {steps: Number.isFinite(+o.steps) ? clamp(Math.round(+o.steps),1,64) : Math.max(4,Math.ceil(clamp(num(o.rise,d.rise),0.2,24)/.34))} : {}),
      rot: normalizeRot(o.rot),
      yOffset: clamp(num(o.yOffset), -8, 20),
    };
  }
  normMound(o) {
    return {
      id: o.id || uid('mound'),
      type: 'mound',
      groupId: o.groupId || null,
      x: num(o.x),
      z: num(o.z),
      base: clamp(num(o.base, 12), 2, 60),
      h: clamp(num(o.h, 7), 0.5, 30),
    };
  }
  normNatural(o) {
    const kind = ['tree', 'bush', 'rock'].includes(o.kind || o.type) ? o.kind || o.type : 'rock';
    return {
      id: o.id || uid('natural'),
      type: 'natural',
      groupId: o.groupId || null,
      kind,
      x: num(o.x),
      z: num(o.z),
      r: clamp(num(o.r, kind === 'tree' ? 0.8 : kind === 'bush' ? 1.7 : 2), 0.2, 12),
      h: clamp(num(o.h, kind === 'tree' ? 7.8 : kind === 'bush' ? 1.5 : 2.4), 0.2, 40),
    };
  }
  normSpawns(data) {
    if (Array.isArray(data.spawns))
      return data.spawns.map((o) => ({
        id: o.id || uid('spawn'),
        type: 'spawn',
        groupId: o.groupId || null,
        team: ['blue', 'red', 'ffa'].includes(o.team) ? o.team : 'ffa',
        x: num(o.x),
        z: num(o.z),
        yOffset: clamp(num(o.yOffset), -10, 30),
        yaw: normalizeRot(o.yaw),
      }));
    const sets = data.spawnSets || data.spawns || {},
      out = [],
      keys = new Set();
    for (const team of ['blue', 'red'])
      for (const p of sets[team] || [])
        if (Array.isArray(p)) {
          const o = {
            id: p[4] || uid('spawn'),
            type: 'spawn',
            groupId: p[5] || null,
            team,
            x: num(p[0]),
            z: num(p[1]),
            yOffset: clamp(num(p[2]), -10, 30),
            yaw: normalizeRot(num(p[3], team === 'red' ? 180 : 0)),
          };
          out.push(o);
          keys.add(`${o.x}|${o.z}|${o.yOffset}`);
        }
    for (const p of sets.ffa || [])
      if (Array.isArray(p)) {
        const x = num(p[0]),
          z = num(p[1]),
          yOffset = clamp(num(p[2]), -10, 30),
          k = `${x}|${z}|${yOffset}`;
        if (keys.has(k)) continue;
        out.push({
          id: p[4] || uid('spawn'),
          type: 'spawn',
          groupId: p[5] || null,
          team: 'ffa',
          x,
          z,
          yOffset,
          yaw: normalizeRot(num(p[3], 0)),
        });
      }
    return out;
  }
  normLadder(o) {
    const ladder = {
      id: o.id || uid('ladder'),
      type: 'ladder',
      groupId: o.groupId || null,
      parentId: o.parentId || null,
      side: ['e', 'w', 'n', 's'].includes(o.side) ? o.side : 'e',
      t: clamp(num(o.t, 0), -0.45, 0.45),
      width: clamp(num(o.width, 1.2), 0.5, 5),
      x: num(o.x),
      z: num(o.z),
      bottomY: num(o.bottomY),
      topY: num(o.topY, 5.5),
      attached: !!o.parentId,
    };
    return applyLadderFrame(ladder, o.nx, o.nz);
  }
  collection(type) {
    return type === 'road'
      ? this.roads
      : type === 'building'
        ? this.buildings
        : type === 'prop'
          ? this.props
          : type === 'elevation'
            ? this.elevation
            : type === 'mound'
              ? this.mounds
              : type === 'natural'
                ? this.naturals
                : type === 'spawn'
                  ? this.spawns
                  : type === 'ladder'
                    ? this.ladders
                    : type === 'flow'
                      ? this.flow
                      : null;
  }
  all() {
    return [
      ...this.roads,
      ...this.buildings,
      ...this.props,
      ...this.elevation,
      ...this.mounds,
      ...this.naturals,
      ...this.spawns,
      ...this.ladders,
      ...this.flow,
    ];
  }
  get(id) {
    return this.all().find((o) => o.id === id) || null;
  }
  remove(id) {
    for (const a of [
      this.roads,
      this.buildings,
      this.props,
      this.elevation,
      this.mounds,
      this.naturals,
      this.spawns,
      this.ladders,
      this.flow,
    ]) {
      const i = a.findIndex((o) => o.id === id);
      if (i >= 0) return a.splice(i, 1)[0];
    }
    return null;
  }
  add(o) {
    const normalizers = {
      building: 'normBuilding',
      prop: 'normProp',
      elevation: 'normElevation',
      mound: 'normMound',
      natural: 'normNatural',
      ladder: 'normLadder',
    };
    const method = normalizers[o.type],
      normalized = method ? this[method](o) : o.type === 'road' ? this.normRect(o, 'road') : o;
    const a = this.collection(normalized.type);
    if (a) a.push(normalized);
    return normalized;
  }
  serializeInternal() {
    return {
      meta: clone(this.meta),
      theme: this.theme,
      arenaLimit: this.arenaLimit,
      minimapLimit: this.minimapLimit,
      terrain: {
        modifiers: clone(this.terrainModifiers),
        heightfield: this.terrain.serialize(),
        materials: this.materials.serialize(),
      },
      environment: clone(this.environment),
      roads: clone(this.roads),
      buildings: clone(this.buildings),
      props: clone(this.props),
      elevation: clone(this.elevation),
      mounds: clone(this.mounds),
      naturals: clone(this.naturals),
      spawns: clone(this.spawns),
      ladders: clone(this.ladders),
      flow: clone(this.flow),
      spawnPolicy: clone(this.spawnPolicy),
    };
  }
}

class ModelRules {
  static normalizeObject(o) {
    if (!o) return o;
    if ('rot' in o) o.rot = normalizeRot(o.rot);
    if (o.type === 'road') {
      o.w = clamp(num(o.w, 20), 2, 600);
      o.d = clamp(num(o.d, ROAD_TYPES[o.kind]?.width || 8), 1, 40);
      if (!ROAD_TYPES[o.kind]) o.kind = 'street';
      o.yOffset = clamp(num(o.yOffset), -8, 20);
    } else if (o.type === 'building') {
      o.w = clamp(num(o.w, 16), 8, 80);
      o.d = clamp(num(o.d, 12), 6, 80);
      o.levels = clamp(Math.round(num(o.levels, 2)), 1, 8);
      o.floorH = clamp(num(o.floorH, 3.1), 2.2, 5);
      o.balcony = clamp(num(o.balcony), 0, 10);
      o.yOffset = clamp(num(o.yOffset), -12, 30);
    } else if (o.type === 'prop') {
      o.w = clamp(num(o.w, 4), ARCHITECTURAL_PROP_MIN, 80);
      o.d = clamp(num(o.d, 4), ARCHITECTURAL_PROP_MIN, 80);
      o.h = clamp(num(o.h, 2), 0.2, 40);
      if(o.kind==='slopedWall')o.lean=clamp(num(o.lean,1),-8,8);
      if(o.kind==='stoneArch'){o.opening=clamp(num(o.opening,.72),.35,.95);o.spring=clamp(num(o.spring,.66),.25,.86);o.crown=clamp(num(o.crown,.22),.05,.50);}
      o.yOffset = clamp(num(o.yOffset), -12, 30);
    } else if (o.type === 'elevation') {
      o.w = clamp(num(o.w, 8), 2, 80);
      o.d = clamp(num(o.d, 10), o.kind==='stairs' ? .75 : 2, 100);
      o.rise = clamp(num(o.rise, 3), 0.2, 24);
      if(o.kind==='stairs' && o.steps!=null)o.steps=clamp(Math.round(num(o.steps,4)),1,64);
      o.yOffset = clamp(num(o.yOffset), -8, 20);
    } else if (o.type === 'spawn') {
      o.yaw = normalizeRot(o.yaw);
      o.yOffset = clamp(num(o.yOffset), -10, 30);
    } else if (o.type === 'mound') {
      o.base = clamp(num(o.base, 12), 2, 60);
      o.h = clamp(num(o.h, 7), 0.5, 30);
    } else if (o.type === 'natural') {
      o.r = clamp(num(o.r, 1), 0.2, 12);
      o.h = clamp(num(o.h, 2), 0.2, 40);
    } else if (o.type === 'ladder') {
      o.width = clamp(num(o.width, 1.2), 0.5, 5);
      o.side = ['e', 'w', 'n', 's'].includes(o.side) ? o.side : 'e';
      applyLadderFrame(o);
    }
    if ('x' in o) o.x = num(o.x);
    if ('z' in o) o.z = num(o.z);
    return o;
  }
  static normalizeDocument(doc) {
    for (const o of doc.all()) this.normalizeObject(o);
    doc.arenaLimit = clamp(num(doc.arenaLimit, 120), 30, 300);
    doc.minimapLimit = clamp(num(doc.minimapLimit, Math.min(120, doc.arenaLimit)), 20, doc.arenaLimit);
    doc.environment = EnvironmentRules.normalize(doc.environment);
    if (!doc.materials) doc.materials = new MaterialSurface(doc.terrain?.size || 97, doc.arenaLimit);
    return doc;
  }
}

class Resolver {
  static rawTerrainHeight(doc, x, z) {
    return this.supportData(doc).geometry.rawTerrainHeight(x, z);
  }
  static localPoint(o, x, z) {
    const a = -rad(o.rot || 0),
      c = Math.cos(a),
      si = Math.sin(a),
      dx = x - o.x,
      dz = z - o.z;
    return { x: dx * c - dz * si, z: dx * si + dz * c };
  }
  static worldPoint(o, lx, lz) {
    const a = rad(o.rot || 0),
      c = Math.cos(a),
      si = Math.sin(a);
    return { x: o.x + lx * c - lz * si, z: o.z + lx * si + lz * c };
  }
  static rectCorners(o) {
    return [
      [-o.w / 2, -o.d / 2],
      [o.w / 2, -o.d / 2],
      [o.w / 2, o.d / 2],
      [-o.w / 2, o.d / 2],
    ].map(([x, z]) => this.worldPoint(o, x, z));
  }
  static footprintSamples(o) {
    const pts = [
      [0, 0],
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
      [0, -0.5],
      [0.5, 0],
      [0, 0.5],
      [-0.5, 0],
    ];
    return pts.map(([u, v]) => this.worldPoint(o, u * o.w, v * o.d));
  }
  static median(a) {
    const b = [...a].sort((x, y) => x - y),
      m = Math.floor(b.length / 2);
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  }
  static supportProfile(doc, o) {
    return canonicalSupportProfile(
      o,
      (x, z) => this.rawTerrainHeight(doc, x, z),
      o.type === 'building',
      (Math.max(244, doc.arenaLimit * 2 + 4) / 128) * Math.SQRT2,
    );
  }

  static refreshSupport(doc) {
    if (!this._support) this._support = new WeakMap();
    const geometry = createAuthoredWorldGeometry(RuntimeCompiler.exportContract(doc)),
      data = { geometry };
    this._support.set(doc, data);
    return data;
  }
  static supportData(doc) {
    if (!this._support) this._support = new WeakMap();
    return this._support.get(doc) || this.refreshSupport(doc);
  }
  static supportFor(doc, o) {
    return this.supportProfile(doc, o);
  }
  static terrainHeight(doc, x, z) {
    return this.supportData(doc).geometry.terrainHeight(x, z);
  }

  static objectHeight(o) {
    if (o.type === 'building') return o.levels * o.floorH;
    if (o.type === 'prop') return o.h;
    if (o.type === 'elevation') return o.rise;
    return 0;
  }
  static elevationLowPoint(o) {
    return this.worldPoint(o, 0, -o.d / 2);
  }
  static elevationHighPoint(o) {
    return this.worldPoint(o, 0, o.d / 2);
  }
  static objectBase(doc, o) {
    const g = this.supportData(doc).geometry;
    if (o.type === 'building') {
      const i = doc.buildings.findIndex((b) => b.id === o.id);
      if (i >= 0) return g.BUILDING_GEOMETRY[i].base;
    }
    if (o.type === 'elevation' && (o.kind === 'ramp' || o.kind === 'stairs')) {
      const p = this.elevationLowPoint(o);
      return g.terrainHeight(p.x, p.z) + num(o.yOffset);
    }
    return g.terrainHeight(o.x, o.z) + num(o.yOffset);
  }

  static elevationSurface(doc, e, x, z) {
    if (!Validator.pointInRect(e, x, z, 0)) return null;
    const base = this.objectBase(doc, e);
    if (e.kind === 'platform' || e.kind === 'overpass') return base + e.rise;
    const q = this.localPoint(e, x, z),
      t = clamp(q.z / e.d + 0.5, 0, 1);
    if (e.kind === 'stairs') {
      const steps = e.steps || Math.max(4, Math.ceil(e.rise / 0.34)),
        k = Math.ceil(t * steps) / steps;
      return base + e.rise * k;
    }
    return base + e.rise * t;
  }
  static walkSurfaces(doc, x, z) {
    const g=this.supportData(doc).geometry;
    if(g.AUTHORED_HEIGHTFIELD?.size>129) return g.worldSurfaceHeights(x,z);
    const a = [this.terrainHeight(doc, x, z)];
    for (const e of doc.elevation) {
      const y = this.elevationSurface(doc, e, x, z);
      if (y != null) a.push(y);
    }
    return a.sort((x, y) => x - y);
  }
  static walkSurface(doc, x, z, referenceY = null) {
    const a = this.walkSurfaces(doc, x, z);
    if (referenceY == null) return a[a.length - 1];
    let best = a[0],
      bd = Math.abs(best - referenceY);
    for (const y of a) {
      const d = Math.abs(y - referenceY);
      if (d < bd) {
        bd = d;
        best = y;
      }
    }
    return best;
  }
  static attachLadder(doc, l, parent, side = 'e', t = 0) {
    l.parentId = parent.id;
    l.attached = true;
    l.side = side;
    l.t = clamp(t, -0.45, 0.45);
    this.resolveLadder(doc, l);
  }
  static resolveLadder(doc, l) {
    const p = doc.get(l.parentId);
    if (!p || !['building', 'prop'].includes(p.type)) {
      l.attached = false;
      return;
    }
    const g = this.supportData(doc).geometry,
      bi = doc.buildings.findIndex((b) => b.id === p.id),
      pi = doc.props.findIndex((b) => b.id === p.id),
      top =
        bi >= 0
          ? g.BUILDING_GEOMETRY[bi].base + p.levels * p.floorH
          : Math.max(...g.STATIC_GEOMETRY[pi].parts.filter((q) => q.supportTop).map((q) => q.maxY)),
      resolved = resolveLadderAttachment(l, p, top, g.terrainHeight, g.PLAYER_RADIUS);
    if (resolved) Object.assign(l, resolved, { attached: true });
  }

  static objectTop(doc, o) {
    if (o.type === 'building' || o.type === 'prop' || o.type === 'elevation')
      return this.objectBase(doc, o) + this.objectHeight(o);
    if (o.type === 'mound') return this.terrainHeight(doc, o.x, o.z) + o.h;
    if (o.type === 'natural') return this.terrainHeight(doc, o.x, o.z) + o.h;
    return this.terrainHeight(doc, o.x, o.z);
  }
  static resolve(doc) {
    const { geometry } = this.refreshSupport(doc);
    for (const l of doc.ladders) {
      const compiled = geometry.LADDERS.find((x) => x.id === l.id);
      if (!l.parentId && compiled?.parentId)
        Object.assign(l, { parentId: compiled.parentId, side: compiled.side, t: compiled.t });
      this.resolveLadder(doc, l);
    }
  }
}

class AddCommand {
  constructor(doc, obj) {
    this.doc = doc;
    this.obj = clone(obj);
    this.label = 'Add';
    this.affectsTerrain = false;
  }
  do() {
    this.doc.add(clone(this.obj));
  }
  undo() {
    this.doc.remove(this.obj.id);
  }
}
class AddManyCommand {
  constructor(doc, objects) {
    this.doc = doc;
    this.objects = objects.map(clone);
    this.affectsTerrain = false;
  }
  do() {
    for (const o of this.objects) this.doc.add(clone(o));
  }
  undo() {
    for (const o of this.objects) this.doc.remove(o.id);
  }
}
class DeleteCommand {
  constructor(doc, ids) {
    this.doc = doc;
    this.ids = [...ids];
    this.removed = [];
    this.affectsTerrain = false;
  }
  do() {
    this.removed = [];
    const set = new Set(this.ids);
    for (const l of this.doc.ladders || []) if (set.has(l.parentId)) set.add(l.id);
    for (const id of set) {
      const o = this.doc.remove(id);
      if (o) this.removed.push(clone(o));
    }
  }
  undo() {
    for (const o of this.removed) this.doc.add(clone(o));
  }
}
class PatchCommand {
  constructor(doc, before, after, label = 'Edit') {
    this.doc = doc;
    this.before = clone(before);
    this.after = clone(after);
    this.label = label;
    this.affectsTerrain = false;
  }
  apply(list) {
    for (const state of list) {
      const o = this.doc.get(state.id);
      if (o) Object.assign(o, clone(state));
    }
  }
  do() {
    this.apply(this.after);
  }
  undo() {
    this.apply(this.before);
  }
}
class TerrainCommand {
  constructor(editor, changes) {
    this.editor = editor;
    this.changes = changes;
    this.affectsTerrain = true;
  }
  apply(key) {
    const surface = this.editor.doc?.terrain;
    if (!surface) return;
    for (const c of this.changes) if (c.i < surface.values.length) surface.values[c.i] = c[key];
  }
  do() {
    this.apply('after');
  }
  undo() {
    this.apply('before');
  }
}
class MaterialCommand {
  constructor(editor, changes) {
    this.editor = editor;
    this.changes = changes;
    this.affectsMaterial = true;
  }
  apply(key) {
    const surface = this.editor.doc?.materials;
    if (!surface) return;
    for (const c of this.changes) if (c.i < surface.values.length) surface.values[c.i] = c[key];
  }
  do() {
    this.apply('after');
  }
  undo() {
    this.apply('before');
  }
}
class EnvironmentCommand {
  constructor(editor, before, after) {
    this.editor = editor;
    this.before = clone(before);
    this.after = clone(after);
    this.affectsEnvironment = true;
  }
  apply(v) {
    this.editor.doc.environment = EnvironmentRules.normalize(v);
  }
  do() {
    this.apply(this.after);
  }
  undo() {
    this.apply(this.before);
  }
}
class SettingsCommand {
  constructor(editor, before, after) {
    this.editor = editor;
    this.before = before;
    this.after = after;
    this.affectsTerrain =
      before.theme !== after.theme ||
      before.arenaLimit !== after.arenaLimit ||
      JSON.stringify(before.terrain?.heightfield) !== JSON.stringify(after.terrain?.heightfield);
    this.affectsMaterial =
      JSON.stringify(before.terrain?.materials) !== JSON.stringify(after.terrain?.materials);
  }
  apply(s) {
    const d = this.editor.doc;
    d.meta = clone(s.meta);
    d.theme = s.theme;
    d.arenaLimit = s.arenaLimit;
    d.minimapLimit = s.minimapLimit;
    d.terrainModifiers = clone(s.terrain.modifiers || []);
    d.terrain = TerrainSurface.from(s.terrain.heightfield, s.arenaLimit);
    d.materials = MaterialSurface.from(s.terrain.materials, s.arenaLimit, d.terrain.size);
    if (s.environment) d.environment = EnvironmentRules.normalize(s.environment);
  }
  do() {
    this.apply(this.after);
  }
  undo() {
    this.apply(this.before);
  }
}

class Validator {
  static pointInRect(o, x, z, pad = 0) {
    const a = -rad(o.rot),
      c = Math.cos(a),
      s = Math.sin(a),
      dx = x - o.x,
      dz = z - o.z,
      lx = dx * c - dz * s,
      lz = dx * s + dz * c;
    return Math.abs(lx) <= o.w / 2 + pad && Math.abs(lz) <= o.d / 2 + pad;
  }
  static blocked(doc, x, z, r = 0.8, runtime = null) {
    const rt = runtime || RuntimeCompiler.compile(doc),
      g = rt.geometry,
      y = g.terrainHeight(x, z);
    return rt.collision.worldBlockedAt(x, z, y, g.PLAYER_HEIGHT, r);
  }
  static slope(doc, x, z, runtime = null) {
    const g = (runtime || RuntimeCompiler.compile(doc)).geometry,
      hx = g.terrainHeight(x + 1, z) - g.terrainHeight(x - 1, z),
      hz = g.terrainHeight(x, z + 1) - g.terrainHeight(x, z - 1);
    return Math.hypot(hx, hz) / 2;
  }
  static validate(doc, deep = false) {
    const out = [],
      push = (tone, text, target = null) => out.push({ tone, text, target });
    if (!doc) return out;
    const L = doc.arenaLimit,
      runtime = RuntimeCompiler.compile(doc);
    for (const o of doc.all()) {
      if (o.type === 'ladder') continue;
      if (Math.abs(o.x) > L || Math.abs(o.z) > L)
        push('bad', `${o.type} ${o.id.slice(-5)} is outside the arena.`, o.id);
      if (['road', 'building', 'prop', 'elevation'].includes(o.type))
        for (const p of o.type === 'road'
          ? roadSegments(o).flatMap((r) => Resolver.rectCorners(r))
          : Resolver.rectCorners(o))
          if (Math.abs(p.x) > L || Math.abs(p.z) > L) {
            push('bad', `${o.type} ${o.id.slice(-5)} extends outside the arena.`, o.id);
            break;
          }
    }
    const env = EnvironmentRules.normalize(doc.environment);
    if (env.sunElevation < 0 && env.ambient < 0.18)
      push('warn', 'Night ambient lighting is extremely dark; verify first-person visibility.');
    if (env.rainIntensity > 0.65 && env.wetness < 0.3)
      push('warn', 'Heavy rain with low surface wetness may look inconsistent.');
    const blue = doc.spawns.filter((s) => s.team === 'blue'),
      red = doc.spawns.filter((s) => s.team === 'red');
    if (!blue.length) push('bad', 'No Alpha spawn candidates.');
    if (!red.length) push('bad', 'No Bravo spawn candidates.');
    for (const s of doc.spawns) {
      if (this.blocked(doc, s.x, s.z, 0.8, runtime))
        push(
          'bad',
          `${s.team === 'red' ? 'BRAVO' : s.team === 'blue' ? 'ALPHA' : 'FFA'} spawn overlaps geometry.`,
          s.id,
        );
      if (this.slope(doc, s.x, s.z, runtime) > QUALITY_BASELINE.spawnSlopeWarn)
        push(
          'warn',
          `${s.team === 'red' ? 'BRAVO' : s.team === 'blue' ? 'ALPHA' : 'FFA'} spawn is on steep terrain.`,
          s.id,
        );
    }
    for (const r of doc.roads.flatMap(roadSegments)) {
      const a = rad(r.rot),
        dx = (Math.cos(a) * r.w) / 2,
        dz = (Math.sin(a) * r.w) / 2,
        h1 = Resolver.terrainHeight(doc, r.x - dx, r.z - dz),
        h2 = Resolver.terrainHeight(doc, r.x + dx, r.z + dz),
        grade = Math.abs(h2 - h1) / Math.max(1, r.w),
        block = r.kind === 'dirt' ? QUALITY_BASELINE.dirtGradeBlock : QUALITY_BASELINE.roadGradeBlock,
        warn = r.kind === 'dirt' ? QUALITY_BASELINE.dirtGradeWarn : QUALITY_BASELINE.roadGradeWarn;
      if (grade > block)
        push(
          'bad',
          `${ROAD_TYPES[r.kind]?.label || 'Road'} grade is excessive (${Math.round(grade * 100)}%).`,
          r.id,
        );
      else if (grade > warn)
        push(
          'warn',
          `${ROAD_TYPES[r.kind]?.label || 'Road'} grade is steep (${Math.round(grade * 100)}%).`,
          r.id,
        );
    }
    for (const e of doc.elevation)
      if (['ramp', 'stairs'].includes(e.kind) && e.rise / Math.max(1, e.d) > 0.6)
        push('warn', `${e.kind} is unusually steep.`, e.id);
    for (const l of doc.ladders) {
      if (l.attached && !doc.get(l.parentId)) push('bad', 'An attached ladder has no valid parent.', l.id);
      const frame = canonicalLadderFrame(l.nx, l.nz, l.side),
        dot = frame.nx * num(l.tx) + frame.nz * num(l.tz),
        tLen = Math.hypot(num(l.tx), num(l.tz));
      if (
        Math.abs(num(l.nx) - frame.nx) > 0.001 ||
        Math.abs(num(l.nz) - frame.nz) > 0.001 ||
        Math.abs(num(l.tx) - frame.tx) > 0.001 ||
        Math.abs(num(l.tz) - frame.tz) > 0.001 ||
        Math.abs(dot) > 0.001 ||
        Math.abs(tLen - 1) > 0.001
      )
        push('bad', 'Ladder orientation frame is invalid or incomplete.', l.id);
    }
    for (const issue of runtime.geometry.LADDER_ISSUES) push('bad', issue.reason, issue.id);
    const outsideMini = doc
      .all()
      .find(
        (o) => o.type !== 'ladder' && o.kind !== 'playerBoundary' && (Math.abs(o.x) > doc.minimapLimit || Math.abs(o.z) > doc.minimapLimit),
      );
    if (outsideMini) push('warn', 'Some playable content is outside the minimap extent.', outsideMini.id);
    if (!doc.flow.length)
      push('warn', 'No clear ground for bot routes. Check layer locks and leave space for movement.');
    if (deep) {
      const m = Analysis.metrics(doc);
      if (m.roads.nearMiss)
        push(
          'warn',
          `${m.roads.nearMiss} road endpoint${m.roads.nearMiss === 1 ? '' : 's'} nearly connect but miss; snap or join them.`,
        );
      if (m.traversal.unreachable.length)
        push(
          'warn',
          `${m.traversal.unreachable.length} elevated surface${m.traversal.unreachable.length === 1 ? ' is' : 's are'} unreachable in the vertical traversal graph.`,
          m.traversal.unreachable[0]?.id || null,
        );
      const parity = RuntimeCompiler.parity(doc, RuntimeCompiler.exportContract(doc));
      if (!parity.ok) push('bad', `Runtime round-trip mismatch: ${parity.issues.join('; ')}`);
      if (
        m.connectivity.components > 1 &&
        m.connectivity.largestPct < QUALITY_BASELINE.connectivityLargestPctWarn
      )
        push(
          'warn',
          `Ground walkability has ${m.connectivity.components} disconnected regions; largest is ${Math.round(m.connectivity.largestPct)}%.`,
        );
      if (m.vertical.unserved)
        push(
          'warn',
          `${m.vertical.unserved} raised platform/overpass area${m.vertical.unserved === 1 ? ' lacks' : 's lack'} nearby access.`,
        );
      out.push(...m.integrity.issues);
      const losReview = Math.min(
        QUALITY_BASELINE.losReviewMax,
        Math.max(QUALITY_BASELINE.losReviewMin, doc.minimapLimit * QUALITY_BASELINE.losReviewScale),
      );
      if (m.sight.longest > losReview)
        push(
          'warn',
          `Longest sampled player-to-player sightline is ${Math.round(m.sight.longest)}m (review threshold ${Math.round(losReview)}m for this map scale).`,
        );
    }
    if (!out.some((x) => x.tone === 'bad')) push('good', 'Map is structurally exportable.');
    return out;
  }
  static statusFrom(issues) {
    const blockers = issues.filter((i) => i.tone === 'bad').length,
      warnings = issues.filter((i) => i.tone === 'warn').length;
    if (blockers)
      return {
        state: 'blocked',
        label: 'BLOCKED',
        tone: 'bad',
        exportable: false,
        blockers,
        warnings,
        description: `${blockers} blocking issue${blockers === 1 ? '' : 's'} must be resolved before export.`,
      };
    if (warnings)
      return {
        state: 'review',
        label: 'NEEDS REVIEW',
        tone: 'warn',
        exportable: true,
        blockers: 0,
        warnings,
        description: `Structurally valid, with ${warnings} design/integrity warning${warnings === 1 ? '' : 's'} to review before calling the map ready.`,
      };
    return {
      state: 'ready',
      label: 'READY',
      tone: 'good',
      exportable: true,
      blockers: 0,
      warnings: 0,
      description:
        'Structural, spatial-integrity, traversal, spawn, runtime-parity, and baseline quality checks are clean.',
    };
  }
  static assess(doc) {
    const issues = this.validate(doc, true);
    return { issues, status: this.statusFrom(issues) };
  }
}
class IssueGuide {
  static objectLabel(o) {
    if (!o) return 'Whole map';
    if (o.type === 'spawn') return `${o.team === 'red' ? 'Bravo' : o.team === 'blue' ? 'Alpha' : 'FFA'} start`;
    if (o.type === 'road') return ROAD_TYPES[o.kind]?.label || 'Road';
    if (o.type === 'building') return BUILDINGS[o.archetype]?.label || 'Building';
    if (o.type === 'prop') return PROPS[o.kind]?.label || 'Cover';
    if (o.type === 'elevation') return ELEVATION[o.kind]?.label || 'Ramp / platform';
    if (o.type === 'ladder') return 'Ladder';
    if (o.type === 'natural') return o.kind === 'tree' ? 'Tree' : o.kind === 'bush' ? 'Bush' : 'Rock';
    return 'Map item';
  }
  static describe(issue, doc) {
    const text = String(issue.text || ''),
      low = text.toLowerCase(),
      o = issue.target ? doc?.get(issue.target) : null,
      where = o
        ? `${this.objectLabel(o)} · near X ${Math.round(num(o.x))}, Z ${Math.round(num(o.z))}`
        : 'Whole map',
      title =
        issue.tone === 'bad' ? 'Map needs a fix' : issue.tone === 'warn' ? 'Worth a quick look' : 'Looks good';
    let outTitle = title,
      fix =
        issue.tone === 'good'
          ? 'Nothing to do.'
          : 'Open the highlighted spot and adjust it until this check clears.',
      action = o ? 'focus' : null,
      label = o ? 'SHOW ME' : null;
    if (low.includes('outside the arena')) {
      outTitle = 'Something is outside the play area';
      fix =
        'Move it farther inside the map. If you intentionally need more room, open Map Options and increase the play area.';
      action = 'settings';
      label = 'MAP OPTIONS';
    } else if (low.includes('no alpha spawn')) {
      outTitle = 'Alpha needs a starting point';
      fix = 'Open Setup and add an Alpha start, or use Auto Setup.';
      action = 'gameplay';
      label = 'OPEN SETUP';
    } else if (low.includes('no bravo spawn')) {
      outTitle = 'Bravo needs a starting point';
      fix = 'Open Setup and add a Bravo start, or use Auto Setup.';
      action = 'gameplay';
      label = 'OPEN SETUP';
    } else if (low.includes('spawn overlaps geometry')) {
      outTitle = 'A team start is blocked';
      fix = 'Move this start onto clear ground away from walls, buildings, and cover.';
      action = 'focus';
      label = 'SHOW START';
    } else if (low.includes('spawn is on steep terrain')) {
      outTitle = 'A team start is on a steep slope';
      fix = 'Move the start to flatter ground, or use Ground → Flat around it.';
      action = 'terrain';
      label = 'OPEN GROUND';
    } else if (low.includes('grade is excessive') || low.includes('grade is steep')) {
      outTitle = 'A road is too steep';
      fix = 'Use Ground → Flat or Smooth under the road, or redraw it on a gentler route.';
      action = 'terrain';
      label = 'OPEN GROUND';
    } else if (low.includes('unusually steep')) {
      outTitle = 'A climb is too steep';
      fix = 'Make the ramp or stairs longer, or lower the height so players can use it naturally.';
      action = 'focus';
      label = 'SHOW ME';
    } else if (low.includes('ladder') && low.includes('parent')) {
      outTitle = 'A ladder lost its attachment';
      fix = 'Place the ladder against a valid wall or platform again, or delete it and add it again.';
      action = 'focus';
      label = 'SHOW LADDER';
    } else if (low.includes('ladder orientation')) {
      outTitle = 'A ladder is facing the wrong way';
      fix = 'Place it again against the wall you want players to climb.';
      action = 'focus';
      label = 'SHOW LADDER';
    } else if (low.includes('minimap extent')) {
      outTitle = 'Something is outside the map preview';
      fix = 'Move it farther inside, or open Map Options → Advanced if the map really needs to be larger.';
      action = 'settings';
      label = 'MAP OPTIONS';
    } else if (low.includes('bot paths')) {
      outTitle = 'Bots do not have routes yet';
      fix = 'Open Setup and tap Auto Setup. Breach will create sensible routes for you.';
      action = 'gameplay';
      label = 'OPEN SETUP';
    } else if (low.includes('road endpoint')) {
      outTitle = 'Two roads almost connect';
      fix = 'Open Build → Roads and snap the nearby ends together.';
      action = 'roads';
      label = 'OPEN BUILD';
    } else if (low.includes('unreachable') || low.includes('lacks nearby access')) {
      outTitle = 'Players cannot clearly reach a raised area';
      fix = 'Add stairs, a ramp, or a ladder so players can get there.';
      action = 'build';
      label = 'OPEN BUILD';
    } else if (low.includes('walkability') && low.includes('disconnected')) {
      outTitle = 'Part of the map may be cut off';
      fix =
        'Use Test → Details to see the separated area, then clear blockers or smooth the ground so players can reach it.';
      action = 'analysis';
      label = 'TEST DETAILS';
    } else if (low.includes('runtime round-trip')) {
      outTitle = 'The saved map data does not match the editor';
      fix =
        'Undo the last structural change and try again. If it remains, save the draft and reopen it. Error Details contains the developer information.';
      action = 'analysis';
      label = 'TEST DETAILS';
    } else if (low.includes('night ambient')) {
      outTitle = 'The map may be too dark';
      fix = 'Open Look & Weather and choose a brighter look or raise the light, then preview it again.';
      action = 'environment';
      label = 'LOOK & WEATHER';
    } else if (low.includes('heavy rain')) {
      outTitle = 'Rain and ground wetness do not match';
      fix = 'Open Look & Weather and either reduce the rain or increase wetness.';
      action = 'environment';
      label = 'LOOK & WEATHER';
    } else if (low.includes('sightline')) {
      outTitle = 'A lane may be too exposed';
      fix = 'Use Test → Details to review the long lane. Add cover only if it feels too open in playtest.';
      action = 'analysis';
      label = 'TEST DETAILS';
    } else if (low.includes('raw terrain relief') || low.includes('terrain relief')) {
      outTitle = 'Review ground support';
      fix = 'Inspect the object for exposed gaps. Move it to gentler ground if needed.';
      action = 'focus';
      label = 'SHOW OBJECT';
    } else if (low.includes('air gap') || low.includes('burial offset')) {
      outTitle = 'An object is floating or buried';
      fix = 'Move it up or down until it sits naturally on the ground.';
      action = 'focus';
      label = 'SHOW ME';
    } else if (low.includes('foundation') && low.includes('resolv')) {
      outTitle = 'A building does not sit cleanly on the ground';
      fix = 'Use Ground → Flat under the building, or move it onto supported ground.';
      action = 'terrain';
      label = 'OPEN GROUND';
    } else if (low.includes('physically overlap') || low.includes('overlap each other')) {
      outTitle = 'Two solid objects overlap';
      fix = 'Move, rotate, or resize the highlighted objects so they no longer occupy the same space.';
      action = 'focus';
      label = 'SHOW ME';
    } else if (low.includes('ladder') && (low.includes('stale') || low.includes('orphan'))) {
      outTitle = 'A ladder is no longer connected';
      fix = 'Place it against a valid wall again, or delete it and add it again.';
      action = 'focus';
      label = 'SHOW LADDER';
    }
    return {
      title: issue.title || outTitle,
      where,
      fix: issue.fix || fix,
      action: issue.fix ? 'focus' : action,
      label: issue.fix ? 'SHOW OBJECT' : label,
      reason: text,
      target: issue.target || null,
    };
  }
}
class Analysis {
  static lerp(a, b, t) {
    return a + (b - a) * t;
  }
  static colorRamp(t, stops) {
    t = clamp(t, 0, 1);
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const [a, c1] = stops[i - 1],
          [b, c2] = stops[i],
          q = (t - a) / Math.max(0.0001, b - a);
        return [c1[0] + (c2[0] - c1[0]) * q, c1[1] + (c2[1] - c1[1]) * q, c1[2] + (c2[2] - c1[2]) * q];
      }
    }
    return stops.at(-1)[1];
  }
  static sampleGrid(doc, n = 42, limit = doc.arenaLimit, runtime = null) {
    const out = [],
      step = (limit * 2) / (n - 1);
    runtime = runtime || RuntimeCompiler.compile(doc);
    const g = runtime.geometry;
    for (let iz = 0; iz < n; iz++)
      for (let ix = 0; ix < n; ix++) {
        const x = -limit + ix * step,
          z = -limit + iz * step,
          h = g.terrainHeight(x, z),
          s = Validator.slope(doc, x, z, runtime),
          blocked = Validator.blocked(doc, x, z, 0.75, runtime);
        out.push({ ix, iz, x, z, h, s, blocked, walkable: !blocked && s <= 0.55 });
      }
    return { n, step, cells: out };
  }
  static heightStats(doc, runtime = null) {
    const g = this.sampleGrid(doc, 40, doc.arenaLimit, runtime),
      hs = g.cells.map((c) => c.h),
      ss = g.cells.map((c) => c.s),
      walk = g.cells.filter((c) => c.walkable).length;
    return {
      min: Math.min(...hs),
      max: Math.max(...hs),
      range: Math.max(...hs) - Math.min(...hs),
      avgSlope: ss.reduce((a, b) => a + b, 0) / ss.length,
      maxSlope: Math.max(...ss),
      walkablePct: (walk / g.cells.length) * 100,
      blockedPct: (g.cells.filter((c) => c.blocked).length / g.cells.length) * 100,
    };
  }
  static obstacleTop(doc, o) {
    return Resolver.objectTop(doc, o);
  }
  static pointOccluded(doc, x, z, y) {
    for (const o of [...doc.buildings, ...doc.props])
      if (
        Validator.pointInRect(o, x, z, 0.05) &&
        y >= Resolver.objectBase(doc, o) - 0.1 &&
        y <= this.obstacleTop(doc, o) + 0.1
      )
        return true;
    for (const e of doc.elevation)
      if (Validator.pointInRect(e, x, z, 0.05)) {
        const surf = Resolver.elevationSurface(doc, e, x, z),
          base = Resolver.objectBase(doc, e);
        if (
          e.kind === 'platform' || e.kind === 'overpass'
            ? y >= surf - 0.4 && y <= surf + 0.12
            : y >= base - 0.1 && y <= surf + 0.12
        )
          return true;
      }
    for (const m of doc.mounds)
      if (Math.hypot(x - m.x, z - m.z) < m.base * 0.46 && y <= this.obstacleTop(doc, m) + 0.1) return true;
    for (const n of doc.naturals)
      if (Math.hypot(x - n.x, z - n.z) < n.r && y <= this.obstacleTop(doc, n) + 0.1) return true;
    return Resolver.terrainHeight(doc, x, z) > y - 0.12;
  }
  static lineClear(doc, a, b) {
    const ay = Resolver.walkSurface(doc, a.x, a.z) + num(a.yOffset) + 1.55,
      by = Resolver.walkSurface(doc, b.x, b.z) + num(b.yOffset) + 1.55,
      dist = Math.hypot(b.x - a.x, b.z - a.z),
      steps = Math.max(2, Math.ceil(dist / 1.5));
    for (let i = 1; i < steps; i++) {
      const t = i / steps,
        x = this.lerp(a.x, b.x, t),
        z = this.lerp(a.z, b.z, t),
        y = this.lerp(ay, by, t);
      if (this.pointOccluded(doc, x, z, y)) return false;
    }
    return true;
  }
  static connectivity(doc, runtime = null) {
    runtime = runtime || RuntimeCompiler.compile(doc);
    const L = Math.min(doc.arenaLimit, Math.max(30, doc.minimapLimit)),
      step = Math.max(4, Math.min(7, L / 12)),
      xs = [],
      zs = [];
    for (let v = -L + step / 2; v <= L - step / 2; v += step) xs.push(v);
    for (let v = -L + step / 2; v <= L - step / 2; v += step) zs.push(v);
    const ok = new Set(),
      key = (i, j) => `${i},${j}`;
    for (let j = 0; j < zs.length; j++)
      for (let i = 0; i < xs.length; i++)
        if (
          !Validator.blocked(doc, xs[i], zs[j], 0.75, runtime) &&
          Validator.slope(doc, xs[i], zs[j], runtime) <= 0.55
        )
          ok.add(key(i, j));
    const seen = new Set(),
      sizes = [];
    for (const k of ok) {
      if (seen.has(k)) continue;
      let count = 0,
        q = [k];
      seen.add(k);
      while (q.length) {
        const cur = q.pop(),
          [i, j] = cur.split(',').map(Number);
        count++;
        for (const [di, dj] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nk = key(i + di, j + dj);
          if (ok.has(nk) && !seen.has(nk)) {
            seen.add(nk);
            q.push(nk);
          }
        }
      }
      sizes.push(count);
    }
    sizes.sort((a, b) => b - a);
    const total = ok.size,
      largest = sizes[0] || 0;
    return { components: sizes.length, total, largest, largestPct: total ? (largest / total) * 100 : 0, step };
  }
  static spawnDiagnostics(doc, runtime = null) {
    const teamEnemy = (t) => (t === 'blue' ? 'red' : t === 'red' ? 'blue' : null),
      out = [];
    runtime = runtime || RuntimeCompiler.compile(doc);
    for (const s of doc.spawns) {
      const enemyTeam = teamEnemy(s.team),
        enemies = enemyTeam
          ? doc.spawns.filter((e) => e.team === enemyTeam)
          : doc.spawns.filter((e) => e.id !== s.id),
        blocked = Validator.blocked(doc, s.x, s.z, 0.8, runtime),
        slope = Validator.slope(doc, s.x, s.z, runtime),
        nearestEnemy = enemies.length
          ? Math.min(...enemies.map((e) => Math.hypot(e.x - s.x, e.z - s.z)))
          : Infinity,
        nearestAlly = Math.min(
          ...doc.spawns
            .filter((e) => e.team === s.team && e.id !== s.id)
            .map((e) => Math.hypot(e.x - s.x, e.z - s.z)),
          Infinity,
        ),
        visible = enemies.filter(
          (e) =>
            Math.hypot(e.x - s.x, e.z - s.z) <= num(doc.spawnPolicy.lineOfSightDistance, 40) &&
            this.lineClear(doc, s, e),
        ),
        minEnemy = num(doc.spawnPolicy.minEnemyDistance, 14);
      let risk = 0;
      if (blocked) risk += 4;
      if (slope > 0.55) risk += 3;
      else if (slope > 0.38) risk += 1;
      if (nearestEnemy < minEnemy) risk += 2;
      if (visible.length) risk += Math.min(3, visible.length);
      if (nearestAlly < 2.5) risk += 1;
      const hardBad = blocked || slope > 0.65,
        tone = hardBad ? 'bad' : risk >= 2 ? 'warn' : 'good';
      out.push({ spawn: s, blocked, slope, nearestEnemy, nearestAlly, visible, risk, tone });
    }
    return out;
  }
  static rayBoundaryDistance(doc, x, z, a) {
    const dx = Math.cos(a),
      dz = Math.sin(a),
      L = doc.arenaLimit,
      tx = Math.abs(dx) < 1e-9 ? Infinity : ((dx > 0 ? L : -L) - x) / dx,
      tz = Math.abs(dz) < 1e-9 ? Infinity : ((dz > 0 ? L : -L) - z) / dz;
    return Math.max(0, Math.min(tx > 0 ? tx : Infinity, tz > 0 ? tz : Infinity));
  }
  static visibilityDistance(doc, x, z, a, max = null) {
    const boundary = this.rayBoundaryDistance(doc, x, z, a),
      limit = Number.isFinite(max) ? Math.min(max, boundary) : boundary,
      eye = Resolver.terrainHeight(doc, x, z) + 1.55,
      step = 1.5;
    for (let d = step; d < limit; d += step) {
      const px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d;
      if (this.pointOccluded(doc, px, pz, eye)) return Math.max(0, d - step);
    }
    return limit;
  }
  static sightlines(doc, runtime = null) {
    runtime = runtime || RuntimeCompiler.compile(doc);
    const L = Math.min(doc.arenaLimit, Math.max(30, doc.minimapLimit)),
      pts = [],
      step = Math.max(12, L / 4.5),
      seen = new Set(),
      add = (x, z) => {
        if (
          Math.abs(x) > L ||
          Math.abs(z) > L ||
          Validator.blocked(doc, x, z, 0.8, runtime) ||
          Validator.slope(doc, x, z, runtime) > 0.55
        )
          return;
        const k = `${Math.round(x * 2) / 2},${Math.round(z * 2) / 2}`;
        if (seen.has(k)) return;
        seen.add(k);
        pts.push({ x, z, yOffset: 0 });
      };
    for (let z = -L + step / 2; z < L; z += step) for (let x = -L + step / 2; x < L; x += step) add(x, z);
    for (const s of doc.spawns) add(s.x, s.z);
    let longest = 0,
      longestRay = null,
      sum = 0,
      clearPairs = 0,
      testedPairs = 0;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i],
          b = pts[j],
          d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d < 8) continue;
        testedPairs++;
        if (!this.lineClear(doc, a, b)) continue;
        sum += d;
        clearPairs++;
        if (d > longest) {
          longest = d;
          longestRay = { a: { x: a.x, z: a.z }, b: { x: b.x, z: b.z } };
        }
      }
    return {
      longest,
      average: clearPairs ? sum / clearPairs : 0,
      longestRay,
      samples: testedPairs,
      clearPairs,
      sampled: true,
      method: 'walkable-player-pairs',
    };
  }
  static rectOverlap(a, b) {
    const axes = [];
    for (const o of [a, b]) {
      const A = rad(o.rot || 0);
      axes.push({ x: Math.cos(A), z: Math.sin(A) }, { x: -Math.sin(A), z: Math.cos(A) });
    }
    const ca = Resolver.rectCorners(a),
      cb = Resolver.rectCorners(b);
    for (const ax of axes) {
      const pa = ca.map((p) => p.x * ax.x + p.z * ax.z),
        pb = cb.map((p) => p.x * ax.x + p.z * ax.z);
      if (Math.max(...pa) <= Math.min(...pb) + 0.05 || Math.max(...pb) <= Math.min(...pa) + 0.05) return false;
    }
    return true;
  }
  static distanceToRect(o, x, z) {
    const q = Resolver.localPoint(o, x, z),
      dx = Math.max(Math.abs(q.x) - o.w / 2, 0),
      dz = Math.max(Math.abs(q.z) - o.d / 2, 0);
    return Math.hypot(dx, dz);
  }
  // Placement and Map Check use this same assessment of the compiled world.
  static objectSupport(doc, o, runtime = RuntimeCompiler.compile(doc)) {
    const g = runtime.geometry,
      p = Resolver.supportFor(doc, o),
      issues = [];
    const add = (tone, code, title, text, fix) =>
      issues.push({ tone, code, title, text, fix, target: o.id, kind: 'support' });
    const building = o.type === 'building',
      bg = building ? g.BUILDING_GEOMETRY[doc.buildings.findIndex((b) => b.id === o.id)] : null;
    const base = bg?.base ?? g.terrainHeight(o.x, o.z) + num(o.yOffset);
    if (p.active) {
      const limit = QUALITY_BASELINE.buildingReliefBlock;
      // Retain the placement safety limit, but do not warn for supported slopes within it.
      if (building && p.relief > limit)
        add(
          'bad',
          'support-limit',
          'Ground too steep for this pad',
          `The required ground adjustment spans ${p.relief.toFixed(1)} m; the supported limit is ${limit.toFixed(1)} m.`,
          'Move the object to gentler ground. To reshape this spot, move the object aside first, shape the ground, then place it again.',
        );
      if (!building && p.relief > QUALITY_BASELINE.propReliefWarn)
        add(
          'warn',
          'uneven-ground',
          'Check cover on this slope',
          `Ground height varies ${p.relief.toFixed(1)} m beneath this object.`,
          'Test cover and access from both sides. Its base follows the terrain without changing the surrounding ground.',
        );
      let dev = 0;
      const nx = Math.max(2, Math.ceil(o.w / 2)),
        nz = Math.max(2, Math.ceil(o.d / 2));
      for (let iz = 0; iz <= nz; iz++)
        for (let ix = 0; ix <= nx; ix++) {
          const q = Resolver.worldPoint(o, o.w * (ix / nx - 0.5), o.d * (iz / nz - 0.5));
          dev = Math.max(dev, Math.abs(g.terrainHeight(q.x, q.z) - base));
        }
      if (building && dev > 0.12)
        add(
          'bad',
          'support-plane',
          'Ground cuts through the support pad',
          `The compiled ground differs from the object base by ${dev.toFixed(2)} m.`,
          'Move this object or nearby objects so their support pads no longer conflict.',
        );
      if (
        building &&
        base - p.min > 0.05 &&
        !bg.parts.some(
          (part) =>
            part.role === 'foundation' &&
            part.playerSolid !== false &&
            part.projectileSolid !== false &&
            part.bottomY <= p.min &&
            Math.abs(part.topY - base) < 0.02,
        )
      )
        add(
          'bad',
          'foundation-missing',
          'Foundation support is missing',
          'The compiled foundation does not span the ground-to-floor gap.',
          'Move and replace this building. If the problem remains, keep the draft and do not publish it.',
        );
    } else if (Math.abs(num(o.yOffset)) > 0.25)
      add(
        'warn',
        'manual-height',
        'Check the adjusted height',
        `This object has a manual height offset of ${num(o.yOffset).toFixed(1)} m.`,
        'Check its support in Test. Use the height control or add a platform if it is floating.',
      );
    if (bg) {
      const b = g.BUILDINGS[doc.buildings.findIndex((b) => b.id === o.id)],
        doors = g.buildingWallOpenings(b, 0, 'front').filter((x) => x.kind === 'door');
      const usable = doors.some((door) => {
        if (door.w < g.PLAYER_RADIUS * 2 || door.top - door.bottom < g.PLAYER_HEIGHT) return false;
        let previous = base;
        for (let i = 0; i <= 8; i++) {
          const q = Resolver.worldPoint(o, door.u, -o.d / 2 + 1 - i * 0.25),
            y = g.worldSupportHeight(q.x, q.z, base, false);
          if (
            Math.abs(y - previous) > g.MAX_STEP_HEIGHT ||
            Math.abs(y - base) > g.MAX_STEP_HEIGHT ||
            runtime.collision.worldBlockedAt(q.x, q.z, y + 0.01, g.PLAYER_HEIGHT, g.PLAYER_RADIUS)
          )
            return false;
          previous = y;
        }
        return true;
      });
      if (doors.length && !usable)
        add(
          'bad',
          'entrance-blocked',
          'Building entrance is blocked',
          'No ground-floor doorway has clear standing-player space and a walkable threshold in the compiled geometry.',
          'Clear the doorway, adjust the building height, or add a suitable landing. Test walking through the entrance.',
        );
    }
    return { issues, profile: p };
  }
  static spatialIntegrity(doc) {
    const runtime = RuntimeCompiler.compile(doc),
      physical = runtime.geometry;
    const issues = [],
      push = (tone, text, target = null, kind = 'spatial') => issues.push({ tone, text, target, kind }),
      supports = [];
    for (const o of [...doc.buildings, ...doc.props]) {
      const result = this.objectSupport(doc, o, runtime),
        p = result.profile;
      supports.push({
        id: o.id,
        type: o.type,
        level: p.level,
        relief: p.relief,
        min: p.min,
        max: p.max,
        active: p.active,
      });
      issues.push(...result.issues);
    }
    for (let i = 0; i < doc.buildings.length; i++)
      for (let j = i + 1; j < doc.buildings.length; j++)
        if (
          this.rectOverlap(doc.buildings[i], doc.buildings[j]) &&
          physical.BUILDING_GEOMETRY[i].parts.some(
            (a) =>
              !a.decorative &&
              physical.BUILDING_GEOMETRY[j].parts.some((b) => !b.decorative && boxesOverlap(a, b)),
          )
        )
          push('bad', 'Two buildings physically overlap.', doc.buildings[j].id, 'overlap');
    for (const l of doc.ladders) {
      const p = doc.get(l.parentId);
      if (l.attached && p) {
        const expected = { ...l };
        Resolver.resolveLadder(doc, expected);
        const bg = Math.abs(l.bottomY - expected.bottomY),
          tg = Math.abs(l.topY - expected.topY);
        if (bg > 0.15 || tg > 0.15)
          push(
            'bad',
            `Attached ladder endpoints are stale (bottom ${bg.toFixed(2)}m, top ${tg.toFixed(2)}m mismatch).`,
            l.id,
            'attachment',
          );
      } else if (l.attached && !p)
        push('bad', 'Attached ladder is orphaned from its parent.', l.id, 'attachment');
    }
    for (const e of doc.elevation.filter((x) => x.kind === 'ramp' || x.kind === 'stairs')) {
      const index = doc.elevation.indexOf(e),
        ramp = physical.ELEVATION_GEOMETRY[index]?.playerRamps[0];
      if (!ramp) continue;
      const hp = { x: ramp.x2, z: ramp.z2 ?? ramp.z },
        top = ramp.y1,
        candidates = [physical.terrainHeight(hp.x, hp.z)],
        landings = [
          ...physical.STATIC_SUPPORTS,
          ...physical.BUILDING_GEOMETRY.flatMap((g) => g.supports),
          ...physical.ELEVATION_GEOMETRY.filter((_, i) => i !== index).flatMap((g) => g.supports),
        ];
      for (const q of landings) {
        if (q.type === 'rect' && this.distanceToRect(q, hp.x, hp.z) < 1.5) candidates.push(q.y);
        else if (q.type === 'round' && Math.hypot(q.x - hp.x, q.z - hp.z) < q.r + 1.5) candidates.push(q.y);
      }
      const gap = Math.min(...candidates.map((y) => Math.abs(y - top)));
      if (gap > 1.15)
        push(
          'warn',
          'These steps end without a landing. Add a floor if you want to keep walking.',
          e.id,
          'traversal',
        );
    }
    for (const r of doc.roads.flatMap(roadSegments)) {
      const a = rad(r.rot),
        ux = Math.cos(a),
        uz = Math.sin(a),
        nx = -uz,
        nz = ux,
        N = Math.max(4, Math.ceil(r.w / 8));
      let cross = 0,
        through = null;
      for (let i = 0; i <= N; i++) {
        const t = i / N - 0.5,
          x = r.x + ux * r.w * t,
          z = r.z + uz * r.w * t,
          lh = Resolver.terrainHeight(doc, x + (nx * r.d) / 2, z + (nz * r.d) / 2),
          rh = Resolver.terrainHeight(doc, x - (nx * r.d) / 2, z - (nz * r.d) / 2);
        cross = Math.max(cross, Math.abs(lh - rh) / Math.max(1, r.d));
        if (!through) through = doc.buildings.find((b) => Validator.pointInRect(b, x, z, 0.25)) || null;
      }
      if (cross > QUALITY_BASELINE.roadCrossSlopeBlock)
        push(
          'bad',
          `${ROAD_TYPES[r.kind]?.label || 'Road'} cross-slope reaches ${Math.round(cross * 100)}%; reshape terrain or reroute the road.`,
          r.id,
          'road',
        );
      else if (cross > QUALITY_BASELINE.roadCrossSlopeWarn)
        push(
          'warn',
          `${ROAD_TYPES[r.kind]?.label || 'Road'} cross-slope reaches ${Math.round(cross * 100)}%; review the road shoulder/grade.`,
          r.id,
          'road',
        );
      if (through)
        push(
          'bad',
          `${ROAD_TYPES[r.kind]?.label || 'Road'} centerline passes through a building footprint.`,
          r.id,
          'overlap',
        );
    }
    for (const n of doc.naturals) {
      const pts = [
          [n.x + n.r, n.z],
          [n.x - n.r, n.z],
          [n.x, n.z + n.r],
          [n.x, n.z - n.r],
        ],
        hs = pts.map(([x, z]) => Resolver.terrainHeight(doc, x, z)),
        relief = Math.max(...hs) - Math.min(...hs);
      if (n.kind === 'rock' && relief > QUALITY_BASELINE.rockReliefWarn)
        push(
          'warn',
          `Rock spans ${relief.toFixed(1)}m of terrain relief and may appear unsupported.`,
          n.id,
          'support',
        );
    }
    return {
      issues,
      supports,
      bad: issues.filter((i) => i.tone === 'bad').length,
      warn: issues.filter((i) => i.tone === 'warn').length,
    };
  }
  static coverDensity(doc, runtime = null) {
    const g = this.sampleGrid(doc, 34, Math.min(doc.arenaLimit, Math.max(30, doc.minimapLimit)), runtime);
    return (g.cells.filter((c) => c.blocked).length / g.cells.length) * 100;
  }
  static verticalAccess(doc) {
    let elevated = 0,
      unserved = 0;
    for (const e of doc.elevation) {
      if (e.rise < 1.5) continue;
      elevated++;
      const near =
        doc.elevation.some(
          (o) =>
            o.id !== e.id &&
            ['ramp', 'stairs'].includes(o.kind) &&
            Math.hypot(o.x - e.x, o.z - e.z) < Math.max(e.w, e.d) / 2 + 12,
        ) || doc.ladders.some((l) => Math.hypot(l.x - e.x, l.z - e.z) < Math.max(e.w, e.d) / 2 + 8);
      if (['platform', 'overpass'].includes(e.kind) && !near) unserved++;
    }
    return {
      elevated,
      unserved,
      connectors: doc.ladders.length + doc.elevation.filter((e) => ['ramp', 'stairs'].includes(e.kind)).length,
    };
  }
  static traversalGraph(doc) {
    const nodes = [{ id: 'ground', kind: 'ground', label: 'Ground', reachable: true }],
      edges = [],
      surface = [];
    for (const e of doc.elevation) {
      if (e.rise < 1.2) continue;
      const n = {
        id: e.id,
        kind: e.kind,
        label: `${e.kind} ${e.id.slice(-4)}`,
        x: e.x,
        z: e.z,
        y: Resolver.objectTop(doc, e),
        w: e.w,
        d: e.d,
      };
      nodes.push(n);
      surface.push(n);
      if (['ramp', 'stairs'].includes(e.kind)) edges.push(['ground', e.id]);
    }
    for (const b of doc.buildings) {
      const ladders = doc.ladders.filter((l) => l.parentId === b.id);
      if (!ladders.length) continue;
      const n = {
        id: `roof:${b.id}`,
        kind: 'roof',
        label: `Roof ${b.id.slice(-4)}`,
        x: b.x,
        z: b.z,
        y: Resolver.objectTop(doc, b),
        w: b.w,
        d: b.d,
      };
      nodes.push(n);
      surface.push(n);
      for (const l of ladders) edges.push(['ground', n.id]);
    }
    for (let i = 0; i < surface.length; i++)
      for (let j = i + 1; j < surface.length; j++) {
        const a = surface[i],
          b = surface[j],
          dist = Math.hypot(a.x - b.x, a.z - b.z),
          reach = Math.max(a.w || 8, a.d || 8, b.w || 8, b.d || 8) * 0.55 + 7;
        if (Math.abs(a.y - b.y) <= 1.4 && dist < reach) edges.push([a.id, b.id]);
        else if (
          (['ramp', 'stairs'].includes(a.kind) || ['ramp', 'stairs'].includes(b.kind)) &&
          dist < reach + 5 &&
          Math.abs(a.y - b.y) <= 2.2
        )
          edges.push([a.id, b.id]);
      }
    const adj = new Map(nodes.map((n) => [n.id, []]));
    for (const [a, b] of edges) {
      adj.get(a)?.push(b);
      adj.get(b)?.push(a);
    }
    const seen = new Set(['ground']),
      q = ['ground'];
    while (q.length) {
      const cur = q.shift();
      for (const n of adj.get(cur) || [])
        if (!seen.has(n)) {
          seen.add(n);
          q.push(n);
        }
    }
    const unreachable = nodes.filter((n) => n.id !== 'ground' && !seen.has(n.id));
    return { nodes, edges, reachable: seen.size - 1, total: nodes.length - 1, unreachable };
  }
  static roadNetwork(doc) {
    const roads = doc.roads.flatMap(roadSegments),
      eps = [];
    const seg = (r) => {
      const a = rad(r.rot),
        dx = (Math.cos(a) * r.w) / 2,
        dz = (Math.sin(a) * r.w) / 2;
      return [
        { x: r.x - dx, z: r.z - dz },
        { x: r.x + dx, z: r.z + dz },
      ];
    };
    for (const r of doc.roads) {
      const p = roadNodes(r);
      eps.push({ road: r, p: p[0] }, { road: r, p: p.at(-1) });
    }
    const pointSeg = (p, a, b) => {
      const vx = b.x - a.x,
        vz = b.z - a.z,
        L = vx * vx + vz * vz || 1,
        t = clamp(((p.x - a.x) * vx + (p.z - a.z) * vz) / L, 0, 1),
        q = { x: a.x + t * vx, z: a.z + t * vz };
      return { q, d: Math.hypot(p.x - q.x, p.z - q.z) };
    };
    const intersect = (a, b, c, d) => {
      const r = { x: b.x - a.x, z: b.z - a.z },
        s = { x: d.x - c.x, z: d.z - c.z },
        den = r.x * s.z - r.z * s.x;
      if (Math.abs(den) < 1e-6) return null;
      const q = { x: c.x - a.x, z: c.z - a.z },
        t = (q.x * s.z - q.z * s.x) / den,
        u = (q.x * r.z - q.z * r.x) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { x: a.x + t * r.x, z: a.z + t * r.z };
      return null;
    };
    let connected = 0,
      nearMiss = 0,
      junctions = 0;
    for (let i = 0; i < eps.length; i++) {
      let best = Infinity;
      for (const r of roads) {
        if (r.id === eps[i].road.id) continue;
        const [a, b] = seg(r),
          v = pointSeg(eps[i].p, a, b);
        best = Math.min(best, v.d);
      }
      if (best < 0.35) connected++;
      else if (best < 3.2) nearMiss++;
    }
    for (let i = 0; i < roads.length; i++)
      for (let j = i + 1; j < roads.length; j++) {
        const [a, b] = seg(roads[i]),
          [c, d] = seg(roads[j]);
        if (roads[i].id !== roads[j].id && intersect(a, b, c, d)) junctions++;
      }
    let maxGrade = 0,
      worstGradeRoadId = null;
    for (const r of roads) {
      const a = rad(r.rot),
        ux = Math.cos(a),
        uz = Math.sin(a),
        N = Math.max(3, Math.ceil(r.w / 5));
      let prev = null;
      for (let i = 0; i <= N; i++) {
        const t = i / N - 0.5,
          x = r.x + ux * r.w * t,
          z = r.z + uz * r.w * t,
          y = Resolver.terrainHeight(doc, x, z);
        if (prev) {
          const g = Math.abs(y - prev.y) / Math.max(0.01, Math.hypot(x - prev.x, z - prev.z));
          if (g > maxGrade) {
            maxGrade = g;
            worstGradeRoadId = r.id;
          }
        }
        prev = { x, z, y };
      }
    }
    return { endpoints: eps.length, connected, nearMiss, junctions, maxGrade, worstGradeRoadId };
  }
  static metrics(doc) {
    const runtime = RuntimeCompiler.compile(doc),
      terrain = this.heightStats(doc, runtime),
      connectivity = this.connectivity(doc, runtime),
      spawns = this.spawnDiagnostics(doc, runtime),
      sight = this.sightlines(doc, runtime),
      cover = this.coverDensity(doc, runtime),
      vertical = this.verticalAccess(doc),
      traversal = this.traversalGraph(doc),
      roads = this.roadNetwork(doc),
      integrity = this.spatialIntegrity(doc),
      badSpawns = spawns.filter((s) => s.tone === 'bad').length,
      warnSpawns = spawns.filter((s) => s.tone === 'warn').length,
      blue = spawns.filter((s) => s.spawn.team === 'blue'),
      red = spawns.filter((s) => s.spawn.team === 'red'),
      avg = (a) => (a.length ? a.reduce((q, s) => q + s.risk, 0) / a.length : 0);
    return {
      terrain,
      connectivity,
      spawns,
      sight,
      cover,
      vertical,
      traversal,
      roads,
      integrity,
      badSpawns,
      warnSpawns,
      blueRisk: avg(blue),
      redRisk: avg(red),
    };
  }
}

class RuntimeCompiler {
  static exportContract(d) {
    const clean = (o) => {
        const c = clone(o);
        delete c.type;
        delete c.groupId;
        return c;
      },
      ladderOut = (l) => {
        const c = clean(l),
          frame = canonicalLadderFrame(c.nx, c.nz, c.side);
        Object.assign(c, frame);
        return c;
      },
      spawnOut = (s) => [
        s.x,
        s.z,
        Math.abs(s.yOffset) > 0.001 ? s.yOffset : 0,
        s.yaw,
        s.id || '',
        s.groupId || '',
      ];
    return {
      schema: 'breach-authored-map',
      schemaVersion: 3,
      creatorVersion: VERSION,
      meta: clone(d.meta),
      theme: d.theme,
      arenaLimit: d.arenaLimit,
      minimapLimit: d.minimapLimit,
      terrain: {
        preset: d.theme,
        modifiers: clone(d.terrainModifiers),
        heightfield: d.terrain.serialize(),
        materials: d.materials.serialize(),
      },
      environment: clone(d.environment),
      roads: d.roads.map(clean),
      buildings: d.buildings.map((o) => clean(resolveAsset(o, 'building'))),
      staticBoxes: d.props.map((o) => {
        const c = clean(resolveAsset({ ...o, kind: runtimePropKind(o.kind) }, 'prop'));
        return c;
      }),
      elevationObjects: d.elevation.map((o) => clean(resolveAsset(o, 'elevation'))),
      pyramids: d.mounds.map(clean),
      naturalObstacles: d.naturals.map((o) => {
        const c = clean(o);
        c.type = o.kind;
        delete c.kind;
        return c;
      }),
      ladders: d.ladders.map(ladderOut),
      combatFlowNodes: d.flow.map(clean),
      spawnSets: {
        blue: d.spawns.filter((s) => s.team === 'blue').map(spawnOut),
        red: d.spawns.filter((s) => s.team === 'red').map(spawnOut),
        ffa: [
          ...d.spawns.filter((s) => s.team === 'blue').map(spawnOut),
          ...d.spawns.filter((s) => s.team === 'red').map(spawnOut),
          ...d.spawns.filter((s) => s.team === 'ffa').map(spawnOut),
        ],
      },
      spawnPolicy: clone(d.spawnPolicy),
    };
  }
  static compile(doc) {
    const exported = this.exportContract(doc),
      safe = sanitizeUploadedMapDefinition(exported),
      geometry = createAuthoredWorldGeometry(safe),
      collision = createAuthoredWorldCollision(geometry);
    return { exported, safe, geometry, collision };
  }
  static collision(doc) {
    return this.compile(doc).geometry.WORLD_PLAYER_COLLIDERS;
  }
  static terrainFingerprint(doc) {
    const pts = [
      [-0.75, -0.75],
      [-0.4, 0.3],
      [0, 0],
      [0.35, -0.55],
      [0.72, 0.62],
    ].map(([a, b]) => [a * doc.arenaLimit, b * doc.arenaLimit]);
    return pts.map(([x, z]) => +Resolver.terrainHeight(doc, x, z).toFixed(3));
  }
  static stats(doc) {
    return {
      objects: doc.all().length,
      roads: doc.roads.length,
      colliders: this.collision(doc).length,
      terrainCells: doc.terrain.values.length,
      materialCells: doc.materials.values.length,
      spawns: doc.spawns.length,
      ladders: doc.ladders.length,
      flow: doc.flow.length,
    };
  }
  static semanticFingerprint(doc) {
    const r = (v) => (typeof v === 'number' ? +v.toFixed(3) : v),
      fields = (o) => {
        const base = { type: o.type, kind: o.kind || null, team: o.team || null, x: r(o.x), z: r(o.z) };
        for (const k of [
          'w',
          'd',
          'h',
          'r',
          'base',
          'rise', 'steps', 'opening', 'spring', 'crown', 'exactBase',
          'rot',
          'yOffset',
          'yaw',
          'levels',
          'floorH',
          'balcony',
          'width',
          'bottomY',
          'topY',
          'nx',
          'nz',
          'tx',
          'tz',
          'style',
          'tall',
        ])
          if (o[k] !== undefined) {
            if (o.type === 'road' && k === 'yOffset') continue;
            base[k] = typeof o[k] === 'number' ? r(o[k]) : o[k];
          }
        return base;
      };
    return doc
      .all()
      .filter((o) => o.type !== 'flow')
      .map(fields)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  static parity(doc, exportData) {
    const canonical = sanitizeUploadedMapDefinition(exportData),
      round = new MapDocument(canonical);
    Resolver.resolve(round);
    const a = this.stats(doc),
      b = this.stats(round),
      issues = [];
    for (const k of ['roads', 'colliders', 'terrainCells', 'materialCells', 'spawns', 'ladders', 'flow'])
      if (a[k] !== b[k]) issues.push(`${k}: ${a[k]} → ${b[k]}`);
    const ta = this.terrainFingerprint(doc),
      tb = this.terrainFingerprint(round);
    for (let i = 0; i < ta.length; i++)
      if (Math.abs(ta[i] - tb[i]) > 0.03) issues.push(`terrain sample ${i + 1}: ${ta[i]} → ${tb[i]}`);
    const sa = JSON.stringify(this.semanticFingerprint(doc)),
      sb = JSON.stringify(this.semanticFingerprint(round));
    if (sa !== sb) issues.push('authored object semantics changed during round-trip');
    const envA = JSON.stringify(EnvironmentRules.normalize(doc.environment)),
      envB = JSON.stringify(EnvironmentRules.normalize(round.environment));
    if (envA !== envB) issues.push('environment settings changed during round-trip');
    const matPts = [
      [-0.7, -0.7],
      [-0.25, 0.4],
      [0, 0],
      [0.42, -0.3],
      [0.72, 0.66],
    ].map(([x, z]) => [x * doc.arenaLimit, z * doc.arenaLimit]);
    for (let i = 0; i < matPts.length; i++) {
      const [x, z] = matPts[i];
      if (doc.materials.sample(x, z) !== round.materials.sample(x, z)) {
        issues.push(`terrain material sample ${i + 1} changed during round-trip`);
        break;
      }
    }
    if (geometrySignature(this.compile(doc).geometry) !== geometrySignature(this.compile(round).geometry))
      issues.push('Compiled geometry changed during round-trip');
    return { ok: !issues.length, issues, before: a, after: b };
  }
  static performance(doc) {
    const stats = this.stats(doc),
      parts =
        doc.buildings.reduce((n, b) => n + Math.max(20, b.levels * 55), 0) +
        doc.props.length * 6 +
        doc.elevation.length * 10 +
        doc.naturals.length * 4 +
        doc.roads.length * 4,
      effects =
        doc.environment.rainIntensity * 80 + doc.environment.cloudAmount * 25 + doc.environment.fogAmount * 25,
      score = parts + stats.terrainCells / 20 + effects;
    return {
      parts,
      score,
      effects,
      fxCost: effects,
      tone: score > 1800 ? 'bad' : score > 1100 ? 'warn' : 'good',
    };
  }
}

class Storage {
  static memory = null;
  static async db() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('breach-builder', 2);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('docs')) request.result.createObjectStore('docs');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  static async save(doc) {
    const record = { savedAt: Date.now(), doc: doc.serializeInternal() };
    let db;
    try {
      db = await this.db();
      const tx = db.transaction('docs', 'readwrite');
      tx.objectStore('docs').put(record, 'autosave');
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
      this.memory = record;
      try {
        localStorage.removeItem('breach-builder-autosave-fallback');
      } catch {}
      return { persistent: true };
    } catch (error) {
      this.memory = record;
      try {
        localStorage.setItem('breach-builder-autosave-fallback', JSON.stringify(record));
        return { persistent: true, fallback: true };
      } catch {
        return { persistent: false };
      }
    } finally {
      db?.close();
    }
  }
  static async load() {
    const records = [];
    let db;
    try {
      db = await this.db();
      const tx = db.transaction('docs', 'readonly'),
        request = tx.objectStore('docs').get('autosave');
      const value = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (value) records.push(value);
    } catch {
    } finally {
      db?.close();
    }
    try {
      const value = JSON.parse(localStorage.getItem('breach-builder-autosave-fallback') || 'null');
      if (value) records.push(value);
    } catch {}
    if (this.memory) records.push(this.memory);
    records.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    const newest = records[0];
    return newest ? clone(newest.doc || newest) : null;
  }
}

// Document operations reused for map compatibility. No viewport, input, or editor state machine.
export class DocumentOperations {
  snap(v) {
    return this.snapConfig.grid ? Math.round(v / this.snapConfig.gridSize) * this.snapConfig.gridSize : v;
  }
  allSelected() {
    return [...this.selected]
      .map((id) => this.doc.get(id))
      .filter((o) => o && !this.layerLocked(this.layerFor(o)));
  }
  groupCenter(objs) {
    const xs = objs.map((o) => o.x),
      zs = objs.map((o) => o.z);
    return { x: xs.reduce((a, b) => a + b, 0) / xs.length, z: zs.reduce((a, b) => a + b, 0) / zs.length };
  }
  roadEndpoints(r) {
    const p = roadNodes(r);
    return [p[0], p.at(-1)];
  }
  snapRoadPoint(p) {
    const raw = { x: p.x, z: p.z },
      project = this.gameRuntime?.project,
      geometry = this.runtimePhysical?.()?.geometry;
    const screen =
      project && geometry ? project({ x: p.x, z: p.z, y: geometry.terrainHeight(p.x, p.z) + 0.2 }) : null;
    let best = raw,
      distance = screen ? 18 : 2.5,
      priority = 0;
    const consider = (q, endpoint) => {
      const view = screen && project({ x: q.x, z: q.z, y: geometry.terrainHeight(q.x, q.z) + 0.2 });
      const d = view ? Math.hypot(view.x - screen.x, view.y - screen.y) : Math.hypot(q.x - p.x, q.z - p.z);
      if (endpoint ? d < (screen ? 23 : 3) && (priority < 2 || d < distance) : priority < 2 && d < distance) {
        best = q;
        distance = d;
        priority = endpoint ? 2 : 1;
      }
    };
    if (this.snapConfig.roads)
      for (const road of this.doc.roads) {
        if (road.id === this.roadEditingId) continue;
        for (const q of this.roadEndpoints(road)) consider(q, true);
        for (const r of roadSegments(road)) {
          const a = rad(r.rot),
            ux = Math.cos(a),
            uz = Math.sin(a),
            dx = p.x - r.x,
            dz = p.z - r.z,
            t = clamp((dx * ux + dz * uz) / r.w + 0.5, 0, 1);
          consider({ x: r.x + ux * r.w * (t - 0.5), z: r.z + uz * r.w * (t - 0.5) }, false);
        }
      }
    this.snapGuides = priority ? [{ axis: 'point', x: best.x, z: best.z }] : [];
    return { x: best.x, z: best.z, guides: this.snapGuides };
  }
  roadFromPath(points, kind, smooth = false) {
    const x = points.reduce((a, p) => a + p.x, 0) / points.length,
      z = points.reduce((a, p) => a + p.z, 0) / points.length;
    return {
      id: uid('road'),
      type: 'road',
      kind,
      x,
      z,
      w: Math.max(2, Math.max(...points.map((p) => p.x)) - Math.min(...points.map((p) => p.x))),
      d: ROAD_TYPES[kind]?.width || 9,
      rot: 0,
      yOffset: 0,
      path: points.map((p) => ({ x: p.x - x, z: p.z - z })),
      smooth,
    };
  }
  curveSegments(a, c, b, kind) {
    const group = uid('group'),
      pts = [],
      N = 7;
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        u = 1 - t;
      pts.push({
        x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
        z: u * u * a.z + 2 * u * t * c.z + t * t * b.z,
      });
    }
    const out = [];
    for (let i = 0; i < N; i++) {
      const r = this.roadFromPoints(pts[i], pts[i + 1], kind);
      r.groupId = group;
      out.push(r);
    }
    return out;
  }
  roadFromPoints(a, b, kind) {
    const d = ROAD_TYPES[kind] || ROAD_TYPES.street,
      dx = b.x - a.x,
      dz = b.z - a.z,
      L = Math.hypot(dx, dz);
    return {
      id: uid('road'),
      type: 'road',
      kind,
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      w: Math.max(2, L),
      d: d.width,
      rot: normalizeRot((Math.atan2(dz, dx) * 180) / Math.PI),
      yOffset: 0,
    };
  }
  makePlacement(p, x, z) {
    if (!p) return [];
    const sp = this.snapPoint(x, z, this.selected);
    x = sp.x;
    z = sp.z;
    this.snapGuides = sp.guides || [];
    if (p.type === 'prefab') {
      const pf = p.clipboard || this.prefabs.find((q) => q.id === p.prefabId);
      if (pf) {
        const objs = this.instantiatePrefab(pf, x, z);
        if (p.rot) {
          const a = rad(p.rot),
            c = Math.cos(a),
            sn = Math.sin(a);
          for (const o of objs) {
            const dx = o.x - x,
              dz = o.z - z;
            o.x = x + dx * c - dz * sn;
            o.z = z + dx * sn + dz * c;
            if ('rot' in o) o.rot = normalizeRot(o.rot + p.rot);
            if ('yaw' in o) o.yaw = normalizeRot(o.yaw + p.rot);
            if (Number.isFinite(o.nx) && Number.isFinite(o.nz)) {
              const nx = o.nx;
              o.nx = nx * c - o.nz * sn;
              o.nz = nx * sn + o.nz * c;
            }
          }
        }
        return objs;
      }
      return [];
    }
    let o;
    if (p.type === 'building') {
      const d = { ...BUILDINGS[p.archetype], ...p };
      o = {
        id: uid('building'),
        type: 'building',
        archetype: p.archetype,
        x: this.snap(x),
        z: this.snap(z),
        w: d.w,
        d: d.d,
        levels: d.levels,
        floorH: d.floorH,
        balcony: d.balcony,
        style: d.style,
        rot: p.rot || 0,
        yOffset: p.yOffset || 0,
        tall: !!d.tall,
      };
    } else if (p.type === 'prop') {
      const d = { ...PROPS[p.kind], ...p };
      o = {
        id: uid('prop'),
        type: 'prop',
        kind: p.kind,
        x: this.snap(x),
        z: this.snap(z),
        w: d.w,
        d: d.d,
        h: d.h,
        rot: p.rot || 0,
        yOffset: p.yOffset || 0,
      };
    } else if (p.type === 'elevation') {
      const d = { ...ELEVATION[p.kind], ...p };
      o = {
        id: uid('elevation'),
        type: 'elevation',
        kind: p.kind,
        x: this.snap(x),
        z: this.snap(z),
        w: d.w,
        d: d.d,
        rise: d.rise,
        rot: p.rot || 0,
        yOffset: p.yOffset || 0,
      };
    } else if (p.type === 'mound') {
      o = { id: uid('mound'), type: 'mound', x: this.snap(x), z: this.snap(z), base: 12, h: 7 };
    } else if (p.type === 'natural') {
      o = {
        id: uid('natural'),
        type: 'natural',
        kind: p.kind,
        x: this.snap(x),
        z: this.snap(z),
        r: p.kind === 'tree' ? 0.8 : p.kind === 'bush' ? 1.7 : 2,
        h: p.kind === 'tree' ? 7.8 : p.kind === 'bush' ? 1.5 : 2.4,
      };
    } else if (p.type === 'spawn') {
      o = {
        id: uid('spawn'),
        type: 'spawn',
        team: p.team,
        x: this.snap(x),
        z: this.snap(z),
        yOffset: 0,
        yaw: p.team === 'red' ? 180 : 0,
      };
    } else if (p.type === 'flow') {
      o = { id: uid('flow'), type: 'flow', x: this.snap(x), z: this.snap(z) };
    } else if (p.type === 'ladder') {
      const parent = this.nearestAttachable(x, z, 6);
      o = {
        id: uid('ladder'),
        type: 'ladder',
        parentId: null,
        side: 'e',
        t: 0,
        width: 1.2,
        x: this.snap(x),
        z: this.snap(z),
        bottomY: Resolver.terrainHeight(this.doc, x, z),
        topY: Resolver.terrainHeight(this.doc, x, z) + 5.5,
        attached: false,
      };
      if (parent) {
        const att = this.bestAttachment(parent, x, z);
        Resolver.attachLadder(this.doc, o, parent, att.side, att.t);
      }
    }
    return o ? [o] : [];
  }
  nearestAttachable(x, z, max = 6) {
    let best = null,
      bd = max;
    for (const o of [...this.doc.buildings, ...this.doc.props.filter((p) => p.h >= 2.6)]) {
      const dx = x - o.x,
        dz = z - o.z,
        d = Math.hypot(dx, dz);
      if (d < bd + Math.max(o.w, o.d) / 2) {
        const q = this.bestAttachment(o, x, z);
        if (q.distance < bd) {
          bd = q.distance;
          best = o;
        }
      }
    }
    return best;
  }
  bestAttachment(o, x, z) {
    const a = -rad(o.rot),
      c = Math.cos(a),
      s = Math.sin(a),
      dx = x - o.x,
      dz = z - o.z,
      lx = dx * c - dz * s,
      lz = dx * s + dz * c,
      cands = [
        { side: 'e', distance: Math.abs(lx - o.w / 2), t: clamp(lz / o.d, -0.45, 0.45) },
        { side: 'w', distance: Math.abs(lx + o.w / 2), t: clamp(lz / o.d, -0.45, 0.45) },
        { side: 'n', distance: Math.abs(lz + o.d / 2), t: clamp(lx / o.w, -0.45, 0.45) },
        { side: 's', distance: Math.abs(lz - o.d / 2), t: clamp(lx / o.w, -0.45, 0.45) },
      ];
    return cands.sort((a, b) => a.distance - b.distance)[0];
  }
  deleteSelected() {
    if (!this.selected.size) return;
    this.commands.execute(new DeleteCommand(this.doc, this.selected));
    this.selected.clear();
  }
  rotateSelected(delta) {
    const objs = this.allSelected().filter((o) =>
      ['road', 'building', 'prop', 'elevation', 'spawn'].includes(o.type),
    );
    if (!objs.length) return;
    const before = objs.map(clone),
      after = objs.map(clone),
      center = this.groupCenter(objs);
    for (const o of after) {
      if (o.type !== 'spawn') o.rot = normalizeRot(num(o.rot) + delta);
      else o.yaw = normalizeRot(o.yaw + delta);
      if (objs.length > 1) {
        const a = rad(delta),
          c = Math.cos(a),
          s = Math.sin(a),
          dx = o.x - center.x,
          dz = o.z - center.z;
        o.x = center.x + dx * c - dz * s;
        o.z = center.z + dx * s + dz * c;
      }
    }
    this.commands.execute(new PatchCommand(this.doc, before, after, 'Rotate'));
  }
  elevateSelected(delta) {
    const objs = this.allSelected().filter((o) => ['building', 'prop', 'elevation', 'spawn'].includes(o.type));
    if (!objs.length) return;
    const before = objs.map(clone),
      after = objs.map(clone);
    for (const o of after) {
      if (o.type === 'elevation') o.yOffset = clamp(num(o.yOffset) + delta, -8, 20);
      else o.yOffset = clamp(num(o.yOffset) + delta, -12, 30);
    }
    this.commands.execute(new PatchCommand(this.doc, before, after, 'Elevate'));
  }
  terrainLegendStats() {
    const L = Math.min(this.doc.arenaLimit, Math.max(30, this.doc.minimapLimit)),
      N = 22,
      step = (L * 2) / (N - 1);
    let min = Infinity,
      max = -Infinity;
    for (let iz = 0; iz < N; iz++)
      for (let ix = 0; ix < N; ix++) {
        const h = Resolver.terrainHeight(this.doc, -L + ix * step, -L + iz * step);
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
    const lo = Number.isFinite(min) ? min : 0,
      hi = Number.isFinite(max) ? max : 0;
    return { min: lo, max: hi, range: hi - lo };
  }
  analysisData() {
    if (!this.doc) return null;
    const key = `${this.sceneRev}:${this.terrainRev}:${this.doc.all().length}`;
    if (this.analysisCache && this.analysisCacheKey === key) return this.analysisCache;
    this.analysisCache = Analysis.metrics(this.doc);
    this.analysisCacheKey = key;
    return this.analysisCache;
  }
  settingsSnapshot() {
    return {
      meta: clone(this.doc.meta),
      theme: this.doc.theme,
      arenaLimit: this.doc.arenaLimit,
      minimapLimit: this.doc.minimapLimit,
      terrain: { heightfield: this.doc.terrain.serialize(), materials: this.doc.materials.serialize() },
      environment: clone(this.doc.environment),
    };
  }
  minimumArena() {
    let m = 30;
    for (const o of this.doc.all()) {
      if (o.type === 'ladder') continue;
      if (['road', 'building', 'prop', 'elevation'].includes(o.type))
        for (const p of Resolver.rectCorners(o)) m = Math.max(m, Math.abs(p.x) + 4, Math.abs(p.z) + 4);
      else m = Math.max(m, Math.abs(o.x) + 5, Math.abs(o.z) + 5);
    }
    return m;
  }
  resetTerrainSurface(mode = 'base') {
    if (!this.doc) return;
    if (mode === 'flat') {
      const before = this.settingsSnapshot(),
        after = clone(before),
        flat = new TerrainSurface(this.doc.terrain.size, this.doc.arenaLimit);
      after.theme = 'flat';
      after.terrain.heightfield = flat.serialize();
      const already = this.doc.theme === 'flat' && this.doc.terrain.values.every((v) => Math.abs(v) < 0.0001);
      if (already) {
        this.toast('Ground is already flat');
        return;
      }
      this.commands.execute(new SettingsCommand(this, before, after));
      this.syncUI();
      this.toast('Whole ground made flat');
      return;
    }
    const t = this.doc.terrain,
      changes = [];
    for (let iz = 0; iz < t.size; iz++)
      for (let ix = 0; ix < t.size; ix++) {
        const i = t.index(ix, iz),
          before = t.values[i],
          after = 0;
        if (Math.abs(after - before) > 0.0001) changes.push({ i, before, after });
      }
    if (!changes.length) {
      this.toast('Ground already matches its base shape');
      return;
    }
    this.commands.execute(new TerrainCommand(this, changes));
    this.syncUI();
    this.toast('Ground edits reset to the base shape');
  }
  maintainRoutes(runtime) {
    if (this.layerLocked('flow')) return false;
    const d = this.doc,
      before = d.flow;
    const clear = (p) =>
      Math.max(Math.abs(p.x), Math.abs(p.z)) < d.arenaLimit &&
      !Validator.blocked(d, p.x, p.z, 1.2, runtime) &&
      Validator.slope(d, p.x, p.z, runtime) <= 0.55;
    const kept = before.filter(clear);
    if (before.length && kept.length === before.length) return false;
    const target = before.length || 40;
    for (const node of generateFlowAnchors(d, runtime)) {
      if (kept.length >= target) break;
      if (clear(node) && !kept.some((p) => Math.hypot(p.x - node.x, p.z - node.z) < 3)) kept.push(node);
    }
    d.flow = kept;
    return !!(kept.length || before.length);
  }
  ensureTeamStarts() {
    if (!this.doc || this.layerLocked('gameplay') || this.transaction || this.state.phase !== 'edit') return;
    const doc = this.doc,
      rt = this.runtimePhysical(),
      added = [];
    const limit = Math.max(1, Math.min(doc.minimapLimit, doc.arenaLimit) - 7);
    for (const team of ['blue', 'red']) {
      if (doc.spawns.some((s) => s.team === team)) continue;
      const side = team === 'blue' ? -1 : 1;
      // Search the team's side first. Never fall back to an unverified location.
      search: for (let i = 0; i <= 16; i++)
        for (let j = 0; j <= 16; j++) {
          const x = side * Math.round(limit * (1 - i / 8)),
            z = Math.round((limit * Math.ceil(j / 2)) / 8) * (j % 2 ? -1 : 1);
          if ([...doc.spawns, ...added].some((p) => Math.hypot(p.x - x, p.z - z) < 3.5)) continue;
          if (Validator.blocked(doc, x, z, 1.2, rt) || Validator.slope(doc, x, z, rt) > 0.45) continue;
          added.push({ id: uid('spawn'), type: 'spawn', team, x, z, yOffset: 0, yaw: side > 0 ? 180 : 0 });
          break search;
        }
    }
    if (added.length) {
      this.commands.execute(new AddManyCommand(doc, added));
      this.toast('Added missing team starts · Undo available');
    }
  }
  exportData() {
    const d = this.doc,
      out = RuntimeCompiler.exportContract(d);
    out.editor = {
      builderVersion: VERSION,
      architecture: 'single-session-command-history-shared-game-runtime',
      spatialIntegrityVersion: 2,
      environmentVersion: 1,
      groups: Object.fromEntries(
        d
          .all()
          .filter((o) => o.groupId)
          .map((o) => [o.id, o.groupId]),
      ),
      runtime: RuntimeCompiler.stats(d),
    };
    return out;
  }
  importData(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid map file');
    if (raw.schema && raw.schema !== 'breach-authored-map')
      throw new Error(`Unsupported schema: ${raw.schema}`);
    if (raw.schemaVersion && ![1, 2, 3].includes(Number(raw.schemaVersion)))
      throw new Error(`Unsupported map schema version: ${raw.schemaVersion}`);
    const d = ModelRules.normalizeDocument(new MapDocument(raw));
    for (const o of d.all()) if (raw.editor?.groups?.[o.id]) o.groupId = raw.editor.groups[o.id];
    Resolver.resolve(d);
    this.setDoc(d);
    const blockers = Validator.validate(d, false).filter((i) => i.tone === 'bad').length;
    this.toast(
      blockers
        ? `Imported · ${blockers} thing${blockers === 1 ? '' : 's'} to fix — open Map Check`
        : 'Map imported',
    );
  }
  placementParts(objects, existing = false) {
    const d = existing ? this.doc : new MapDocument(this.doc.serializeInternal());
    if (!existing) {
      for (const o of objects) d.add(clone(o));
      ModelRules.normalizeDocument(d);
      Resolver.resolve(d);
    }
    const g = existing ? this.runtimePhysical().geometry : RuntimeCompiler.compile(d).geometry,
      out = [];
    for (const input of objects) {
      const o = d.get(input.id) || input;
      let parts;
      if (o.type === 'building')
        parts = g.BUILDING_GEOMETRY[d.buildings.findIndex((x) => x.id === o.id)]?.parts;
      else if (o.type === 'prop') parts = g.STATIC_GEOMETRY[d.props.findIndex((x) => x.id === o.id)]?.parts;
      else if (o.type === 'elevation')
        parts = g.ELEVATION_GEOMETRY[d.elevation.findIndex((x) => x.id === o.id)]?.parts;
      else if (o.type === 'road')
        parts = roadSegments(o).map((r) => ({
          ...r,
          minY: g.terrainHeight(r.x, r.z) + 0.02,
          maxY: g.terrainHeight(r.x, r.z) + 0.16,
          decorative: true,
          selectable: true,
        }));
      else if (o.type === 'natural')
        parts = [g.NATURAL_PLAYER_COLLIDERS[d.naturals.findIndex((x) => x.id === o.id)]].filter(Boolean);
      if (parts) {
        out.push(...parts);
        continue;
      }
      const y = g.terrainHeight(o.x, o.z) + (o.yOffset || 0),
        marker = {
          x: o.x,
          z: o.z,
          rot: o.rot || 0,
          w: o.w || o.base || 1,
          d: o.d || o.base || 1,
          minY: y + 0.04,
          maxY: y + 0.12,
          decorative: true,
          selectable: true,
        };
      if (o.type === 'spawn') {
        marker.w = marker.d = 0.8;
        marker.maxY = y + 1.7;
      }
      if (o.type === 'ladder') {
        marker.w = o.width || 1.2;
        marker.d = 0.3;
        marker.minY = o.bottomY;
        marker.maxY = o.topY;
      }
      if (o.type === 'mound') marker.maxY = y + o.h;
      out.push(marker);
    }
    return out;
  }
  previewObject(o, moveId) {
    if (!['building', 'prop', 'elevation', 'natural'].includes(o.type)) {
      const d = new MapDocument(this.doc.serializeInternal());
      if (moveId) d.remove(moveId);
      d.add(clone(o));
      ModelRules.normalizeDocument(d);
      Resolver.resolve(d);
      const runtime = RuntimeCompiler.compile(d);
      return {
        geometry: runtime.geometry,
        parts: this.placementParts.call({ doc: d, runtimePhysical: () => runtime }, [o], true),
      };
    }
    const raw = RuntimeCompiler.exportContract(this.doc),
      field =
        o.type === 'building'
          ? 'buildings'
          : o.type === 'elevation'
            ? 'elevationObjects'
            : o.type === 'natural'
              ? 'naturalObstacles'
              : 'staticBoxes',
      list =
        o.type === 'building'
          ? this.doc.buildings
          : o.type === 'elevation'
            ? this.doc.elevation
            : o.type === 'natural'
              ? this.doc.naturals
              : this.doc.props,
      index = list.findIndex((x) => x.id === moveId),
      entry = { ...o, ...(o.type === 'natural' ? { type: o.kind } : {}) };
    if (index >= 0) raw[field][index] = entry;
    else raw[field].push(entry);
    const geometry = createAuthoredWorldGeometry(sanitizeUploadedMapDefinition(raw)),
      i = index >= 0 ? index : raw[field].length - 1,
      parts =
        o.type === 'building'
          ? geometry.BUILDING_GEOMETRY[i].parts
          : o.type === 'elevation'
            ? geometry.ELEVATION_GEOMETRY[i].parts
            : o.type === 'natural'
              ? [geometry.NATURAL_PLAYER_COLLIDERS[i]].filter(Boolean)
              : geometry.STATIC_GEOMETRY[i].parts;
    return { geometry, parts };
  }
  layerFor(o) {
    if (!o) return 'props';
    if (o.type === 'road') return 'roads';
    if (['building', 'elevation', 'mound', 'ladder'].includes(o.type)) return 'build';
    if (['prop', 'natural'].includes(o.type)) return 'props';
    if (o.type === 'flow') return 'flow';
    if (o.type === 'spawn') return 'gameplay';
    return 'props';
  }
  layerVisible(k) {
    return this.layerState[k]?.visible !== false;
  }
  layerLocked(k) {
    return this.layerState[k]?.locked === true;
  }
  snapPoint(x, z, exclude = new Set()) {
    let sx = this.snap(x),
      sz = this.snap(z),
      guides = [];
    if (!this.snapConfig.objects || !this.doc) return { x: sx, z: sz, guides };
    const threshold = 1.2;
    let bx = threshold,
      bz = threshold;
    for (const o of this.doc.all()) {
      if (exclude.has(o.id) || !this.layerVisible(this.layerFor(o))) continue;
      const xs = [o.x],
        zs = [o.z];
      if (['road', 'building', 'prop', 'elevation'].includes(o.type)) {
        const cs = Resolver.rectCorners(o);
        for (const p of cs) {
          xs.push(p.x);
          zs.push(p.z);
        }
      }
      for (const v of xs) {
        const d = Math.abs(v - x);
        if (d < bx) {
          bx = d;
          sx = v;
          guides = guides.filter((g) => g.axis !== 'x');
          guides.push({ axis: 'x', x: v });
        }
      }
      for (const v of zs) {
        const d = Math.abs(v - z);
        if (d < bz) {
          bz = d;
          sz = v;
          guides = guides.filter((g) => g.axis !== 'z');
          guides.push({ axis: 'z', z: v });
        }
      }
    }
    return { x: sx, z: sz, guides };
  }
  groupSelected() {
    if (this.selected.size < 2) return this.toast('Select two or more objects');
    const id = uid('group'),
      before = this.allSelected().map(clone),
      after = before.map((o) => ({ ...o, groupId: id }));
    this.commands.execute(new PatchCommand(this.doc, before, after, 'Group'));
    this.toast('Group created');
  }
  ungroupSelected() {
    const before = this.allSelected()
      .filter((o) => o.groupId)
      .map(clone);
    if (!before.length) return this.toast('Selection is not grouped');
    const gids = new Set(before.map((o) => o.groupId)),
      all = this.doc.all().filter((o) => gids.has(o.groupId)),
      b = all.map(clone),
      a = b.map((o) => ({ ...o, groupId: null }));
    this.commands.execute(new PatchCommand(this.doc, b, a, 'Ungroup'));
    this.toast('Group removed');
  }
  expandGroupSelection(id) {
    const o = this.doc.get(id);
    if (!o?.groupId) return [id];
    return this.doc
      .all()
      .filter((x) => x.groupId === o.groupId)
      .map((x) => x.id);
  }
  loadPrefabs() {
    try {
      return JSON.parse(localStorage.getItem('breach-builder-prefabs-v1') || '[]');
    } catch {
      return [];
    }
  }
  persistPrefabs() {
    try {
      localStorage.setItem('breach-builder-prefabs-v1', JSON.stringify(this.prefabs));
    } catch {}
  }
  instantiatePrefab(p, x, z) {
    const idmap = new Map(),
      group = uid('group'),
      out = [];
    for (const src of p.objects) idmap.set(src.id, uid(src.type || 'o'));
    for (const src of p.objects) {
      const o = clone(src);
      o.id = idmap.get(src.id);
      o.groupId = group;
      if ('x' in o) o.x += x;
      if ('z' in o) o.z += z;
      if (o.parentId && idmap.has(o.parentId)) o.parentId = idmap.get(o.parentId);
      out.push(o);
    }
    return out;
  }
  runtimeParity() {
    return RuntimeCompiler.parity(this.doc, this.exportData());
  }
  buildShowcase() {
    const d = new MapDocument({
      meta: { id: 'reference-map', name: 'REFERENCE MAP' },
      theme: 'flat',
      arenaLimit: 68,
      minimapLimit: 60,
      environment: EnvironmentRules.preset('overcast'),
    });
    d.environment.rainIntensity = 0.18;
    d.environment.wetness = 0.34;
    d.environment.cloudAmount = 0.72;
    d.environment.fogAmount = 0.12;
    const addRoad = (kind, x, z, w, rot, groupId = null) =>
      d.roads.push({
        id: uid('road'),
        type: 'road',
        kind,
        x,
        z,
        w,
        d: ROAD_TYPES[kind].width,
        rot,
        yOffset: 0,
        ...(groupId ? { groupId } : {}),
      });
    const addRoadPoints = (kind, a, b, groupId = null) => {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        w = Math.hypot(dx, dz);
      addRoad(kind, (a.x + b.x) / 2, (a.z + b.z) / 2, w, (Math.atan2(dz, dx) * 180) / Math.PI, groupId);
    };
    // Compact three-lane network with a connected curved dirt route.
    addRoad('street', 0, 0, 112, 0);
    addRoad('service', 0, 0, 102, 90);
    addRoad('alley', -44, 0, 70, 90);
    addRoad('alley', 44, 0, 70, 90);
    const curveGroup = 'grp_showcase_curve',
      curve = [
        { x: 34, z: 39 },
        { x: 41, z: 46 },
        { x: 49, z: 49 },
        { x: 56, z: 44 },
      ];
    for (let i = 0; i < curve.length - 1; i++) addRoadPoints('dirt', curve[i], curve[i + 1], curveGroup);
    addRoad('crosswalk', -20, 0, 14, 90);
    addRoad('sidewalk', 0, -7, 106, 0);
    addRoad('sidewalk', 0, 7, 106, 0);
    const addBuilding = (archetype, x, z, rot = 0, groupId = null) => {
      const b = BUILDINGS[archetype];
      d.buildings.push({
        id: uid('building'),
        type: 'building',
        archetype,
        x,
        z,
        w: b.w,
        d: b.d,
        levels: b.levels,
        floorH: b.floorH,
        balcony: b.balcony,
        style: b.style,
        rot,
        yOffset: 0,
        tall: !!b.tall,
        ...(groupId ? { groupId } : {}),
      });
    };
    addBuilding('warehouse', -22, -23, 0);
    addBuilding('office', 22, -23, 0);
    addBuilding('garage', -22, 23, 0);
    addBuilding('apartment', 22, 23, 0);
    addBuilding('barracks', 15, 46, 0);
    addBuilding('tower', -50, -48, 0);
    // Two deliberate vertical assemblies.
    const westVertical = 'grp_west_vertical';
    d.elevation.push(
      {
        id: uid('elevation'),
        type: 'elevation',
        kind: 'platform',
        x: -51,
        z: 43,
        w: 15,
        d: 12,
        rise: 3.5,
        rot: 0,
        yOffset: 0,
        groupId: westVertical,
      },
      {
        id: uid('elevation'),
        type: 'elevation',
        kind: 'stairs',
        x: -40.5,
        z: 43,
        w: 5,
        d: 13,
        rise: 3.5,
        rot: 90,
        yOffset: 0,
        groupId: westVertical,
      },
    );
    const bridgeGroup = 'grp_bridge';
    d.elevation.push(
      {
        id: uid('elevation'),
        type: 'elevation',
        kind: 'overpass',
        x: 0,
        z: 15,
        w: 9,
        d: 22,
        rise: 4.5,
        rot: 0,
        yOffset: 0,
        groupId: bridgeGroup,
      },
      {
        id: uid('elevation'),
        type: 'elevation',
        kind: 'ramp',
        x: 0,
        z: 32,
        w: 7,
        d: 14,
        rise: 4.5,
        rot: 180,
        yOffset: 0,
        groupId: bridgeGroup,
      },
    );
    d.mounds.push({ id: uid('mound'), type: 'mound', x: 49, z: -48, base: 13, h: 6 });
    const addProp = (kind, x, z, rot = 0, groupId = null) => {
      const p = PROPS[kind];
      d.props.push({
        id: uid('prop'),
        type: 'prop',
        kind,
        x,
        z,
        w: p.w,
        d: p.d,
        h: p.h,
        rot,
        yOffset: 0,
        ...(groupId ? { groupId } : {}),
      });
    };
    // Cover clusters deliberately break cross-map LOS while leaving every lane usable.
    const westCover = 'grp_west_cover';
    addProp('container', -8, -12, 45, westCover);
    addProp('barrier', -14, -11, 0, westCover);
    addProp('crate', -17, -15, 0, westCover);
    addProp('sandbag', -6, -17, 0, westCover);
    const eastCover = 'grp_east_cover';
    addProp('container', 10, 12, 90, eastCover);
    addProp('checkpoint', 17, 14, 0, eastCover);
    addProp('pipebank', 7, 17, 90, eastCover);
    const midCover = 'grp_mid_cover';
    addProp('container', -17, 11, 0, midCover);
    addProp('pillar', 8, -15, 0, midCover);
    addProp('brokenwall', 12, -18, 25, midCover);
    addProp('container', 5, -21, 90, midCover);
    addProp('car', -35, 9, 90);
    addProp('container', 40, 0, 90, 'grp_east_chicane');
    addProp('barrier', 44, 7, 90, 'grp_east_chicane');
    addProp('bus', 0, 0, 0, 'grp_street_chicane');
    addProp('container', -9, 6, 90, 'grp_street_chicane');
    addProp('container', 9, -6, 90, 'grp_street_chicane');
    addProp('barrier', 7, 3, 15, 'grp_street_chicane');
    addProp('bus', 35, -10, 90);
    addProp('fueltank', 38, 15, 0);
    addProp('tank', -38, -15, 0);
    d.naturals.push(
      { id: uid('natural'), type: 'natural', kind: 'tree', x: -56, z: 55, r: 0.8, h: 8 },
      { id: uid('natural'), type: 'natural', kind: 'tree', x: 55, z: -43, r: 0.8, h: 8 },
      { id: uid('natural'), type: 'natural', kind: 'rock', x: 50, z: 31, r: 2.1, h: 2.5 },
      { id: uid('natural'), type: 'natural', kind: 'bush', x: -50, z: -31, r: 1.8, h: 1.5 },
    );
    // Terrain sculpt examples live outside the street/building footprints.
    const hf = d.terrain;
    for (let iz = 0; iz < hf.size; iz++)
      for (let ix = 0; ix < hf.size; ix++) {
        const w = hf.world(ix, iz),
          hill = 2.1 * Math.exp(-((w.x + 57) ** 2 + (w.z - 57) ** 2) / 190),
          dip = -1.6 * Math.exp(-((w.x - 56) ** 2 + (w.z + 56) ** 2) / 180);
        hf.values[hf.index(ix, iz)] = hill + dip;
      }
    for (let iz = 0; iz < d.materials.size; iz++)
      for (let ix = 0; ix < d.materials.size; ix++) {
        const w = d.materials.world(ix, iz);
        let k = 'grass';
        if (Math.abs(w.z) < 9 || Math.abs(w.x) < 6) k = 'concrete';
        else if (w.x > 36 && w.z > 34) k = 'dirt';
        else if (w.x < -38 && w.z > 34) k = 'rock';
        else if (w.x > 36 && w.z < -32) k = 'sand';
        else if (w.x < -36 && w.z < -30) k = 'gravel';
        d.materials.values[d.materials.index(ix, iz)] = MATERIAL_KEYS.indexOf(k);
      }
    for (let i = 0; i < 6; i++) {
      const z = -28 + i * 11.2;
      d.spawns.push(
        { id: uid('spawn'), type: 'spawn', team: 'blue', x: -56, z, yOffset: 0, yaw: 0 },
        { id: uid('spawn'), type: 'spawn', team: 'red', x: 56, z: -z, yOffset: 0, yaw: 180 },
      );
    }
    Resolver.resolve(d);
    const apartment = d.buildings.find((b) => b.archetype === 'apartment'),
      lad = {
        id: uid('ladder'),
        type: 'ladder',
        parentId: null,
        side: 'e',
        t: 0,
        width: 1.2,
        x: 0,
        z: 0,
        bottomY: 0,
        topY: 5,
        attached: false,
      };
    Resolver.attachLadder(d, lad, apartment, 'e', 0);
    d.ladders.push(lad);
    Resolver.resolve(d);
    const runtime = RuntimeCompiler.compile(d);
    d.flow = generateFlowAnchors(d, runtime);
    this.setDoc(d);
    this.toast('Reference map loaded');
  }
  generate(style, size, density, seed) {
    const rand = seeded(seed),
      limit = { small: 44, medium: 60, large: 80 }[size] || 60,
      mul = { light: 0.7, normal: 1, heavy: 1.35 }[density] || 1,
      d = new MapDocument({
        meta: { id: 'generated-map', name: `${style.toUpperCase()} ${seed}` },
        theme:
          style === 'highlands'
            ? 'highlands'
            : style === 'rig' || style === 'outpost'
              ? 'rig'
              : style === 'yard'
                ? 'yard'
                : style === 'depot'
                  ? 'depot'
                  : 'flat',
        arenaLimit: limit + 12,
        minimapLimit: limit,
        environment: EnvironmentRules.preset(
          style === 'rig' || style === 'outpost' ? 'golden' : style === 'depot' ? 'overcast' : 'day',
        ),
      });
    const addRoad = (kind, x, z, w, rot = 0) =>
      d.roads.push({
        id: uid('road'),
        type: 'road',
        kind,
        x,
        z,
        w,
        d: ROAD_TYPES[kind].width,
        rot,
        yOffset: 0,
      });
    addRoad(style === 'outpost' || style === 'highlands' ? 'dirt' : 'street', 0, 0, limit * 2 - 8, 0);
    addRoad(style === 'yard' || style === 'depot' ? 'service' : 'alley', 0, 0, limit * 2 - 8, 90);
    if (limit >= 60 && (style === 'urban' || style === 'mixed')) {
      addRoad('alley', -limit * 0.42, 0, limit * 1.7, 90);
      addRoad('alley', limit * 0.42, 0, limit * 1.7, 90);
    }
    const count = Math.round(8 * mul + (size === 'large' ? 5 : size === 'small' ? -2 : 0)),
      presets =
        style === 'depot'
          ? ['warehouse', 'garage', 'office']
          : style === 'yard'
            ? ['warehouse', 'garage', 'barracks']
            : style === 'outpost' || style === 'rig'
              ? ['barracks', 'garage', 'tower']
              : ['rowhouse', 'shop', 'apartment', 'office'];
    for (let i = 0; i < count * 12 && d.buildings.length < count; i++) {
      const a = presets[Math.floor(rand() * presets.length)],
        b = BUILDINGS[a],
        side = i % 2 ? -1 : 1,
        x = side * (16 + rand() * (limit - 24)),
        z = -limit + 10 + rand() * (limit * 2 - 20),
        rot = rand() < 0.5 ? 0 : 90;
      {
        const candidate = {
          id: uid('building'),
          type: 'building',
          archetype: a,
          x,
          z,
          w: b.w,
          d: b.d,
          levels: b.levels,
          floorH: b.floorH,
          balcony: b.balcony,
          style: b.style,
          rot,
          yOffset: 0,
          tall: !!b.tall,
        };
        if (
          !overlaps(d, x, z, b.w, b.d, 3, rot) &&
          Resolver.supportProfile(d, candidate).relief <= QUALITY_BASELINE.buildingReliefWarn
        )
          d.buildings.push(candidate);
      }
    }
    for (let i = 0; i < Math.round(12 * mul); i++) {
      const keys = Object.keys(PROPS),
        k = keys[Math.floor(rand() * keys.length)],
        p = PROPS[k],
        x = -limit + 8 + rand() * (limit * 2 - 16),
        z = -limit + 8 + rand() * (limit * 2 - 16),
        rot = Math.floor(rand() * 4) * 90;
      {
        const candidate = {
          id: uid('prop'),
          type: 'prop',
          kind: k,
          x,
          z,
          w: p.w,
          d: p.d,
          h: p.h,
          rot,
          yOffset: 0,
        };
        if (
          !overlaps(d, x, z, p.w, p.d, 1, rot) &&
          Resolver.supportProfile(d, candidate).relief <= QUALITY_BASELINE.propReliefBlock
        )
          d.props.push(candidate);
      }
    }
    const genRuntime = RuntimeCompiler.compile(d),
      safe = (team, index) => {
        const side = team === 'blue' ? -1 : 1,
          baseX = side * (limit - 7),
          baseZ = (team === 'blue' ? -limit + 12 : limit - 12) + (team === 'blue' ? 1 : -1) * index * 7,
          offs = [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15, 18, -18];
        for (let inward = 0; inward <= 24; inward += 2) {
          const x = baseX - side * inward;
          for (const oz of offs) {
            const z = clamp(baseZ + oz, -limit + 5, limit - 5);
            if (Validator.blocked(d, x, z, 1.1, genRuntime) || Validator.slope(d, x, z, genRuntime) > 0.45)
              continue;
            if (d.spawns.some((s) => Math.hypot(s.x - x, s.z - z) < 2.5)) continue;
            return { x, z };
          }
        }
        return { x: baseX, z: clamp(baseZ, -limit + 5, limit - 5) };
      };
    for (let i = 0; i < 6; i++) {
      const b = safe('blue', i);
      d.spawns.push({ id: uid('spawn'), type: 'spawn', team: 'blue', x: b.x, z: b.z, yOffset: 0, yaw: 0 });
      const r = safe('red', i);
      d.spawns.push({ id: uid('spawn'), type: 'spawn', team: 'red', x: r.x, z: r.z, yOffset: 0, yaw: 180 });
    }
    d.flow = generateFlowAnchors(d);
    this.setDoc(d);
    this.toast('Generated editable map');
  }
}
function generateFlowAnchors(doc, runtime = RuntimeCompiler.compile(doc)) {
  const out = [],
    L = Math.floor(Math.min(doc.minimapLimit, doc.arenaLimit) - 7);
  if (L <= 0) return out;
  // Cover the entire arena before filling gaps. A row-order cutoff used to
  // spend the whole route budget in one half of a wide-open map.
  const divisions = Math.max(2, Math.min(8, Math.floor(L / 6)));
  for (let pass = 0; pass < 2; pass++)
    for (let j = 0; j <= divisions; j++)
      for (let i = 0; i <= divisions; i++) {
        if ((i + j) % 2 !== pass) continue;
        const x = Math.round(L * ((2 * i) / divisions - 1)),
          z = Math.round(L * ((2 * j) / divisions - 1));
        if (Validator.blocked(doc, x, z, 1.2, runtime) || Validator.slope(doc, x, z, runtime) > 0.55) continue;
        out.push({ id: uid('flow'), type: 'flow', x, z });
        if (out.length >= 40) return out;
      }
  return out;
}
function seeded(seed) {
  let a = 2166136261 >>> 0;
  for (const ch of String(seed)) {
    a ^= ch.charCodeAt(0);
    a = Math.imul(a, 16777619);
  }
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function overlaps(doc, x, z, w, d, pad, rot = 0) {
  const candidate = { x, z, w: w + pad * 2, d: d + pad * 2, rot };
  for (const o of [...doc.buildings, ...doc.props]) if (Analysis.rectOverlap(candidate, o)) return true;
  for (const r of doc.roads.flatMap(roadSegments)) {
    const roadKeepout = { ...r, d: r.d + 4 };
    if (Analysis.rectOverlap(candidate, roadKeepout)) return true;
  }
  return false;
}

function templateToDoc(key) {
  if (key === 'blank')
    return new MapDocument({
      meta: { id: 'custom-map', name: 'NEW MAP' },
      theme: 'flat',
      arenaLimit: 120,
      minimapLimit: 100,
      spawnSets: {
        blue: [
          [-85, -45],
          [-85, -15],
          [-85, 15],
          [-85, 45],
        ],
        red: [
          [85, -45],
          [85, -15],
          [85, 15],
          [85, 45],
        ],
      },
    });
  const t = clone(releaseTemplates()[key]);
  t.meta = { ...t.meta, id: t.id || t.meta?.id || key, name: t.name || t.meta?.name || key };
  t.props = t.staticBoxes;
  t.naturals = t.naturals || t.naturalObstacles;
  t.flow = t.flowNodes || t.combatFlowNodes;
  t.spawnSets = t.spawnSets || t.spawns;
  return new MapDocument(t);
}

export {
  MapDocument,
  ModelRules,
  Resolver,
  RuntimeCompiler,
  Validator,
  IssueGuide,
  AddCommand,
  AddManyCommand,
  DeleteCommand,
  PatchCommand,
  TerrainCommand,
  MaterialCommand,
  EnvironmentCommand,
  SettingsCommand,
  TerrainSurface,
  EnvironmentRules,
  Storage,
  CATALOG,
  MATERIALS,
  MATERIAL_KEYS,
  ENV_PRESETS,
  BUILDINGS,
  PROPS,
  ELEVATION,
  ROAD_TYPES,
  clone,
  num,
  uid,
  clamp,
  rad,
  templateToDoc,
  Analysis,
  normalizeRot,
};
