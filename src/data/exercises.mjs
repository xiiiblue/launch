// 教学任务耗时为合成秒数。共享角色核验固定在最后，不参与优先级排序。
export const jobs = [
  { id:'lint', title:'静态检查', cost:42 },
  { id:'build', title:'编译', cost:28 },
  { id:'type', title:'前端类型', cost:36, after:'build' },
  { id:'web', title:'前端测试', cost:38, after:'type' },
  { id:'root', title:'根测试', cost:94, after:'build' },
];
const exclusive = {id:'exclusive', title:'独占检查', cost:12};

export function planCI(priority, workers) {
  const queued = priority.map(id => jobs.find(job => job.id === id));
  const planned = [];
  const free = Array(workers).fill(0);
  let now = 0;
  while (queued.length) {
    const slot = free.findIndex(t => t <= now);
    const next = queued.findIndex(job => !job.after ||
      planned.some(p => p.id === job.after && p.end <= now));
    if(next < 0 || slot < 0) {
      now = Math.min(...free.filter(t => t > now));
      if (!Number.isFinite(now)) throw new Error('检查任务依赖无法满足');
      continue;
    }
    const [job] = queued.splice(next,1);
    free[slot] = now + job.cost;
    planned.push({...job, slot, start:now, end:free[slot]});
  }
  const start = Math.max(...free);
  const total = start + exclusive.cost;
  planned.push({...exclusive, slot:null, start, end:total});
  return {planned,total};
}

// 全量模式停写后制作新恢复点。在线模式导出、试恢复与等待期间允许写入。
export function backupPlan({database, files, delay, tolerance, safe, online}) {
  const dump = 30*database;
  const trial = 45*database + 45;
  const sync = 60*files;
  const cut = 120;
  const gap = dump + trial + delay*60;
  const full = dump + sync + trial + cut;
  const allowed = safe && gap <= tolerance*60;
  return {dump,trial,sync,cut,full,gap,allowed,selected:online && allowed ? cut : full};
}
