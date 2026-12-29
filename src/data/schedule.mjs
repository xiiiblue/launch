// 教学用合成秒数，故意让准备时间、停机和验收可以分别观察。
export const sites = [
  ['开发 A', 60, 40, 45], ['开发 B', 120, 80, 60], ['集群 C', 140, 210, 90],
  ['现场 D', 160, 100, 80], ['现场 E', 220, 120, 90], ['现场 F', 140, 80, 90],
  ['现场 G', 540, 140, 100],
];

export function schedule({parallel, online, reuse, delta, incident}, resolved = false) {
  const build = reuse ? 240 : 510;
  const transfer = delta ? 120 : 330;
  const preparation = 300 + build + transfer;
  let cursor = 0;
  const rows = sites.map(([name, backup, change, verify], i) => {
    const start = parallel ? 0 : cursor;
    const affected = i === 4 && incident !== 'none';
    const failure = affected && incident === 'fault';
    const wait = affected && resolved ? (failure ? 180 : 60) : 0;
    const down = change + (online ? 0 : backup) + (failure ? wait : 0);
    const end = start + backup + change + wait + verify;
    const blocked = !parallel && i > 4 && incident !== 'none' && !resolved;
    cursor = end;
    return { name, start, backup, change, verify, wait, down, end, blocked, affected, failure };
  });
  const pending = incident !== 'none' && !resolved;
  const span = Math.max(...rows.map(r => r.end));
  return { rows, build, transfer, preparation, span, pending,
    total: pending ? null : preparation + span,
    longest: pending ? null : Math.max(...rows.map(r => r.down)) };
}

// 时钟从共同准备结束算起。断线后须先取回回执，不能提前宣告验收成功。
export function phase(row, time, online, pending) {
  const elapsed = time - row.start;
  if (row.blocked || elapsed < 0) return '等待';
  if (online && elapsed < row.backup) return '备份';
  if (elapsed < row.backup + row.change) return '停机';
  if (row.affected && pending) return row.failure ? '中断中' : '待核实';
  if (elapsed < row.backup + row.change + row.wait) return row.failure ? '恢复中' : '查回执';
  return time < row.end ? '验收' : '已通过';
}
