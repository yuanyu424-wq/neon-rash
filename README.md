# NEON RASH — 赛博暴力摩托

一个科幻暴力风格的网页端 3D 摩托格斗竞速游戏。没有使用任何外部美术/音频资源——所有纹理、模型、粒子与音效均为程序化生成。

技术栈：**Three.js** + **TypeScript** + **Vite**（含 `UnrealBloomPass` 泛光后处理）。

## 快速开始

```bash
npm install
npm run dev        # 开发服务器 → http://localhost:5173
```

生产构建 / 预览：

```bash
npm run build      # 产物输出到 dist/
npm run preview    # 预览构建产物
npm run typecheck  # 仅类型检查
```

部署到 GitHub Pages（构建并推送到 `gh-pages` 分支，需先 `gh auth login`）：

```bash
./deploy.sh
```

> 线上地址：<https://yuanyu424-wq.github.io/neon-rash/>

## 玩法

在无尽赛博高速公路上与敌对骑手飙车，用**链刃**和**震荡波**把对手连人带车轰下赛道。每清空一波敌人进入下一波，敌人会越来越快、越来越多、越来越扛揍。

- 击败敌人 → 得分（K.O.）
- 被敌人击中 → 扣血，血量归零即游戏结束
- 最高 K.O. 记录保存在 `localStorage`

## 操作

| 按键 | 动作 |
| --- | --- |
| `W` / `↑` | 加速 |
| `S` / `↓` | 刹车 |
| `A` / `D` / `←` / `→` | 转向 |
| `SPACE` / `J` | 链刃攻击 |
| `SHIFT` | 氮气加速 |
| `E` / `K` | 震荡波（能量满时） |
| `ESC` / `P` | 暂停 |

## 结构

```
src/
  game/     Game.ts（主循环/状态机）、constants.ts、Input.ts、textures.ts
  world/    Environment.ts（路面/网格/城市天际线/太阳/星空）
  entities/ Bike.ts、PlayerBike.ts（含链刃）、AIBike.ts
  effects/  Effects.ts（GPU 粒子/碎片/冲击波）
  audio/    AudioEngine.ts（程序化 Web Audio）
  ui/       UI.ts（HUD/菜单/结算/触控）
```

## 风格说明

- 合成波（Synthwave）配色：青色 / 品红 / 紫罗兰霓虹 + 复古条纹太阳 + 透视网格地面
- 泛光（Bloom）后处理强化霓虹光晕，速度感通过 FOV 拉伸、镜头抖动与地面滚动共同营造
- 命中反馈：火花粒子、爆炸火球、翻滚碎片、扩散冲击波、屏幕震动与红色受伤晕影
