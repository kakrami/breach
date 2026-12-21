import * as world from './world-geometry-yard.js?v=4.10.1';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.10.1';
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
