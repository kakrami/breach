import * as world from './world-geometry-depot.js?v=2.37.5';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=2.37.5';
export const {worldFootingHeight,recoverBoxOverlap,worldBlockerAt,worldBlockedAt,worldMoveBlockedAt,worldHeightExpansionBlockedAt,findTraversalCandidate,collisionDebugStats}=createAuthoredWorldCollision(world);
