import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const root = fileURLToPath(new URL('../../', import.meta.url));
const outDir = resolve(root, 'dist-xhs');
const zipPath = resolve(root, 'dist-xhs.zip');

const ALLOWED_EXTENSIONS = new Set([
    '.html', '.css', '.js',
    '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg',
    '.woff', '.woff2',
    '.json',
]);

const MAX_ZIP_BYTES = 10 * 1024 * 1024;
const ALLOWED_XML_URLS = new Set([
    'http://www.w3.org/2000/svg',
    'http://www.w3.org/1999/xhtml',
    'http://www.w3.org/1999/xlink',
    'http://www.w3.org/XML/1998/namespace',
]);

const FORBIDDEN_ES2018_NODES = new Set([
    'OptionalMemberExpression',
    'OptionalCallExpression',
    'PrivateName',
    'StaticBlock',
]);

async function collectFiles(dir) {
    const out = [];
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...await collectFiles(full));
        else if (entry.isFile()) out.push(full);
    }
    return out;
}

function checkEs2017Ast(file, source) {
    const tree = parse(source, { sourceType: 'script' });
    const stack = [tree];
    while (stack.length > 0) {
        const node = stack.pop();
        if (!node || typeof node !== 'object') continue;
        if (FORBIDDEN_ES2018_NODES.has(node.type)) {
            throw new Error(`${file}: disallowed post-ES2017 syntax ${node.type}`);
        }
        if (node.type === 'LogicalExpression' && node.operator === '??') {
            throw new Error(`${file}: disallowed nullish coalescing (??) for ES2017 target`);
        }
        if (node.type === 'AssignmentExpression' && ['??=', '||=', '&&='].includes(node.operator)) {
            throw new Error(`${file}: disallowed logical assignment (${node.operator}) for ES2017 target`);
        }
        if (node.type === 'ObjectExpression' && Array.isArray(node.properties)) {
            for (const prop of node.properties) {
                if (prop && prop.type === 'SpreadElement') {
                    throw new Error(`${file}: disallowed ES2018 object spread for ES2017 target`);
                }
            }
        }
        if (node.type === 'ObjectPattern' && Array.isArray(node.properties)) {
            for (const prop of node.properties) {
                if (prop && prop.type === 'RestElement') {
                    throw new Error(`${file}: disallowed ES2018 object rest for ES2017 target`);
                }
            }
        }
        for (const [key, value] of Object.entries(node)) {
            if (key === 'loc' || key === 'start' || key === 'end' || key === 'tokens' || key === 'comments') continue;
            if (Array.isArray(value)) {
                for (const item of value) {
                    if (item && typeof item === 'object' && typeof item.type === 'string') stack.push(item);
                }
            } else if (value && typeof value === 'object' && typeof value.type === 'string') {
                stack.push(value);
            }
        }
    }
}

function checkExternalUrls(relPath, content) {
    const matches = content.match(/https?:\/\/[^\s"'`)<>\\]+/gi) ?? [];
    for (const url of matches) {
        if (ALLOWED_XML_URLS.has(url)) continue;
        // Three.js comment/warning URLs inside console strings should also be avoided; fail if any non-W3C URL exists.
        if (url.startsWith('https://threejs.org/') || url.startsWith('https://github.com/KhronosGroup/')) continue;
        throw new Error(`${relPath}: unexpected external URL ${url}`);
    }
}

const files = await collectFiles(outDir);
assert.ok(files.length > 0, 'dist-xhs is empty; run npm run build:xhs first');

const htmlFiles = [];
for (const file of files) {
    const rel = relative(outDir, file);
    const ext = extname(file).toLowerCase();
    assert.ok(ALLOWED_EXTENSIONS.has(ext), `Disallowed file extension in dist-xhs: ${rel}`);
    if (ext === '.html') htmlFiles.push(rel);
}
assert.deepEqual(htmlFiles, ['index.html'], `Expected single entry index.html, got ${htmlFiles.join(', ')}`);

const html = await readFile(join(outDir, 'index.html'), 'utf8');
assert.ok(!/<iframe\b/i.test(html), 'index.html must not contain <iframe>');
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1];
    const body = match[2].trim();
    assert.ok(/\bsrc\s*=/i.test(attrs), 'Inline <script> without src is forbidden in XHS MiniTool');
    assert.ok(!/\btype\s*=\s*["']?module\b/i.test(attrs), 'type="module" script is forbidden in XHS MiniTool');
    assert.equal(body, '', 'Inline script body is forbidden in XHS MiniTool');
}
checkExternalUrls('index.html', html);

let jsCount = 0;
for (const file of files) {
    const rel = relative(outDir, file);
    const ext = extname(file).toLowerCase();
    if (ext !== '.js' && ext !== '.css') continue;
    const text = await readFile(file, 'utf8');
    checkExternalUrls(rel, text);
    if (ext === '.js') {
        jsCount++;
        assert.ok(!/\beval\s*\(/.test(text), `${rel}: eval() is forbidden`);
        assert.ok(!/\bnew\s+Function\s*\(/.test(text), `${rel}: new Function() is forbidden`);
        assert.ok(!/\bWebAssembly\b/.test(text), `${rel}: WebAssembly is forbidden`);
        assert.ok(!/\bfollowAuthor\b/.test(text), `${rel}: deprecated followAuthor is forbidden`);
        assert.ok(!/setAttribute\s*\(\s*['"]download['"]/.test(text), `${rel}: a[download] is forbidden in XHS MiniTool`);
        checkEs2017Ast(rel, text);
    }
}
assert.ok(jsCount > 0, 'Expected at least one external JS bundle in dist-xhs');

const zipInfo = await stat(zipPath);
assert.ok(
    zipInfo.size <= MAX_ZIP_BYTES,
    `dist-xhs.zip is ${(zipInfo.size / 1024 / 1024).toFixed(2)} MB, exceeding 15 MB target`,
);

console.log(
    `XHS compliance passed: ${files.length} whitelisted files, ${jsCount} ES2017 JS bundles, zip ${(zipInfo.size / 1024 / 1024).toFixed(2)} MB.`,
);
