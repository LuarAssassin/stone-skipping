# 掠水 · Stone Skipping

基于 TypeScript、Three.js 与 Vite 的浏览器打水漂物理小游戏，采用 4000 Hz 固定步长刚体模拟与实时水面高度场、涟漪、水花及声景。

**在线试玩**：[skip.vuslat.dev](https://skip.vuslat.dev/)

## 玩法

- 按住湖面向下拉蓄力、左右拖动瞄准，松手投出。
- 白点进入金区松手可获得更稳的出手时机。
- 「调姿」可微调攻角、侧倾、抛角与旋向；「拣石」（`F`）可挑选岸边石子；`Tab` 打开参数实验室。

## 本地运行

需要 Node.js 22.12+：

```sh
npm ci
npm run dev
```

常用校验：

```sh
npm run check
npm run check:browser
```

## 许可

代码采用 [MIT License](LICENSE) 开源；第三方依赖与资源许可详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。欢迎通过 [Issues](https://github.com/LuarAssassin/stone-skipping/issues) 与 [PR](CONTRIBUTING.md) 参与贡献。
