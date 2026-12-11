import type { ManifestStoneEntry, StoneArchetype, StoneRarity, StoneSpec } from './stone-types';

export type { ManifestStoneEntry, StoneArchetype, StoneManifest, StoneRarity, StoneSpec } from './stone-types';

/** Baseline stone matching exact original physical constants (80 × 60 × 9 mm, 59.94 g). */
export const STANDARD_STONE: Readonly<StoneSpec> = Object.freeze({
    id: 'standard-default',
    archetypeId: 'standard',
    name: '河岸标准扁石',
    rarity: 'usable',
    rarityLabel: '寻常',
    feel: '厚薄均衡，顺手耐打的经典河石。',
    a: 0.04,
    b: 0.03,
    h: 0.0045,
    mass: 0.05994,
    density: 2650,
    dragScale: 1.0,
    wobble: 0,
    roughness: 0.72,
    colorHex: '#686b68',
    irregularity: 0.06,
    seed: 271,
    glbPath: '/assets/stone.glb',
});

export const STONE_ARCHETYPES: readonly StoneArchetype[] = [
    {
        archetypeId: 'plunge_boulder',
        name: '重拳河卵石',
        rarity: 'common',
        rarityLabel: '钝石',
        feel: '圆肩饱满，整块压在掌心，入水时沉沉一声，水花高高翻起。',
        a: 0.038, b: 0.033, h: 0.024,
        mass: 0.344, density: 2680, dragScale: 1.48, wobble: 0.06,
        roughness: 0.65, colorHex: '#60534a', irregularity: 0.08,
        glbPath: '/assets/stones/plunge_boulder_01.glb',
    },
    {
        archetypeId: 'chunky_cobble',
        name: '圆滚鹅卵石',
        rarity: 'common',
        rarityLabel: '钝石',
        feel: '饱满沉甸，怕是难起漂，但砸进水里一定很响。',
        a: 0.029, b: 0.026, h: 0.016,
        mass: 0.138, density: 2650, dragScale: 1.38, wobble: 0.08,
        roughness: 0.56, colorHex: '#7d7167', irregularity: 0.08,
        glbPath: '/assets/stones/chunky_cobble_01.glb',
    },
    {
        archetypeId: 'quartz_cobble',
        name: '白脉溪卵石',
        rarity: 'common',
        rarityLabel: '钝石',
        feel: '转动时白脉绕过石背，拿起来才觉出厚度和分量，落水声沉。',
        a: 0.033, b: 0.027, h: 0.014,
        mass: 0.145, density: 2660, dragScale: 1.30, wobble: 0.09,
        roughness: 0.53, colorHex: '#3e4b4c', irregularity: 0.09,
        glbPath: '/assets/stones/quartz_cobble_01.glb',
    },
    {
        archetypeId: 'jagged_gravel',
        name: '棱角碎石',
        rarity: 'common',
        rarityLabel: '钝石',
        feel: '边角磕碰、重心微偏，触水后脾气捉摸不定。',
        a: 0.037, b: 0.024, h: 0.0105,
        mass: 0.092, density: 2600, dragScale: 1.28, wobble: 0.24,
        roughness: 0.88, colorHex: '#807d79', irregularity: 0.24,
        glbPath: '/assets/stones/jagged_gravel_01.glb',
    },
    {
        archetypeId: 'standard',
        name: '河岸标准扁石',
        rarity: 'usable',
        rarityLabel: '寻常',
        feel: '厚薄均衡、边缘磨圆，最顺手的基准扁石。',
        a: 0.04, b: 0.03, h: 0.0045,
        mass: 0.05994, density: 2650, dragScale: 1.0, wobble: 0,
        roughness: 0.72, colorHex: '#686b68', irregularity: 0.06,
        glbPath: '/assets/stones/standard_01.glb',
    },
    {
        archetypeId: 'red_sandstone',
        name: '丹砂河扁石',
        rarity: 'usable',
        rarityLabel: '寻常',
        feel: '赤褐细砂在指腹下略有涩感，圆边好捏，轻甩就能贴着水面弹起。',
        a: 0.041, b: 0.031, h: 0.0041,
        mass: 0.0597, density: 2480, dragScale: 1.02, wobble: 0.03,
        roughness: 0.74, colorHex: '#844a37', irregularity: 0.07,
        glbPath: '/assets/stones/red_sandstone_01.glb',
    },
    {
        archetypeId: 'small_wafer',
        name: '小薄碎瓦片',
        rarity: 'usable',
        rarityLabel: '寻常',
        feel: '轻飘小巧，随手一甩就能跳，只是惯性小飞不远。',
        a: 0.028, b: 0.0225, h: 0.00275,
        mass: 0.022, density: 2400, dragScale: 1.04, wobble: 0.06,
        roughness: 0.78, colorHex: '#8d6e5e', irregularity: 0.12,
        glbPath: '/assets/stones/small_wafer_01.glb',
    },
    {
        archetypeId: 'thin_shale',
        name: '青灰薄页岩',
        rarity: 'fine',
        rarityLabel: '精良',
        feel: '极薄轻盈、升重比出色，适合打出密集连跳与薄水幕。',
        a: 0.042, b: 0.032, h: 0.0026,
        mass: 0.042, density: 2550, dragScale: 0.90, wobble: 0.02,
        roughness: 0.62, colorHex: '#526068', irregularity: 0.07,
        glbPath: '/assets/stones/thin_shale_01.glb',
    },
    {
        archetypeId: 'heavy_basalt',
        name: '玄武重圆饼',
        rarity: 'fine',
        rarityLabel: '精良',
        feel: '厚实压手、圆润对称，大力出手后陀螺稳如钟表。',
        a: 0.044, b: 0.0425, h: 0.0055,
        mass: 0.126, density: 2950, dragScale: 0.96, wobble: 0.0,
        roughness: 0.64, colorHex: '#3c4045', irregularity: 0.04,
        glbPath: '/assets/stones/heavy_basalt_01.glb',
    },
    {
        archetypeId: 'willow_leaf',
        name: '柳叶长扁石',
        rarity: 'fine',
        rarityLabel: '精良',
        feel: '狭长灵动，配合左右侧倾与切旋容易滑出飘逸弧线。',
        a: 0.052, b: 0.022, h: 0.00375,
        mass: 0.051, density: 2650, dragScale: 0.93, wobble: 0.03,
        roughness: 0.58, colorHex: '#6c7a7c', irregularity: 0.06,
        glbPath: '/assets/stones/willow_leaf_01.glb',
    },
    {
        archetypeId: 'jade_river_flat',
        name: '润玉青溪扁石',
        rarity: 'fine',
        rarityLabel: '精良',
        feel: '阔扁的青绿石面水磨得细润，圆肩贴住指腹，掠水时走得稳。',
        a: 0.044, b: 0.037, h: 0.0034,
        mass: 0.0713, density: 2720, dragScale: 0.86, wobble: 0.01,
        roughness: 0.48, colorHex: '#466e5f', irregularity: 0.035,
        glbPath: '/assets/stones/jade_river_flat_01.glb',
    },
    {
        archetypeId: 'master_disc',
        name: '溪磨黑曜圆盘',
        rarity: 'rare',
        rarityLabel: '稀珍',
        feel: '可遇不可求的轴对称薄圆盘，表面如玉顺滑，专为极限纪录而生。',
        a: 0.046, b: 0.044, h: 0.0031,
        mass: 0.076, density: 2750, dragScale: 0.78, wobble: 0.0,
        roughness: 0.42, colorHex: '#2f353d', irregularity: 0.025,
        glbPath: '/assets/stones/master_disc_01.glb',
    },
];

export const MAX_COLLECTION_SIZE = 8;

const IRREGULARITY_BY_ARCHETYPE = new Map(STONE_ARCHETYPES.map(a => [a.archetypeId, a.irregularity]));

function mulberry32(seed: number) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function stoneFromManifestEntry(entry: ManifestStoneEntry, instanceSeed: number): StoneSpec {
    return {
        id: `${entry.id}-${(instanceSeed >>> 0).toString(36)}`,
        archetypeId: entry.archetypeId,
        variant: entry.variant,
        name: entry.name,
        rarity: entry.rarity,
        rarityLabel: entry.rarityLabel,
        feel: entry.feel,
        a: entry.a,
        b: entry.b,
        h: entry.h,
        mass: entry.mass,
        density: entry.density,
        dragScale: entry.dragScale,
        wobble: entry.wobble,
        roughness: entry.roughness,
        colorHex: entry.colorHex,
        irregularity: IRREGULARITY_BY_ARCHETYPE.get(entry.archetypeId) ?? 0.06,
        seed: instanceSeed >>> 0,
        glbPath: entry.glbPath,
    };
}

export function instantiateStone(archetype: StoneArchetype, seed: number, exact = false): StoneSpec {
    const rng = mulberry32(seed);
    const scaleA = exact ? 1 : 0.93 + rng() * 0.14;
    const scaleB = exact ? 1 : 0.93 + rng() * 0.14;
    const scaleH = exact ? 1 : 0.91 + rng() * 0.18;
    const a = Number((archetype.a * scaleA).toFixed(5));
    const b = Number((archetype.b * scaleB).toFixed(5));
    const h = Number((archetype.h * scaleH).toFixed(5));
    const mass = Number((archetype.mass * scaleA * scaleB * scaleH).toFixed(5));
    return {
        id: exact ? `${archetype.archetypeId}-default` : `${archetype.archetypeId}-${seed.toString(36)}`,
        archetypeId: archetype.archetypeId,
        name: archetype.name,
        rarity: archetype.rarity,
        rarityLabel: archetype.rarityLabel,
        feel: archetype.feel,
        a, b, h, mass,
        density: archetype.density,
        dragScale: archetype.dragScale,
        wobble: archetype.wobble,
        roughness: archetype.roughness,
        colorHex: archetype.colorHex,
        irregularity: archetype.irregularity,
        seed,
        glbPath: archetype.glbPath,
    };
}

function pickWeighted<T>(items: readonly T[], weights: number[], rng: () => number): T {
    const total = weights.reduce((s, w) => s + w, 0);
    let target = rng() * total;
    for (let i = 0; i < items.length; i++) {
        target -= weights[i];
        if (target <= 0) return items[i];
    }
    return items[items.length - 1];
}

/** Generate naturally mixed riverbank stones (`count` defaults to 5 for unit compat, 34 for 3D shore).
 *  When the Blender manifest is provided, every stone uses its exact baked GLB & measured physics,
 *  sampling strictly without replacement so every pickable stone on the shore is unique. */
export function forageShoreStones(
    careerSkips = 0,
    seed = Math.floor(Math.random() * 0xffffffff),
    count = 5,
    catalog?: readonly ManifestStoneEntry[],
    excludeIds?: ReadonlySet<string>
): StoneSpec[] {
    const rng = mulberry32(seed);
    const rareBonus = Math.min(0.10, careerSkips * 0.0010);
    const fineBonus = Math.min(0.14, careerSkips * 0.0016);

    const byRarity = <T extends { rarity: StoneRarity }>(list: readonly T[]) => ({
        common: list.filter(s => s.rarity === 'common'),
        usable: list.filter(s => s.rarity === 'usable'),
        fine: list.filter(s => s.rarity === 'fine'),
        rare: list.filter(s => s.rarity === 'rare'),
    });

    const useManifest = Boolean(catalog && catalog.length > 0);
    const pools = useManifest ? byRarity(catalog!) : byRarity(STONE_ARCHETYPES);
    const usedIds = new Set<string>();

    const fallbackOrder: Record<StoneRarity, StoneRarity[]> = {
        common: ['common', 'usable', 'fine', 'rare'],
        usable: ['usable', 'common', 'fine', 'rare'],
        fine: ['fine', 'usable', 'rare', 'common'],
        rare: ['rare', 'fine', 'usable', 'common'],
    };

    const pickFrom = (rarity: StoneRarity): StoneSpec => {
        const itemSeed = (seed ^ Math.floor(rng() * 0xffffffff)) >>> 0;
        if (useManifest) {
            const manifestPools = pools as Record<StoneRarity, ManifestStoneEntry[]>;
            // Prefer unseen unique stones first, then remaining unused in this batch (strictly no duplicates while catalog permits)
            const chooseUnused = (preferFresh: boolean): ManifestStoneEntry | undefined => {
                for (const r of fallbackOrder[rarity]) {
                    const candidates = manifestPools[r].filter(
                        entry => !usedIds.has(entry.id) && (!preferFresh || !excludeIds?.has(entry.id))
                    );
                    if (candidates.length > 0) {
                        return candidates[Math.floor(rng() * candidates.length)];
                    }
                }
                return undefined;
            };
            const picked =
                (excludeIds && excludeIds.size > 0 ? chooseUnused(true) : undefined)
                ?? chooseUnused(false)
                ?? catalog![Math.floor(rng() * catalog!.length)];
            usedIds.add(picked.id);
            return stoneFromManifestEntry(picked, itemSeed);
        }

        const archetypePools = pools as Record<StoneRarity, StoneArchetype[]>;
        const pool = archetypePools[rarity].length ? archetypePools[rarity] : STONE_ARCHETYPES;
        const item = pool[Math.floor(rng() * pool.length)];
        return instantiateStone(item, itemSeed);
    };

    const result: StoneSpec[] = [];
    // Guarantee realistic riverbank diversity: blunt rocks + usable skimmers + quality finds + rare chance
    const guaranteed: StoneRarity[] = count >= 24
        ? [
            'common', 'common', 'common', 'common', 'common', 'common', 'common', 'common',
            'usable', 'usable', 'usable', 'usable', 'usable', 'usable',
            'fine', 'fine', 'fine', 'fine', 'fine',
            'rare',
        ]
        : count >= 12
            ? ['common', 'common', 'common', 'common', 'usable', 'usable', 'usable', 'fine', 'fine']
            : ['common', 'usable', 'fine'];

    for (let i = 0; i < Math.min(count, guaranteed.length); i++) {
        result.push(pickFrom(guaranteed[i]));
    }

    const rarities: StoneRarity[] = ['common', 'usable', 'fine', 'rare'];
    const weights = [0.40, 0.30, 0.22 + fineBonus, 0.08 + rareBonus];
    while (result.length < count) {
        const chosenRarity = pickWeighted(rarities, weights, rng);
        result.push(pickFrom(chosenRarity));
    }

    // Shuffle spatial order so players judge thinness & silhouette with their own eyes
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

export function formatStoneDimensions(stone: StoneSpec): string {
    return `${Math.round(stone.a * 2000)} × ${Math.round(stone.b * 2000)} × ${(stone.h * 2000).toFixed(1)} mm · ${Math.round(stone.mass * 1000)} g`;
}
