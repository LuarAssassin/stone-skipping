import type { SceneTheme, SceneThemeId } from '../rendering/scene-themes/types';
import type { WeatherId } from '../rendering/weather';

export const isXhsMinitool: boolean =
    typeof __XHS_MINITOOL__ !== 'undefined' && __XHS_MINITOOL__ === true;

export const COMPACT_MOBILE_QUERY = '(max-width: 760px), (pointer: coarse) and (max-height: 520px)';

export function isCompactMobileWeb(): boolean {
    if (isXhsMinitool || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return false;
    }
    return window.matchMedia(COMPACT_MOBILE_QUERY).matches;
}

export function usesSingleBarAim(): boolean {
    return true;
}

export const XHS_THEME_IDS: readonly SceneThemeId[] = [
    'moonlight',
    'sunset',
    'mist_dawn',
    'jiangnan_lotus',
];

export const XHS_STONE_IDS: readonly string[] = [
    'standard_01',
    'thin_shale_01',
    'willow_leaf_01',
    'jade_river_flat_01',
    'master_disc_01',
    'plunge_boulder_01',
];

export function defaultThemeId(): SceneThemeId {
    return isXhsMinitool ? 'moonlight' : 'nordic_aurora';
}

export function defaultWeatherId(): WeatherId {
    return 'rain';
}

export function selectVisibleThemes(allThemes: readonly SceneTheme[]): readonly SceneTheme[] {
    if (!isXhsMinitool) return allThemes;
    const byId = new Map(allThemes.map(theme => [theme.id, theme]));
    const picked: SceneTheme[] = [];
    for (const id of XHS_THEME_IDS) {
        const theme = byId.get(id);
        if (theme) picked.push(theme);
    }
    return picked.length > 0 ? picked : allThemes;
}
