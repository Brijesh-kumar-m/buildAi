"""Run against a fresh disposable demo deployment with WebGL enabled."""
import os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = os.environ.get("URL","http://localhost:3000")
out = Path(os.environ.get("BUILD_ARTIFACTS") or tempfile.mkdtemp())
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--enable-unsafe-swiftshader"])
    p=browser.new_page(viewport={"width":1420,"height":990})
    p.set_default_timeout(45000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    def click(label):
        print(label)
        p.get_by_role("button",name=label,exact=True).first.click()
    def snap(name):
        p.wait_for_timeout(375)
        p.screenshot(path=str(out/("compact-"+name+".png")))
        assert p.evaluate("document.body.scrollWidth<=innerWidth")
        print(name)
    p.goto(root+"/#plan",timeout=90000)
    p.locator(".spaceGuide summary").wait_for()
    p.evaluate("document.fonts.ready")
    snap("plan")
    p.locator(".spaceGuide summary").click()
    snap("guide")
    print(p.locator(".spaceBody").inner_text())
    assert p.locator(".spaceBody tbody tr").count()==2
    p.set_viewport_size({"width":390,"height":852})
    snap("small")
    p.locator(".spaceGuide summary").click()
    p.set_viewport_size({"width":1420,"height":990})
    p.locator(".lang").click()
    click("English")
    expect(p.locator(".optionBand button")).to_have_count(2)
    p.locator(".optionBand button").filter(has_text="Separate kitchen").click()
    p.locator(".optionBand button").filter(has_text="Open plan").click()
    click("3D")
    p.locator(".mBadge").wait_for()
    snap("overview")
    click("Room view")
    expect(p.locator(".mBadge")).to_contain_text("Bedroom")
    snap("bed")
    canvas=p.locator("canvas")
    shot=canvas.screenshot()
    c=canvas.bounding_box()
    x=c["x"]+c["width"]/2
    y=c["y"]+c["height"]/2
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x+132,y+32,steps=3)
    p.mouse.up()
    p.wait_for_timeout(350)
    assert shot!=canvas.screenshot()
    click("Reset view")
    click("Evening")
    snap("evening")
    click("Day")
    tour=p.locator(".roomTour select")
    for t in ["Living","Kitchen","Dining","Study"]:
        tour.select_option(tour.locator("option").filter(has_text=t).first.get_attribute("value"))
        snap(t)
    with p.expect_download() as download:
        click("Save image")
    download.value.save_as(str(out/"interior.png"))
    assert (out/"interior.png").stat().st_size>12000
    click("Exit room")
    p.set_viewport_size({"width":390,"height":852})
    p.locator(".lang").click()
    click("हिंदी")
    click("अंदर जाएँ")
    snap("phone")
    click("बाहर आएँ")
    p.locator(".lang").click()
    click("English")
    click("2D Floor plan")
    p.locator(".spaceGuide summary").click()
    # The initial 30 × 50 layout already includes a store. Check that
    # the guide offers the action only on a layout that needs one.
    store=p.locator(".paper [aria-label^=Store]")
    generate=p.locator(".spaceGuide").get_by_role("button",name="Generate with a store",exact=True)
    expect(store.first).to_be_visible()
    expect(generate).to_have_count(0)
    p.get_by_label("Select project",exact=True).select_option(label="Kapoor House")
    expect(p.locator(".briefDetails")).to_contain_text("20 × 50")
    p.locator(".spaceGuide:not([open]) > summary").click()
    expect(store).to_have_count(0)
    generate.click()
    expect(store.first).to_be_visible()
    expect(generate).to_have_count(0)
    assert not errors, errors
    browser.close()
    print("Compact planning and room cameras passed")
