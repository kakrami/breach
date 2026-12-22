import * as world from './world-geometry-moon.js?v=4.14.13';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=4.14.13';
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
