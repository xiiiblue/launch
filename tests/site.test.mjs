import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { schedule, phase } from '../src/data/schedule.mjs';
import { jobs, planCI, backupPlan } from '../src/data/exercises.mjs';
import { incidents } from '../src/data/incidents.mjs';
import { fields, recommend } from '../src/data/architecture.mjs';
import { defaults, sitePlan } from '../src/data/sites.mjs';
import { cases } from '../src/data/field.mjs';
import { lookup } from '../src/data/find.mjs';

const read = (file) => readFileSync(file, 'utf8');
const catalog = JSON.parse(read('src/data/catalog.json'));
const search = JSON.parse(read('dist/search-index.json'));
const contents = readdirSync('dist', { recursive: true }).filter((f) => /\.(html|json|svg|css|js|txt)$/.test(f));
const pages = new Map(
  contents.filter((f) => f.endsWith('.html')).map((f) => ['/launch/' + f.replace(/index.html$/, ''), read('dist/' + f)])
);

test('目录结构、17 篇手册、核心路由与全文搜索一致', () => {
  const slugs = catalog.groups.flatMap((g) => g.slugs);
  assert.equal(catalog.groups.length, 4);
  assert.equal(slugs.length, 17);
  assert.deepEqual(slugs, catalog.pages.map((p) => p.slug));
  assert.equal(new Set(slugs).size, slugs.length);
  assert.deepEqual(
    slugs.slice().sort(),
    readdirSync('src/pages/read').map((f) => f.replace(/\.md$/, '')).sort()
  );
  assert.equal(pages.size, slugs.length + 4);
  for (const route of ['', 'labs/', 'cases/']) assert.ok(pages.has('/launch/' + route), route);
  assert.ok(pages.has('/launch/404.html'));
  assert.ok(!pages.has('/launch/timeline/'), '不应保留内部演进实录页');

  for (const { title, slug } of catalog.pages) {
    const path = '/launch/read/' + slug + '/';
    assert.ok(pages.get(path).includes(title), slug);
    const items = search.filter((i) => i.chapter === title);
    assert.equal(items.length, pages.get(path).match(/<h[12]\b/g).length, slug);
    assert.equal(items[0].href, path);
  }
  for (const word of ['停机', '并行', 'K3S', '回执', '在线', '镜像', '备份', '主线', '137', '502']) {
    assert.ok(search.some((i) => i.body.includes(word) || i.title.includes(word)), word);
  }
});

test('顶栏保持 4 个扁平入口，当前页高亮准确，页脚挂有不蒜子与备案号', () => {
  const expected = [
    '/launch/read/three-hour-night/',
    '/launch/read/overview/',
    '/launch/labs/',
    '/launch/cases/',
  ];
  for (const [path, html] of pages) {
    const nav = html.match(/<nav id="navigation"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const links = [...nav.matchAll(/<a href="([^"]+)"([^>]*)>/g)];
    assert.deepEqual(links.map(m => m[1]), expected, path);
    const active = links.filter(m => m[2].includes('aria-current="page"')).map(m => m[1]);
    if (path === '/launch/read/three-hour-night/') assert.deepEqual(active, ['/launch/read/three-hour-night/'], path);
    else if (path.startsWith('/launch/read/')) assert.deepEqual(active, ['/launch/read/overview/'], path);
    else if (path === '/launch/labs/' || path === '/launch/cases/') assert.deepEqual(active, [path], path);
    else assert.deepEqual(active, [], path);

    assert.ok(html.includes('鲁ICP备18050487号-1'), path);
    assert.ok(html.includes('id="busuanzi_value_site_uv"'), path);
    assert.ok(html.includes("location.hostname === 'www.bluexiii.com'"), path);
  }
});

function check(url, from) {
  const link = new URL(url, 'https://example.org' + from);
  if (link.host !== 'example.org') {
    assert.equal(link.protocol, 'https:');
    return;
  }
  const path = link.pathname;
  assert.ok(path.startsWith('/launch/'), from + ' -> ' + url);
  if (pages.has(path)) {
    if (link.hash) {
      assert.ok(pages.get(path).includes('id="' + decodeURIComponent(link.hash.slice(1)) + '"'), from + ' -> ' + url);
    }
  } else {
    assert.ok(existsSync('dist/' + path.slice('/launch/'.length)) && !path.endsWith('/'), from + ' -> ' + url);
  }
}

test('静态站全部站内链接、页内锚点与搜索结果均有效且无重复 ID', () => {
  for (const [path, html] of pages) {
    for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) check(m[1], path);
    const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]);
    assert.equal(ids.length, new Set(ids).size, '发现重复 ID: ' + path);
  }
  for (const entry of search) check(entry.href, '/launch/');
});

test('严格脱敏与普世内容红线：杜绝内网 IP、本机路径、内部日记日期与外部脚本', () => {
  assert.ok(existsSync('dist/.nojekyll'), '缺少 dist/.nojekyll');
  assert.ok(existsSync('dist/board.zip'), '缺少 dist/board.zip');
  const forbidden = new RegExp(
    [
      '\\b(?:10|192\\.168|172\\.(?:1[6-9]|2\\d|3[01]))(?:\\.\\d{1,3}){2,3}\\b',
      '上周末|12\\s*月\\s*2[678]\\s*日|V0\\.45',
      'https?:\\/\\/(?:localhost|127\\.0\\.0\\.1)',
      '\\/Users\\/',
      'webhook\\/send',
      'PRIVATE KEY',
    ].join('|'),
    'i'
  );
  for (const file of contents) {
    const value = read('dist/' + file);
    assert.doesNotMatch(value, forbidden, '内容红线触发: ' + file);
    assert.doesNotMatch(value, /<script[^>]+src="https?:/i, '禁止外部脚本: ' + file);
  }
});

const options = { parallel: true, online: true, reuse: true, delta: true, incident: 'none' };
test('多环境沙盘：并行压缩整批等待，备份前移压缩单站中断，故障与断线必须接手', () => {
  const best = schedule(options);
  assert.equal(best.total, 1440);
  assert.equal(best.longest, 210);
  for (const key of ['parallel', 'online', 'reuse', 'delta']) {
    const old = schedule({ ...options, [key]: false });
    if (key === 'online') {
      assert.equal(old.total, best.total);
      assert.ok(old.rows.every((row, i) => row.down === best.rows[i].down + row.backup));
    } else {
      assert.ok(old.total > best.total);
      assert.deepEqual(old.rows.map((r) => r.down), best.rows.map((r) => r.down));
    }
  }
  for (let mask = 0; mask < 16; mask++) {
    for (const incident of ['none', 'fault', 'lost']) {
      const o = { parallel: !!(mask & 1), online: !!(mask & 2), reuse: !!(mask & 4), delta: !!(mask & 8), incident };
      const sim = schedule(o);
      const done = schedule(o, true);
      assert.equal(sim.total === null, incident !== 'none');
      const passed = sim.rows.filter((row) => phase(row, sim.span, o.online, sim.pending) === '已通过');
      assert.equal(passed.length, incident === 'none' ? 7 : o.parallel ? 6 : 4);
      assert.equal(done.rows.length, 7);
    }
  }
});

test('互动实验室：CI 排程、备份策略、故障决策、三站差异与架构选择器全部逻辑自洽', () => {
  const ids = jobs.map((j) => j.id);
  function permutations(list) {
    return list.length ? list.flatMap((item) => permutations(list.filter((x) => x !== item)).map((tail) => [item, ...tail])) : [[]];
  }
  for (const order of permutations(ids)) {
    for (const workers of [1, 2, 3, 4]) {
      const { planned, total } = planCI(order, workers);
      assert.equal(planned.length, 6);
      assert.equal(planned.at(-1).id, 'exclusive');
      if (workers === 1) assert.equal(total, 250);
    }
  }
  assert.equal(planCI(ids, 2).total, 148);
  assert.equal(planCI(['build', 'root', 'type', 'web', 'lint'], 2).total, 134);

  const input = { database: 5, files: 18, delay: 10, tolerance: 17, safe: true, online: true };
  const online = backupPlan(input);
  assert.equal(online.gap, 17 * 60);
  assert.equal(online.selected, 120);
  for (const delta of [{ delay: 11 }, { tolerance: 0 }, { safe: false }, { online: false }]) {
    assert.equal(backupPlan({ ...input, ...delta }).selected, online.full);
  }

  assert.equal(incidents.length, 3);
  for (const incident of incidents) {
    assert.ok(pages.has('/launch/read/' + incident.read + '/'), incident.read);
    assert.equal(incident.steps.length, 2);
    for (const step of incident.steps) {
      assert.equal(step.choices.filter((c) => c[2]).length, 1);
    }
  }

  const combos = fields.reduce(
    (all, [name, , choices]) => all.flatMap((obj) => choices.map(([value]) => ({ ...obj, [name]: value }))),
    [{}]
  );
  assert.equal(combos.length, 729);
  for (const c of combos) {
    const rec = recommend(c);
    assert.equal(rec.rows.length, 5);
    for (const slug of rec.links) assert.ok(pages.has('/launch/read/' + slug + '/'), slug);
  }

  for (let mask = 0; mask < 64; mask++) {
    const sites = defaults.map((item, i) => ({ ...item, db: (mask >> i) & 1, network: (mask >> (i + 3)) & 1 }));
    const plan = sitePlan(sites);
    const shared = sites.filter((s) => s.db).length;
    assert.equal(plan.migrations.length, 3 - Math.max(0, shared - 1));
  }
});

function runLesson(slug, index = 0) {
  const examples = read('src/pages/read/' + slug + '.md').matchAll(/~~~(js|python|sh)\n([\s\S]*?)\n~~~/g);
  const [, lang, code] = [...examples][index];
  const [cmd, ...args] = { js: [process.execPath, '--input-type=module'], python: ['python3', '-'], sh: ['sh'] }[lang];
  return execFileSync(cmd, args, { input: code + '\n', encoding: 'utf8', timeout: 8000 });
}

test('真实执行正文里全部可运行代码实验，确认输出与文章结论一致', () => {
  const compare = runLesson('proof-of-coverage', 0);
  for (const label of ['缺少 上传', '多出 删除', '状态变化 登录 退出后再登录 通过 -> 跳过']) {
    assert.ok(compare.includes(label), compare);
  }
  assert.match(runLesson('downtime-28-minutes', 0), /快速检查相同 True\n正文相同 False/);
  assert.match(runLesson('graceful-and-k3s', 0), /新连接已拒绝，原响应完整/);
  assert.match(runLesson('seven-sites-field', 0), /preview 保留全部镜像/);
  assert.match(runLesson('seven-sites-field', 1), /旧版读取 白班交钥匙\n新版读取 晚班已接收\n总行数 1/);
  assert.match(runLesson('three-clocks', 0), /false true/);
  const silence = runLesson('release-observability', 0);
  assert.match(silence, /切换第5分钟 suppress/);
  assert.match(silence, /断线第31分钟 alert/);
  assert.match(silence, /切换完已恢复 ok/);
});

test('排障速查与全文搜索双向可达', () => {
  for (const group of catalog.groups) {
    assert.ok(pages.get('/launch/').includes('id="topic-' + group.key + '"'));
  }
  assert.equal(search.filter((e) => e.kind === '排障').length, cases.length);
  for (const entry of cases) {
    const href = '/launch/cases/#' + entry.id;
    assert.ok(search.some((r) => r.href === href && r.title === entry.title), entry.id);
    const source = pages.get('/launch/read/' + entry.ref.split('/')[0] + '/');
    assert.ok(source.includes(href), '原文未反链到排障记录: ' + entry.id);
  }
  for (const [q, id] of [
    ['工作区 ５０２', 'stop-502'],
    ['arm 镜像 回退', 'lost-image'],
    ['137 退出', 'exit-137'],
    ['登录 手机', 'mobile'],
    ['Python3 清理', 'python'],
    ['HivePulse 静默', 'deploy-alert-storm'],
  ]) {
    assert.equal(lookup(search, q, '排障')[0]?.href, '/launch/cases/#' + id, q);
  }
  assert.equal(lookup(search, '根本不存在的症状').length, 0);
  assert.ok(lookup(search, '', '手册').every((e) => e.kind === '手册' && !e.href.includes('#')));
});
