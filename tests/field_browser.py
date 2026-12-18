"""Disposable demo only. Fake microphone results to test parsing, review and offline retries."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,tempfile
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
  click("पैसे मिले")
  talk("पाँच हजार रुपये मिले","dialog")
  assert p.locator('dialog input[type=number]').first.input_value()=="5000"
  p.locator("dialog .modalhead button").click()
  assert base["totals"]==state()["totals"]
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
  click("हाज़िरी",".fieldModes")
  talk("रमेश आधी दिहाड़ी",".fieldPad")
  expect(p.locator(".oneWorker [aria-pressed=true]")).to_contain_text("आधा")
  snap("voice-roll")
  click("फ़ोन पर सेव करें",".fieldPad")
  expect(p.locator(".fieldSync")).to_contain_text("1 एंट्री")
  click("मटेरियल",".fieldModes")
  talk("सीमेंट १० बोरी खरीदी रेट ३६५",".fieldPad")
  expect(p.locator("[name=stockQty]")).to_have_value("10")
  expect(p.locator("[name=stockRate]")).to_have_value("365")
  snap("voice-stock")
  click("फ़ोन पर सेव करें",".fieldPad")
  expect(p.locator(".fieldSync")).to_contain_text("2 एंट्री")
  talk("सीमेंट पाँच बोरी इस्तेमाल",".fieldPad")
  click("फ़ोन पर सेव करें",".fieldPad")
  expect(p.locator(".fieldSync")).to_contain_text("3 एंट्री")
  p.reload()
  p.locator("[name=code]").fill("582034")
  click("डायरी खोलें")
  expect(p.locator(".fieldSync")).to_contain_text("3 एंट्री")
  p.locator(".waitingList summary").click()
  snap("voice-queue")
  ctx.set_offline(False)
  expect(p.locator(".fieldSync")).to_contain_text("साइट डायरी में सेव हो गया",timeout=40000)
  after=state()
  assert after["totals"]["spent"]==base["totals"]["spent"]+3650
  assert after["totals"]["stock"][0]["left"]==base["totals"]["stock"][0]["left"]+5
  assert len(after["rows"])==len(base["rows"])+3
  assert any(x["kind"]=="attendance" and x["status"]=="Half day" for x in after["rows"])
  print("PASS: speech drafts, offline PIN, attendance, purchase, use, reconnect and totals")
  p.goto(url+"/")
  p.locator(".dailyGrid").wait_for()
  click("सामान आया या लगा")
  talk("सीमेंट दो बोरी इस्तेमाल","dialog")
  ctx.set_offline(True)
  click("फ़ोन पर सेव करें","dialog")
  expect(p.locator(".fieldNotice")).to_contain_text("फ़ोन पर सेव")
  ctx.set_offline(False)
  expect(p.locator(".fieldNotice")).to_have_count(0,timeout=30000)
  assert state()["totals"]["stock"][0]["left"]==base["totals"]["stock"][0]["left"]+3
  assert not errors,errors
  print("PASS: network lost in dashboard form, replay after reconnection")
 except Exception:
  print(p.locator("body").inner_text()[-570:],errors)
  p.screenshot(path=str(out/"field-failure.png"))
  raise
 finally:b.close()
