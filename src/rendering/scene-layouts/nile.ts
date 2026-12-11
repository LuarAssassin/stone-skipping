import type { ScenePropPlacement } from './types';

export function buildNilePlacements(): ScenePropPlacement[] {
    return [
        // Sahara golden dunes & ancient pyramid silhouettes glowing on the distant dusk horizon
        {
            asset: 'nile_horizon_monuments.glb',
            position: [94.0, -0.35, -14.0],
            rotationY: Math.PI / 2 - 0.14,
            scale: 1.20,
            motion: 'static',
        },
        // Ancient carved sandstone Egyptian temple quay with flickering bronze braziers
        {
            asset: 'nile_temple_quay.glb',
            position: [23.4, 0, -12.6],
            rotationY: -0.70,
            scale: 1.04,
            motion: 'static',
            lanternLightOffset: [0, 1.85, 2.0],
            lanternColor: '#ff9638',
        },
        // Iconic Nile Felucca lateen-sail wooden boat gliding on the right cove
        {
            asset: 'nile_felucca.glb',
            position: [26.4, 0, 9.2],
            rotationY: 2.58,
            scale: 1.04,
            motion: 'boat',
            lanternLightOffset: [-2.1, 0.65, 0],
            lanternColor: '#ffaa4a',
        },
        // Tall Nile date palms framing both banks
        { asset: 'nile_date_palm.glb', position: [-1.2, 0, -7.8], rotationY: -0.3, scale: 0.96, motion: 'willow', snapToShore: -0.06 },
        { asset: 'nile_date_palm.glb', position: [17.2, 0.25, -15.6], rotationY: 0.8, scale: 1.08, motion: 'willow' },
        { asset: 'nile_date_palm.glb', position: [28.4, 0.25, -16.8], rotationY: -1.1, scale: 1.04, motion: 'willow' },
        { asset: 'nile_date_palm.glb', position: [-1.6, 0, 9.4], rotationY: 0.5, scale: 0.95, motion: 'willow', snapToShore: -0.06 },
        // Water-smoothed Aswan dark granite river boulders
        { asset: 'aswan_granite_boulder.glb', position: [10.6, 0, -7.4], rotationY: 0.4, scale: 0.96, motion: 'static' },
        { asset: 'aswan_granite_boulder.glb', position: [14.4, 0, 7.3], rotationY: -0.9, scale: 1.04, motion: 'static' },
        { asset: 'aswan_granite_boulder.glb', position: [30.0, 0, 11.2], rotationY: 1.7, scale: 1.15, motion: 'static' },
        // Nile papyrus reed clumps along the calm shoreline edges
        { asset: 'nile_papyrus_clump.glb', position: [6.8, 0, -6.2], rotationY: 0.2, scale: 1.00, motion: 'lotus' },
        { asset: 'nile_papyrus_clump.glb', position: [13.2, 0, -8.2], rotationY: 1.4, scale: 1.08, motion: 'lotus' },
        { asset: 'nile_papyrus_clump.glb', position: [9.4, 0, 6.2], rotationY: -0.7, scale: 0.96, motion: 'lotus' },
        { asset: 'nile_papyrus_clump.glb', position: [18.2, 0, 8.2], rotationY: 2.3, scale: 1.05, motion: 'lotus' },
        // === MIDGROUND NILE ASWAN ENSEMBLE (left temple colonnade, right granite palm-oasis Qubba island & Royal Dahabiya) ===
        {
            asset: 'nile_colonnade_ruin_mid.glb',
            position: [48.0, 0.06, -19.8],
            rotationY: -0.24,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [2.246, 1.878, 4.713],
            lanternColor: '#ff9638',
        },
        {
            asset: 'nile_granite_oasis_isle_mid.glb',
            position: [46.5, 0.06, 17.5],
            rotationY: -2.68,
            scale: 1.02,
            motion: 'static',
            lanternLightOffset: [5.964, 4.316, 1.796],
            lanternColor: '#ffa242',
        },
        {
            asset: 'nile_royal_dahabiya_mid.glb',
            position: [58.0, 0, 9.4],
            rotationY: -2.72,
            scale: 1.0,
            motion: 'boat',
            lanternLightOffset: [-6.630, 1.586, 0.511],
            lanternColor: '#ffaa4a',
        },
    ];
}
