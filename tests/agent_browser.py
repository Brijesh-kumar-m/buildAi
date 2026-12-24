"""BuildAI assistant. Only run on a local, disposable demo server."""
import os, tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

base=os.environ["URL"]
assert urlparse(base).hostname in ("127.0.0.1","localhost")
out=Path(os.environ.get("BUILD_ARTIFACTS") or tempfile.mkdtemp())
with sync_playwright() as w:
 b=w.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--enable-unsafe-swiftshader"])
 p=b.new_page(viewport={"width":390,"height":844},has_touch=True)
 p.set_default_timeout(35000)
 errs=[]
 p.on("pageerror",lambda e:errs.append(str(e)))
 p.on("dialog",lambda d:d.accept())
 def snap(name):
  p.evaluate("document.fonts.ready")
  p.screenshot(path=str(out/(name+".png")))
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && Array.from(document.querySelectorAll('dialog,.ag,.agFeed')).every(el=>el.scrollWidth<=el.clientWidth+1)"),name
 def state():return p.request.get(base+"/api/state").json()["state"]
 def click(name):p.locator("dialog").get_by_role("button",name=name,exact=True).click()
 def send(q):
  p.locator(".ag textarea").fill(q)
  click("पूछें")
 try:
  assert p.request.get(base+"/api/state").json()["demo"]
  p.goto(base)
  p.locator('footer').get_by_role('button',name="BuildAI").click()
  p.locator(".agWelcome").wait_for()
  original=state()
  for width,height in ((320,640),(390,844),(1366,900)):
   p.set_viewport_size({"width":width,"height":height})
   snap("agent"+str(width))
  send("सभी साइटों का हिसाब")
  expect(p.locator(".agReply").last).to_contain_text("Sharma Residence")
  send("500 खर्च और 2000 मिले")
  expect(p.locator(".agConfirm input")).to_have_count(2)
  expect(p.locator(".agConfirm .primary")).to_be_disabled()
  click("बदलें या रद्द करें")
  assert state()["version"]==original["version"]
  send("काम छत की जाँच और डायरी ईंटें आईं")
  for i in range(2):p.locator(".agConfirm input").nth(i).check()
  click("मंज़ूरी देकर सेव करें")
  expect(p.locator(".agReply").last).to_contain_text("2 एंट्री")
  assert state()["version"]==original["version"]+1
  print("PASS multi-site summary, cancel and confirmed entries")
  click("नई चैट")
  p.locator(".agStarters button").nth(1).click()
  expect(p.locator(".agBar select")).to_have_value("")
  expect(p.locator(".agOptions button")).to_have_count(2)
  send("नया प्रोजेक्ट ३० बाई ५० का २ बेडरूम वाला नक्शा बनाओ")
  expect(p.locator(".agPlanHead")).to_contain_text("30 × 50")
  send("इसमें एक मंज़िल और जोड़ो")
  expect(p.locator(".agPlanHead")).to_contain_text("2 मंज़िल")
  p.locator(".agOptions button").last.click()
  p.locator(".agPlan select").select_option("1")
  expect(p.locator(".agPaper svg.floorSvg")).to_have_attribute("data-level","1")
  snap("planDesktop")
  p.set_viewport_size({"width":375,"height":812})
  snap("planPhone")
  click("3D")
  p.locator(".agModel canvas").wait_for()
  p.wait_for_function("document.querySelector('.agModel canvas')?.width>300")
  snap("three")
  click("2D")
  click("इस नक्शे से नया प्रोजेक्ट बनाएँ")
  p.locator(".agConfirm [name=name]").fill("Agent sample")
  p.locator(".agConfirm [name=customer]").fill("Customer QA")
  p.locator(".agConfirm input[type=checkbox]").check()
  assert len(state()["projects"])==len(original["projects"])
  snap("approval")
  click("मंज़ूरी देकर सेव करें")
  p.locator("dialog").wait_for(state="detached")
  p.locator(".workbench").wait_for()
  saved=next(x for x in state()["projects"] if x["name"]=="Agent sample")
  assert len([r for r in saved["rows"] if r["kind"]=="task"])==10
  plans=[r for r in saved["rows"] if r["kind"]=="plan"]
  assert len(plans)==1 and not plans[0]["locked"] and plans[0]["model"]["brief"]["floors"]==2
  p.locator("footer").get_by_role("button",name="BuildAI").click()
  click("पुरानी बातचीत")
  expect(p.locator(".agHistory")).to_contain_text("सभी साइटों का हिसाब")
  assert not errs,errs
  print("PASS random design, follow-up, floor, A/B, 3D, project, plan, schedule and session history")
 except:
  print(errs,p.locator('body').inner_text()[-750:])
  p.screenshot(path=str(out/'error.png'))
  raise
 finally:b.close()
