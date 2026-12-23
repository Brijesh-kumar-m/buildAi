"""Disposable demo only. Offline money, supplier lookup, stock move, Hindi scan."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,tempfile,base64
url=os.environ["URL"]
out=Path(os.environ.get("BUILD_ARTIFACTS",tempfile.mkdtemp()))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
 ctx=b.new_context(viewport={"width":370,"height":845})
 ctx.add_init_script("""window.SpeechRecognition=class { start(){this.onresult({results:[[{transcript:window.fakeText}]]});this.onend()} abort(){} }""")
 errors=[]
 def new():
  p=ctx.new_page()
  p.on("dialog",lambda d:d.accept())
  p.on("pageerror",lambda e:errors.append(str(e)))
  p.set_default_timeout(40000)
  return p
 p=new()
 def click(text,root="body"):p.locator(root).get_by_role("button",name=text,exact=True).first.click()
 def talk(s,scope):
  p.evaluate("s=>window.fakeText=s",s)
  click("बोलकर भरें",scope)
  expect(p.locator(scope+" .voiceEntry p")).to_contain_text("जानकारी जाँचें")
 def state():return ctx.request.get(url+"/api/state").json()["state"]["projects"][0]
 def snap(name):
  p.screenshot(path=str(out/(name+".png")),full_page=True)
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
 try:
  p.goto(url+"/")
  p.locator(".dailyGrid").wait_for()
  base=state()
  png=p.evaluate("""async font=>{
 const family=await new FontFace('BillHindi','url(data:font/ttf;base64,'+font+')').load();document.fonts.add(family);
 const c=document.createElement('canvas');c.width=1050;c.height=420;
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='52px BillHindi,Arial';
 ['बिल संख्या : 4523','दिनांक : 02/08/2025','कुल राशि : 1250.50'].forEach((t,i)=>g.fillText(t,60,108+120*i));
 return c.toDataURL().split(',')[1]}""",base64.b64encode((Path(__file__).resolve().parents[1]/'fonts/NotoSansDevanagari-Regular.ttf').read_bytes()).decode())
  upload={"name":"bill.png","mimeType":"image/png","buffer":base64.b64decode(png)}
  click("डायरी लिखें")
  talk("आज प्लास्टर हुआ",".diaryForm")
  expect(p.locator(".diaryForm [name=name]")).to_have_value("आज प्लास्टर हुआ")
  p.locator(".diarySetup summary").click()
  for key in ("pin","repeat"):p.locator("[name="+key+"]").fill("582034")
  click("PIN सेट करें")
  link=p.locator(".diarySetup a")
  link.wait_for(timeout=65000)
  address=url+link.get_attribute("href")
  ctx.set_offline(True)
  p.close()
  p=new()
  p.goto(address)
  p.locator("[name=code]").fill("582034")
  click("डायरी खोलें")
  click("हिसाब",".fieldModes")
  for i,(label,amount) in enumerate([("खर्च","500"),("पैसे मिले","1700"),("बिल बनाया","3000")],1):
   click(label,".pocket")
   p.locator(".pocket [name=amount]").fill(amount)
   if i==1:p.locator(".pocket [name=receipt]").set_input_files(upload)
   if i==2:
    p.locator(".pocket [name=method]").select_option("UPI")
    p.locator(".pocket [name=reference]").fill("TEST-218")
   if i==3:p.locator(".pocket [name=name]").fill("छत")
   click("फ़ोन पर सेव करें",".pocket")
   expect(p.locator(".fieldSync")).to_contain_text(str(i)+" एंट्री")
  snap("money-offline")
  p.reload()
  p.locator("[name=code]").fill("582034")
  click("डायरी खोलें")
  expect(p.locator(".fieldSync")).to_contain_text("3 एंट्री")
  ctx.set_offline(False)
  expect(p.locator(".fieldSync")).to_contain_text("साइट डायरी में सेव हो गया",timeout=40000)
  after=state()
  assert after["totals"]["spent"]==base["totals"]["spent"]+500
  assert after["totals"]["received"]==base["totals"]["received"]+1700
  assert len(after["rows"])==len(base["rows"])+3
  assert any(r["kind"]=="expense" and r.get("file") and r["amount"]==500 for r in after["rows"])
  assert any(r["kind"]=="invoice" and r["name"]=="छत" for r in after["rows"])
  print("PASS offline expense with file, UPI, invoice, PIN reload, sync totals")
  p.goto(url+"/#materials")
  transfer=p.locator("details.transferBox").filter(has=p.locator("select[name=target]"))
  transfer.locator("summary").click()
  target=transfer.locator("select[name=target]")
  target.select_option(index=1)
  transfer.locator("[name=quantity]").fill("2")
  transfer.locator("[name=own]").check()
  transfer.get_by_role("button",name="सामान भेजें",exact=True).click()
  transfer.get_by_role("status").wait_for()
  assert state()["totals"]["stock"][0]["left"]==base["totals"]["stock"][0]["left"]-2
  snap("transfer")
  print("PASS stock transfer")
  p.goto(url+"/")
  p.locator(".businessMoney > summary").click()
  p.locator(".supplierBook > summary").click()
  p.locator(".vendorGroup > summary").first.click()
  assert p.locator(".vendorGroup article").count()>1
  snap("supplier")
  p.locator(".supplierBook [type=checkbox]").check()
  expect(p.locator(".vendorGroup")).to_have_count(0)
  print("PASS supplier ledger and dues filter")
  click("खर्च लिखें")
  p.locator('dialog input[type=file]').first.set_input_files(upload)
  p.locator(".scanBill select").select_option("hin")
  with p.expect_response('**/api/scan',timeout=65000) as resp:click("बिल की फ़ोटो पढ़ें",".scanBill")
  result=resp.value.json()
  print("OCR",result)
  assert result.get("amount") in (None,1250.5) and (result.get("amount") or result.get("reviewAmount"))
  if result.get("reviewAmount"):expect(p.locator(".scanBill")).to_contain_text("बिल देखकर रकम खुद भरें")
  snap("scan")
  assert not errors,errors
  print("PASS Hindi printed bill safety")
  click("जाँचने के लिए भरें",".scanBill")
  amount=p.locator("dialog input[type=number]").first
  if result.get("reviewAmount"):assert amount.input_value() in ("","0")
  amount.fill("1250.50")
  ctx.set_offline(True)
  click("फ़ोन पर सेव करें","dialog")
  expect(p.locator(".fieldNotice")).to_contain_text("फ़ोन पर सेव")
  ctx.set_offline(False)
  expect(p.locator(".fieldNotice")).to_have_count(0,timeout=30000)
  assert state()["totals"]["spent"]==after["totals"]["spent"]+1250.5
  assert not errors,errors
  print("PASS expense with photo saved when network lost in dashboard")
 except Exception:
  print(p.locator("body").inner_text()[-560:],errors)
  p.screenshot(path=str(out/"siteplus-failure.png"))
  raise
 finally:b.close()
