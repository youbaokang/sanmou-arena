// 卡池和结果榜，所有配将计算仅在本地进行。
const Match=(()=>{
 const STORE='sanmou.owned.v1';
 const groups={heroes:allHeroes,skills:learnable};
 const prefs={lvl:50,max:10000,mode:'standard',front:'auto',rounds:config.rounds,seed:config.seed};
 let owned={heroes:new Set(),skills:new Set(),required:new Set()},filterBy='全部',sheet='heroes',q='',selectedOnly=false;
 let job=null,ranking=null,tab='pool',unique=false,workerURL=null,persisted=true;
 const cmd=(k,t,cn='',v='',attr='')=>btn('am-'+k,t,cn,v,attr);
 const piece=(n,head,body)=>'<div class="am-step"><span>'+n+'</span><h2>'+head+'</h2>'+body+'</div>';
 const toPct=(n,d)=>round(n*100/d)+'%';
 const cardPool=()=>({heroes:allHeroes.filter(h=>owned.heroes.has(h)),skills:learnable.filter(s=>owned.skills.has(s)),required:allHeroes.filter(h=>owned.required.has(h)),...prefs});
 function parsePool(a){
  if(!a||!Array.isArray(a.heroes)||!Array.isArray(a.skills))throw Error('请选取本页导出的卡池 JSON');
  const next={};
  for(const k of ['heroes','skills','required']){
   const values=a[k]??[];
   if(!Array.isArray(values)||values.some(x=>typeof x!=='string'||!(k==='skills'?learnable:allHeroes).includes(x)))throw Error('卡池含无法识别的武将或战法');
   next[k]=new Set(values)
  }
  if(next.required.size>3||[...next.required].some(k=>!next.heroes.has(k)))throw Error('请检查必选武将');
  owned=next;
  for(const [k,min,max] of [['lvl',1,100],['max',1,100000],['seed',1,4294967295],['rounds',1,8]])if(validInt(a[k],min,max))prefs[k]=a[k];
  if(Object.hasOwn(searchModes,a.mode)&&typeof a.mode==='string')prefs.mode=a.mode;
  if(['1','2','auto'].includes(a.front))prefs.front=a.front
 }
 try{const cached=localStorage.getItem(STORE);if(cached)parsePool(JSON.parse(cached))}catch{persisted=false}
 function keep(){try{localStorage.setItem(STORE,JSON.stringify(cardPool()));persisted=true}catch{persisted=false}}
 function instructions(){return '<section class="card help"><h2>自动配将如何比较阵容</h2><p>仅从勾选的武将和可学战法中搭配。自带战法自动生效，最多指定三名必上武将。每人最多学习两项，同一战法整队只用一次。少于六项时允许空位。统一按设定等级的成长面板和满兵出战，乙方使用指定的面板、站位和战法。</p><p>同一武将的两个战法顺序计入配置，武将排列按图鉴顺序固定。默认尝试一人或两人在前排。配置数量较少时会列举所有配置，较多时混合随机抽样、战法适配、符合卡池的已有阵容和局部换将换战法。适配度仅用于生成候选，最终排名只看模拟对战。</p><p>快速、标准、深入模式最多分别初筛 180、600、1,920 套。优先保留初筛胜率高的队伍，部分名额保留给不同武将组合。入围队伍使用相同的新种子序列独立复测，每队 50、100、300 场。初筛与复筛成绩不计入最终胜率。种子用于复现，连续递增，超过上限后从 1 开始。</p><p>胜率 = 获胜场次 ÷ 全部复测场次，平局不算胜。胜率相同优先败场少的，再比较甲乙平均余兵差。结果仅表示在本次搜索和这套未经实战校准的模型下的表现。接近的名次可能因样本波动互换，可以换种子复测。</p></section>'}
 function top(){
  return head('自动配将','用你拥有的武将和战法，寻找对付指定乙方的组合。',cmd('about','排名规则')+cmd('manage',ico('box')+'管理卡池')+(ranking?cmd(tab==='rank'?'back':'return',tab==='rank'?'调整卡池与对手':'查看上次排名','primary'):''))
 }
 function poolTop(){
  return '<section class="panel am-left">'+piece(1,'我的卡池',cmd('addCurrent','加入当前甲方','tiny')+cmd('samplePool','示例卡池','tiny'))+
   '<div class="am-switch"><button data-act="am-sheet" data-arg="heroes">武将 <b id="countH"></b></button><button data-act="am-sheet" data-arg="skills">可学战法 <b id="countS"></b></button></div>'+
   '<div class="am-controls"><div class="am-find"><input id="poolSearch" type="search" autocomplete="off" maxlength="60" value="'+esc(q)+'" aria-label="搜索卡池"><label><input id="mineOnly" type="checkbox" '+(selectedOnly?'checked':'')+'>只看已选</label></div>'+
   '<div class="between"><div id="chipFilters" class="pickfilter"></div><div class="flex">'+cmd('addMany','全选筛选项','clear')+cmd('delMany','取消筛选项','clear')+'</div></div></div>'+
   '<div class="am-scroll" id="inventory"></div><div class="am-footslot" id="poolGuide"></div></section>'
 }
 function opponent(){
  const enemy=config.teams[1];
  return '<section class="panel B am-opponent"><div class="teamhead"><svg class="land" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><use href="#land"/></svg><div class="info"><span class="flag">乙</span><div><h2>指定对手</h2><div class="sub">与配将布阵中的乙方同步</div></div></div><select data-team="1" aria-label="乙方预设阵容"><option value="">更换阵容</option>'+presets.map((p,i)=>opt(i,p[0])).join('')+'</select></div>'+
  enemy.map((u,i)=>{
   const id='1,'+i;
   return '<div class="oprow"><div class="op-base">'+btn('hero',u.name+' ⌄','op-name',id)+btn('edit',(u.front?'前排':'后排')+' · '+u.lvl+' 级 · '+fmt(u.hp)+'兵 '+ico('edit'),'op-basebtn',id,'title="修改属性或站位"')+'</div><div class="op-skills">'+btn('info',H[u.name].skill,'op-native',H[u.name].skill)+u.skills.map((sk,j)=>btn('skill',sk||'＋ 战法','op-choice',id+','+j)).join('')+'</div></div>'
  }).join('')+'</section>'
 }
 function input(k,title,min,max){
  return '<label>'+title+'<input type="number" id="m-'+k+'" data-pref="'+k+'" value="'+prefs[k]+'" min="'+min+'" max="'+max+'" step="1" required></label>'
 }
 function sel(k,title,items){
  return '<label>'+title+'<select id="m-'+k+'" data-pref="'+k+'">'+items.map(([v,t])=>opt(v,t,String(v)===String(prefs[k]))).join('')+'</select></label>'
 }
 function settingsPane(){
  return '<section class="panel am-settings">'+piece(2,'搜索设置',cmd('roll','换种子','clear'))+
   '<div class="am-params">'+input('lvl','我方等级',1,100)+input('max','每将满兵',1,100000)+sel('front','我方前排',[['auto','自动'],['1','1 人'],['2','2 人']])+
    sel('mode','搜索强度',[['quick','快速'],['standard','标准'],['deep','深入']])+sel('rounds','回合上限',Array.from({length:8},(_,i)=>[i+1,i+1+' 回合']))+input('seed','随机种子',1,4294967295)+'</div>'+
   '<div id="est" class="sub"></div>'+cmd('start',ico('sword')+'开始自动配将','primary am-go')+
   '<div id="amHint" class="sub" aria-live="polite"></div></section>'
 }
 function estimate(){
  const h=owned.heroes.size,s=owned.skills.size,l=owned.required.size,m=searchModes[prefs.mode];
  $('countH').textContent=h+' / '+allHeroes.length;$('countS').textContent=s+' / '+learnable.length;
  const z=poolSize(h,s,prefs.front,l),num=Math.min(z,m.base+m.mut);
  $('est').textContent=h<3?'每套使用 3 名武将、最多 6 个可学战法。':(num===z?'列举 '+fmt(num)+' 套':'最多初筛 '+fmt(num)+' 套')+'，入围后每套复测 '+m.n+' 场。';
  const el=page.querySelector('.am-go');el.disabled=h<3;
  $('amHint').textContent=h<3?'还需选择 '+(3-h)+' 名武将。':s<6?'战法未满 6 项，余下 '+(6-s)+' 格将留空。':'同队战法不重复，自带战法自动加入。';
  const list=[...owned.required].map(x=>cmd('pin',x+' ×','tiny',x)).join('');
  $('poolGuide').innerHTML=(persisted?'':'<b class="danger">当前浏览器无法保存卡池，请在管理卡池中导出。</b>')+
   (sheet==='heroes'?'<div class="flex"><span>必上武将 '+l+'/3</span>'+(list||'<small>点 ☆ 固定武将，留空由系统选择</small>')+'</div>':'<div>按满级战法推演。带 * 的发动率使用暂估值。</div>');
 }
 function visible(){
  const s=q.trim().toLowerCase();
  return groups[sheet].filter(n=>{
   if(selectedOnly&&!owned[sheet].has(n))return false;
   const h=sheet==='heroes'?H[n]:null,k=h?S[h.skill]:S[n];
   if(filterBy!=='全部'&&filterBy!==(h?h.faction:k.type))return false;
   return !s||[n,k.name,k.type,k.category,k.summary,h?.faction,h?.troop?h.troop+'兵':''].join(' ').toLowerCase().includes(s)
  })
 }
 function drawInventory(rewind=false){
  const isH=sheet==='heroes';
  $('poolSearch').placeholder=isH?'搜索武将、兵种、自带战法':'搜索战法、类别或效果，例如 震慑';
  document.querySelectorAll('.am-switch button').forEach(b=>b.classList.toggle('active',b.dataset.arg===sheet));
  $('chipFilters').innerHTML=(isH?['全部','魏','蜀','吴','群']:['全部','主动','追击','指挥','被动']).map(v=>cmd('filter',v,v===filterBy?'chosen':'',v)).join('');
  const items=visible(),el=$('inventory'),scroll=rewind?0:el.scrollTop;
  el.innerHTML=items.map(n=>{
   const h=isH?H[n]:null,sk=h?S[h.skill]:S[n],yes=owned[sheet].has(n),pin=owned.required.has(n);
   const caption=isH?h.faction+' · '+h.troop+'　'+sk.name:sk.type+' · '+sk.category+(['主动','追击'].includes(sk.type)?' '+pct(n):'');
   const title=esc(sk.name+'　'+sk.summary);
   return '<div class="am-item '+(yes?'checked':'')+'"><label title="'+title+'"><input type="checkbox" data-own="'+esc(n)+'" '+(yes?'checked':'')+'><span><b>'+n+'</b><small>'+caption+'</small></span></label>'+
   (isH?cmd('pin',pin?'★':'☆','am-pin '+(pin?'pinned':''),n,'title="'+(pin?'取消必上':'设为必上并选中')+'" aria-label="'+n+'必上" aria-pressed="'+pin+'"'):btn('info','ⓘ','am-pin',n,'title="查看效果" aria-label="'+n+'详情"'))+'</div>'
  }).join('')||'<div class="emptymsg">没有匹配项，试试清空搜索或切换分类。</div>';
  el.scrollTop=scroll;estimate()
 }
 function form(){
  page.innerHTML=top()+'<div class="am-layout">'+poolTop()+'<div class="am-aside">'+opponent()+settingsPane()+'</div></div>'+
    '<p class="note">我方按统一等级和满兵数推演，沿用乙方的实际配置。胜率为模型估算。大卡池只搜索部分搭配，排名不代表所有组合的最优解。</p>';
  $('poolSearch').oninput=e=>{q=e.target.value;drawInventory(true)};
  $('mineOnly').onchange=e=>{selectedOnly=e.target.checked;drawInventory(true)};
  $('inventory').onchange=e=>{
   const n=e.target.dataset.own;if(!n)return;
   setOwned(n,e.target.checked);keep();
   if(selectedOnly&&!e.target.checked)drawInventory();
   else{e.target.closest('.am-item').classList.toggle('checked',e.target.checked);if(sheet==='heroes'&&!e.target.checked&&e.target.closest('.am-item').querySelector('.pinned'))drawInventory();else estimate()}
  };
  for(const el of page.querySelectorAll('[data-pref]'))el.onchange=()=>{
   const k=el.dataset.pref;
   if(!el.checkValidity()){el.value=prefs[k];toast('已恢复上次有效数值');return}
   prefs[k]=['front','mode'].includes(k)?el.value:+el.value;keep();estimate()
  };
  drawInventory(true)
 }
 function setOwned(n,yes){
  if(yes)owned[sheet].add(n);
  else{owned[sheet].delete(n);if(sheet==='heroes')owned.required.delete(n)}
 }
 function resetForm(){tab='pool';render()}
 function render(){if(job)renderProgress();else if(tab==='rank'&&ranking)board();else form()}
 function manage(){
  modal('管理我的卡池','<div class="detailtxt"><h3>'+owned.heroes.size+' 名武将　'+owned.skills.size+' 个战法</h3><p>卡池保存在当前浏览器。可导出 JSON 备份，或在其他电脑导入。导入会替换当前卡池与搜索设置，乙方保持不变。</p><div class="flex">'+cmd('export','导出卡池','primary')+cmd('import','导入卡池')+cmd('wipe','清空卡池','danger')+'</div></div><h3>批量添加</h3><p class="sub">粘贴武将和可学战法名称，用空格、顿号、逗号或换行分开。只添加完全匹配的名称。</p><textarea id="pastePool" rows="4" placeholder="刘备、关羽、张飞、战八方、如有神助"></textarea><p id="pasteHint" class="sub"></p><div class="dfoot">'+cmd('paste','加入我的卡池','primary')+'</div>')
 }
 function paste(){
  const raw=$('pastePool').value.trim().split(/[\s，,、；;\/|]+/).filter(Boolean),failed=[];
  if(!raw.length){$('pasteHint').textContent='请先输入武将或可学战法的名称';return}
  let n=0;
  for(const k of new Set(raw)){
   const group=allHeroes.includes(k)?'heroes':learnable.includes(k)?'skills':'';
   if(!group){failed.push(k);continue}
   if(!owned[group].has(k)){owned[group].add(k);n++}
  }
  keep();q='';filterBy='全部';selectedOnly=false;resetForm();
  if(failed.length){$('pasteHint').textContent='已添加 '+n+' 项。未识别 '+failed.length+' 项，已留在输入框中。';$('pastePool').value=failed.join('、')}
  else{dlg.close();toast('已添加 '+n+' 项，重复项已略过')}
 }
 function sample(addOnly){
  let entries=addOnly?config.teams[0]:[...lineup(0),...lineup(3),...lineup(4)];
  if(!addOnly)owned={heroes:new Set(),skills:new Set(),required:new Set()};
  for(const u of entries){owned.heroes.add(u.name);for(const sk of u.skills)if(sk)owned.skills.add(sk)}
  q='';selectedOnly=false;filterBy='全部';keep();resetForm();toast(addOnly?'已合并当前甲方的武将和战法':'已载入示例卡池，可继续勾选')
 }
 $('poolfile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{if(f.size>80000)throw Error('文件过大');const file=JSON.parse(await f.text());parsePool(file);keep();dlg.close();q='';selectedOnly=false;filterBy='全部';resetForm();toast('卡池已导入')}
  catch(err){modal('未能导入','请选择本页导出的卡池 JSON，并检查武将与战法名称。')}
  e.target.value=''
 };

 function renderProgress(){
  page.innerHTML=head('正在自动配将','本地计算，不上传卡池。切换页签时可以继续运行，关闭窗口会停止。','')+
   '<section class="card am-progress"><div class="between"><h2 id="progTitle">生成候选</h2><b id="progPct"></b></div><progress max="100" id="progBar"></progress><p id="progStats" aria-live="polite"></p><p class="sub">对手　'+teamNames(job.spec.enemy)+'　·　'+job.spec.rounds+' 回合　·　'+searchModes[job.spec.mode].name+'模式</p><div class="dfoot">'+cmd('stop','停止搜索','danger')+'</div></section>';progress(job.last)
 }
 function progress(p){
  if(!job||!p)return;job.last=p;
  if(view!=='auto'||!$('progBar'))return;
  $('progTitle').textContent=p.label;$('progBar').value=p.percent;$('progPct').textContent=p.percent+'%';
  $('progStats').textContent='已生成 '+fmt(p.candidates)+' 套候选 · 已模拟 '+fmt(p.total)+' 场'
 }
 function start(){
  if(job||owned.heroes.size<3)return;
  const spec={...cardPool(),enemy:clone(config.teams[1]),current:clone(config.teams[0])};
  if(!validInt(spec.seed,1,4294967295)||!validInt(spec.max,1,100000)||!validInt(spec.lvl,1,100))throw Error('请检查我方等级、兵力与种子');
  const work=job={spec,worker:null,last:{label:'准备对战',percent:0,candidates:0,total:0}};
  renderProgress();window.scrollTo({top:0});
  function end(data,err){
   if(job!==work)return;
   work.worker?.terminate();job=null;
   if(err){if(view==='auto')resetForm();toast('搜索中断，'+err);return}
   ranking={...data,spec};tab='rank';unique=false;
   if(view==='auto'){board();window.scrollTo({top:0})}else toast('自动配将完成，可在自动配将页查看排名')
  }
  let fallbackStarted=false;
  function fallback(){
   if(job!==work||fallbackStarted)return;
   fallbackStarted=true;work.worker?.terminate();work.worker=null;
   searchLineups(spec,p=>{if(job===work)progress(p)},()=>job!==work).then(d=>end(d)).catch(e=>end(null,e.message))
  }
  try{
   if(!workerURL){
    const code=$('sim-source').textContent.split('/*AUTO_UI*/')[0]+
    '\nself.onmessage=async e=>{try{const data=await searchLineups(e.data,p=>self.postMessage({p}));self.postMessage({data})}catch(ex){self.postMessage({err:ex.message})}};';
    workerURL=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
   }
   const w=work.worker=new Worker(workerURL);
   w.onmessage=e=>{if(job!==work||fallbackStarted)return;if(e.data.p)progress(e.data.p);else end(e.data.data,e.data.err)};
   w.onerror=e=>{e.preventDefault();fallback()};w.postMessage(spec)
  }catch{fallback()}
 }
 function stop(){
  if(!job)return;
  job.worker?.terminate();job=null;resetForm();toast('搜索已停止，卡池和之前完成的排名已保留')
 }
 function activeCfg(row,seed){
  const s=ranking.spec;return {teams:[clone(row.team),clone(s.enemy)],rounds:s.rounds,seed:seed??s.seed}
 }
 function rankCSV(){
  const r=ranking,s=r.spec;
  const labels=['排名','胜率%','胜','平','负','场次','甲平均余兵','乙平均余兵','首个种子','回合上限'];
  const fields=team=>team.flatMap(u=>[u.name,u.front?'前排':'后排',H[u.name].skill,...u.skills,u.hp,u.max,u.lvl,...u.stats]);
  for(const a of ['甲','乙'])for(let i=1;i<=3;i++)for(const b of ['武将','位置','自带','战法1','战法2','当前兵','上限','等级',...keys])labels.push(a+i+b);
  const rows=r.rows.map((x,i)=>[i+1,round(100*x.win/x.n),x.win,x.draw,x.loss,x.n,round(x.own),round(x.opp),s.seed,s.rounds,...fields(x.team),...fields(s.enemy)]);
  download('自动配将排名_'+s.seed+'.csv','\ufeff'+[labels,...rows].map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')
 }
 function choiceCard(x,i){
  const plus=x.own>=x.opp?'+':'',sig=(x.team.map(u=>u.name).join('、'));
  const d='<div class="am-ranknum"><b>'+String(i+1).padStart(2,'0')+'</b><div><small>复测胜率</small><strong>'+toPct(x.win,x.n)+'</strong></div></div>';
  const units=x.team.slice().sort((a,b)=>Number(b.front)-Number(a.front)).map(u=>'<div class="am-person"><span class="am-pos '+(u.front?'fr':'')+'">'+(u.front?'前':'后')+'</span><b>'+u.name+'</b><div class="am-skl">'+btn('info',H[u.name].skill,'am-native',H[u.name].skill)+u.skills.map(k=>k?btn('info',k,'am-learn',k):'<span>空格</span>').join('')+'</div></div>').join('');
  return '<article class="am-result '+(i===0?'am-best':'')+'" aria-label="排名 '+(i+1)+' '+sig+'">'+d+'<section>'+units+'</section><div class="am-stat"><div class="between"><b>'+x.win+' 胜</b><span>'+x.draw+' 平</span><span class="danger">'+x.loss+' 负</span></div><div class="strip">'+[x.win,x.draw,x.loss].map((v,j)=>'<i style="width:'+v/x.n*100+'%;background:'+['var(--a)','#c9bda6','var(--b)'][j]+'"></i>').join('')+'</div><div class="sub">平均余兵　甲 '+fmt(Math.round(x.own))+' / 乙 '+fmt(Math.round(x.opp))+'</div><div class="sub">平均兵力差　'+plus+fmt(Math.round(x.own-x.opp))+'</div></div><div class="am-do">'+cmd('use','应用到布阵','primary',i)+cmd('inspect','查看战报','',i)+cmd('saveOne','保存这套','clear',i)+'</div></article>'
 }
 function board(){
  const r=ranking,s=r.spec,comps=new Set();
  const changed=JSON.stringify(config.teams[1])!==JSON.stringify(s.enemy)||JSON.stringify(cardPool())!==JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k])=>!['current','enemy'].includes(k))));
  const content=r.rows.map((v,i)=>{
   if(unique&&comps.has(v.group))return '';comps.add(v.group);return choiceCard(v,i)
  }).join('');
  const remark=r.exhaustive?'已列举限定范围内的全部配置。':'仅搜索部分配置，未穷举。';
  page.innerHTML=head('胜率排行','对手　'+teamNames(s.enemy)+'　·　'+s.rounds+' 回合　·　甲方 '+s.lvl+' 级 / 每将 '+fmt(s.max)+' 兵　·　种子 '+s.seed,cmd('back','调整卡池与对手')+cmd('repeat','换种子复测')+cmd('csv',ico('down')+'导出排名','primary'))+
   (changed?'<p class="am-stale">目前的卡池、设置或乙方已有变动。以下结果基于搜索时的配置，应用时会同时载入原对手。</p>':'')+
   '<div class="am-stats">'+[['初筛配置',fmt(r.candidates)+' 套'],[r.repeated?'本轮复测':'实际模拟',fmt(r.total)+' 场'],['入围复测',r.rows.length+' 套'],['每套复测',r.rows[0].n+' 场']].map(([lab,v])=>'<div><small>'+lab+'</small><b>'+v+'</b></div>').join('')+'</div>'+
   '<div class="between am-summary"><div><h3>入围阵容</h3><p class="sub">胜场优先，胜场相同优先败场少的队伍，再比较平均兵力差。'+remark+'</p></div><div class="flex">'+cmd('details','复测说明','clear')+cmd('unique',unique?'显示所有搭配':'每组三将只看最佳','tiny')+'</div></div>'+
   '<p class="sub am-warning">胜率按获胜场次除以全部场次计算，平局计入总场次。胜率接近时，建议换种子复测。'+(r.limited?'有 '+r.limited+' 场触及连锁上限。':'')+'</p>'+content+
   '<div class="between" style="margin-top:15px">'+cmd('back','← 调整卡池与对手')+btn('top','回到顶部','tiny')+'</div>'
 }
 function inspect(index){
  const row=ranking.rows[index],s=ranking.spec;
  modal('第 '+(+index+1)+' 名 · 复测战报','<div class="detailtxt"><b>甲方　'+teamNames(row.team)+'</b><p>乙方　'+teamNames(s.enemy)+'</p><p>'+row.n+' 场复测　'+row.win+' 胜 / '+row.draw+' 平 / '+row.loss+' 负</p></div><p class="sub">按原始种子重演，可查看每回合的判定和伤害公式。以下按钮分别打开第一场或对应结果首次出现的场次。</p><div class="flex" style="margin:12px 0">'+cmd('replay','第 1 场','primary',index+',0')+
    ['win','draw','loss'].map((k,j)=>row.first[k]?cmd('replay',['胜','平','负'][j]+' · 第 '+(1+(row.first[k]-s.seed+4294967295)%4294967295)+' 场','',index+','+((row.first[k]-s.seed+4294967295)%4294967295)):'').join('')+'</div><form id="replayForm" class="flex"><label>指定场次　<input style="width:88px" type="number" id="which" min="1" max="'+row.n+'" step="1" required value="1"> / '+row.n+'</label><button>打开战报</button></form>');
  $('replayForm').onsubmit=e=>{e.preventDefault();replay(+index,+$('which').value-1)}
 }
 function replay(index,offset){dlg.close();const spec=activeCfg(ranking.rows[index],searchSeed(ranking.spec.seed,offset));run(false,spec)}
 function details(){
  const r=ranking,s=r.spec,h=s.heroes.length,k=s.skills.length;
  modal('复测说明','<div class="detailtxt"><p>候选使用 '+r.covered+' / '+h+' 名已选武将、'+r.used+' / '+k+' 项已选战法。'+(s.required.length?'限定必上 '+s.required.join('、')+'。':'')+'</p><p>按战法顺序和站位区分，可能配置约 '+(r.space>1e8?r.space.toExponential(3):fmt(r.space))+' 套，本次生成 '+fmt(r.candidates)+' 套。'+(r.allFinal?'全部生成的阵容均进入复测。':'只有入围配置参加最终复测。')+'</p><p>最终每套 '+r.rows[0].n+' 场，从种子 '+s.seed+' 开始递增。筛选时的对战成绩不参与排名。</p><b>乙方配置</b>'+s.enemy.map(u=>'<p>'+u.name+'（'+(u.front?'前排':'后排')+'，'+u.lvl+'级，'+u.hp+'/'+u.max+'兵） '+[H[u.name].skill,...u.skills].filter(Boolean).join(' · ')+'</p>').join('')+'</div>'+instructions())
 }
 async function repeat(){
  if(!ranking||job)return;
  const r=ranking,s=clone(r.spec);
  s.seed=seedNew();
  const work=job={spec:s,worker:null,last:{label:'复测原入围阵容',percent:0,total:0,candidates:r.rows.length}};
  renderProgress();window.scrollTo({top:0});
  try{
   let limited=0,total=0;const entries=[];
   for(const x of r.rows){
    const v={...x,win:0,loss:0,draw:0,own:0,opp:0,first:{},limited:0};
    const cfg=activeCfg(x,s.seed);
    for(let i=0;i<x.n;i++){
     if(job!==work)return;
     const value=searchSeed(s.seed,i),sim=simulate(cfg,value,false),k=sim.outcome==='甲胜'?'win':sim.outcome==='乙胜'?'loss':'draw';
     v[k]++;v.first[k]??=value;v.own+=sim.hp[0];v.opp+=sim.hp[1];total++;
     if(sim.limited){v.limited++;limited++}
     if(total%20===0){progress({label:'复测原入围阵容',percent:Math.floor(total*100/(x.n*r.rows.length)),total,candidates:r.rows.length});await new Promise(res=>setTimeout(res,0))}
    }
    v.own/=v.n;v.opp/=v.n;entries.push(v)
   }
   if(job!==work)return;
   job=null;ranking={...r,spec:s,rows:entries.sort(rankOrder),total,limited,repeated:true};
   prefs.seed=s.seed;keep();if(view==='auto')board();else toast('复测完成，在自动配将查看')
  }catch(err){if(job===work){job=null;if(view==='auto')board();toast(err.message)}}
 }

 function action(a,v,b){
  switch(a){
   case 'return':tab='rank';go('auto');break;
   case 'back':tab='pool';go('auto');break;
   case 'about':modal('自动配将',instructions());break;
   case 'details':details();break;
   case 'manage':manage();break;
   case 'export':download('我的卡池.json',JSON.stringify(cardPool(),null,2));break;
   case 'import':$('poolfile').click();break;
   case 'paste':paste();break;
   case 'wipe':
    if(b.textContent!=='确认清空'){b.textContent='确认清空';return}
    owned={heroes:new Set(),skills:new Set(),required:new Set()};keep();q='';filterBy='全部';selectedOnly=false;dlg.close();resetForm();break;
   case 'addCurrent':sample(true);break;
   case 'samplePool':
    if(owned.heroes.size||owned.skills.size){modal('载入示例卡池','<p>会用桃园、蜀汉和西凉三套示例替换当前勾选。已有卡池可先到管理卡池中导出。</p><div class="dfoot">'+btn('close','取消')+cmd('confirmPool','确认替换','primary')+'</div>');return}
    sample(false);break;
   case 'confirmPool':dlg.close();sample(false);break;
   case 'sheet':sheet=v;filterBy='全部';q='';$('poolSearch').value='';selectedOnly=false;$('mineOnly').checked=false;drawInventory(true);break;
   case 'filter':filterBy=v;drawInventory(true);break;
   case 'pin':
    if(owned.required.has(v))owned.required.delete(v);
    else if(owned.required.size<3){owned.heroes.add(v);owned.required.add(v)}
    else{toast('最多设三名必上武将，请先取消一名');return}
    keep();drawInventory();break;
   case 'addMany':case 'delMany':for(const n of visible())setOwned(n,a==='addMany');keep();drawInventory();break;
   case 'roll':prefs.seed=seedNew();$('m-seed').value=prefs.seed;keep();break;
   case 'start':start();break;
   case 'stop':stop();break;
   case 'repeat':repeat();break;
   case 'unique':unique=!unique;board();break;
   case 'csv':rankCSV();break;
   case 'inspect':inspect(+v);break;
   case 'replay':replay(...v.split(',').map(Number));break;
   case 'use':useConfig(activeCfg(ranking.rows[+v]));toast('已载入第 '+(+v+1)+' 名和原对手');break;
   case 'saveOne':{
    if(recordList.length>=40){toast('阵容库已满，请先移除旧方案');return}
    const c=activeCfg(ranking.rows[+v]);
    recordList.unshift({label:'配将第 '+(+v+1)+' 名 · '+teamNames(c.teams[0]),c});
    toast(persist()?'已存入阵容库':'已暂存，关闭前请在阵容库导出');break
   }
  }
 }
 return {render,resetForm,instructions,action,hasRank:()=>!!ranking}
})();
