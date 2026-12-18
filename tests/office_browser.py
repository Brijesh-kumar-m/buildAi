"""Account summary, schedule, template, OCR and PDF. Run against disposable demo."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,re,subprocess,tempfile
base=os.environ.get("URL","http://localhost:3000")
out=Path(os.environ.get("BUILD_ARTIFACTS") or tempfile.mkdtemp())
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':375,'height':840})
 p.set_default_timeout(30000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 def click(s):p.get_by_role('button',name=s,exact=True).first.click()
 def field(s):return p.get_by_label(re.compile('^'+re.escape(s))).first
 def snap(name):
  p.wait_for_timeout(220)
  p.screenshot(path=out/(name+".png"))
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
 try:
  p.goto(base)
  p.locator('.businessMoney > summary').click()
  snap('hindi-summary')
  click("हिंदी");click("English")
  p.goto(base+'/#expenses')
  click("Add expense")
  receipt=out/'sample.png'
  p.set_viewport_size({'width':900,'height':700})
  p.evaluate("""() => {const c=document.createElement('canvas');c.width=800;c.height=340;c.id='sampleReceipt';c.style='position:fixed;left:0;top:0;z-index:50000';document.querySelector("dialog").append(c);const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,800,340);x.fillStyle='black';x.font='42px Arial';['Invoice No: 4523','Date: 02/08/2025','Grand Total: 1250.50'].forEach((s,i)=>x.fillText(s,50,80+i*84))}""")
  p.locator('#sampleReceipt').screenshot(path=receipt)
  p.locator('#sampleReceipt').evaluate('e=>e.remove()')
  p.set_viewport_size({'width':375,'height':840})
  def scan():
   p.locator('dialog input[type=file]').set_input_files(str(receipt))
   with p.expect_response('**/api/scan') as res:click('Read bill photo')
   r=res.value.json();print('OCR',r)
   assert r['amount']==1250.5 and r['date']=='2025-08-02' and r['reference']=='4523'
  scan()
  expect(field('Amount')).to_have_value('')
  click('Fill in for review')
  expect(field('Amount')).to_have_value('1250.5')
  expect(field('Date')).to_have_value('2025-08-02')
  snap('bill')
  p.locator('dialog').get_by_role('button',name='Save',exact=True).click()
  expect(p.locator('dialog')).to_have_count(0)
  click("Add expense");scan()
  expect(p.locator('.scanBill [role=alert]')).to_contain_text('already recorded')
  p.keyboard.press('Escape')
  p.goto(base+'/#site');click('Quality')
  with p.expect_download() as file:p.locator('a[href*="handover=1"]').click()
  text=' '.join(subprocess.check_output(['pdftotext',file.value.path(),'-']).decode().split())
  assert 'Handover checklist' in text and 'Contract value' not in text
  click('Schedule')
  expect(p.locator('.timeAdvice')).to_contain_text('Possible finish')
  snap('timing')
  p.goto(base+'/');click('New project')
  field('Client name').fill('Demo Client');click('Continue')
  field('Project name').fill('House For QA');click('Continue')
  field('Width').fill('30');field('Length').fill('50');click('Continue');click('Continue');click('Continue');click('Create project')
  p.locator('.tabs').wait_for()
  p.goto(base+'/#site');click('Schedule')
  p.locator('details.template summary').click()
  p.locator('.template select').select_option(index=1)
  p.locator('[name=firstDay]').fill('2024-01-01')
  click('Copy lists')
  p.locator('.timeAdvice details summary').click()
  snap('shift')
  click('Save new dates')
  expect(p.locator('.timeAdvice details')).to_have_count(0)
  expect(p.locator('.timeLine')).to_have_count(2)
  assert not errors,errors
  print('PASS: Hindi summary, OCR, duplicate, handover PDF, dates and reuse')
 except:
  print(p.locator('body').inner_text()[-830:],errors);snap('office-error');raise
 finally:b.close()
