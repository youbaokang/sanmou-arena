const presets=[
 ['桃园结义',['刘备','折冲御侮','避其锐气'],['关羽','水淹七军','如有神助'],['张飞','战八方','势如破竹']],
 ['魏武强袭',['夏侯惇','坚如磐石','以战养战'],['曹操','蓄势待发','惩前毖后'],['夏侯渊','万夫莫当','横扫千军']],
 ['江东火攻',['程普','固若金汤','铸甲销戈'],['周瑜','狂风大作','烈火焚营'],['陆逊','风助火势','火羽']],
 ['蜀汉谋略',['赵云','坚如磐石','锐不可当'],['诸葛亮','上智为间','料事如神'],['庞统','五雷轰顶','奇门遁甲']],
 ['西凉突骑',['马腾','铸甲销戈','金城汤池'],['马超','骁勇之姿','铁骑横冲'],['张辽','乘虚而入','攻其不备']],
 ['黄巾起义',['张梁','避其锐气','固若金汤'],['张角','五雷轰顶','奇门遁甲'],['张宝','料事如神','黄天惑心']],
 ['虎卫反击',['典韦','以战养战','固若金汤'],['曹操','金城汤池','铸甲销戈'],['许褚','万夫莫当','横扫千军']],
 ['群雄争锋',['董卓','坚如磐石','缮甲厉兵'],['吕布','勇冠三军','胜敌益强'],['貂蝉','折冲御侮','上兵伐谋']]
];
function newMember([name,...skills],i,lvl=50){
 return {name,skills,lvl,max:10000,hp:10000,front:i===0,stats:panel(name,lvl)}
}
const lineup=i=>presets[i].slice(1).map((v,j)=>newMember(v,j));
const example=()=>({teams:[lineup(0),lineup(1)],rounds:8,seed:37001});
const validInt=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
function validate(cfg){
 if(!cfg||!validInt(cfg.seed,1,4294967295)||!validInt(cfg.rounds,1,8)||!Array.isArray(cfg.teams)||cfg.teams.length!==2)throw Error('请输入有效种子和 1–8 回合上限');
 for(const t of cfg.teams){
  if(!Array.isArray(t)||t.length!==3||new Set(t.map(x=>x.name)).size<3)throw Error('每队需要三名不同武将');
  for(const u of t){
   if(!Object.hasOwn(H,u.name)||typeof u.name!=='string'||!Array.isArray(u.skills)||u.skills.length!==2||u.skills.some(v=>typeof v!=='string'||v&&S[v]?.kind!=='可学')||u.skills[0]&&u.skills[0]===u.skills[1])throw Error('武将或战法组合无效');
   if(!validInt(u.lvl,1,100)||!validInt(u.max,1,100000)||!validInt(u.hp,1,u.max)||!Array.isArray(u.stats)||u.stats.length!==4||u.stats.some(x=>!Number.isFinite(x)||x<0||x>3000)||typeof u.front!=='boolean')throw Error('请检查等级、兵力与武将属性');
  }
 }
 return cfg
}
