import json, sys, threading, socket
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SOL = ROOT / "02_reference_solution"
rub = json.loads((Path(__file__).parent / "rubric.json").read_text(encoding="utf-8"))
results = {c["id"]: False for c in rub["criteria"]}
details = {}
errors = []

def check(cid, fn):
    try:
        ok = bool(fn())
        results[cid] = ok
        if not ok: details[cid] = "condition returned False"
    except Exception as e:
        details[cid] = str(e)[:200]

sid = json.loads((ROOT/"scenario_identity.json").read_text(encoding="utf-8"))
check("R01", lambda: sid["problem_id"] == "#00343" and sid["scenario"] == "房产中介")
check("R02", lambda: all((ROOT/d).is_dir() for d in ["01_task_and_materials","02_reference_solution","03_acceptance_rubric","04_source_and_license"]))
html = (SOL/"index.html").read_text(encoding="utf-8")
check("R03", lambda: (SOL/"index.html").exists() and "https://" not in html and "http://" not in html)
appjs = (SOL/"app.js").read_text(encoding="utf-8")
check("R04", lambda: "api_key" not in appjs.lower() and "sk-" not in appjs)
lj = json.loads((SOL/"listings.json").read_text(encoding="utf-8"))
mj = json.loads((SOL/"market_stats.json").read_text(encoding="utf-8"))
check("R05", lambda: len(lj) == 24 and len(mj["district_stats"]) == 6 and all("price_wan" in x and "trend" in x for x in lj))

with socket.socket() as s:
    s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

srv = ThreadingHTTPServer(("127.0.0.1", port), partial(Quiet, directory=str(SOL)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{port}/"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width":1280,"height":800})
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(url, wait_until="networkidle")
    page.wait_for_selector(".house-card")

    check("R06", lambda: page.locator(".house-card").count() == 24 and page.locator("#kpiCount").inner_text() == "24")
    page.fill("#searchInput", "陆家嘴")
    check("R07", lambda: 0 < page.locator(".house-card").count() < 24)
    page.click("#resetAllBtn")
    page.click('[data-budget="1500-2500"]')
    def budget_ok():
        vals = page.evaluate("() => Array.from(document.querySelectorAll('.visual-price')).map(e => parseFloat(e.firstChild.textContent))")
        return len(vals) > 0 and all(1500 <= v < 2500 for v in vals) and int(page.locator("#kpiCount").inner_text()) == len(vals)
    check("R08", budget_ok)
    page.click("#resetAllBtn")
    page.click('[data-district="陆家嘴"]')
    page.click('[data-district="前滩"]')
    check("R09", lambda: 0 < page.locator(".house-card").count() < 24 and all("陆家嘴" in t or "前滩" in t for t in page.locator(".visual-code").all_inner_texts()))
    page.click("#resetAllBtn")
    page.click('[data-rooms="3"]')
    check("R10", lambda: page.locator(".house-card").count() > 0 and all("3室" in t for t in page.locator(".card-specs").all_inner_texts()))
    page.click("#resetAllBtn")
    page.click('[data-tag="江景房"]')
    check("R11", lambda: page.locator(".house-card").count() > 0 and all("江景房" in t for t in page.locator(".tag-row").all_inner_texts()))
    page.click("#resetAllBtn")
    page.select_option("#sortSelect", "price_asc")
    def sort_ok():
        vals = page.evaluate("() => Array.from(document.querySelectorAll('.visual-price')).map(e => parseFloat(e.firstChild.textContent))")
        return vals == sorted(vals) and len(vals) == 24
    check("R12", sort_ok)
    page.click("#resetAllBtn")
    check("R13", lambda: page.locator(".house-card").count() == 24)
    page.fill("#searchInput", "不存在的楼盘XYZ")
    page.wait_for_timeout(120)
    e_vis = page.locator("#emptyState").is_visible()
    page.click("#emptyResetBtn")
    check("R14", lambda: e_vis and page.locator(".house-card").count() == 24)

    pins = page.locator(".map-pin")
    pins.first.locator("circle").last.click()
    page.wait_for_timeout(100)
    check("R15", lambda: pins.count() == 24 and page.locator("#detailModal").is_visible())
    m_before = page.locator("#calcOut").inner_text()
    page.eval_on_selector("#calcRatio", "el => { el.value = 40; el.dispatchEvent(new Event('input')); }")
    m_after = page.locator("#calcOut").inner_text()
    check("R16", lambda: m_before != m_after)
    check("R17", lambda: page.locator("#detailModal polyline").count() == 1)
    page.fill("#bookName", "陈先生")
    page.fill("#bookPhone", "13800138000")
    page.fill("#bookDate", "2027-01-10")
    page.click("#bookForm button[type=submit]")
    check("R18", lambda: "预约成功" in page.locator("#bookMsg").inner_text())
    page.click('[data-close="detailModal"]')

    fav_target = page.locator(".house-card").first.get_attribute("data-card-id")
    page.locator(f'[data-fav="{fav_target}"]').click()
    fav_n = page.locator("#favCount").inner_text()
    page.reload(wait_until="networkidle"); page.wait_for_selector(".house-card")
    check("R19", lambda: fav_n == "1" and page.locator("#favCount").inner_text() == "1")

    cb = page.locator("[data-cmp]")
    cb.nth(0).check(); cb.nth(1).check()
    page.click("#openCompareBtn")
    check("R20", lambda: page.locator("#compareModal").is_visible() and page.locator(".compare-table thead th").count() == 3)
    page.click('[data-close="compareModal"]')

    h0 = page.locator("#marketBars .mbar").first.get_attribute("style")
    page.click('[data-metric="inventory"]')
    h1 = page.locator("#marketBars .mbar").first.get_attribute("style")
    check("R21", lambda: h0 != h1)

    def r22_check():
        page.click("#listViewBtn")
        a = page.locator("#mapPane").is_hidden()
        b = page.locator("#listPane").is_hidden() is False
        page.click("#mapViewBtn")
        c = page.locator("#listPane").is_hidden()
        d = page.locator("#mapPane").is_hidden() is False
        page.click("#splitViewBtn")
        details["R22_debug"] = f"{a},{b},{c},{d}"
        return a and b and c and d
    check("R22", r22_check)

    bg = page.evaluate("() => getComputedStyle(document.body).backgroundImage")
    check("R23", lambda: page.locator(".topbar").is_visible() and page.locator(".kpi-card").count() == 4 and "gradient" in bg)
    check("R24", lambda: len(errors) == 0)
    page.check("#onlyHot")
    check("R25", lambda: 0 < page.locator(".house-card").count() < 24)
    page.uncheck("#onlyHot")
    browser.close()
srv.shutdown()

ev = ROOT / "evidence"
pngs = list(ev.glob("*.png"))
check("R26", lambda: len(pngs) >= 4 and all(p.stat().st_size > 15000 for p in pngs) and (ev/"clean_verify.log").exists())

passed = sum(1 for v in results.values() if v)
for cid, ok in results.items():
    print(f"{cid}: {'True' if ok else 'False'}" + (f"  ({details.get(cid,'')})" if not ok else ""))
print(f"TOTAL: {passed}/{len(results)}")
sys.exit(0 if passed == len(results) else 1)
