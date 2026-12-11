import type { ScenePropPlacement } from './types';

export function buildTahoePlacements(): ScenePropPlacement[] {
    return [
        // Extending weathered cedar wooden dock anchored to the left rocky bank (extends 6.4m along local +X)
        {
            asset: 'wooden_dock.glb',
            position: [13.5, 0, -14.8],
            rotationY: -1.18,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [5.6, 1.95, 0.0],
        },
        // Classic red-cedar canoe moored gently in the right midground cove
        {
            asset: 'cedar_canoe.glb',
            position: [25.4, 0, 8.8],
            rotationY: 2.55,
            scale: 1.05,
            motion: 'boat',
        },
        // Glacial granite shoreline boulders framing both sides of the throwing corridor
        { asset: 'granite_boulder_large.glb', position: [10.4, 0, -7.4], rotationY: 0.6, scale: 0.95, motion: 'static' },
        { asset: 'granite_boulder_cluster.glb', position: [14.2, 0, 7.2], rotationY: -1.1, scale: 1.05, motion: 'static' },
        { asset: 'granite_boulder_large.glb', position: [29.5, 0, -13.2], rotationY: 2.1, scale: 1.18, motion: 'static' },
        { asset: 'granite_boulder_cluster.glb', position: [31.0, 0, 11.4], rotationY: 0.8, scale: 1.12, motion: 'static' },
        // Alpine conifers anchoring the near shore and mid-lake rocky headlands
        { asset: 'alpine_pine_tall.glb', position: [-1.8, 0, -8.4], rotationY: 0.4, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        { asset: 'alpine_pine_mid.glb', position: [11.2, 0.25, -15.6], rotationY: -0.5, scale: 1.04, motion: 'willow' },
        { asset: 'alpine_pine_tall.glb', position: [17.8, 0.30, -16.8], rotationY: 1.2, scale: 1.08, motion: 'willow' },
        { asset: 'alpine_pine_mid.glb', position: [-2.0, 0, 10.2], rotationY: -0.8, scale: 0.95, motion: 'willow', snapToShore: -0.06 },
        { asset: 'alpine_pine_tall.glb', position: [16.8, 0.20, 15.6], rotationY: 2.3, scale: 1.02, motion: 'willow' },
        // Majestic snow-capped alpine granite massifs rotated broadside across the distant horizon
        { asset: 'snow_peak_ridge.glb', position: [96.0, -0.35, -16.0], rotationY: Math.PI / 2 - 0.18, scale: 1.24, motion: 'static' },
        { asset: 'snow_peak_ridge.glb', position: [98.0, -0.45, 24.0], rotationY: Math.PI / 2 + 0.24, scale: 1.06, motion: 'static' },
        // === MIDGROUND LAKE TAHOE ENSEMBLE (left timber lodge headland, right Emerald Bay tea-house island & mahogany sailboat) ===
        {
            asset: 'tahoe_lodge_point_mid.glb',
            position: [45.5, 0.06, -19.2],
            rotationY: -0.24,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [4.856, 4.328, 1.841],
            lanternColor: '#ffc678',
        },
        {
            asset: 'tahoe_emerald_isle_mid.glb',
            position: [52.0, 0.06, 19.5],
            rotationY: -2.64,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [1.253, 6.906, 2.819],
            lanternColor: '#ffc87e',
        },
        {
            asset: 'tahoe_wooden_cruiser_mid.glb',
            position: [44.5, 0, 9.6],
            rotationY: -2.68,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [-4.730, 1.159, 0.468],
            lanternColor: '#ffd296',
        },
    ];
}

/** Curated postcard composition for 「岚山枫渡 · 京都红叶溪湖」. */

export function buildLagoonPlacements(): ScenePropPlacement[] {
    return [
        // Thatched Polynesian overwater bungalow glowing warmly on the left turquoise cove
        {
            asset: 'overwater_bungalow.glb',
            position: [24.0, 0, -12.4],
            rotationY: -0.72,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [0, 2.55, 0.8],
            lanternColor: '#ffc266',
        },
        // Traditional wooden outrigger canoe floating on the right midground lagoon
        {
            asset: 'outrigger_canoe.glb',
            position: [25.6, 0, 8.9],
            rotationY: 2.60,
            scale: 1.04,
            motion: 'boat',
        },
        // Leaning tropical coconut palms framing sandy shore coves & lagoon islet
        { asset: 'coconut_palm_curved.glb', position: [-1.1, 0, -7.4], rotationY: -0.35, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        { asset: 'coconut_palm_curved.glb', position: [17.4, 0.22, -15.2], rotationY: -0.45, scale: 1.06, motion: 'willow' },
        { asset: 'coconut_palm_tall.glb', position: [20.4, 0.25, -17.2], rotationY: 0.85, scale: 1.05, motion: 'willow' },
        { asset: 'coconut_palm_curved.glb', position: [-1.5, 0, 9.4], rotationY: 0.42, scale: 0.95, motion: 'willow', snapToShore: -0.06 },
        // Coastal hibiscus bushes tucked around shore & islet base
        { asset: 'tropical_hibiscus_bush.glb', position: [-1.4, 0, -6.2], rotationY: 0.6, scale: 0.95, motion: 'static', snapToShore: -0.05 },
        { asset: 'tropical_hibiscus_bush.glb', position: [16.8, 0.20, -14.6], rotationY: 1.7, scale: 1.10, motion: 'static' },
        { asset: 'tropical_hibiscus_bush.glb', position: [-1.7, 0, 8.1], rotationY: -1.1, scale: 0.98, motion: 'static', snapToShore: -0.05 },
        // Porous coral-limestone reef outcrops emerging along shallow margins
        { asset: 'coral_reef_rock.glb', position: [10.8, 0, -7.2], rotationY: 0.5, scale: 0.96, motion: 'static' },
        { asset: 'coral_reef_rock.glb', position: [14.4, 0, 7.1], rotationY: -0.9, scale: 1.02, motion: 'static' },
        { asset: 'coral_reef_rock.glb', position: [29.4, 0, 11.2], rotationY: 1.8, scale: 1.15, motion: 'static' },
        // Iconic Moorea-style jagged volcanic island peak rotated broadside across the distant lagoon
        { asset: 'volcanic_island_peak.glb', position: [96.0, -0.35, -14.5], rotationY: Math.PI / 2 - 0.15, scale: 1.22, motion: 'static' },
        // === MIDGROUND SOUTH PACIFIC ENSEMBLE (left linked overwater bungalows, right coral sea arch & Polynesian catamaran) ===
        {
            asset: 'lagoon_bungalow_walkway_mid.glb',
            position: [46.5, 0.06, -18.6],
            rotationY: -0.24,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [-0.200, 1.156, 5.127],
            lanternColor: '#ffc266',
        },
        {
            asset: 'lagoon_coral_arch_isle_mid.glb',
            position: [55.0, 0.06, 17.8],
            rotationY: -2.42,
            scale: 1.04,
            motion: 'static',
        },
        {
            asset: 'lagoon_catamaran_mid.glb',
            position: [45.0, 0, 9.4],
            rotationY: -2.72,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [-2.760, 1.480, 1.087],
            lanternColor: '#ffc874',
        },
    ];
}

/** Curated postcard composition for 「河口富士 · 日本河口湖」 (Mount Fuji + Spring Sakura). */
