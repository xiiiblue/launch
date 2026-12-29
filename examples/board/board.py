"""启动一次值班牌，发一个本机请求，打印用户实际读到的内容。"""
import json
import sqlite3
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from threading import Thread
from urllib.request import build_opener, ProxyHandler


def snapshot():
    title = Path("title.txt").read_text(encoding="utf8").strip()
    if not title or len(title) > 20:
        raise ValueError("标题须为1到20个字符")
    with sqlite3.connect("file:board.db?mode=ro", uri=True) as db:
        note, = db.execute("SELECT note FROM shift WHERE id=1").fetchone()
        version, = db.execute("PRAGMA user_version").fetchone()
    return dict(title=title, note=note, schema=version)


class Board(BaseHTTPRequestHandler):
    def do_GET(self):
        data = json.dumps(snapshot()).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_):
        pass


def smoke():
    with HTTPServer(("127.0.0.1", 0), Board) as server:
        server.timeout = 4
        worker = Thread(target=server.handle_request)
        worker.start()
        url = f"http://127.0.0.1:{server.server_port}/"
        with build_opener(ProxyHandler({})).open(url, timeout=4) as response:
            result = json.load(response)
        worker.join()
        return result


if __name__ == "__main__":
    print(json.dumps(smoke(), ensure_ascii=False))
