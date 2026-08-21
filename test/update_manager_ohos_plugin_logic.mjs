/**
 * Host-runnable port of UpdateManagerOhosPlugin checkUpdate / showUpdateDialog.
 * Inject context and StoreKit so Node can exercise MethodResult completion.
 */

export async function checkUpdate(context, updateManager, result) {
  if (!requireContext(context, result)) {
    return;
  }
  try {
    const checkResult = await updateManager.checkAppUpdate(context);
    const hasUpdate =
      checkResult.updateAvailable == updateManager.UpdateAvailableCode.LATER_VERSION_EXIST;
    result.success(hasUpdate);
  } catch (e) {
    completeError(result, 'CHECK_UPDATE_FAILED', e);
  }
}

export async function showUpdateDialog(context, updateManager, result) {
  if (!requireContext(context, result)) {
    return;
  }
  try {
    const showResult = await updateManager.showUpdateDialog(context);
    const didShow = showResult == updateManager.ShowUpdateResultCode.SHOW_DIALOG_SUCCESS;
    result.success(didShow);
  } catch (e) {
    completeError(result, 'SHOW_UPDATE_DIALOG_FAILED', e);
  }
}

function requireContext(context, result) {
  if (context == null) {
    result.error('NO_ABILITY_CONTEXT', 'UIAbilityContext is unavailable', null);
    return false;
  }
  return true;
}

function completeError(result, fallbackCode, e) {
  const code = e != null && e.code != null ? `${e.code}` : fallbackCode;
  const message = e != null && e.message != null ? `${e.message}` : `${e}`;
  result.error(code, message, null);
}

export function createMethodResult() {
  let completed = false;
  const outcome = { kind: null, value: undefined, code: undefined, message: undefined, details: undefined };

  const complete = (kind, extra) => {
    if (completed) {
      throw new Error('MethodResult completed more than once');
    }
    completed = true;
    outcome.kind = kind;
    Object.assign(outcome, extra);
  };

  return {
    success(value) {
      complete('success', { value });
    },
    error(code, message, details) {
      complete('error', { code, message, details });
    },
    notImplemented() {
      complete('notImplemented', {});
    },
    get completed() {
      return completed;
    },
    get outcome() {
      return outcome;
    },
  };
}

export async function awaitCompleted(work, timeoutMs = 1000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('MethodResult hung: did not complete')), timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve(work), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
