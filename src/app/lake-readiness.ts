export function createLakeReadiness() {
    const overlay = document.querySelector<HTMLElement>('#lake-loading')!;
    const label = document.querySelector<HTMLElement>('#lake-loading-label')!;
    const pending = new Map<Promise<unknown>, string>();
    let ready = false;
    let readyCallback: (() => void) | undefined;

    return {
        get ready() { return ready; },
        waitFor(assets: Promise<unknown> | undefined, message: string) {
            if (!assets || pending.has(assets)) return;
            pending.set(assets, message);
            ready = false;
            overlay.hidden = false;
            label.textContent = message;
            const settle = () => {
                pending.delete(assets);
                label.textContent = pending.values().next().value ?? '正在绘制湖面…';
            };
            void assets.then(settle, settle);
        },
        whenReady(callback: () => void) {
            if (ready) callback();
            else readyCallback = callback;
        },
        discardCallback() { readyCallback = undefined; },
        afterDraw(running: boolean) {
            if (ready || pending.size > 0) return false;
            ready = true;
            overlay.hidden = true;
            const callback = readyCallback;
            readyCallback = undefined;
            if (running) callback?.();
            return true;
        },
    };
}
