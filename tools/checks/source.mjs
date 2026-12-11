import { readFileSync, readdirSync } from 'node:fs';
import { extname, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const root = fileURLToPath(new URL('../../', import.meta.url));
const legacyLimits = JSON.parse(readFileSync(new URL('./source-limits.json', import.meta.url), 'utf8'));
const limit = 400;
const issues = [];
const seen = new Set();
const code = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.css']);
const metadata = new Set(['loc', 'start', 'end', 'extra', 'comments', 'tokens', 'leadingComments', 'trailingComments', 'innerComments']);
const core = new Set(['src/simulation', 'src/data']);
const browserGlobals = new Set(['window', 'document', 'localStorage', 'sessionStorage', 'fetch', 'WebGLRenderer']);
const testAPIs = new Set(['test', 'describe', 'it', 'suite']);

function report(file, line, column, message) {
    issues.push(`${file}:${line}:${column} ${message}`);
}

function walk(node, visit) {
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') return;
    visit(node);
    for (const [key, value] of Object.entries(node)) {
        if (metadata.has(key)) continue;
        if (Array.isArray(value)) value.forEach(child => walk(child, visit));
        else walk(value, visit);
    }
}

function moduleSpecifier(node) {
    switch (node.type) {
        case 'ImportDeclaration':
        case 'ExportNamedDeclaration':
        case 'ExportAllDeclaration':
        case 'ImportExpression':
            return node.source;
        case 'TSImportType':
            return node.argument;
        case 'CallExpression':
            if (node.callee.type === 'Import' || node.callee.name === 'require') return node.arguments[0];
    }
    return undefined;
}

function checkSyntax(file, source) {
    let tree;
    try {
        tree = parse(source, {
            sourceType: 'unambiguous',
            plugins: file.endsWith('.tsx') ? ['typescript', 'jsx'] : ['typescript'],
            createImportExpressions: true,
        });
    } catch (error) {
        report(file, error.loc?.line ?? 1, (error.loc?.column ?? 0) + 1, error.message);
        return;
    }
    const owner = file.split('/').slice(0, 2).join('/');
    const scanCore = core.has(owner);
    const test = file.startsWith('tests/');
    const emit = (node, message) => report(file, node.loc.start.line, node.loc.start.column + 1, message);

    for (const comment of tree.comments ?? []) {
        if (/@ts-(?:ignore|nocheck)\b/.test(comment.value)) {
            emit(comment, '保留类型检查，请修复类型或在边界处校验输入。');
        }
    }
    walk(tree, node => {
        if (node.type === 'TSAnyKeyword') emit(node, '显式 any 绕过类型检查，请使用具体类型或 unknown 加校验。');
        if ((node.type === 'TSAsExpression' || node.type === 'TSTypeAssertion')
            && node.expression.typeAnnotation?.type === 'TSUnknownKeyword') {
            emit(node, '二次强转绕过类型检查，请使用数据校验或收窄接口。');
        }
        if (test && ['MemberExpression', 'OptionalMemberExpression'].includes(node.type)
            && testAPIs.has(node.object.name) && ['skip', 'todo'].includes(node.property.name ?? node.property.value)) {
            emit(node, '测试用例须执行，请修复或移除失效用例。');
        }
        if (!scanCore) return;

        if (node.type === 'Identifier' && browserGlobals.has(node.name)) {
            emit(node, '浏览器与 WebGL 调用属于宿主或渲染层，请把数据传入模拟。');
        }
        const specifier = moduleSpecifier(node);
        if (!specifier) return;
        if (specifier.type !== 'StringLiteral') {
            emit(node, '核心导入需要静态路径，以便检查依赖方向。');
            return;
        }
        const name = specifier.value;
        if (name === 'three' && owner === 'src/simulation') return;
        if (name.startsWith('.')) {
            const target = relative(root, resolve(root, dirname(file), name)).split(sep).slice(0, 2).join('/');
            if (target === owner || (owner === 'src/simulation' && target === 'src/data')) return;
        }
        emit(node, `核心模块不能导入 ${name}，请将共享数据下移或由宿主注入。`);
    });
}

function checkDirectory(directory) {
    for (const entry of readdirSync(resolve(root, directory), { withFileTypes: true })) {
        const file = `${directory}/${entry.name}`;
        if (entry.isDirectory()) {
            if (file !== 'tools/blender') checkDirectory(file);
            continue;
        }
        if (!entry.isFile() || !code.has(extname(file))) continue;
        const source = readFileSync(resolve(root, file), 'utf8');
        const lines = source === '' ? 0 : source.replace(/\r?\n$/, '').split(/\r?\n/).length;
        const cap = legacyLimits[file] ?? limit;
        if (file in legacyLimits) {
            seen.add(file);
            if (lines <= limit) report(file, 1, 1, '本文件已达到默认行数上限，请清理旧例外。');
        }
        if (lines > cap) report(file, cap + 1, 1, `文件有 ${lines} 行，上限为 ${cap}，请按职责拆分。`);
        if (extname(file) !== '.css') checkSyntax(file, source);
    }
}

for (const directory of ['src', 'tests', 'tools']) checkDirectory(directory);
for (const file of Object.keys(legacyLimits)) {
    if (!seen.has(file)) report('tools/checks/source-limits.json', 1, 1, `旧例外 ${file} 已失效，请删除。`);
}
if (issues.length) {
    console.error(issues.join('\n'));
    process.exitCode = 1;
} else {
    console.log('Source: dependency direction, syntax and file size checked.');
}
