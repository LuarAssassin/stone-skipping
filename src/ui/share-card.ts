import { isXhsMinitool } from '../adapters/runtime-profile';
import {
    hasXhsPostNote,
    publishPosterNote,
    savePosterToAlbum,
} from '../adapters/xhs-bridge';
import { hasXhsShare, sharePosterImage } from '../adapters/xhs-social';

export interface ShareCardPayload {
    skips: number;
    distance: number;
    isNewBest: boolean;
    stoneName: string;
    themeName: string;
    weatherName: string;
    frameDataUrl: string;
}

function rankTitle(skips: number): string {
    if (skips >= 15) return '御水宗师';
    if (skips >= 8) return '水上轻功';
    if (skips >= 4) return '踏波连跃';
    if (skips >= 1) return '微澜轻掠';
    return '静水初试';
}

function poeticNote(skips: number, distance: number, themeName: string, weatherName: string): string {
    const tag = isXhsMinitool ? '#掠水 #打水漂 #小红书小工具' : '#掠水 #打水漂';
    if (skips >= 8) {
        return `在《掠水》${themeName}·${weatherName}甩出 ${skips} 跳（${distance.toFixed(1)} m）！手感太上头了 ${tag}`;
    }
    if (skips >= 1) {
        return `在《掠水》${themeName}·${weatherName}打出 ${skips} 跳（${distance.toFixed(1)} m），你能超过我吗？${tag}`;
    }
    return `在《掠水》${themeName}·${weatherName}听雨打水漂，解压又上头 ${tag}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('无法读取湖面截图'));
        img.src = src;
    });
}

function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

export async function renderSharePoster(payload: ShareCardPayload): Promise<string> {
    const W = 750;
    const H = 1000;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前设备不支持生成战绩海报');

    // Deep night-lake fallback backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0c1528');
    bgGrad.addColorStop(0.55, '#13223b');
    bgGrad.addColorStop(1, '#09101e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Aspect-fill live WebGL lake capture
    try {
        const img = await loadImage(payload.frameDataUrl);
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
            const drawW = img.naturalWidth * scale;
            const drawH = img.naturalHeight * scale;
            const dx = (W - drawW) * 0.5;
            const dy = (H - drawH) * 0.5;
            ctx.drawImage(img, dx, dy, drawW, drawH);
        }
    } catch {
        // Keep gradient backdrop if capture image is unavailable.
    }

    // Subtle poetic top & bottom readability veil
    const topVeil = ctx.createLinearGradient(0, 0, 0, 290);
    topVeil.addColorStop(0, 'rgba(8, 14, 28, 0.78)');
    topVeil.addColorStop(1, 'rgba(8, 14, 28, 0)');
    ctx.fillStyle = topVeil;
    ctx.fillRect(0, 0, W, 290);

    const bottomVeil = ctx.createLinearGradient(0, 480, 0, H);
    bottomVeil.addColorStop(0, 'rgba(8, 14, 28, 0)');
    bottomVeil.addColorStop(0.45, 'rgba(8, 14, 28, 0.72)');
    bottomVeil.addColorStop(1, 'rgba(6, 10, 22, 0.94)');
    ctx.fillStyle = bottomVeil;
    ctx.fillRect(0, 480, W, H - 480);

    // Delicate inner hairline border
    ctx.strokeStyle = 'rgba(218, 232, 255, 0.24)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 26);
    ctx.stroke();

    // Header: Title + Atmosphere seal
    ctx.fillStyle = '#f5f8ff';
    ctx.font = '500 54px "Songti SC", "Noto Serif SC", "STSong", Georgia, serif';
    ctx.textBaseline = 'top';
    ctx.fillText('掠 水', 60, 62);

    ctx.fillStyle = 'rgba(220, 234, 255, 0.78)';
    ctx.font = '400 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`${payload.themeName} · ${payload.weatherName}`, 62, 130);

    // Rank pill top-right
    const rank = rankTitle(payload.skips);
    ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const rankW = ctx.measureText(rank).width + 38;
    ctx.fillStyle = 'rgba(125, 174, 255, 0.18)';
    ctx.strokeStyle = 'rgba(186, 214, 255, 0.45)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, W - 60 - rankW, 68, rankW, 44, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8f1ff';
    ctx.textAlign = 'center';
    ctx.fillText(rank, W - 60 - rankW * 0.5, 79);
    ctx.textAlign = 'left';

    // New record pill if applicable
    let scoreBaseY = 672;
    if (payload.isNewBest) {
        const badgeText = '★ 新纪录';
        ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        const badgeW = ctx.measureText(badgeText).width + 34;
        ctx.fillStyle = 'rgba(243, 178, 102, 0.28)';
        ctx.strokeStyle = 'rgba(255, 214, 156, 0.62)';
        drawRoundedRect(ctx, 60, 616, badgeW, 38, 19);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe5bc';
        ctx.fillText(badgeText, 77, 624);
    } else {
        scoreBaseY = 660;
    }

    // Hero score numerals
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 124px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const skipStr = String(payload.skips);
    ctx.fillText(skipStr, 58, scoreBaseY);
    const skipWidth = ctx.measureText(skipStr).width;

    ctx.fillStyle = 'rgba(226, 237, 255, 0.88)';
    ctx.font = '400 36px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('跳', 58 + skipWidth + 14, scoreBaseY + 76);

    ctx.fillStyle = 'rgba(218, 232, 255, 0.72)';
    ctx.font = '500 34px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`掠水距离 ${payload.distance.toFixed(1)} 米`, 62, scoreBaseY + 142);

    // Divider + stone metadata + footer
    ctx.strokeStyle = 'rgba(218, 232, 255, 0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(60, 876);
    ctx.lineTo(W - 60, 876);
    ctx.stroke();

    ctx.fillStyle = 'rgba(228, 238, 255, 0.85)';
    ctx.font = '400 23px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`所用石子 · ${payload.stoneName}`, 60, 902);

    ctx.fillStyle = 'rgba(186, 204, 232, 0.62)';
    ctx.font = '400 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(isXhsMinitool ? '小红书小工具 · 掠水' : '掠水 · 4000 Hz 物理水漂', W - 60, 904);
    ctx.textAlign = 'left';

    return canvas.toDataURL('image/png');
}

export function mountShareCardModal() {
    const modal = document.createElement('div');
    modal.id = 'share-modal';
    modal.className = 'share-modal';
    modal.hidden = true;
    modal.innerHTML = `
      <div class="share-sheet" role="dialog" aria-modal="true" aria-label="战绩海报">
        <div class="share-preview-wrap">
          <img id="share-poster-img" class="share-poster-img" alt="掠水战绩海报" />
        </div>
        <p id="share-status" class="share-status">长按图片也可直接保存</p>
        <div class="share-actions">
          <button id="share-friend-btn" class="primary" type="button" hidden>发给好友</button>
          <button id="share-save-btn" class="primary" type="button">存相册</button>
          <button id="share-note-btn" type="button">发笔记</button>
          <button id="share-close-btn" type="button">关闭</button>
        </div>
      </div>
    `;
    document.querySelector('#app')!.append(modal);

    const imgEl = modal.querySelector<HTMLImageElement>('#share-poster-img')!;
    const statusEl = modal.querySelector<HTMLElement>('#share-status')!;
    const friendBtn = modal.querySelector<HTMLButtonElement>('#share-friend-btn')!;
    const saveBtn = modal.querySelector<HTMLButtonElement>('#share-save-btn')!;
    const noteBtn = modal.querySelector<HTMLButtonElement>('#share-note-btn')!;
    const closeBtn = modal.querySelector<HTMLButtonElement>('#share-close-btn')!;

    let currentDataUrl = '';
    let currentCaption = '';

    function close() {
        modal.hidden = true;
        modal.classList.remove('open');
    }

    closeBtn.onclick = close;
    modal.onclick = event => {
        if (event.target === modal) close();
    };

    async function shareViaWebApi(dataUrl: string, caption: string): Promise<{ ok: boolean; message: string }> {
        try {
            const response = await fetch(dataUrl);
            const blob = await response.blob();
            const file = new File([blob], `stone-skipping-${Date.now()}.png`, { type: 'image/png' });
            if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
                return savePosterToAlbum(dataUrl);
            }
            await navigator.share({ title: '掠水 · Stone Skipping', text: caption, files: [file] });
            return { ok: true, message: '已调起系统分享' };
        } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') {
                return { ok: false, message: '已取消分享' };
            }
            return savePosterToAlbum(dataUrl);
        }
    }

    friendBtn.onclick = async () => {
        if (!currentDataUrl) return;
        friendBtn.disabled = true;
        const result = isXhsMinitool
            ? await sharePosterImage(currentDataUrl)
            : await shareViaWebApi(currentDataUrl, currentCaption);
        statusEl.textContent = result.message;
        friendBtn.disabled = false;
    };

    saveBtn.onclick = async () => {
        if (!currentDataUrl) return;
        saveBtn.disabled = true;
        const result = await savePosterToAlbum(currentDataUrl);
        statusEl.textContent = result.message;
        saveBtn.disabled = false;
    };

    noteBtn.onclick = async () => {
        if (!currentDataUrl) return;
        noteBtn.disabled = true;
        const result = await publishPosterNote(currentDataUrl, currentCaption);
        statusEl.textContent = result.message;
        noteBtn.disabled = false;
    };

    return {
        get isOpen() { return !modal.hidden; },
        close,
        async open(payload: ShareCardPayload) {
            statusEl.textContent = '正在生成战绩图…';
            const canXhsShare = hasXhsShare();
            const canWebShare = !isXhsMinitool && typeof navigator !== 'undefined' && typeof navigator.share === 'function';
            const canShare = canXhsShare || canWebShare;
            friendBtn.hidden = !canShare;
            friendBtn.textContent = canXhsShare ? '发给好友' : '分享战绩图';
            saveBtn.classList.toggle('primary', !canShare);
            saveBtn.textContent = isXhsMinitool ? '存相册' : '保存图片';
            noteBtn.hidden = !hasXhsPostNote();
            modal.hidden = false;
            modal.classList.add('open');
            try {
                currentDataUrl = await renderSharePoster(payload);
                currentCaption = poeticNote(payload.skips, payload.distance, payload.themeName, payload.weatherName);
                imgEl.src = currentDataUrl;
                statusEl.textContent = canXhsShare
                    ? '可发给好友 PK、发笔记或存相册'
                    : canWebShare
                        ? '可一键分享战绩图、保存或长按图片'
                        : hasXhsPostNote()
                            ? '可一键存相册或发小红书笔记'
                            : '点击保存图片，或长按上方战绩图保存';
            } catch {
                statusEl.textContent = '战绩图生成失败，请重试';
            }
        },
    };
}
