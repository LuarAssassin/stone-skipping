import {
    BOARD_DISTANCE,
    BOARD_SKIPS,
    fetchLeaderboard,
    initXhsSocialCapabilities,
    onLeaderboardAvailabilityChange,
    shareMiniToolCard,
    submitThrowScores,
    type RankBoardId,
    type RankPeriod,
} from '../adapters/xhs-social';
import type { XhsMyRankResult, XhsRankEntry } from '../adapters/xhs-bridge';

const PERIODS: ReadonlyArray<{ id: RankPeriod; label: string }> = [
    { id: 'day', label: '日榜' },
    { id: 'week', label: '周榜' },
    { id: 'month', label: '月榜' },
    { id: 'all', label: '总榜' },
];

function formatScore(board: RankBoardId, score: number): string {
    return board === BOARD_SKIPS ? `${Math.round(score)} 跳` : `${score.toFixed(1)} m`;
}

function escapeHtml(raw: string): string {
    return raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderMyRank(board: RankBoardId, mine: XhsMyRankResult | null): string {
    if (!mine) return '<span class="lb-my-label">我的排名</span><span class="lb-my-val">暂无数据</span>';
    if (mine.status === 'EXACT' && typeof mine.rank === 'number' && typeof mine.score === 'number') {
        return `<span class="lb-my-label">我的排名 <strong>第 ${mine.rank} 名</strong></span><span class="lb-my-val">${formatScore(board, mine.score)}</span>`;
    }
    if (mine.status === 'OVER_LIMIT') {
        return '<span class="lb-my-label">我的排名 <strong>500+</strong></span><span class="lb-my-val">继续加油</span>';
    }
    return '<span class="lb-my-label">我的排名</span><span class="lb-my-val">本期暂未上榜</span>';
}

function renderRows(board: RankBoardId, entries: XhsRankEntry[]): string {
    if (entries.length === 0) {
        return '<div class="lb-state">本期榜单虚位以待，快来甩出第一投</div>';
    }
    return entries.map(entry => {
        const medal = entry.rank === 1 ? 'lb-rank-1'
            : entry.rank === 2 ? 'lb-rank-2'
                : entry.rank === 3 ? 'lb-rank-3' : '';
        const name = escapeHtml(entry.nickname || '匿名水漂手');
        return `<div class="lb-row ${medal}">
          <span class="lb-rank">${entry.rank}</span>
          <span class="lb-name">${name}</span>
          <span class="lb-score">${formatScore(board, entry.score)}</span>
        </div>`;
    }).join('');
}

export function mountLeaderboardModal() {
    const modal = document.createElement('div');
    modal.id = 'leaderboard-modal';
    modal.className = 'lb-modal';
    modal.hidden = true;
    modal.innerHTML = `
      <div class="lb-sheet" role="dialog" aria-modal="true" aria-label="湖畔风云榜">
        <div class="lb-head">
          <h2>湖畔风云榜</h2>
          <button id="lb-close-btn" class="lb-close" type="button" aria-label="关闭榜单">✕</button>
        </div>
        <div class="lb-board-tabs" role="tablist" aria-label="榜单类型">
          <button class="lb-board-tab active" data-board="1" type="button" role="tab" aria-selected="true">最多跳数</button>
          <button class="lb-board-tab" data-board="2" type="button" role="tab" aria-selected="false">最远距离</button>
        </div>
        <div class="lb-period-tabs" role="tablist" aria-label="榜单周期">
          ${PERIODS.map((p, i) => `<button class="lb-period-tab${i === 0 ? ' active' : ''}" data-period="${p.id}" type="button" role="tab" aria-selected="${i === 0}">${p.label}</button>`).join('')}
        </div>
        <div id="lb-list" class="lb-list" aria-live="polite">
          <div class="lb-state">正在拉取榜单…</div>
        </div>
        <div id="lb-my-bar" class="lb-my-bar"></div>
      </div>
    `;
    document.querySelector('#app')!.append(modal);

    const listEl = modal.querySelector<HTMLElement>('#lb-list')!;
    const myBarEl = modal.querySelector<HTMLElement>('#lb-my-bar')!;
    const closeBtn = modal.querySelector<HTMLButtonElement>('#lb-close-btn')!;
    const boardTabs = Array.from(modal.querySelectorAll<HTMLButtonElement>('.lb-board-tab'));
    const periodTabs = Array.from(modal.querySelectorAll<HTMLButtonElement>('.lb-period-tab'));

    let activeBoard: RankBoardId = BOARD_SKIPS;
    let activePeriod: RankPeriod = 'day';
    let requestToken = 0;

    function close() {
        modal.hidden = true;
        modal.classList.remove('open');
    }

    async function refresh(force = false) {
        const token = ++requestToken;
        listEl.innerHTML = '<div class="lb-state">正在拉取榜单…</div>';
        const res = await fetchLeaderboard(activeBoard, activePeriod, force);
        if (token !== requestToken) return;
        if (res.status === 'unavailable') {
            listEl.innerHTML = `<div class="lb-state">${escapeHtml(res.message || '排行榜暂未开放')}</div>`;
            myBarEl.innerHTML = '';
            return;
        }
        if (res.status === 'error') {
            listEl.innerHTML = `<div class="lb-state">${escapeHtml(res.message || '加载失败')}<br/><button id="lb-retry-btn" class="lb-retry" type="button">重新加载</button></div>`;
            myBarEl.innerHTML = '';
            const retryBtn = listEl.querySelector<HTMLButtonElement>('#lb-retry-btn');
            if (retryBtn) retryBtn.onclick = () => void refresh(true);
            return;
        }
        listEl.innerHTML = renderRows(activeBoard, res.entries);
        myBarEl.innerHTML = renderMyRank(activeBoard, res.mine);
    }

    for (const tab of boardTabs) {
        tab.onclick = () => {
            const next = Number(tab.dataset.board) === BOARD_DISTANCE ? BOARD_DISTANCE : BOARD_SKIPS;
            if (next === activeBoard) return;
            activeBoard = next;
            for (const btn of boardTabs) {
                const selected = Number(btn.dataset.board) === activeBoard;
                btn.classList.toggle('active', selected);
                btn.setAttribute('aria-selected', String(selected));
            }
            void refresh();
        };
    }

    for (const tab of periodTabs) {
        tab.onclick = () => {
            const next = (tab.dataset.period as RankPeriod) || 'day';
            if (next === activePeriod) return;
            activePeriod = next;
            for (const btn of periodTabs) {
                const selected = btn.dataset.period === activePeriod;
                btn.classList.toggle('active', selected);
                btn.setAttribute('aria-selected', String(selected));
            }
            void refresh();
        };
    }

    closeBtn.onclick = close;
    modal.onclick = event => {
        if (event.target === modal) close();
    };

    return {
        get isOpen() { return !modal.hidden; },
        close,
        open() {
            modal.hidden = false;
            modal.classList.add('open');
            void refresh();
        },
    };
}

/** Wire XHS native leaderboard modal + card share button with automatic capability gating. */
export function mountXhsSocial(onBeforeOpen: () => void) {
    const modal = mountLeaderboardModal();
    const lbBtn = document.querySelector<HTMLButtonElement>('#open-leaderboard');
    const shareBtn = document.querySelector<HTMLButtonElement>('#share-card-btn');
    const bestBadge = document.querySelector<HTMLElement>('#best-record');
    let lbEnabled = false;

    function syncLeaderboardVisibility(visible: boolean) {
        lbEnabled = visible;
        if (lbBtn) lbBtn.hidden = !visible;
        if (bestBadge) bestBadge.classList.toggle('lb-clickable', visible);
        if (!visible) modal.close();
    }

    function openBoard() {
        if (!lbEnabled) return;
        onBeforeOpen();
        modal.open();
    }

    if (lbBtn) lbBtn.onclick = openBoard;
    if (bestBadge) {
        bestBadge.addEventListener('click', () => {
            if (lbEnabled) openBoard();
        });
    }
    if (shareBtn) {
        shareBtn.onclick = async () => {
            shareBtn.disabled = true;
            await shareMiniToolCard();
            shareBtn.disabled = false;
        };
    }

    onLeaderboardAvailabilityChange(syncLeaderboardVisibility);
    void initXhsSocialCapabilities().then(caps => {
        syncLeaderboardVisibility(caps.leaderboard);
        if (shareBtn) shareBtn.hidden = !caps.share;
    });

    return {
        get isOpen() { return modal.isOpen; },
        close: modal.close,
        submitScore(skips: number, distance: number) {
            void submitThrowScores(skips, distance);
        },
    };
}
