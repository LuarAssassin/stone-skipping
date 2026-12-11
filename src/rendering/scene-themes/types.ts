import type { ScenePackId } from '../scene-layouts/types';

export type SceneThemeId =
    | 'sunset'
    | 'jiangnan_lotus'
    | 'zhangjiajie_peaks'
    | 'fuji_kawaguchi'
    | 'kyoto_autumn'
    | 'tahoe_alpine'
    | 'swiss_alps'
    | 'venice_lagoon'
    | 'nordic_aurora'
    | 'nile_sunset'
    | 'tropical_lagoon'
    | 'mist_dawn'
    | 'moonlight';

export interface MountainLayerPalette {
    top: string;
    bottom: string;
    glow: [number, number, number];
}

export type HorizonStyle = 'rolling_hills' | 'foothills' | 'karst_spires' | 'desert_dunes' | 'open_sea';

export interface HorizonPanoramaConfig {
    /** Seamless 360°-tiling transparent-top distant skyline strip (e.g. 4096×512 WebP) */
    textureUrl: string;
    /** Cylinder radius in metres (between hero 3D landmarks ~90m and sky dome 165m) */
    radius?: number;
    /** Total vertical cylinder height in metres */
    height?: number;
    /** Bottom Y offset in metres (slightly negative to tuck seawall cleanly under y=0 waterline) */
    yOffset?: number;
    /** Horizontal wrap repeats around 360° (default 2) */
    repeatX?: number;
    /** Azimuthal phase rotation in radians around +Y */
    rotationY?: number;
    /** Base atmospheric distance haze blend toward theme horizon fog (0..1) */
    hazeStrength?: number;
    /** Overall alpha multiplier (0..1) */
    opacity?: number;
}

export interface SceneTheme {
    id: SceneThemeId;
    name: string;
    shortLabel: string;
    subtitle: string;
    /** Optional 3D Blender scenery pack mounted alongside this theme */
    scenePack: ScenePackId;
    /** Distant 360° horizon silhouette profile matched to geography */
    horizonStyle: HorizonStyle;
    /** Optional 360° panoramic distant skyline cylinder band (e.g. Venice lagoon waterfront) */
    horizonPanorama?: HorizonPanoramaConfig;
    /** Optional animated Aurora Borealis curtains in sky shader (0..1) */
    auroraStrength?: number;
    /** Normalized sun/moon directional vector */
    sunDirection: [number, number, number];
    sunColor: string;
    sunIntensity: number;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    fillColor: string;
    fillIntensity: number;
    fogColor: string;
    exposure: number;
    envIntensity: number;
    bloomStrength: number;
    bloomThreshold: number;
    gradeShadow: [number, number, number];
    gradeHighlight: [number, number, number];
    sky: {
        zenith: [number, number, number];
        upperMid: [number, number, number];
        lowerMid: [number, number, number];
        horizon: [number, number, number];
        glowWide: [number, number, number];
        glowTight: [number, number, number];
        disk: [number, number, number];
        halo: [number, number, number];
        cloudDark: [number, number, number];
        cloudLit: [number, number, number];
        cloudSilver: [number, number, number];
        belowDark: [number, number, number];
    };
    mountains: [MountainLayerPalette, MountainLayerPalette, MountainLayerPalette];
    water: {
        sunColor: string;
        waterColor: string;
        scatter: [number, number, number];
        rimCatch: [number, number, number];
        foamDark: [number, number, number];
        foamLit: [number, number, number];
        fogBase: [number, number, number];
        fogSun: [number, number, number];
    };
    reeds: {
        base: [number, number, number];
        tip: [number, number, number];
        rim: [number, number, number];
    };
}
