"""3D browser regression. Use a disposable server with demo mode enabled."""
import os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

base=os.environ.get('URL','http://localhost:3000')
folder=Path(os.environ.get("BUILD_ARTIFACTS") or tempfile.mkdtemp())
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':1330,'height':904},has_touch=True)
    p.set_default_timeout(33000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on("response",lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    def button(label):return p.get_by_role('button',name=label,exact=True).first
    def click(label):button(label).click()
    def ready():
        p.locator('.mBadge').wait_for(timeout=85000)
        p.evaluate('document.fonts.ready')
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
    def snap(s):
        p.wait_for_timeout(300)
        p.screenshot(path=str(folder/("model-"+s+".png")))
    def pixelcheck():
        p.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(1))))")
        return p.locator("canvas").evaluate("""c=>{
          const preview=document.createElement('canvas');preview.width=120;preview.height=100
          const ctx=preview.getContext('2d');ctx.drawImage(c,0,0,120,100)
          return ctx.getImageData(0,0,120,100).data.filter((v,i)=>i%4===3&&v>150).length
        }""")
    try:
        p.goto(base+'/#3d',timeout=90000)
        ready()
        snap("home")
        assert pixelcheck()>1250
        click("हिंदी");click("English")
        click("Exterior")
        snap("outside")
        assert pixelcheck()>1150
        click("Evening");click("Clay");click("Front")
        expect(button("Front")).to_have_attribute('aria-pressed','true')
        snap('front')
        click("Day");click("Floor 1")
        assert pixelcheck()>1000
        p.get_by_role('switch',name='Furniture').click()
        p.get_by_role('switch',name='Full-height walls').click()
        snap('upper')
        click('Ground');click('Reset view')
        p.get_by_role('switch',name='Full-height walls').click()
        click('Top')
        canvas=p.locator("canvas")
        c=canvas.bounding_box()
        x=c["x"]+c["width"]/2;y=c["y"]+c["height"]/2
        p.mouse.click(x,y)
        p.locator('.mPicked').wait_for()
        click("Clear selection")
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+50,y+20,steps=3);p.mouse.up()
        expect(button('Top')).to_have_attribute("aria-pressed","false")
        click("Zoom in");click("Zoom out");click("Pan");click("Orbit")
        click('Reset view');click("Full screen")
        expect(p.locator('.mStage')).to_have_class('panel mStage expanded')
        p.keyboard.press("Escape")
        with p.expect_download(timeout=45000) as d:click("Save image")
        image=folder/'preview-3d.png'
        d.value.save_as(str(image))
        assert image.read_bytes()[:8]==b'\x89PNG\r\n\x1a\n' and image.stat().st_size>28000
        print("3D views, modes, selection, camera and image passed")
        rooms=p.get_by_label('Select space',exact=True)
        bed=rooms.locator('option').filter(has_text='Bedroom').first.get_attribute('value')
        rooms.select_option(bed)
        click('2D')
        p.locator('.editor input[placeholder="12 × 12"]').fill("12x12")
        click("Apply changes")
        click("3D")
        ready()
        p.get_by_label('Select space',exact=True).select_option(bed)
        expect(p.locator('.mPicked')).to_contain_text("12 × 12 ft")
        p.reload(timeout=50000)
        ready()
        p.get_by_label('Select space',exact=True).select_option(bed)
        expect(p.locator('.mPicked')).to_contain_text("12 × 12 ft")
        print("3D → 2D edit → 3D → reload passed")
        click('Clear selection')
        p.set_viewport_size({'width':375,'height':812})
        ready()
        button('Exterior').tap()
        snap("phone")
        assert pixelcheck()>640
        button('Full screen').tap()
        button("Floor 1").tap()
        snap("full")
        button('Exit full screen').tap()
        click('2D Floor plan')
        expect(p.locator(".floorTabs .current")).to_contain_text('Floor 1')
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        p.add_init_script("""const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(k,...args){return k==="webgl2"?null:original.call(this,k,...args)}""")
        p.goto(base+'/?fallback=1#3d')
        p.get_by_text("3D needs WebGL 2",exact=True).wait_for()
        click('2D')
        p.locator(".workbench").wait_for()
        assert not errors,errors
        print("Phone and WebGL fallback passed")
    except:
        print(p.locator('body').inner_text()[-1050:],errors)
        snap('fail')
        raise
    finally:browser.close()
