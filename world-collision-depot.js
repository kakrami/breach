import * as world from './world-geometry-depot.js?v=4.14.57';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.57';
export const {
  worldFootingHeight,
  resolveCeilingCollision,
  recoverBoxOverlap,
  worldBlockerAt,
  worldBlockedAt,
  worldMoveBlockedAt,
  worldHeightExpansionBlockedAt,
  findTraversalCandidate,
  collisionDebugStats,
} = createAuthoredWorldCollision(world);
