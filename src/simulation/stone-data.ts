import { isFiniteNumber, isNonnegativeInteger, isRecord } from '../data/validation';
import type { ManifestStoneEntry, StoneManifest, StoneSpec } from './stone-types';

const positiveFields = ['a', 'b', 'h', 'mass', 'density', 'dragScale'] as const;
const labelFields = ['id', 'archetypeId', 'name', 'rarityLabel', 'feel'] as const;
const catalogPath = /^\/assets\/stones\/[\w-]+\.glb$/;

function isBaseStone(value: Record<string, unknown>): boolean {
    const { rarity, roughness, wobble, colorHex } = value;
    return labelFields.every(key => typeof value[key] === 'string')
        && positiveFields.every(key => isFiniteNumber(value[key]) && value[key] > 0)
        && (rarity === 'common' || rarity === 'usable' || rarity === 'fine' || rarity === 'rare')
        && isFiniteNumber(roughness) && isFiniteNumber(wobble)
        && typeof colorHex === 'string' && /^#[\da-f]{6}$/i.test(colorHex);
}

export function isStoneSpec(value: unknown): value is StoneSpec {
    if (!isRecord(value) || !isBaseStone(value)) return false;
    const { irregularity, seed, variant, glbPath, bestSkips, bestDistance } = value;
    return isFiniteNumber(irregularity)
        && isNonnegativeInteger(seed) && seed <= 0xffffffff
        && (variant === undefined || isNonnegativeInteger(variant))
        && (glbPath === undefined || (typeof glbPath === 'string'
            && (glbPath === '/assets/stone.glb' || catalogPath.test(glbPath))))
        && (bestSkips === undefined || isNonnegativeInteger(bestSkips))
        && (bestDistance === undefined || (isFiniteNumber(bestDistance) && bestDistance >= 0));
}

function isCatalogEntry(value: unknown): value is ManifestStoneEntry {
    if (!isRecord(value) || !isBaseStone(value)) return false;
    const { variant, glbPath, volumeM3, triangles, fileBytes } = value;
    return isNonnegativeInteger(variant)
        && typeof glbPath === 'string' && catalogPath.test(glbPath)
        && isFiniteNumber(volumeM3) && volumeM3 > 0
        && isNonnegativeInteger(triangles) && triangles > 0
        && isNonnegativeInteger(fileBytes) && fileBytes > 0;
}

export function parseStoneManifest(value: unknown): StoneManifest | undefined {
    if (!isRecord(value) || value.version !== 1 || typeof value.generatedAt !== 'string') return;
    const { stones, count, generatedAt } = value;
    if (!Array.isArray(stones) || stones.length === 0 || stones.length !== count || !stones.every(isCatalogEntry)) return;
    if (new Set(stones.map(stone => stone.id)).size !== stones.length) return;
    return { version: 1, generatedAt, count, stones };
}
