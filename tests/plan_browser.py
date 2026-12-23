"""Playwright smoke test. Point URL at a disposable server with demo mode enabled."""
import json, os, re, tempfile, traceback
from pathlib import Path
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright,expect
out=Path(os.getenv("BUILD_ARTIFACTS") or tempfile.mkdtemp())
url=os.getenv("URL","http://localhost:3000")
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    tab=browser.new_page(viewport={"width":1370,"height":960})
    tab.set_default_timeout(45000)
    tab.on("pageerror",lambda err:errors.append(str(err)))
    tab.on("dialog",lambda d:d.accept())
    tab.on("console",lambda evt:print("console",evt.text[:200]) if evt.type=="error" else None)
    def click(name,scope=None):
        (scope or tab).get_by_role("button",name=name,exact=True).first.click()
    def snap(name):
        tab.screenshot(path=str(out/("qa-plan-"+name+".png")))
    def ready():
        tab.locator(".workbench").wait_for(timeout=50000)
        tab.evaluate("document.fonts.ready")
        assert tab.evaluate("document.body.scrollWidth<=innerWidth")
    def download(which,name):
        click("Export")
        with tab.expect_download() as job:
            tab.locator("dialog .listbtn").nth(which).click()
        path=out/name
        job.value.save_as(path)
        return path
    try:
        tab.goto(url+"/#plan",timeout=90000)
        ready()
        assert tab.locator(".optionBand button").count()==2
        click("हिंदी")
        click("English")
        click("Floor 1")
        snap("upper")
        click("Ground")
        tab.locator(".optionBand button").nth(1).click()
        tab.locator(".optionBand button").nth(0).click()
        tab.locator(".paper [aria-label^=Bedroom]").first.click()
        tab.locator(".editor input[placeholder='12 × 12']").fill("12 by 12")
        tab.locator(".editor input[maxlength='36']").fill("Master")
        click("Apply changes")
        expect(tab.locator(".editorArea")).to_contain_text("12 × 12 ft")
        snap("resize")
        click("Undo")
        click("Redo")
        tab.locator(".roomLine").filter(has_text="Master").click()
        def unselected():
            return tab.locator('.paper .spaceHit[aria-pressed="false"]').evaluate_all("nodes=>nodes.map(x=>x.getAttribute('aria-label'))")
        others=unselected()
        handle=tab.locator('.paper [data-side="bottom"]')
        # The editor may have scrolled the wall handle below the viewport.
        handle.scroll_into_view_if_needed()
        expect(handle).to_be_in_viewport(ratio=0.9)
        h=handle.bounding_box()
        tab.mouse.move(h["x"]+h["width"]/2,h["y"]+h["height"]/2)
        tab.mouse.down()
        tab.mouse.move(h["x"]+h["width"]/2,h["y"]+h["height"]/2-6,steps=4)
        tab.mouse.up()
        expect(tab.locator(".editorArea")).not_to_contain_text("12 × 12 ft")
        assert unselected()==others
        click("Undo")
        # Undo clears the selection, so verify the restored dimensions on the plan.
        expect(tab.locator(".paper").get_by_role("button",name="Master 12 × 12",exact=True)).to_be_visible()
        print("Wall and room edits passed")
        click("Save plan")
        tab.locator("dialog input[type=checkbox]").check()
        click("Save version")
        tab.get_by_text("Edit copy",exact=True).wait_for()
        tab.reload(timeout=60000)
        ready()
        click("Edit copy")
        click("Requirements")
        tab.locator("dialog .textHint input").fill("20x50 G+1 2 BHK 2 bathrooms north parking")
        click("Fill in")
        snap("requirements")
        click("Generate layouts")
        expect(tab.locator(".briefDetails")).to_contain_text("20 × 50")
        snap("20x50")
        click("Save plan")
        click("Save version")
        expect(tab.locator(".inspHeading")).to_contain_text("v2")
        print("Generation, versioning and lock passed")
        source=download(1,"site.svg")
        ElementTree.parse(source)
        file=download(2,"site.json")
        cad=download(3,"site.dxf")
        assert "ENTITIES" in cad.read_text() and "ARC" in cad.read_text()
        model=json.loads(file.read_text())["model"]
        assert len(model["floors"])==2 and model["brief"]["width"]==20
        tab.pdf(path=str(out/"site.pdf"),prefer_css_page_size=True,print_background=True)
        print("Export passed")
        tab.set_viewport_size({"width":390,"height":852})
        ready()
        tab.locator(".roomLine").filter(has_text="Bedroom").first.click()
        snap("phone")
        tab.locator(".editor input[placeholder='12 × 12']").fill("100 × 100")
        click("Apply changes")
        tab.locator("dialog .warn").wait_for()
        click("Close")
        click("Requirements")
        click("Close")
        tab.locator(".planTop button").filter(has_text="Versions").click()
        tab.locator("dialog select").first.select_option(index=1)
        click("Open version")
        expect(tab.locator(".briefDetails")).to_contain_text("30 × 50")
        click("Edit copy")
        click("Floor 1")
        click("Ground")
        click("Checks")
        snap("checks")
        click("Close")
        click("Requirements")
        tab.locator("dialog .textHint input").fill("30x50 G+2 3 BHK 3 bathrooms north parking")
        click("Fill in")
        click("Generate layouts")
        click("Floor 1")
        middle=unselected()
        click("Floor 2")
        expect(tab.locator(".paper .floorSvg")).to_have_attribute("data-level","2")
        expect(tab.locator(".levelInfo")).to_contain_text("3/3")
        assert unselected()!=middle
        tab.locator(".paper .spaceHit").first.click()
        expect(tab.locator(".paper [data-side]")).to_have_count(4)
        expect(tab.locator("dialog[open]")).to_have_count(0)
        click("Floor 1")
        assert unselected()==middle
        assert not errors,errors
        print("MOBILE AND DESKTOP PLAN FLOW PASSED")
    except:
        snap("failure")
        print(errors)
        print(tab.locator("body").inner_text()[-1200:])
        raise
    finally:
        browser.close()
