import * as world from './world-geometry-depot.js?v=3.0.1';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=3.0.1';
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
