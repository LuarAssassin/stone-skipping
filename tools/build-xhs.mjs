import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const publicAssets = resolve(root, 'public/assets');
const outDir = resolve(root, 'dist-xhs');
const outAssets = resolve(outDir, 'assets');
const zipPath = resolve(root, 'dist-xhs.zip');

const CURATED_STONE_IDS = new Set([
    'standard_01',
    'thin_shale_01',
    'willow_leaf_01',
    'jade_river_flat_01',
    'master_disc_01',
    'plunge_boulder_01',
]);

async function writeBase64Json(srcFile, destFile, mime) {
    const raw = await readFile(srcFile);
    await writeFile(destFile, JSON.stringify({ mime, base64: raw.toString('base64') }));
}

async function packageBaseStone() {
    const rawBase64 = (await readFile(join(publicAssets, 'stone.glb.base64'), 'utf8')).replace(/\s+/g, '');
    await writeFile(
        join(outAssets, 'stone.glb.json'),
        JSON.stringify({ mime: 'model/gltf-binary', base64: rawBase64 }),
    );
}

async function packageStones() {
    const srcDir = join(publicAssets, 'stones');
    const dstDir = join(outAssets, 'stones');
    await mkdir(dstDir, { recursive: true });
    const manifest = JSON.parse(await readFile(join(srcDir, 'manifest.json'), 'utf8'));
    const kept = manifest.stones.filter(stone => CURATED_STONE_IDS.has(stone.id));
    for (const stone of kept) {
        const fileName = stone.glbPath.split('/').pop();
        await writeBase64Json(join(srcDir, fileName), join(dstDir, `${fileName}.json`), 'model/gltf-binary');
    }
    const filteredManifest = {
        ...manifest,
        count: kept.length,
        stones: kept,
    };
    await writeFile(join(dstDir, 'manifest.json'), JSON.stringify(filteredManifest));
}

async function packageShore() {
    const srcDir = join(publicAssets, 'shore');
    const dstDir = join(outAssets, 'shore');
    await mkdir(dstDir, { recursive: true });
    await copyFile(join(srcDir, 'manifest.json'), join(dstDir, 'manifest.json'));

    for (const tex of ['shore_albedo.webp', 'shore_ao.webp', 'shore_roughness.webp']) {
        await copyFile(join(srcDir, tex), join(dstDir, tex));
    }

    const normalSrc = join(srcDir, 'shore_normal.png');
    const normalDst = join(dstDir, 'shore_normal.png');
    try {
        execFileSync('sips', ['-Z', '512', normalSrc, '--out', normalDst], { stdio: 'ignore' });
    } catch {
        await copyFile(normalSrc, normalDst);
    }

    const entries = await readdir(srcDir);
    for (const name of entries) {
        if (extname(name) === '.glb') {
            await writeBase64Json(join(srcDir, name), join(dstDir, `${name}.json`), 'model/gltf-binary');
        }
    }
}

async function packageJiangnanScene() {
    const srcDir = join(publicAssets, 'scenes/jiangnan');
    const dstDir = join(outAssets, 'scenes/jiangnan');
    await mkdir(dstDir, { recursive: true });
    await copyFile(join(srcDir, 'manifest.json'), join(dstDir, 'manifest.json'));
    const entries = await readdir(srcDir);
    for (const name of entries) {
        if (extname(name) === '.glb') {
            await writeBase64Json(join(srcDir, name), join(dstDir, `${name}.json`), 'model/gltf-binary');
        }
    }
    const horizonDir = join(outAssets, 'horizons');
    await mkdir(horizonDir, { recursive: true });
    await copyFile(join(publicAssets, 'horizons/jiangnan_skyline.webp'), join(horizonDir, 'jiangnan_skyline.webp'));
}

async function packageAudio() {
    const srcDir = join(publicAssets, 'audio');
    const dstDir = join(outAssets, 'audio');
    await mkdir(dstDir, { recursive: true });
    const entries = await readdir(srcDir);
    for (const name of entries) {
        if (extname(name) === '.mp3') {
            await writeBase64Json(join(srcDir, name), join(dstDir, `${name}.json`), 'audio/mpeg');
        }
    }
}

async function finalizeHtml() {
    const htmlPath = join(outDir, 'index.html');
    const classicHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>掠水</title>
  <style>
    html, body { height: 100%; margin: 0; padding: 0; background: #0a1426; color: #eef4ff; }
    #app { height: 100%; margin: 0; padding: 0; background: transparent; }
    body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; overflow: hidden; }
    .xhs-boot-shell { position: fixed; top: 0; right: 0; bottom: 0; left: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: linear-gradient(180deg, #0c172b 0%, #132542 58%, #091222 100%); text-align: center; }
    .xhs-boot-title { font-size: 32px; font-weight: 500; letter-spacing: 0.24em; padding-left: 0.24em; color: #f4f8ff; }
    .xhs-boot-sub { margin-top: 12px; font-size: 13px; letter-spacing: 0.08em; color: rgba(216, 230, 255, 0.72); }
  </style>
  <link rel="stylesheet" href="./assets/style.css" />
</head>
<body>
  <div id="app">
    <div class="xhs-boot-shell" aria-live="polite">
      <div class="xhs-boot-title">掠水</div>
      <div class="xhs-boot-sub">正在铺开月下静湖…</div>
    </div>
  </div>
  <script src="./assets/app.js"></script>
</body>
</html>
`;
    await writeFile(htmlPath, classicHtml, 'utf8');
}

async function sumBytes(dir) {
    let total = 0;
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) total += await sumBytes(full);
        else total += (await stat(full)).size;
    }
    return total;
}

function mb(bytes) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function buildZip() {
    await rm(zipPath, { force: true });
    execFileSync('zip', ['-r', '-9', '-X', '-q', zipPath, '.'], { cwd: outDir });
}

execFileSync('npx', ['vite', 'build', '--config', 'vite.xhs.config.ts'], {
    cwd: root,
    stdio: 'inherit',
});
await finalizeHtml();
await mkdir(outAssets, { recursive: true });
await Promise.all([
    packageBaseStone(),
    packageStones(),
    packageShore(),
    packageJiangnanScene(),
    packageAudio(),
]);
await buildZip();

const unpacked = await sumBytes(outDir);
const zipped = (await stat(zipPath)).size;
console.log(`XHS MiniTool build complete:`);
console.log(`  Directory: ${relative(root, outDir)} (${mb(unpacked)})`);
console.log(`  Archive:   ${relative(root, zipPath)} (${mb(zipped)})`);
