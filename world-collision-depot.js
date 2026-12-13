import * as world from './world-geometry-depot.js?v=2.37.2';
import { createAuthoredWorldCollision } from './authored-world-collision.js?v=2.37.2';
export const {worldBlockerAt,worldBlockedAt,worldMoveBlockedAt,worldHeightExpansionBlockedAt,findTraversalCandidate,collisionDebugStats}=createAuthoredWorldCollision(world);
