export const fields = [
  ['people', '参与开发人数', [['solo', '1 人独立维护'], ['several', '2 至 5 人小团队'], ['many', '6 人及以上']]],
  ['servers', '线上环境数量', [['one', '1 台单机'], ['few', '2 至 5 套'], ['many', '6 套及以上']]],
  ['rate', '发版频率', [['rare', '每月或更少'], ['week', '每周'], ['day', '每天或多次']]],
  ['data', '故障回退的数据底线', [['demo', '可重建的测试数据'], ['point', '可退回到约定备份点'], ['last', '必须保住最后一笔写入']]],
  ['down', '可接受的中断窗口', [['window', '可约停机维护窗'], ['short', '只接受分钟级短中断'], ['none', '几乎不能中断']]],
  ['share', '环境间的写入关系', [['unknown', '还没摸清'], ['independent', '库、卷完全独立'], ['shared', '共用数据库或文件卷']]],
];

export const presets = [
  ['个人单机起步', ['solo', 'one', 'rare', 'demo', 'window', 'unknown']],
  ['单机但数据金贵', ['solo', 'one', 'week', 'last', 'short', 'unknown']],
  ['多现场高频发版', ['many', 'many', 'day', 'point', 'short', 'independent']],
];

export function recommend({ people, servers, rate, data, down, share }) {
  const single = servers === 'one';
  const continuous = down === 'none';
  const frequent = rate === 'day';
  const independent = share === 'independent';
  const coordination = people !== 'solo' || frequent;
  const title = single ? '克制的单机发布流' : independent ? '多环境并行发布' : share === 'shared' ? '共享写入协同发布' : '先摸清写入依赖再谈并行';

  const review = frequent || people === 'many'
    ? '候选提交容易撞车。优先复用现成的队列平台（如已有 Jenkins 或内网验证队列），按提交留存原始日志，先量出排队耗时再考虑加机器。'
    : coordination
      ? '把分支检查收拢进统一命令入口，给每份候选保留独立证据，合入前核对远端主线是否已前进。'
      : '直接让 AI 调用仓库里的统一验证脚本，记录测试对应的提交号、制品与结果即可，不必为低频发布维护一套独立调度系统。';

  const build = frequent
    ? '按组件最小依赖切分构建缓存，运行前必核镜像内容摘要，不凭“镜像名相同”放行。'
    : rate === 'week'
      ? '每批锁死一份不可变提交与清单，测试和部署只吃同一批产物。'
      : '两次发布相隔较长，切换前先复核依赖源、SSH 权限和恢复工具是否还健在。';

  const targets = single
    ? '保留上一版镜像与操作编号，切换时加本地锁，避免两个会话同时往一台机器下发指令。'
    : independent
      ? '各环境各自加锁、各自验收、各自留回执。并行下发前先确认公网出口带宽与同源缺陷影响面。'
      : share === 'shared'
        ? '镜像分发可以并行，但共享库的迁移只执行一次，并提前确认新旧代码共存兼容；同一文件卷绝不同时交由两个互斥写者。'
        : '先把每台机器连哪个库、挂哪个卷画在一张纸上。依赖没查清前，只并行准备、不并行切换。';

  const backup = data === 'demo'
    ? '写好初始化重建脚本并演练一次；只要开始沉淀任何真实业务数据，立刻升级备份档位。'
    : data === 'last'
      ? '要保住最后一笔写入，必须实测数据库与文件的一致性恢复。单靠早些时候的快照不够，缺少持续同步保护时必须在停写后做最终核验。'
      : '与业务方算清可接受的回退时点（RPO），提前完成数据库导出与隔离试恢复，原卷不动时把停写窗口留给真正切换。';

  const window = continuous
    ? '必须先跑通双实例并行、流量平滑切流和向后兼容的数据库迁移；会打断连接的操作不能直接放进常规窗口。'
    : down === 'short'
      ? '把分发、镜像预载、试迁移和配置预检全部前移到关入口之前；单独量出排空、切换和恢复接单三段耗时。'
      : '完整演练停写、切换、真实业务请求与回退路径，分别记录“外部接口中断”和“恢复接单”两只钟。';

  const limits = [];
  if (continuous && single) limits.push('单台机器没有主机故障时的冗余承载能力——想做到“几乎不停机”，先补双机冗余与切流。');
  if (down !== 'window' && data === 'last') {
    limits.push(continuous
      ? '同时要求“不停机”和“保最后一笔写入”，必须建设持续复制与一致性切换，停写备份方案无法兼得。'
      : '先证明最后一笔写入确实能恢复，再实测停写耗时能否接受，不能为了快而悄悄截断数据。');
  }
  if (!single && !independent) limits.push('机器台数不等于可并行数：共用写库或文件卷的站点必须编入同一协同组。');

  return {
    title,
    limits,
    rows: [
      ['CI 验证入口', review],
      ['制品与缓存', build],
      ['发布执行方式', targets + (servers === 'many' ? '用统一批次清单汇总各站状态，支持单站断线接手。' : '')],
      ['备份与恢复', backup],
      ['停机与开放门槛', window],
    ],
    links: [
      coordination ? 'jenkins-and-ai' : 'hands-on-workshop',
      single ? 'handoff-and-recovery' : 'batch-and-parallel',
      data === 'demo' ? 'hands-on-workshop' : 'downtime-28-minutes',
      frequent ? 'multi-arch-build' : 'automation-paradox',
    ],
  };
}
