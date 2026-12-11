# 掠水 · Stone Skipping

在湖面掷石、拣石和练习投姿的浏览器游戏。TypeScript、Three.js 和 Vite 驱动 4000 Hz 固定步长刚体模拟，实时生成轨迹、涟漪、水花和声景。

## 怎么玩

- 按住湖面向下拉蓄力，左右拖动瞄准，松手投出。原地长按约 1.64 秒也能蓄满。
- 蓄力时白点进入金区即可松手，出手更稳。金区表示时机，力度由同一轨道上的填充表示。
- 「调姿」可调整攻角、侧倾、抛角和旋向。「拣石」可试投或收藏岸边石子。键盘可用 `F` 拣石、`Tab` 展开实验室。
- 切换场景后回岸待投。设备性能差异由自动画质处理，也可在实验室手动选档。

## 本地开发

使用 Node.js 22.12 或更新的 Node 22 版本，与 CI 保持一致。

```sh
npm ci
npm run dev
npm run check
```

[项目文档](docs/README.md) · [贡献指南](CONTRIBUTING.md) · [MIT 许可](LICENSE) · [第三方许可](THIRD_PARTY_NOTICES.md)

水面使用实时高度场和冲量源，属于对真实水体的近似。项目代码采用 [MIT License](LICENSE) 开源，第三方依赖与资源许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
