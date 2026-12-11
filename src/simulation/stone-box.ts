import { MAX_COLLECTION_SIZE, STANDARD_STONE, type StoneSpec } from './stones';

export interface StoneCollection {
    stones: StoneSpec[];
    equippedId: string;
    careerSkips: number;
}

export interface StoneCollectionStore {
    load(): StoneCollection | undefined;
    save(collection: StoneCollection): void;
}

export class StoneBox {
    private readonly store?: StoneCollectionStore;
    stones: StoneSpec[] = [{ ...STANDARD_STONE }];
    equippedId: string = STANDARD_STONE.id;
    careerSkips = 0;
    /** Temporary stone picked from shore for a single try (not yet saved in collection). */
    ephemeral?: StoneSpec;

    constructor(store?: StoneCollectionStore) {
        this.store = store;
        const collection = store?.load();
        if (collection) {
            this.stones = collection.stones;
            this.equippedId = collection.equippedId;
            this.careerSkips = collection.careerSkips;
        }
    }

    get equipped(): StoneSpec {
        if (this.ephemeral) return this.ephemeral;
        return this.stones.find(s => s.id === this.equippedId) ?? this.stones[0] ?? { ...STANDARD_STONE };
    }

    get isUsingEphemeral(): boolean {
        return this.ephemeral !== undefined;
    }

    equipSaved(id: string): StoneSpec | undefined {
        const found = this.stones.find(s => s.id === id);
        if (!found) return undefined;
        this.ephemeral = undefined;
        this.equippedId = found.id;
        this.save();
        return found;
    }

    equipEphemeral(stone: StoneSpec) {
        this.ephemeral = { ...stone };
    }

    collect(stone: StoneSpec): { ok: boolean; reason?: string } {
        if (this.stones.some(s => s.id === stone.id)) {
            this.equipSaved(stone.id);
            return { ok: true };
        }
        if (this.stones.length >= MAX_COLLECTION_SIZE) {
            return { ok: false, reason: `石匣已满（最多 ${MAX_COLLECTION_SIZE} 块），请先放回一块` };
        }
        const copy = { ...stone };
        this.stones.push(copy);
        this.ephemeral = undefined;
        this.equippedId = copy.id;
        this.save();
        return { ok: true };
    }

    remove(id: string): boolean {
        if (this.stones.length <= 1) return false;
        const idx = this.stones.findIndex(s => s.id === id);
        if (idx < 0) return false;
        this.stones.splice(idx, 1);
        if (this.equippedId === id) {
            this.equippedId = this.stones[0].id;
        }
        this.save();
        return true;
    }

    recordResult(stoneId: string, skips: number, distance: number) {
        this.careerSkips += Math.max(0, skips);
        const saved = this.stones.find(s => s.id === stoneId);
        if (saved) {
            if (skips > (saved.bestSkips ?? 0) || (skips === (saved.bestSkips ?? 0) && distance > (saved.bestDistance ?? 0))) {
                saved.bestSkips = skips;
                saved.bestDistance = Number(distance.toFixed(2));
            }
        }
        this.save();
    }

    private save() {
        this.store?.save({
            stones: this.stones,
            equippedId: this.equippedId,
            careerSkips: this.careerSkips,
        });
    }
}
