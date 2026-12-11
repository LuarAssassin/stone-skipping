/**
 * Safe bridge to Xiaohongshu MiniTool container (`window.xhs.miniTool`).
 * Follows the official MiniTool JS API contract (postNote mediaInfo, writeTempFile,
 * version-gated Storage, getWindowInfo capsule avoidance, setKeepScreenOn).
 * Never imports external scripts and never invokes deprecated `followAuthor`.
 */

import { isXhsMinitool } from './runtime-profile';

interface XhsTempFileResult {
    filePath?: string;
    tempFilePath?: string;
}

interface XhsStorageResult {
    data?: unknown;
    value?: unknown;
}

interface XhsLaunchOptions {
    miniToolEnv?: {
        buildVersion?: number | string;
        userDataPath?: string;
    };
}

interface XhsRect {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    width?: number;
    height?: number;
}

interface XhsWindowInfo {
    windowWidth?: number;
    windowHeight?: number;
    safeArea?: XhsRect;
    menuButtons?: {
        capsule?: XhsRect | null;
    };
}

interface XhsPostNoteOptions {
    title?: string;
    content?: string;
    pageType?: 'photo_publish' | 'video_publish' | 'slides_edit';
    mediaInfo: {
        image_resources?: Array<{ url: string }>;
    };
}

export interface XhsRankEntry {
    rank: number;
    score: number;
    nickname: string | null;
}

export type XhsMyRankStatus = 'EXACT' | 'OVER_LIMIT' | 'NO_SCORE' | 'NOT_PARTICIPATING';

export interface XhsMyRankResult {
    status: XhsMyRankStatus;
    rank: number | null;
    score: number | null;
}

export interface XhsMiniToolApi {
    getLaunchOptions?: () => Promise<XhsLaunchOptions>;
    getStorage?: (options: { key: string }) => Promise<XhsStorageResult>;
    setStorage?: (options: { key: string; data: string }) => Promise<unknown>;
    writeTempFile?: (options: { data: string }) => Promise<XhsTempFileResult>;
    saveImageToPhotosAlbum?: (options: { filePath: string }) => Promise<unknown>;
    postNote?: (options: XhsPostNoteOptions) => Promise<unknown>;
    getWindowInfo?: () => Promise<XhsWindowInfo>;
    setKeepScreenOn?: (options: { keepScreenOn: boolean }) => Promise<unknown>;
    share?: (options: { type: 'card' | 'image'; image_resource?: string }) => Promise<unknown>;
    submitScore?: (options: { board?: number; score: number }) => Promise<{ score?: number }>;
    getRankList?: (options: { board?: number; period?: 'all' | 'month' | 'week' | 'day' }) => Promise<{ data?: XhsRankEntry[] }>;
    getMyRank?: (options: { board?: number; period?: 'all' | 'month' | 'week' | 'day' }) => Promise<XhsMyRankResult>;
}

interface XhsGlobal {
    launchOptions?: XhsLaunchOptions;
    miniTool?: XhsMiniToolApi;
}

declare global {
    interface Window {
        xhs?: XhsGlobal;
    }
}

export interface ShareActionResult {
    ok: boolean;
    message: string;
}

const STORAGE_MIN_CLIENT_VERSION = 9460;
const WINDOW_INFO_MIN_CLIENT_VERSION = 9490;
const KEEP_SCREEN_ON_MIN_CLIENT_VERSION = 9550;

const memoryStore = new Map<string, string>();
let cachedBuildVersion: number | null = null;

export function getXhsMiniTool(): XhsMiniToolApi | undefined {
    if (typeof window === 'undefined') return undefined;
    return window.xhs?.miniTool;
}

function getMiniTool(): XhsMiniToolApi | undefined {
    return getXhsMiniTool();
}

export function getClientVersion(buildVersion: number | string | undefined): number {
    return Math.floor((Number(buildVersion) || 0) / 1000);
}

export function isClientVersionAtLeast(buildVersion: number, minVersion: number): boolean {
    if (buildVersion <= 0) return true;
    return getClientVersion(buildVersion) >= minVersion;
}

export async function resolveBuildVersion(): Promise<number> {
    if (cachedBuildVersion !== null) return cachedBuildVersion;
    if (typeof window === 'undefined') return 0;
    const syncVer = Number(window.xhs?.launchOptions?.miniToolEnv?.buildVersion) || 0;
    if (syncVer > 0) {
        cachedBuildVersion = syncVer;
        return syncVer;
    }
    const api = getMiniTool();
    if (api && typeof api.getLaunchOptions === 'function') {
        try {
            const opts = await api.getLaunchOptions();
            const asyncVer = Number(opts?.miniToolEnv?.buildVersion) || 0;
            cachedBuildVersion = asyncVer;
            return asyncVer;
        } catch {
            // Fall back to feature detection when launchOptions is unavailable.
        }
    }
    cachedBuildVersion = 0;
    return 0;
}

function hasNativeStorageSync(): boolean {
    const api = getMiniTool();
    if (!api || typeof api.setStorage !== 'function') return false;
    return cachedBuildVersion === null || isClientVersionAtLeast(cachedBuildVersion, STORAGE_MIN_CLIENT_VERSION);
}

export function hasXhsSaveAlbum(): boolean {
    const api = getMiniTool();
    return Boolean(api && typeof api.saveImageToPhotosAlbum === 'function');
}

export function hasXhsPostNote(): boolean {
    const api = getMiniTool();
    return Boolean(api && typeof api.postNote === 'function');
}

export function readStoredString(key: string): string | null {
    const cached = memoryStore.get(key);
    if (cached !== undefined) return cached;
    if (isXhsMinitool && hasNativeStorageSync()) return null;
    try {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
        return null;
    }
}

export function writeStoredString(key: string, value: string): void {
    memoryStore.set(key, value);
    const api = getMiniTool();
    if (api && typeof api.setStorage === 'function' && hasNativeStorageSync()) {
        void Promise.resolve(api.setStorage({ key, data: value })).catch(() => undefined);
        if (isXhsMinitool) return;
    }
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(key, value);
        }
    } catch {
        // Ignore restricted storage errors.
    }
}

export async function hydrateXhsStorage(keys: readonly string[]): Promise<boolean> {
    const api = getMiniTool();
    if (!api || typeof api.getStorage !== 'function') return false;
    const buildVersion = await resolveBuildVersion();
    if (!isClientVersionAtLeast(buildVersion, STORAGE_MIN_CLIENT_VERSION)) return false;

    let updated = false;
    await Promise.all(
        keys.map(async key => {
            try {
                const res = await api.getStorage!({ key });
                const raw = typeof res?.data === 'string'
                    ? res.data
                    : typeof res?.value === 'string'
                        ? res.value
                        : undefined;
                if (raw !== undefined) {
                    if (memoryStore.get(key) !== raw) updated = true;
                    memoryStore.set(key, raw);
                    return;
                }
            } catch {
                // Ignore missing storage keys.
            }
            // One-time migration from legacy browser storage into container Storage.
            try {
                const legacy = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
                if (legacy !== null) {
                    memoryStore.set(key, legacy);
                    updated = true;
                    if (typeof api.setStorage === 'function') {
                        void Promise.resolve(api.setStorage({ key, data: legacy })).catch(() => undefined);
                    }
                }
            } catch {
                // Ignore restricted legacy storage.
            }
        }),
    );
    return updated;
}

/** Query container window info to keep top-right HUD pills clear of the native capsule button. */
export async function syncXhsWindowInsets(): Promise<void> {
    if (typeof document === 'undefined') return;
    const api = getMiniTool();
    if (!api || typeof api.getWindowInfo !== 'function') return;
    const buildVersion = await resolveBuildVersion();
    if (!isClientVersionAtLeast(buildVersion, WINDOW_INFO_MIN_CLIENT_VERSION)) return;

    try {
        const info = await api.getWindowInfo();
        const rootStyle = document.documentElement.style;
        const capsule = info?.menuButtons?.capsule;
        if (capsule && typeof capsule.bottom === 'number' && capsule.bottom > 0) {
            rootStyle.setProperty('--xhs-capsule-bottom', `${Math.ceil(capsule.bottom + 10)}px`);
            if (typeof capsule.top === 'number' && capsule.top >= 0) {
                const capH = typeof capsule.height === 'number' && capsule.height > 0 ? capsule.height : 32;
                rootStyle.setProperty('--xhs-capsule-top', `${Math.ceil(capsule.top + Math.max(0, (capH - 22) * 0.5))}px`);
            }
        }
        const safeTop = info?.safeArea?.top;
        if (typeof safeTop === 'number' && safeTop > 0) {
            rootStyle.setProperty('--xhs-safe-top', `${Math.ceil(safeTop)}px`);
        }
        if (
            typeof info?.windowHeight === 'number' &&
            typeof info?.safeArea?.bottom === 'number' &&
            info.windowHeight >= info.safeArea.bottom
        ) {
            const safeBottom = Math.ceil(info.windowHeight - info.safeArea.bottom);
            rootStyle.setProperty('--xhs-safe-bottom', `${safeBottom}px`);
        }
    } catch {
        // Ignore on unsupported clients or simulators.
    }
}

export async function setXhsKeepScreenOn(keepScreenOn: boolean): Promise<void> {
    const api = getMiniTool();
    if (!api || typeof api.setKeepScreenOn !== 'function') return;
    const buildVersion = await resolveBuildVersion();
    if (!isClientVersionAtLeast(buildVersion, KEEP_SCREEN_ON_MIN_CLIENT_VERSION)) return;
    try {
        await api.setKeepScreenOn({ keepScreenOn: Boolean(keepScreenOn) });
    } catch {
        // Non-fatal enhancement on older clients.
    }
}

export async function resolveXhsTempImagePath(dataUrl: string): Promise<string> {
    const api = getMiniTool();
    if (!api) return dataUrl;
    return resolveTempImagePath(api, dataUrl);
}

async function resolveTempImagePath(api: XhsMiniToolApi, dataUrl: string): Promise<string> {
    if (typeof api.writeTempFile !== 'function') return dataUrl;
    try {
        const res = await api.writeTempFile({ data: dataUrl });
        return res?.filePath ?? res?.tempFilePath ?? dataUrl;
    } catch {
        return dataUrl;
    }
}

function triggerBrowserDownload(dataUrl: string, fileName: string): boolean {
    if (isXhsMinitool || typeof document === 'undefined') return false;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.setAttribute('download', fileName);
    document.body.append(link);
    link.click();
    link.remove();
    return true;
}

export async function savePosterToAlbum(dataUrl: string): Promise<ShareActionResult> {
    const api = getMiniTool();
    if (api && typeof api.saveImageToPhotosAlbum === 'function') {
        try {
            const filePath = await resolveTempImagePath(api, dataUrl);
            await api.saveImageToPhotosAlbum({ filePath });
            return { ok: true, message: '已保存到手机相册' };
        } catch {
            return { ok: false, message: '保存未完成，可直接长按上方战绩图保存' };
        }
    }
    if (!isXhsMinitool && triggerBrowserDownload(dataUrl, `掠水战绩-${Date.now()}.png`)) {
        return { ok: true, message: '已保存战绩图（也可长按图片保存）' };
    }
    return { ok: false, message: '请长按上方战绩图保存' };
}

export async function publishPosterNote(dataUrl: string, caption: string): Promise<ShareActionResult> {
    const api = getMiniTool();
    if (api && typeof api.postNote === 'function') {
        try {
            const filePath = await resolveTempImagePath(api, dataUrl);
            await api.postNote({
                title: '掠水 · 月下打水漂',
                content: caption,
                pageType: 'photo_publish',
                mediaInfo: {
                    image_resources: [{ url: filePath }],
                },
            });
            return { ok: true, message: '已唤起笔记发布' };
        } catch {
            return { ok: false, message: '暂未能唤起发布，可先存相册再发笔记' };
        }
    }
    return { ok: false, message: '请在小红书小工具内一键发笔记，或先存相册分享' };
}

export function resetXhsBridgeForTest(): void {
    memoryStore.clear();
    cachedBuildVersion = null;
}
