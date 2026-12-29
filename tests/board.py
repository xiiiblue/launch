"""按读者拿到的下载包验证，全程在临时目录中运行。"""
from pathlib import Path
from subprocess import run
import sys
import tempfile
import zipfile


with tempfile.TemporaryDirectory() as tmp:
    with zipfile.ZipFile("dist/board.zip") as package:
        package.extractall(tmp)
    root = Path(tmp) / "board"
    assert {p.name for p in root.iterdir()} == {
        ".gitignore", "README.md", "title.txt", "board.py", "Dockerfile", "test_board.py", "release.py"
    }

    def execute(*cmd, ok=True):
        result = run(cmd, cwd=root, text=True, capture_output=True)
        assert (result.returncode == 0) == ok, (cmd, result.stdout, result.stderr)
        return result.stdout + result.stderr

    def ship(*args, **kw):
        return execute(sys.executable, "release.py", *args, **kw)

    def git(*args):
        return execute("git", "-c", "user.name=Demo", "-c", "user.email=demo@example.org",
                       "-c", "commit.gpgsign=false", *args)

    assert "交接钥匙" in ship("single")
    git("init", "-b", "main")
    git("add", ".")
    git("commit", "-m", "初始版本")
    git("switch", "-c", "evening")
    (root / "title.txt").write_text("晚班值班牌\n", encoding="utf8")
    execute(sys.executable, "-m", "unittest", "-v")
    git("commit", "-am", "晚班")
    git("switch", "main")
    git("merge", "--ff-only", "evening")
    assert "先运行 drill" in ship("batch", ok=False)
    assert "恢复副本 v1 通过" in ship("drill")
    assert "保留上次备份" in ship("drill", ok=False)
    assert "B 已切换" in ship("batch", "--pause", "B")
    assert "已有批次" in ship("batch", ok=False)
    active = root / "run/B/active.json"
    before = active.stat().st_mtime_ns
    assert "B 探测通过，缺回执" in ship("status")
    assert not (root / "run/B/accepted.json").exists()
    title = root / "run/B/title.txt"
    original = title.read_bytes()
    title.write_text("错误版本", encoding="utf8")
    assert "B 文件不符" in ship("resume", ok=False)
    title.write_bytes(original)
    git("commit", "--allow-empty", "-m", "模拟主线前进")
    assert "B 只补验收" in ship("resume")
    assert ship("status").count("未重复切换") == 3
    assert active.stat().st_mtime_ns == before
    print("下载包验证通过，三套已验收，B未重复切换")
