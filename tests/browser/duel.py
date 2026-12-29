from pathlib import Path
import os
from playwright.sync_api import sync_playwright
import json,sys,collections
root=Path(__file__).resolve().parents[2]
here=root/'test-results'/'duel'
here.mkdir(parents=True,exist_ok=True)
file=Path(sys.argv[1]) if len(sys.argv)>1 else root/'dist'/'三谋演武场.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel=os.environ.get('BROWSER_CHANNEL', 'msedge') or None,headless=True)
 p=b.new_page(offline=True,viewport={'width':1366,'height':880},accept_downloads=True)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('console',lambda e: errors.append(e.text) if e.type=='error' else None)
 p.set_default_timeout(4000)
 p.goto(file.resolve().as_uri())
 def action(a,v=None,index=0):
  p.locator('[data-act="'+a+'"]'+('' if v is None else '[data-arg="'+v+'"]')).nth(index).click()
 def snap(name):p.screenshot(path=str(here/(name+'.png')))
 def dl(a,fmt):
  with p.expect_download() as x:action(a)
  path=here/('export.'+fmt)
  x.value.save_as(path)
  return path
 print('initial',errors)
 snap('home')
 action('run')
 print('ran',errors);snap('result')
 print(p.locator('.winner').inner_text(),p.locator('.entry').count())

 assert p.locator('.entry').count()>5
 action('unit','A1');assert '受到治疗' in p.locator('#dcontent').inner_text();action('close')
 action('round','-1')
 cnt=p.locator('.entry').count()
 p.locator('#evtype').select_option('伤害')
 p.locator('#who').select_option('A3')
 p.locator('#eq').fill('万人之敌')
 assert p.locator('.entry').count()>0
 p.locator('#roundNav').scroll_into_view_if_needed()
 p.evaluate("document.getElementById('roundNav').scrollIntoView()")
 snap('ledger')
 p.locator('#details').uncheck()
 assert p.locator('.explain').count()==0
 stored=dl('download','html')
 assert '模拟战报' in stored.read_text('utf8')
 export=b.new_page(offline=True,viewport={'width':390,'height':820})
 export.goto(stored.resolve().as_uri())
 assert export.locator('.entry').count()==cnt
 assert export.locator('script').count()==0
 export.close()
 action('home')
 action('hero','0,1')
 assert p.locator('#list .option').count()==116
 action('filter','蜀')
 p.locator('#search').fill('赵云');action('choose','赵云')
 assert '赵云' in p.locator('.fighter').nth(1).inner_text()
 action('skill','0,1,0')
 assert p.locator('#list .option').count()==135
 action('clear');action('skill','0,1,0')
 p.locator('#search').fill('势如破竹')
 assert p.locator('[data-arg="势如破竹"][data-act="choose"]').is_disabled()
 p.locator('#search').fill('锐不可当');action('choose','锐不可当')
 action('edit','0,1')
 p.locator('#lvl').fill('45')
 p.locator('#maxhp').fill('11000');p.locator('#hp').fill('8900');p.locator('#stat0').fill('299')
 p.locator('#front').select_option('1')
 p.locator('#editor button.primary').click()
 assert '8,900' in p.locator('.fighter').nth(1).inner_text()
 p.locator('#seed').fill('2345')
 action('save');p.locator('#label').fill('测试保存');p.locator('#saveForm button').click()
 action('library');saved=dl('exportCfg','json')
 cfg=json.loads(saved.read_text('utf8'))
 assert cfg['seed']==2345 and cfg['teams'][0][1]['stats'][0]==299
 action('close');action('swap')
 action('library');action('load','0');assert '赵云' in p.locator('.fighter').nth(1).inner_text()
 p.reload();assert '赵云' in p.locator('.fighter').nth(1).inner_text()
 action('settings');p.locator('#levelAll').fill('60');p.locator('#all .primary').click()
 assert '60 级' in p.locator('.fighter').first.inner_text()
 action('library');p.locator('#upload').set_input_files(saved)
 p.wait_for_function("()=>document.querySelectorAll('.fighter')[1].innerText.includes('45 级')")
 p.locator('[data-team="0"]').select_option('2')
 p.locator('[data-team="1"]').select_option('4')
 assert '马超' in p.locator('.grid2').inner_text()
 action('batch')
 csv=dl('csv','csv')
 assert len(csv.read_text('utf-8-sig').strip().splitlines())==101
 p.locator('details').first.locator('summary').click();action('sample','2')
 assert '2347' in p.locator('h1 + .sub').inner_text()
 action('reroll');assert '2347' not in p.locator('h1 + .sub').inner_text()
 action('help');action('home')
 for size in [320,360,390,680,768,910,1080,1300]:
  p.set_viewport_size({'width':size,'height':810})
  assert p.evaluate('document.documentElement.scrollWidth')<=size,('home',size,p.evaluate('document.documentElement.scrollWidth'))
  if size==390:
   snap('small')
   action('hero','0,0');snap('choose');action('close')
  action('run')
  assert p.evaluate('document.documentElement.scrollWidth')<=size,('report',size,p.evaluate('document.documentElement.scrollWidth'))
  if size==390:snap('mobileresult')
  action('home')
 print('QA OK. Report rows',cnt, 'errors',errors)
 assert not errors
 b.close()
