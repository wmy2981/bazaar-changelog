import {Dialog} from "siyuan";

/**
 * 宿主从思源 3.9.0 起导出的移动端底部抽屉接口（siyuan-note/siyuan#21987）。
 * npm 上的 `siyuan` 类型声明还没跟上，先在这里补；旧版本宿主没有这一项，调用前要判空。
 */
declare module "siyuan" {
    export type DialogCloseReason = "confirm" | "cancel" | "scrim" | "drag" | "back" | "escape" | "programmatic";

    export interface MobileSheetOptions {
        /** 初次打开时展开至可用高度；默认按内容布局，不超过宿主给抽屉留的上限。 */
        initiallyExpanded?: boolean;
        /** 仅在移动端抽屉关闭前调用；返回 false 时保留抽屉。 */
        beforeClose?: (reason: DialogCloseReason) => boolean | Promise<boolean>;
    }

    /** 移动端打开底部抽屉，桌面端按同一份配置打开普通对话框。 */
    export function openMobileSheetDialog(
        options: ConstructorParameters<typeof Dialog>[0] & {mobileSheet?: MobileSheetOptions},
    ): Dialog;
}

declare global {
    interface Window {
        /** 思源前端自带的 DOMPurify，集市 README 与弹窗都用它消毒。 */
        DOMPurify: {
            sanitize: (html: string, options?: Record<string, unknown>) => string;
        };
    }
}

export {};
