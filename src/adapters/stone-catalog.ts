import { parseStoneManifest } from '../simulation/stone-data';
import { resolveAssetUrl } from './asset-transport';

export async function loadStoneManifest() {
    const response = await fetch(resolveAssetUrl('/assets/stones/manifest.json'));
    if (!response.ok) return [];
    return parseStoneManifest(await response.json())?.stones ?? [];
}
