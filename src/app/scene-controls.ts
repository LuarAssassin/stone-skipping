import type { createWorld } from '../rendering/world';
import { getSceneTheme, loadSavedThemeId, saveThemeId, type SceneThemeId } from '../rendering/themes';
import { getWeatherPreset, loadSavedWeatherId, saveWeatherId, type WeatherId } from '../rendering/weather';

export function mountSceneControls(
    world: Pick<ReturnType<typeof createWorld>, 'applyTheme' | 'applyWeather'>,
    waitForAssets: (assets: Promise<unknown> | undefined, label: string) => void,
    resetGraphicsSampling: () => void,
    onChangeTheme: (id: SceneThemeId) => void,
) {
    const themeSwitcher = document.querySelector<HTMLElement>('#theme-switcher')!;
    const themeToggle = document.querySelector<HTMLButtonElement>('#theme-toggle')!;
    const themeLabel = document.querySelector<HTMLElement>('#theme-label')!;
    const themeActiveSwatch = document.querySelector<HTMLElement>('#theme-active-swatch')!;
    const sceneSubtitle = document.querySelector<HTMLElement>('#scene-subtitle')!;
    const themeOptions = Array.from(document.querySelectorAll<HTMLButtonElement>('.theme-option'));

    const weatherSwitcher = document.querySelector<HTMLElement>('#weather-switcher')!;
    const weatherToggle = document.querySelector<HTMLButtonElement>('#weather-toggle')!;
    const weatherLabel = document.querySelector<HTMLElement>('#weather-label')!;
    const weatherActiveIcon = document.querySelector<HTMLElement>('#weather-active-icon')!;
    const weatherOptions = Array.from(document.querySelectorAll<HTMLButtonElement>('.weather-option'));

    function setThemeMenuOpen(open: boolean) {
        themeSwitcher.classList.toggle('open', open);
        themeToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) setWeatherMenuOpen(false);
    }

    function setWeatherMenuOpen(open: boolean) {
        weatherSwitcher.classList.toggle('open', open);
        weatherToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
            themeSwitcher.classList.remove('open');
            themeToggle.setAttribute('aria-expanded', 'false');
        }
    }

    function closeHeaderMenus() {
        setThemeMenuOpen(false);
        setWeatherMenuOpen(false);
    }

    function applyTheme(id: SceneThemeId, persist = true) {
        resetGraphicsSampling();
        const theme = getSceneTheme(id);
        document.documentElement.dataset.theme = theme.id;
        waitForAssets(world.applyTheme(theme), `正在准备${theme.name}…`);
        themeLabel.textContent = theme.name;
        themeActiveSwatch.className = `theme-swatch theme-swatch-${theme.id}`;
        sceneSubtitle.textContent = theme.subtitle;
        for (const btn of themeOptions) {
            const active = btn.dataset.themeId === theme.id;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-checked', active ? 'true' : 'false');
        }
        if (persist) saveThemeId(theme.id);
    }

    function applyWeather(id: WeatherId, persist = true) {
        resetGraphicsSampling();
        const preset = getWeatherPreset(id);
        world.applyWeather(preset);
        weatherLabel.textContent = preset.name;
        weatherActiveIcon.textContent = preset.icon;
        for (const btn of weatherOptions) {
            const active = btn.dataset.weatherId === preset.id;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-checked', active ? 'true' : 'false');
        }
        if (persist) saveWeatherId(preset.id);
    }

    applyTheme(loadSavedThemeId(), false);
    applyWeather(loadSavedWeatherId(), false);

    themeToggle.onclick = event => {
        event.stopPropagation();
        setThemeMenuOpen(!themeSwitcher.classList.contains('open'));
    };
    for (const btn of themeOptions) {
        btn.onclick = event => {
            event.stopPropagation();
            setThemeMenuOpen(false);
            const id = btn.dataset.themeId as SceneThemeId;
            if (id !== document.documentElement.dataset.theme) onChangeTheme(id);
        };
    }

    weatherToggle.onclick = event => {
        event.stopPropagation();
        setWeatherMenuOpen(!weatherSwitcher.classList.contains('open'));
    };
    for (const btn of weatherOptions) {
        btn.onclick = event => {
            event.stopPropagation();
            applyWeather(btn.dataset.weatherId as WeatherId);
            setWeatherMenuOpen(false);
        };
    }

    window.addEventListener('pointerdown', event => {
        if (!(event.target instanceof Node)) return;
        if (themeSwitcher.classList.contains('open') && !themeSwitcher.contains(event.target)) {
            setThemeMenuOpen(false);
        }
        if (weatherSwitcher.classList.contains('open') && !weatherSwitcher.contains(event.target)) {
            setWeatherMenuOpen(false);
        }
    });

    return {
        applyTheme,
        close: closeHeaderMenus,
        get isOpen() {
            return themeSwitcher.classList.contains('open') || weatherSwitcher.classList.contains('open');
        },
    };
}
