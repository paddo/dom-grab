export interface DomGrabOptions {
    hue?: number;
    showCrosshair?: boolean;
    maxHtmlLength?: number;
    includeStyles?: boolean;
    keyHoldDuration?: number;
    onCopy?: (context: string) => void;
}
export interface DomGrabAPI {
    activate: () => void;
    deactivate: () => void;
    destroy: () => void;
}
export declare function init(userOptions?: DomGrabOptions): DomGrabAPI;
