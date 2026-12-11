# Cloudflare 测试发布

[现有测试站](https://stone-skipping-test.rolling-pi-effa93.workers.dev)使用 Workers Static Assets，发布内容为 Vite 的 `dist/`。账号与认证由本地 Cloudflare CLI 管理。

1. 用 Node 22 运行 `npm ci` 和 `npm run check`，确认工作区对应要发布的版本。
2. 在独立临时目录准备以下 `cloudflare.config.ts`，将本次 `dist/` 作为同级 `assets/`。
3. 用 `cf deploy ./assets --dry-run --provision=false` 检查目标，再用 `cf deploy --prebuilt --provision=false` 发布。
4. 记下返回的版本 ID，从测试站取首页和散列资源验证内容与本地产物一致。手机测试加载、长按、切景与回岸。

```ts
export default {
    worker: {
        name: 'stone-skipping-test',
        compatibilityDate: '2026-11-28',
        workersDev: true,
    },
};
```

需要回滚时，在 Cloudflare 的部署历史中选择上一个验证过的版本，重新检查首页和资源引用。
