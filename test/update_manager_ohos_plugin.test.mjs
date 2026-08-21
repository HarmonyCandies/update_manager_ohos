import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  awaitCompleted,
  checkUpdate,
  createMethodResult,
  showUpdateDialog,
} from './update_manager_ohos_plugin_logic.mjs';

const LATER_VERSION_EXIST = 1;
const SHOW_DIALOG_SUCCESS = 0;

function storeKit(overrides = {}) {
  return {
    UpdateAvailableCode: { LATER_VERSION_EXIST },
    ShowUpdateResultCode: { SHOW_DIALOG_SUCCESS },
    async checkAppUpdate() {
      return { updateAvailable: LATER_VERSION_EXIST };
    },
    async showUpdateDialog() {
      return SHOW_DIALOG_SUCCESS;
    },
    ...overrides,
  };
}

test('checkUpdate with null context completes MethodResult with error and does not hang', async () => {
  const result = createMethodResult();
  await awaitCompleted(checkUpdate(null, storeKit(), result));
  assert.equal(result.completed, true);
  assert.equal(result.outcome.kind, 'error');
  assert.equal(result.outcome.code, 'NO_ABILITY_CONTEXT');
});

test('showUpdateDialog with null context completes MethodResult with error and does not hang', async () => {
  const result = createMethodResult();
  await awaitCompleted(showUpdateDialog(null, storeKit(), result));
  assert.equal(result.completed, true);
  assert.equal(result.outcome.kind, 'error');
  assert.equal(result.outcome.code, 'NO_ABILITY_CONTEXT');
});

test('checkUpdate StoreKit reject completes MethodResult with error and does not hang', async () => {
  const result = createMethodResult();
  const updateManager = storeKit({
    async checkAppUpdate() {
      const err = new Error('SA connect error');
      err.code = 1009400001;
      throw err;
    },
  });
  await awaitCompleted(checkUpdate({ ability: true }, updateManager, result));
  assert.equal(result.completed, true);
  assert.equal(result.outcome.kind, 'error');
  assert.equal(result.outcome.code, '1009400001');
  assert.equal(result.outcome.message, 'SA connect error');
});

test('showUpdateDialog StoreKit reject completes MethodResult with error and does not hang', async () => {
  const result = createMethodResult();
  const updateManager = storeKit({
    async showUpdateDialog() {
      throw new Error('network error');
    },
  });
  await awaitCompleted(showUpdateDialog({ ability: true }, updateManager, result));
  assert.equal(result.completed, true);
  assert.equal(result.outcome.kind, 'error');
  assert.equal(result.outcome.code, 'SHOW_UPDATE_DIALOG_FAILED');
  assert.equal(result.outcome.message, 'network error');
});

test('checkUpdate happy path still returns a boolean via result.success', async () => {
  const result = createMethodResult();
  await awaitCompleted(checkUpdate({ ability: true }, storeKit(), result));
  assert.equal(result.outcome.kind, 'success');
  assert.equal(result.outcome.value, true);
});

test('showUpdateDialog happy path still returns a boolean via result.success', async () => {
  const result = createMethodResult();
  await awaitCompleted(showUpdateDialog({ ability: true }, storeKit(), result));
  assert.equal(result.outcome.kind, 'success');
  assert.equal(result.outcome.value, true);
});

test('ETS plugin guards null context and StoreKit failures before completing MethodResult', () => {
  const etsPath = join(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    'ohos/src/main/ets/components/plugin/UpdateManagerOhosPlugin.ets',
  );
  const src = readFileSync(etsPath, 'utf8');
  assert.match(src, /this\.context\s*==\s*null/);
  assert.match(src, /result\.error\(/);
  assert.match(src, /try\s*\{[\s\S]*checkAppUpdate/);
  assert.match(src, /try\s*\{[\s\S]*showUpdateDialog/);
  assert.match(src, /catch\s*\(/);
  assert.match(src, /result\.success\(hasUpdate\)/);
  assert.match(src, /result\.success\(didShow\)/);
});
