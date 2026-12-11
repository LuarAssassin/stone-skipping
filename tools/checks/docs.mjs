import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import GithubSlugger from 'github-slugger';
import { fromMarkdown } from 'mdast-util-from-markdown';

const root = fileURLToPath(new URL('../../', import.meta.url));
const issues = [];
const documents = new Map();

function report(file, line, message) {
    issues.push(`${relative(root, file)}:${line} ${message}`);
}

function walk(node, visit) {
    visit(node);
    for (const child of node.children ?? []) walk(child, visit);
}

function headingText(node) {
    return node.value ?? node.alt ?? (node.children ?? []).map(headingText).join('');
}

function readDocument(file) {
    if (documents.has(file)) return documents.get(file);
    const tree = fromMarkdown(readFileSync(file, 'utf8'));
    const slugger = new GithubSlugger();
    const anchors = new Set();
    walk(tree, node => {
        if (node.type === 'heading') anchors.add(slugger.slug(headingText(node)));
        if (node.type === 'html') {
            for (const [, anchor] of node.value.matchAll(/<(?:a|h[1-6])\b[^>]*\b(?:id|name)=["']([^"']+)["']/gi)) {
                anchors.add(anchor);
            }
        }
    });
    const document = { tree, anchors };
    documents.set(file, document);
    return document;
}

function collectMarkdown(directory, depth) {
    const files = [];
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) {
            if (depth >= 3) report(path, 1, '文档目录超出三级，请移到上一级。');
            files.push(...collectMarkdown(path, depth + 1));
        } else if (entry.isFile() && extname(path) === '.md') {
            files.push(path);
        }
    }
    return files;
}

function validateLink(source, { url, position }) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return;
    const line = position.start.line;
    try {
        const link = url.startsWith('/') ? new URL(`.${url}`, pathToFileURL(root)) : new URL(url, pathToFileURL(source));
        const file = fileURLToPath(link);
        const path = relative(root, file);
        if (path === '..' || path.startsWith(`..${sep}`) || !existsSync(file)) {
            report(source, line, `找不到仓库内链接目标 ${url}，请更新相对路径。`);
        } else if (link.hash && extname(file) === '.md' && !readDocument(file).anchors.has(decodeURIComponent(link.hash.slice(1)))) {
            report(source, line, `找不到标题锚点 ${url}，请定位到现有标题。`);
        }
    } catch {
        report(source, line, `无法解析链接 ${url}，请检查路径和转义。`);
    }
}

const docsDir = resolve(root, 'docs');
const files = [
    ...readdirSync(root).filter(file => extname(file) === '.md').map(file => resolve(root, file)),
    ...(existsSync(docsDir) ? collectMarkdown(docsDir, 1) : []),
];
for (const file of files) {
    walk(readDocument(file).tree, node => {
        if (node.type === 'link' || node.type === 'image' || node.type === 'definition') validateLink(file, node);
    });
}
if (issues.length) {
    console.error(issues.join('\n'));
    process.exitCode = 1;
} else {
    console.log(`Documentation: ${files.length} Markdown files checked.`);
}
