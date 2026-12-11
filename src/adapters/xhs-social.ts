/**
 * Xiaohongshu MiniTool Share (9.53+) and Leaderboard (9.51+, beta) adapter.
 * Implements strict client-version checks, 35s rank caching (150 QPS safety),
 * finite backoff on errCode 2002 (cache warming), and automatic entry hiding
 * on errCode 1005 / 10003 (unauthorized / container allowlist).
 */

import {
    getXhsMiniTool,
    isClientVersionAtLeast,
    resolveBuildVersion,
    resolveXhsTempImagePath,
    type ShareActionResult,
    type XhsMyRankResult,
    type XhsRankEntry,
} from './xhs-bridge';

export const BOARD_SKIPS = 1;
export const BOARD_DISTANCE = 2;

export type RankBoardId = 1 | 2;
export type RankPeriod = 'day' | 'week' | 'month' | 'all';

export interface LeaderboardSnapshot {
    status: 'ok' | 'unavailable' | 'error';
    entries: XhsRankEntry[];
    mine: XhsMyRankResult | null;
    message?: string;
}

const RANK_MIN_CLIENT_VERSION = 9510;
const SHARE_MIN_CLIENT_VERSION = 9530;
const RANK_CACHE_TTL_MS = 35_000;
const SCORE_LIMIT = 1_000_000;
const WARMING_BACKOFF_MS = [500, 1000, 2000];

interface CachedBoard {
    fetchedAt: number;
    entries: XhsRankEntry[];
    mine: XhsMyRankResult | null;
}

const rankCache = new Map<string, CachedBoard>();
const availabilityListeners = new Set<(available: boolean) => void>();

let shareInFlight = false;
let rankDisabled = false;
let resolvedVersion = 0;

function extractErrCode(error: unknown): number | undefined {
    if (!error || typeof error !== 'object') return undefined;
    const code = (error as { errCode?: unknown }).errCode;
    return typeof code === 'number' && Number.isFinite(code) ? code : undefined;
}

function isUnavailableCode(code: number | undefined): boolean {
    return code === 1005 || code === 10003;
}

function markRankDisabled() {
    if (rankDisabled) return;
    rankDisabled = true;
    for (const listener of availabilityListeners) {
        try {
            listener(false);
        } catch {
            // ignore listener failure
        }
    }
}

export function onLeaderboardAvailabilityChange(listener: (available: boolean) => void): () => void {
    availabilityListeners.add(listener);
    return () => availabilityListeners.delete(listener);
}

export async function initXhsSocialCapabilities(): Promise<{ share: boolean; leaderboard: boolean }> {
    resolvedVersion = await resolveBuildVersion();
    return {
        share: hasXhsShare(),
        leaderboard: hasXhsLeaderboard(),
    };
}

export function hasXhsShare(): boolean {
    const api = getXhsMiniTool();
    if (!api || typeof api.share !== 'function') return false;
    return isClientVersionAtLeast(resolvedVersion, SHARE_MIN_CLIENT_VERSION);
}

export function hasXhsLeaderboard(): boolean {
    if (rankDisabled) return false;
    const api = getXhsMiniTool();
    if (
        !api ||
        typeof api.submitScore !== 'function' ||
        typeof api.getRankList !== 'function' ||
        typeof api.getMyRank !== 'function'
    ) {
        return false;
    }
    return isClientVersionAtLeast(resolvedVersion, RANK_MIN_CLIENT_VERSION);
}

function mapShareError(error: unknown): string {
    const code = extractErrCode(error);
    if (code === 15503) return '今日分享次数已达上限（10 次），明天再来吧';
    if (code === 15502) return '当前环境暂不支持分享面板（仅真机全屏可用）';
    if (code === 15501) return '图片准备失败，可先存相册后分享';
    return '暂未能拉起分享，可先存相册或发笔记';
}

export async function shareMiniToolCard(): Promise<ShareActionResult> {
    if (!hasXhsShare()) {
        return { ok: false, message: '请在支持分享功能的小红书 App 全屏打开' };
    }
    if (shareInFlight) return { ok: false, message: '正在打开分享面板…' };
    const api = getXhsMiniTool()!;
    shareInFlight = true;
    try {
        await api.share!({ type: 'card' });
        return { ok: true, message: '已打开分享面板' };
    } catch (error) {
        return { ok: false, message: mapShareError(error) };
    } finally {
        shareInFlight = false;
    }
}

export async function sharePosterImage(dataUrl: string): Promise<ShareActionResult> {
    if (!hasXhsShare()) {
        return { ok: false, message: '当前客户端版本暂不支持直接分享图片' };
    }
    if (shareInFlight) return { ok: false, message: '正在打开分享面板…' };
    const api = getXhsMiniTool()!;
    shareInFlight = true;
    try {
        const resource = await resolveXhsTempImagePath(dataUrl);
        await api.share!({ type: 'image', image_resource: resource });
        return { ok: true, message: '已打开好友分享面板' };
    } catch (error) {
        return { ok: false, message: mapShareError(error) };
    } finally {
        shareInFlight = false;
    }
}

function clampScore(value: number): number | null {
    if (!Number.isFinite(value)) return null;
    if (Math.abs(value) > SCORE_LIMIT) return Math.sign(value) * SCORE_LIMIT;
    return value;
}

/** Submit a completed throw's skip count (board 1) and distance in meters (board 2). */
export async function submitThrowScores(skips: number, distance: number): Promise<boolean> {
    if (!hasXhsLeaderboard()) return false;
    const api = getXhsMiniTool()!;
    const tasks: Array<Promise<unknown>> = [];

    const skipScore = clampScore(Math.round(skips));
    if (skipScore !== null && skipScore >= 1) {
        tasks.push(api.submitScore!({ board: BOARD_SKIPS, score: skipScore }));
    }
    const distScore = clampScore(Math.round(distance * 10) / 10);
    if (distScore !== null && distScore >= 0.5) {
        tasks.push(api.submitScore!({ board: BOARD_DISTANCE, score: distScore }));
    }
    if (tasks.length === 0) return false;

    try {
        await Promise.all(tasks);
        rankCache.clear();
        return true;
    } catch (error) {
        if (isUnavailableCode(extractErrCode(error))) {
            markRankDisabled();
        }
        return false;
    }
}

function waitMs(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export async function fetchLeaderboard(
    board: RankBoardId,
    period: RankPeriod,
    forceRefresh = false,
): Promise<LeaderboardSnapshot> {
    if (!hasXhsLeaderboard()) {
        return { status: 'unavailable', entries: [], mine: null, message: '当前环境暂未开放排行榜' };
    }
    const key = `${board}:${period}`;
    const now = Date.now();
    const cached = rankCache.get(key);
    if (!forceRefresh && cached && now - cached.fetchedAt < RANK_CACHE_TTL_MS) {
        return { status: 'ok', entries: cached.entries, mine: cached.mine };
    }

    const api = getXhsMiniTool()!;
    for (let attempt = 0; attempt <= WARMING_BACKOFF_MS.length; attempt++) {
        try {
            const [listRes, myRes] = await Promise.all([
                api.getRankList!({ board, period }),
                api.getMyRank!({ board, period }),
            ]);
            const entries = Array.isArray(listRes?.data)
                ? listRes.data.map(item => ({
                    rank: item.rank,
                    score: item.score,
                    nickname: item.nickname || null,
                }))
                : [];
            const mine = myRes && typeof myRes.status === 'string' ? myRes : null;
            rankCache.set(key, { fetchedAt: Date.now(), entries, mine });
            return { status: 'ok', entries, mine };
        } catch (error) {
            const code = extractErrCode(error);
            if (isUnavailableCode(code)) {
                markRankDisabled();
                return { status: 'unavailable', entries: [], mine: null, message: '排行榜未授权或暂未开放' };
            }
            if (code === 2002 && attempt < WARMING_BACKOFF_MS.length) {
                await waitMs(WARMING_BACKOFF_MS[attempt]);
                continue;
            }
            if (code === 2009) {
                return { status: 'error', entries: [], mine: null, message: '刷新太快啦，稍等片刻再试' };
            }
            return { status: 'error', entries: [], mine: null, message: '榜单加载失败，请稍后重试' };
        }
    }
    return { status: 'error', entries: [], mine: null, message: '榜单正在准备中，请稍后重试' };
}

export function resetXhsSocialForTest(): void {
    rankCache.clear();
    availabilityListeners.clear();
    shareInFlight = false;
    rankDisabled = false;
    resolvedVersion = 0;
}
