import * as THREE from 'three';
import { defaultThemeId, selectVisibleThemes } from '../adapters/runtime-profile';
import { readStoredString, writeStoredString } from '../adapters/xhs-bridge';
import type { SceneTheme, SceneThemeId } from './scene-themes/types';
import { sunset, mistDawn, moonlight } from './scene-themes/ambient';
import { jiangnanLotus, zhangjiajiePeaks, fujiKawaguchi, kyotoAutumn } from './scene-themes/asia';
import { nordicAurora, veniceLagoon, swissAlps } from './scene-themes/europe';
import { tahoeAlpine, tropicalLagoon, nileSunset } from './scene-themes/tahoe-lagoon-nile';

export type { HorizonPanoramaConfig, HorizonStyle, MountainLayerPalette, SceneTheme, SceneThemeId } from './scene-themes/types';

export const THEME_STORAGE_KEY = 'stone-skipping-theme-v1';

export const SCENE_THEMES: readonly SceneTheme[] = [
    sunset,
    jiangnanLotus,
    tahoeAlpine,
    kyotoAutumn,
    nordicAurora,
    tropicalLagoon,
    zhangjiajiePeaks,
    fujiKawaguchi,
    veniceLagoon,
    swissAlps,
    nileSunset,
    mistDawn,
    moonlight,
];

export const DEFAULT_THEME_ID: SceneThemeId = 'sunset';

export function getSceneTheme(id?: string): SceneTheme {
    return SCENE_THEMES.find(t => t.id === id) ?? SCENE_THEMES[0];
}

export function loadSavedThemeId(): SceneThemeId {
    const visible = selectVisibleThemes(SCENE_THEMES);
    const fallback = defaultThemeId();
    const saved = readStoredString(THEME_STORAGE_KEY);
    if (saved && visible.some(t => t.id === saved)) {
        return saved as SceneThemeId;
    }
    return fallback;
}

export function saveThemeId(id: SceneThemeId) {
    writeStoredString(THEME_STORAGE_KEY, id);
}

export function themeSunDirection(theme: SceneTheme): THREE.Vector3 {
    return new THREE.Vector3(...theme.sunDirection).normalize();
}
