// 自动配将。所有候选都经 simulate() 对战，适配度仅影响候选生成概率。
const searchModes={
 quick:{name:'快速',base:120,mut:60,stage1:4,keep:28,stage2:12,final:10,n:50},
 standard:{name:'标准',base:400,mut:200,stage1:6,keep:72,stage2:24,final:15,n:100},
 deep:{name:'深入',base:1260,mut:660,stage1:8,keep:140,stage2:45,final:20,n:300}
};
const allHeroes=Object.keys(H),learnable=Object.keys(S).filter(k=>S[k].kind==='可学');
const searchSeed=(base,offset)=>1+(base-1+offset)%4294967295;
const masksFor=f=>f==='1'?[1,2,4]:f==='2'?[3,5,6]:[1,2,3,4,5,6];
function canFill(n){
 const a=[];
 for(let i=0;i<=2;i++)for(let j=0;j<=2;j++)if(n-i-j>=0&&n-i-j<=2)a.push([i,j,n-i-j]);
 return a
}
function comb(n,k){if(n<k||k<0)return 0;let v=1;for(let i=1;i<=k;i++)v=v*(n-i+1)/i;return Math.round(v)}
function poolSize(n,m,f,l=0){
 const count=Math.min(6,m);
 let ways=canFill(count).length;
 for(let i=0;i<count;i++)ways*=m-i;
 return ways*comb(n-l,3-l)*masksFor(f).length
}
const rankOrder=(x,y)=>y.win-x.win||x.loss-y.loss||(y.own-y.opp)-(x.own-x.opp)||x.index-y.index;
const groupId=t=>t.map(u=>u.name).sort().join('|');
const lineId=t=>t.map(u=>[u.name,+u.front,...u.skills].join('/')).sort().join('|');
async function searchLineups(spec,notify=()=>{},stop=()=>false){
 const {enemy,lvl,max,rounds,seed}=spec,mode=searchModes[spec.mode];
 const heroes=allHeroes.filter(h=>spec.heroes.includes(h)),skills=learnable.filter(k=>spec.skills.includes(k));
 const required=heroes.filter(x=>spec.required?.includes(x)),others=heroes.filter(x=>!required.includes(x));
 if(!mode||!validInt(seed,1,4294967295)||!validInt(rounds,1,8)||!validInt(max,1,100000)||!validInt(lvl,1,100)||heroes.length<3||required.length>3)throw Error('请检查武将与参数，至少选择三名武将。');
 const masks=masksFor(String(spec.front)),use=Math.min(skills.length,6),dist=canFill(use);
 const space=poolSize(heroes.length,skills.length,String(spec.front),required.length);
 const exhaustive=space<=mode.base+mode.mut,allFinal=space<=Math.max(18,mode.final);
 let st=seed^0x419a5c37;
 const rnd=()=>{st=(st+0x6D2B79F5)|0;let t=Math.imul(st^st>>>15,1|st);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
 const int=n=>Math.floor(rnd()*n),one=a=>a[int(a.length)];
 function perm(a){const t=a.slice();for(let i=t.length-1;i>0;i--){const j=int(i+1);[t[i],t[j]]=[t[j],t[i]]}return t}
 const catalog=new Map(heroes.map((h,i)=>[h,i])),picked=new Set(skills),enemyNames=enemy.map(u=>u.name);
 const cached=Object.fromEntries(heroes.map(h=>[h,{...newMember([h,'',''],0,lvl),hp:max,max}]));
 const teams=[],seen=new Set(),tested=new Set(),spentSkills=new Set();
 let limited=0,total=0,last=-1;
 function tick(label,percent,force=false){
  if(stop())throw Error('已停止');
  const now=performance.now();
  if(!force&&last>=0&&now-last<90)return null;
  last=now;notify({label,percent:Math.round(percent),candidates:teams.length,total});
  return new Promise(resolve=>setTimeout(resolve,0))
 }
 function put(a){
  const t=a.map(u=>({...cached[u.name],front:u.front,skills:[u.skills[0]||'',u.skills[1]||'']})).sort((a,b)=>catalog.get(a.name)-catalog.get(b.name));
  let sig=lineId(t);if(seen.has(sig))return false;
  const sk=t.flatMap(u=>u.skills).filter(Boolean);
  if(sk.length!==use||new Set(sk).size!==use||sk.some(x=>!picked.has(x))||new Set(t.map(x=>x.name)).size!==3||!required.every(h=>t.some(u=>u.name===h)))return false;
  seen.add(sig);teams.push({team:t,index:teams.length,group:groupId(t)});
  t.forEach(u=>tested.add(u.name));sk.forEach(x=>spentSkills.add(x));return true
 }
 function bestFront(h){
  const opts=masks.map(m=>[m,h.reduce((v,k,i)=>{
   let d=cached[k].stats[2],tag=S[H[k].skill].category;
   return v+((m>>i)&1?1:-1)*(d-200+(tag==='防御'?70:tag==='治疗'?-40:0)+(H[k].troop==='盾'?22:0)+(rnd()-.5)*65)
  },0)]);
  return rnd()<.43?one(masks):opts.sort((a,b)=>b[1]-a[1])[0][0]
 }
 function chooseSkill(team,u,available,biased=true){
  if(!biased||available.length<=1||rnd()<.14)return one(available);
  const mates=team.filter(v=>v!==u).map(v=>v.name),own=u.skills.filter(Boolean);
  // 随机抽小组比适配，避免只选固定搭配。
  const k=Math.min(available.length,5+int(6));
  let winner,score=-Infinity;
  for(let a=0;a<k;a++){
   const sk=k===available.length?available[a]:one(available);
   const v=affinity(u.name,sk,own,enemyNames,u.front,mates)+rnd()*16;
   if(v>score){winner=sk;score=v}
  }
  return winner||one(available)
 }
 function generate(names,bias,forced){
  const h=perm(names),mask=bestFront(h),t=h.map((name,i)=>({name,front:!!(mask&(1<<i)),skills:[]}));
  const size=one(dist),order=perm([0,1,2].flatMap(i=>Array(size[i]).fill(i)));
  let pool=skills.slice();
  for(const i of order){
   let sk=forced&&pool.includes(forced)?forced:chooseSkill(t,t[i],pool,bias);
   forced=null;t[i].skills.push(sk);pool.splice(pool.indexOf(sk),1)
  }
  return t
 }
 function exact(){
  const visit=team=>{
   for(const m of masks)for(const sizes of dist){
    function deal(seq,rest){
     if(seq.length===use){
      let off=0;
      put(team.map((name,i)=>({name,front:!!(m&(1<<i)),skills:seq.slice(off,off+=sizes[i])})));return
     }
     for(const sk of rest)deal([...seq,sk],rest.filter(k=>k!==sk))
    }
    deal([],skills)
   }
  };
  function groups(h,i){if(h.length===3){visit(h);return}for(let j=i;j<others.length;j++)groups([...h,others[j]],j+1)}
  groups(required,0)
 }
 function mutate(parent){
  const t=parent.map(u=>({name:u.name,front:u.front,skills:u.skills.filter(Boolean)}));
  const step=int(10);
  if(step<2){
   const u=one(t.filter(u=>!required.includes(u.name))),open=others.filter(k=>!t.some(v=>v.name===k));
   if(u&&open.length)u.name=one(open);
   else if(step===0)for(const u of t)u.skills.reverse();
  }else if(step<4){
   const m=one(masks);t.forEach((u,i)=>u.front=!!(m&(1<<i)))
  }else if(step<7||use===skills.length){
   const cards=t.flatMap((u,i)=>u.skills.map((v,j)=>[i,j]));
   if(cards.length){
    const [i,j]=one(cards),dest=one(t);
    if(dest.skills.length<2&&dest!==t[i])dest.skills.push(t[i].skills.splice(j,1)[0]);
    else if(dest.skills.length){const z=int(dest.skills.length);[t[i].skills[j],dest.skills[z]]=[dest.skills[z],t[i].skills[j]]}
   }
  }else{
   const u=one(t.filter(u=>u.skills.length));
   if(u){
    const pool=skills.filter(s=>!t.some(v=>v.skills.includes(s)));
    if(pool.length){let j=int(u.skills.length);u.skills[j]='';u.skills[j]=chooseSkill(t,u,pool)}
   }
  }
  return t
 }
 function allow(a){
  if(!a||a.length!==3||a.some(u=>!catalog.has(u.name)))return;
  if(!masks.includes(a.reduce((m,u,i)=>m+(u.front?(1<<i):0),0)))return;
  put(a)
 }
 function varied(entries,k,fraction){
  if(entries.length<=k)return entries;
  const best=entries.slice(0,Math.ceil(k*fraction)),groups=new Set(best.map(x=>x.group));
  for(const e of entries)if(!groups.has(e.group)&&best.length<k){best.push(e);groups.add(e.group)}
  for(const e of entries)if(best.length<k&&!best.includes(e))best.push(e);
  return best
 }
 async function evaluate(inputs,n,offset,label,start,end){
  const scores=[];
  for(let j=0;j<inputs.length;j++){
   const row=inputs[j],cfg={teams:[row.team,enemy],rounds,seed};
   validate(cfg);
   const v={team:row.team,index:row.index,group:row.group,win:0,loss:0,draw:0,n,own:0,opp:0,first:{},limited:0};
   for(let k=0;k<n;k++){
    const value=searchSeed(seed,offset+k),sim=simulate(cfg,value,false);
    const key=sim.outcome==='甲胜'?'win':sim.outcome==='乙胜'?'loss':'draw';
    v[key]++;v.first[key]??=value;v.own+=sim.hp[0];v.opp+=sim.hp[1];
    if(sim.limited){limited++;v.limited++}total++;
    if(total%8===0){
     const y=tick(label,start+(end-start)*(j+(k+1)/n)/inputs.length);if(y)await y
    }
   }
   v.own/=n;v.opp/=n;scores.push(v)
  }
  return scores.sort(rankOrder)
 }
 await tick('生成候选',0,true);
 if(exhaustive)exact();
 else{
  allow(spec.current);
  for(let i=0;i<presets.length;i++)allow(lineup(i));
  const cycle=perm(others),cycleSkills=perm(skills);let left=0;
  const buildFresh=(j)=>{
   const h=required.slice();
   while(h.length<3){const x=cycle[left++%cycle.length];if(!h.includes(x))h.push(x)}
   if(j>Math.ceil(cycle.length/Math.max(1,3-required.length))&&j%2===0){
    h.splice(required.length,3-required.length,...perm(others).slice(0,3-required.length))
   }
   return generate(h,j%5!==0,cycleSkills[j*2]&&j*2<cycleSkills.length?cycleSkills[j*2]:null)
  };
  for(let j=0;j<mode.base*24&&teams.length<mode.base;j++){
   const candidate=buildFresh(j);
   if(j<cycleSkills.length&&use&&j*2+1<cycleSkills.length){
    const old=candidate.flatMap(u=>u.skills),s=cycleSkills[j*2+1];
    if(!old.includes(s)&&old.length>1){const u=candidate.find(x=>x.skills.some(v=>v!==cycleSkills[j*2]));u.skills[u.skills.findIndex(v=>v!==cycleSkills[j*2])]=s}
   }
   put(candidate);
   if(j%48===0){let y=tick('生成候选',Math.min(5,5*teams.length/mode.base));if(y)await y}
  }
 }
 if(!teams.length)throw Error('没有符合条件的队伍，请调整武将选择。');
 let finalists=teams;
 if(!allFinal){
  const stage=await evaluate(teams,mode.stage1,200000,'初筛对战',5,exhaustive?54:36);
  if(!exhaustive){
   const firstCount=teams.length,parents=varied(stage,Math.min(36,Math.ceil(mode.keep*.6)),.6);
   for(let j=0;j<mode.mut*55&&teams.length<firstCount+mode.mut;j++){
    const t=parents[Math.floor(rnd()*rnd()*parents.length)].team;
    if(j%7===6||j>mode.mut*5)put(generate([...required,...perm(others).slice(0,3-required.length)],j<mode.mut*5));
    else put(mutate(t));
    if(j%100===0){const y=tick('调整战法与站位',36);if(y)await y}
   }
   stage.push(...await evaluate(teams.slice(firstCount),mode.stage1,200000,'换将与战法复筛',36,54));
   stage.sort(rankOrder)
  }
  const mid=varied(stage,mode.keep,.74);
  const next=await evaluate(mid,mode.stage2,100000,'候选复赛',54,76);
  finalists=varied(next,mode.final,.8);
 }
 const rows=await evaluate(finalists,mode.n,0,'同种子复测',allFinal?5:76,100);
 if(stop())throw Error('已停止');
 notify({label:'完成',percent:100,candidates:teams.length,total});
 return {rows,total,space,candidates:teams.length,allFinal:rows.length===teams.length,exhaustive:space===teams.length,covered:tested.size,used:spentSkills.size,limited}
}
