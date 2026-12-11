import { defineConfig } from 'vite';

export default defineConfig({
    base: './',
    publicDir: false,
    define: {
        __XHS_MINITOOL__: 'true',
        'process.env.NODE_ENV': '"production"',
    },
    build: {
        outDir: 'dist-xhs',
        emptyOutDir: true,
        target: ['es2017', 'chrome61'],
        cssTarget: 'chrome61',
        assetsInlineLimit: 0,
        sourcemap: false,
        lib: {
            entry: 'src/main.ts',
            formats: ['iife'],
            name: 'StoneSkippingMiniTool',
            fileName: () => 'assets/app.js',
            cssFileName: 'assets/style',
        },
    },
});
