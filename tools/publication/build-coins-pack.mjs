#!/usr/bin/env node
/**
 * Builds the merp-rmu-coins LevelDB pack from source/coins/*.json.
 * Needs @foundryvtt/foundryvtt-cli: npm install --no-save --no-package-lock @foundryvtt/foundryvtt-cli@3.0.4
 */
import { compilePack } from '@foundryvtt/foundryvtt-cli';
import { rmSync } from 'node:fs';

rmSync('packs/merp-rmu-coins', { recursive: true, force: true });
await compilePack('source/coins', 'packs/merp-rmu-coins', { log: true });
