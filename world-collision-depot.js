import * as world from './world-geometry-depot.js?v=4.14.24';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.24';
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
