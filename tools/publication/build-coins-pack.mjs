#!/usr/bin/env node
/** Generate Bob's six native RMU coin Items in a disposable offline checkout. */
import assert from 'node:assert/strict';
import {compilePack} from '@foundryvtt/foundryvtt-cli';
import {rmSync} from 'node:fs';
assert.ok(process.env.CI==='true' && process.env.MERPUI_OFFLINE_PACK_COMPACTION==='1',
 'Coin pack build is restricted to an offline CI checkout');
const dest='packs/merp-rmu-coins';
rmSync(dest,{recursive:true,force:true});
await compilePack('source/coins',dest,{log:true});
