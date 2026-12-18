"""Uses a disposable demo database and the installed local model. No paid API."""
import os, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
base=os.getenv("URL","http://localhost:3000")
folder=Path(os.environ.get("BUILD_ARTIFACTS") or tempfile.mkdtemp())
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1400,"height":940})
    page.set_default_timeout(40000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda e:print(e.text[:200]) if e.type=="error" else None)
    def click(name):
        page.get_by_role("button",name=name,exact=True).first.click()
    def snap(name):
        page.screenshot(path=folder/(name+".png"))
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
    try:
        page.goto(base+"/roadmap")
        expect(page.locator(".mapItem")).to_have_count(35)
        snap("roadmap")
        page.goto(base+"/#3d")
        page.locator(".renderLaunch:enabled").wait_for()
        page.evaluate("document.fonts.ready")
        snap("view")
        click("AI तस्वीर बनाएँ")
        page.locator(".photoFrame img").wait_for()
        snap("options")
        assert page.request.get(base+"/api/render").json()["enabled"]
        started=time.time()
        with page.expect_response(lambda r:r.url.endswith("/api/render") and r.request.method=="POST") as submit:
            click("तस्वीर बनाएँ")
        job=submit.value.json()
        print("submitted",submit.value.status,job.get("state"),job.get("error"))
        assert submit.value.status==202
        other=browser.new_context()
        assert other.request.get(base+"/api/render/"+job["id"]).status==401
        headers={"x-buildai":"1","content-type":"application/json"}
        assert other.request.post(base+"/api/demo",headers=headers,data={}).ok
        assert other.request.get(base+"/api/render/"+job["id"]).status==404
        assert other.request.post(base+"/api/render-stop",headers=headers,data={"id":job["id"]}).status==404
        other.close()
        print("ownership checked")
        page.keyboard.press("Escape")
        page.set_viewport_size({"width":390,"height":852})
        page.locator(".renderLaunch").click()
        page.locator(".photoCompare, .photoStudio .error").first.wait_for(timeout=620000)
        snap("generated")
        print("elapsed",round(time.time()-started,1))
        expect(page.locator(".photoCompare")).to_be_visible()
        click("मूल 3D")
        expect(page.locator(".photoFrame img")).to_have_attribute("alt","मूल 3D दृश्य")
        click("AI तस्वीर")
        with page.expect_download() as dl:
            page.get_by_role("link",name="AI डाउनलोड करें",exact=True).click()
        dl.value.save_as(folder/"generated.jpg")
        assert (folder/"generated.jpg").stat().st_size>6000
        click("प्रोजेक्ट में सेव करें")
        expect(page.locator(".photoActions")).to_contain_text("दस्तावेज़ में सेव")
        state=page.request.get(base+"/api/state").json()["state"]
        project=next(x for x in state["projects"] if x["id"]==job["projectId"])
        assert any(r["kind"]=="document" and r["name"].startswith("AI ·") for r in project["rows"])
        page.keyboard.press("Escape")
        page.reload()
        page.locator(".renderLaunch").filter(has_text="AI तस्वीर देखें").wait_for()
        page.locator(".renderLaunch").click()
        click("नया दृश्य")
        click("भारतीय")
        click("तस्वीर बनाएँ")
        click("रोकें")
        page.locator(".photoLooks").wait_for()
        snap("phone")
        assert not errors,errors
        print("AI generation, isolation, comparison, JPEG, save, restore, cancel and roadmap passed")
    except:
        print(errors, page.locator("body").inner_text()[-470:])
        snap("failed")
        raise
    finally:
        browser.close()
