import * as world from './world-geometry-depot.js?v=4.14.50';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.50';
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
