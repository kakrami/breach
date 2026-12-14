import { WEAPON_ORDER, equipmentForLoadout, MOVEMENT_FEEL } from '../game-config.js?v=3.1.0';
export function installTuningSystem({ tuningSystem, loadoutSystem }) {
  let HUD_MUTED;
  tuningSystem.MOBILE_MOVE_ZONE_RATIO = 0.35;
  tuningSystem.CLIENT_MAX_FRAME_SEC = 0.12;
  tuningSystem.CLIENT_MAX_SIM_STEPS = 4;
  tuningSystem.TOUCH_JOY_BUTTON_PADDING = 12;
  tuningSystem.CONTROLLER_LOOK_YAW_RATE = 2.75;
  tuningSystem.CONTROLLER_LOOK_PITCH_RATE = 2.25;
  tuningSystem.CONTROLLER_TRIGGER_THRESHOLD = 0.28;
  tuningSystem.CONTROLLER_TRIGGER_RELEASE_THRESHOLD = 0.18;
  tuningSystem.HUD_ACCENT = '#d7ff58';
  tuningSystem.HUD_SURFACE = 'rgba(9,11,13,.90)';
  tuningSystem.HUD_LINE = 'rgba(255,255,255,.16)';
  HUD_MUTED = '#8b969f';
  tuningSystem.ZOMBIE_BODY_COLOR = '#526044';
  tuningSystem.CHAT_MAX_LENGTH = 120;
  tuningSystem.CHAT_VISIBLE_MS = 9000;
  tuningSystem.CHAT_MAX_MESSAGES = 28;
  tuningSystem.ACTIVE_STATE_INTERVAL = 33;
  tuningSystem.IDLE_STATE_INTERVAL = 250;
  tuningSystem.LOCAL_PREDICTION_HISTORY_MS = 5000;
  tuningSystem.LOCAL_PREDICTION_MAX_SAMPLES = 192;
  tuningSystem.REMOTE_INTERPOLATION_MS = 85;
  tuningSystem.REMOTE_INTERPOLATION_MIN_MS = 70;
  tuningSystem.REMOTE_INTERPOLATION_MAX_MS = 220;
  tuningSystem.REMOTE_EXTRAPOLATION_MAX_MS = 70;
  tuningSystem.REMOTE_HISTORY_MS = 1400;
  tuningSystem.REMOTE_HISTORY_MAX_SAMPLES = 64;
  tuningSystem.CROUCH_VIEW_RATE = 13;
  tuningSystem.GROUND_VIEW_UP_RATE = 18;
  tuningSystem.GROUND_VIEW_DOWN_RATE = 16;
  tuningSystem.GROUND_VIEW_MAX_LAG = 0.055;
  tuningSystem.AIR_VIEW_RATE = 54;
  tuningSystem.VIEW_VERTICAL_SNAP_DISTANCE = 2.75;
  tuningSystem.CORRECTION_VIEW_RATE = 13.5;
  tuningSystem.CORRECTION_MAX_HORIZONTAL = 0.72;
  tuningSystem.CORRECTION_MAX_VERTICAL = 0.55;
  tuningSystem.CORRECTION_HARD_SNAP_DISTANCE = 1.35;
  tuningSystem.NET_DIAG_FRAME_STALL_MS = 100;
  function freshClientAmmo() {
    return Object.fromEntries(WEAPON_ORDER.map((name) => [name, loadoutSystem.weaponCapacity(name)]));
  }
  function freshClientEquipment(tactical = 'flash', lethal = 'sticky') {
    return equipmentForLoadout(tactical, lethal);
  }
  tuningSystem.CLIENT_FIXED_STEP_SEC = 1 / 60;
  tuningSystem.GROUND_ACCELERATION = MOVEMENT_FEEL.groundAcceleration;
  tuningSystem.GROUND_BRAKING = MOVEMENT_FEEL.groundBraking;
  tuningSystem.AIR_ACCELERATION = MOVEMENT_FEEL.airAcceleration;
  tuningSystem.SPRINT_SPEED_MULTIPLIER = MOVEMENT_FEEL.sprintSpeedMultiplier;
  tuningSystem.SPRINT_MIN_FORWARD = MOVEMENT_FEEL.sprintMinForward;
  tuningSystem.SPRINT_MIN_INPUT = MOVEMENT_FEEL.sprintMinInput;
  tuningSystem.SLIDE_DURATION_MS = MOVEMENT_FEEL.slideDurationMs;
  tuningSystem.SLIDE_START_SPEED_MULTIPLIER = MOVEMENT_FEEL.slideStartSpeedMultiplier;
  tuningSystem.SLIDE_END_SPEED_MULTIPLIER = MOVEMENT_FEEL.slideEndSpeedMultiplier;
  tuningSystem.SLIDE_STEER = MOVEMENT_FEEL.slideSteer;
  tuningSystem.SLIDE_RECOVERY_MS = MOVEMENT_FEEL.slideRecoveryMs;
  tuningSystem.COYOTE_TIME_MS = MOVEMENT_FEEL.coyoteTimeMs;
  tuningSystem.JUMP_BUFFER_MS = MOVEMENT_FEEL.jumpBufferMs;
  tuningSystem.IRON_SIGHT_WEAPONS = new Set([
    'battleRifle',
    'pistol',
    'assault',
    'ump',
    'machineGun',
    'shotgun',
    'semiShotgun',
    'sniper',
    'grenadeLauncher',
    'rpg',
  ]);
  tuningSystem.NET_DIAG_URL_ENABLED =
    new URL(globalThis.location?.href ?? 'https://localhost/').searchParams.get('netdiag') === '1';
  Object.assign(tuningSystem, { freshClientAmmo, freshClientEquipment });
}
