# 值班牌

使用Python 3.10以上版本和Git。在全新目录中练习，每个目录只运行一批。只用合成数据。开发机和验证机都可以跑单元测试。镜像练习需要Docker，远程验证需要自己的临时Linux验证机。

~~~sh
python3 release.py single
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
rev=$(git rev-parse HEAD)
git archive "$rev" | docker build -t "shift-board:$rev" -
docker run --rm --network none "shift-board:$rev"
python3 release.py drill
python3 release.py batch --pause B
python3 release.py status
python3 release.py resume
python3 release.py status
~~~

分支提交前先配置Git身份。可在独立Linux机的新目录中解开同一份git archive归档并运行python3 -m unittest -v。镜像只验证候选，目录部署读取Git中同一提交的文件，不要求容器运行时。

run/A、B、C是独立目录，HTTP探测只在本机短暂使用随机端口。drill保留A的备份、试迁移和恢复副本。暂停点位于B写入版本之后，进程退出时A、C正常完成。status只读，resume核实原提交、实际文件和业务响应后补回执。不要同时启动多个命令。练习没有真实入口、并发写入者、凭据管理或生产回滚能力。请勿替换为业务数据。

沿HiveLaunch手册的“动手搭建”阅读七步详解。示例沿用站点的Apache-2.0许可。
