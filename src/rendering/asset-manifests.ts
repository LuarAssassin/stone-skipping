import { isFiniteNumber, isRecord } from '../data/validation';

export function scenePackFiles(value: unknown, packId: string): ReadonlySet<string> | undefined {
    if (!isRecord(value) || value.version !== 1 || value.packId !== packId || !Array.isArray(value.assets)) return;
    const files = new Set<string>();
    const assets: unknown[] = value.assets;
    for (const asset of assets) {
        if (!isRecord(asset) || typeof asset.file !== 'string' || !/^[\w-]+\.glb$/.test(asset.file)) return;
        files.add(asset.file);
    }
    return files;
}

const shoreTexture = /^\/assets\/shore\/[\w-]+\.(?:webp|png|jpe?g)$/i;
const shoreModel = /^\/assets\/shore\/[\w-]+\.glb$/i;
const textureChannels = ['albedo', 'normal', 'roughness', 'ao'] as const;

export function parseShoreBedManifest(value: unknown) {
    if (!isRecord(value) || value.version !== 1) return;
    const tileSizeMeters = isFiniteNumber(value.tileSizeMeters) && value.tileSizeMeters > 0
        ? value.tileSizeMeters : 1.2;

    const textures: Partial<Record<(typeof textureChannels)[number], string>> = {};
    if (isRecord(value.textures)) {
        for (const channel of textureChannels) {
            const path = value.textures[channel];
            if (typeof path === 'string' && shoreTexture.test(path)) textures[channel] = path;
        }
    }
    const entries: unknown[] = Array.isArray(value.pebbles) ? value.pebbles : [];
    const pebbles = entries.flatMap(entry =>
        isRecord(entry) && typeof entry.glbPath === 'string' && shoreModel.test(entry.glbPath) ? [entry.glbPath] : [],
    );
    return { tileSizeMeters, textures, pebbles };
}
