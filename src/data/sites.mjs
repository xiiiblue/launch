export const siteNames = ['甲','乙','丙'];
export const options = {
  arch: ['x86单机','ARM单机','K3S集群'],
  db: ['独立库','共用库'],
  network: ['在线分发','离线交接'],
  login: ['标准登录','快捷岗位']
};
export const defaults = [
  { arch:0, db:1, network:0, login:0 },
  { arch:1, db:1, network:0, login:1 },
  { arch:2, db:0, network:1, login:0 }
];

export function sitePlan(sites) {
  const batches = new Map();
  const images = new Set();
  const offline = [];
  sites.forEach(({arch,db,network},i)=>{
    const key=db ? '共用库' : siteNames[i]+'的独立库';
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(siteNames[i]);
    images.add(options.arch[arch]);
    if(network) offline.push(siteNames[i]);
  });
  const migrations=[...batches].map(([key,group])=>{
    const waiting=group.filter(name=>offline.includes(name));
    const parts=[key+' · '+group.join('、')];
    parts.push(waiting.length ? '先等'+waiting.join('、')+'带回整包核验回执。' : '在线分发后逐站核验完整制品。');
    parts.push(group.length>1 ? '一起核实各写入者和恢复点，共同停写，只迁移一次，再逐站验收。'
      : '核实恢复点后独立停写、迁移和验收。');
    return parts;
  });
  return {images:[...images], migrations, offline};
}
