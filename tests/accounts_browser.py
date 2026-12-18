"""Run against an isolated demo instance. This test never sends messages."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import io, os, subprocess, tempfile, zipfile
from urllib.parse import unquote
base=os.environ.get("URL","http://localhost:3000")
out=Path(os.environ.get("BUILD_ARTIFACTS") or tempfile.mkdtemp())
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':375,'height':840})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.set_default_timeout(45000)
 def click(s):p.get_by_role('button',name=s,exact=True).first.click()
 def snap(name):
  p.wait_for_timeout(200)
  p.screenshot(path=out/(name+".png"))
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
 def pdf(selector,name):
  with p.expect_download() as result:p.locator(selector).click()
  path=out/(name+'.pdf')
  result.value.save_as(path)
  return ' '.join(subprocess.check_output(['pdftotext',str(path),'-']).decode().split())
 try:
  p.goto(base+'/#site')
  p.locator('.lang').first.click();click('English');click('Orders')
  p.locator(".delivery [name=name]").fill('SecretVendor')
  p.get_by_label("Quantity",exact=True).fill("10")
  p.get_by_label("Unit rate ₹",exact=True).fill("365")
  click('Save order')
  card=p.locator('.orderCard').first
  card.locator('[name=delivered]').fill('4')
  card.locator('[name=paidNow]').fill('500')
  card.locator('[name=reference]').fill('PRIVATE123')
  snap('order-partial')
  click('Receive stock')
  expect(card.locator('.receiptTrack')).to_contain_text('Remaining 6')
  click('Accounts')
  due=p.locator('.supplierDue').first
  expect(due).to_contain_text('960')
  due.locator('[name=payment]').fill('360')
  due.locator('[name=reference]').fill('PRIVATE987')
  click('Record supplier payment')
  expect(due).to_contain_text('600')
  snap('vendor')
  p.locator('.profitSheet [name=remaining]').fill('18000')
  click('Save estimate')
  expect(p.locator('.profitResult')).to_be_visible()
  snap('profit')
  internal=pdf('.bookAccounts a[download]','internal')
  assert 'SecretVendor' in internal and 'profit' in internal, internal[:750]
  p.goto(base+'/#overview')
  p.locator('.shareUpdate summary').click()
  phone=p.locator('.shareUpdate input[type=tel]')
  phone.fill('123')
  expect(p.locator('.waButton')).to_have_count(0)
  phone.fill('9876543201')
  a=p.locator('.shareUpdate a.waButton')
  assert '% complete' in unquote(a.get_attribute('href'))
  click('Payment reminder')
  msg=unquote(a.get_attribute('href'))
  assert msg.startswith('https://wa.me/919876543201?text=') and 'Contract balance' in msg
  snap('whatsapp')
  statement=pdf('.shareUpdate a[download]','client')
  assert 'Client statement' in statement and 'Contract balance' in statement, statement[:430]
  for secret in ['SecretVendor','PRIVATE','profit','Supplier balance','Wages due']:
   assert secret not in statement+msg
  z=zipfile.ZipFile(io.BytesIO(p.request.get(base+'/api/export').body()))
  assert z.testzip()==None and b'PRIVATE987' in z.read('supplier-payments.csv')
  assert b'"600"' in z.read('supplier-bills.csv')
  p.goto(base+'/#site');click("Orders")
  card.locator('[name=paidNow]').fill('0');click('Receive stock')
  expect(card.locator('.receiptTrack')).to_contain_text('Remaining 0')
  click("Accounts")
  expect(p.locator('.supplierDue')).to_have_count(2)
  expect(p.locator('.profitResult')).to_be_visible()
  assert not errors,errors
  print('PASS: partial delivery, credit, payment, forecast, CSV, private PDF, customer PDF and WhatsApp draft')
 except:
  print(p.locator('body').inner_text()[-780:],errors);snap('account-error');raise
 finally:b.close()
