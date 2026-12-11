import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStoneCollection } from '../src/adapters/stone-store';
import { parseShoreBedManifest, scenePackFiles } from '../src/rendering/asset-manifests';
import { parseSnapshot, sampleThrow } from '../src/simulation/launch-randomness';
import { DEFAULT } from '../src/simulation/physics';
import { StoneBox, type StoneCollection } from '../src/simulation/stone-box';
import { parseStoneManifest } from '../src/simulation/stone-data';
import { MAX_COLLECTION_SIZE, STANDARD_STONE } from '../src/simulation/stones';

test('version 1 snapshot keeps absent optional fields and rejects malformed nested data', () => {
    const legacy = sampleThrow(DEFAULT, 0, 271);
    assert.deepEqual(parseSnapshot(JSON.stringify(legacy)), legacy);
    const current = sampleThrow({ ...DEFAULT, roll: -3 }, 1, 271, STANDARD_STONE);
    assert.deepEqual(parseSnapshot(JSON.stringify(current)), current);
    for (const patch of [
        { target: null },
        { sampled: { ...legacy.sampled, tilt: '6' } },
        { seed: -1 },
        { stone: { ...STANDARD_STONE, mass: 0 } },
        { stone: { ...STANDARD_STONE, glbPath: '/assets/stones/../other.glb' } },
        { visual: { seed: 271, sheet: 0.8 } },
    ]) {
        assert.throws(() => parseSnapshot(JSON.stringify({ ...legacy, ...patch })));
    }
});

test('older stone collection can omit cosmetic model and record fields and recovers around invalid entries', () => {
    const { glbPath, ...legacy } = STANDARD_STONE;
    const favorite = { ...legacy, id: 'favorite', bestSkips: 8, bestDistance: 12.4 };
    const stones = [null, legacy, favorite, favorite, { ...legacy, id: 'broken', a: 0 }];
    const collection = parseStoneCollection({ stones, equippedId: 'favorite', careerSkips: 42 });
    assert.deepEqual(collection, { stones: [legacy, favorite], equippedId: 'favorite', careerSkips: 42 });
    const full = parseStoneCollection({
        stones: Array.from({ length: MAX_COLLECTION_SIZE + 2 }, (_, index) => ({ ...legacy, id: `stone-${index}` })),
        equippedId: 'stone-9',
    });
    assert.equal(full?.stones.length, MAX_COLLECTION_SIZE);
    assert.equal(full?.equippedId, 'stone-0');
    assert.equal(parseStoneCollection({ stones: [null] })?.equippedId, STANDARD_STONE.id);

    let saved: StoneCollection | undefined;
    const box = new StoneBox({
        load: () => collection,
        save: value => { saved = structuredClone(value); },
    });
    assert.equal(box.equipped.id, 'favorite');
    box.equipEphemeral({ ...legacy, id: 'trial' });
    box.recordResult('favorite', 9, 20);
    assert.equal(saved?.careerSkips, 51);
    assert.equal(saved?.equippedId, 'favorite');
    assert.equal(saved?.stones[1]?.bestSkips, 9);
});

test('shipped Blender manifests pass validation and malformed resource entries fall back', () => {
    const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
    const catalog = parseStoneManifest(read('../public/assets/stones/manifest.json'));
    assert.ok(catalog);
    assert.ok(catalog.count >= 96);
    assert.equal(parseStoneManifest({ ...catalog, stones: [null] }), undefined);

    const fuji = read('../public/assets/scenes/fuji/manifest.json');
    assert.ok(scenePackFiles(fuji, 'fuji')?.has('mount_fuji_peak.glb'));
    assert.equal(scenePackFiles(fuji, 'kyoto'), undefined);
    assert.equal(scenePackFiles({ version: 1, packId: 'fuji', assets: [{ file: '../alien.glb' }] }, 'fuji'), undefined);

    const shore = parseShoreBedManifest(read('../public/assets/shore/manifest.json'));
    assert.ok(shore?.textures.normal?.endsWith('.png') && shore.pebbles.length > 0);
    assert.deepEqual(parseShoreBedManifest({
        version: 1,
        tileSizeMeters: -1,
        textures: { albedo: '/assets/shore/shore_albedo.webp', normal: 'invalid' },
        pebbles: [{ glbPath: '/assets/shore/pebble_01.glb' }, null],
    }), { tileSizeMeters: 1.2, textures: { albedo: '/assets/shore/shore_albedo.webp' }, pebbles: ['/assets/shore/pebble_01.glb'] });
});
