import {
  AbilityAware,
  AbilityPluginBinding,
  FlutterPlugin,
  FlutterPluginBinding,
  MethodCall,
  MethodCallHandler,
  MethodChannel,
  MethodResult,
} from '@ohos/flutter_ohos'
import { updateManager } from '@kit.StoreKit';
import { common } from '@kit.AbilityKit';
import { BusinessError } from '@ohos.base';

const MESSAGE_CHANNEL = "com.fluttercandies/update_manager_ohos";

export default class UpdateManagerOhosPlugin implements FlutterPlugin, MethodCallHandler, AbilityAware {
  private channel: MethodChannel | null = null;
  private context: common.UIAbilityContext | null = null;

  getUniqueClassName(): string {
    return "UpdateManagerOhosPlugin"
  }

  onAttachedToEngine(binding: FlutterPluginBinding): void {
    this.channel = new MethodChannel(binding.getBinaryMessenger(), MESSAGE_CHANNEL);
    this.channel.setMethodCallHandler(this)
  }

  onDetachedFromEngine(binding: FlutterPluginBinding): void {
    if (this.channel != null) {
      this.channel.setMethodCallHandler(null)
    }
  }

  onAttachedToAbility(binding: AbilityPluginBinding): void {
    this.context = binding.getAbility().context;
  }

  onDetachedFromAbility(): void {
    this.context = null;
  }

  onMethodCall(call: MethodCall, result: MethodResult): void {
    if (call.method == "checkUpdate") {
      this.checkUpdate(result)
    } else if (call.method == "showUpdateDialog") {
      this.showUpdateDialog(result)
    } else {
      result.notImplemented()
    }
  }

  async checkUpdate(result: MethodResult) {
    const context = this.requireContext(result);
    if (context == null) {
      return;
    }
    try {
      const checkResult = await updateManager.checkAppUpdate(context);
      const hasUpdate = checkResult.updateAvailable == updateManager.UpdateAvailableCode.LATER_VERSION_EXIST;
      result.success(hasUpdate);
    } catch (e) {
      this.completeError(result, "CHECK_UPDATE_FAILED", e);
    }
  }

  async showUpdateDialog(result: MethodResult) {
    const context = this.requireContext(result);
    if (context == null) {
      return;
    }
    try {
      const showResult = await updateManager.showUpdateDialog(context);
      const didShow = showResult == updateManager.ShowUpdateResultCode.SHOW_DIALOG_SUCCESS;
      result.success(didShow);
    } catch (e) {
      this.completeError(result, "SHOW_UPDATE_DIALOG_FAILED", e);
    }
  }

  private requireContext(result: MethodResult): common.UIAbilityContext | null {
    if (this.context == null) {
      result.error("NO_ABILITY_CONTEXT", "UIAbilityContext is unavailable", null);
      return null;
    }
    return this.context;
  }

  private completeError(result: MethodResult, fallbackCode: string, e: Object): void {
    const err = e as BusinessError;
    const code = (err != null && err.code != null) ? `${err.code}` : fallbackCode;
    const message = (err != null && err.message != null) ? `${err.message}` : `${e}`;
    result.error(code, message, null);
  }
}
