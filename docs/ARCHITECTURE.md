# 代码与数据流

浏览器从 [main.ts](../src/main.ts) 载入样式，进入 [bootstrap.ts](../src/app/bootstrap.ts)。宿主接线连接投掷、场景、界面、相机和声景。

| 目录 | 职责 |
| --- | --- |
| [app](../src/app/) | 应用编排、投掷会话和时钟、开发审查入口 |
| [simulation](../src/simulation/) | 刚体、接触、投掷快照、石子与石匣、可重现的水场与飞溅数据 |
| [adapters](../src/adapters/) 与 [data](../src/data/) | 浏览器存档、资源读取与共享数据校验 |
| [input](../src/input/) | 将指针位置、时间和起始投姿变成蓄力预览与出手参数 |
| [ui](../src/ui/) | HTML 界面、触屏与桌面布局、战绩和实验室 |
| [rendering](../src/rendering/) | Three.js 场景、石子与环境资产、画质档位、GPU 水场和效果。主题与场景布置数据分别放在 [scene-themes](../src/rendering/scene-themes/) 和 [scene-layouts](../src/rendering/scene-layouts/) |
| [camera](../src/camera/) 与 [audio](../src/audio/) | 由会话驱动的镜头和 Web Audio 声景 |
| [tests](../tests/) 与 [tools](../tools/) | 离线测试、浏览器回归、数值分析和 Blender 资产生成 |

## 一次投掷

1. 湖面交互生成目标出手参数。会话用随机种子和当前温度采样一次，产出 v1 快照。重放直接使用快照里的实际参数。
2. 会话按 4000 Hz 固定物理步推进石子与接触，积累 120 Hz 的水面命令。回放速度改变推进率，展示时钟供镜头和效果使用。
3. 渲染消费接触、位姿和水面命令。画质档位调整像素比、水网格与光学成本。接触、跳数和距离由模拟计算。
4. 结算消费模拟结果并生成教学提示，同力度复投使用独立的零扰动参数。切景将本轮状态重置到岸边。

## 资产与诊断

`public/assets/` 随构建静态分发，Blender 清单描述场景与石子资源。`npm run build` 先恢复基础石子 GLB，再做类型检查与打包。日常验证见[回归验证](verification/README.md)。开发模式可用 `window.waterReview`、`?reference=` 和 `?benchmark=1` 检查场景。

[初始仓库迁移记录](history/initial-migration.md)保存早期路径、提交与验证快照。
