// 仅用于确定优先尝试的候选。没有伤害、胜率或真实战报参与打分。
// 固定按50级无加点面板比较，阵容数据取自带战法及已知的本人另一格。
function affinity(heroName,skillName,others=[],enemies=[],front=false,teammates=[]){
 if(!H[heroName]||S[skillName]?.kind!=='可学'||others.includes(skillName))return 0;
 if(!affinity.profiles){
  const skills=Object.create(null),heroes=Object.create(null);
  // “已有某状态才追加”不能当作自身会施加该状态。分别标注触发端与提供端。
  const flags=[
   ['战八方 疾行侧击 蹈锋饮血 瞋目横矛 万人之敌 龙吟四海 红妆缭乱 忠烈勇武','万人之敌 威震华夏 子午奇谋 龙吟四海 瞋目横矛 蹈锋饮血'],
   ['水淹七军 决水破敌 风急雨晦 百里疑城','五雷轰顶 决水破敌 巧利天灾'],
   ['烈火焚营 火羽 烈火张天 风助火势 火烧连营','趁火打劫 火烧连营 巧利天灾 风助火势'],
   ['风助火势 狂风大作 克敌如风 妖风大作','烈火焚营 风卷残云 克敌如风 巧利天灾 风助火势'],
   ['断敌粮道 揭竿而起 十面埋伏 斩将夺旗 白衣渡江 计袭粮仓','断敌粮道 斩将夺旗 白衣渡江 计袭粮仓'],
   ['黄天惑心 妖风大作 神上使','黄天惑心 太平余响 神上使'],
   ['上智为间 乘间投隙 乱敌方阵 诡道玄机','上智为间 乘间投隙 诡道玄机'],
   ['天香 一计决胜 乘虚而入 虎啸生威','一计决胜 乘虚而入'],
   ['攻其不备 料事如神 束手无策 水淹七军 长驱直入 固镇襄樊','攻其不备 长驱直入'],
   ['金城汤池 铸甲销戈 轻装驰援 百里疑城 千机重城 未雨绸缪 知人善任 荐计阻敌','千机重城 岿然不动'],
   ['坚壁清野 坚如磐石 固若金汤 诱敌深入 忠烈勇武','古之恶来 七进七出 刚烈 持军毅重 临危勇烈 缮甲厉兵 践墨随敌 忘私相助 平乱定叛'],
   ['如有神助 拔刀相向 算无遗策 虎啸生威 驱兽御象 威震华夏',''],
   ['冲锐巧变 黄天当立',''],
   ['骁勇之姿 裸衣血战 弦无虚发 骁勇无前 猿臂善射',''],
   ['势如破竹 伏兵四起 铁骑横冲 摧坚克难','纵马横枪'],
   ['坚壁清野 坚如磐石 固若金汤 诱敌深入 忠烈勇武','神上使 草船借箭 渊然难测 闭月 蹈锋饮血']
  ];
  for(const [name,s] of Object.entries(S)){
   const text=s.summary,cat=s.category,active=s.type==='主动',pursuit=s.type==='追击';
   const fields={name,cat,active,pursuit,make:0,use:0,
    phys:cat==='兵刃',magic:cat==='谋略',mixed:cat==='文武',heal:cat==='治疗',support:cat==='辅助',guard:cat==='防御',
    prepare:/准备[一1]回合/.test(text),attack:/兵刃|谋略\d|谋伤|普攻伤害/.test(text)&&!/^(未雨绸缪|临危勇烈|知人善任|缮甲厉兵|挫锐折锋|以静制动|星罗棋布|虎踞江东)$/.test(name),
    multi:/全敌|全体敌|敌方全体|两敌|2敌|连续|×[2-9]|随机2至/.test(text),
    basic:pursuit||/^(万夫莫当|强袭|勇冠三军|以战养战|运智铺谋|缮甲厉兵|锦帆渠魁|巧策引锋|天下骁锐)$/.test(name),
    amplify:/^(任人择势|蓄势待发|无难之志|久砺成锋|披坚执锐|舍生取义|百战不殆|瞋目横矛|睿虑合图|雾笼山河|任人唯贤)$/.test(name),
    avoid:name==='巧利天灾',
    silence:/技穷|震慑/.test(text)&&!/^耀武扬威$/.test(name),disarm:/缴械|震慑/.test(text)&&!/^骁勇无前$/.test(name),
    recover:/治疗|自疗|恢复兵力|攻心|倒戈/.test(text),
    abnormal:/震慑|混乱|虚弱|缴械|技穷|畏惧|断粮|流血|妖术|风暴|洪水|火攻|鸩毒|丧胆|嘲讽|易伤|降低|下降|夺取|承伤\+|敌方输出|各降/.test(text)&&!/^耀武扬威$/.test(name),
    wantsBad:/^(临机制胜|黄天当立|谈笑诛心|奇门遁甲|出其不意|穷追不舍|纵马横枪|横征暴敛)$/.test(name)
   };
   if(s.kind==='自带')fields.attack=/^(兵刃|文武|谋略)$/.test(cat)?!/^(算无遗策|古之恶来|裸衣血战|锦帆渠魁|神速奔袭|弦无虚发|猿臂善射|鹰视狼顾|鸩饮毒弑)$/.test(name):/^(兵动若神|闭月|太平授道|怀锋献策|无当飞军|智令从计|横江破阵|荼蘼心计)$/.test(name);
   if(fields.active)fields.use|=1<<11;
   if(fields.prepare)fields.use|=1<<12;
   if(fields.basic)fields.use|=1<<13;
   skills[name]=fields;
  }
  flags.forEach(([g,n],idx)=>{
   for(const k of g.split(' '))if(skills[k])skills[k].make|=1<<idx;
   for(const k of n.split(' '))if(skills[k])skills[k].use|=1<<idx;
  });
  // 以属性中段为中心，保留高低差异，避免极端属性主导全部判断。
  const scaled=n=>Math.max(-1.45,Math.min(1.25,(n-174)/70));
  for(const [name,h] of Object.entries(H)){
   const ability=skills[h.skill],stat=k=>h[k]+49*h[k+'_growth'];
   const w=scaled(stat('strength')),i=scaled(stat('intellect')),d=scaled(stat('command')),v=scaled(stat('initiative'));
   heroes[name]={w,i,d,v,n:ability,
    protector:ability.guard||ability.heal||ability.support,
    physical:w>.35&&w>i+.15,
    magical:i>.35&&i>w+.15};
  }
  affinity.profiles={skills,heroes};
 }
 const {skills,heroes}=affinity.profiles;
 const hero=heroes[heroName],a=skills[skillName];
 if(!hero||!a)return 0;
 const {w,i,d,v,n}=hero;
 let score=49;
 if(a.phys)score+=15*w+4*(w-i);
 if(a.magic)score+=15*i+4*(i-w);
 if(a.mixed)score+=/^(潜龙在渊|掠阵破军)$/.test(skillName)?11*Math.max(i,w):6*(i+w)+4*Math.min(i,w);
 if(a.heal)score+=skillName==='以战养战'?8*w+4*i:13*i;
 if(a.support||a.guard||a.heal)score+=hero.protector?6:-2;
 if(a.guard)score+=front?7:2;
 if(hero.protector&&!n.attack&&Math.max(w,i)<.93){
  if(a.heal||a.guard||a.amplify)score+=5;
  if(a.attack&&a.magic)score-=4;
 }
 if((a.cat==='防御'||a.cat==='治疗')&&n.heal)score+=4;
 if(a.amplify)score+=hero.protector?7:0;
 if(a.make&(1<<10))score+=(front?3:-7)+5*d+(w<-1?-5:0)+(n.heal?-5:0);
 if(a.active&&n.name==='耀武扬威')score-=17;
 if(a.pursuit&&n.pursuit)score+=4;
 if(a.phys&&n.phys||a.magic&&n.magic||a.mixed&&n.mixed)score+=4;
 if(a.multi&&a.attack&&a.cat===n.cat)score+=3;
 if(a.avoid)score-=16;

 let made=n.make,need=n.use,active=+n.active,proc=+n.pursuit,mage=n.magic&&n.attack;
 let abnormal=n.abnormal,supportCount=0,activeHit=n.active&&n.attack,otherSeen=false;
 for(const k of others){
  const o=skills[k];if(!o)continue;
  otherSeen=true;activeHit||=o.active&&o.attack;
  made|=o.make;need|=o.use;active+=+o.active;proc+=+o.pursuit;abnormal||=o.abnormal;
  mage||=o.magic&&o.attack;
  if(o.guard||o.heal||o.amplify)supportCount++;
  if((o.name==='潜龙在渊'||o.name==='以静制动')&&a.basic||o.name==='以静制动'&&a.active)score-=18;
  if((a.guard&&o.guard&&(a.make&o.make))||(a.heal&&o.heal))score-=6;
  if(o.name==='横扫千军'&&a.pursuit)score+=6;
  if((o.name==='运智铺谋'||o.name==='计逐穷寇')&&a.magic&&a.attack)score+=9;
 }
 const personal=(a.make&need)|(a.use&made);
 if(personal)score+=personal&(1<<10)?20:personal&(1<<13)?16:13;
 if((made&(1<<10))&&(a.make&(1<<10)))score-=22;
 if(n.name==='锦帆渠魁'&&['强袭','万夫莫当','骁勇之姿'].includes(skillName))score+=19;
 if(n.name==='纵马横枪'&&a.multi&&a.phys)score+=9;
 if(n.name==='巧策引锋'&&a.pursuit)score+=13;
 if(n.name==='草船借箭'&&a.attack&&a.multi)score+=7;
 if(n.name==='风袭逍遥'&&front&&a.phys&&a.multi)score+=7;
 if(n.name==='七进七出'&&skillName==='乐不思蜀')score+=11;
 if(n.name==='神速奔袭'&&a.phys)score+=4;
 if(n.name==='黄天当立'&&a.prepare&&a.magic)score+=6;
 if(a.abnormal&&n.wantsBad)score+=n.name==='纵马横枪'?4:10;
 if(a.wantsBad&&abnormal)score+=8;
 if(a.make&(1<<10)&&['七进七出','古之恶来','刚烈'].includes(n.name))score+=13;
 if(a.amplify&&supportCount)score-=5;
 if(a.basic&&n.name==='锦帆渠魁')score+=5;
 if(a.pursuit&&others.includes('骁勇之姿'))score+=3;
 if(a.pursuit&&n.name==='裸衣血战')score+=5;
 if(a.active&&(n.name==='驱兽御象'||n.name==='算无遗策'||n.name==='虎啸生威'))score+=7;
 if(a.multi&&a.phys&&n.name==='龙吟四海')score+=10;

 let teamMake=0,teamUse=0,teamActive=0,teamBasic=0,teamMage=0,teamHeals=+n.recover,teamBad=0,teamNeedsBad=0;
 for(const key of teammates){
  const t=heroes[key];if(!t)continue;
  const b=t.n;teamMake|=b.make;teamUse|=b.use;teamActive+=+b.active;
  teamBasic+=+(b.basic||b.pursuit||t.physical);teamMage+=+t.magical;
  teamHeals+=+b.recover;teamBad+=+b.abnormal;teamNeedsBad+=+b.wantsBad;
  if(b.name==='虎踞江东'&&a.active)score+=2;
  if(/^(太平余响|决堰倾涛|云行雨施|算无遗策)$/.test(b.name)&&a.active)score+=5;
  if(b.name==='雄踞西凉'&&a.pursuit)score+=8;
  if(b.name==='连环计'&&a.multi&&a.attack)score+=3;
  if(b.name==='智令从计'&&a.pursuit&&w>=t.w)score+=5;
  if(b.name==='建计举人'&&a.magic)score+=3;
  if((b.make&(1<<10))&&(a.make&(1<<10)))score-=5;
 }
 // 嘲讽、连击、主动增幅和会心增幅只计对本人有效的组合。
 if((((a.make&teamUse)|(a.use&teamMake))&1023)&&!personal)score+=10;
 if(a.abnormal&&teamNeedsBad)score+=6;
 if(a.wantsBad&&teamBad)score+=6;
 let enemyBasic=0,enemyActive=0,enemyControl=0,enemyHeal=0,enemyMagic=0,enemyDisarm=0,enemySilence=0;
 for(const key of enemies){
  const t=heroes[key];if(!t)continue;
  const b=t.n;enemyBasic+=+(t.physical||b.basic||b.pursuit);enemyActive+=+b.active;
  enemyControl+=+b.abnormal;enemyHeal+=+b.recover;enemyMagic+=+t.magical;
  enemyDisarm+=+b.disarm;enemySilence+=+b.silence;
 }
 if(a.disarm&&skillName!=='舍生取义')score+=Math.min(7,3*enemyBasic);
 if(a.silence&&skillName!=='舍生取义')score+=Math.min(7,3*enemyActive);
 if(a.make&16)score+=Math.min(8,3*enemyHeal);
 if(a.pursuit)score-=Math.min(7,enemyDisarm*3);
 if(a.active)score-=Math.min(8,enemySilence*(a.prepare?4:2));
 if(n.name==='虎踞江东')score+=a.active?3*(teamActive+enemyBasic):2*(teamBasic+enemyMagic);

 switch(skillName){
  case '临危勇烈':case '缮甲厉兵':case '蹈锋饮血':
   score+=(front?7:-6)+enemyBasic;
   if(skillName!=='蹈锋饮血'&&(n.name==='古之恶来'||others.includes('缮甲厉兵')||others.includes('临危勇烈')))score-=9;
   if(skillName==='蹈锋饮血'&&n.name==='七进七出')score-=6;
   break;
  case '践墨随敌':case '忘私相助':case '如沐春风':
   score+=front?9:-6;break;
  case '横征暴敛':score+=abnormal?7:otherSeen?-32:-11;break;
  case '拔刀相向':case '如有神助':
   score+=active?5+Math.min(8,4*active):otherSeen?-36:-12;
   if(active&&!activeHit)score-=skillName==='拔刀相向'?18:10;
   break;
  case '王佐之才':case '运智铺谋':case '计逐穷寇':
   score+=7*i+(mage?10:otherSeen?-32:-10);
   if(skillName==='计逐穷寇')score+=Math.min(4,8*w)+(proc||n.basic?10:-6);
   if(skillName==='运智铺谋'&&proc)score+=6;
   break;
  case '韬光养晦':score+=n.active&&n.magic?15:mage?0:-24;break;
  case '机变无穷':score+=n.attack?8:-32;break;
  case '锐不可当':score+=11*w+(n.phys?5:0);break;
  case '骁勇之姿':score+=n.name==='裸衣血战'?-30:8*w+(proc?8:0);break;
  case '以静制动':case '潜龙在渊':
   score-=proc||n.basic||need&(1<<13)||made&(1<<13)?23:0;
   if(skillName==='以静制动')score-=10*active;
   break;
  case '睿虑合图':score+=5*teamMage;break;
  case '无难之志':case '久砺成锋':case '披坚执锐':score+=6*teamBasic;break;
  case '舍生取义':score+=5*teamBasic-(active||proc?20:10);break;
  case '雾笼山河':score+=6*teamActive+3*enemyControl;break;
  case '空城计':score+=4*(enemyActive-active-teamActive);break;
  case '清风驱疾':case '青囊急救':score+=4*enemyControl;break;
  case '恩威并行':score+=teamHeals?7:-8;break;
  case '千里突袭':case '兵贵神速':case '夜袭':score+=8*v;break;
  case '辕门射戟':score+=!front&&active?9:0;break;
  case '横扫千军':score+=proc?6:0;break;
  case '岿然不动':score+=(teamMake|made)&512?8:-7;break;
  case '胜敌益强':score+=6*Math.max(w,i)+(n.attack?6:0);break;
  case '洗筋伐髓':score+=front?6:2;break;
  case '惩前毖后':case '来好息师':case '折冲御侮':case '保境安民':case '调和阴阳':score+=5*i;break;
 }
 // 高分段柔性收敛，减少多项小加成冲到上限造成的并列。
 return Math.max(1,Math.min(100,Math.round(score<=80?score:80+20*(score-80)/(score-60))));
}
