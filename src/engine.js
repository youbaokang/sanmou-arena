const RULES=Object.create(null);
function rule(name,note,hooks){
 if(!S[name]||RULES[name]||!hooks||typeof note!=='string')throw Error('规则有误 '+name);
 RULES[name]={note,hooks};
}
const keys=['武力','智力','统率','先攻'], cols=['strength','intellect','command','initiative'];
const clamp=(x,min=0,max=100)=>Math.min(max,Math.max(min,x)), round=x=>Math.round(x*100)/100;
const arr=x=>Array.isArray(x)?x:(x?[x]:[]);
const number=x=>Number(x.toFixed(3));
const fallback={'托孤赴义':75,'淑懿之德':55};
function chanceOf(sk){return S[sk].rate_max??S[sk].rate_base??fallback[sk]??50}
function panel(name,level){
 const h=H[name];return cols.map(k=>round(h[k]+(level-1)*h[k+'_growth']));
}
const femaleNames=new Set('孙尚香 小乔 大乔 步练师 吴国太 蔡文姬 张宁 邹氏 貂蝉 祝融夫人 吕玲绮 黄月英 甘夫人 糜夫人 马云禄 关银屏 甄洛 卞夫人 王异 张春华'.split(' '));
const controls=new Set('震慑 缴械 技穷 虚弱 断粮 嘲讽 混乱'.split(' ')), negatives=new Set([...controls,...'逐猎 丧胆 易伤 洪水 火攻 风暴 畏惧 妖术 流血 中毒 禁普攻 禁主动'.split(' ')]);
const ptKeys=new Set(['抵御','伏兵',...keys]);
const pcKeys=new Set('增伤 减伤 兵刃增伤 兵刃减伤 谋略增伤 谋略减伤 主动增伤 主动减伤 追击增伤 追击减伤 普攻增伤 普攻减伤 反击增伤 会心 奇谋 会心伤害 奇谋伤害 破甲 看破 主动率 自带主动率 追击率 连击 反击 规避 倒戈 攻心 受疗 治疗 免控 易伤'.split(' '));
function simulate(config,seed,detail=true){
 let n=seed>>>0, r=0,phase='init',depth=0,budget=0,limited=0;
 const random=()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
 const units=[],teams=[[],[]],events=[],rounds=[];
 for(const [side,line] of config.teams.entries()) for(const [ix,cfg] of line.entries()){
  const h=H[cfg.name],max=cfg.max,hp=cfg.hp;
  const u={id:'AB'[side]+(ix+1),side,name:cfg.name,female:femaleNames.has(cfg.name),troop:h.troop,native:h.skill,front:cfg.front,level:cfg.lvl,
   stats:Object.fromEntries(keys.map((k,i)=>[k,cfg.stats[i]])),max,hp,initial:hp,wounded:max-hp,status:[],learnedTypes:cfg.skills.filter(Boolean).map(sk=>S[sk].type),
   dmg:0,friendly:0,rec:0,received:0,taken:0,kills:0,count:0,parts:Object.create(null),counter:0,extra:0};
  u.slots=[h.skill,...cfg.skills].filter(Boolean).map(name=>{
   if(!RULES[name])throw Error('缺少规则 '+name);
   return {u,name,kind:S[name].type,h:RULES[name].hooks,mem:{},tmp:{},ready:0,busy:false}
  });
  units.push(u);teams[side].push(u)
 }
 const alive=u=>!!u&&u.hp>0,live=a=>a.filter(alive);
 const ended=()=>teams.some(t=>!t.some(alive));
 const slots=units.flatMap(u=>u.slots);
 const hooks=Object.create(null);
 for(const sl of slots)for(const k of Object.keys(sl.h))(hooks[k]??=[]).push(sl);
 const log=(type,src,to,sk,line,why='')=>{if(detail)events.push([r,type,src?.id||'',to?.id||'',sk||'',line,why])};
 const one=a=>a.length?a[Math.floor(random()*a.length)]:undefined;
 function pick(a,num=1){a=a.filter(v=>v!=null&&(typeof v!=="object"||alive(v)));const b=[];while(a.length&&b.length<num)b.push(a.splice(Math.floor(random()*a.length),1)[0]);return b}
 function val(u,k){
  if(!u)return 0;
  if(k==='兵力')return u.hp;
  let v=u.stats[k]||0;
  for(const s of u.status)if(s.key===k)v+=s.value;
  if(k==='统率'&&has(u,'洪水'))v-=20;
  if(k==='智力'&&has(u,'火攻'))v-=15;
  if(k==='先攻'&&has(u,'风暴'))v-=30;
  return keys.includes(k)?Math.max(0,round(v)):round(v)
 }
 function has(u,k){
  if(!u)return false;
  if(controls.has(k)&&(has(u,'清醒')||(k==='技穷'&&has(u,'免疫技穷'))))return false;
  return u.status.some(s=>s.key===k&&s.value!==0)
 }
 const bad=u=>u?.status.some(s=>s.neg&&has(u,s.key))||false;
 const extreme=(a,k,sign)=>live(a).sort((x,y)=>sign*(val(y,k)-val(x,k)))[0];
 function test(src,sk,p,reason,to,always=false){
  p=clamp(p);const x=random()*100,ok=x<p;
  if(detail&&(always||reason&&p>0&&p<100))log('判定',src,to,sk,(reason||'发动')+' · '+(ok?'成功':'未通过')+'（'+round(p)+'%）','随机数 '+number(x)+' / 100，低于 '+round(p)+' 时通过');
  return ok
 }
 function part(u,k){return u.parts[k]??={d:0,h:0,hits:0,n:0}}
 function add(src,sk,tgt,key,value=1,turns=99,cap=1){
  if(value===0&&cap===1){remove(src,sk,tgt,s=>s.src===src&&s.sk===sk&&s.key===key);return}
  for(const u of arr(tgt)){
   if(!alive(u)||!value||!Number.isFinite(value))continue;
   const neg=negatives.has(key)?value>0:value<0;
   if(controls.has(key)&&(has(u,'清醒')||key==='技穷'&&has(u,'免疫技穷')||val(u,'免控')>0&&test(u,'免控',val(u,'免控'),'免控',src))){
    log('状态',src,u,sk,'免疫'+key);continue
   }
   const until=turns>=90?99:Math.max(1,r+(phase==='end'?1:0))+Math.max(1,turns)-1;
   const matches=u.status.filter(s=>s.key===key&&s.src===src&&s.sk===sk);
   const refreshing=matches.length>=Math.max(1,cap);
   if(refreshing)u.status.splice(u.status.indexOf(matches[0]),1);
   u.status.push({src,sk,key,value,until,neg,permanent:phase==='init'});
   if(detail){
    const v=pcKeys.has(key)||ptKeys.has(key)||value!==1?(value>0?' +':' ')+round(value)+(pcKeys.has(key)?'%':''):'';
    log('状态',src,u,sk,(refreshing?'刷新':'施加')+'「'+key+'」'+v+' · '+(until>=99?'至战末':'至第 '+until+' 回合末'),(neg?'负面':'增益')+(cap>1?' · '+Math.min(cap,matches.length+1)+' / '+cap+' 层':''))
   }
   const ev={src,to:u,key,skill:sk,amount:value};
   if(neg){emit('debuff',src,ev);emit('anyDebuff',null,ev)}
   else emit('allyBuff',u,ev,true);
  }
 }
 function remove(src,sk,tg,match,num=99){
  for(const u of arr(tg)){
   if(!u)continue;
   const list=u.status.filter(match).slice(0,num);
   if(!list.length)continue;
   u.status=u.status.filter(s=>!list.includes(s));
   log('状态',src,u,sk,'移除 '+list.map(x=>x.key).join('、'))
  }
 }
 function heal(src,tg,sk,rate,fixed=false){
  let sum=0;
  if(!alive(src))return 0;
  for(const to of arr(tg)){
   if(!alive(to))continue;
   const i=val(src,'智力'),p=src.hp;
   const coeff=(.930094206+.00553321*Math.pow(p,.274780015))*(.002574137*i*i+.055828036*i+117.63758);
   const mod=Math.max(0,1+val(src,'治疗')/100)*Math.max(0,1+val(to,'受疗')/100)*(has(to,'断粮')?.3:1);
   const raw=Math.round((fixed?rate:coeff*rate/100)*mod);
   const amount=Math.max(0,Math.min(raw,to.wounded,to.max-to.hp)),before=to.hp;
   if(!Number.isFinite(amount))throw Error('治疗参数异常 '+sk);
   to.hp+=amount;to.wounded-=amount;src.rec+=amount;to.received+=amount;part(src,sk).h+=amount;sum+=amount;
   if(detail)log('治疗',src,to,sk,'恢复 '+amount+' · '+before+' → '+to.hp,(fixed?'定量 '+round(rate):'智力 '+i+' · 施法兵力 '+p+' · 治疗基数 '+round(coeff)+' × '+rate+'%')+' × 修正 '+number(mod)+' ≈ '+raw+'，可恢复伤兵 '+(to.wounded+amount));
   if(amount>0)emit('allyHeal',src,{src,to,skill:sk,amount},true)
  }
  return sum
 }

 function hit(src,to,sk,tag,kind,rate,opt={}){
  if(!src||!alive(to)||(!alive(src)&&!opt.dot)||!rate||rate<0)return 0;
  if(++budget>1400||depth>18){limited++;return 0}
  if(kind==='自适应')kind=val(src,'武力')>=val(src,'智力')?'兵刃':'谋略';
  const phy=kind==='兵刃',critKey=phy?'会心':'奇谋',fixed=!!opt.fixed;
  let e={src,to,skill:sk,tag,kind,rate,mult:1,crit:false,amount:0};
  if(!fixed&&!opt.dot&&val(to,'规避')>0&&!has(src,'必中')&&test(to,'规避',val(to,'规避'),'规避',src)){
   log('状态',src,to,sk,'规避成功 · 伤害 0');emit('dodge',to,e);return 0
  }
  const sourceHP=src.hp;
  let amount=rate,why='';
  if(!fixed){
   emit('pre',src,e);emit('allyPre',src,e,true);
   const critP=val(src,critKey)+(opt.extraCrit||0);
   e.crit=!opt.noCrit&&!!(e.forceCrit||critP>0&&test(src,sk,critP,critKey,to,true));
   const crit=e.crit?Math.max(1,1.5+val(src,critKey+'伤害')/100-(has(src,'妖术')?.15:0)):1;
   const a=val(src,phy?'武力':'智力'),d=val(to,'统率')*(opt.ignore?0:phy?1-clamp(val(src,'破甲'))/100:1),i=val(to,'智力')*(1-clamp(val(src,'看破'))/100);
   const base=Math.max(1,360+a-(phy?d:(d+i)/2));
   const troops=.5+.5*clamp(sourceHP/src.max,0,1);
   const up=Math.max(0,1+val(src,'增伤')/100);
   const down=Math.max(0,1+(val(to,'易伤')+(has(to,'畏惧')?10:0)-val(to,'减伤'))/100);
   const specific=[1+val(src,kind+'增伤')/100,1+val(src,tag+'增伤')/100,1-val(to,kind+'减伤')/100,1-val(to,tag+'减伤')/100,has(src,'虚弱')?.3:1].reduce((s,x)=>s*Math.max(0,x),1);
   amount=base*rate/100*up*down*specific*crit*troops;
   if(detail)why=(phy?'360 + 武力 '+a+' − 有效统率 '+round(d):'360 + 智力 '+a+' − (有效统率 '+round(d)+' + 有效智力 '+round(i)+') ÷ 2')+' → 基础 '+round(base)+'；系数 '+round(rate)+'% × 增伤 '+number(up)+' × 承伤 '+number(down)+' × 分类及虚弱 '+number(specific)+' × '+critKey+' '+round(crit)+' × 兵力 '+number(troops)+'（'+sourceHP+'/'+src.max+'）';
  }else if(detail)why=kind+'原值 '+round(rate);
  e.amount=Math.round(Math.max(0,amount*e.mult));
  const estimated=e.amount,priorMult=e.mult;
  if(!fixed){emit('guard',to,e);emit('allyGuard',to,e,true)}
  if(!alive(to))return 0;
  const raw=e.amount===estimated?Math.round(amount*e.mult):Math.round(e.amount*(priorMult?e.mult/priorMult:1));
  if(!Number.isFinite(raw))throw Error('伤害参数异常 '+sk);
  if(!fixed&&raw>0&&has(to,'抵御')){
   remove(to,'抵御',to,s=>s.key==='抵御',1);
   log('状态',src,to,sk,'抵御 · 伤害 0','原估算 '+raw+'，消耗 1 层抵御');
   e.amount=0;emit('block',to,e);emit('allyBlock',to,e,true);return 0
  }
  e.amount=Math.max(0,raw);
  for(const sh of to.status.filter(s=>s.key==='伏兵'&&s.value>0)){
   const absorb=Math.min(Math.floor(sh.value),e.amount);sh.value-=absorb;e.amount-=absorb;
   if(absorb>0)log('状态',to,src,'伏兵','吸收 '+absorb);
  }
  if(e.amount>=to.hp)emit('fatal',to,e);
  const before=to.hp,loss=e.amount=clamp(Math.round(e.amount),0,before);
  src.dmg+=loss;if(src.side===to.side)src.friendly+=loss;to.taken+=loss;to.hp-=loss;
  to.wounded+=Math.floor(loss*.8);
  const ps=part(src,sk);ps.d+=loss;ps.hits++;
  if(detail)log('伤害',src,to,sk,kind+' '+loss+(e.crit?' · '+critKey:'')+'　'+before+' → '+to.hp,why+' × 技能修正 '+number(e.mult)+'，估算 '+raw+'，实扣 '+loss+(loss!==raw?'（分担、护盾、免死或剩余兵力限制）':''));
  if(!to.hp){if(src.side!==to.side)src.kills++;log('退场',src,to,sk,'兵力耗尽，退出战斗')}
  if(loss>0&&!fixed){
   const leech=phy?'倒戈':'攻心',pct=val(src,leech);
   if(pct>0&&alive(src)&&src.wounded)heal(src,src,leech,loss*pct/100,true);
   emit('hurt',to,e);emit('allyHurt',to,e,true);
   emit('hit',src,e);emit('allyHit',src,e,true)
  }
  return loss
 }
 function apply(sl,hook,e){
  if(!sl.h[hook]||(sl.busy&&hook!=='fatal')||!alive(sl.u))return;
  if(depth>=18||budget>1400){limited++;return}
  const wasBusy=sl.busy;depth++;sl.busy=true;
  const me=sl.u,name=sl.name,tag=sl.kind;
  const my=teams[me.side],other=teams[1-me.side];
  const confused=(tag==='主动'||tag==='追击')&&hook==='cast'&&has(me,'混乱');
  const ctx={me,name,r,mem:sl.mem,tmp:sl.tmp,e,target:e.to,
   get units(){return live(units)}, get foes(){return live(confused?units.filter(u=>u!==me):other)},
   get allies(){return live(my)},get mates(){return live(my).filter(x=>x!==me)},
   one,pick,val,has,bad,high:(a,k)=>extreme(a,k,1),low:(a,k)=>extreme(a,k,-1),
   downStat:t=>!!t&&(t.status.some(s=>keys.includes(s.key)&&s.value<0)||['洪水','火攻','风暴'].some(k=>has(t,k))),
   debuffCount:t=>t?new Set(t.status.filter(s=>s.neg&&has(t,s.key)).map(s=>s.key)).size:0,
   add:(...args)=>add(me,name,...args),remove:(u,k)=>remove(me,name,u,s=>s.key===k),
   clean:(u,n)=>remove(me,name,u,s=>s.neg&&!s.permanent,n),dispel:(u,n)=>remove(me,name,u,s=>!s.neg&&!s.permanent,n),
   roll:(p,why)=>test(me,name,p,why||'效果触发'),log:t=>log('战法',me,null,name,t),
   heal:(a,p)=>heal(me,a,name,p),restore:(a,v)=>heal(me,a,name,v,true),
   dmg:(a,k,p,opt)=>arr(a).reduce((s,t)=>s+hit(me,t,name,tag,k,p,opt),0),
   direct:(a,p,k='传递')=>arr(a).reduce((s,t)=>s+hit(me,t,name,tag,k,p,{fixed:true}),0),
   basic:(u,opt)=>basic(me,u,true,opt),assist:(u,t)=>u&&t?basic(u,t,true):0,
   strike:(u,t,k,p)=>!alive(u)?0:arr(t).reduce((s,x)=>s+hit(u,x,name,tag,k,p),0)
  };
  try{sl.h[hook](ctx)}catch(err){throw new Error(name+'/'+hook+' '+err.message,{cause:err})}finally{sl.busy=wasBusy;depth--}
 }
 function emit(hook,u,e={},side=false){
  const pool=hooks[hook];if(!pool)return;
  for(const sl of pool)if(!u||(side?sl.u.side===u.side:sl.u===u))apply(sl,hook,e)
 }
 function cast(sl,to){
  const src=sl.u,sk=sl.name,active=sl.kind==='主动';
  if(!alive(src)||ended()||sl.busy)return;
  const prepared=/准备(?:1|一)回合/.test(S[sk].summary);
  const e={src,to,skill:sk,tag:sl.kind,prepared};
  if(!sl.ready){
   if(active)emit('attempt',src,e);
   const bonus=active?val(src,'主动率')+(sk===src.native?val(src,'自带主动率'):0):val(src,'追击率');
   const p=chanceOf(sk)+bonus;
   let ok=test(src,sk,p,sl.kind+'发动',to,true);
   if(!ok&&active){
    emit('fail',src,e);emit('allyFail',src,e,true);
    if(e.retry)ok=test(src,sk,p,'重新判定',to,true)
   }
   if(!ok)return;
   if(prepared){
    if(has(src,'奇变'))remove(src,sk,src,s=>s.key==='奇变');
    else if(!(has(src,'黄天')&&test(src,sk,50,'跳过准备'))){
     sl.ready=r+1;log('战法',src,null,sk,'开始准备 · 下一回合释放');return
    }
   }
  }else if(sl.ready>r)return;
  sl.ready=0;
  for(let i=0;i<2&&alive(src)&&!ended();i++){
   if(i>0&&!e.repeat)break;
   log('战法',src,to,sk,i?'再次释放':prepared?'释放准备战法':'发动'+sl.kind);
   part(src,sk).n++;apply(sl,'cast',e);
   if(!i){
    emit(active?'active':'pursuit',src,e);
    emit(active?'allyActive':'allyPursuit',src,e,true)
   }
  }
 }
 function basic(src,to,extra=false,opt={}){
  if(!alive(src)||ended()||has(src,'震慑')||has(src,'禁普攻')||(!opt.bypass&&has(src,'缴械')))return 0;
  if(extra&&++src.extra>12){limited++;return 0}
  if(!to&&!extra){
   const taunt=has(src,'嘲讽')&&src.status.find(s=>s.key==='嘲讽'&&alive(s.src));
   const foes=live(teams[1-src.side]),ff=foes.filter(u=>u.front),bb=foes.filter(u=>!u.front);
   to=taunt?taunt.src:has(src,'混乱')?one(live(units).filter(u=>u!==src)):one(ff.length&&bb.length?(random()<.7?ff:bb):foes)
  }
  if(!alive(to))return 0;
  const e={src,to,skill:'普通攻击',kind:'兵刃',tag:'普攻',rate:100,amount:0,extra};
  emit('beforeBasic',src,e);
  if(!alive(src)||!alive(to))return 0;
  part(src,'普通攻击').n++;src.count++;
  if(extra)log('战法',src,to,'普通攻击','追加普攻');
  e.amount=hit(src,to,'普通攻击','普攻','兵刃',100);
  if(e.amount>0&&alive(src)){
   if(alive(to)&&to.counter<5&&val(to,'反击')>0&&!has(to,'震慑')&&test(to,'反击',val(to,'反击'),'反击',src)){
    to.counter++;hit(to,src,'反击','反击','兵刃',100)
   }
   if(alive(src)){
    emit('basic',src,e);emit('allyBasic',src,e,true);
    for(const sl of src.slots)if(sl.kind==='追击'&&!has(src,'震慑'))cast(sl,to)
   }
  }
  return e.amount
 }

 const totals=()=>teams.map(t=>t.reduce((s,u)=>s+u.hp,0));
 const snap=()=>rounds.push({r,hp:totals(),by:units.map(u=>u.hp),stats:detail?units.map(u=>[u.dmg-u.friendly,u.rec,u.taken]):[]});
 function order(){
  const [a,b]=teams.map(t=>live(t).sort((x,y)=>val(y,'先攻')-val(x,'先攻')));
  const list=[];
  while(a.length&&b.length){
   const p=clamp(.5+(val(a[0],'先攻')-val(b[0],'先攻'))/140,0,1);
   list.push((random()<p?a:b).shift())
  }
  return [...list,...a,...b]
 }
 function turn(u){
  if(!alive(u))return;
  log('行动',u,null,'行动','先攻 '+val(u,'先攻')+' · 兵力 '+u.hp,detail?keys.map(k=>k+' '+val(u,k)).join('　')+(u.status.length?'　状态 '+[...new Set(u.status.map(s=>s.key))].join('、'):''):'');
  for(const s of u.status.slice())if(alive(u)){
   if(s.key==='安抚')heal(s.src,u,s.sk,300);
   if(s.key==='流血'||s.key==='中毒')hit(s.src,u,s.key,'状态',s.key==='流血'?'兵刃':'谋略',s.value>1?s.value:50,{dot:true,noCrit:true})
  }
  if(!alive(u)||ended())return;
  const e={src:u,to:u};
  emit('allyTurn',u,e,true);emit('turn',u,e);
  if(!alive(u)||ended())return;
  const acts=u.slots.filter(s=>s.kind==='主动');
  const seal=['震慑','技穷','禁主动'].find(k=>has(u,k));
  if(seal&&acts.length){
   for(const s of acts){log('判定',u,null,s.name,seal+' · '+(s.ready?'中断准备':'跳过主动'));s.ready=0}
  }else for(const s of acts)if(!has(u,'震慑')&&!has(u,'技穷'))cast(s);
  if(!alive(u)||ended())return;
  const block=['震慑','缴械','禁普攻'].find(k=>has(u,k));
  if(block)log('判定',u,null,'普通攻击',block+' · 跳过普攻');
  else{
   basic(u);
   if(alive(u)&&!ended()&&val(u,'连击')>0&&test(u,'连击',val(u,'连击'),'连击',null,true))basic(u)
  }
  if(alive(u)&&!ended()){emit('after',u,e);emit('allyAfter',u,e,true)}
 }
 const initial=totals();
 const initOrder=order();
 for(const u of initOrder)emit('init',u,{src:u,to:u});
 snap();
 for(r=1;r<=config.rounds&&!ended();r++){
  budget=0;
  for(const u of units){
   u.extra=0;u.counter=0;
   const expired=u.status.filter(s=>s.until<r);
   if(expired.length&&alive(u)&&detail)log('状态',u,null,'状态到期',[...new Set(expired.map(s=>s.key))].join('、')+' 结束');
   u.status=u.status.filter(s=>s.until>=r);
   for(const sl of u.slots)sl.tmp={}
  }
  const queue=order();
  phase='start';
  if(detail)log('行动',null,null,'先攻顺序',queue.map(u=>'甲乙'[u.side]+'·'+u.name).join(' → '));
  for(const u of queue)if(!ended())emit('start',u,{src:u,to:u});
  phase='turn';
  for(const u of queue)if(!ended())turn(u);
  phase='end';
  for(const u of queue)if(!ended())emit('end',u,{src:u,to:u});
  snap()
 }
 const hp=totals(),outcome=hp[0]&&hp[1]?'平局':hp[0]?'甲胜':hp[1]?'乙胜':'平局';
 return {seed:seed>>>0,outcome,hp,initial,rounds,events,limited,roster:units.map(({id,name,side,initial,hp,max,dmg,friendly,rec,received,taken,kills,count,parts})=>({id,name,side,initial,hp,max,dmg,friendly,rec,received,taken,kills,count,parts}))}
}
