import * as world from './world-geometry-rig.js?v=4.1.2';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.1.2';
export const {
  worldFootingHeight,
  recoverBoxOverlap,
  worldBlockerAt,
  worldBlockedAt,
  worldMoveBlockedAt,
  worldHeightExpansionBlockedAt,
  findTraversalCandidate,
  collisionDebugStats,
} = createAuthoredWorldCollision(world);
