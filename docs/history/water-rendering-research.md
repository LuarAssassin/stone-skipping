# 湖面渲染调研与长投实验

2026-11-28。掠水的航道宽 32 米、长 64 米。石子接触驱动局部高度场、离水飞溅和解析波纹，水面已有平面反射、透射和焦散。这次对照一串落点的余波、跟随镜头里的夕阳反光，以及石子擦水时留下的痕迹。[当前水面着色器](../../src/rendering/water.ts) · [接触与波纹](../../src/simulation/ripples.ts) · [画质规格](../features/scenes-and-graphics.md)

下文保留优化前的观察与三个实验设计。三项改动现已实现，固定回放的前后帧耗时、远水亮度与尾痕覆盖读数见[水面回归记录](../verification/README.md#长投波纹夕阳反光与尾痕)。

## 开发者原帖与实现

Grok 4.7 Fast 用 X 搜索核对了八位作者的原帖和回复。另补充三位作者的技术拆解，通过 X 公开嵌入核对帖子身份和日期。源码引用给出所读版本。性能结论以掠水的设备测量为准。

- **Dan Greenheck，2026-03-23。** 他的海洋演示对比驻波与向前行进的波。同串里，Elliot Walmsley 觉得两边更像风况不同，真正缺的是船和礁石接触处的碎浪。这是对演示的个人观感，对掠水却很贴切。可以把石子的入水、离水和余波单独连起来看。[Greenheck 的对照](https://x.com/dangreenheck/status/2035934047566774705) · [Walmsley 的反馈](https://x.com/ElliotWalmsley/status/2036048031951290577)
- **Björn Ottosson，2026-05-18。** 他让程序噪声沿流向移动，展示了顺着水流拉伸的纹理。6 月又解释了建造游戏中优先更新变化较大区块的水模拟。前者启发了下文的擦水尾痕，后者提供了按空间分配工作量的例子。本文的分格实验直接使用掠水自己的解析公式。[流动纹理原帖](https://x.com/bjornornorn/status/2056354669849366592) · [分区更新说明](https://x.com/bjornornorn/status/2070405896698511803)
- **Sebastian Aaltonen，2026-02-25。** 他在讨论 MSAA 时指出，高亮材质着色还会产生锯齿。针对掠水的推论是先处理水面细波产生的反光，再判断是否需要付出更高渲染分辨率的成本。下面的滤波实现另有 Filament 源码可查。[X 原帖](https://x.com/SebAaltonen/status/2026748877433344180)
- **Saralie Wagström，2022-09-27。** 她逐层拆解自己的 UE4 湖水材质，提到随距离切换法线纹理的尺度，减轻大面积水面的重复感和噪点。掠水可以用跟随石子的移动镜头检验远景稳定性，同时单独观察近处的波峰。[X 原帖与拆解串](https://x.com/SaralieWagstrom/status/1574797115477434375)
- **Anderson Mancini 与 Martin Renou，2024-11-04。** Mancini 展示了浏览器水面的彩色焦散。Renou 在回复里给出自己的 Three.js 实现，可以直接查折射投影面积如何决定亮度。掠水已有同族算法。Mancini 后来还提到，启用屏幕空间反射和全局光照的另一项演示在较弱设备上开销明显，这只能说明他的演示条件。[Mancini 的演示帖](https://x.com/Andersonmancini/status/1853350218852659547) · [Renou 的回复](https://x.com/martinRenou/status/1853388908295344281) · [焦散着色器，BSD-3-Clause](https://github.com/martinRenou/threejs-caustics/blob/e24fa186406d0dccaa98e2055ebbede80f0350bb/shaders/caustics/water_fragment.glsl#L11-L23) · [Mancini 的性能观察](https://x.com/Andersonmancini/status/2084285898976301089)
- **Cyanilux，2022-09-06。** 公开了场景内的海岸水面，后续文章并排比较用深度纹理和手工 UV 控制沿岸波线的代价。掠水可以用水下深浅控制可见范围，平静湖岸也可以保留大片干净水面。[X 原帖](https://x.com/Cyanilux/status/1567248922975916033) · [作者技术拆解](https://www.cyanilux.com/tutorials/shoreline-shader-breakdown/)
- **Maxime Heckel，2023-12-06。** 展示折射、色散与焦散，随后发表了带交互示例的 WebGL 技术文章。这个案例适合看光纹如何在接收面上变形。在掠水里，浅岸的石头和河床提供了可辨认的参照物。[X 原帖](https://x.com/MaximeHeckel/status/1732429115641246051) · [作者的演示与拆解](https://blog.maximeheckel.com/posts/caustics-in-webgl/)

还有三个适用范围不同的开发案例。Ryan Brucks 的 2020 年说明针对 Unreal 当时替换水面反射的路径。KillPixel Games 用滚动和逐帧贴图表现复古水面。Jean-Baptiste Louis 分享的是 UE5 风格化材质，许可范围未确认。这三例适合作为画面对照。[Brucks 原帖](https://x.com/ShaderBits/status/1309533274528796673) · [KillPixel 原帖](https://x.com/KillPixelGames/status/2059303791061557372) · [Louis 原帖](https://x.com/JBL_GameDev/status/2034259214420304345)

## 一次可以复现的长投

使用游戏内「长投练习」参数、标准扁石、随机种子 271、扰动温度 0。第 49 个接触出现在 2.704 秒。此时第一个落点的解析波纹只有 2.386 秒，仍处在 9 秒寿命内，却已经从传给着色器的列表移除。在首个落点横向 0.502 米处对照，此刻完整列表给出的坡度为 0.0747，截断后为 0。这相当于解析波纹层单独造成约 4.27° 的法线倾角差。水面着色器取这层的坡度计算反光，底层高度场和风雨仍各自贡献法线。这里测的是 CPU 参考值。[长投参数](../../src/app/bootstrap.ts) · [送入渲染器的波纹列表](../../src/rendering/feedback.ts)

在仓库根目录安装依赖后可复核原先的截断时刻与坡度。示例显式取最后 48 组，以便在保留完整余波的新版本上复现旧行为。

```sh
node --import tsx --input-type=module <<'JS'
import { Session } from './src/app/session.ts'
import { extractRipplePackets, evaluateRippleField } from './src/simulation/ripples.ts'

const session = new Session(() => 271)
session.start({ speed: 24, elevation: 2, tilt: 10, roll: 0, spin: 36.7, direction: 0 }, 0)
session.advance(3)
const { contacts, stone } = session.sim
const cutoff = contacts[48].time
const all = contacts.flatMap(contact => extractRipplePackets([contact], stone, cutoff))
const kept = all.slice(-48)
const { x, z } = contacts[0].point
const across = packets => evaluateRippleField(packets, x, z + 0.502, cutoff).gz
console.log({ contactsAtThreeSeconds: contacts.length, cutoff, firstWaveAge: cutoff - contacts[0].time,
  fullSlope: across(all), displayedSlope: across(kept) })
JS
```

## 建议的三个对照实验

### 按位置计算每次落点的波纹

第 3 秒共有 52 条接触记录，现有着色器取最近 48 条，每个水面像素循环检查候选波纹。我们在 CPU 上试了一个变体。将完整的 52 组波纹按传播范围分配给 2 米见方的格子，每个采样点只遍历所在格子的候选，沿用游戏现有的解析公式。同一格内保持原有计算顺序。

- 复现范围为航道的 64 × 32 米。每组波纹的包围盒半径取着色器现用的 `1.48 × waveSpeed × age + 0.12 + 0.35` 米，将与包围盒相交的格子列入候选。
- 512 个格子中，71 个有候选，平均每格 0.58 组，最密的一格有 26 组。固定每格最多 16 组会在这个样本中再次截断波纹。
- 从每个 0.25 米小格的中心取样，共 32,768 个位置。与遍历全部 52 组的 CPU 结果逐项比较，高度及两个方向的坡度最大绝对差均为 0。

**值得先做这一项。** 用同一快照对比第 49 个落点前后，观察首个落点和最新落点，覆盖岸边、密集连跳和航道边界。GPU 原型需把候选列表上传、读取索引及重叠严重时的成本都算进去。固定相机和画质，分别记录 iPhone 与独显桌面上的帧耗时第 95 百分位。以上采样验证的是分格能保留波形，设备帧耗时仍待实测。Cem Yuksel 等人将局部波源合成为水面的研究，以及 Mirko Kunze 单独渲染涟漪法线的 Three.js 小样，也可用来对照另一种实现的成本。[Wave Particles 论文与演示](https://www.cemyuksel.com/research/waveparticles/) · [CheapWater 源码，MIT](https://github.com/mqnc/cheapwater/blob/f892228d701522fb26d8cdbcf0b360767705aedf/index.html#L32-L96)

在跨显卡对照前还应处理一处可移植性问题。当前波前与消散的两处 GLSL `smoothstep` 都把较大的边界放在前面，规范把这种情况列为结果未定义。可用正序边界的互补函数表达同一条下降曲线，再核对出生、波前和消散时刻的 GPU 输出。[GLSL ES 函数规范](https://registry.khronos.org/OpenGL-Refpages/es3.0/html/smoothstep.xhtml)

### 给夕阳下的细波做像素尺度过滤

当前太阳反光叠加窄、宽两层高光，指数固定为 380 和 36。降渲染分辨率后，同一个像素覆盖的水面变大，依然按同一套指数绘制。Bruneton、Neyret 和 Holzschuch 用不同方式表示能分辨的波形和像素内细波的总体反光。可借这个思路，让近处的水纹保有锐利的亮边，让远处难以分辨的细纹汇成连续光带。[海面光照论文](https://doi.org/10.1111/j.1467-8659.2009.01618.x) · [Filament 的高光抗锯齿](https://google.github.io/filament/main/materials.html#materialdefinitions/materialblock/anti-aliasing:specularantialiasing)

先在落日场景做单着色器对照。用像素在湖面上覆盖的范围平滑衰减过密的纹理，再把相应的反光分配到较宽的高光。使用相同天气、相同快照、相同镜头路径，分别查看手机 1 倍像素比与桌面高画质的连续画面。观察远处亮点是否跳动、整条光带是否变暗、近处波峰是否仍清晰。当前项目在真机上能改善多少，需要这组画面和帧耗时才能判断。

Filament 用几何法线在屏幕上的变化估算滤波宽度。掠水的细波主要由片元着色器生成，实验应按程序波纹的波长与像素所覆盖的水面估算，才能顾及那些几何法线没有表达的细节。[Filament 滤波实现，Apache-2.0](https://github.com/google/filament/blob/863e7d72420e99f4efbed8cafa6a343f3407018d/shaders/src/surface_lighting.fs#L101-L121)

### 让擦水尾痕顺着石子出手的方向散开

用 Ottosson 的水流纹理做视觉参照。掠水已经为每一小段接触记录滑行方向、宽度和年龄，绘制尾迹时也有沿轨迹和横跨轨迹两根局部坐标轴。可直接在写入现有尾迹贴图时，让年轻的痕迹沿滑行方向出现细碎明暗，随后随原有泡沫一起衰减。这样不用在整个湖面再采样一层流动噪声，也能保留每一次接触各自的朝向。[尾迹沉积与渲染](../../src/rendering/surface-churn.ts) · [作者流动水纹示例](https://x.com/bjornornorn/status/2056354669849366592)

先在高、均衡档试同一投的浅擦和陡落。慢放中应能辨出浅擦方向，轻柔的最后几跳只留微弱细纹，竖直落水仍接近对称。比较前后一秒的局部亮度和泡沫覆盖，检查是否凭空增加白沫。流畅档可以继续使用现有尾迹。

## 两个需要先用画面复现的光学问题

**倒影边缘。** 如果镜头横移时树影或山脊仍闪烁，可单独试平面反射贴图的多级过滤。项目使用的 Three.js r180 默认关闭渲染目标的 mipmap，修改采样偏移之前，需要启用并计量镜面图每次更新时生成各级贴图的成本。尤其要在手机上比较同分辨率的前后帧耗时。[Three.js r180 渲染目标默认值](https://github.com/mrdoob/three.js/blob/r180/src/core/RenderTarget.js#L49-L60)

**石子出水的轮廓。** 当前透射颜色和深度都来自偏移后的采样位置，负的深度差随后被钳到零，颜色已经选定。如果取到了露出水面的石子，就可能把一部分前景颜色带进水里。Catlike Coding 演示了如何使用背景与水面的深度差识别这种采样，再退回原位置取色。掠水已经有透射深度纹理，可以先在首跳慢放中验证。[作者的前景折射对照](https://catlikecoding.com/unity/tutorials/flow/looking-through-water/)

验收时定格石子半浸没、刚离水和完全离水三帧，检查水中的部分仍有弯折，空气中的轮廓连续。测量深度前要对齐远裁剪距离，当前主相机取 220 米，水面解码深度时取 180 米。[主相机](../../src/rendering/world.ts) · [透射深度解码](../../src/rendering/water.ts)
