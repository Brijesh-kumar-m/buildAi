from playwright.sync_api import sync_playwright,expect
import re,os,time,traceback,sys,tempfile,zipfile,json
from pathlib import Path
folder=Path(os.environ.get("BUILD_ARTIFACTS") or tempfile.mkdtemp())
print("Artifacts",folder)

base=os.environ.get("URL","http://localhost:3000")
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.set_default_timeout(45000)
 errors=[]
 p.on('pageerror',lambda x: errors.append(str(x)))
 p.on('console',lambda x: print(x.type,x.text[:250]) if x.type in ['warning','error'] else None)
 p.on('dialog',lambda d: d.accept())
 p.on('response',lambda r: print('API ERR',r.status,r.url,r.text()[:100]) if r.status>=400 else None)
 p.goto(base,timeout=90000)
 def shot(name):p.screenshot(path=str(folder / (name+'.png')))
 def btn(name,where=None):
  (where or p).get_by_role("button",name=name,exact=True).first.click()
 # Closed stock panels can contain a matching label and upload input.
 def field(name):
  return p.get_by_label(re.compile('^'+re.escape(name))).filter(visible=True)
 def upload(file):
  p.locator('dialog[open] input[type=file]').set_input_files(file)
 def put(name,s):field(name).fill(str(s))
 def cont():btn("Continue")
 def save():
  btn('Save',p.locator("dialog"))
  expect(p.locator("dialog")).to_have_count(0,timeout=22000)
 def tab(name):
  btn(name,p.locator('.tabs'))
  p.wait_for_timeout(100)
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
 def state():return p.evaluate('async()=> (await (await fetch("/api/state")).json()).state')
 try:
  p.locator("main").wait_for(timeout=45000)
  btn("हिंदी");btn('English')
  btn("My account");btn("Create account")
  email='flow'+str(time.time_ns())+'@example.test'
  put("Your name","Ravi Singh");put("Business name","जय कंस्ट्रक्शन");put("Email",email);put("Password","test-example-56")
  btn('Create account',p.locator('dialog'))
  btn('Done')
  assert not state()['user']['demo']
  btn('New project');put('Client name','राम कुमार');put('Phone','9812345678');cont()
  put('Project name','शर्मा निवास');put('Locality','जयपुर');cont()
  put('Width',20);put('Length',50);field('Road side').select_option("North")
  shot("plot")
  p.keyboard.press("Escape");p.reload(timeout=60000);p.locator("main").wait_for()
  btn('New project');expect(field('Width')).to_have_value('20')
  cont();put('Total floors',2);btn('Parking');cont();put('Estimated budget',2200000);put('Agreed contract',2500000);cont()
  btn('Create project')
  p.locator('.tabs').wait_for();shot('overview')
  print('PROJECT CREATED',p.url,flush=True)
  tab("Estimate & BOQ");btn("Add item");put('Item description','सीमेंट और ईंट');put('Quantity',50);put('Unit','bags');put('Rate (',365);save()
  btn("Tax & discount");put("Tax (",18);put("Discount",250);save()
  assert state()['projects'][0]['totals']['estimate']==21240
  with p.expect_download() as down:p.get_by_text('BOQ PDF').click()
  down.value.save_as(str(folder / 'boq.pdf'))
  shot('estimate')
  tab("Materials");btn("New material");put("Name","Cement");put("Unit","bags");put("Low stock",20);save()
  btn("Stock entry");put("Quantity",50);put("Rate (",365);save()
  btn("Stock entry");field('Movement').select_option('Consumption');put('Quantity',15);save()
  shot("materials")
  tab("Labour");btn("Add worker");put("Name","Ramesh");put("Rate (",800);save()
  btn("Attendance");btn("Half day");save()
  btn("Pay");put("Amount",300);save()
  shot("labour")
  tab("Expenses");btn("Add expense");put("Amount",2000);put("Paid to","Ravi")
  upload(str(folder / 'boq.pdf'))
  save()
  tab("Payments");btn("Record receipt");put("Amount",500000);put("Reference","1001");save()
  print('LEDGER VERIFIED',flush=True)
  tab("Tasks");btn("Add task");put("Task name","Flooring");save();btn("Toggle Flooring")
  expect(p.locator(".checked")).to_have_count(1)
  tab("Progress");btn("Update progress");put("Overall progress",20);put("Notes","बीस प्रतिशत काम पूरा हुआ")
  upload('public/verma.jpg')
  save();shot("progress")
  tab("Documents");btn("Upload");upload(str(folder / "boq.pdf"));save()
  p.reload(timeout=60000);p.locator('.tabs').wait_for()
  result=state()['projects'][0];print('RELOAD',result['totals'],flush=True)
  assert result['totals']['stock'][0]['left']==35
  assert result['totals']['spent']==20550
  assert result['totals']['pending']==2000000
  assert result['totals']['progress']==20
  assert len([x for x in result['rows'] if x.get('file')])==3
  shot('documents')
  btn("BuildAI",p.locator('footer'))
  p.get_by_placeholder("Ask about this project…").fill("Kitna cement remaining hai?")
  btn("Send")
  expect(p.locator(".chat")).to_contain_text('35 bags')
  shot("chat")
  p.keyboard.press('Escape')
  p.set_viewport_size({'width':1340,'height':900})
  btn("Overview",p.locator('.tabs'))
  with p.expect_download() as down:p.get_by_text('Project PDF',exact=True).click()
  down.value.save_as(str(folder / 'report.pdf'))
  btn('Project options');btn('Archive');p.locator('.tools').wait_for()
  btn("Archived",p.locator('.tools'));btn("Options शर्मा निवास");btn("Restore")
  expect(p.locator('dialog')).to_have_count(0)
  btn("My account")
  with p.expect_download() as down:p.get_by_text("Download records & files (ZIP)",exact=True).click()
  down.value.save_as(folder / 'export.zip')
  with zipfile.ZipFile(folder / 'export.zip') as archive:
   assert archive.testzip() is None
   assert len(json.loads(archive.read('files.json')))==3
   assert len(json.loads(archive.read('workspace.json'))['projects'])==1
  btn("Sign out")
  put('Email',email);put('Password','test-example-56');btn("Sign in")
  p.locator('main').wait_for()
  assert len(state()['projects'])==1 and not state()['projects'][0]['archived']
  shot("mydashboard")
  assert not errors,errors
  print('FULL FLOW PASSED')
 except Exception:
  shot('error');print(p.locator('body').inner_text()[-1200:]);traceback.print_exc()
  sys.exit(1)
 finally:b.close()
