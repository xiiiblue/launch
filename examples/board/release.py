"""仅适用于练习目录。每次启动一个命令，不并发启动两批。"""
import argparse
import json
import shutil
import sqlite3
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from test_board import seed

ROOT = Path("run")
SITES = ["A", "B", "C"]
FILES = ["board.py", "title.txt"]


def check(condition, message):
    if not condition:
        raise SystemExit(message)


def write(path, data):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf8")
    temp.replace(path)


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def install(src, dest):
    dest.mkdir(parents=True, exist_ok=True)
    for name in FILES:
        shutil.copyfile(src / name, dest / name)


def probe(site):
    return json.loads(subprocess.check_output([sys.executable, "board.py"], cwd=site))


def copy_db(src, dest):
    with sqlite3.connect(src) as old, sqlite3.connect(dest) as new:
        old.backup(new)


def migrate(path):
    with sqlite3.connect(path) as db:
        db.executescript("""BEGIN;
            ALTER TABLE shift ADD COLUMN done INTEGER NOT NULL DEFAULT 0;
            PRAGMA user_version=2;
            COMMIT;""")
        check(db.execute("SELECT note,done FROM shift WHERE id=1").fetchone()
              == ("交接钥匙", 0), "迁移结果错误")


def drill():
    live = ROOT / "A" / "board.db"
    check(live.exists(), "先运行 single")
    backup, trial, restored = (ROOT / name for name in ("backup.db", "trial.db", "restored.db"))
    check(not backup.exists(), "保留上次备份，请在全新练习目录重试")
    copy_db(live, backup)
    copy_db(backup, trial)
    migrate(trial)
    copy_db(backup, restored)
    with sqlite3.connect(restored) as db:
        check(db.execute("PRAGMA integrity_check").fetchone() == ("ok",), "恢复检查失败")
        check(db.execute("PRAGMA user_version").fetchone() == (1,), "恢复版本错误")
        check(db.execute("SELECT * FROM shift").fetchall() == [(1, "交接钥匙")], "旧数据不符")
    write(ROOT / "drill.json", {"trial": 2, "restore": 1})
    print("试迁移 v2 通过，恢复副本 v1 通过，原库未更改")


def git(*args):
    return subprocess.check_output(["git", *args])


def start(pause):
    check(not (ROOT / "batch.json").exists(), "已有批次，先查 status")
    check((ROOT / "drill.json").exists(), "先运行 drill")
    check(not git("status", "--porcelain"), "先提交变更")
    rev = git("rev-parse", "HEAD").decode().strip()
    for name in SITES:
        site = ROOT / name
        site.mkdir(exist_ok=True)
        if name != "A":
            seed(site / "board.db")
    write(ROOT / "batch.json", dict(commit=rev, sites=SITES))
    run("batch", pause)


def run(action, pause=None):
    batch = read(ROOT / "batch.json")
    rev = batch["commit"]
    source = {f: git("show", rev + ":" + f) for f in FILES}
    expected = dict(title=source["title.txt"].decode().strip(), note="交接钥匙", schema=2)

    def visit(name):
        site = ROOT / name
        marker = site / "active.json"
        receipt = site / "accepted.json"
        if not marker.exists():
            check(not receipt.exists(), "回执与状态冲突")
            if action == "status":
                return name + " 未切换"
            with sqlite3.connect(site / "board.db") as db:
                version, = db.execute("PRAGMA user_version").fetchone()
            check(version in (1, 2), "未知库版本")
            if version == 1:
                migrate(site / "board.db")
            for filename, data in source.items():
                (site / filename).write_bytes(data)
            write(marker, rev)
            if name == pause:
                return name + " 已切换，模拟回执中断"
            result = "切换并验收"
        else:
            check(read(marker) == rev, name + " 版本冲突")
            result = "只补验收"
        for filename, data in source.items():
            check((site / filename).read_bytes() == data, name + " 文件不符，停止")
        check(probe(site) == expected, name + " 业务探测失败")
        if receipt.exists():
            check(read(receipt) == rev, name + " 回执不符")
            return name + " 已验收，未重复切换"
        if action == "status":
            return name + " 探测通过，缺回执"
        write(receipt, rev)
        return name + " " + result

    print("批次", rev)
    with ThreadPoolExecutor(max_workers=3) as pool:
        for result in pool.map(visit, batch["sites"]):
            print(result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["single", "drill", "batch", "status", "resume"])
    parser.add_argument("--pause", choices=SITES)
    args = parser.parse_args()
    if args.action == "single":
        site = ROOT / "A"
        check(not site.exists(), "请在全新练习目录执行")
        install(Path("."), site)
        seed(site / "board.db")
        print(probe(site))
    elif args.action == "drill":
        drill()
    elif args.action == "batch":
        start(args.pause)
    else:
        run(args.action)
