import * as world from './world-geometry-moon.js?v=4.14.25';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.25';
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
