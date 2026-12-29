---
layout: ../../layouts/Reader.astro
title: 动手实操：用“值班牌”项目走完一次迷你版 HiveLaunch
description: 下载自带源码包，在自己电脑上用 15 分钟完整跑通首版验收、Git 提交、摘要构建、隔离试迁移、三站并行发布与零聊天记录断线接手。
---

# 动手实操：用“值班牌”项目走完一次迷你版 HiveLaunch

读完前面十五篇，最好的巩固方式不是背概念，而是用 15 分钟在自己电脑上亲手走一遍缩小版的真实发布。

我们准备了一个极简、零第三方依赖的实战示例——**值班牌（Shift Board）**。它只有几个 Python 文件和一个 `Dockerfile`，却麻雀虽小五脏俱全，能让你在本机完整体验 HiveLaunch 最关键的七个动作。

> **准备工作**：本机安装 Python 3.10+ 和 Git（想演练第 3 步容器镜像的话再备上 Docker）。
> 👉 **[点此下载值班牌示例包（board.zip）](/launch/board.zip)**，解压后进入 `board/` 目录开始操作。

```sh
unzip board.zip
cd board
```

## 第 1 步：先在单机跑起首版，用真实 HTTP 请求验收

不要一上来就折腾流水线。先运行单机模式，让脚本拉起一个本机随机端口的服务，并用一次真实的 HTTP 请求确认首页能读出交接记录（`交接钥匙`）：

```sh
python3 release.py single
```

记住第一课：**“进程启动没报错”不叫验收通过，发一条真实请求拿到业务内容才算。**

## 第 2 步：建仓、故意改坏一次、再留下可复验的提交

初始化 Git 仓库，打下首版基线；接着切一个 `evening` 分支，把 `title.txt` 改成晚班标题，跑通单元测试后再快进合并回 `main`：

```sh
git init -b main
git add .gitignore README.md board.py test_board.py title.txt Dockerfile release.py
git commit -m '首版值班牌'

git switch -c evening
printf '晚班值班牌\n' > title.txt
python3 -m unittest -v
git add title.txt
git commit -m '标明晚班'

git switch main
git merge --ff-only evening
```

如果你想体验“CI 拦截”，可以故意先把 `title.txt` 清空再跑 `python3 -m unittest -v`，亲眼看测试亮红灯拦住坏改动。

## 第 3 步：只用已提交的源码构建镜像，并固定内容摘要

切忌把工作区里没提交的脏文件打进镜像。这里直接用 `git archive` 从当前不可变提交号 `HEAD` 导出干净源码流送进 `docker build`，并在断网容器里跑一次自检（没有安装 Docker 可跳过这一步，不影响后面目录演练）：

```sh
rev=$(git rev-parse HEAD)
git archive "$rev" | docker build -t "shift-board:$rev" -
docker run --rm --network none "shift-board:$rev"
```

如果你手边还有一台独立的 Linux 测试机，可以把 `git archive "$rev"` 传过去解开在干净目录里跑 `python3 -m unittest -v`——这就是蜂巢“发起机直传已提交归档到内网 Linux 复验机”的迷你版。

## 第 4 步：把一份备份分成两份副本，同时演练“试升级”和“试恢复”

在真正切线上之前，先跑一次隔离演练 `drill`：

```sh
python3 release.py drill
```

脚本会保留原始数据纹丝不动，把当前数据复制出两份隔离副本：一份试跑新字段升级，另一份试跑回退到旧版读取老便签（`恢复副本 v1 通过`）。

现在你可以故意试着**不跑 `drill` 直接发版**，或者**重复跑 `drill`**——脚本会坚决拦截，保护上一次的原始备份不被无意覆盖。

## 第 5 步：三套环境同时切换，故意让 B 站“断线漏收一份回执”

现在重现最刺激的真实场景：同时向 `A`、`B`、`C` 三套独立目录发起并行切换，并故意指定 `--pause B`——让发布进程在 **B 站刚刚写完新版本、还没来得及写回执的那一刻突然退出**：

```sh
python3 release.py batch --pause B
```

输出会显示：A 和 C 顺畅完成切换与验收，而 B 停在了“已切换、缺验收回执”的悬空状态。此时如果你再手痒敲一遍 `python3 release.py batch`，脚本会直接拒绝——**同一批已有进行中的记录，绝不允许新起批次重发！**

## 第 6 步：只读查状态，亲眼分辨“已切换”和“已验收”

假设刚才的终端已经彻底关掉了，现在你是一个刚接班、没有任何聊天记录的新会话。第一步永远只跑只读查询：

```sh
python3 release.py status
```

你会看到一条极其清晰的真相：A、C 已经完成验收，而 **`B 探测通过，缺回执`**——服务其实早就切到新版跑起来了，缺的只是最后那份验收凭据。

## 第 7 步：就算主线又前进了一步，也能零重复停机完成接手

现在来一次更逼真的压力测试——模拟发布中途开发又往 `main` 合进了新提交，并且你甚至可以先试试故意把 `run/B/title.txt` 改成乱码看 `resume` 会怎么拦住篡改：

```sh
# 模拟主线继续前进（不影响正在收尾的这一批！）
git commit --allow-empty -m '模拟主线继续开发'

# 沿原批次接手，只补 B 的核对与验收
python3 release.py resume
python3 release.py status
```

盯着最后一行输出看：
- `resume` 精准核对了原批次提交号、B 目录的实际文件内容和实时 HTTP 响应，输出 **`B 只补验收`**；
- 最后的 `status` 会清清楚楚显示三套全部 **`未重复切换`**，且 `run/B/active.json` 的修改时间戳纹丝未动——证明新会话只补齐了缺失的验收，**绝没有把已经跑起来的 B 站再停机切一遍！**

---

## 恭喜通关！

用短短七条命令，你就亲手把 HiveLaunch 最值钱的骨架跑通了一遍：不可变提交、隔离试迁移、并行切换、单站故障隔离、主线解耦、防篡改校验，以及零聊天记录的无状态断线接手。

想继续把这些原理应用到自己的团队里？可以回到[互动发布实验室](/launch/labs/#architecture)用**架构选择器**生成一套适合你们当前人手和机器规模的克制起步方案，或者随时按 `⌘K` / `Ctrl+K` 翻查 14 个真实[故障案例图鉴](/launch/cases/)。
