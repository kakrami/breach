import * as world from './world-geometry-depot.js?v=3.0.2';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=3.0.2';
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
