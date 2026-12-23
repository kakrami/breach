import * as world from './world-geometry-depot.js?v=4.14.48';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.48';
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
