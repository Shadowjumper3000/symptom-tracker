import { webcrypto } from "node:crypto";
// Node 18 has no global `crypto`; Node 20+ (CI, Docker) does.
globalThis.crypto ??= webcrypto as Crypto;
