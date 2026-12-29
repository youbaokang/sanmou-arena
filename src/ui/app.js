const $=id=>document.getElementById(id),page=$('page'),dlg=$('dlg'),body=$('dcontent');
const glyph={save:'M4 3h13l4 4v14H3V3z M7 3v6h9V3 M7 21v-8h10v8',edit:'M4 16L16 4l4 4L8 20H4z M14 6l4 4 M13 20h8',swap:'M3 7h17l-4-4 M21 17H4l4 4',sword:'M3 3l5 1 12 13-3 3L4 8z M21 3l-5 1-4 5m-3 3-6 6 3 3 6-6M3 14l7 7m4 0 7-7',roll:'M3 11a9 9 0 1 1 3 8 M3 4v7h7',box:'M3 4h18v4H3z M5 8v12h14V8 M10 12h4',down:'M12 3v12 M7 10l5 5 5-5 M3 16v5h18v-5',chart:'M5 20V9h3v11z M11 20V4h3v16z M17 20V12h3v8z'};
const ico=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+glyph[k]+'"/></svg>';
const fmt=v=>Number(v).toLocaleString('zh-CN',{maximumFractionDigits:2}), esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const btn=(act,t,cl='',arg='',attr='')=>'<button type="button" data-act="'+act+'" data-arg="'+esc(arg)+'" class="'+cl+'" '+attr+'>'+t+'</button>';
const opt=(v,t,sel=false)=>'<option value="'+esc(v)+'" '+(sel?'selected':'')+'>'+esc(t)+'</option>';
const head=(title,sub,tools)=>'<div class="title between"><div><h1>'+title+'</h1><div class="sub">'+sub+'</div></div><div class="tools">'+tools+'</div></div>';
const badge=s=>'<span class="badge">'+s+'</span>';
const sideName=s=>'甲乙'[s]+'方', tone=i=>'AB'[i];
let config=example(),result=null,lastCfg=null,batch=null,view='home',pickMode,editing,filter='',noticeTimer,recordList=[],busy=false;
const clone=x=>JSON.parse(JSON.stringify(x));
const storageKey='sanmou.duel.v1';
try{let store=JSON.parse(localStorage.getItem(storageKey));if(store){config=validate(store.config);recordList=store.saves.filter(o=>typeof o.label==='string'&&validate(o.c)).slice(0,40)}}catch{}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify({config,saves:recordList}));return true}catch{return false}}
function toast(str){$('toast').textContent=str;$('toast').className='show';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').className='',3300)}
function modal(title,inner){
 $('dtitle').textContent=title;body.innerHTML=inner;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function download(file,content,type='application/json'){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));a.download=file;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
}
function go(tab,scroll=true){
 view=tab;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.act===tab));
 if(tab==='home')home();else if(tab==='report')report();else if(tab==='auto')Match.render();else help();
 if(scroll)window.scrollTo({top:0,behavior:'instant'})
}
const teamNames=t=>t.map(u=>u.name).join(' · ');
const bar=(n,d,reverse=false)=>'<div class="hpbar '+(reverse?'reverse':'')+'"><i style="width:'+clamp(n/d*100)+'%"></i></div>';
const pct=sk=>['主动','追击'].includes(S[sk].type)?chanceOf(sk)+'%'+(S[sk].rate_max===null?'*':''):S[sk].type;
function slot(sk,id,k){
 if(!sk)return btn('skill','＋ 添加战法','slot empty',id+','+k);
 const x=S[sk],nat=k<0;
 return btn(nat?'info':'skill','<span class="kind">'+(nat?'自带':x.type)+'</span>'+sk+'<small>'+(nat&&pct(sk)!==x.type?x.type+' ':!nat&&pct(sk)===x.type?x.category:'')+((nat||pct(sk)!==x.type)?pct(sk):'')+'</small><span class="arr">›</span>','slot '+(nat?'native':''),nat?sk:id+','+k,'title="'+esc(x.summary)+'"')
}
function fighter(u,s,i){
 const h=H[u.name],id=s+','+i;
 return '<div class="fighter"><div class="heroBox">'+btn('hero','<span class="sigil">'+h.faction+'</span><span><span class="name">'+u.name+' <small>⌄</small></span><span style="display:block" class="sub">'+u.lvl+' 级 · '+h.troop+'兵 · '+(u.front?'前排':'后排')+'</span></span>','portrait',id,'title="更换武将"')+
 btn('edit',u.stats.map((v,j)=>'<span><span class="dim">'+keys[j][0]+'</span><b>'+Math.round(v)+'</b></span>').join('')+ico('edit'),'edit',id,'title="调整等级、前后排、兵力及属性"')+
 btn('edit','<span>兵力</span><b>'+fmt(u.hp)+' / '+fmt(u.max)+'</b>','clear linehp',id)+bar(u.hp,u.max)+'</div><div class="slots">'+slot(h.skill,id,-1)+u.skills.map((k,j)=>slot(k,id,j)).join('')+'</div></div>'
}
function team(t,s){
 const ti=presets.findIndex(p=>p.slice(1).every((v,i)=>v.join('|')===[t[i].name,...t[i].skills].join('|')));
 return '<section class="panel '+tone(s)+'"><div class="teamhead"><svg class="land" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><use href="#land"/></svg><div class="info"><span class="flag">'+'甲乙'[s]+'</span><div><h2>'+(ti<0?'自选阵容':presets[ti][0])+'</h2><div class="sub">'+fmt(t.reduce((v,u)=>v+u.hp,0))+' 兵　·　'+t.filter(u=>u.front).length+' 前排 '+t.filter(u=>!u.front).length+' 后排</div></div></div><select aria-label="'+sideName(s)+'更换预设" data-team="'+s+'"><option value="">替换阵容</option>'+presets.map((p,i)=>opt(i,p[0])).join('')+'</select></div>'+t.map((u,i)=>fighter(u,s,i)).join('')+'</section>'
}
function home(){
 if(view==='auto'){Match.resetForm();return}
 page.innerHTML=head('两军布阵','116 位武将 · 135 个可学战法　点击姓名换将，点击属性调兵，点击战法查看或替换。',btn('auto','自动配将','primary')+btn('swap',ico('swap')+'交换双方')+btn('save',ico('save')+'保存阵容')+btn('settings','对战设置'))+
 '<div class="grid2">'+config.teams.map(team).join('')+'</div><div class="action"><div class="flex"><label>回合上限<select id="rounds">'+Array.from({length:8},(_,i)=>opt(i+1,(i+1)+' 回合',config.rounds===i+1)).join('')+'</select></label><label>随机种子<input aria-label="随机种子" type="number" min="1" max="4294967295" id="seed" value="'+config.seed+'"></label>'+btn('shuffle',ico('roll'),'iconbtn','','title="换一个随机种子" aria-label="换随机种子"')+'</div><div class="flex">'+btn('batch',ico('chart')+'连战 100 场','batch')+btn('run',ico('sword')+'模拟对战','primary')+'</div></div>'+
 '<p class="note"><strong>试算模式</strong>　战法使用满级效果。行动、兵力和伤害采用估算规则，存活至上限判平。'+btn('help','查看简化项与来源 →','clear')+'</p>'+
 (result?'<p class="sub">上次战报　'+result.outcome+' · 种子 '+result.seed+'　'+btn('report','查看详情','clear')+'</p>':'')
}
function info(sk){
 const d=S[sk];return '<div class="detailtxt"><div class="between"><b>'+sk+'　'+badge(d.kind+' · '+d.type+' · '+d.category)+'</b><span>'+(['主动','追击'].includes(d.type)?'发动率 '+pct(sk):'条件触发')+'</span></div><p>'+esc(d.summary)+'</p><p class="muted"><b>本页实现　</b>'+esc(RULES[sk].note)+'</p>'+(d.review?'<p class="danger">待核　'+esc(d.review)+'</p>':'')+'<a href="'+esc(d.source_url)+'" target="_blank" rel="noreferrer">图鉴出处 ↗</a>'+(d.patch_url?'　<a href="'+esc(d.patch_url)+'" target="_blank" rel="noreferrer">调整公告 ↗</a>':'')+'</div>'
}
function openPicker(kind,id){
 editing=id.split(',').map(Number);const [s,i,k]=editing,u=config.teams[s][i];
 pickMode=kind;filter='全部';
 const hero=kind==='hero',selected=hero?u.name:u.skills[k];
 modal(sideName(s)+' · '+u.name+'　'+(hero?'更换武将':'可学战法 '+(k+1)),
 (hero?'<p class="sub">换将时保留位置、兵力和所学战法，按新武将成长重算属性。</p>':selected?info(selected):'')+
 '<div class="flex" style="flex-wrap:nowrap"><input id="search" class="search" placeholder="'+(hero?'搜武将、兵种或自带战法':'搜战法、状态或效果，如 震慑')+'">'+(!hero&&selected?btn('clear','卸下','danger'):'')+'</div>'+
 '<div class="pickfilter" id="filter">'+(hero?['全部','魏','蜀','吴','群']:['全部','主动','追击','指挥','被动']).map(v=>btn('filter',v,v===filter?'chosen':'',v)).join('')+'</div><div class="picklist '+tone(s)+'" id="list"></div>');
 listOptions();$('search').oninput=listOptions;$('search').focus({preventScroll:true});
}
function listOptions(){
 const [s,i,k]=editing,t=config.teams[s],q=$('search').value.trim().toLowerCase(),hero=pickMode==='hero';
 const choices=Object.values(hero?H:S).filter(x=>(hero||x.kind==='可学')&&(filter==='全部'||(hero?x.faction:x.type)===filter));
 const html=choices.map(x=>{
  let sk=hero?S[x.skill]:x,txt=hero?x.name+x.skill+x.faction+x.troop+'兵'+sk.summary:x.name+x.summary+x.type+x.category;
  if(q&&!txt.toLowerCase().includes(q))return '';
  const chosen=hero?t[i].name===x.name:t[i].skills[k]===x.name;
  const used=hero?t.some((u,j)=>j!==i&&u.name===x.name):t.some((u,j)=>u.skills.some((v,z)=>(i!==j||z!==k)&&v===x.name));
  const label=used?'已上阵':chosen?'已选':hero?x.faction+' · '+x.troop+'兵':'可学 · '+x.type+' '+pct(x.name).replace(x.type,'');
  return btn('choose','<span class="between"><strong>'+x.name+'</strong>'+badge(label)+'</span>'+(hero?'<span>'+x.skill+' · '+sk.type+'　<small>S'+x.season+'</small></span>':'')+'<span class="muted">'+esc(sk.summary)+'</span>'+(!hero?'<span class="muted">模拟 · '+esc(RULES[x.name].note)+'</span>':''),'option '+(chosen?'active':''),x.name,used?'disabled':'')
 }).join('');
 $('list').innerHTML=html||'<div class="emptymsg">未找到匹配项，试试别的关键词或分类。</div>';$('list').scrollTop=0;
}
function choose(v){
 const [s,i,k]=editing,t=config.teams[s],u=t[i];
 if(pickMode==='hero'){
  if(u.name!==v)t[i]={...u,name:v,stats:panel(v,u.lvl)}
 }else u.skills[k]=v;
 dlg.close();persist();home();
}
const inp=(id,label,value,min,max,step=1)=>'<label>'+label+'<input id="'+id+'" type="number" required min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></label>';
function editor(arg){
 editing=arg.split(',').map(Number);const [s,i]=editing,u=config.teams[s][i],h=H[u.name];
 modal(sideName(s)+' · '+u.name+'　出战设置','<form id="editor"><div class="formgrid">'+inp('lvl','等级',u.lvl,1,100)+'<label>位置<select id="front">'+opt(1,'前排',u.front)+opt(0,'后排',!u.front)+'</select></label>'+inp('maxhp','兵力上限',u.max,1,100000)+inp('hp','当前兵力',u.hp,1,100000)+keys.map((key,j)=>inp('stat'+j,key,u.stats[j],0,3000,'any')).join('')+'</div><p class="sub">属性按初始值 + 成长 ×（等级 − 1）估算。修改等级会重算四维，也可直接填写战报面板值。当前兵力低于上限的部分按伤兵处理。</p><div class="error" id="err"></div><div class="dfoot">'+btn('recalc','按等级重算')+'<button class="primary">确认调整</button></div></form><h3>自带战法</h3>'+info(h.skill)+'<a href="'+esc(h.source_url)+'" target="_blank" rel="noreferrer">武将图鉴 ↗</a>');
 $('lvl').oninput=recalc;
 $('editor').onsubmit=e=>{
  e.preventDefault();if(+$('hp').value>+$('maxhp').value){$('err').textContent='当前兵力不能超过上限';return}
  Object.assign(u,{lvl:+$('lvl').value,max:+$('maxhp').value,hp:+$('hp').value,front:$('front').value==='1',stats:keys.map((_,j)=>+$('stat'+j).value)});
  dlg.close();persist();home()
 }
}
function recalc(){const [s,i]=editing;panel(config.teams[s][i].name,+$('lvl').value).forEach((v,j)=>$('stat'+j).value=v)}
function settings(){
 modal('统一调整双方','<form id="all"><div class="formgrid">'+inp('levelAll','全员等级',config.teams[0][0].lvl,1,100)+inp('maxAll','全员满兵数',config.teams[0][0].max,1,100000)+'</div><p class="sub">应用后，六位武将使用相同等级和满兵数，覆盖手动属性。只有满兵一万、当前兵力四千至一万有玩家系数示例，其他兵力按比例外推。</p><div class="dfoot">'+btn('reset','恢复默认阵容')+'<button class="primary">应用到双方</button></div></form>');
 $('all').onsubmit=e=>{e.preventDefault();for(const u of config.teams.flat()){u.lvl=+$('levelAll').value;u.stats=panel(u.name,u.lvl);u.hp=u.max=+$('maxAll').value}dlg.close();persist();home()}
}

function saveLineup(){
 modal('保存当前对阵','<form id="saveForm"><label>阵容名称<input class="search" id="label" required maxlength="42" value="'+config.teams.map(t=>t[0].name+'队').join(' 对 ')+'"></label><p class="sub">保存在本浏览器。分享给别人时，请在阵容库导出配置文件。</p><div class="dfoot"><button class="primary">保存</button></div></form>');
 $('saveForm').onsubmit=e=>{e.preventDefault();if(!$('label').value.trim())return;
 if(recordList.length>=40){modal('已达 40 组上限','请先在阵容库移除旧方案。');return}
 recordList.unshift({label:$('label').value.trim(),c:clone(config)});dlg.close();toast(persist()?'已保存到阵容库':'浏览器禁止本地存储，关闭网页前请导出配置')}
}
function library(){
 modal('阵容库','<div class="flex">'+btn('exportCfg',ico('down')+'导出当前配置','primary')+btn('importCfg','导入配置')+'</div><p class="sub">配置文件同时保留双方武将、战法、属性、回合上限和随机种子。</p>'+
 (recordList.map(({label,c},i)=>'<div class="saved"><div class="between"><b>'+esc(label)+'</b><div class="flex">'+btn('load','载入','tiny',i)+btn('exportSaved','导出','tiny',i)+btn('removeSave','移除','tiny danger',i)+'</div></div><p class="sub">'+c.teams.map(teamNames).join('　对　')+'</p></div>').join('')||'<p class="emptymsg">尚无保存的对阵。在布阵页选择「保存阵容」即可添加。</p>'))
}
function seedNew(){return Math.floor(Math.random()*4294967294)+1}
function syncControls(){
 if(view==='home'&&$('seed')){
  if(!validInt(+$('seed').value,1,4294967295)){$('seed').focus();throw new Error('随机种子须为 1 至 4294967295 的整数')}
  config.seed=+$('seed').value;config.rounds=+$('rounds').value
 }
 validate(config);persist()
}
function run(many=false,spec=null){
 if(!spec)syncControls();lastCfg=clone(spec||config);result=simulate(lastCfg,lastCfg.seed,true);batch=null;
 if(many){
  batch={A:0,B:0,draw:0,tot:[0,0],samples:[],capped:0};
  for(let i=0;i<100;i++){
   const v=i?simulate(lastCfg,1+(lastCfg.seed-1+i)%4294967295,false):result;
   batch[v.outcome==='甲胜'?'A':v.outcome==='乙胜'?'B':'draw']++;
   batch.samples.push([v.seed,v.outcome,v.rounds.length-1,...v.hp]);
   v.hp.forEach((h,j)=>batch.tot[j]+=h);if(v.limited)batch.capped++;
  }
 }
 reportR=result.rounds.length>1?1:0;reportWho='';reportType='';reportQuery='';showDetail=true;go('report')
}
function score(v){
 const team=s=>'<div class="'+tone(s)+'"><b>'+sideName(s)+'</b>　<span class="scoreNum">'+fmt(v.hp[s])+'</span> <small class="totalHP">/ '+fmt(v.initial[s])+' 兵</small>'+bar(v.hp[s],v.initial[s],s===1)+'<div class="muted">'+teamNames(lastCfg.teams[s])+'</div></div>';
 return '<div class="card score">'+team(0)+'<div class="winner '+(v.outcome==='乙胜'?'B':'A')+'"><b>'+v.outcome+'</b><small>'+(v.rounds.length-1)+' 回合</small></div>'+team(1)+'</div>'
}
function summary100(){
 const b=batch;
 return '<section class="card"><div class="between"><h2>连战 100 场</h2>'+btn('csv','导出场次 CSV','tiny')+'</div><div class="between" style="margin-top:7px"><b style="color:var(--a)">甲胜 '+b.A+'%</b><b>平局 '+b.draw+'%</b><b style="color:var(--b)">乙胜 '+b.B+'%</b></div><div class="strip">'+[b.A,b.draw,b.B].map((a,i)=>'<i style="background:'+['var(--a)','#c8bea3','var(--b)'][i]+';width:'+a+'%"></i>').join('')+'</div><p>平均剩余兵力　甲 '+fmt(b.tot[0]/100)+'　乙 '+fmt(b.tot[1]/100)+'</p><p class="sub">使用连续 100 个随机种子。比例仅代表本组模拟。下方展示第 '+(b.samples.findIndex(a=>a[0]===result.seed)+1)+' 场的完整战报。'+(b.capped?'有 '+b.capped+' 场触及连锁上限。':'')+'</p><details><summary>查看其他场次</summary><div class="roundNav">'+b.samples.map((a,i)=>btn('sample',(i+1)+' · '+a[1],a[0]===result.seed?'on':'',i)).join('')+'</div></details></section>'
}
function labelUnit(id){
 const u=result.roster.find(x=>x.id===id);
 return u?'<span class="unit '+tone(u.side)+'"><small>'+'甲乙'[u.side]+'</small>'+u.name+'</span>':''
}
function roundRecap(j){
 if(j<0)return '';
 if(j===0)return '<p class="sub">开战阶段会先结算入场效果，再进行首轮先攻判定。</p>';
 const R=result.rounds[j],prev=result.rounds[j-1];
 const stats=R.stats.map((s,i)=>s.map((v,k)=>v-prev.stats[i][k]));
 const lead=stats.reduce((a,s,i)=>s[0]>stats[a][0]?i:a,0);
 const top=stats[lead][0]?labelUnit(result.roster[lead].id)+' 本回合对敌伤害最高，共 <b>'+fmt(stats[lead][0])+'</b>。':'本回合没有对敌伤害。';
 const rows=[0,1].map(s=>{
  const sub=stats.slice(s*3,s*3+3),sum=k=>sub.reduce((a,v)=>a+v[k],0),dif=R.hp[s]-prev.hp[s];
  return '<div class="roundline '+tone(s)+'"><b>'+sideName(s)+'</b>　承伤 '+fmt(sum(2))+'　恢复 '+fmt(sum(1))+'　净变化 '+(dif>0?'+':'')+fmt(dif)+'</div>'
 }).join('');
 return '<div class="recap">'+rows+'<div class="high">'+top+'</div></div>'
}
function roster(){
 const max=Math.max(1,...result.roster.map(u=>u.dmg-u.friendly));
 return '<section class="card"><div class="between"><h2>武将表现</h2><small>点击武将查看分战法统计</small></div><div class="tablewrap troopTable" style="margin-top:10px"><table><thead><tr><th>武将</th><th>剩余兵力</th><th>对敌伤害</th><th>承受伤害</th><th>治疗他人及自身</th><th>受到治疗</th><th>普攻次数</th></tr></thead><tbody>'+result.roster.map(u=>'<tr class="'+tone(u.side)+'"><td>'+btn('unit',labelUnit(u.id),'',u.id)+'</td><td>'+fmt(u.hp)+'</td><td class="barcell"><i style="width:'+(u.dmg-u.friendly)/max*100+'%"></i><b>'+fmt(u.dmg-u.friendly)+'</b></td><td>'+fmt(u.taken)+'</td><td>'+fmt(u.rec)+'</td><td>'+fmt(u.received)+'</td><td>'+u.count+'</td></tr>').join('')+'</tbody></table></div><details style="margin-top:12px"><summary>双方每回合剩余兵力</summary><div class="chart" style="--n:'+result.rounds.length+'">'+result.rounds.map(d=>'<div><div class="bars">'+d.hp.map((h,s)=>'<i class="'+tone(s)+'" style="height:'+100*h/Math.max(...result.initial)+'%"></i>').join('')+'</div><small>'+(d.r?'第 '+d.r+' 轮':'开战')+'</small>'+d.hp.map((h,s)=>'<small class="'+tone(s)+'">'+fmt(h)+'</small>').join('')+'</div>').join('')+'</div></details></section>'
}
function unitDetail(id){
 const u=result.roster.find(u=>u.id===id),c=lastCfg.teams[u.side][+id[1]-1];
 modal(sideName(u.side)+' · '+u.name,'<p>初始 '+fmt(u.initial)+' − 承伤 '+fmt(u.taken)+' + 受到治疗 '+fmt(u.received)+' = 剩余 '+fmt(u.hp)+'</p><p class="sub">分项伤害包括自损或友伤 '+fmt(u.friendly)+'，主表的对敌伤害已扣除这部分。</p><div class="tablewrap"><table><thead><tr><th>来源</th><th>伤害段数</th><th>扣兵</th><th>治疗</th></tr></thead><tbody>'+Object.entries(u.parts).map(([k,p])=>'<tr><td>'+esc(k)+'</td><td>'+p.hits+'</td><td>'+fmt(p.d)+'</td><td>'+fmt(p.h)+'</td></tr>').join('')+'</tbody></table></div><h3>出战配置</h3><p class="sub">'+c.lvl+' 级 · '+(c.front?'前排':'后排')+'　'+keys.map((k,i)=>k+' '+c.stats[i]).join('　')+'</p><br>'+[H[c.name].skill,...c.skills].filter(Boolean).map(info).join(''))
}
let reportR=1,reportWho='',reportType='',reportQuery='',showDetail=true;
function report(){
 if(!result){page.innerHTML=head('模拟战报','先从配将布阵选择对手，也可以直接推演当前阵容。',btn('home','返回布阵')+btn('run',ico('sword')+'模拟对战','primary'));return}
 const d=result;
 page.innerHTML=head('模拟战报','种子 '+d.seed+'　·　'+d.events.length+' 条记录　·　'+(d.outcome==='平局'?'双方仍有兵力或同时退场，判平。':'一方兵力耗尽，战斗结束。'),(Match.hasRank()?btn('am-return','返回排名','primary'):'')+btn('home','返回布阵')+btn('reuse','载入本场配置')+btn('reroll',ico('roll')+'换种子再战')+btn('download',ico('down')+'导出战报','primary'))+
 (JSON.stringify(lastCfg.teams)!==JSON.stringify(config.teams)||lastCfg.rounds!==config.rounds?'<div class="card danger">布阵已更改，当前显示的是上次对阵。　'+btn('run','按新阵容模拟','tiny')+'</div>':'')+(batch?summary100():'')+(d.limited?'<p class="danger">触及连锁上限 '+d.limited+' 次，本场仅供参考。</p>':'')+score(d)+roster()+
 '<div class="card"><div class="between"><h2>逐回合记录</h2><small>点击战法名查看规则，数字为模拟扣兵与恢复</small></div><div id="roundNav" class="roundNav"></div><div class="filters"><select id="who" aria-label="筛选武将">'+opt('','全部武将')+d.roster.map(u=>opt(u.id,sideName(u.side)+' · '+u.name,u.id===reportWho)).join('')+'</select><select id="evtype" aria-label="筛选事件">'+opt('','全部事件')+['伤害','治疗','战法','判定','状态','行动','退场'].map(k=>opt(k,k,k===reportType)).join('')+'</select><input placeholder="搜索战法、状态、武将" type="search" id="eq" value="'+esc(reportQuery)+'"><label><input id="details" type="checkbox" '+(showDetail?'checked':'')+'> 显示计算过程</label></div><div id="turnTitle"></div><div class="ledger" id="ledger"></div><div class="between" style="margin-top:12px">'+btn('top','回到战报顶部','tiny')+btn('next','下一回合 →','tiny')+'</div></div>';
 $('eq').oninput=()=>{reportQuery=$('eq').value;ledger()};
 $('who').onchange=()=>{reportWho=$('who').value;ledger()};
 $('evtype').onchange=()=>{reportType=$('evtype').value;ledger()};
 $('details').onchange=()=>{showDetail=$('details').checked;ledger()};ledger()
}
const roundLabel=n=>n<0?'全部':n===0?'开战':'第 '+n+' 回合';
function ledger(){
 const d=result;
 $('roundNav').innerHTML=[...d.rounds.map(a=>a.r),-1].map(i=>btn('round',roundLabel(i),reportR===i?'on':'',i)).join('');
 const lines=d.events.map(([r,type,src,to,sk,line,why],i)=>{
  if((reportR>=0&&r!==reportR)||reportWho&&src!==reportWho&&to!==reportWho||reportType&&type!==reportType)return '';
  if(reportQuery&&![sk,line,why,labelUnit(src).replace(/<[^>]+>/g,''),labelUnit(to).replace(/<[^>]+>/g,'')].join(' ').includes(reportQuery.trim()))return '';
  return '<div class="entry '+(type==='行动'?'turn':'')+'"><span class="flagtype ev'+type+'">'+(reportR<0?r+' · ':'')+type+'</span><div>'+labelUnit(src)+(to&&to!==src?' → '+labelUnit(to):'')+'</div><div>'+(S[sk]?btn('info',esc(sk),'evLink',sk):esc(sk))+'</div><div class="eText">'+esc(line)+'</div>'+(showDetail&&why?'<div class="explain">'+esc(why)+'</div>':'')+'</div>'
 }).filter(Boolean);
 const rh=d.rounds[reportR]?.hp;
 $('turnTitle').innerHTML='<div class="sub">'+roundLabel(reportR)+' · '+lines.length+' 条'+(rh?'　结束兵力　甲 '+fmt(rh[0])+'　乙 '+fmt(rh[1]):'')+'</div>'+roundRecap(reportR);
 $('ledger').innerHTML=lines.join('')||'<p class="emptymsg">本回合没有符合筛选条件的记录。</p>';
 const next=document.querySelector('[data-act=next]');next.disabled=reportR<0||reportR>=d.rounds.length-1;
}

const manual='<div class="help"><div class="card"><h2>模型边界</h2><p>这是独立的配将试算。116 个武将、116 个自带战法与 135 个可学战法来自已有配将数据库。全部战法都有模拟规则，单项简化列在战法详情中。面板与公式可能来自不同赛季，还没有用当前版本逐击战报校准。</p><p>每方三人，每人可装两项可学战法。同队不能重复选择同名武将或同一可学战法。图鉴中带 2 的武将按不同条目处理。没有模拟装备、阵形加成、缘分、兵种克制、赛季限制、科技和兵书。可以手动调整武将属性。默认按满级战法数值，缺失发动率标 *，优先参考初始值，托孤赴义暂按 75%，淑懿之德暂按 55%。</p></div>'+
 '<div class="card"><h2>行动与胜负</h2><p>开战效果 → 每回合初 → 武将依次行动 → 回合末。队内按先攻排序，双方当前队首按 50% + 先攻差 ÷ 140 的概率抢先，截在 0 至 100%。默认普攻在前后排都存活时以 70% 概率选择前排。概率是推演假设。</p><p>主动战法按自带、第一格、第二格依次独立判定，标注准备一回合的战法下一轮释放。震慑、技穷会中断准备。普通攻击后判定追击、连击和反击等。普通状态按回合末到期。退场武将不再行动，已施加状态持续至到期。为避免循环，同一战法不能递归触发自身，免死除外，单将每轮最多 12 次额外普攻，反击最多 5 次。</p><p>一方无存活武将即结束。达到设定上限仍有双方武将存活则判平，不继续模拟战后伤兵回收与下一场战斗。随机种子相同且配置相同，可以重复同一过程。连战仅用于比较这套模型中的阵容波动。</p></div>'+
 '<div class="card"><h2>伤害与治疗</h2><p class="rule">兵刃基础值 ≈ 360 + 武力 − 有效统率<br>谋略基础值 ≈ 360 + 智力 −（有效统率 + 有效智力）÷ 2<br>单击 ≈ 基础值 × 战法系数 × 攻方增伤倍率 × 守方承伤倍率 × 分类修正 × 暴击倍率 × 兵力系数 × 特殊修正</p><p>破甲忽略部分统率，看破忽略部分智力。基础值最低取 1，普攻按 100% 兵刃，初始会心与奇谋为 1.5 倍。兵力系数按 0.5 + 0.5 × 当前兵力 ÷ 兵力上限。只有满兵 10,000、当前 4,000–10,000 有玩家示例，其他范围按比例外推。伤害按四舍五入扣除，受抵御、分担和剩余兵力限制。</p><p>同类加成按加减法合并，不同类别相乘。洪水减 20 统率、火攻减 15 智力、风暴减 30 先攻、畏惧加 10% 承伤、妖术减 15% 暴击伤害。虚弱输出和断粮受疗各按 30%。流血与中毒未列系数时，分别按 50% 兵刃与谋略暂算。混乱主要改变攻击目标，部分特殊目标选择仍按原技能处理。</p><p>常规治疗暂用玩家拟合的智力模型，其他属性加成未知时统一用智力近似。基数约为 (0.930094 + 0.005533 × 兵力^0.27478) × (0.002574 × 智力² + 0.055828 × 智力 + 117.63758)，再乘治疗率与受疗修正。倒戈、攻心按实际伤害比例恢复。新损失约 80% 计为可治疗伤兵。未给出函数的其他属性加成取战法面板值。</p><p>资料参考　<a href="https://www.bilibili.com/opus/1164737380549132305" target="_blank" rel="noreferrer">S1、S2 玩家机制整理</a>　<a href="https://www.sgmdtx.com/zhanfa/" target="_blank" rel="noreferrer">战法图鉴</a>　<a href="https://www.sgmdtx.com/wujiang/" target="_blank" rel="noreferrer">武将图鉴</a></p></div></div>';
function help(){
 page.innerHTML=head('推演规则','以下规则用于比较配将思路，实际数值以游戏内战报为准。',btn('home','返回布阵','primary'))+manual+
 Match.instructions()+'<section class="card"><h2>当前阵容的战法处理</h2><p class="sub">点击展开，核对图鉴描述与本页采用的规则。</p><br>'+[...new Set(config.teams.flat().flatMap(u=>[H[u.name].skill,...u.skills]).filter(Boolean))].map(sk=>'<details><summary style="padding:7px 0">'+sk+' · '+S[sk].type+'</summary>'+info(sk)+'</details>').join('')+'</section>'
}
function saveReport(){
 const d=result,c={...lastCfg,seed:d.seed};
 
 const title='三谋演武场 · 模拟战报 · 种子 '+d.seed;
 const markup='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>'+document.querySelector('style').textContent+' button{cursor:default}button[data-act=unit]{pointer-events:none} main{padding:20px 0}details>summary{font-weight:bold;padding:9px} .entry{break-inside:avoid}</style><main class="wrap"><h1>'+title+'</h1><p class="sub">仅供配将研究 · 模型尚未实测校准</p><br>'+score(d)+roster().replace('点击武将查看分战法统计','单场统计')+
 '<section class="card"><h2>双方出战配置</h2>'+c.teams.map((t,s)=>t.map(u=>'<p style="margin-top:10px"><b>'+sideName(s)+' · '+u.name+'　'+u.lvl+' 级 '+(u.front?'前':'后')+'排　'+u.hp+'/'+u.max+' 兵</b><br>'+keys.map((k,j)=>k+' '+u.stats[j]).join('　')+'<br>'+[H[u.name].skill,...u.skills].filter(Boolean).join('、')+'</p>').join('')).join('')+'<p>上限 '+c.rounds+' 回合　'+(d.limited?'连锁限制触发 '+d.limited+' 次':'')+'</p></section>'+
 d.rounds.map(dn=>'<details class="card" '+(dn.r===1?'open':'')+'><summary>'+roundLabel(dn.r)+'　甲 '+fmt(dn.hp[0])+' 兵 / 乙 '+fmt(dn.hp[1])+' 兵</summary>'+roundRecap(dn.r)+d.events.filter(v=>v[0]===dn.r).map(([r,t,a,b,k,l,w])=>'<div class="entry"><span class="flagtype ev'+t+'">'+t+'</span><div>'+labelUnit(a)+(b&&a!==b?' → '+labelUnit(b):'')+'</div><b>'+esc(k)+'</b><div class="eText">'+esc(l)+'</div>'+(w?'<div class="explain">'+esc(w)+'</div>':'')+'</div>').join('')+'</details>').join('')+
 '<details><summary>使用的战法与简化项</summary>'+[...new Set(c.teams.flat().flatMap(u=>[H[u.name].skill,...u.skills]).filter(Boolean))].map(info).join('')+'</details><details><summary>推演规则与资料</summary>'+manual+'</details></main></html>';
 download('三谋模拟战报_'+d.seed+'.html',markup,'text/html')
}
const saveCfg=c=>download('三谋对阵_'+c.seed+'.json',JSON.stringify(c,null,2));
function useConfig(c){config=clone(validate(c));dlg.close();persist();go('home')}
function act(a,v,b){
 if(a.startsWith('am-')){Match.action(a.slice(3),v,b);return}
 switch(a){
 case 'close':dlg.close();break;
 case 'auto':case 'home':case 'help':case 'report':go(a);break;
 case 'swap':config.teams.reverse();persist();home();break;
 case 'reset':useConfig(example());break;
 case 'hero':case 'skill':openPicker(a,v);break;
 case 'filter':filter=v;for(const x of $('filter').children)x.classList.toggle('chosen',x===b);listOptions();break;
 case 'choose':choose(v);break;
 case 'clear':choose('');break;
 case 'edit':editor(v);break;
 case 'recalc':recalc();break;
 case 'settings':settings();break;
 case 'info':modal('战法详情',info(v));break;
 case 'save':syncControls();saveLineup();break;
 case 'library':library();break;
 case 'load':useConfig(recordList[+v].c);break;
 case 'exportCfg':saveCfg(config);break;
 case 'exportSaved':saveCfg(recordList[+v].c);break;
 case 'importCfg':$('upload').click();break;
 case 'removeSave':if(b.textContent!=='确认移除'){b.textContent='确认移除';break}recordList.splice(+v,1);persist();library();break;
 case 'shuffle':config.seed=seedNew();$('seed').value=config.seed;persist();break;
 case 'run':run();break;
 case 'batch':run(true);break;
 case 'unit':unitDetail(v);break;
 case 'reuse':useConfig({...lastCfg,seed:result.seed});break;
 case 'sample':result=simulate(lastCfg,batch.samples[+v][0]);reportR=1;reportWho='';reportType='';reportQuery='';go('report');break;
 case 'reroll':{const n=seedNew();if(JSON.stringify(config.teams)===JSON.stringify(lastCfg.teams)){config.seed=n;persist()}run(false,{...lastCfg,seed:n});break;}
 case 'download':saveReport();break;
 case 'csv':download('三谋连战_'+lastCfg.seed+'.csv','\ufeff随机种子,结果,回合数,甲方剩余兵力,乙方剩余兵力\r\n'+batch.samples.map(row=>row.join(',')).join('\r\n'),'text/csv');break;
 case 'round':reportR=+v;ledger();break;
 case 'next':reportR++;ledger();$('roundNav').scrollIntoView();break;
 case 'top':window.scrollTo({top:0});break;
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)try{act(b.dataset.act,b.dataset.arg,b)}catch(err){console.error(err);toast(err.message)}});
document.addEventListener('change',e=>{
 const t=e.target;if(t.hasAttribute('data-team')&&t.value!==''){config.teams[+t.dataset.team]=lineup(+t.value);persist();home()}
 if(t.id==='seed'||t.id==='rounds'){if(t.validity.valid&&t.value!==''){config[t.id]=+t.value;persist()}else{t.value=config[t.id];toast('数值无效，已恢复原值')}}
});
$('upload').onchange=async e=>{
 let f=e.target.files[0];if(!f)return;
 try{if(f.size>50000)throw Error('配置过大');useConfig(validate(JSON.parse(await f.text())));toast('已载入出战配置')}
 catch(err){modal('配置无法载入','请选择由本工具导出的有效阵容 JSON 文件。')}
 e.target.value=''
};
dlg.addEventListener('click',e=>{if(e.target===dlg){let box=dlg.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dlg.close()}});
document.querySelector('.library').innerHTML=ico('box')+'阵容库';

