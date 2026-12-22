import * as world from './world-geometry-depot.js?v=4.14.15';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.15';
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
