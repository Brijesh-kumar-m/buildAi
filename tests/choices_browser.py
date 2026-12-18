"""Two isolated browser profiles, using only a disposable demo server."""
import os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.environ['URL']
out=Path(os.environ.get('BUILD_ARTIFACTS') or tempfile.mkdtemp())
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--enable-unsafe-swiftshader"])
 errors=[]
 def page(w):
  q=b.new_page(viewport={"width":w,"height":915})
  q.on("pageerror",lambda e:errors.append(str(e)))
  q.on("dialog",lambda d:d.accept())
  q.on("response",lambda r:print('request error',r.url.split('/api/')[-1].split('/')[0],r.status) if r.status>=400 else None)
  q.set_default_timeout(16000)
  return q
 p,c=page(1400),page(390)
 def click(q,label):q.get_by_role("button",name=label,exact=True).first.click()
 def snap(q,name):
  q.wait_for_timeout(260)
  q.screenshot(path=str(out/(name+".png")))
  assert q.evaluate("document.body.scrollWidth<=innerWidth")
 try:
  p.goto(url+"/#plan")
  p.locator(".labTrigger").click()
  n=p.locator(".choiceTile").count()
  print("choices",n)
  assert n==2
  p.locator(".labTrigger").scroll_into_view_if_needed()
  snap(p,"compare-owner")
  p.locator(".saveChoices").click()
  p.locator(".planLab .manageHome").click()
  assert p.locator(".pickOptions select").input_value()
  click(p,"लॉगिन लिंक बनाएँ")
  link=p.get_by_label("लॉगिन लिंक",exact=True).input_value()
  p.locator("dialog .modalhead button").click()
  c.goto(link)
  for key in ["password","repeat"]:c.locator("[name="+key+"]").fill("Demo-password")
  click(c,"पासवर्ड बनाएँ")
  expect(c.locator(".choiceTile")).to_have_count(n)
  c.locator('.choiceTop select').select_option("bed")
  click(c,"विकल्प देखें B")
  target=c.locator("[data-drawing]").get_attribute("data-drawing")
  snap(c,"compare-client")
  click(c,"3D")
  c.locator(".mFrame canvas").wait_for()
  click(c,"विकल्प देखें A")
  assert target!=c.locator("[data-drawing]").get_attribute("data-drawing")
  click(c,"विकल्प देखें B")
  c.locator(".mFrame canvas").wait_for()
  click(c,"2D")
  c.locator(".clientPlan svg").wait_for()
  click(c,"2×")
  expect(c.locator(".cadZoom button").nth(1)).to_have_attribute("aria-pressed","true")
  assert c.locator(".cadViewport").evaluate("e=>e.scrollWidth>e.clientWidth*1.8")
  click(c,"1×")
  click(c,"नक्शा मंज़ूर")
  c.get_by_text("नक्शा मंज़ूर किया",exact=False).wait_for()
  click(c,"विकल्प देखें A")
  expect(c.get_by_role("button",name="नक्शा मंज़ूर",exact=True)).to_have_count(0)
  c.reload()
  expect(c.locator("[data-drawing]")).to_have_attribute("data-drawing",target)
  p.bring_to_front()
  expect(p.locator(".chosenPlan")).to_have_attribute("data-choice",target,timeout=22000)
  expect(p.locator(".chosenPlan")).to_have_attribute("data-current","true")
  snap(p,"done-2d")
  p.goto(url+"/#3d")
  p.locator(".modelGrid canvas").wait_for()
  expect(p.locator(".chosenPlan")).to_have_attribute("data-choice",target)
  expect(p.locator(".chosenPlan")).to_have_attribute("data-current","true")
  snap(p,"done-3d")
  p.reload()
  expect(p.locator(".chosenPlan")).to_have_attribute("data-choice",target,timeout=18000)
  assert not errors,errors
  print('OK customer compared, switched 3D, approved B, both views follow, refresh persisted')
 except Exception:
  print(errors)
  for q,label in [(p,"owner"),(c,"client")]:
   print(q.locator("body").inner_text()[-410:])
   if not q.locator("dialog").count():q.screenshot(path=str(out/(label+"Failed.png")))
  raise
 finally:b.close()
