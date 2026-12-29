import { createStatePackets } from './statePackets.js?v=4.14.125';
import { createEventsPackets } from './eventsPackets.js?v=4.14.125';
import { createLobbyPackets } from './lobbyPackets.js?v=4.14.125';
import { createInfectionPackets } from './infectionPackets.js?v=4.14.125';
import { mergeRoomResult } from '../match-results.js?v=4.14.125';

export function createMessageHandler(game) {
  const { scoresSystem, snapshotSystem, lifecycleSystem, infectionSystem, identitySystem } = game;
  const handlers = Object.assign(
    Object.create(null),
    createStatePackets(game),
    createEventsPackets(game),
    createLobbyPackets(game),
    createInfectionPackets(game),
  );
  return function handleMessage(m) {
    const handle = handlers[m?.t];
    if (!handle) return;
    if (['match', 'matchLobby', 'matchReset'].includes(m.t) && Object.hasOwn(m, 'lastResult'))
      scoresSystem.roomLastResult = mergeRoomResult(scoresSystem.roomLastResult, m.lastResult);
    if (lifecycleSystem.shell.connecting && snapshotSystem.updatePendingSnapshot(m)) return;
    if (m.self) infectionSystem.applyInfectionSelf(m.self);
    if (m.player && identitySystem.samePlayerId(m.player.id, identitySystem.clientId))
      infectionSystem.applyInfectionSelf(m.player);
    return handle(m);
  };
}
