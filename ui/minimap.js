import {drawStreakMeter} from '../streak-hud.js?v=4.14.130';
import { WEAPON_SPECS, EQUIPMENT_SPECS, normalizeMapId, KILLSTREAK_SPECS } from '../game-config.js?v=4.14.130';
import { RELATIONSHIP, normalizeTeam, relationshipFor, relationshipColor } from '../team-model.js?v=4.14.130';
export function installMinimapSystem({
  soundSystem, widgetsSystem, avatarsSystem,
  mapsSystem,
  tuningSystem,
  rulesSystem,
  moonSystem,
  identitySystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  actorsSystem,
  lobbySystem,
  chatSystem,
  minimapSystem,
  lifecycleSystem,
  reticleSystem,
  hudSystem,
  replaysSystem,
  effectsSystem,
}) {
  minimapSystem.minimapStaticCache = null;
  let reconPulse = null;
  // Server-clock/session based instead of extending the ordinary per-actor
  // shot-reveal timer. The scan therefore cannot leak into another round.
  function reconEligible(pulse) {
    const m = matchSystem.matchState;
    return !!pulse && !!m?.sessionId && m.status === 'active' &&
      pulse.session === m.sessionId && Number(pulse.wave || 0) === Number(m.wave || 0) &&
      Number.isFinite(pulse.endsAt) && pulse.endsAt > matchSystem.serverNow() &&
      (rulesSystem.currentModeSpec().teamBased ? normalizeTeam(pulse.ownerTeam) === normalizeTeam(sessionSystem.myTeam)
        : identitySystem.samePlayerId(pulse.ownerId, identitySystem.clientId));
  }
  function setReconPulse(pulse, { replace = false } = {}) {
    if (replace) reconPulse = null;
    if (!reconEligible(pulse)) return false;
    if (reconEligible(reconPulse) && (reconPulse.endsAt>pulse.endsAt||(reconPulse.endsAt===pulse.endsAt&&(!pulse.advanced||reconPulse.advanced)))) return false;
    reconPulse = { ...pulse,received:matchSystem.serverNow()-(replace?1500:0) };
    hudSystem.invalidate();
    return true;
  }
  function reconRemainingMs() {
    if (!reconEligible(reconPulse)) {
      if(reconPulse&&matchSystem.serverNow()>=reconPulse.endsAt&&!replaysSystem.replayPlayback&&matchSystem.matchState?.status==='active')
        soundSystem.playSoundCue('uav_loop',.14,{playbackRate:.68,maxDuration:.38});
      reconPulse = null;
      return 0;
    }
    // Live recon stays out of replay presentation.
    return replaysSystem.replayPlayback ? 0 : Math.max(0, reconPulse.endsAt - matchSystem.serverNow());
  }
  function minimapWorldLimit(geometry = mapsSystem.worldGeometry) {
    const value = Number(geometry?.MINIMAP_LIMIT);
    return Number.isFinite(value) && value > 8
      ? value
      : Number(geometry?.ARENA_LIMIT) || mapsSystem.ARENA_LIMIT;
  }
  function minimapObstacles(geometry = mapsSystem.worldGeometry) {
    const out = [];
    for (const o of geometry.STATIC_BOXES || []) {
      if(['breakableCrate','breakableFence'].includes(o.kind) && mapsSystem.detailState?.['cover-'+o.id]===0)continue;
      if (o.kind === 'ceilingSlab' || o.kind === 'wallLantern' || o.kind === 'fabricCanopy' || o.kind === 'woodShutter' || o.kind === 'framedShutter' || o.kind === 'bazaarDoor' || o.kind === 'stoneTrim' && o.yOffset>2) continue;
      out.push({
        type: 'box',
        x: o.x,
        z: o.z,
        w: o.w,
        d: o.d,
        rot: o.rot || 0,
        kind: o.kind || 'cover',
      });
    }
    for (const b of geometry.BUILDINGS || [])
      out.push({
        type: 'building',
        x: b.x,
        z: b.z,
        w: b.w,
        d: b.d,
        rot: b.rot || 0,
      });
    for (const e of geometry.ELEVATION_OBJECTS || [])
      out.push({
        type: 'box',
        x: e.x,
        z: e.z,
        w: e.w,
        d: e.d,
        rot: e.rot || 0,
        kind: e.kind || 'platform',
      });
    for (const p of geometry.PYRAMIDS || [])
      out.push({
        type: 'pyramid',
        x: p.x,
        z: p.z,
        base: p.base,
      });
    for (const o of geometry.NATURAL_OBSTACLES || [])
      out.push({
        type: o.type,
        x: o.x,
        z: o.z,
        r: o.r,
        h: o.h,
      });
    return out;
  }
  function getMinimapStatic(w = 512, h = 512, mapId = mapsSystem.currentMapId) {
    const id = normalizeMapId(mapId),
      geometry = mapsSystem.CLIENT_WORLD_BUNDLES[id]?.geometry || mapsSystem.worldGeometry,
      mapLimit = minimapWorldLimit(geometry),
      mapRevision = id === 'custom-map' ? mapsSystem.customMapFingerprintValue : 'builtin',
      key = `${id}:${mapRevision}:${mapLimit}:${Math.round(w)}x${Math.round(h)}`;
    if (minimapSystem.minimapStaticCache?.key === key) return minimapSystem.minimapStaticCache.canvas;
    const q = widgetsSystem.tree.createElement('canvas');
    q.width = Math.max(1, Math.round(w));
    q.height = Math.max(1, Math.round(h));
    const c = q.getContext('2d'),
      iw = q.width,
      ih = q.height,
      terrainCells = 32,
      cellW = iw / terrainCells,
      cellH = ih / terrainCells,
      terrainFn = geometry.terrainHeight || mapsSystem.terrainHeight;
    c.fillStyle = 'rgba(19,27,26,.94)';
    c.fillRect(0, 0, iw, ih);
    for (let gy = 0; gy < terrainCells; gy++)
      for (let gx = 0; gx < terrainCells; gx++) {
        const wx = -mapLimit + ((gx + 0.5) / terrainCells) * mapLimit * 2,
          wz = -mapLimit + ((gy + 0.5) / terrainCells) * mapLimit * 2,
          hv = terrainFn(wx, wz),
          t = Math.max(0, Math.min(1, (hv + 2.4) / 16.2));
        c.fillStyle = `rgba(${Math.round(58 + 72 * t)},${Math.round(78 + 46 * t)},${Math.round(57 + 31 * t)},${0.34 + 0.34 * t})`;
        c.fillRect(gx * cellW, gy * cellH, cellW + 0.7, cellH + 0.7);
      }
    const toX = (x) => ((x + mapLimit) / (mapLimit * 2)) * iw,
      toY = (z) => ((z + mapLimit) / (mapLimit * 2)) * ih;
    const drawRotRect = (x, z, w, d, rot, fill, stroke = '') => {
      const cx = toX(x),
        cy = toY(z),
        sx = (w / (mapLimit * 2)) * iw,
        sy = (d / (mapLimit * 2)) * ih,
        a = ((Number(rot) || 0) * Math.PI) / 180;
      c.save();
      c.translate(cx, cy);
      c.rotate(a);
      c.fillStyle = fill;
      c.fillRect(-sx / 2, -sy / 2, sx, sy);
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = Math.max(1, iw / 512);
        c.strokeRect(-sx / 2 + 0.5, -sy / 2 + 0.5, Math.max(0, sx - 1), Math.max(0, sy - 1));
      }
      c.restore();
    };
    for (const road of geometry.ROADS || []) {
      const kind = road.kind || 'street',
        fill =
          kind === 'dirt'
            ? 'rgba(123,101,72,.72)'
            : kind === 'sidewalk'
              ? 'rgba(125,132,135,.68)'
              : 'rgba(48,54,57,.86)',
        cx = toX(road.x),
        cy = toY(road.z),
        sx = (road.w / (mapLimit * 2)) * iw,
        a = ((Number(road.rot) || 0) * Math.PI) / 180;
      drawRotRect(road.x, road.z, road.w, road.d, road.rot, fill);
      if (kind === 'street' || kind === 'service') {
        c.save();
        c.translate(cx, cy);
        c.rotate(a);
        c.strokeStyle = kind === 'street' ? 'rgba(211,174,72,.72)' : 'rgba(228,230,226,.54)';
        c.lineWidth = Math.max(1, iw / 512);
        c.setLineDash([5, 5]);
        c.beginPath();
        c.moveTo(-sx / 2, 0);
        c.lineTo(sx / 2, 0);
        c.stroke();
        c.restore();
        c.setLineDash([]);
      }
    }
    for (const b of minimapObstacles(geometry)) {
      if (b.type === 'box' || b.type === 'building') {
        drawRotRect(
          b.x,
          b.z,
          b.w,
          b.d,
          b.rot || 0,
          b.type === 'building' ? 'rgba(226,231,234,.64)' : 'rgba(190,199,204,.43)',
          b.type === 'building' ? 'rgba(255,255,255,.30)' : '',
        );
      } else if (b.type === 'pyramid') {
        const px = toX(b.x),
          py = toY(b.z),
          rr = (b.base / (mapLimit * 2)) * iw * 0.55;
        c.beginPath();
        c.moveTo(px, py - rr);
        c.lineTo(px + rr, py + rr);
        c.lineTo(px - rr, py + rr);
        c.closePath();
        c.fillStyle = 'rgba(207,199,170,.62)';
        c.fill();
      } else {
        const px = toX(b.x),
          py = toY(b.z),
          rr = Math.max(1.6, ((b.r || 1) / (mapLimit * 2)) * iw * 1.6);
        c.beginPath();
        c.arc(px, py, rr, 0, Math.PI * 2);
        c.fillStyle =
          b.type === 'tree'
            ? 'rgba(41,101,52,.84)'
            : b.type === 'bush'
              ? 'rgba(65,116,59,.76)'
              : 'rgba(148,154,153,.72)';
        c.fill();
      }
    }
    minimapSystem.minimapStaticCache = {
      key,
      canvas: q,
    };
    return q;
  }
  function renderLobbyMapPreview(mapId = lobbySystem.lobbyMapDraft || mapsSystem.currentMapId) {
    if (!widgetsSystem.lobbyMapPreview || !lifecycleSystem.shell.inLobby) return;
    const rect = widgetsSystem.lobbyMapPreview.getBoundingClientRect(),
      cssW = Math.max(240, Math.round(rect.width || 640)),
      cssH = Math.max(170, Math.round(rect.height || 360)),
      dpr = Math.min(2, devicePixelRatio || 1),
      pw = Math.round(cssW * dpr),
      ph = Math.round(cssH * dpr);
    if (widgetsSystem.lobbyMapPreview.width !== pw) widgetsSystem.lobbyMapPreview.width = pw;
    if (widgetsSystem.lobbyMapPreview.height !== ph) widgetsSystem.lobbyMapPreview.height = ph;
    const c = widgetsSystem.lobbyMapPreview.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssW, cssH);
    c.fillStyle = '#080d10';
    c.fillRect(0, 0, cssW, cssH);
    const pad = 12,
      size = Math.max(1, Math.min(cssW - pad * 2, cssH - pad * 2)),
      x = (cssW - size) / 2,
      y = (cssH - size) / 2,
      staticMap = getMinimapStatic(768, 768, mapId);
    c.drawImage(staticMap, x, y, size, size);
    c.strokeStyle = 'rgba(255,255,255,.22)';
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    c.fillStyle = 'rgba(5,8,10,.72)';
    c.fillRect(x, y, 34, 20);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '1000 11px system-ui';
    c.fillText('N', x + 17, y + 10);
  }
  function drawMinimapDeathSkull(c, x, y, color, alpha = 1, scale = 1) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.globalAlpha = 0.92 * alpha;
    c.fillStyle = color;
    c.strokeStyle = 'rgba(8,12,14,.92)';
    c.lineWidth = 1.1;
    c.beginPath();
    c.arc(0, -1.5, 4, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillRect(-2.8, 1.8, 5.6, 3.4);
    c.fillStyle = 'rgba(8,12,14,.95)';
    c.beginPath();
    c.arc(-1.5, -2, 1.05, 0, Math.PI * 2);
    c.arc(1.5, -2, 1.05, 0, Math.PI * 2);
    c.fill();
    c.fillRect(-1.9, 2.5, 0.8, 2.3);
    c.fillRect(-0.4, 2.5, 0.8, 2.3);
    c.fillRect(1.1, 2.5, 0.8, 2.3);
    c.restore();
  }
  function drawMiniMap(c, r) {
    const mapLimit = minimapWorldLimit(),
      ix = r.x,
      iy = r.y,
      iw = r.w,
      ih = r.h,
      cx = ix + iw / 2,
      cy = iy + ih / 2,
      visibleWorld = (mapLimit * 2) / scoresSystem.MINIMAP_ZOOM,
      ppm = iw / visibleWorld,
      now = performance.now(),
      staticMap = getMinimapStatic(),
      staticScale = (mapLimit * 2) / staticMap.width,
      headingUp = true,
      rotation = playerSystem.yaw,
      sinR = Math.sin(rotation),
      cosR = Math.cos(rotation);
    c.save();
    c.beginPath();
    if (typeof c.roundRect === 'function') c.roundRect(ix, iy, iw, ih, 7);
    else c.rect(ix, iy, iw, ih);
    c.clip();
    c.fillStyle = 'rgba(8,13,17,.58)';
    c.fillRect(ix, iy, iw, ih);
    const playerMapX = (movementSystem.position.x + mapLimit) / staticScale,
      playerMapY = (movementSystem.position.z + mapLimit) / staticScale,
      drawScale = ppm * staticScale;
    c.save();
    c.translate(cx, cy);
    if (headingUp) c.rotate(playerSystem.yaw);
    c.globalAlpha = 0.96;
    c.drawImage(
      staticMap,
      -playerMapX * drawScale,
      -playerMapY * drawScale,
      staticMap.width * drawScale,
      staticMap.height * drawScale,
    );
    c.globalAlpha = 1;
    c.restore();
    const toMap = (x, z) => {
      const dx = (x - movementSystem.position.x) * ppm,
        dz = (z - movementSystem.position.z) * ppm;
      return {
        x: cx + dx * cosR - dz * sinR,
        y: cy + dx * sinR + dz * cosR,
      };
    };
    const edgePad = 8,
      edgeHalfW = Math.max(1, iw / 2 - edgePad),
      edgeHalfH = Math.max(1, ih / 2 - edgePad);
    const clampMinimapMarker = (p) => {
      const dx = p.x - cx,
        dy = p.y - cy,
        inside = Math.abs(dx) <= edgeHalfW && Math.abs(dy) <= edgeHalfH;
      if (inside)
        return {
          x: p.x,
          y: p.y,
          edge: false,
          angle: 0,
        };
      const sx = Math.abs(dx) > 1e-6 ? edgeHalfW / Math.abs(dx) : Infinity,
        sy = Math.abs(dy) > 1e-6 ? edgeHalfH / Math.abs(dy) : Infinity,
        k = Math.min(sx, sy);
      return {
        x: cx + dx * k,
        y: cy + dy * k,
        edge: true,
        angle: Math.atan2(dy, dx),
      };
    };
    const reconRemaining = reconRemainingMs(), reconActive = reconRemaining > 0;
    for (const rmt of actorsSystem.remotes.values()) {
      if (rmt.hp <= 0) continue;
      const friendly=rulesSystem.modeFriendly(rmt.team);
      const tagged=!friendly&&!replaysSystem.replayPlayback&&rmt.veil&&
        (rulesSystem.currentModeSpec().teamBased?rulesSystem.modeFriendly(rmt.veil.ownerTeam):rmt.veil.ownerId===identitySystem.clientId);
      const facing=tagged||(!friendly&&reconActive&&reconPulse.advanced);
      if (
        !matchSystem.matchState.minimapRevealAll &&
        !reconActive && !tagged && !friendly &&
        now >= rmt.revealedUntil
      )
        continue;
      const p = clampMinimapMarker(toMap(rmt.group.position.x, rmt.group.position.z)),
        humanTeammate = !rmt.bot && rulesSystem.modeFriendly(rmt.team),
        color = scoresSystem.minimapDotColor(rmt);
      if (p.edge && !facing && (friendly||!reconActive)) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.angle + Math.PI / 2);
        c.beginPath();
        c.moveTo(0, -4.8);
        c.lineTo(3.8, 3.4);
        c.lineTo(0, 2);
        c.lineTo(-3.8, 3.4);
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = rulesSystem.modeFriendly(rmt.team)
          ? humanTeammate
            ? '#d8ffe3'
            : '#fff'
          : 'rgba(255,255,255,.72)';
        c.lineWidth = 1;
        c.stroke();
        c.restore();
      } else if (facing||matchSystem.matchState.minimapDirectional) {
        const markerYaw = rmt.snapshots?.at(-1)?.yaw ?? rmt.group.rotation?.y ?? 0,
          markerRotation = headingUp ? playerSystem.yaw - markerYaw : -markerYaw;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(markerRotation);
        c.beginPath();
        c.moveTo(0, -5.2);
        c.lineTo(3.8, 4);
        c.lineTo(0, 2.7);
        c.lineTo(-3.8, 4);
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = rulesSystem.modeFriendly(rmt.team)
          ? humanTeammate
            ? '#d8ffe3'
            : '#fff'
          : 'rgba(255,255,255,.72)';
        c.lineWidth = 1;
        c.stroke();
        c.restore();
      } else {
        c.beginPath();
        c.arc(p.x, p.y, 3.3, 0, Math.PI * 2);
        c.fillStyle = color;
        c.fill();
        if (rulesSystem.modeFriendly(rmt.team)) {
          c.strokeStyle = humanTeammate ? '#d8ffe3' : '#fff';
          c.lineWidth = 1;
          c.stroke();
        }
      }
    }
    for (const zone of effectsSystem?.killstreakFx || []) {
      if (zone.type !== 'resupply' || zone.claimedLocally || zone.end <= matchSystem.serverNow() || !zone.root) continue;
      const center = toMap(zone.root.position.x, zone.root.position.z),
        point = clampMinimapMarker(center);
      c.save();
      c.beginPath();
      c.arc(center.x, center.y, zone.radius * ppm, 0, Math.PI * 2);
      c.fillStyle = 'rgba(107,255,167,.11)';
      c.fill();
      c.strokeStyle = 'rgba(117,255,175,.8)';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = '#152a22';
      c.fillRect(point.x - 5, point.y - 5, 10, 10);
      c.fillStyle = '#9bffbb';
      c.font = 'bold 9px system-ui';
      c.textAlign='center';c.textBaseline='middle';c.fillText('?',point.x,point.y);
      c.restore();
    }
    if (rulesSystem.currentGameMode() === 'moon') {
      const markers = [
        ...moonSystem.moonSupplyData.pickups.filter((item) => item.expiresAt > matchSystem.serverNow()),
        ...(moonSystem.moonSupplyData.flyby &&
        moonSystem.moonSupplyData.flyby.dropAt > matchSystem.serverNow()
          ? [
              {
                ...moonSystem.moonSupplyData.flyby,
                inbound: true,
              },
            ]
          : []),
      ];
      for (const supply of markers) {
        const point = clampMinimapMarker(toMap(supply.x, supply.z));
        c.save();
        c.translate(point.x, point.y);
        c.rotate(Math.PI / 4);
        c.fillStyle = supply.inbound ? '#f5d782' : supply.kind === 'heal' ? '#98efb4' : '#83c9ff';
        c.fillRect(-3.7, -3.7, 7.4, 7.4);
        c.strokeStyle = '#15212a';
        c.lineWidth = 1;
        c.strokeRect(-3.7, -3.7, 7.4, 7.4);
        c.restore();
      }
    }
    for (const marker of actorsSystem.teammateDeathMarkers) {
      const alpha = actorsSystem.teammateDeathMarkerAlpha(marker, now);
      if (alpha <= 0) continue;
      const role = relationshipFor({
        viewerTeam: sessionSystem.myTeam,
        actorTeam: marker.team,
        teamBased: rulesSystem.currentModeSpec().teamBased,
        self: false,
        bot: marker.bot,
      });
      if (role === RELATIONSHIP.ENEMY) continue;
      const p = clampMinimapMarker(toMap(marker.x, marker.z));
      drawMinimapDeathSkull(c, p.x, p.y, relationshipColor(role), alpha, p.edge ? 0.82 : 1);
    }
    c.save();
    c.translate(cx, cy);
    if (!headingUp) c.rotate(-playerSystem.yaw);
    c.beginPath();
    c.moveTo(0, -6.5);
    c.lineTo(4.8, 5.2);
    c.lineTo(0, 3.2);
    c.lineTo(-4.8, 5.2);
    c.closePath();
    c.fillStyle = sessionSystem.selfColor;
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
    const vignette = c.createRadialGradient(cx, cy, Math.min(iw, ih) * 0.28, cx, cy, Math.min(iw, ih) * 0.72);
    vignette.addColorStop(0, 'rgba(5,9,12,0)');
    vignette.addColorStop(0.68, 'rgba(5,9,12,0)');
    vignette.addColorStop(0.88, 'rgba(5,9,12,.18)');
    vignette.addColorStop(1, 'rgba(5,9,12,.72)');
    c.fillStyle = vignette;
    c.fillRect(ix, iy, iw, ih);
    const topFade = c.createLinearGradient(0, iy, 0, iy + 22);
    topFade.addColorStop(0, 'rgba(5,9,12,.58)');
    topFade.addColorStop(1, 'rgba(5,9,12,0)');
    c.fillStyle = topFade;
    c.fillRect(ix, iy, iw, 22);
    const cardinalRadius = Math.max(10, Math.min(iw, ih) * 0.5 - 10),
      cards = [
        ['N', 0, -1],
        ['E', 1, 0],
        ['S', 0, 1],
        ['W', -1, 0],
      ];
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '1000 9px system-ui';
    c.fillStyle = 'rgba(255,255,255,.82)';
    for (const [label, dx, dz] of cards) {
      const sx = headingUp ? dx * cosR - dz * sinR : dx,
        sy = headingUp ? dx * sinR + dz * cosR : dz;
      c.fillText(label, cx + sx * cardinalRadius, cy + sy * cardinalRadius);
    }
    c.restore();
    c.save();
    c.strokeStyle = reconActive ? '#74e8f6' : 'rgba(255,255,255,.48)';
    c.lineWidth = reconActive ? 1.5 : 1;
    c.beginPath();
    c.roundRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1, 7);
    c.stroke();
    if (reconActive) {
      const scan=(matchSystem.serverNow()-reconPulse.received)/1200;
      if(!avatarsSystem?.reduceMotion?.matches){
        const radius=Math.min(iw,ih)*.46*Math.min(1,reconRemaining/950),angle=scan*1.75;
        c.save();c.strokeStyle='#6ffff0';c.globalAlpha=.66;
        for(let i=0;i<2;i++){c.beginPath();c.arc(cx,iy+ih/2,radius,angle+i*Math.PI,angle+.75+i*Math.PI);c.stroke();}
        c.restore();
      }
      if(scan>=0&&scan<1&&!avatarsSystem?.reduceMotion?.matches){
        c.save();c.strokeStyle='#6ffff0';c.globalAlpha=1-scan;c.beginPath();
        c.arc(cx,iy+ih/2,Math.min(iw,ih)*.48*scan,0,2*Math.PI);c.stroke();c.restore();
      }
      const width=Math.min(104,iw-4);
      drawStreakMeter(c,cx+width/2,iy+ih-19,reconPulse.advanced?'ADV UAV':'UAV',reconRemaining,null,width,reconPulse.advanced?'#e0ff82':'#a5f5ff');
    }
    c.restore();
  }
  function drawKillFeed(c, r, now) {
    while (
      feedbackSystem.killFeed.length &&
      feedbackSystem.killFeed[feedbackSystem.killFeed.length - 1].until < now
    )
      feedbackSystem.killFeed.pop();
    c.save();
    c.beginPath();
    c.rect(r.x, r.y, r.w, r.h);
    c.clip();
    let y = r.y;
    for (const item of feedbackSystem.killFeed) {
      const h = 23,
        localKill =
          item.attacker.id === identitySystem.clientId && item.victim.id !== identitySystem.clientId,
        localDeath = item.victim.id === identitySystem.clientId,
        weapon = `${
          WEAPON_SPECS[item.weapon]?.short ||
          EQUIPMENT_SPECS[item.weapon]?.short ||
          KILLSTREAK_SPECS[item.weapon]?.short ||
          {
            claw: 'CLAW',
            frost: 'FROST',
          }[item.weapon] ||
          'PST'
        }${item.headshot ? ' ◆' : ''}`;
      if (y + h > r.y + r.h) break;
      const fill = localKill ? 'rgba(30,42,20,.91)' : localDeath ? 'rgba(53,12,18,.91)' : 'rgba(9,11,13,.76)',
        line = localKill
          ? 'rgba(215,255,88,.34)'
          : localDeath
            ? 'rgba(255,82,101,.34)'
            : 'rgba(255,255,255,.09)';
      reticleSystem.roundRect(c, r.x, y, r.w, h, 6, fill, line);
      const actorColor = (p) =>
          relationshipColor(
            relationshipFor({
              self: identitySystem.samePlayerId(p.id, identitySystem.clientId),
              bot: p.bot || actorsSystem.remotes.get(p.id)?.bot,
              viewerTeam: sessionSystem.myTeam,
              actorTeam: p.team,
              teamBased: rulesSystem.currentModeSpec().teamBased,
            }),
          ),
        attackerColor = actorColor(item.attacker),
        victimColor = actorColor(item.victim);
      c.fillStyle = localKill ? tuningSystem.HUD_ACCENT : localDeath ? '#ff5367' : attackerColor;
      c.fillRect(r.x, y, 3, h);
      const innerW = Math.max(40, r.w - 17),
        weaponBudget = Math.min(66, innerW * 0.3),
        nameBudget = Math.max(28, (innerW - weaponBudget - 8) / 2);
      c.font = `${localKill || localDeath ? '1000' : '900'} 11px system-ui`;
      c.textAlign = 'left';
      c.fillStyle = attackerColor;
      const attacker = chatSystem.clipHudText(c, item.attacker.name || 'Player', nameBudget);
      c.fillText(attacker, r.x + 9, y + h / 2);
      const aw = c.measureText(attacker).width;
      c.fillStyle = item.headshot ? '#ffd36d' : '#89959e';
      c.font = '900 9px system-ui';
      const weaponText = chatSystem.clipHudText(c, weapon, weaponBudget);
      c.fillText(` ${weaponText} `, r.x + 11 + aw, y + h / 2);
      const ww = c.measureText(` ${weaponText} `).width;
      c.fillStyle = victimColor;
      c.font = `${localDeath ? '1000' : '900'} 11px system-ui`;
      const victimX = r.x + 13 + aw + ww,
        victim = chatSystem.clipHudText(
          c,
          item.victim.name || 'Player',
          Math.max(24, r.x + r.w - 7 - victimX),
        );
      c.fillText(victim, victimX, y + h / 2);
      y += h + 4;
    }
    c.restore();
  }
  Object.assign(minimapSystem, {
    minimapWorldLimit,
    getMinimapStatic,
    renderLobbyMapPreview,
    drawMiniMap,
    drawKillFeed,
    setReconPulse,
    reconRemainingMs,
    advancedUav:()=>!!(reconEligible(reconPulse)&&reconPulse.advanced&&!replaysSystem.replayPlayback),
  });
}
