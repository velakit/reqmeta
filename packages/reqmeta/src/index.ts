// Public entry point. Only intentional, stable exports belong here (DECISIONS 028).

export type * from './domain/types.js';
export type {
  Rotation,
  VisitorIdConfig,
  VisitorIdGenerator,
  VisitorIdInput,
  VisitorSignal,
} from './app/visitor-id.js';
export { createVisitorId } from './app/visitor-id.js';
