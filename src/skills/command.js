{
// 指挥战法。涉及概率时一律走引擎随机序列，战法间互不共享临时状态。
const wd='武力', it='智力', cm='统率', sp='先攻', hp='兵力';
const phys='兵刃', magic='谋略', adapt='自适应';
const inc=(bag,key,n=1)=>bag[key]=(bag[key]||0)+n;
const cap=(bag,key,n)=> (bag[key]||0)<n;
const attrMax=(c,u)=>[wd,it,cm,sp].reduce((a,b)=>c.val(u,a)>=c.val(u,b)?a:b);
const prefer=(c,list,predicate)=>c.one(list.some(predicate)?list.filter(predicate):list);
const selfPlus=(c)=>[c.me,...c.pick(c.mates)];
const first=(c,list,n=2)=>[...list].sort((a,b)=>a.hp-b.hp).slice(0,n);
const enemyPair=c=>c.pick(c.foes,2);
const friendPair=c=>c.pick(c.allies,2);
const dual=(c,t,n)=>{c.dmg(t,phys,n); c.dmg(t,magic,n)};
const reduceHit=(c,p)=>{c.e.mult*=1-p/100;c.log(c.target.name+' 本次减伤 '+p+'%')};
const token=(c,t)=>c.add(t,'抵御',1,99,99);
const upper=(c,t)=>c.val(t,wd)>=c.val(t,it)?phys:magic;
const ride=u=>u.troop==='骑'||u.troop==='枪';
const anyEnemy=(c,u)=>u&&u.side!==c.me.side;
const alive=u=>u&&u.hp>0;
const selfCast=e=>e.src&&e.src.native===e.skill;

// 可学习
rule('上兵伐谋','每轮初单敌谋伤120%，每过一轮按初始值多10%。',{
 start(c){c.dmg(c.one(c.foes),magic,120+12*(c.r-1))}
});
rule('久砺成锋','前3轮全队受伤时50%叠加当轮减伤5%，轮末每层转2%连击，整场上限10层。',{
 allyHurt(c){if(c.r<=3&&cap(c.mem,'stacks',10)&&c.roll(50,'砥砺')){
  inc(c.mem,'stacks');inc(c.tmp,'n');c.add(c.allies,'减伤',5,1,10)
 }},
 end(c){for(let i=0;i<(c.tmp.n||0);i++)c.add(c.allies,'连击',2,99,10)}
});
rule('任人择势','第3轮给队友会心、奇谋各80%及对应伤害40%，按本人对应暴击次数分别递减10%。',{
 start(c){if(c.r===3)for(const k of ['会心','奇谋']){
  c.add(c.mates,k,80);c.add(c.mates,k+'伤害',40)
 }},
 allyHit(c){const {src,kind,crit}=c.e;
  if(c.r<3||src===c.me||!crit)return;
  const k=kind===phys?'会心':'奇谋',key=src.id+k;
  if(cap(c.mem,key,8))c.add(src,k,80-10*inc(c.mem,key))
 }
});
rule('保境安民','自己与开局最低统率队友前2轮受击50%减伤20%，第3、4轮受击治疗80%，合计每轮4次。',{
 init(c){c.mem.team=[c.me,c.low(c.mates,cm)]},
 allyGuard(c){if(c.r>0&&c.r<3&&c.mem.team?.includes(c.target)&&c.roll(50,'护佑'))reduceHit(c,20)},
 allyHurt(c){if((c.r===3||c.r===4)&&c.mem.team?.includes(c.target)&&cap(c.tmp,'n',4)){
  inc(c.tmp,'n');c.heal(c.target,80)
 }}
});
rule('同舟共济','行动时治疗自身及一名随机队友，各90%。',{
 turn(c){c.heal(selfPlus(c),90)}
});
rule('固若金汤','开局按当前统率加15%，第2轮起轮初60%嘲讽两敌2轮。',{
 init(c){c.add(c.me,cm,.15*c.val(c.me,cm))},
 start(c){if(c.r>=2&&c.roll(60,'群嘲'))c.add(enemyPair(c),'嘲讽',1,2)}
});
rule('奇正相生','第2轮起轮初65%治疗两人150%，轮末独立65%打两敌150%谋伤。',{
 start(c){if(c.r>=2&&c.roll(65,'治疗'))c.heal(friendPair(c),150)},
 end(c){if(c.r>=2&&c.roll(65,'攻敌'))c.dmg(enemyPair(c),magic,150)}
});
rule('岿然不动','当轮每抵御2次全队统率+24，至多3层。轮末治疗兵力最低者60%，每层再加20%。',{
 allyBlock(c){if(inc(c.tmp,'n')%2===0&&c.tmp.n<=6)c.add(c.allies,cm,24,1,3)},
 end(c){c.heal(c.low(c.allies,hp),60+20*Math.min(3,Math.floor((c.tmp.n||0)/2)))}
});
rule('恩威并行','前3轮自带战法治疗令受疗者减伤3%，最多6层。第4轮起行动时打两敌50%谋伤，未计累计治疗加成。',{
 allyHeal(c){if(c.r<=3&&selfCast(c.e)&&!['攻心','倒戈'].includes(c.e.tag))c.add(c.target,'减伤',3,99,6)},
 turn(c){if(c.r>=4)c.dmg(enemyPair(c),magic,50)}
});
rule('惩前毖后','轮初打两敌90%谋伤，轮末治疗我方前排50%。未计累计治疗加成。',{
 start(c){c.dmg(enemyPair(c),magic,90)},
 end(c){c.heal(c.allies.filter(x=>x.front),50)}
});
rule('折冲御侮','前3轮随机两人减伤24%，第4轮初全队治疗360%。',{
 init(c){c.add(friendPair(c),'减伤',24,3)},
 start(c){if(c.r===4)c.heal(c.allies,360)}
});
rule('披坚执锐','前排优先一人兵刃减伤20%，行动前治疗80%。开局武力最高者普攻后50%追加100%兵刃。',{
 init(c){c.mem.protect=prefer(c,c.allies,x=>x.front);c.add(c.mem.protect,'兵刃减伤',20);c.mem.attacker=c.high(c.allies,wd)},
 allyTurn(c){if(c.e.src===c.mem.protect)c.heal(c.e.src,80)},
 allyBasic(c){if(c.e.src===c.mem.attacker&&c.roll(50,'追打'))c.strike(c.e.src,c.one(c.foes),phys,100)}
});
rule('挫锐折锋','前3轮敌方最高武力者兵刃伤害降低25%，最高智力者谋伤降低25%。',{
 init(c){c.add(c.high(c.foes,wd),'兵刃增伤',-25,3);c.add(c.high(c.foes,it),'谋略增伤',-25,3)}
});
rule('文治武功','行动时60%对相同两敌各打100%兵刃、100%谋伤。',{
 turn(c){if(c.roll(60,'文治武功'))dual(c,enemyPair(c),100)}
});
rule('断敌粮道','轮初随机一敌断粮2轮，轮末对所有断粮敌人造成110%谋伤。',{
 start(c){c.add(c.one(c.foes),'断粮',1,2)},
 end(c){c.dmg(c.foes.filter(x=>c.has(x,'断粮')),magic,110)}
});
rule('步步为营','轮初自己与随机队友分别判定本轮减伤24%，初始60%，每轮提高10个百分点。',{
 start(c){for(const u of selfPlus(c))if(c.roll(Math.min(100,60+10*(c.r-1)),u.name+' 布防'))c.add(u,'减伤',24,1)}
});
rule('潜师袭远','己方自带战法每伤敌2次，自身本轮减伤5%。达4层全队增伤10%。轮末按50%加每层10%判定治疗最低兵力者160%。',{
 allyHit(c){if(!selfCast(c.e)||!anyEnemy(c,c.target))return;
  if(inc(c.tmp,'hits')%2===0){
   c.add(c.me,'减伤',5,1,99);
   if(inc(c.tmp,'layers')===4)c.add(c.allies,'增伤',10,1)
  }
 },
 end(c){if(c.roll(Math.min(100,50+10*(c.tmp.layers||0)),'潜袭治疗'))c.heal(c.low(c.allies,hp),160)}
});
rule('潜龙在渊','前3轮禁普攻，第4、6、8轮末按武智高者打全敌340%、380%、420%。',{
 init(c){c.add(c.me,'禁普攻',1,3)},
 end(c){if([4,6,8].includes(c.r))c.dmg(c.foes,adapt,260+20*c.r)}
});
rule('狂风大作','第2、4轮全场风暴2轮。每轮初60%造成谋伤，奇数轮全敌100%，偶数轮单敌280%。',{
 start(c){if(c.r===2||c.r===4)c.add(c.units,'风暴',1,2);
  if(c.roll(60,'风袭'))c.dmg(c.r%2?c.foes:c.one(c.foes),magic,c.r%2?100:280)
 }
});
rule('百战不殆','按开局武、智、统最高者分别记录，受击60%对应属性+7，各最多8层。',{
 init(c){c.mem.lead=[wd,it,cm].map(k=>[k,c.high(c.allies,k)])},
 allyHurt(c){for(const [k,t] of c.mem.lead||[])if(t===c.target&&cap(c.mem,k,8)&&c.roll(60,k+'提升')){
  inc(c.mem,k);c.add(t,k,7,99,8)
 }}
});
rule('睿虑合图','前排受伤后随机两名己将奇谋+2%，每名最多15层。',{
 allyHurt(c){if(c.target.front)c.add(friendPair(c),'奇谋',2,99,15)}
});
rule('瞋目横矛','横矛前排优先。持有者伤敌后50%施加畏惧，已有畏惧改为持有者兵刃增伤2%，每敌每轮最多1次。',{
 init(c){c.mem.spear=prefer(c,c.allies,u=>u.front);c.add(c.mem.spear,'横矛')},
 allyHit(c){const {src,to}=c.e;
  if(src!==c.mem.spear||!anyEnemy(c,to)||c.tmp[to.id]||!c.roll(50,'横矛'))return;
  c.tmp[to.id]=true;
  if(c.has(to,'畏惧'))c.add(src,'兵刃增伤',2,99,99);else c.add(to,'畏惧',1,1)
 }
});
rule('空城计','前3轮双方主动率−14%，第4轮己方最高智力者谋伤+16%，最低者谋略减伤16%。',{
 init(c){c.add(c.units,'主动率',-14,3)},
 start(c){if(c.r===4){c.add(c.high(c.allies,it),'谋略增伤',16);c.add(c.low(c.allies,it),'谋略减伤',16)}}
});
rule('舍生取义','前2轮全军连击+30%，最高武力者清醒，施放者震慑。',{
 init(c){c.add(c.allies,'连击',30,2);c.add(c.high(c.allies,wd),'清醒',1,2);c.add(c.me,'震慑',1,2)}
});
rule('蓄势待发','每轮初两名队友增伤+7%，逐轮累积。',{
 start(c){c.add(c.mates,'增伤',7,99,99)}
});
rule('调和阴阳','自己与开局随机队友受击前35%治疗25%加每名女将10%，压制来源同类型输出3%两轮，每轮最多3次。',{
 init(c){c.mem.team=selfPlus(c);c.mem.rate=25+10*c.allies.filter(x=>x.female).length},
 allyGuard(c){const {src,to,kind}=c.e;
  if(c.mem.team?.includes(to)&&[phys,magic].includes(kind)&&cap(c.tmp,'n',3)&&c.roll(35,'阴阳')){
   inc(c.tmp,'n');c.add(src,kind+'增伤',-3,2,10);c.heal(to,c.mem.rate)
  }
 }
});
rule('避其锐气','开局自己和一名随机队友减伤26%，持续4轮。',{
 init(c){c.add(selfPlus(c),'减伤',26,4)}
});
rule('金城汤池','每轮初全队分别判定获得1层抵御，初始80%，每轮降低8个百分点。',{
 start(c){for(const t of c.allies)if(c.roll(Math.max(0,80-8*(c.r-1)),t.name+' 抵御'))token(c,t)}
});
rule('铸甲销戈','前3轮初判定一次，65%给全队各加1层抵御。',{
 start(c){if(c.r<=3&&c.roll(65,'全队抵御'))token(c,c.allies)}
});
rule('随机应变','第2轮起敌方武智最高者各40%受影响，属性−20、增伤−5.56%，每轮幅度增加8%，降伤待核。',{
 start(c){if(c.r<2)return;const scale=1+.08*(c.r-2);
  const picks=[wd,it].map(k=>[k,c.high(c.foes,k)]);
  for(const [k,t] of picks)if(t&&c.roll(40,k+'应变')){
   c.add(t,k,-20*scale,1);c.add(t,'增伤',-5.56*scale,1)
  }
 }
});
rule('雾笼山河','队友前4轮免控30%，发动主动后30%治疗100%并减伤10%两轮，准备战法额外判定一次。',{
 init(c){c.add(c.mates,'免控',30,4)},
 allyActive(c){
  const u=c.e.src;
  if(c.r>4||u===c.me)return;
  const n=c.e.prepared?2:1;
  for(let i=0;i<n;i++)if(c.roll(30,'大雾')){c.heal(u,100);c.add(u,'减伤',10,2,3)}
 }
});

// 武将自带
rule('临机制胜','每次施加负面时70%攻击两敌60%谋伤，每轮至多4次，累计每4次群疗40%。',{
 anyDebuff(c){if(cap(c.tmp,'n',4)&&c.roll(70,'临机制胜')){
  inc(c.tmp,'n');c.dmg(enemyPair(c),magic,60);if(inc(c.mem,'total')%4===0)c.heal(c.allies,40)
 }}
});
rule('九伐中原','轮末等概率讨伐1至3次，每次对两敌各打兵谋40%。当轮此前每次伤敌系数+5，最多9次。逃兵公式未知，暂不计。',{
 allyHit(c){if(anyEnemy(c,c.target))inc(c.tmp,'n')},
 end(c){let n=c.one([1,2,3]);const pct=40+5*Math.min(c.tmp.n||0,9);
  c.log('本轮讨伐 '+n+' 次，兵刃、谋略各 '+pct+'%');
  while(n-- > 0&&c.foes.length)dual(c,enemyPair(c),pct)
 }
});
rule('乱世奸雄','全队减伤14%，倒戈、攻心各6%，开局统率最高者受伤后30%治疗40%。',{
 init(c){c.add(c.allies,'减伤',14);c.add(c.allies,'倒戈',6);c.add(c.allies,'攻心',6);c.mem.lead=c.high(c.allies,cm)},
 allyHurt(c){if(c.target===c.mem.lead&&c.roll(30,'恢复'))c.heal(c.target,40)}
});
rule('云行雨施','自身减伤固定20%。队友主动判定失败后50%消耗1层云身重试，初始10层。',{
 init(c){c.add(c.me,'减伤',20);c.mem.cloud=10;c.log('获得10层云身')},
 allyFail(c){if(c.e.src!==c.me&&c.mem.cloud>0&&!c.e.retry&&c.roll(50,'云身')){
  c.e.retry=true;c.mem.cloud--;c.log('消耗1层云身重试，剩余 '+c.mem.cloud+' 层')
 }}
});
rule('僭号天子','前4轮初全队统率依次+80、65、50、35。第4轮统率最高队友增伤15%，行动后以自身武力打全敌160%兵刃，未改用统率。',{
 start(c){if(c.r<=4)c.add(c.allies,cm,95-15*c.r,1);
  if(c.r===4){c.mem.seal=c.high(c.mates,cm);c.add(c.mem.seal,'增伤',15)}
 },
 allyAfter(c){if(c.e.src===c.mem.seal)for(const t of c.foes)c.strike(c.e.src,t,phys,160)}
});
rule('兴王定霸','己方造成兵刃伤害后60%治疗本人40%，谋伤后60%给本人减伤14%两轮，至多两层。',{
 allyHit(c){if(c.e.kind===phys&&c.roll(60,'兵刃恢复'))c.heal(c.e.src,40);
  if(c.e.kind===magic&&c.roll(60,'谋略减伤'))c.add(c.e.src,'减伤',14,2,2)
 }
});
rule('兵动若神','自身减伤12%。每轮首次受伤和累计每获60点统率得军令，按直接属性增益计，军令自身不再触发。10层打全敌260%兵刃，不计统率差。',(()=>{
 const order=c=>{if(!cap(c.mem,'orders',10))return;
  const n=inc(c.mem,'orders');c.log('军令 '+n+' / 10');c.add(c.allies,cm,25,99,10);
  if(n===10)c.dmg(c.foes,phys,260)
 };
 return {
  init(c){c.add(c.me,'减伤',12)},
  hurt(c){if(!c.tmp.hurt){c.tmp.hurt=true;order(c)}},
  allyBuff(c){if(c.target!==c.me||c.e.key!==cm||c.e.skill===c.name)return;
   inc(c.mem,'plus',Math.max(0,Number(c.e.amount)||0));
   while(c.mem.plus>=60&&cap(c.mem,'orders',10)){c.mem.plus-=60;order(c)}
  }
 }
})());
rule('决堰倾涛','己方主动施放后两敌每层输出−2%，上限15。第3至5轮每层另受伤+2%，伤人后虚弱概率固定8%。',{
 allyActive(c){const pool=c.foes.filter(u=>cap(c.mem,u.id,15));
  for(const t of c.pick(pool,2)){
   inc(c.mem,t.id);c.add(t,'增伤',-2,99,15);
   if(c.r>=3&&c.r<=5)c.add(t,'易伤',2,1,15)
  }
 },
 start(c){if(c.r>=3&&c.r<=5)for(const u of c.foes)for(let i=0;i<(c.mem[u.id]||0);i++)c.add(u,'易伤',2,1,15)},
 allyHurt(c){const s=c.e.src;
  if(c.r>=3&&c.r<=5&&s&&c.mem[s.id]&&c.roll(8,'决堰虚弱'))c.add(s,'虚弱',1,1)
 }
});
rule('凤仪淑慎','女将前3轮减伤20%，大额受击每轮首次由其余存活队友各分担33%，按传递处理。第3轮起女将增伤15%，行动时打单敌120%。',{
 init(c){c.add(c.allies.filter(x=>x.female),'减伤',20,3)},
 allyGuard(c){const t=c.target;
  if(c.r>3||!t.female||c.tmp[t.id]||c.e.amount<=t.hp*.08)return;
  c.tmp[t.id]=true;
  const others=c.allies.filter(x=>x!==t);
  if(others.length){reduceHit(c,33*others.length);c.direct(others,Math.round(.33*c.e.amount),'传递')}
 },
 start(c){if(c.r===3)c.add(c.allies.filter(x=>x.female),'增伤',15)},
 allyTurn(c){const u=c.e.src;if(c.r>=3&&u.female)c.strike(u,c.one(c.foes),upper(c,u),120)}
});
rule('千机重城','己方行动时60%得抵御，兵力未半另判50%。抵御后本轮减伤、谋伤各+8%，最多2层。',{
 allyTurn(c){const u=c.e.src;if(c.roll(60,'筑城'))token(c,u);if(u.hp<u.max/2&&c.roll(50,'坚守'))token(c,u)},
 allyBlock(c){c.add(c.target,'减伤',8,1,2);c.add(c.target,'谋略增伤',8,1,2)}
});
rule('合聚群雄','自身行动时，己方武、智、先各自最高者攻击敌方该项最低者，兵刃、谋略各75%。',{
 turn(c){for(const k of [wd,it,sp]){
  const u=c.high(c.allies,k),t=c.low(c.foes,k);
  if(u&&t){c.strike(u,t,phys,75);c.strike(u,t,magic,75)}
 }}
});
rule('固镇襄樊','奇数轮受后排伤害−30%、前排−15%。偶数轮初随机两敌各75%技穷一轮。',{
 guard(c){if(c.r%2&&c.e.src)reduceHit(c,c.e.src.front?15:30)},
 start(c){if(c.r%2===0)for(const u of enemyPair(c))if(c.roll(75,'技穷'))c.add(u,'技穷',1,1)}
});
rule('国色','每轮初随机两敌本轮易伤20%，随机两名己将各治疗180%。',{
 start(c){c.add(enemyPair(c),'易伤',20,1);c.heal(friendPair(c),180)}
});
rule('天下骁锐','骑兵、枪兵普攻后增伤5%，最多6层。第3轮起两兵种行动时打单敌140%兵刃。',{
 allyBasic(c){if(ride(c.e.src))c.add(c.e.src,'增伤',5,99,6)},
 allyTurn(c){if(c.r>=3&&ride(c.e.src))c.strike(c.e.src,c.one(c.foes),phys,140)}
});
rule('太平余响','己方主动发动后80%打两敌140%谋伤，本轮每次成功后减10个百分点。妖术目标按实伤40%治疗兵力最低者。',{
 allyActive(c){if(!c.roll(Math.max(0,80-10*(c.tmp.n||0)),'太平余响'))return;
  inc(c.tmp,'n');for(const u of enemyPair(c)){
   const spell=c.has(u,'妖术'),v=c.dmg(u,magic,140);
   if(spell&&v>0)c.restore(c.low(c.allies,hp),Math.round(v*.4))
  }
 }
});
rule('太平授道','按队友最高属性模拟对应赠技，用面板概率独立判定，主动改在行动初施放。每轮首次属性增益50%群体谋伤100%。',{
 init(c){for(const u of c.mates){
  const k=attrMax(c,u);c.mem[u.id]=k;
  const skill={[wd]:'斩将夺旗',[it]:'黄天惑心',[cm]:'固若金汤',[sp]:'兵贵神速'}[k];
  c.log(u.name+' 领受'+skill);if(k===cm)c.add(u,cm,.15*c.val(u,cm))
 }},
 start(c){for(const u of c.mates)if(c.mem[u.id]===cm&&c.r>=2&&c.roll(60,'固若金汤'))c.add(enemyPair(c),'嘲讽',1,2)},
 allyTurn(c){const u=c.e.src,k=c.mem[u.id];
  if(![wd,it].includes(k)||c.has(u,'震慑')||c.has(u,'技穷')||!c.roll(55,'授道主动'))return;
  if(k===wd){const t=c.low(c.foes,cm);if(!t)return;
   const old=c.has(t,'断粮');c.strike(u,t,phys,220);c.add(t,'断粮',1,2);if(old)c.strike(u,t,phys,80)
  }else for(const t of c.foes){const old=c.has(t,'妖术');c.strike(u,t,magic,140);c.add(t,'妖术',1,2);if(old)c.add(t,'增伤',-16,1)}
 },
 allyBasic(c){const u=c.e.src;if(c.mem[u.id]===sp&&c.roll(40,'兵贵神速')){
  c.add(u,sp,30,2);for(const t of enemyPair(c))c.strike(u,t,phys,180)
 }},
 allyBuff(c){if(c.r>0&&!c.tmp.used&&[wd,it,cm,sp].includes(c.e.key)){
  c.tmp.used=true;if(c.roll(50,'授道'))c.dmg(c.foes,magic,100)
 }}
});
rule('子午奇谋','己方施加畏惧时追打60%兵刃，30%流血两轮。按己方流血伤害叠倒戈3%，最多15层，未额外结算流血。',{
 anyDebuff(c){if(c.e.src?.side===c.me.side&&c.e.key==='畏惧'&&anyEnemy(c,c.target)){
  c.dmg(c.target,phys,60);if(c.roll(30,'流血'))c.add(c.target,'流血',1,2)
 }},
 allyHit(c){if(c.e.key==='流血'||c.e.skill==='流血')c.add(c.me,'倒戈',3,99,15)}
});
rule('屯田令','前3轮双方输出−35%。每轮初全队受疗+10%累积，并治疗全队100%。',{
 init(c){c.add(c.units,'增伤',-35,3)},
 start(c){c.add(c.allies,'受疗',10,99,99);c.heal(c.allies,100)}
});
rule('平乱定叛','自身统率+60，受伤后50%令来源增伤−10%两轮，最多4层。',{
 init(c){c.add(c.me,cm,60)},
 hurt(c){if(c.roll(50,'平乱'))c.add(c.e.src,'增伤',-10,2,4)}
});
rule('建计举人','全军奇谋、看破各15%。自身治疗后35%按实际治疗量再恢复一次，不计奇谋对概率的影响。',{
 init(c){c.add(c.allies,'奇谋',15);c.add(c.allies,'看破',15)},
 allyHeal(c){if(c.e.src===c.me&&c.e.amount>0&&c.roll(35,'双倍恢复'))c.restore(c.target,c.e.amount)}
});
rule('怀锋献策','后排优先一名队友获钟会武智各12%，受自带伤害−10%。第2轮起各60%锁定武智最低者打兵谋各50%，文韬武略未模拟。',{
 init(c){const u=c.mem.mate=prefer(c,c.mates,x=>!x.front);
  for(const k of [wd,it])c.add(u,k,.12*c.val(c.me,k))
 },
 allyGuard(c){if(c.target===c.mem.mate&&selfCast(c.e))reduceHit(c,10)},
 turn(c){if(c.r>=2)for(const k of [wd,it])c.dmg(c.roll(60,'锁定'+k)?c.low(c.foes,k):c.one(c.foes),k===wd?phys:magic,50)}
});
rule('慎思笃行','队友自带伤敌分别叠笃行，减伤4%、暴击伤害+15%，上限5。轮末每人打单敌20%加每层20%的兵谋择高伤害，未叠暴击率。',{
 allyHit(c){const u=c.e.src;
  if(u===c.me||!selfCast(c.e)||!cap(c.tmp,u.id,5))return;
  inc(c.tmp,u.id);c.add(u,'减伤',4,1,5);c.add(u,'会心伤害',15,1,5);c.add(u,'奇谋伤害',15,1,5)
 },
 end(c){for(const u of c.mates)c.strike(u,c.one(c.foes),upper(c,u),20+20*(c.tmp[u.id]||0))}
});
rule('携民渡江','开局全队统率+18。轮末全队治疗100%，再净化兵力最低者1项负面并治疗90%。',{
 init(c){c.add(c.allies,cm,18)},
 end(c){c.heal(c.allies,100);const t=c.low(c.allies,hp);c.clean(t,1);c.heal(t,90)}
});
rule('无当飞军','前3轮弓兵增伤14%，伤敌后35%叠伏矢，每层易伤4%，最多3层。轮末打伏矢目标100%加每层25%兵刃，未计克制。',{
 init(c){c.add(c.allies.filter(x=>x.troop==='弓'),'增伤',14,3)},
 allyHit(c){const t=c.target;
  if(c.r<=3&&c.e.src.troop==='弓'&&anyEnemy(c,t)&&cap(c.tmp,t.id,3)&&c.roll(35,'伏矢')){
   inc(c.tmp,t.id);c.add(t,'易伤',4,1,3)
  }
 },
 end(c){for(const u of c.foes)if(c.tmp[u.id])c.dmg(u,phys,100+25*c.tmp[u.id])}
});
rule('星罗棋布','队友谋略减伤10%，本人按13%计。棋局效果与阵型加成暂未纳入。',{
 init(c){c.add(c.mates,'谋略减伤',10);c.add(c.me,'谋略减伤',13)}
});
rule('智令从计','每轮初最高武力者谋略减伤15%，其追击后追加单敌140%谋伤，未计武力加成。',{
 start(c){c.mem.lead=c.high(c.allies,wd);c.add(c.mem.lead,'谋略减伤',15,1)},
 allyPursuit(c){if(c.e.src===c.mem.lead)c.dmg(c.one(c.foes),magic,140)}
});
rule('木牛流马','奇数轮初全队本轮增伤25%，偶数轮初治疗全队220%。',{
 start(c){if(c.r%2)c.add(c.allies,'增伤',25,1);else c.heal(c.allies,220)}
});
rule('权倾朝野','行动时夺取场上其余人统率至轮末，每人20点、每轮按初始值少10%。打全敌兵谋各60%，未计统率加成。',{
 turn(c){const v=Math.max(0,20-2*(c.r-1)),all=c.units.filter(u=>u!==c.me);
  if(v>0){c.add(all,cm,-v,1);c.add(c.me,cm,v*all.length,1)}
  dual(c,c.foes,60)
 }
});
rule('权御九锡','开局随机两敌减伤各−10%，本人获得对应减伤。先攻最低者每次行动从两敌各夺10点智力。',{
 init(c){const t=enemyPair(c);c.add(t,'减伤',-10);c.add(c.me,'减伤',t.length*10);c.mem.royal=c.low(c.allies,sp)},
 allyTurn(c){if(c.e.src===c.mem.royal){
  const t=enemyPair(c);c.add(t,it,-10,99,99);c.add(c.mem.royal,it,t.length*10,99,99)
 }}
});
rule('横江破阵','本轮敌方最低兵力者受主动或追击伤害后，易伤+5%，最多5层，再打100%兵刃。未调整目标选中率。',{
 start(c){const t=c.mem.weak=c.low(c.foes,hp);if(t)c.log(t.name+' 被标记破绽')},
 allyHit(c){if(c.target===c.mem.weak&&['主动','追击'].includes(c.e.tag)){
  c.add(c.target,'易伤',5,1,5);c.dmg(c.target,phys,100)
 }}
});
rule('每战先登','自己与一名同排优先队友先攻+30、增减伤各14%。自己在前排则前2轮额外提升30%。',{
 init(c){const t=[c.me,...c.pick(c.mates.filter(x=>x.front===c.me.front),1)];
  if(t.length===1)t.push(...c.pick(c.mates));
  for(const [k,v] of [[sp,30],['增伤',14],['减伤',14]]){
   c.add(t,k,v);if(c.me.front)c.add(t,k,v*.3,2,2)
  }
 }
});
rule('流风回雪','轮初本人及一名后排优先队友各恢复140%，该队友增伤25%，本轮首段非普攻强制暴击。',{
 start(c){const u=c.mem.mate=prefer(c,c.mates,t=>!t.front);
  c.heal(c.me,140);c.heal(u,140);c.add(u,'增伤',25,1)
 },
 allyPre(c){if(c.e.src===c.mem.mate&&c.e.tag!=='普攻'&&!c.tmp.used){
  c.tmp.used=true;c.e.forceCrit=true;c.log('洛神使本次攻击必定暴击')
 }}
});
rule('渊然难测','每次受击后获得对应类型10%减伤，两种合计至多5次。',{
 hurt(c){if(cap(c.mem,'n',5)){inc(c.mem,'n');c.add(c.me,c.e.kind===phys?'兵刃减伤':'谋略减伤',10,99,5)}}
});
rule('焰燎江天','智力最高队友50%为自身代伤并减40%，以传递处理。其自带谋伤25%给2至3敌迟滞，打迟滞目标52%加每层7%谋伤，每轮至多2次，未忽略减伤。',{
 init(c){c.mem.mate=c.high(c.mates,it)},
 guard(c){if(alive(c.mem.mate)&&c.roll(50,'代伤')){
  c.e.mult=0;c.direct(c.mem.mate,Math.round(.6*c.e.amount),'传递')
 }},
 allyPre(c){if(c.e.src!==c.mem.mate||!selfCast(c.e)||c.e.kind!==magic||!cap(c.tmp,'n',2)||!c.roll(25,'迟滞'))return;
  inc(c.tmp,'n');c.add(c.pick(c.foes,c.roll(50,'第三名迟滞目标')?3:2),'迟滞',1,2,99);
  for(const t of c.foes)if(c.has(t,'迟滞'))c.dmg(t,magic,52+7*c.val(t,'迟滞'))
 }
});
rule('百里疑城','前4轮己方受击前25%获得抵御。第4轮起全军统率+40，全敌洪水2轮。',{
 allyGuard(c){if(c.r<=4&&c.roll(25,'疑城'))token(c,c.target)},
 start(c){if(c.r===4){c.add(c.allies,cm,40);c.add(c.foes,'洪水',1,2)}}
});
rule('皇思淑仁','轮初60%随机两名己将规避+18%两轮，轮末随机两名己将治疗120%。',{
 start(c){if(c.roll(60,'规避'))c.add(friendPair(c),'规避',18,2)},
 end(c){c.heal(friendPair(c),120)}
});
rule('算无遗策','郭嘉及最高智力队友主动率+6%，郭嘉主动发动后60%追加同战法一次，跳过再次准备。',{
 init(c){c.add(c.me,'主动率',6);c.add(c.high(c.mates,it),'主动率',6)},
 active(c){if(!c.e.repeated&&c.roll(60,'追加发动'))c.e.repeat=true}
});
rule('素衣约俭','前4轮全队累计每损失2000兵力，最低兵力两人本轮减伤15%，至多4层，各50%获得抵御。',{
 allyHurt(c){if(c.r>4)return;inc(c.mem,'damage',c.e.amount);
  while(c.mem.damage>=2000){
   c.mem.damage-=2000;
   const t=first(c,c.allies);c.add(t,'减伤',15,1,4);
   for(const u of t)if(c.roll(50,u.name+' 获得抵御'))token(c,u)
  }
 }
});
{
 const boats=c=>{if(cap(c.tmp,'n',5)&&c.roll(50,'草船借箭')){
  inc(c.tmp,'n');c.dmg(c.one(c.foes),magic,80)
 }};
 rule('草船借箭','自身攻心24%，每次造成或受到伤害后50%打随机一敌80%谋伤，合计每轮最多5次，不递归触发。',{
  init(c){c.add(c.me,'攻心',24)},hit:boats,hurt:boats
 });
}
rule('荼蘼心计','智力最高者普攻后追加70%谋伤，25%叠心计，谋伤每层+3%至多10层。每次行动后追加普攻，未限制追击及调整70%系数。',{
 init(c){c.mem.lead=c.high(c.allies,it)},
 allyBasic(c){const s=c.e.src;if(s!==c.mem.lead)return;
  c.strike(s,c.target,magic,70);if(cap(c.mem,'n',10)&&c.roll(25,'心计')){
   inc(c.mem,'n');c.add(s,'谋略增伤',3,99,10)
  }
 },
 allyAfter(c){const s=c.e.src;if(s===c.mem.lead&&!c.has(s,'震慑')&&!c.has(s,'缴械')&&!c.has(s,'禁普攻'))c.assist(s,c.one(c.foes))}
});
rule('虎踞江东','每学一主动，全队主动率+7%、兵刃减伤5%。每学一非主动，全队连击率+28%、谋略减伤5%。',{
 init(c){const types=(c.me.learnedTypes||[]).filter(Boolean);
  const act=types.filter(x=>x==='主动').length,other=types.length-act;
  if(act){c.add(c.allies,'主动率',7*act);c.add(c.allies,'兵刃减伤',5*act)}
  if(other){c.add(c.allies,'连击',28*other);c.add(c.allies,'谋略减伤',5*other)}
 }
});
rule('誓死无退','全队累计每受5000伤害，盾兵各50%获得4%增减伤，最多5层，触发者按武力打两敌100%兵刃，未计统率加成。',{
 allyHurt(c){inc(c.mem,'damage',c.e.amount);
  while(c.mem.damage>=5000){
   c.mem.damage-=5000;
   for(const u of c.allies)if(u.troop==='盾'&&c.roll(50,u.name+' 无退')){
    c.add(u,'增伤',4,99,5);c.add(u,'减伤',4,99,5);for(const t of enemyPair(c))c.strike(u,t,phys,100)
   }
  }
 }
});
rule('诡道玄机','轮初90%使一敌一队友混乱两轮。已混乱的敌人改受300%谋伤，队友改为与贾诩各恢复110%。本队误伤减60%。',{
 start(c){if(!c.roll(90,'混乱'))return;
  const t=c.one(c.foes),u=c.one(c.mates);
  if(t){if(c.has(t,'混乱'))c.dmg(t,magic,300);else c.add(t,'混乱',1,2)}
  if(u){if(c.has(u,'混乱'))c.heal([c.me,u],110);else c.add(u,'混乱',1,2)}
 },
 allyGuard(c){if(c.e.src?.side===c.me.side)reduceHit(c,60)}
});
rule('连环计','看破+20%。奇数轮全敌连环，己方命中连环目标后，其他连环敌人各承受实伤的25%，不递归传递。',{
 init(c){c.add(c.me,'看破',20)},
 start(c){if(c.r%2)c.add(c.foes,'连环',1,1)},
 allyHit(c){if(c.r%2&&anyEnemy(c,c.target)&&c.has(c.target,'连环')&&c.e.amount>0&&c.e.tag!=='传递'){
  const t=c.foes.filter(u=>u!==c.target&&c.has(u,'连环'));c.direct(t,Math.round(c.e.amount*.25),'传递')
 }}
});
rule('释权御下','前排优先一名队友获刘禅兵力40%等值临时护盾，未扣除本人兵力。此队友40%代伤，每轮末按较高武智打两次随机单敌100%，未计传递和逃兵减伤。',{
 init(c){const t=c.mem.heir=prefer(c,c.mates,x=>x.front);c.add(t,'伏兵',Math.round(c.me.hp*.4))},
 guard(c){if(alive(c.mem.heir)&&c.roll(40,'代伤')){
  c.e.mult=0;c.direct(c.mem.heir,c.e.amount,'传递')
 }},
 end(c){const u=c.mem.heir;if(alive(u))for(let i=0;i<2;i++)c.strike(u,c.one(c.foes),upper(c,u),100)}
});
rule('雄护南疆','全队兵刃减伤8%，夷族按孟获、祝融夫人和木鹿大王计为12%。己方自带战法降敌属性后35%由武力最高者追加90%兵刃，不计兵力差。',{
 init(c){for(const x of c.allies)c.add(x,'兵刃减伤',['孟获','祝融夫人','木鹿大王'].includes(x.name)?12:8)},
 anyDebuff(c){if(c.e.src?.side===c.me.side&&selfCast(c.e)&&anyEnemy(c,c.target)&&[wd,it,cm,sp].includes(c.e.key)&&c.roll(35,'南疆追打')){
  c.strike(c.high(c.allies,wd),c.target,phys,90)
 }}
});
rule('雄踞西凉','前3轮队友追击增伤20%，各自行动后50%追加普攻一次。',{
 init(c){c.add(c.mates,'追击增伤',20,3)},
 allyAfter(c){const u=c.e.src;
  if(c.r<=3&&u!==c.me&&!c.has(u,'震慑')&&!c.has(u,'缴械')&&!c.has(u,'禁普攻')&&c.roll(50,'追加普攻'))c.assist(u,c.one(c.foes))
 }
});
rule('驱兽御象','自己每尝试主动时50%影响随机1至2人，最高属性降6%，夺取8%减伤，打80%谋伤。每轮最多2次，效果本轮叠加。',{
 attempt(c){if(!cap(c.tmp,'n',2)||!c.roll(50,'御象'))return;
  inc(c.tmp,'n');const t=c.pick(c.foes,c.roll(50,'第二个目标')?2:1);
  for(const u of t){
   const k=attrMax(c,u);c.add(u,k,-.06*c.val(u,k),1,2);
   c.add(u,'减伤',-8,1,2);c.add(c.me,'减伤',8,1,4);c.dmg(u,magic,80)
  }
 }
});
rule('麻沸散','轮末给兵力最低的队友减伤16%和清醒，持续1轮，同时治疗240%。无存活队友则不发动。',{
 end(c){const t=c.low(c.mates,hp);if(t){c.add(t,'减伤',16,1);c.add(t,'清醒',1,1);c.heal(t,240)}}
});
}
