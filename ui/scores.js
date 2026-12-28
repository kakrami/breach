import { drawMatchScoreboard, drawMatchShop, drawMatchNotice } from '../match-menu-ui.js?v=4.14.120';
import {
  infectionBuildSite,
  infectionClass,
  INFECTION_SHOP as INFECTION_CATALOG,
} from '../infection-rules.js?v=4.14.120';
import { WEAPON_SPECS, EQUIPMENT_SPECS, KILLSTREAK_SPECS, MELEE_SPECS } from '../game-config.js?v=4.14.120';
import {
  RELATIONSHIP,
  normalizeTeam,
  teamLabel,
  relationshipFor,
  relationshipColor,
} from '../team-model.js?v=4.14.120';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.120';
export function installScoresSystem({
  widgetsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  moonSystem,
  loadoutSystem,
  identitySystem,
  hudSystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  combatSystem,
  soundSystem,
  actorsSystem,
  devicesSystem,
  lifecycleSystem,
  overlaysSystem,
  frameSystem,
  touchSystem,
  equipmentSystem,
  reticleSystem,
}) {
  let buttonLayers;
  scoresSystem.roomLastResult = null;
  scoresSystem.scoreboardOpen = false;
  scoresSystem.scoreboardPage = 0;
  scoresSystem.scoreboardPanel = null;
  buttonLayers = new Map();
  scoresSystem.MINIMAP_ZOOM = 1.45;
  function drawMatchStatus(c, w, h) {
    // The final Infection packet retains roundEnd; match status owns the outcome.
    if (matchSystem.matchState.status === 'ended') {
      const endedAt = Number(matchSystem.matchState.endedAt) || matchSystem.serverNow(),
        elapsed = Math.max(0, matchSystem.serverNow() - endedAt),
        returnIn = Math.max(
          0,
          Math.ceil(
            ((Number(matchSystem.matchState.restartAt) || matchSystem.serverNow()) -
              matchSystem.serverNow()) /
              1000,
          ),
        );
      if (rulesSystem.currentGameMode() === 'infection' || elapsed >= 1900) {
        overlaysSystem.drawFinalStandings(c, w, h, returnIn);
        return;
      }
      const presentation = overlaysSystem.matchCanvasOptions({
        final: true,
      });
      drawMatchNotice(c, {
        ...presentation,
        large: true,
        lines: [presentation.subtitle, presentation.summary, presentation.detail].filter(Boolean),
      });
      return;
    }
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      matchSystem.matchState.infectionPhase === 'waiting'
    ) {
      const players = matchSystem.matchState.infectionWaitReason !== 'safe_spawns';
      drawMatchNotice(c, {
        ...overlaysSystem.matchCanvasOptions(),
        title: players ? 'WAITING FOR PLAYERS' : 'WAITING FOR SAFE SPAWN',
        lines: players
          ? [
              'Invite another player to continue.',
              'Host: return to lobby to change bots.',
              'Menu remains available.',
            ]
          : [
              'Looking for safe, covered starting positions.',
              'Host: return to lobby to choose another map.',
              'Menu remains available.',
            ],
      });
      return;
    }
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      matchSystem.matchState.infectionPhase === 'roundEnd'
    ) {
      const seconds = Math.max(
          0,
          Math.ceil((matchSystem.matchState.infectionPhaseEndsAt - matchSystem.serverNow()) / 1000),
        ),
        layout = overlaysSystem.setMatchCanvasLayout(
          drawMatchScoreboard(c, {
            ...overlaysSystem.matchCanvasOptions({
              roundEnd: true,
            }),
            kind: 'results',
            rows: overlaysSystem.matchCanvasRows(),
            selfId: identitySystem.clientId,
            page: scoresSystem.scoreboardPage,
            footerLines: [
              `YOU +${infectionSystem.localInfection.infectionRoundReward || 0} CR · BANK ${infectionSystem.localCash} CR`,
              `NEXT ROUND IN ${seconds}s`,
            ],
          }),
        );
      scoresSystem.scoreboardPage = layout.page;
      scoresSystem.scoreboardPanel = {
        ...layout.panel,
        ...layout,
      };
      return;
    }
    if (matchAllowsMovement(matchSystem.matchState)) return;
    const warm = matchSystem.matchState.status === 'warmup',
      remain = warm ? Math.max(0, matchSystem.matchState.warmupEndsAt - matchSystem.serverNow()) : 0;
    drawMatchNotice(c, {
      ...overlaysSystem.matchCanvasOptions(),
      title: warm ? String(Math.max(1, Math.ceil(remain / 1000))) : 'WAITING FOR MATCH',
      countdown: warm,
      lines: warm ? ['GET READY'] : [],
      backdrop: false,
    });
  }
  function allCombatStats() {
    const rows = [
      {
        id: identitySystem.clientId,
        name: sessionSystem.myName || identitySystem.safeName(),
        team: sessionSystem.myTeam,
        bot: false,
        godMode: sessionSystem.godMode,
        kills: scoresSystem.myStats.kills || 0,
        deaths: scoresSystem.myStats.deaths || 0,
      },
    ];
    for (const r of actorsSystem.remotes.values()) {
      if (rulesSystem.currentModeSpec().cooperative && r.bot) continue;
      rows.push({
        id: r.id,
        name: r.name,
        team: r.team,
        bot: r.bot,
        godMode: !!r.godMode,
        kills: r.kills || 0,
        deaths: r.deaths || 0,
      });
    }
    return rows.sort((a, b) =>
      rulesSystem.currentModeSpec().teamBased
        ? a.team.localeCompare(b.team) ||
          b.kills - a.kills ||
          a.deaths - b.deaths ||
          (a.id === identitySystem.clientId ? -1 : b.id === identitySystem.clientId ? 1 : 0) ||
          a.name.localeCompare(b.name)
        : b.kills - a.kills ||
          a.deaths - b.deaths ||
          (a.id === identitySystem.clientId ? -1 : b.id === identitySystem.clientId ? 1 : 0) ||
          a.name.localeCompare(b.name),
    );
  }
  function teamScores() {
    return {
      blue: Math.max(0, Number(matchSystem.matchState.blueScore) || 0),
      red: Math.max(0, Number(matchSystem.matchState.redScore) || 0),
    };
  }
  function drawInfectionUtility(c, r, kind, label, count = 0) {
    c.save();
    reticleSystem.roundRect(c, r.x, r.y, r.w, r.h, 5, 'rgba(10,17,15,.68)', tuningSystem.HUD_LINE);
    const x = r.x + r.w / 2,
      y = r.y + 15;
    c.strokeStyle = tuningSystem.HUD_ACCENT;
    c.fillStyle = tuningSystem.HUD_ACCENT;
    c.lineWidth = 1.5;
    c.lineJoin = 'round';
    c.beginPath();
    if (kind === 'armory') {
      c.rect(x - 9, y - 5, 18, 13);
      c.moveTo(x - 4, y - 5);
      c.lineTo(x - 4, y - 9);
      c.lineTo(x + 4, y - 9);
      c.lineTo(x + 4, y - 5);
      c.moveTo(x, y - 1);
      c.lineTo(x, y + 5);
      c.moveTo(x - 3, y + 2);
      c.lineTo(x + 3, y + 2);
    } else if (kind === 'ping') {
      c.moveTo(x, y + 10);
      c.bezierCurveTo(x - 17, y - 5, x - 3, y - 14, x, y - 8);
      c.bezierCurveTo(x + 3, y - 14, x + 17, y - 5, x, y + 10);
      c.moveTo(x + 2, y - 2);
      c.arc(x, y - 2, 2, 0, Math.PI * 2);
    } else {
      c.moveTo(x - 3, y + 9);
      c.lineTo(x + 3, y + 9);
      c.lineTo(x + 3, y);
      c.lineTo(x - 3, y);
      c.closePath();
      c.moveTo(x, y - 3);
      c.lineTo(x, y - 11);
      c.moveTo(x - 5, y - 3);
      c.lineTo(x - 9, y - 7);
      c.moveTo(x + 5, y - 3);
      c.lineTo(x + 9, y - 7);
    }
    c.stroke();
    c.font = '750 8px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, x, r.y + 35);
    if (count) {
      c.font = '800 10px system-ui';
      c.fillText(String(count), r.x + r.w - 7, r.y + 8);
    }
    c.restore();
  }
  function drawInfectionShop(c, w, h) {
    infectionSystem.infectionShopRects = [];
    infectionSystem.infectionPingRect = null;
    infectionSystem.infectionSupplyRect = null;
    infectionSystem.infectionBuildRect = null;
    if (rulesSystem.currentGameMode() === 'zombies') {
      const boss = [...actorsSystem.remotes.values()].find((r) => r.boss && r.hp > 0);
      if (boss) {
        const bw = Math.min(280, w - 40),
          x = (w - bw) / 2,
          y = 65;
        reticleSystem.roundRect(c, x, y, bw, 7, 3, '#332022', '#614448');
        reticleSystem.roundRect(
          c,
          x,
          y,
          bw * Math.max(0, Math.min(1, boss.hp / boss.maxHp)),
          7,
          3,
          '#c36153',
        );
        c.fillStyle = '#f1bd9d';
        c.textAlign = 'center';
        c.font = '900 10px system-ui';
        c.fillText(
          `${boss.name.toUpperCase()} · ${boss.bossPhase === 'recovery' ? 'SHOOT GLOWING CORE' : boss.bossPhase === 'windup' ? (boss.bossKind === 'ravager' ? 'DODGE THE LANE' : 'LEAVE THE RING') : boss.bossPhase === 'attack' ? 'ATTACK' : 'KEEP YOUR DISTANCE'}`,
          w / 2,
          y + 21,
        );
      }
    }
    if (rulesSystem.currentGameMode() === 'moon') {
      const supply = moonSystem.moonSupplyData.pickups
          .filter((p) => p.expiresAt > matchSystem.serverNow())
          .sort(
            (a, b) =>
              Math.hypot(a.x - movementSystem.position.x, a.z - movementSystem.position.z) -
              Math.hypot(b.x - movementSystem.position.x, b.z - movementSystem.position.z),
          )[0],
        flyby = moonSystem.moonSupplyData.flyby;
      if (supply || flyby) {
        c.textAlign = 'center';
        c.fillStyle = '#a7ece1';
        c.font = '850 10px system-ui';
        const text = supply
          ? `${supply.kind === 'heal' ? 'FIELD MEDKIT' : 'AMMO CACHE'} · ${Math.round(Math.hypot(supply.x - movementSystem.position.x, supply.z - movementSystem.position.z))} m`
          : flyby.dropAt > matchSystem.serverNow()
            ? `UFO SUPPLY · LANDING IN ${Math.ceil((flyby.dropAt - matchSystem.serverNow()) / 1000)}s`
            : 'UFO DEPARTING';
        c.fillText(text, w / 2, 78);
      }
    }
    if (rulesSystem.currentGameMode() !== 'infection') return;
    if (!infectionSystem.infectionBuying()) {
      if (playerSystem.hp > 0 && ['buy', 'active'].includes(matchSystem.matchState.infectionPhase)) {
        const L = hudSystem.hudLayout || hudSystem.computeHudLayout(),
          y = L.menu.y + L.menu.h + 5,
          size = 44,
          gap = 5,
          right = L.chat.x + L.chat.w;
        infectionSystem.infectionPingRect = {
          x: right - size,
          y,
          w: size,
          h: size,
        };
        drawInfectionUtility(c, infectionSystem.infectionPingRect, 'ping', devicesSystem.controllerInputActive() ? '↓ PING' : 'PING');
        if (matchSystem.matchState.infectionPhase === 'buy') {
          infectionSystem.infectionSupplyRect = {
            x: right - size * 2 - gap,
            y,
            w: size,
            h: size,
          };
          drawInfectionUtility(c, infectionSystem.infectionSupplyRect, 'armory', devicesSystem.controllerInputActive() ? '→ PREP' : 'PREP');
        }
        const build = infectionBuildSite(
          {
            ...infectionSystem.localInfection,
            infected: infectionSystem.localInfected,
            hp: playerSystem.hp,
            x: movementSystem.position.x,
            y: movementSystem.position.y,
            z: movementSystem.position.z,
          },
          infectionSystem.infectionFieldData,
          [
            {
              hp: playerSystem.hp,
              x: movementSystem.position.x,
              y: movementSystem.position.y,
              z: movementSystem.position.z,
            },
            ...[...actorsSystem.remotes.values()].map((r) => ({
              hp: r.hp,
              x: r.group.position.x,
              y: r.group.position.y,
              z: r.group.position.z,
            })),
          ],
        );
        if (build) {
          infectionSystem.infectionBuildRect = {
            x: w / 2 - 55,
            y: h - L.safe.bottom - 100,
            w: 110,
            h: 44,
          };
          reticleSystem.roundRect(
            c,
            infectionSystem.infectionBuildRect.x,
            infectionSystem.infectionBuildRect.y,
            110,
            44,
            4,
            tuningSystem.HUD_SURFACE,
            tuningSystem.HUD_ACCENT,
          );
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = tuningSystem.HUD_ACCENT;
          c.font = '750 10px system-ui';
          c.fillText(
            devicesSystem.controllerInputActive() ? '← BUILD' : 'BUILD',
            w / 2,
            infectionSystem.infectionBuildRect.y + 22,
          );
        }
      }
      if (matchSystem.matchState.infectionPhase === 'buy') {
        const L = hudSystem.hudLayout || hudSystem.computeHudLayout();
        c.save();
        c.textAlign = 'center';
        c.font = '750 11px system-ui';
        c.fillStyle = '#c5edb5';
        c.fillText(
          '5 ROUNDS · HUMANS SURVIVE 3 MIN · INFECTED CONVERT EVERY HUMAN',
          w / 2,
          L.team.y + L.team.h + 17,
          Math.max(100, w - L.safe.left - L.safe.right - 32),
        );
        c.fillStyle = '#d5dcd1';
        c.font = '650 10px system-ui';
        c.fillText(
          'SAFE PREP · FREE WEAPONS + 1 BITE SHIELD · B / → / PREP TO CUSTOMIZE',
          w / 2,
          L.team.y + L.team.h + 32,
          Math.max(100, w - L.safe.left - L.safe.right - 32),
        );
        c.restore();
      }
      infectionSystem.drawInfectionMarkers(c);
      return;
    }
    const reserved = Math.max(0, Number(infectionSystem.localInfection.infectionReservedCash) || 0),
      available = Math.max(0, infectionSystem.localCash - reserved);
    const items = infectionSystem.infectionItems().map(([id, label, price], index) => {
      const spec = INFECTION_CATALOG[id],
        status = infectionSystem.infectionShopStatus(id);
      return {
        id,
        label: spec.classId ? `${label} · ${infectionClass(spec.classId).ability}` : label,
        price,
        index,
        detail: spec.detail,
        unavailable: !status.accepted,
        status: status.cancel
          ? 'RESERVED · CANCEL'
          : status.accepted
            ? spec.classId
              ? `${infectionClass(spec.classId).hp} HP · FREE`
              : price
                ? `${price} CREDITS · RESERVE`
                : 'FREE · EQUIP'
            : status.reason === 'insufficient_packs'
              ? `NEED ${Math.max(0, price - available)} MORE`
              : status.reason.replaceAll('_', ' ').toUpperCase(),
      };
    });
    const seconds = Math.max(
        0,
        Math.ceil(
          ((playerSystem.hp <= 0 ? playerSystem.wastedUntil : matchSystem.matchState.infectionPhaseEndsAt) -
            matchSystem.serverNow()) /
            1000,
        ),
      ),
      phaseLabel =
        matchSystem.matchState.infectionPhase === 'buy'
          ? `${seconds}s SAFE PREP · CLOSE TO MOVE`
          : `RESPAWN ${seconds}s · CHOICE NEVER DELAYS SPAWN`;
    const layout = overlaysSystem.setMatchCanvasLayout(
      drawMatchShop(c, {
        ...overlaysSystem.matchCanvasOptions(),
        scroll: overlaysSystem.matchCanvasReady() ? overlaysSystem.matchCanvasShopScroll : 0,
        items,
        tabs: infectionSystem.infectionTabs(),
        activeTab: infectionSystem.infectionShopTab,
        currency: 'CREDITS',
        balanceLabel: infectionSystem.localInfected
          ? 'FREE CLASS · CHANGES ON NEXT SPAWN'
          : `${infectionSystem.localCash} CR · ${reserved} RESERVED · ${available} AVAILABLE`,
        feedback:
          performance.now() < infectionSystem.infectionShopFeedbackUntil
            ? infectionSystem.infectionShopFeedback
            : '',
        cash: infectionSystem.localCash,
        title: infectionSystem.localInfected
          ? 'NEXT SPAWN CLASS'
          : `ROUND ${matchSystem.matchState.infectionRound}/5 PREP`,
        phaseLabel,
        closeLabel: 'CLOSE',
        selectedIndex: infectionSystem.infectionShopIndex,
        art: (item) => {
          const spec = INFECTION_CATALOG[item.id];
          return frameSystem.integratedMenuScene.thumb(
            spec.weapon ? 'weapon' : 'infection',
            spec.weapon || spec.art,
          );
        },
      }),
    );
    infectionSystem.infectionShopRects = layout.hits.filter((hit) => hit.action === 'buy');
  }
  function drawTeamBar(c, r) {
    const spec = rulesSystem.currentModeSpec(),
      mid = r.x + r.w / 2,
      clock = matchSystem.matchClockText();
    c.textBaseline = 'middle';
    if (rulesSystem.currentGameMode() === 'infection' || spec.cooperative)
      reticleSystem.roundRect(c, r.x, r.y, r.w, r.h, 6, tuningSystem.HUD_SURFACE, tuningSystem.HUD_LINE);
    if (rulesSystem.currentGameMode() === 'infection') {
      const seconds = Math.max(
          0,
          Math.ceil((Number(matchSystem.matchState.infectionPhaseEndsAt) - matchSystem.serverNow()) / 1000),
        ),
        survivors =
          [...actorsSystem.remotes.values()].filter((p) => !p.zombie).length +
          (!infectionSystem.localInfected ? 1 : 0);
      c.textAlign = 'center';
      c.fillStyle = infectionSystem.localInfected ? '#ff9b83' : '#c5edb5';
      c.font = '900 10px system-ui';
      c.fillText(
        `R${matchSystem.matchState.infectionRound}/5 · ${matchSystem.matchState.infectionPhase === 'buy' ? 'PREP' : infectionSystem.localInfected ? 'INFECTED' : 'HUMAN'} · ${survivors} HUMAN · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
        mid,
        r.y + r.h / 2,
      );
      return;
    }
    if (spec.cooperative) {
      c.textAlign = 'left';
      c.font = '900 11px system-ui';
      c.fillStyle = '#99d5a4';
      c.fillText(`WAVE ${matchSystem.matchState.wave || 1}`, r.x + 10, r.y + r.h / 2);
      c.textAlign = 'center';
      c.fillStyle = '#fff';
      c.fillText(
        matchSystem.matchState.nextWaveAt
          ? clock
          : matchSystem.matchState.status === 'warmup'
            ? clock
            : 'SURVIVE',
        mid,
        r.y + r.h / 2,
      );
      c.textAlign = 'right';
      c.fillStyle = '#ff9ca4';
      c.fillText(`${matchSystem.matchState.waveRemaining} LEFT`, r.x + r.w - 10, r.y + r.h / 2);
      return;
    }
    const individual = spec.scoreType === 'player',
      sandbox = spec.scoreType === 'none',
      rows = allCombatStats(),
      scores = teamScores(),
      left = individual
        ? scoresSystem.myStats.kills || 0
        : sandbox
          ? rows.filter((p) => p.team === 'blue').length
          : scores.blue,
      right = individual
        ? rows[0]?.kills || 0
        : sandbox
          ? rows.filter((p) => p.team === 'red').length
          : scores.red,
      limit = matchSystem.matchState.scoreLimit;
    c.save();
    c.translate(mid, r.y);
    const half = r.w * 0.5;
    c.beginPath();
    c.moveTo(-half, 0);
    c.lineTo(half, 0);
    c.lineTo(half - 8, r.h);
    c.lineTo(-half + 8, r.h);
    c.closePath();
    c.fillStyle = 'rgba(7,14,20,.86)';
    c.fill();
    c.clip();
    for (const sign of [-1, 1]) {
      const blue = sign < 0,
        value = blue ? left : right;
      const friendly = individual ? blue : blue === (sessionSystem.myTeam === 'blue');
      const tone = friendly ? tuningSystem.HUD_ACCENT : relationshipColor(RELATIONSHIP.ENEMY);
      c.fillStyle = tone;
      const span = half - 31;
      c.globalAlpha = 0.19;
      c.fillRect(31 * sign, 0, span * sign, r.h);
      c.globalAlpha = 1;
      c.fillRect(half * sign, 0, -sign * 5, r.h);
      if (limit > 0) c.fillRect(31 * sign, r.h - 3, sign * (span - 8) * Math.min(1, value / limit), 3);
      c.font = '900 10px system-ui';
      c.textAlign = 'center';
      c.fillText(
        individual ? (blue ? 'YOU' : 'LEAD') : blue ? 'ALPHA' : 'BRAVO',
        sign * (half - 25),
        r.h * 0.5,
        31,
      );
      c.fillStyle = '#fff';
      c.font = '900 17px system-ui';
      c.fillText(String(value), sign * 45, r.h * 0.5, 25);
    }
    c.fillStyle = '#fff';
    c.font = '800 14px system-ui';
    c.fillText(clock, 0, r.h * 0.51, 54);
    c.restore();
  }
  function drawTeamIndicator(c, p) {
    if (!p || !rulesSystem.currentModeSpec().cooperative) return;
    c.save();
    c.textAlign = 'center';
    c.font = '900 10px system-ui';
    c.fillStyle = tuningSystem.HUD_ACCENT;
    c.fillText('SURVIVOR', p.x, p.y);
    c.restore();
  }
  // Rasterize fixed controls once per layout at the HUD's physical pixel scale.
  function drawCachedButton(c, r, paint) {
    const s = hudSystem.hudScale,
      x = Math.floor(r.x * s) - 2,
      y = Math.floor(r.y * s) - 2;
    let layer = buttonLayers.get(paint);
    if (!layer || layer.s !== s || layer.x !== r.x || layer.y !== r.y || layer.w !== r.w || layer.h !== r.h) {
      const canvas = widgetsSystem.tree.createElement('canvas');
      canvas.width = Math.ceil(r.w * s) + 5;
      canvas.height = Math.ceil(r.h * s) + 5;
      const ctx = canvas.getContext('2d', {
        willReadFrequently: true,
      });
      ctx.setTransform(s, 0, 0, s, -x, -y);
      ctx.textBaseline = 'middle';
      ctx.lineCap = 'round';
      paint(ctx, r);
      layer = {
        canvas,
        s,
        x: r.x,
        y: r.y,
        w: r.w,
        h: r.h,
      };
      buttonLayers.set(paint, layer);
    }
    c.save();
    c.resetTransform();
    c.drawImage(layer.canvas, x, y);
    c.restore();
  }
  function drawScoreboardButton(c, r) {
    drawCachedButton(c, r, paintScoreboardButton);
  }
  function paintScoreboardButton(c, r) {
    reticleSystem.roundRect(c, r.x, r.y, r.w, r.h, 8, tuningSystem.HUD_SURFACE, tuningSystem.HUD_LINE);
    c.textAlign = 'center';
    c.fillStyle = '#e7eef2';
    c.font = `1000 ${r.h <= 32 ? 10 : 11}px system-ui`;
    c.fillText('SCOREBOARD', r.x + r.w / 2, r.y + r.h / 2);
  }
  function toggleScoreboard() {
    if (!lifecycleSystem.shell.canPlay) return;
    scoresSystem.scoreboardOpen = !scoresSystem.scoreboardOpen;
    if (scoresSystem.scoreboardOpen) {
      scoresSystem.scoreboardPage = 0;
      movementSystem.keys.clear();
      touchSystem.resetTouchInput();
      combatSystem.clearFireInput();
      equipmentSystem.cancelEquipmentAction();
      devicesSystem.joy.x = devicesSystem.joy.y = 0;
    }
  }
  function drawScoreboard(c, L) {
    const layout = overlaysSystem.setMatchCanvasLayout(
      drawMatchScoreboard(c, {
        ...overlaysSystem.matchCanvasOptions(),
        rows: overlaysSystem.matchCanvasRows(),
        selfId: identitySystem.clientId,
        page: scoresSystem.scoreboardPage,
        subtitle: overlaysSystem.matchCanvasSubtitle(),
      }),
    );
    scoresSystem.scoreboardPage = layout.page;
    scoresSystem.scoreboardPanel = {
      ...layout.panel,
      ...layout,
    };
  }
  function queueAnnouncer(title, subtitle = '', duration = 1500, priority = 1) {
    const now = performance.now(),
      item = {
        title: String(title || ''),
        subtitle: String(subtitle || ''),
        duration,
        priority,
        queuedAt: now,
      };
    if (!item.title) return;
    if (
      (feedbackSystem.announcerCurrent?.title === item.title &&
        now < feedbackSystem.announcerCurrent.until) ||
      feedbackSystem.announcerQueue.some((a) => a.title === item.title)
    )
      return;
    if (feedbackSystem.announcerCurrent && priority > feedbackSystem.announcerCurrent.priority)
      feedbackSystem.announcerCurrent = null;
    for (let i = feedbackSystem.announcerQueue.length - 1; i >= 0; i--)
      if (now - feedbackSystem.announcerQueue[i].queuedAt >= 3000) feedbackSystem.announcerQueue.splice(i, 1);
    feedbackSystem.announcerQueue.push(item);
    feedbackSystem.announcerQueue.sort((a, b) => b.priority - a.priority);
    feedbackSystem.announcerQueue.length = Math.min(feedbackSystem.announcerQueue.length, 2);
  }
  function activeAnnouncer(now) {
    if (feedbackSystem.announcerCurrent && now >= feedbackSystem.announcerCurrent.until)
      feedbackSystem.announcerCurrent = null;
    while (feedbackSystem.announcerQueue.length && now - feedbackSystem.announcerQueue[0].queuedAt > 3000)
      feedbackSystem.announcerQueue.shift();
    if (!feedbackSystem.announcerCurrent && feedbackSystem.announcerQueue.length) {
      const next = feedbackSystem.announcerQueue.shift();
      feedbackSystem.announcerCurrent = {
        ...next,
        start: now,
        until: now + next.duration,
      };
      if(next.priority===7 && next.title.endsWith(' READY')){
        soundSystem.playSoundCue?.('ui_earned',.71);
      }else if(!/^(ENEMY |SUPPLY UFO|SUPPLY DROP)/.test(next.title))soundSystem.soundAnnouncer(next.priority);
    }
    return feedbackSystem.announcerCurrent;
  }
  function drawAnnouncer(c, L, now) {
    const a = activeAnnouncer(now);
    const medal=soundSystem.medal?.();
    if(medal&&(!a||a.priority===7)){
      const t=(now-medal.at)/1000;
      if(t>=0&&t<2.4){
        c.save();c.translate(L.announcer.x,L.announcer.y);
        const k=Math.min(1,hudSystem.viewW/390)*(1+.15*Math.exp(-14*t));
        c.scale(k,k);c.globalAlpha=Math.min(1,(2.4-t)*3);
        c.fillStyle='#0b1323e6'; c.beginPath();c.roundRect(-134,-18,268,36,9);c.fill();
        c.fillStyle=medal.tint;c.beginPath();c.moveTo(-119,0);c.lineTo(-102,-17);c.lineTo(-85,0);c.lineTo(-102,17);c.closePath();c.fill();
        c.textAlign='center';c.textBaseline='middle';c.font='900 16px system-ui';
        c.fillStyle='#091020';c.fillText(medal.n,-102,1);
        c.fillStyle=medal.tint;c.fillText(medal.name,17,1,198);c.restore();return;
      }
    }
    if (!a) return;
    const life = (now - a.start) / a.duration,
      fade = Math.min(1, life * 6, (1 - life) * 5),
      scale = 1 + Math.max(0, 0.08 - life * 0.34);
    c.save();
    c.translate(L.announcer.x, L.announcer.y);
    c.scale(scale, scale);
    c.globalAlpha = Math.max(0, fade);
    c.textAlign = 'center';
    c.shadowColor = 'rgba(0,0,0,.78)';
    c.shadowBlur = 8;
    c.fillStyle = '#fff';
    c.font = `1000 ${Math.max(18, Math.min(28, hudSystem.viewH * 0.052))}px system-ui`;
    c.fillText(a.title, 0, 0);
    if (a.subtitle) {
      c.fillStyle = tuningSystem.HUD_ACCENT;
      c.font = `900 ${Math.max(9, Math.min(12, hudSystem.viewH * 0.026))}px system-ui`;
      c.fillText(a.subtitle, 0, 20);
    }
    c.restore();
  }
  function weaponLabel(w) {
    if (w === 'vehicle') return 'VEHICLE EXPLOSION';
    if (w === 'claw') return 'CLAWS';
    if (w === 'zombie') return 'ZOMBIE ATTACK';
    return MELEE_SPECS[w]?.name || WEAPON_SPECS[w]?.name || EQUIPMENT_SPECS[w]?.name || KILLSTREAK_SPECS[w]?.name || 'PISTOL';
  }
  function drawAmmo(c, r) {
    if (rulesSystem.currentGameMode() === 'infection') {
      const safe = (hudSystem.hudLayout || hudSystem.computeHudLayout()).safe,
        box = {
          x: hudSystem.viewW / 2 - (infectionSystem.localInfected ? 116 : 87),
          y: hudSystem.viewH - safe.bottom - 45,
          w: infectionSystem.localInfected ? 232 : 174,
          h: 37,
        };
      c.save();
      reticleSystem.roundRect(
        c,
        box.x,
        box.y,
        box.w,
        box.h,
        4,
        tuningSystem.HUD_SURFACE,
        tuningSystem.HUD_LINE,
      );
      c.textAlign = 'center';
      c.fillStyle = infectionSystem.localInfected ? '#e2c4aa' : '#c5edb5';
      c.font = '800 10px system-ui';
      if (infectionSystem.localInfected) {
        c.fillText(
          infectionClass(infectionSystem.localInfection.infectionClass).label +
            ' · ' +
            (matchSystem.serverNow() < infectionSystem.localInfection.infectionReadyAt
              ? `RELEASE ${Math.max(0, (infectionSystem.localInfection.infectionReadyAt - matchSystem.serverNow()) / 1000).toFixed(1)}s`
              : infectionSystem.infectionRecovering()
                ? 'LANDING RECOVERY'
                : infectionClass(infectionSystem.localInfection.infectionClass).ability +
                  (matchSystem.serverNow() < infectionSystem.localInfection.abilityReadyAt
                    ? ' ' +
                      Math.ceil(
                        (infectionSystem.localInfection.abilityReadyAt - matchSystem.serverNow()) / 1000,
                      ) +
                      's'
                    : ' READY')),
          hudSystem.viewW / 2,
          box.y + 11,
        );
        c.font = '750 9px system-ui';
        c.fillText(
          `${Math.ceil(playerSystem.hp)} HP · ${matchSystem.serverNow() < infectionSystem.localInfection.infectionReadyAt ? 'ATTACKS LOCKED' : matchSystem.serverNow() < infectionSystem.localInfection.frostSlowUntil ? 'SLOWED' : 'CONVERT HUMANS'}`,
          hudSystem.viewW / 2,
          box.y + 26,
        );
        c.restore();
        return;
      }
      c.fillText(
        `${Math.ceil(playerSystem.hp)} HP · ${infectionSystem.localArmor > 0 ? '1 BITE SHIELD' : 'NO BITE SHIELD'}`,
        hudSystem.viewW / 2,
        box.y + 11,
      );
      c.font = '750 9px system-ui';
      c.fillText(
        `${devicesSystem.controllerInputActive() ? 'LB ' : devicesSystem.touchGameplayControlsVisible() ? '' : 'Q '}FROST ${infectionSystem.localInfection.infectionGrenades?.frost || 0}${infectionSystem.localInfection.infectionGear?.barricade ? ' · 1 BUILD KIT' : ''} · SURVIVE`,
        hudSystem.viewW / 2,
        box.y + 26,
      );
      c.restore();
    }
    if (devicesSystem.touchGameplayControlsVisible()) return;
    const count = Math.max(0, Math.floor(playerSystem.ammo[playerSystem.currentWeapon] || 0)),
      unlimited = !!sessionSystem.godMode;
    const current = unlimited ? '∞' : String(count),
      capacity = unlimited ? '' : ` / ${loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon).mag}`;
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(0,0,0,.85)';
    c.shadowBlur = 4;
    c.font = '900 16px system-ui';
    const currentW = c.measureText(current).width;
    c.font = '700 11px system-ui';
    const capacityW = c.measureText(capacity).width;
    const x = r.x + r.w - currentW - capacityW,
      y = r.y + r.h / 2;
    c.fillStyle = unlimited ? tuningSystem.HUD_ACCENT : count <= 3 ? '#ff747d' : '#fff';
    c.font = '900 16px system-ui';
    c.fillText(current, x, y);
    c.fillStyle = '#aab5bd';
    c.font = '700 11px system-ui';
    c.fillText(capacity, x + currentW, y + 2);
    if (devicesSystem.controllerInputActive() && playerSystem.currentWeapon === 'assault') {
      c.font = '700 9px system-ui';
      c.fillStyle = '#aab5bd';
      c.textAlign = 'right';
      c.fillText('HOLD X · ' + playerSystem.assaultFireMode.toUpperCase(), r.x + r.w, y - 13);
      c.textAlign = 'left';
    }
    if (!unlimited && playerSystem.reloadUntil) {
      const progress = Math.max(0,Math.min(1,(matchSystem.serverNow()-playerSystem.reloadStartedAt) /
        Math.max(1,playerSystem.reloadUntil-playerSystem.reloadStartedAt)));
      c.fillStyle = 'rgba(255,255,255,.24)';
      c.fillRect(x,y+12,currentW+capacityW,2);
      c.fillStyle = tuningSystem.HUD_ACCENT;
      c.fillRect(x,y+12,(currentW+capacityW)*progress,2);
    }
    c.restore();
  }
  function minimapDotColor(rmt) {
    return relationshipColor(rulesSystem.gameplayRelation(rmt.team, rmt.bot));
  }
  scoresSystem.myStats = {
    kills: 0,
    deaths: 0,
  };
  Object.assign(scoresSystem, {
    drawMatchStatus,
    allCombatStats,
    teamScores,
    drawInfectionShop,
    drawTeamBar,
    drawTeamIndicator,
    drawCachedButton,
    drawScoreboardButton,
    toggleScoreboard,
    drawScoreboard,
    queueAnnouncer,
    activeAnnouncer,
    drawAnnouncer,
    weaponLabel,
    drawAmmo,
    minimapDotColor,
  });
}
