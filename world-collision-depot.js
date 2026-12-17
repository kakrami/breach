import * as world from './world-geometry-depot.js?v=4.1.3';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.1.3';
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
