export type StoneRarity = 'common' | 'usable' | 'fine' | 'rare';

export interface StoneSpec {
    id: string;
    archetypeId: string;
    name: string;
    rarity: StoneRarity;
    rarityLabel: string;
    feel: string;
    /** Semi-axes in metres: length a, width b, half-thickness h */
    a: number;
    b: number;
    h: number;
    mass: number;
    density: number;
    dragScale: number;
    wobble: number;
    roughness: number;
    colorHex: string;
    irregularity: number;
    seed: number;
    glbPath?: string;
    variant?: number;
    bestSkips?: number;
    bestDistance?: number;
}

export interface StoneArchetype {
    archetypeId: string;
    name: string;
    rarity: StoneRarity;
    rarityLabel: string;
    feel: string;
    a: number;
    b: number;
    h: number;
    mass: number;
    density: number;
    dragScale: number;
    wobble: number;
    roughness: number;
    colorHex: string;
    irregularity: number;
    glbPath?: string;
}

export interface ManifestStoneEntry {
    id: string;
    archetypeId: string;
    variant: number;
    name: string;
    rarity: StoneRarity;
    rarityLabel: string;
    feel: string;
    glbPath: string;
    a: number;
    b: number;
    h: number;
    volumeM3: number;
    density: number;
    mass: number;
    dragScale: number;
    wobble: number;
    roughness: number;
    colorHex: string;
    triangles: number;
    fileBytes: number;
}

export interface StoneManifest {
    version: number;
    generatedAt: string;
    count: number;
    stones: ManifestStoneEntry[];
}
