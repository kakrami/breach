import * as world from './world-geometry-depot.js?v=4.14.133';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.133';
export const {
  worldFootingHeight,
  resolveCeilingCollision,
  recoverBoxOverlap,
  worldBlockerAt,
  slideAlongContact,
  worldBlockedAt,
  worldMoveBlockedAt,
  worldHeightExpansionBlockedAt,
  findTraversalCandidate,
  collisionDebugStats,
} = createAuthoredWorldCollision(world);
