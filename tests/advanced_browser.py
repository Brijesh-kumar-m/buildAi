"""Disposable demo only. Type speech transcripts so no microphone is needed."""
import os
from playwright.sync_api import sync_playwright, expect
url=os.environ["URL"]
with sync_playwright() as w:
    b=w.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--enable-unsafe-swiftshader"])
    p=b.new_page(viewport={"width":375,"height":840})
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("dialog",lambda d:d.accept())
    p.set_default_timeout(50000)
    def section(route,heading):
        p.goto(url+"/#"+route)
        d=p.locator("details").filter(has=p.locator("summary",has_text=heading)).last
        d.locator("summary").first.click()
        print(route)
        assert p.evaluate("document.body.scrollWidth<=innerWidth")
        return d
    d=section("overview","बोलकर कई")
    d.locator("textarea").fill("पाँच सौ खर्च और 2357 मिले और 400 UPI मिले")
    expect(d.locator(".batchLine")).to_have_count(3)
    expect(d.get_by_text("जाँचकर सभी सेव करें")).to_be_disabled()
    d.locator(".invalid button").click()
    expect(d.locator(".batchLine")).to_have_count(2)
    d.get_by_text("जाँचकर सभी सेव करें").click()
    expect(d).to_contain_text("सेव हुआ",timeout=15000)
    d=section("payments","रोज़ की बही")
    d.locator("textarea").fill("2000-01-01,1234")
    expect(d).to_contain_text("नहीं मिला")
    expect(d).to_contain_text("2,357")
    d=section("labour","टीम का काम")
    for i,value in enumerate(["160","10","4"]):
        d.locator("input").nth(i).fill(value)
    expect(d).to_contain_text("4 लोग")
    d=section("progress","ग्राहक को मकान")
    d.locator("input").fill("Keys")
    d.locator("textarea").fill("2 keys")
    d.get_by_text("ग्राहक को दिखाएँ").click()
    expect(d).to_contain_text("ग्राहक से छिपाएँ")
    d=section("plan","खर्च, हवा")
    expect(d).to_contain_text("अनुमान")
    p.goto(url+"/#3d")
    p.locator(".roomEntry").first.click()
    p.get_by_text("↑ आगे",exact=True).click()
    p.keyboard.press("ArrowLeft")
    p.get_by_text("↓ पीछे",exact=True).click()
    assert p.evaluate("document.body.scrollWidth<=innerWidth")
    assert not errors,errors
    print("PASS advanced mobile flows")
