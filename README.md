# HiveLaunch

AI 时代的持续集成与多环境发布方法论（蜂巢工程方法论第四环）。面向多架构、多现场与人机协同场景，提供体系化的工程原则、量化实证、互动实验室与可运行动手包。本站为独立的 Astro 静态网站，本地源码目录为 `hive-launch-site`，访问地址为 [www.bluexiii.com/launch/](https://www.bluexiii.com/launch/)。公开源码托管于 [github.com/xiiiblue/launch](https://github.com/xiiiblue/launch)，推送到 `main` 分支后由 GitHub Actions 自动执行 `npm test` 并部署至 GitHub Pages。

## 站点结构

- **17 篇深度实战手册**（`src/pages/read/`）：按“破局与理念 → CI 验证与多架构构建 → 多环境发布与现场生存 → 观测、边界与实操”四大篇章编排，由 `src/data/catalog.json` 统一驱动目录、上下文翻页与全文检索。
- **互动发布实验室**：首页 1 个全局沙盘（`#lab` 多环境发布沙盘）+ 实验室页 5 个专题沙盘（`src/pages/labs.astro`：CI 关键路径排程、备份与 RPO 权衡、发布故障决策演练、三站环境差异推演、CI/CD 架构选择器），全部纯本地浏览器运行。
- **排障速查**（`src/pages/cases.astro`）：15 个多环境持续交付与观测中反复出现的典型故障与治本套路，按症状、阶段与通用环境类型快速检索。
- **值班牌动手包**（`examples/board/` → `/launch/board.zip`）：零第三方依赖的迷你发布演练项目，15 分钟在本机走通首版验收、隔离试迁移、三站并行与无状态断线接手。

## 本地开发与验证

需 Node.js 24.18.0+、Git、Python 3.10+ 及 `zip`。macOS 下运行前建议设置 `TMPDIR=/tmp`：

```sh
export TMPDIR=/tmp
npm ci --ignore-scripts
npm test
npm run preview
```

打开预览输出地址下的 `/launch/` 即可查看。`npm test` 会依次执行：
1. `astro build` 静态构建（输出至 `dist/`）；
2. `node --test tests/site.test.mjs` 校验全部 17 篇目录与锚点、全站链接可达性、严格脱敏与去内部日记红线、全部模拟器数学逻辑、以及真实运行正文中的可运行代码实验；
3. `python3 tests/board.py` 解压构建出的 `dist/board.zip` 在隔离临时目录完整跑通 7 步实操。

## 许可

所有案例均已脱敏。许可协议见 `LICENSE`、`NOTICE` 及 `public/tabler-license.txt`。
