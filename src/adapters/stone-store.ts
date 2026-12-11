import { isFiniteNumber, isRecord } from '../data/validation';
import type { StoneCollection, StoneCollectionStore } from '../simulation/stone-box';
import { isStoneSpec } from '../simulation/stone-data';
import { MAX_COLLECTION_SIZE, STANDARD_STONE } from '../simulation/stones';
import { readStoredString, writeStoredString } from './xhs-bridge';

const key = 'stone-skipping-box-v1';

export function parseStoneCollection(value: unknown): StoneCollection | undefined {
    if (!isRecord(value)) return;
    const ids = new Set<string>();
    const stones = (Array.isArray(value.stones) ? value.stones : []).filter(isStoneSpec).filter(stone => {
        if (ids.has(stone.id)) return false;
        ids.add(stone.id);
        return true;
    }).slice(0, MAX_COLLECTION_SIZE);
    const first = stones[0] ?? { ...STANDARD_STONE };
    const equipped = stones.find(stone => stone.id === value.equippedId) ?? first;
    return {
        stones: stones.length > 0 ? stones : [first],
        equippedId: equipped.id,
        careerSkips: isFiniteNumber(value.careerSkips) ? Math.max(0, Math.floor(value.careerSkips)) : 0,
    };
}

export const browserStoneStore: StoneCollectionStore = {
    load() {
        try {
            const raw = readStoredString(key);
            return raw ? parseStoneCollection(JSON.parse(raw)) : undefined;
        } catch {
            return undefined;
        }
    },
    save(collection) {
        writeStoredString(key, JSON.stringify(collection));
    },
};
