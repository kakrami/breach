import { createRuntime } from './runtime.js?v=4.14.45';
const AUDIO_ASSET_REV = 'audio-20261008-arsenal';
const ATTACHMENT_AUDIO_REV = 'audio-20260829-1';
const KILLSTREAK_AUDIO_REV = 'audio-20260906-killstreaks-1';
const SOUND_CUES = {
  ridgeAir: { url: 'audio/ridge-air.mp3', group: 'Ambience', gain: 1, loop: true, maxVoices: 1 },
  introMusic: {
    url: `audio/intro.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Music',
    gain: 0.4,
    loop: true,
  },
  shotPistol: {
    url: `audio/shot-pistol.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.78,
  },
  shotAssault: {
    url: `audio/shot-assault.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.72,
  },
  shotUmp: {
    url: `audio/shot-ump.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.7,
  },
  shotMachineGun: {
    url: 'audio/shot-machine-gun.wav?rev=audio-20260828-3',
    group: 'Gunfire',
    gain: 0.9,
  },
  shotPistolSuppressed: {
    url: `audio/shot-pistol-suppressed.wav?rev=${ATTACHMENT_AUDIO_REV}`,
    group: 'Gunfire',
    gain: 0.62,
  },
  shotAssaultSuppressed: {
    url: `audio/shot-assault-suppressed.wav?rev=${ATTACHMENT_AUDIO_REV}`,
    group: 'Gunfire',
    gain: 0.58,
  },
  shotUmpSuppressed: {
    url: `audio/shot-ump-suppressed.wav?rev=${ATTACHMENT_AUDIO_REV}`,
    group: 'Gunfire',
    gain: 0.62,
  },
  shotMachineGunSuppressed: {
    url: `audio/shot-machine-gun-suppressed.wav?rev=${ATTACHMENT_AUDIO_REV}`,
    group: 'Gunfire',
    gain: 0.62,
  },
  shotSniperSuppressed: {
    url: `audio/shot-sniper-suppressed.wav?rev=${ATTACHMENT_AUDIO_REV}`,
    group: 'Gunfire',
    gain: 0.64,
  },
  shotShotgunSuppressed: {
    url: `audio/shot-shotgun-suppressed.wav?rev=${ATTACHMENT_AUDIO_REV}`,
    group: 'Gunfire',
    gain: 0.72,
  },
  shot1887Suppressed: {
    url: `audio/shot-1887-suppressed.wav?rev=${ATTACHMENT_AUDIO_REV}`,
    group: 'Gunfire',
    gain: 0.74,
  },
  shotShotgun: {
    url: `audio/shot-shotgun.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.88,
  },
  shot1887: {
    url: `audio/shot-1887.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.9,
  },
  shotSemiShotgun: {
    url: `audio/shot-semi-shotgun.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.9,
  },
  shotBattleRifle: {
    url: `audio/shot-sniper.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.82,
  },
  battleRifleBolt: {
    url: `audio/action-1887.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.6,
  },
  shotSniper: {
    url: `audio/shot-sniper.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.98,
  },
  shotGl: {
    url: `audio/shot-gl.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.82,
  },
  shotRpg: {
    url: `audio/shot-rpg.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Gunfire',
    gain: 0.88,
  },
  reloadPistol: {
    url: `audio/reload-pistol.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.66,
  },
  reloadAssault: {
    url: `audio/reload-assault.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.64,
  },
  reloadUmp: {
    url: `audio/reload-ump.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.62,
  },
  reloadMachineGun: {
    url: 'audio/reload-machine-gun.wav?rev=audio-20261008-arsenal',
    group: 'Weapon Handling',
    gain: 0.72,
  },
  reloadShotgun: {
    url: `audio/reload-shotgun.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.68,
  },
  reload1887: {
    url: `audio/reload-1887.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.7,
  },
  reloadSemiShotgun: {
    url: `audio/reload-semi-shotgun.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.66,
  },
  shotgunPump: {
    url: `audio/shotgun-pump.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.78,
  },
  action1887: {
    url: `audio/action-1887.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.8,
  },
  reloadBattleRifle: {
    url: `audio/reload-battle-rifle.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.7,
  },
  reloadSniper: {
    url: `audio/reload-sniper.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.72,
  },
  reloadGl: {
    url: `audio/reload-gl.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.72,
  },
  reloadRpg: {
    url: `audio/reload-rpg.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Weapon Handling',
    gain: 0.76,
  },
  hitmarker: {
    url: `audio/hitmarker.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Feedback',
    gain: 0.58,
  },
  kill: {
    url: `audio/kill.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Feedback',
    gain: 0.58,
  },
  announcer: {
    url: `audio/announcer.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Feedback',
    gain: 0.54,
  },
  hurt: {
    url: `audio/hurt.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Feedback',
    gain: 0.6,
  },
  jump: {
    url: `audio/jump.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Movement',
    gain: 0.34,
  },
  footstepLeft: {
    url: `audio/footstep-left.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Movement',
    gain: 0.42,
  },
  footstepRight: {
    url: `audio/footstep-right.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Movement',
    gain: 0.42,
  },
  land: {
    url: `audio/land.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Movement',
    gain: 0.66,
  },
  slide: {
    url: `audio/slide.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Movement',
    gain: 0.58,
  },
  glassBreak: {url:'audio/glass-break.wav',group:'Impacts',gain:.65,maxVoices:4},
  packingBreak: {url:'audio/packing-break.wav',group:'Impacts',gain:.7,maxVoices:4},
  impactWall: {
    url: `audio/impact-wall.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Impacts',
    gain: 0.62,
  },
  infectionTension: {
    url: 'audio/infection-tension.wav',
    group: 'Music',
    gain: 0.4,
    loop: true,
  },
  infectionClaw: {
    url: 'audio/infection-claw.wav',
    group: 'Tactical',
    gain: 0.7,
  },
  infectionScreech: {
    url: 'audio/infection-screech.wav',
    group: 'Tactical',
    gain: 0.7,
  },
  infectionFrost: {
    url: 'audio/infection-bomb.wav',
    group: 'Explosions',
    gain: 0.7,
  },
  flashThrow: {
    url: `audio/flash-throw.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Tactical',
    gain: 0.52,
  },
  stickyThrow: {
    url: `audio/sticky-throw.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Tactical',
    gain: 0.52,
  },
  flashImpact: {
    url: `audio/flash-impact.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Tactical',
    gain: 0.58,
  },
  stickyImpact: {
    url: `audio/sticky-impact.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Tactical',
    gain: 0.62,
  },
  semtexBeep: {
    url: `audio/semtex-beep.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Tactical',
    gain: 0.6,
  },
  flashDetonate: {
    url: `audio/flash-detonate.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Explosions',
    gain: 0.88,
  },
  grenadeExplosion: {
    url: `audio/grenade-explosion.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Explosions',
    gain: 1,
  },
  glExplosion: {
    url: `audio/gl-explosion.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Explosions',
    gain: 1,
  },
  rpgExplosion: {
    url: `audio/rpg-explosion.wav?rev=${AUDIO_ASSET_REV}`,
    group: 'Explosions',
    gain: 1,
  },
  ksUfoInbound: {
    url: `audio/ks-ufo-inbound.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 0.74,
    maxVoices: 2,
  },
  ksUfoBeam: {
    url: `audio/ks-ufo-beam.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 0.68,
    maxVoices: 3,
  },
  ksLightning: {
    url: `audio/ks-lightning.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 0.92,
    maxVoices: 4,
  },
  ksAsteroidIncoming: {
    url: `audio/ks-asteroid-incoming.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 0.68,
    maxVoices: 4,
  },
  ksAsteroidImpact: {
    url: `audio/ks-asteroid-impact.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 0.96,
    maxVoices: 4,
  },
  ksEarthquakeRumble: {
    url: `audio/ks-earthquake-rumble.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 0.76,
    maxVoices: 2,
  },
  ksSolarCharge: {
    url: `audio/ks-solar-charge.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 0.72,
    maxVoices: 1,
  },
  ksSolarBlast: {
    url: `audio/ks-solar-blast.wav?rev=${KILLSTREAK_AUDIO_REV}`,
    group: 'Killstreaks',
    gain: 1,
    maxVoices: 1,
  },
};
const game = createRuntime(SOUND_CUES);
