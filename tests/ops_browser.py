"""Mobile smoke test. Use only with a fresh demo session."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("URL","http://127.0.0.1:3134")
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    p=browser.new_page(viewport={"width":375,"height":840})
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("dialog", lambda d:d.accept())
    p.set_default_timeout(24000)
    p.goto(base+"/#materials")
    p.locator(".lang").first.click()
    p.get_by_role("button",name="English",exact=True).first.click()
    stock=p.locator(".inventoryTools")
    stock.locator("summary").click()
    for operation in ("To warehouse","From warehouse","Wastage"):
        stock.locator("[name=operation]").select_option(operation)
        stock.locator("[name=quantity]").fill("1")
        if operation=="Wastage":
            stock.locator("[name=notes]").fill("Broken")
        else:
            stock.locator("[name=own]").check()
        stock.locator("button").click()
        expect(stock.locator("[role=status]")).to_contain_text(operation)
        assert p.evaluate("document.body.scrollWidth<=innerWidth")
        print(operation)
    p.goto(base+"/#labour")
    trades=p.locator(".tradeDesk")
    trades.locator("summary").first.click()
    for key,value in dict(name="Prem",work="Paint",rate="5000").items():
        trades.locator(f"[name={key}]").fill(value)
    trades.locator("form button").click()
    expect(trades).to_contain_text("Prem")
    for kind,amount,due in [("Work approved","3000","3,000"),("Wage","2000","1,000"),("Deduction","200","800")]:
        trades.locator("section button").first.click()
        modal=p.locator("dialog")
        modal.get_by_label("Type",exact=True).select_option(kind)
        modal.get_by_label("Amount",exact=False).first.fill(amount)
        if kind=="Deduction":
            modal.get_by_label("Notes").fill("repair")
        modal.get_by_role("button",name="Save",exact=True).click()
        expect(trades.locator("section b")).to_contain_text(due)
        print(kind, due)
    p.reload()
    expect(trades).to_contain_text("800")
    trades.locator("summary").first.click()
    assert p.evaluate("document.body.scrollWidth<=innerWidth")
    assert not errors, errors
    print("PASS mobile site operations")
