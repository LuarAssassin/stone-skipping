import {
    defaultThemeId,
    defaultWeatherId,
    isXhsMinitool,
    selectVisibleThemes,
    usesSingleBarAim,
} from '../adapters/runtime-profile';
import { getSceneTheme, SCENE_THEMES } from '../rendering/themes';
import { getWeatherPreset, WEATHER_PRESETS } from '../rendering/weather';
import { SWEET_SPOT_MAX, SWEET_SPOT_MIN } from '../input/pull-gesture';

// Keep the timing sweet-spot clearly readable near the right end without pinching the right edge.
export function wristTrackPosition(cursor: number): number {
    const clamped = Math.max(0, Math.min(1, cursor));
    if (clamped <= SWEET_SPOT_MIN) return (clamped / SWEET_SPOT_MIN) * 82;
    if (clamped <= SWEET_SPOT_MAX) {
        return 82 + ((clamped - SWEET_SPOT_MIN) / (SWEET_SPOT_MAX - SWEET_SPOT_MIN)) * 13;
    }
    return 95 + ((clamped - SWEET_SPOT_MAX) / (1 - SWEET_SPOT_MAX)) * 5;
}

export function mountUI() {
    const app = document.querySelector<HTMLDivElement>('#app')!;
    app.style.setProperty('--wrist-zone-start', `${wristTrackPosition(SWEET_SPOT_MIN)}%`);
    app.style.setProperty('--wrist-zone-end', `${100 - wristTrackPosition(SWEET_SPOT_MAX)}%`);
    const themeItems = selectVisibleThemes(SCENE_THEMES).map(
        t => `<button class="theme-option" data-theme-id="${t.id}" type="button" role="menuitemradio">
            <span class="theme-swatch theme-swatch-${t.id}"></span>
            <span>${t.name}</span>
          </button>`
    ).join('');
    const weatherItems = WEATHER_PRESETS.map(
        w => `<button class="weather-option" data-weather-id="${w.id}" type="button" role="menuitemradio">
            <span class="weather-icon" aria-hidden="true">${w.icon}</span>
            <span>${w.name}</span>
          </button>`
    ).join('');
    const labToggleHtml = isXhsMinitool ? '' : `
  <button id="lab-toggle" class="glass-pill" type="button" title="切换物理实验室面板 (Tab)">
    <span class="pill-dot"></span><span class="pill-text">实验室</span> <kbd>Tab</kbd>
  </button>`;
    const labDrawerHtml = isXhsMinitool ? '' : `
<aside class="lab-drawer" aria-label="物理实验室面板">
  <div class="lab-head">
    <div>
      <span class="eyebrow">STONE / WATER LAB · 01</span>
      <h2>物理与光学实验室</h2>
    </div>
    <button id="lab-close" class="icon-btn" type="button" aria-label="关闭实验室面板">✕</button>
  </div>
  <label class="graphics-setting" for="graphics-mode">
    <span>画质 <output id="graphics-status" aria-live="polite"></output></span>
    <select id="graphics-mode">
      <option value="auto">自动</option>
      <option value="high">高画质</option>
      <option value="balanced">均衡</option>
      <option value="low">流畅</option>
    </select>
  </label>
  <div class="actions">
    <button id="throw" type="button">投出石子 ↗</button>
    <button id="pause" type="button">继续</button>
    <button id="replay" type="button">重放</button>
    <button id="step" type="button">单步</button>
  </div>
  <label class="slider posture">
    <span>石面攻角 <output id="tilt-value">6°</output></span>
    <input id="posture" aria-label="快捷石面倾角" type="range" min="0" max="50" step="1" value="6">
  </label>
  <details id="developer" open>
    <summary>开发参数 / 重放 JSON / 诊断</summary>
    <div id="controls"></div>
    <label class="slow">
      <input id="helpers" type="checkbox"> 轨迹 / 定位辅助
    </label>
    <details>
      <summary>接触诊断 / SI 单位</summary>
      <pre id="diagnostics"></pre>
      <div id="history"></div>
    </details>
    <p class="note"><span class="desktop-keys">空格暂停 · R 重投 · F 拣石 · Tab 实验室 · M 静音<br></span>跳数仅在完整触水后离水计入；最终沉水不计。</p>
    <p id="asset">正在加载石头…</p>
  </details>
  <footer>
    <span id="status">准备投掷</span>
    <span>0.25 ms 固定步长 · GPU 连续水场</span>
  </footer>
</aside>`;
    const singleBar = usesSingleBarAim();
    const initialTheme = getSceneTheme(defaultThemeId());
    const initialWeather = getWeatherPreset(defaultWeatherId());
    const chargeTrackHtml = singleBar ? `
  <div class="charge-track">
    <progress id="power" max="1" value="0" aria-label="投掷力度"></progress>
  </div>` : `
  <div class="charge-track">
    <div class="meter-row">
      <span class="meter-label" aria-hidden="true">力度</span>
      <progress id="power" max="1" value="0" aria-label="投掷力度"></progress>
    </div>
    <div class="meter-row timing-row" aria-hidden="true">
      <span class="meter-label">时机</span>
      <div class="timing-rail">
        <span class="wrist-sweet-zone"></span>
        <span id="wrist-cursor" class="wrist-cursor"></span>
      </div>
    </div>
  </div>`;
    app.innerHTML = `
<div id="lake-loading" class="lake-loading">
  <div class="lake-loading-status" role="status">
    <span class="lake-loading-spinner" aria-hidden="true"></span>
    <span id="lake-loading-label">正在准备湖面…</span>
  </div>
</div>
<header class="cinema-header">
  <div class="title-row">
    <h1>掠水</h1>
    <span class="title-rule"></span>
    <span class="subtitle" id="scene-subtitle">${initialTheme.subtitle}</span>
  </div>
  <div class="best-badge" id="best-record">最佳 <strong>0</strong> 跳 · <span>0.0</span> m</div>
</header>

<div class="hud-score" id="hud-score" aria-live="polite">
  <span class="score-mode-tag" id="score-mode-tag"></span>
  <div class="metric">
    <strong id="skips">0</strong>
    <small>弹跳</small>
  </div>
  <div class="metric-divider"></div>
  <div class="metric">
    <strong id="distance">0.0</strong>
    <small>距离 / m</small>
  </div>
</div>

<div class="hud-top-right">
  <div class="theme-switcher" id="theme-switcher">
    <button id="theme-toggle" class="glass-pill" type="button" aria-haspopup="menu" aria-expanded="false" title="切换湖畔场景主题">
      <span class="theme-swatch theme-swatch-${initialTheme.id}" id="theme-active-swatch"></span>
      <span id="theme-label">${initialTheme.name}</span>
      <span class="theme-caret" aria-hidden="true">▾</span>
    </button>
    <div class="theme-menu" id="theme-menu" role="menu" aria-label="选择湖畔主题">
      ${themeItems}
    </div>
  </div>
  <div class="weather-switcher" id="weather-switcher">
    <button id="weather-toggle" class="glass-pill" type="button" aria-haspopup="menu" aria-expanded="false" title="切换湖面天气">
      <span class="weather-icon" id="weather-active-icon" aria-hidden="true">${initialWeather.icon}</span>
      <span id="weather-label">${initialWeather.name}</span>
      <span class="theme-caret" aria-hidden="true">▾</span>
    </button>
    <div class="weather-menu" id="weather-menu" role="menu" aria-label="选择天气">
      ${weatherItems}
    </div>
  </div>
  <button id="audio-toggle" class="glass-pill" type="button" title="${isXhsMinitool ? '切换声音' : '切换声音 (M)'}">
    <span id="audio-icon" aria-hidden="true">🔊</span><span id="audio-label">声音</span>
  </button>${labToggleHtml}
</div>

<section id="hand-panel" class="stone-pill" aria-label="当前石子与快捷操作">
  <div class="stone-pill-meta">
    <div class="hand-title-row">
      <strong id="hand-stone-name">河岸标准扁石</strong>
      <span class="rarity-tag rarity-usable" id="hand-stone-rarity">寻常</span>
    </div>
    <div class="stone-pill-posture" id="hand-posture-summary">
      <span>攻角 <b id="hand-tilt">6°</b></span>
      <span>侧倾 <b id="hand-roll">0°</b></span>
      <span>抛角 <b id="hand-elev">2°</b></span>
      <button id="hand-spin-dir" class="spin-inline" type="button" title="Q/E 切换顺逆自旋">↻ 顺旋</button>
    </div>
  </div>
  <div class="stone-pill-actions">
    <button id="hand-same-throw" class="forage-btn compare hidden" type="button" title="沿用上一次手动投掷的初速与方向（无扰动），对比当前石头或姿态">同力试投</button>
    <button id="open-tune" class="forage-btn subtle" type="button" title="抬起当前石子放大调姿">调姿</button>
    <button id="open-leaderboard" class="forage-btn subtle xhs-only" type="button" hidden title="查看湖畔风云榜">榜单</button>
    <button id="share-card-btn" class="forage-btn subtle xhs-only" type="button" hidden title="分享小工具给好友">分享</button>
    <button id="open-stones" class="forage-btn" type="button" title="${singleBar ? '到岸边换一块石子' : '低头在暮色岸滩拣石头 (F)'}">
      ${singleBar ? '换石' : '拣石 <kbd>F</kbd>'}
    </button>
  </div>
</section>

<section id="result-toast" class="result-toast" aria-live="polite">
  <div class="result-head">
    <span class="result-tag" id="result-tag">本轮落水</span>
    <span class="result-record" id="result-record">★ 新纪录</span>
  </div>
  <div class="result-stats" id="result-stats">0 跳 · 0.0 m</div>
  <button id="result-detail-toggle" class="glass-pill" type="button" aria-controls="result-details" aria-expanded="false">详情</button>
  <div class="result-actions">
    <button id="result-share" class="primary" type="button">晒战绩</button>
    <button id="result-same-power" class="primary" type="button" title="用相同力度无扰动再投一次，验证调姿或换石效果">同力度复投</button>
    <button id="result-throw-again" type="button" aria-describedby="result-best-gap">${singleBar ? '再甩一投' : '回岸待投'}</button>
    <button id="result-change-stone" type="button">${singleBar ? '换石' : '换个石头'}</button>
  </div>
  <div class="result-details" id="result-details">
    <div class="result-metrics" id="result-metrics"></div>
    <div class="result-compare" id="result-compare"></div>
    <div class="result-release" id="result-release" hidden>
      <span id="result-release-label"></span>
      <div class="wrist-track" aria-hidden="true">
        <div class="wrist-sweet-zone"></div>
        <div class="wrist-cursor" id="result-release-cursor"></div>
      </div>
    </div>
    <div class="result-coach" id="result-coach">
      <p class="result-cause" id="result-cause"></p>
      <p class="result-tip" id="result-tip"></p>
    </div>
    <div class="result-replay-bar" role="group" aria-label="回放视角">
      <button id="result-replay-course" class="seg" type="button">航道慢放 · 0.25×</button>
      <button id="result-replay-bullet" class="seg" type="button">子弹跟随 · 0.25×</button>
    </div>
    <p class="result-best-gap" id="result-best-gap"></p>
    <p class="result-hint" id="result-hint">直接按住湖面向下拉即可投出下一颗</p>
  </div>
</section>
<button id="replay-return" class="glass-pill" type="button">${singleBar ? '跳过回放' : '回岸待投'}</button>

<div id="perfect-release-fx" class="perfect-release-fx" aria-hidden="true"></div>
<div id="perfect-release-badge" class="perfect-release-badge" aria-hidden="true">✦ 完美出手</div>
<div id="first-pull-hint" class="first-pull-hint" role="status" hidden></div>
<section id="gesture-hud">
  <div class="gesture-top">
    <strong id="gesture-title">${singleBar ? '按住湖面蓄力 · 左右瞄准 · 松手甩出' : '在湖面向下拉蓄力 · 左右瞄准 · 松手甩出'}</strong>
    <span id="pull-cue" class="pull-cue" aria-hidden="true">↓</span>
    <span id="aim-arrow" aria-hidden="true">↑</span>
  </div>${chargeTrackHtml}
  <output id="aim">${singleBar ? '蓄力越满回弹越快，凭手感松手' : '滚轮调攻角 · A/D 侧倾 · W/S 抛角 · Q/E 切旋 · Esc 取消'}</output>
</section>${labDrawerHtml}
`;
}
