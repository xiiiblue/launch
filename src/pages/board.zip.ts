import { execFileSync } from 'node:child_process';

// 只打包教学源码，不带本机练习数据库、Git历史和运行回执。
export function GET() {
  const files = ['.gitignore', 'README.md', 'board.py', 'test_board.py', 'title.txt', 'Dockerfile', 'release.py'];
  const zip = execFileSync('zip', ['-Xq', '-', ...files.map(name => 'board/' + name)], {cwd:'examples'});
  return new Response(zip, {headers:{'Content-Type':'application/zip'}});
}
