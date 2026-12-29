from pathlib import Path
import os
from playwright.sync_api import sync_playwright
import json,sys,csv,io,time
root=Path(__file__).resolve().parents[2]
here=root/'test-results'/'auto'
here.mkdir(parents=True,exist_ok=True)
file=Path(sys.argv[1]) if len(sys.argv)>1 else root/'dist'/'三谋演武场.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel=os.environ.get('BROWSER_CHANNEL', 'msedge') or None,headless=True)
 p=b.new_page(offline=True,viewport={'width':1366,'height':900},accept_downloads=True)
 errors=[];workers=[]
 p.on('worker',lambda w:workers.append(w))
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e: errors.append(e.text) if e.type=='error' else None)
 p.set_default_timeout(4000)
 p.goto(file.resolve().as_uri())
 def act(a,v=None,idx=0):
  p.locator('[data-act="'+a+'"]'+('' if v is None else '[data-arg="'+v+'"]')).nth(idx).click()
 def loc(t):return p.locator(t)
 def snap(name):p.screenshot(path=str(here/(name+'.png')))
 def dl(a,fmt):
  with p.expect_download() as d:act(a)
  path=here/('test-'+a+'.'+fmt)
  d.value.save_as(path)
  return path
 def waitRank():
  loc('.am-result').first.wait_for(timeout=120000)
  print('Ranked',loc('.am-result').count(),loc('.am-result').first.inner_text()[:155], 'workers',len(workers), 'errors',errors)
 def sizeCheck(tag):
  for w in [320,375,390,560,768,909,1024,1280]:
   p.set_viewport_size({'width':w,'height':880})
   assert p.evaluate('document.documentElement.scrollWidth')<=w,(tag,w,p.evaluate('document.documentElement.scrollWidth'))
   if tag=='pool':
    assert loc('.am-opponent > .oprow').count()==3
    assert all(row.evaluate('x=>x.scrollWidth<=x.clientWidth+1') for row in loc('.oprow').all()),w
   if w==390:snap(tag+'-mobile')
  p.set_viewport_size({'width':1366,'height':900})
 print('ready',errors)
 act('auto')
 assert loc('#inventory .am-item').count()==116 and loc('.am-go').is_disabled()
 act('am-samplePool')
 act('am-pin','刘备')
 act('am-filter','蜀')
 assert loc('#countH').inner_text()=='9 / 116'
 sizeCheck('pool')
 p.wait_for_timeout(500);snap('pool')
 act('am-sheet','skills')
 assert loc('#inventory .am-item').count()==135
 loc('#poolSearch').fill('横扫千军'); loc('[data-own="横扫千军"]').check()
 assert loc('[data-own="横扫千军"]').is_checked()
 act('am-sheet','heroes')
 loc('[data-team="1"]').select_option('2')
 act('edit','1,1');loc('#stat1').fill('320');loc('#editor .primary').click()
 assert p.evaluate("config.teams[1][1].stats[1]") == 320
 act('hero','1,1');loc('#search').fill('郭嘉');act('choose','郭嘉')
 act('skill','1,1,0');loc('#search').fill('五雷轰顶');act('choose','五雷轰顶')
 enemy=p.evaluate('JSON.stringify(config.teams[1])')
 loc('#m-mode').select_option('quick')
 act('am-start');waitRank()
 assert p.evaluate('JSON.stringify(config.teams[1])')==enemy
 assert all('刘备' in s for s in loc('.am-result').all_inner_texts())
 sizeCheck('board');snap('board')
 resultFile=dl('am-csv','csv')
 data=list(csv.reader(io.StringIO(resultFile.read_text(encoding='utf-8-sig'))))
 assert len(data)==11 and len(data[0])==len(data[-1])==82
 for row in data[1:]:
  assert int(row[2])+int(row[3])+int(row[4])==int(row[5])==50
  assert '五雷轰顶' in row[46:]
 top=loc('.am-result').first.inner_text()
 act('am-inspect','0')
 loc('#which').fill('2');loc('#replayForm button').click()
 assert '37002' in loc('h1 + .sub').inner_text() and loc('.entry').count()>0
 act('am-return')
 assert top==loc('.am-result').first.inner_text()
 act('am-saveOne','0');act('am-use','0')
 assert p.evaluate('JSON.stringify(config.teams[1])')==enemy
 assert p.evaluate("config.teams[0].map(u=>u.name)")==[data[1][j] for j in (10,22,34)]
 act('auto');act('am-unique')
 assert loc('.am-result').count()<=10
 act('am-repeat');waitRank()
 act('am-back');act('am-manage')
 saved=dl('am-export','json')
 act('am-wipe');act('am-wipe');assert loc('.am-go').is_disabled()
 act('am-manage');loc('#poolfile').set_input_files(saved);p.wait_for_function("document.querySelector('#countH').innerText.startsWith('9 /')")
 p.reload();act('auto')
 assert loc('#countH').inner_text()=='9 / 116'
 loc('#m-mode').select_option('deep');act('am-start');act('am-stop')
 assert loc('.am-go').is_visible()
 act('am-manage');act('am-wipe');act('am-wipe')
 act('am-manage');loc('#pastePool').fill('关羽、张飞  赵云、姜维，临阵突袭、胜敌益强');act('am-paste')
 assert loc('#countH').inner_text()=='4 / 116'
 act('am-sheet','skills');loc('#mineOnly').check();assert loc('.am-item').count()==2
 act('am-delMany');assert loc('.am-item').count()==0
 act('am-sheet','heroes');act('am-pin','关羽');act('am-pin','张飞');act('am-pin','赵云')
 loc('#m-mode').select_option('quick');loc('#m-front').select_option('1');act('am-start');waitRank()
 assert loc('.am-result').count()==3
 assert not errors and len(workers)>0,errors
 b.close()
 print('Offline automatic matching QA passed.')
