import {Dialog, openMobileSheetDialog} from "siyuan";
import type {MobileSheetOptions} from "siyuan";

type IDialogOptions = ConstructorParameters<typeof Dialog>[0];

/**
 * 宿主导出了原生抽屉接口（思源 3.9.0 起，siyuan-note/siyuan#21987）时返回真。
 * 旧版本的 `siyuan` 模块上没有这一项：调用前必须判空，直接调会在旧版本上报 `TypeError`。
 */
export const nativeSheetAvailable = () => typeof openMobileSheetDialog === "function";

/**
 * 建弹窗：`sheet` 为真且宿主有原生抽屉接口时，交给宿主画成移动端底部抽屉；否则退回普通 `Dialog`
 * （桌面端，或没导出接口的旧宿主）。抽屉里 `width` / `height` 不生效，抓手下拉即关闭，
 * 右上角不再有关闭图标；`.b3-dialog__action` 里的 `.b3-button` 由宿主换成触控尺寸的按钮栏。
 */
export const openDialog = (options: IDialogOptions, sheet: boolean, mobileSheet?: MobileSheetOptions): Dialog =>
    sheet && nativeSheetAvailable() ? openMobileSheetDialog({...options, mobileSheet}) : new Dialog(options);
