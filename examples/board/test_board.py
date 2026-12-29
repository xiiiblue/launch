import os
import sqlite3
import tempfile
import unittest
from pathlib import Path
from board import smoke, snapshot


def seed(path):
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE shift(id INTEGER PRIMARY KEY, note TEXT NOT NULL);
            INSERT INTO shift VALUES(1, '交接钥匙');
            PRAGMA user_version=1;
        """)


class TestBoard(unittest.TestCase):
    def setUp(self):
        root = Path.cwd()
        self.title = (root / "title.txt").read_text(encoding="utf8").strip()
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, root)
        os.chdir(tmp.name)
        seed("board.db")
        Path("title.txt").write_text(self.title, encoding="utf8")

    def test_http(self):
        self.assertEqual(smoke(), dict(title=self.title, note="交接钥匙", schema=1))

    def test_blank(self):
        Path("title.txt").write_text(" ", encoding="utf8")
        with self.assertRaises(ValueError):
            snapshot()
