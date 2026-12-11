import { Texture } from 'three';
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { isRecord } from '../data/validation';
import { isXhsMinitool } from './runtime-profile';

interface EncodedBinaryEnvelope {
    base64: string;
}

interface GltfParserInternals {
    json: { images?: Array<{ bufferView?: number; mimeType?: string; uri?: string }> };
    sourceCache: Record<number, Promise<Texture>>;
    getDependency: (type: string, index: number) => Promise<ArrayBuffer>;
    loadImageSource: (sourceIndex: number, loader: unknown) => Promise<Texture>;
}

const patchedLoaders = new WeakSet<GLTFLoader>();

function isEncodedBinaryEnvelope(value: unknown): value is EncodedBinaryEnvelope {
    return isRecord(value) && typeof value.base64 === 'string' && value.base64.length > 0;
}

/** Resolve static asset paths so offline containers (XHS MiniTool) use relative ./assets/... URLs. */
export function resolveAssetUrl(path: string): string {
    if (!isXhsMinitool) return path;
    if (path.startsWith('/')) return `.${path}`;
    return path;
}

export function decodeBase64ToArrayBuffer(base64: string): ArrayBuffer {
    const clean = base64.replace(/\s+/g, '');
    if (typeof atob === 'function') {
        const binary = atob(clean);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes.buffer;
    }
    const buf = Buffer.from(clean, 'base64');
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

export function encodeArrayBufferToDataUrl(buffer: ArrayBuffer, mimeType: string): string {
    const bytes = new Uint8Array(buffer);
    if (typeof btoa === 'function') {
        const chunks: string[] = [];
        const step = 0x8000;
        for (let i = 0; i < bytes.length; i += step) {
            const slice = bytes.subarray(i, i + step);
            chunks.push(String.fromCharCode.apply(null, Array.from(slice)));
        }
        return `data:${mimeType};base64,${btoa(chunks.join(''))}`;
    }
    return `data:${mimeType};base64,${Buffer.from(bytes).toString('base64')}`;
}

function loadDataUrlTexture(dataUrl: string): Promise<Texture> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
            const texture = new Texture(image);
            texture.needsUpdate = true;
            resolve(texture);
        };
        image.onerror = () => reject(new Error('Failed to decode embedded GLB image via data URI'));
        image.src = dataUrl;
    });
}

function isGltfParserInternals(value: unknown): value is GltfParserInternals {
    return isRecord(value)
        && isRecord(value.json)
        && isRecord(value.sourceCache)
        && typeof value.getDependency === 'function'
        && typeof value.loadImageSource === 'function';
}

/**
 * In Xiaohongshu MiniTool WKWebView, Three.js's default `ImageBitmapLoader` calls `fetch('blob:...')`,
 * which is blocked by container CSP `connect-src`, silently leaving GLB materials untextured (`map = null`).
 * Decode embedded GLB image bufferViews directly through `<img>` + `data:` URI instead.
 */
function ensureXhsDataUriTextureLoader(loader: GLTFLoader) {
    if (patchedLoaders.has(loader)) return;
    patchedLoaders.add(loader);
    loader.register(rawParser => {
        if (!isGltfParserInternals(rawParser)) {
            return { name: 'XHS_DATA_URI_TEXTURE_DECODER' };
        }
        const parser = rawParser;
        const origLoadImageSource = parser.loadImageSource.bind(parser);
        parser.loadImageSource = function xhsLoadImageSource(sourceIndex: number, texLoader: unknown) {
            if (parser.sourceCache[sourceIndex] !== undefined) {
                return parser.sourceCache[sourceIndex].then(tex => tex.clone());
            }
            const sourceDef = parser.json.images?.[sourceIndex];
            if (!sourceDef || sourceDef.bufferView === undefined) {
                return origLoadImageSource(sourceIndex, texLoader);
            }
            const mime = sourceDef.mimeType || 'image/webp';
            const promise = parser.getDependency('bufferView', sourceDef.bufferView)
                .then(bufferView => loadDataUrlTexture(encodeArrayBufferToDataUrl(bufferView, mime)));
            parser.sourceCache[sourceIndex] = promise;
            return promise;
        };
        return { name: 'XHS_DATA_URI_TEXTURE_DECODER' };
    });
}

async function fetchEncodedJsonArrayBuffer(path: string): Promise<ArrayBuffer | undefined> {
    const url = `${resolveAssetUrl(path)}.json`;
    const response = await fetch(url);
    if (!response.ok) return undefined;
    const parsed: unknown = await response.json();
    if (!isEncodedBinaryEnvelope(parsed)) return undefined;
    return decodeBase64ToArrayBuffer(parsed.base64);
}

/** Load a GLB asset directly on Web, or decode from whitelisted .glb.json envelope in XHS MiniTool. */
export async function loadGlbAsset(loader: GLTFLoader, path: string): Promise<GLTF | undefined> {
    if (!isXhsMinitool) {
        return loader.loadAsync(path);
    }
    ensureXhsDataUriTextureLoader(loader);
    const buffer = await fetchEncodedJsonArrayBuffer(path);
    if (!buffer) return undefined;
    return loader.parseAsync(buffer, '');
}

/** Fetch an audio sample as ArrayBuffer directly on Web, or from whitelisted .mp3.json in XHS MiniTool. */
export async function fetchAudioArrayBuffer(path: string): Promise<ArrayBuffer | undefined> {
    if (!isXhsMinitool) {
        const res = await fetch(path);
        if (!res.ok) return undefined;
        return res.arrayBuffer();
    }
    return fetchEncodedJsonArrayBuffer(path);
}
