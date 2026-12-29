import type { MarkdownInstance } from 'astro';
import { cases } from '../data/field.mjs';
import catalog from '../data/catalog.json';

const chapters = import.meta.glob<MarkdownInstance<Record<string, string>>>('./read/*.md', { eager: true });

const labEntries = [
  {
    title: '多环境发布沙盘',
    href: '#lab',
    body: '拨动串行与并行切换、停写前后备份、镜像复用、增量传输及现场故障/AI 断线，实时回放整批用时与单站最长中断。',
    tags: '七套 多环境 并行 停机 断线 模拟器 沙盘',
  },
  {
    title: 'CI 关键路径排程',
    href: 'labs/#ci',
    body: '拖动静态检查、编译、前端类型、前端测试与根测试的优先级，观察多路并行时为什么让根测试优先能缩短整轮等待。',
    tags: 'CI 调度 并行 编译 根测试 关键路径',
  },
  {
    title: '备份策略与 RPO 权衡',
    href: 'labs/#backup',
    body: '调节数据库体积、业务小文件数与可接受回退间隔，对比全量停写保护与停机前在线试恢复的停机差距。',
    tags: '备份 rsync 小文件 RPO 停写 在线恢复',
  },
  {
    title: '发布故障决策演练',
    href: 'labs/#incident',
    body: '围绕 AI 执行端断线、K3S 历史镜像缺失、数据库正式迁移报错三类险情做出两步止损决策。',
    tags: '断线 接手 K3S 镜像 迁移 故障 演练',
  },
  {
    title: '三站环境差异推演',
    href: 'labs/#multi-site',
    body: '组合 x86、ARM、K3S 架构，独立库或共用写库，在线分发或离线交接，实时算出制品套数与数据库迁移分组。',
    tags: '多环境 共用库 离线 架构 差异',
  },
  {
    title: 'CI/CD 架构选择器',
    href: 'labs/#architecture',
    body: '按人数、服务器数量、发布频率、数据回退底线和停机要求，生成克制不过度设计的起步 CI/CD 方案。',
    tags: '架构 选型 Jenkins 起步 单机 多环境',
  },
];

export function GET() {
  const base = import.meta.env.BASE_URL;
  const sections = catalog.pages.flatMap(({ slug, title, summary }) => {
    const chapter = chapters['./read/' + slug + '.md'];
    if (!chapter) throw new Error('缺少手册章节文件 ' + slug);
    const headings = chapter.getHeadings().filter(h => h.depth <= 2);
    const cleanRaw = chapter
      .rawContent()
      .replace(/<figure[\s\S]*?<\/figure>/g, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/~~~[\s\S]*?~~~/g, '');
    const parts = cleanRaw.split(/^#{1,2} .+$/gm).slice(1);
    if (parts.length !== headings.length) throw new Error('手册标题数量不一致 ' + slug);
    return headings.map(({ depth, text, slug: id }, i) => ({
      kind: '手册',
      chapter: title,
      title: text,
      href: base + 'read/' + slug + '/' + (depth === 1 ? '' : '#' + id),
      body: (depth === 1 ? summary + ' ' + parts[i] : parts[i])
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/<[^>]+>/g, ' ')
        .replace(/[-|>#*`~\s]+/g, ' ')
        .trim(),
    }));
  });

  return Response.json([
    ...sections,
    ...cases.map(c => ({
      kind: '排障',
      chapter: c.stage + ' · ' + c.area,
      title: c.title,
      href: base + 'cases/#' + c.id,
      body: [c.signal, c.cause, c.action, c.proof].join(' '),
      tags: c.tags,
    })),
    ...labEntries.map(l => ({
      kind: '实验室',
      chapter: '互动发布实验室',
      title: l.title,
      href: base + l.href,
      body: l.body,
      tags: l.tags,
    })),
  ]);
}
