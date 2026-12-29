{
// 主动战法。发动、打断、准备时机和逐击结算统一由引擎处理。
const P='兵刃', M='谋略', stats=['武力','智力','统率','先攻'];
const control=['混乱','技穷','缴械','震慑','虚弱','嘲讽'];
const ailments=['畏惧','流血','火攻','洪水','风暴','妖术','中毒','断粮'];
const count=(c,t,list)=>list.reduce((n,k)=>n+Number(c.has(t,k)),0);
const living=a=>a.filter(u=>u.hp>0);
const foe=c=>c.one(living(c.foes));
const either=(c,front)=>{const a=living(c.foes), b=a.filter(u=>u.front===front);return c.one(b.length?b:a)};
const both=c=>[c.me,...c.pick(c.mates)];
function set(c,t,ks,v,d,limit=1){for(const k of ks)c.add(t,k,v,d,limit)}
function inflict(c,t,status,chance,duration){
  if(t?.hp>0 && (chance>=100||c.roll(chance,status)))c.add(t,status,1,duration);
}
function repeat(c,n,fn){
  for(let j=0;j<n&&c.me.hp>0;j++){const u=foe(c);if(!u)break;fn(u)}
}
function bonus(c,t,skill,rate,amount){
  if(t?.hp>0){
    const mult=c.has(t,skill)?1+amount/100:1;
    if(mult>1)c.log(t.name+'已有'+skill+'，本击增伤'+amount+'%');
    c.dmg(t,rate[0],+(rate[1]*mult).toFixed(4));
  }
}
function strikeAndApply(c,targets,type,rate,status,duration,chance=100){
  for(const t of targets){
    c.dmg(t,type,rate);
    inflict(c,t,status,chance,duration);
  }
}
rule('一计决胜','随机两敌各受220%谋伤和虚弱。原有虚弱者再受50%谋伤。',{
  cast(c){for(const t of c.pick(c.foes,2)){
    const more=c.has(t,'虚弱');
    c.dmg(t,M,220);c.add(t,'虚弱',1,2);if(more)c.dmg(t,M,50);
  }}
});
rule('上智为间','混乱一敌并打300%谋伤。原有混乱追加150%谋伤。',{
  cast(c){const t=foe(c);if(!t)return;
    const more=c.has(t,'混乱');c.add(t,'混乱',1,1);c.dmg(t,M,300);if(more)c.dmg(t,M,150);
  }
});
rule('乐不思蜀','自身与一名队友提高规避率，30%概率令后排优先的单敌虚弱。忽略兵力差。',{
  cast(c){c.add(both(c),'规避',10,1);inflict(c,either(c,false),'虚弱',30,1)}
});
rule('五雷轰顶','每击重新选敌，共5击，每击160%谋伤。洪水目标本击增伤40%。',{
  cast(c){repeat(c,5,t=>bonus(c,t,'洪水',[M,160],40))}
});
rule('任人唯贤','随机两名己将增伤15%、统率提高25点，持续2回合。',{
  cast(c){const a=c.pick(c.allies,2);c.add(a,'增伤',15,2);c.add(a,'统率',25,2)}
});
rule('伏兵四起','每击重新选敌，共4击，每击110%兵刃，额外会心率25%。',{
  cast(c){repeat(c,4,t=>c.dmg(t,P,110,{extraCrit:25}))}
});
rule('克敌如风','后排优先，兵刃240%并附风暴。原有风暴另降先攻25点。',{
  cast(c){const t=either(c,false);if(!t)return;
    const more=c.has(t,'风暴');c.dmg(t,P,240);c.add(t,'风暴',1,2);if(more)c.add(t,'先攻',-25,2);
  }
});
rule('冲锐巧变','对一敌打360%兵刃，下一次需要准备时按缩短1回合试算。',{
  cast(c){c.dmg(foe(c),P,360);c.add(c.me,'奇变',1,99)}
});
rule('决水破敌','随机两敌谋伤100%。洪水目标再受60%谋伤，其他目标获得洪水。',{
  cast(c){for(const t of c.pick(c.foes,2)){
    const more=c.has(t,'洪水');c.dmg(t,M,100);if(more)c.dmg(t,M,60);else c.add(t,'洪水',1,2);
  }}
});
rule('出其不意','单体350%谋伤。带负面状态时本击增伤25%。',{
  cast(c){const t=foe(c);if(t)c.dmg(t,M,c.bad(t)?437.5:350)}
});
rule('势如破竹','先提高自身会心率20%，然后全敌兵刃140%。',{
  cast(c){c.add(c.me,'会心',20,2);c.dmg(c.foes,P,140)}
});
rule('十面埋伏','全敌150%兵刃，分别判定75%概率断粮。',{
  cast(c){strikeAndApply(c,c.foes,P,150,'断粮',1,75)}
});
rule('及锋而试','自身兵刃增伤20%，随机两敌160%兵刃。对属性降低目标系数加30个百分点。',{
  cast(c){c.add(c.me,'兵刃增伤',20,2);for(const t of c.pick(c.foes,2))c.dmg(t,P,c.downStat(t)?190:160)}
});
rule('咏歌尝酒','随机两名己将治疗130%，统率提高16点，持续2回合。',{
  cast(c){const a=c.pick(c.allies,2);c.heal(a,130);c.add(a,'统率',16,2)}
});
rule('坚壁清野','嘲讽全敌，自己统率提高36点，持续2回合。',{
  cast(c){c.add(c.foes,'嘲讽',1,2);c.add(c.me,'统率',36,2)}
});
rule('坚如磐石','嘲讽全敌，自己减伤30%，持续2回合。',{
  cast(c){c.add(c.foes,'嘲讽',1,2);c.add(c.me,'减伤',30,2)}
});
rule('奇门遁甲','全敌谋伤250%，25%概率震慑。每种异常另加25点系数、8点概率，上限5种，异常按常用持续状态统计。',{
  cast(c){for(const t of c.foes){
    const n=Math.min(5,count(c,t,ailments));c.dmg(t,M,250+25*n);inflict(c,t,'震慑',25+8*n,1);
  }}
});
rule('威名显赫','自身倒戈提高30%，随后打两敌各220%兵刃。',{
  cast(c){c.add(c.me,'倒戈',30,2);c.dmg(c.pick(c.foes,2),P,220)}
});
rule('屈人之兵','随机两敌缴械1回合，已缴械者降低输出15%持续2回合。',{
  cast(c){for(const t of c.pick(c.foes,2)){
    if(c.has(t,'缴械'))c.add(t,'增伤',-15,2);else c.add(t,'缴械',1,1);
  }}
});
rule('巧利天灾','除自身外全场受140%谋伤。对火攻、洪水、风暴中的敌人独立判定额外控制。',{
  cast(c){
    c.dmg([...c.mates,...c.foes],M,140);
    for(const t of c.foes)for(const [k,a] of [['火攻','混乱'],['洪水','缴械'],['风暴','技穷']])
      if(c.has(t,k))inflict(c,t,a,35,1);
  }
});
rule('御敌临前','自己和一名队友减伤20%持续1回合，施放者位于前排时自疗120%。',{
  cast(c){c.add(both(c),'减伤',20,1);if(c.me.front)c.heal(c.me,120)}
});
rule('战八方','全敌130%兵刃并附加畏惧2回合。',{
  cast(c){strikeAndApply(c,c.foes,P,130,'畏惧',2)}
});
rule('指点乾坤','分别由我方武力与智力最高者对全敌打80%兵刃和80%谋伤。',{
  cast(c){
    const a=c.high(c.allies,'武力'), b=c.high(c.allies,'智力');
    if(a)for(const t of c.foes)c.strike(a,t,P,80);
    if(b)for(const t of c.foes)c.strike(b,t,M,80);
  }
});
rule('揭竿而起','随机两敌150%兵刃并断粮1回合。',{
  cast(c){strikeAndApply(c,c.pick(c.foes,2),P,150,'断粮',1)}
});
rule('文武双全','锁定敌方武力最高者打220%谋伤，智力最高者打220%兵刃。可为同一目标。',{
  cast(c){
    const a=c.high(c.foes,'武力'),b=c.high(c.foes,'智力');
    c.dmg(a,M,220);c.dmg(b,P,220);
  }
});
rule('料事如神','随机两敌180%谋伤，每人50%概率技穷1回合。',{
  cast(c){strikeAndApply(c,c.pick(c.foes,2),M,180,'技穷',1,50)}
});
rule('斩将夺旗','敌方统率最低者受220%兵刃及断粮，原有断粮者另受80%兵刃。',{
  cast(c){
    const t=c.low(c.foes,'统率');if(!t)return;const more=c.has(t,'断粮');
    c.dmg(t,P,220);c.add(t,'断粮',1,2);if(more)c.dmg(t,P,80);
  }
});
rule('断戈夺锋','随机两敌220%兵刃，分别判定75%概率缴械。',{
  cast(c){strikeAndApply(c,c.pick(c.foes,2),P,220,'缴械',1,75)}
});
rule('无难之志','两名队友连击率提高45%、倒戈提高20%，持续2回合。',{
  cast(c){c.add(c.mates,'连击',45,2);c.add(c.mates,'倒戈',20,2)}
});
rule('明其虚实','从两敌各夺20点智力、统率，再对他们各打140%谋伤。',{
  cast(c){
    const a=c.pick(c.foes,2);set(c,a,['智力','统率'],-20,2);
    set(c,c.me,['智力','统率'],20*a.length,2);c.dmg(a,M,140);
  }
});
rule('未雨绸缪','自己获得抵御、奇谋率与奇谋伤害。按抵御、清醒、规避、连击、反击、倒戈、攻心、伏兵统计功能增益。随机两敌140%谋伤。',{
  cast(c){
    c.add(c.me,'抵御',1,99,99);
    const n=count(c,c.me,['抵御','清醒','规避','连击','反击','倒戈','攻心','伏兵']);
    set(c,c.me,['奇谋','奇谋伤害'],8+2*n,2);c.dmg(c.pick(c.foes,2),M,140);
  }
});
rule('束手无策','随机一敌200%谋伤并技穷1回合。',{
  cast(c){strikeAndApply(c,c.pick(c.foes),M,200,'技穷',1)}
});
rule('水淹七军','洪水2回合与全敌260%兵刃，逐人分别判定65%缴械和65%技穷。',{
  cast(c){for(const t of c.foes){
    c.add(t,'洪水',1,2);c.dmg(t,P,260);
    inflict(c,t,'缴械',65,1);inflict(c,t,'技穷',65,1);
  }}
});
rule('洞若观火','随机一名己将治疗260%并获得清醒2回合。',{
  cast(c){const t=c.one(c.allies);c.heal(t,260);c.add(t,'清醒',1,2)}
});
rule('清风驱疾','随机两名己将各清除一种负面状态并治疗180%。',{
  cast(c){const a=c.pick(c.allies,2);c.clean(a,1);c.heal(a,180)}
});
rule('火羽','全敌兵刃150%，附加火攻2回合。',{
  cast(c){strikeAndApply(c,c.foes,P,150,'火攻',2)}
});
rule('烈火张天','全敌先挂火攻，再受谋略、兵刃各90%。',{
  cast(c){c.add(c.foes,'火攻',1,2);c.dmg(c.foes,M,90);c.dmg(c.foes,P,90)}
});
rule('烈火焚营','全敌80%谋伤和火攻，再随机打3击80%谋伤。后3击对风暴目标增伤30%。',{
  cast(c){
    strikeAndApply(c,c.foes,M,80,'火攻',2);repeat(c,3,t=>bonus(c,t,'风暴',[M,80],30));
  }
});
rule('疾行侧击','独立选敌2次，每次150%兵刃并附加畏惧2回合。',{
  cast(c){repeat(c,2,t=>strikeAndApply(c,[t],P,150,'畏惧',2))}
});
rule('知人善任','智力最高的己将获得1层抵御和2回合25%减伤。',{
  cast(c){const t=c.high(c.allies,'智力');c.add(t,'抵御',1,99,99);c.add(t,'减伤',25,2)}
});
rule('破军袭敌','准备完成后打全敌300%兵刃。',{
  cast(c){c.dmg(c.foes,P,300)}
});
rule('破阵驰围','随机一敌先受30%易伤，再受440%兵刃。',{
  cast(c){const t=foe(c);c.add(t,'易伤',30,2);c.dmg(t,P,440)}
});
rule('神略制变','每次随机治疗两名己将90%，从第4次起另打两敌160%谋伤。',{
  cast(c){
    c.heal(c.pick(c.allies,2),90);c.mem.n=(c.mem.n||0)+1;
    if(c.mem.n>=4)c.dmg(c.pick(c.foes,2),M,160);
  }
});
rule('筹划良策','自身智力提高20点，随机两敌160%谋伤。',{
  cast(c){c.add(c.me,'智力',20,2);c.dmg(c.pick(c.foes,2),M,160)}
});
rule('筹策夺锋','自身智力按施放时提高8%，从两敌各夺6%增伤并打300%谋伤。按固定百分比转移。',{
  cast(c){
    const a=c.pick(c.foes,2);
    c.add(c.me,'智力',Math.round(c.val(c.me,'智力')*.08),2,99);
    c.add(a,'增伤',-6,2,2);for(const t of a)c.add(c.me,'增伤',6,2,2);
    c.dmg(a,M,300);
  }
});
rule('经天纬地','全敌260%谋伤，80%概率随机控制2回合。控制池取混乱、技穷、缴械、震慑、虚弱。',{
  cast(c){for(const t of c.foes){
    c.dmg(t,M,260);if(t.hp>0&&c.roll(80,'随机控制'))c.add(t,c.one(control.slice(0,5)),1,2);
  }}
});
rule('诱敌深入','嘲讽全敌1回合。现有兵力5%转为临时护盾，上限1500。简化为直接吸收，未反射逃兵。',{
  cast(c){c.add(c.foes,'嘲讽',1,1);c.add(c.me,'伏兵',Math.min(1500,Math.round(c.me.hp*.05)),1)}
});
rule('趁火打劫','随机两敌兵刃与谋略各220%，火攻目标附加混乱2回合。',{
  cast(c){for(const t of c.pick(c.foes,2)){
    const more=c.has(t,'火攻');c.dmg(t,M,220);c.dmg(t,P,220);if(more)c.add(t,'混乱',1,2);
  }}
});
rule('迎敌','自身破甲提高20%，优先朝前排单敌打440%兵刃。',{
  cast(c){c.add(c.me,'破甲',20,2);c.dmg(either(c,true),P,440)}
});
rule('运筹帷幄','随机两敌武力、智力、统率、先攻各降30点，持续2回合。',{
  cast(c){set(c,c.pick(c.foes,2),stats,-30,2)}
});
rule('青囊急救','己方兵力最低者净化3种负面状态并治疗260%。',{
  cast(c){const t=c.low(c.allies,'兵力');c.clean(t,3);c.heal(t,260)}
});
rule('风助火势','全敌风暴和火攻。原有风暴者降20武力，原有火攻者降20智力，持续1回合。',{
  cast(c){for(const t of c.foes){
    const wind=c.has(t,'风暴'),fire=c.has(t,'火攻');
    set(c,t,['风暴','火攻'],1,1);if(wind)c.add(t,'武力',-20,1);if(fire)c.add(t,'智力',-20,1);
  }}
});
rule('风卷残云','随机两敌180%兵刃，对风暴目标增伤25%。自身处于风暴时提高规避率10%。',{
  cast(c){for(const t of c.pick(c.foes,2))bonus(c,t,'风暴',[P,180],25);
    if(c.has(c.me,'风暴'))c.add(c.me,'规避',10,2);
  }
});
rule('黄天惑心','全敌140%谋伤并附妖术2回合。原有妖术者降低输出16%持续1回合。',{
  cast(c){for(const t of c.foes){
    const more=c.has(t,'妖术');c.dmg(t,M,140);c.add(t,'妖术',1,2);if(more)c.add(t,'增伤',-16,1);
  }}
});
rule('万人之敌','全敌140%兵刃，已有畏惧者30%概率震慑，其余目标获得畏惧2回合。',{
  cast(c){for(const t of c.foes){
    const fear=c.has(t,'畏惧');c.dmg(t,P,140);
    if(fear)inflict(c,t,'震慑',30,1);else c.add(t,'畏惧',1,2);
  }}
});
rule('八虎雄首','随机一敌兵刃与谋略各360%，对洪水目标增伤30%。',{
  cast(c){
    const t=foe(c);bonus(c,t,'洪水',[P,360],30);bonus(c,t,'洪水',[M,360],30);
  }
});
rule('划湘分荆','全场随机4人缴械。入选友方减伤20%，入选敌方易伤20%，持续1回合。',{
  cast(c){for(const t of c.pick(c.units,4)){
    c.add(t,'缴械',1,1);c.add(t,t.side===c.me.side?'减伤':'易伤',20,1);
  }}
});
rule('制霸江东','随机两敌兵刃，前排200%或后排250%。自身治疗，前排130%或后排100%。',{
  cast(c){c.dmg(c.pick(c.foes,2),P,c.me.front?200:250);c.heal(c.me,c.me.front?130:100)}
});
rule('勇冠贲育','随机一敌360%谋伤。对前排的额外逃兵缺计算式，暂未计入。',{
  cast(c){c.dmg(foe(c),M,360)}
});
rule('十二奇策','等概率选2或3敌，谋伤220%并附一种异常2回合。优先未持有状态。',{
  cast(c){for(const t of c.pick(c.foes,c.one([2,3]))){
    c.dmg(t,M,220);const options=ailments.filter(k=>!c.has(t,k));
    c.add(t,c.one(options.length?options:ailments),1,2);
  }}
});
rule('围师必阙','两敌各降26统率，与统率最高的队友平分，再打180%谋伤。未叠加统率差奖励。',{
  cast(c){
    const a=c.pick(c.foes,2),mate=c.high(c.mates,'统率');c.add(a,'统率',-26,2);
    if(a.length)c.add(mate?[c.me,mate]:c.me,'统率',a.length*(mate?13:26),2);
    c.dmg(a,M,180);
  }
});
rule('大破街亭','破甲每次提高5%，最多4层。两敌220%兵刃，缴械者增伤30%，命中后65%概率缴械。',{
  cast(c){
    c.add(c.me,'破甲',5,99,4);for(const t of c.pick(c.foes,2)){
      bonus(c,t,'缴械',[P,220],30);inflict(c,t,'缴械',65,1);
    }
  }
});
rule('天香','随机两敌虚弱1回合，我方随机两人各治疗250%。',{
  cast(c){c.add(c.pick(c.foes,2),'虚弱',1,1);c.heal(c.pick(c.allies,2),250)}
});
rule('妖武','自身倒戈、规避提高25%，随机两敌220%兵刃并附妖术2回合。',{
  cast(c){set(c,c.me,['倒戈','规避'],25,2);strikeAndApply(c,c.pick(c.foes,2),P,220,'妖术',2)}
});
rule('妖风大作','两敌280%谋伤并附妖术与风暴。原有妖术目标本击增伤35%。',{
  cast(c){for(const t of c.pick(c.foes,2)){bonus(c,t,'妖术',[M,280],35);set(c,t,['妖术','风暴'],1,2)}}
});
rule('威震华夏','提高8%主动率，每名畏惧敌将再加3%。全敌160%兵刃。受控者额外逃兵数无系数，暂未计入。',{
  cast(c){c.add(c.me,'主动率',8+3*c.foes.filter(t=>c.has(t,'畏惧')).length,2);c.dmg(c.foes,P,160)}
});
rule('悍战无畏','自身武力提高30点，全敌兵刃按260%至300%的中值280%试算。',{
  cast(c){c.add(c.me,'武力',30,1);c.dmg(c.foes,P,280)}
});
rule('悲愤诗','己方兵力最低、统率最高者各治疗180%并获1层抵御。已有抵御者额外治疗60%，同目标允许两次。',{
  cast(c){for(const t of [c.low(c.allies,'兵力'),c.high(c.allies,'统率')]){
    if(!t)continue;const more=c.has(t,'抵御');c.heal(t,180);if(more)c.heal(t,60);c.add(t,'抵御',1,99,99);
  }}
});
rule('托孤赴义','我方武力最高者提高50%连击率，追击增伤、倒戈、追击率独立判定增长，分别最多4层。发动率待核。',{
  cast(c){
    const t=c.high(c.allies,'武力');c.add(t,'连击',50,2);
    for(const k of ['追击增伤','倒戈','追击率'])if(c.roll(50,k))c.add(t,k,10,99,4);
  }
});
rule('折节学问','单敌谋略和兵刃各220%。武力高时缴械，智力高时技穷，相等时不附加控制。',{
  cast(c){
    const t=foe(c);if(!t)return;const diff=c.val(t,'武力')-c.val(t,'智力');
    c.dmg(t,M,220);c.dmg(t,P,220);if(diff)c.add(t,diff>0?'缴械':'技穷',1,1);
  }
});
rule('武烈破虏','单敌降统40点，结算250%兵刃。降统后低于自身则震慑，高于自身则降幅调整至60点，发动率待核。',{
  cast(c){
    const t=foe(c);if(!t)return;c.add(t,'统率',-40,2);c.dmg(t,P,250);
    const d=c.val(t,'统率')-c.val(c.me,'统率');
    if(d<0)c.add(t,'震慑',1,1);else if(d>0)c.add(t,'统率',-60,2);
  }
});
rule('武略江洪','自身武力和智力提高20点，最多2层。随机两敌洪水，原有洪水者再受兵刃谋略各100%。',{
  cast(c){
    set(c,c.me,['智力','武力'],20,2,2);for(const t of c.pick(c.foes,2)){
      const more=c.has(t,'洪水');c.add(t,'洪水',1,2);if(more){c.dmg(t,P,100);c.dmg(t,M,100)}
    }
  }
});
rule('淑懿之德','两名队友获得安抚与20%谋略增伤，行动前治疗300%，持续2回合。数值与发动率待核。',{
  cast(c){c.add(c.mates,'安抚',300,2);c.add(c.mates,'谋略增伤',20,2)}
});
rule('火烧连营','给随机单敌火攻，随后打击当前火攻目标220%谋伤。焚烧叠层单独标记，未计额外结算。',{
  cast(c){
    c.add(foe(c),'火攻',1,2);for(const t of c.foes)if(c.has(t,'火攻')){
      c.dmg(t,M,220);c.add(t,'焚烧',1,2,99);if(t.hp>0&&c.roll(40,'额外焚烧'))c.add(t,'焚烧',1,2,99);
    }
  }
});
rule('白衣渡江','随机两敌160%谋伤并断粮2回合，原有断粮者再受80%谋伤。',{
  cast(c){for(const t of c.pick(c.foes,2)){
    const more=c.has(t,'断粮');c.dmg(t,M,160);c.add(t,'断粮',1,2);if(more)c.dmg(t,M,80);
  }}
});
rule('直谏固政','随机两友清除2种负面并治疗180%，敌方全体降低输出24%持续2回合。',{
  cast(c){const a=c.pick(c.allies,2);c.clean(a,2);c.heal(a,180);c.add(c.foes,'增伤',-24,2)}
});
rule('睹事知机','全敌各叠一层睹事。我方非普攻伤敌后消耗一层，治疗来源80%并追打120%谋伤。',{
  cast(c){
    for(const t of c.foes){c.mem[t.id]=(c.mem[t.id]||0)+1;c.log(t.name+' 叠加睹事，现有'+c.mem[t.id]+'层')}
  },
  allyHit(c){
    const {src,to,tag,amount,skill}=c.e;
    if(!to||!src||!(amount>0)||tag==='普攻'||skill===c.name||!(c.mem[to.id]>0))return;
    c.mem[to.id]--;c.log(to.name+' 消耗1层睹事，剩余'+c.mem[to.id]+'层');c.heal(src,80);c.dmg(to,M,120);
  }
});
rule('耀武扬威','自己技穷2回合，随机单敌250%兵刃，追加1次无视缴械的普攻。',{
  cast(c){c.add(c.me,'技穷',1,2);const t=foe(c);c.dmg(t,P,250);c.basic(t?.hp>0?t:foe(c),{bypass:true})}
});
rule('苦肉计','自己减伤30%，智力最高队友对自己打60%兵刃，再对两敌打220%谋伤并附火攻。发动率待核。',{
  cast(c){
    c.add(c.me,'减伤',30,2);const mate=c.high(c.mates,'智力');if(!mate)return;
    c.strike(mate,c.me,P,60);for(const t of c.pick(c.foes,2)){c.strike(mate,t,M,220);c.add(t,'火攻',1,2)}
  }
});
rule('荐计阻敌','己方最高统率者得抵御、武智先攻各加40点。敌方最低统率者对应属性各降40点。',{
  cast(c){
    const f=c.high(c.allies,'统率'),e=c.low(c.foes,'统率'),ks=['武力','智力','先攻'];
    c.add(f,'抵御',1,99,99);set(c,f,ks,40,2);set(c,e,ks,-40,2);
  }
});
rule('诛凶殄逆','两名低统率敌将每层易伤3%，最多5层，兵刃150%。50%概率再施放一次。满层逃兵缺公式，暂未结算。',{
  cast(c){
    const hit=()=>{
      const a=living(c.foes).sort((x,y)=>c.val(x,'统率')-c.val(y,'统率')).slice(0,2);
      c.add(a,'易伤',3,99,5);c.dmg(a,P,150);
    };
    hit();if(c.me.hp>0&&living(c.foes).length&&c.roll(50,'额外发动'))hit();
  }
});
rule('长驱直入','单敌350%兵刃并技穷1回合，原有技穷或敌方兵力最低者本击增伤30%。',{
  cast(c){
    const t=foe(c);if(!t)return;const more=c.has(t,'技穷')||t.hp===c.low(c.foes,'兵力')?.hp;
    c.dmg(t,P,more?455:350);c.add(t,'技穷',1,1);
  }
});
rule('风急雨晦','全敌120%谋伤和洪水。自己与同排优先一名队友各随机获得1至2项治疗、免疫技穷、提高主动率。',{
  cast(c){
    strikeAndApply(c,c.foes,M,120,'洪水',2);
    const row=c.mates.filter(t=>t.front===c.me.front);
    for(const t of [c.me,...c.pick(row.length?row:c.mates)]){
      const pool=['治疗','免疫技穷','主动率'],n=c.one([1,2]);
      for(let i=0;i<n;i++){
        const k=c.one(pool);pool.splice(pool.indexOf(k),1);
        if(k==='治疗')c.heal(t,200);else c.add(t,k,k==='主动率'?10:1,1);
      }
    }
  }
});
rule('骁勇无前','依次与每名敌军互相普攻，自己无视缴械。对武力较低者另打100%兵刃。发动率待核。',{
  cast(c){
    for(const t of c.foes){
      if(c.me.hp<=0)break;if(t.hp<=0)continue;
      c.basic(t,{bypass:true});if(t.hp>0&&c.me.hp>0)c.assist(t,c.me);
      if(t.hp>0&&c.me.hp>0&&c.val(c.me,'武力')>c.val(t,'武力'))c.dmg(t,P,100);
    }
  }
});
rule('鸩饮毒弑','鸩毒按中毒状态处理。两敌中毒、两队友获鸩弑，命中带毒者时50%概率叠毒，持续2回合。',{
  cast(c){c.add(c.pick(c.foes,2),'中毒',1,2,99);c.add(c.mates,'鸩弑',1,2)},
  allyHit(c){
    const {src,to,kind,amount}=c.e;
    if(!src||!to||src===c.me||to.side===c.me.side||!(amount>0)||![P,M].includes(kind))return;
    if(c.has(src,'鸩弑')&&c.has(to,'中毒')&&c.roll(50,'叠加鸩毒'))c.add(to,'中毒',1,2,99);
  }
});
rule('鹰视狼顾','每次获得一种布局并有50%概率再获一种，上限8种。仅计算两敌谋伤系数50%加每种布局20个百分点，忽略各布局独立效果。',{
  cast(c){
    let n=c.mem.n||0;if(n<8)n++;if(n<8&&c.roll(50,'再次布局'))n++;
    c.mem.n=n;c.log('当前布局'+n+'种，谋伤系数'+(50+20*n)+'%');c.dmg(c.pick(c.foes,2),M,50+20*n);
  }
});
rule('黄天当立','全敌300%谋伤，每种负面状态提高30个百分点，最多3种。黄天持续4回合，50%概率缩短准备1回合。',{
  cast(c){
    for(const t of c.foes)c.dmg(t,M,300+30*Math.min(3,c.debuffCount(t)));
    c.add(c.me,'黄天',1,4);
  }
});
}
