// Public entry point. Only intentional, stable exports belong here (DECISIONS 028).

export type * from './domain/types.js';
export type {
  AnalyzeOptions,
  GeoHook,
  GeoPrecision,
  NetworkConfig,
  PrivacyPolicy,
  Reqmeta,
  ReqmetaConfig,
} from './app/reqmeta.js';
export type {
  Rotation,
  VisitorIdConfig,
  VisitorIdGenerator,
  VisitorIdInput,
  VisitorSignal,
} from './app/visitor-id.js';
export { createReqmeta } from './app/reqmeta.js';
export { createVisitorId } from './app/visitor-id.js';
