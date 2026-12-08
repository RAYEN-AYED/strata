"""Tests de bout en bout de Strata (Playwright, Chromium).

Lancement :  python tests/test_e2e.py
Chaque scénario est joué en desktop (1440×900) et en mobile (390×844, tactile).
Après chaque scénario : aucune erreur console et aucun débordement horizontal.
"""
import asyncio
import datetime as dt
import pathlib
import re
import sys
import time

from playwright.async_api import async_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / "index.html").as_uri()
FORMATS = {
    "desktop": dict(viewport={"width": 1440, "height": 900}),
    "mobile": dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True),
}
TESTS = []


def scenario(title):
    def deco(fn):
        TESTS.append((title, fn))
        return fn
    return deco


async def click(page, mobile, target):
    loc = page.locator(target) if isinstance(target, str) else target
    await loc.scroll_into_view_if_needed()
    if mobile:
        await loc.tap()
    else:
        await loc.click()


def next_weekday(weekday, start_offset=2):
    d = dt.date.today() + dt.timedelta(days=start_offset)
    while d.weekday() != weekday:
        d += dt.timedelta(days=1)
    return d.isoformat()


async def toast_text(page):
    await page.wait_for_timeout(120)
    return await page.locator("#toast").inner_text()


# ---------------------------------------------------------------- scénarios
@scenario("Chargement : titre, compteurs animés, projets et aucune erreur console")
async def t_load(page, mobile):
    await expect(page).to_have_title(re.compile("Strata"))
    await expect(page.locator("h1")).to_contain_text("Dessiner l'espace")
    await expect(page.locator(".count").first).to_have_text("148", timeout=4000)
    await expect(page.locator(".count").nth(2)).to_have_text("97", timeout=4000)
    await expect(page.locator(".card")).to_have_count(9)
    await expect(page.locator("#heroCanvas")).to_be_attached()
    await expect(page.locator("#hero3d")).to_have_attribute("data-state", re.compile("building|ready"))


@scenario("Maquette 3D : construction animée, rotation (glisser, clavier) et reconstruction")
async def t_hero3d(page, mobile):
    fig = page.locator("#hero3d")
    await expect(fig).to_have_attribute("data-state", "building")
    await expect(page.locator("#buildStep")).not_to_be_empty()
    await expect(fig).to_have_attribute("data-state", "ready", timeout=20000)
    await expect(page.locator("#buildStep")).to_have_text("Paysage")
    assert await page.evaluate("document.getElementById('buildBar').style.width") == "100%"
    # la maquette est bien dessinée (pixels variés dans le canevas)
    shot = await page.locator("#heroCanvas").screenshot()
    assert len(set(shot[2000:6000])) > 40
    canvas = page.locator("#heroCanvas")
    v0 = int(await canvas.get_attribute("aria-valuenow"))
    await canvas.focus()
    await page.keyboard.press("ArrowRight")
    await page.wait_for_timeout(250)
    v1 = int(await canvas.get_attribute("aria-valuenow"))
    assert (v1 - v0) % 360 >= 10, (v0, v1)
    box = await canvas.bounding_box()
    cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    if mobile:
        cdp = await page.context.new_cdp_session(page)
        pts = lambda x: [{"x": x, "y": cy}]
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": pts(cx)})
        for k in range(1, 9):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": pts(cx - k * 18)})
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    else:
        await page.mouse.move(cx, cy)
        await page.mouse.down()
        await page.mouse.move(cx - 160, cy, steps=8)
        await page.mouse.up()
    await page.wait_for_timeout(400)
    v2 = int(await canvas.get_attribute("aria-valuenow"))
    assert min((v2 - v1) % 360, (v1 - v2) % 360) >= 10, (v1, v2)
    await click(page, mobile, "#rebuildBtn")
    await expect(fig).to_have_attribute("data-state", "building")
    await expect(fig).to_have_attribute("data-state", "ready", timeout=20000)


@scenario("Rendus 3D : toutes les images des projets sont chargées")
async def t_images(page, mobile):
    await page.locator("#grid").scroll_into_view_if_needed()
    imgs = page.locator(".card__media img")
    await expect(imgs).to_have_count(9)
    for i in range(9):
        await imgs.nth(i).scroll_into_view_if_needed()
    await page.wait_for_function("[...document.querySelectorAll('.card__media img')].every(i => i.complete && i.naturalWidth === 1600)")
    await click(page, mobile, page.locator(".card__btn").first)
    await page.wait_for_function("['cmpBefore','cmpAfter'].every(id => { const i = document.querySelector('#' + id + ' img'); return i && i.complete && i.naturalWidth === 1600; })")
    src = await page.locator("#cmpBefore img").get_attribute("src")
    assert src.endswith("-plan.jpg"), src


@scenario("Aucun débordement horizontal sur toute la page")
async def t_overflow(page, mobile):
    height = await page.evaluate("document.body.scrollHeight")
    for y in range(0, height, 700):
        await page.evaluate(f"window.scrollTo(0, {y})")
        await page.wait_for_timeout(30)
        sw, cw = await page.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        assert sw <= cw, f"débordement à y={y} : {sw} > {cw}"


@scenario("Thème clair / sombre mémorisé après rechargement")
async def t_theme(page, mobile):
    html = page.locator("html")
    await expect(html).to_have_attribute("data-theme", "light")
    await click(page, mobile, "#themeToggle")
    await expect(html).to_have_attribute("data-theme", "dark")
    await expect(page.locator("#themeToggle")).to_have_attribute("aria-pressed", "true")
    await page.wait_for_timeout(600)  # fin de la transition de couleur
    bg = await page.evaluate("getComputedStyle(document.body).backgroundColor")
    assert bg == "rgb(18, 18, 17)", bg
    await page.reload()
    await expect(html).to_have_attribute("data-theme", "dark")
    await click(page, mobile, "#themeToggle")
    await page.reload()
    await expect(html).to_have_attribute("data-theme", "light")


@scenario("Navigation : liens d'ancre et menu mobile")
async def t_nav(page, mobile):
    if mobile:
        await expect(page.locator("#burger")).to_be_visible()
        await page.locator("#burger").tap()
        await expect(page.locator("#nav")).to_have_class(re.compile("is-open"))
        await expect(page.locator("#burger")).to_have_attribute("aria-expanded", "true")
        await page.keyboard.press("Escape")
        await expect(page.locator("#nav")).not_to_have_class(re.compile("is-open"))
        await page.locator("#burger").tap()
        await page.locator("#nav a[href='#estimation']").tap()
        await expect(page.locator("#nav")).not_to_have_class(re.compile("is-open"))
    else:
        await expect(page.locator("#burger")).to_be_hidden()
        await page.locator("#nav a[href='#estimation']").click()
    await page.wait_for_timeout(1600)
    top = await page.evaluate("document.getElementById('estimation').getBoundingClientRect().top")
    assert -5 < top < 140, top


@scenario("Projets : filtres par catégorie")
async def t_filters(page, mobile):
    await click(page, mobile, ".chip[data-cat='public']")
    await expect(page.locator(".card")).to_have_count(2)
    await expect(page.locator("#resultCount")).to_have_text("2 projets affichés")
    await expect(page.locator(".chip[data-cat='public']")).to_have_attribute("aria-pressed", "true")
    for badge in await page.locator(".card__badge").all_inner_texts():
        assert badge == "Public"
    await click(page, mobile, ".chip[data-cat='interieur']")
    await expect(page.locator(".card")).to_have_count(2)
    await click(page, mobile, ".chip[data-cat='tous']")
    await expect(page.locator(".card")).to_have_count(9)


@scenario("Projets : recherche instantanée insensible aux accents, avec surlignage")
async def t_search(page, mobile):
    await page.locator("#search").fill("celeste")
    await expect(page.locator(".card")).to_have_count(1)
    await expect(page.locator(".card mark")).to_have_text("Céleste")
    await page.locator("#search").fill("LYON")
    await expect(page.locator(".card")).to_have_count(2)
    await page.locator("#search").fill("sidi bou")
    await expect(page.locator(".card .card__title")).to_have_text("Maison Patio")


@scenario("Projets : tri par surface et par nom")
async def t_sort(page, mobile):
    await page.locator("#sort").select_option("surface")
    titles = await page.locator(".card__title").all_inner_texts()
    assert titles[0] == "Siège Horizon" and titles[-1] == "Appartement Céleste", titles
    await page.locator("#sort").select_option("nom")
    titles = await page.locator(".card__title").all_inner_texts()
    assert titles == sorted(titles, key=lambda s: s.lower().replace("é", "e").replace("è", "e")), titles


@scenario("Projets : état vide et réinitialisation des filtres")
async def t_empty(page, mobile):
    await click(page, mobile, ".chip[data-cat='interieur']")
    await page.locator("#search").fill("piscine olympique")
    await expect(page.locator(".card")).to_have_count(0)
    await expect(page.locator("#empty")).to_be_visible()
    await click(page, mobile, "#resetFilters")
    await expect(page.locator(".card")).to_have_count(9)
    await expect(page.locator("#search")).to_have_value("")
    await expect(page.locator("#search")).to_be_focused()
    await expect(page.locator("#empty")).to_be_hidden()


@scenario("Raccourci « / » pour la recherche")
async def t_slash(page, mobile):
    await page.locator("body").press("/")
    await expect(page.locator("#search")).to_be_focused()
    await expect(page.locator("#search")).to_have_value("")


@scenario("Fiche projet : modale, comparateur plan / livré, suivant, Échap et focus")
async def t_modal(page, mobile):
    first = page.locator(".card__btn").first
    await click(page, mobile, first)
    modal = page.locator("#projectModal")
    await expect(modal).to_be_visible()
    await expect(page.locator("#pmTitle")).to_have_text("Siège Horizon")
    await expect(page.locator("#cmpBefore img")).to_be_attached()
    await expect(page.locator("#cmpAfter img")).to_be_attached()
    await expect(page.locator("#pmFacts div")).to_have_count(4)
    # comparateur au clavier
    await page.locator("#cmpRange").focus()
    await page.keyboard.press("End")
    pos = await page.evaluate("document.getElementById('compare').style.getPropertyValue('--pos')")
    assert pos == "100%", pos
    # comparateur au doigt / à la souris
    box = await page.locator("#compare").bounding_box()
    x, y = box["x"] + box["width"] * 0.25, box["y"] + box["height"] / 2
    if mobile:
        await page.touchscreen.tap(x, y)
    else:
        await page.mouse.click(x, y)
    pos = float((await page.evaluate("document.getElementById('compare').style.getPropertyValue('--pos')")).rstrip("%"))
    assert 20 < pos < 30, pos
    await click(page, mobile, "#pmNext")
    await expect(page.locator("#pmTitle")).to_have_text("Maison Atlas")
    await click(page, mobile, "#pmPrev")
    await expect(page.locator("#pmTitle")).to_have_text("Siège Horizon")
    await page.keyboard.press("Escape")
    await expect(modal).to_be_hidden()
    await expect(first).to_be_focused()


async def pl_ready(page):
    await page.locator("#planner3d").scroll_into_view_if_needed()
    await expect(page.locator("#planner3d")).to_have_attribute("data-state", "ready", timeout=15000)
    await page.locator("#plCanvas").scroll_into_view_if_needed()
    await page.wait_for_timeout(300)


async def canvas_drag(page, mobile, x0, y0, dx, dy, steps=8):
    if mobile:
        cdp = await page.context.new_cdp_session(page)
        pt = lambda x, y: [{"x": x, "y": y}]
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": pt(x0, y0)})
        for k in range(1, steps + 1):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": pt(x0 + dx * k / steps, y0 + dy * k / steps)})
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    else:
        await page.mouse.move(x0, y0)
        await page.mouse.down()
        await page.mouse.move(x0 + dx, y0 + dy, steps=steps)
        await page.mouse.up()
    await page.wait_for_timeout(250)


async def select_in_list(page, mobile, name):
    if await page.locator("#plList").is_hidden():
        await click(page, mobile, "#plListBtn")
    await click(page, mobile, page.locator("#plList .pl-row", has_text=name).first)
    await expect(page.locator("#plItemName")).to_have_text(name)


async def pl_count(page):
    return int((await page.locator("#plCount").inner_text()).split()[0])


async def pl_budget(page):
    return int((await page.locator("#plBudget").inner_text()).replace(" ", "").replace("€", ""))


@scenario("Planificateur 3D : rendu, vues (3D, dessus, face, 360° immersif), rotation libre et zoom")
async def t_pl_views(page, mobile):
    await pl_ready(page)
    root = page.locator("#planner3d")
    shot = await page.locator("#plCanvas").screenshot()
    assert len(set(shot[2000:8000])) > 40
    await expect(page.locator("#plCount")).to_have_text("15 objets")
    await click(page, mobile, ".pl-view[data-view='dessus']")
    await expect(page.locator(".pl-view[data-view='dessus']")).to_have_attribute("aria-pressed", "true")
    await page.wait_for_timeout(1100)
    assert int(await root.get_attribute("data-el")) >= 80
    await click(page, mobile, ".pl-view[data-view='perspective']")
    await page.wait_for_timeout(1100)
    az0 = int(await root.get_attribute("data-az"))
    box = await page.locator("#plCanvas").bounding_box()
    ex, ey = box["x"] + box["width"] * 0.08, box["y"] + box["height"] * 0.3
    # glisser sur une zone vide : la caméra tourne autour de la pièce
    await canvas_drag(page, mobile, ex, ey, 120, 0)
    await page.wait_for_timeout(600)
    az1 = int(await root.get_attribute("data-az"))
    assert min((az1 - az0) % 360, (az0 - az1) % 360) >= 10, (az0, az1)
    # rotation libre jusqu'au-dessous (sphère complète)
    els = []
    for dy in (-420, 420, 420):
        await canvas_drag(page, mobile, ex, box["y"] + box["height"] * 0.5, 0, dy * (0.6 if mobile else 1), steps=12)
        await page.wait_for_timeout(700)
        els.append(int(await root.get_attribute("data-el")))
    assert min(els) < 0 and max(els) > 60, els
    # clavier : flèches = tourner la vue
    await page.locator("#plCanvas").focus()
    a = int(await root.get_attribute("data-az"))
    await page.keyboard.press("ArrowLeft")
    await page.wait_for_timeout(200)
    b = int(await root.get_attribute("data-az"))
    assert min((b - a) % 360, (a - b) % 360) >= 10, (a, b)
    # vue immersive : regarder autour de soi
    await click(page, mobile, ".pl-view[data-view='visite']")
    await expect(root).to_have_attribute("data-view", "visite")
    await page.wait_for_timeout(1000)
    v0 = int(await root.get_attribute("data-az"))
    await canvas_drag(page, mobile, box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.15, 150, 0)
    await page.wait_for_timeout(600)
    v1 = int(await root.get_attribute("data-az"))
    assert min((v1 - v0) % 360, (v0 - v1) % 360) >= 10, (v0, v1)
    await click(page, mobile, "#plAuto")
    await expect(page.locator("#plAuto")).to_have_attribute("aria-pressed", "true")
    await click(page, mobile, ".pl-view[data-view='face']")
    await click(page, mobile, "#plAuto")
    await expect(page.locator("#plAuto")).to_have_attribute("aria-pressed", "false")
    await click(page, mobile, "#plGridBtn")
    await expect(root).to_have_attribute("data-grid", "on")
    if not mobile:
        async with page.expect_download() as dl:
            await page.locator("#plShot").click()
        assert (await dl.value).suggested_filename == "strata-piece-3d.png"


@scenario("Catalogue 3D : catégories, recherche, vignettes, ajout au clic et glisser-déposer dans la vue")
async def t_pl_catalog(page, mobile):
    await pl_ready(page)
    await page.locator("#plCats").scroll_into_view_if_needed()
    await expect(page.locator("#plGrid .pl-item img").first).to_be_visible(timeout=10000)
    await click(page, mobile, ".pl-cat[data-cat='bain']")
    await expect(page.locator(".pl-cat[data-cat='bain']")).to_have_attribute("aria-selected", "true")
    await expect(page.locator("#plGrid")).to_contain_text("Baignoire îlot")
    await page.locator(".pl-cat[data-cat='bain']").focus()
    await page.keyboard.press("ArrowRight")
    await expect(page.locator(".pl-cat[data-cat='deco']")).to_be_focused()
    await page.locator("#plSearch").fill("lavabo")
    await expect(page.locator("#plGrid .pl-item")).to_have_count(0)
    await page.locator("#plSearch").fill("vasque")
    await expect(page.locator("#plGrid .pl-item")).to_have_count(1)
    await page.locator("#plSearch").fill("canape")
    await expect(page.locator("#plGrid .pl-item")).to_have_count(2)
    n0, b0 = await pl_count(page), await pl_budget(page)
    await click(page, mobile, page.locator("#plGrid .pl-item").first)
    assert await pl_count(page) == n0 + 1
    assert await pl_budget(page) > b0
    await expect(page.locator("#plInspector")).to_have_attribute("data-mode", "item")
    await expect(page.locator("#plItemName")).to_have_text("Canapé 3 places")
    if not mobile:
        await page.locator("#plSearch").fill("chaise de bureau")
        await page.evaluate("window.scrollTo(0, document.getElementById('plCanvas').getBoundingClientRect().top + scrollY + 300)")
        await page.wait_for_timeout(300)
        src = await page.locator("#plGrid .pl-item").first.bounding_box()
        cv = await page.locator("#plCanvas").bounding_box()
        await page.mouse.move(src["x"] + 40, src["y"] + 30)
        await page.mouse.down()
        await page.mouse.move(cv["x"] + cv["width"] * 0.55, cv["y"] + cv["height"] - 140, steps=12)
        await page.mouse.up()
        await expect(page.locator("#plCount")).to_have_text(f"{n0 + 2} objets")
        await expect(page.locator("#plItemName")).to_have_text("Chaise de bureau")


@scenario("Objets 3D : sélection, déplacement (glisser, clavier, flèches), rotation, duplication, suppression")
async def t_pl_items(page, mobile):
    await pl_ready(page)
    await select_in_list(page, mobile, "Fauteuil")
    await page.locator("#plCanvas").scroll_into_view_if_needed()
    await page.wait_for_timeout(400)
    label = page.locator("#plLabel")
    await expect(label).to_be_visible()
    await expect(label).to_contain_text("82 × 82 × 80 cm")
    box = await page.locator("#plCanvas").bounding_box()
    cx, cy = int(await label.get_attribute("data-cx")), int(await label.get_attribute("data-cy"))
    await canvas_drag(page, mobile, box["x"] + cx, box["y"] + cy, -40, 30)
    cx2 = int(await label.get_attribute("data-cx"))
    assert abs(cx2 - cx) > 8, (cx, cx2)
    await expect(page.locator("#plItemName")).to_have_text("Fauteuil")
    await page.locator("#plCanvas").focus()
    k0 = (await label.get_attribute("data-cx"), await label.get_attribute("data-cy"))
    for key in ("Shift+ArrowDown", "Shift+ArrowUp", "Shift+ArrowLeft", "Shift+ArrowRight"):
        await page.keyboard.press(key)
        await page.wait_for_timeout(250)
        if k0 != (await label.get_attribute("data-cx"), await label.get_attribute("data-cy")):
            break
    assert k0 != (await label.get_attribute("data-cx"), await label.get_attribute("data-cy"))
    before = (await label.get_attribute("data-cx"), await label.get_attribute("data-cy"))
    for mv in ("1,0", "-1,0", "0,1", "0,-1"):
        for _ in range(3):
            await click(page, mobile, f"#plInspector [data-mv='{mv}']")
        await page.locator("#plCanvas").scroll_into_view_if_needed()
        await page.wait_for_timeout(300)
        if before != (await label.get_attribute("data-cx"), await label.get_attribute("data-cy")):
            break
    after = (await label.get_attribute("data-cx"), await label.get_attribute("data-cy"))
    assert before != after, (before, after)
    await click(page, mobile, "#plInspector [data-act='rotl']")
    n, b = await pl_count(page), await pl_budget(page)
    await click(page, mobile, "#plInspector [data-act='dup']")
    assert await pl_count(page) == n + 1
    assert await pl_budget(page) > b
    await click(page, mobile, "#plInspector [data-act='del']")
    assert await pl_count(page) == n
    await expect(page.locator("#plInspector")).to_have_attribute("data-mode", "room")
    await select_in_list(page, mobile, "Table basse")
    await page.locator("#plCanvas").focus()
    await page.keyboard.press("Delete")
    assert await pl_count(page) == n - 1
    await select_in_list(page, mobile, "Tableau")
    await expect(page.locator("#plElev")).to_be_attached()
    await page.locator("#plElev").evaluate("e => { e.value = 1.6; e.dispatchEvent(new Event('input', { bubbles: true })); }")
    await expect(page.locator("label[for='plElev'] output")).to_have_text("1,60 m")
    await page.locator("#plCanvas").focus()
    await page.keyboard.press("Escape")
    await expect(page.locator("#plInspector")).to_have_attribute("data-mode", "room")


@scenario("Matières : chaque partie d'un meuble change de matière et le prix suit")
async def t_pl_materials(page, mobile):
    await pl_ready(page)
    await select_in_list(page, mobile, "Canapé 3 places")
    price = lambda: page.locator("#plItemPrice").inner_text()
    p0 = await price()
    slot = page.locator(".pl-slot[data-slot='tissu']")
    await expect(slot.locator(".pl-sw__b")).to_have_count(9)
    await click(page, mobile, slot.locator("[data-opt='velours-sauge']"))
    await expect(page.locator(".pl-slot[data-slot='tissu'] [data-opt='velours-sauge']")).to_have_attribute("aria-pressed", "true")
    await expect(page.locator(".pl-slot[data-slot='tissu'] .pl-slot__label span")).to_have_text("Velours sauge")
    p1 = await price()
    assert p1 != p0, (p0, p1)
    await click(page, mobile, page.locator(".pl-slot[data-slot='tissu'] [data-opt='cuir-cognac']"))
    p2 = int((await price()).replace(" ", "").replace("€", ""))
    assert p2 > int(p1.replace(" ", "").replace("€", ""))
    await click(page, mobile, page.locator(".pl-slot[data-slot='pieds'] [data-opt='noyer']"))
    await expect(page.locator(".pl-slot[data-slot='pieds'] .pl-slot__label span")).to_have_text("Noyer")
    await expect(page.locator("#plList")).to_contain_text("Cuir cognac · Noyer")
    budget_txt = await page.locator("#plBudget").inner_text()
    await click(page, mobile, page.locator(".pl-slot[data-slot='tissu'] [data-opt='lin-sable']"))
    await expect(page.locator("#plBudget")).not_to_have_text(budget_txt)


@scenario("Pièce : dimensions, sol, murs, modèles prêts, vider et sauvegarde automatique")
async def t_pl_room(page, mobile):
    await pl_ready(page)
    await expect(page.locator("#plInspector")).to_have_attribute("data-mode", "room")
    await page.locator("#plW").evaluate("e => { e.value = 7.2; e.dispatchEvent(new Event('input', { bubbles: true })); }")
    await expect(page.locator("#plDimW")).to_have_text("7,20 m")
    await expect(page.locator("label[for='plW'] output")).to_have_text("7,20 m")
    await click(page, mobile, "#plInspector [data-sol='chevron-noyer']")
    await expect(page.locator("#plInspector [data-sol='chevron-noyer']")).to_have_attribute("aria-pressed", "true")
    await click(page, mobile, "#plInspector [data-mur='brique']")
    await expect(page.locator("#plInspector [data-mur='brique']")).to_have_attribute("aria-pressed", "true")
    await click(page, mobile, "#plInspector [data-preset='chambre']")
    await expect(page.locator("#plCount")).to_have_text("11 objets")
    await click(page, mobile, "#plListBtn")
    await expect(page.locator("#plList")).to_contain_text("Lit double 160")
    await click(page, mobile, "#plInspector [data-preset='bain']")
    await expect(page.locator("#plList")).to_contain_text("Baignoire îlot")
    await click(page, mobile, "#plClear")
    await expect(page.locator("#plCount")).to_have_text("0 objet")
    await expect(page.locator("#plBudget")).to_have_text("0 €")
    await expect(page.locator("#plSaved")).to_have_text("Enregistré automatiquement")
    await page.wait_for_timeout(300)
    await page.reload()
    await pl_ready(page)
    await expect(page.locator("#plCount")).to_have_text("0 objet")
    await expect(page.locator("#plDimW")).to_have_text("3,80 m")
    await click(page, mobile, "#plReset")
    await expect(page.locator("#plCount")).to_have_text("15 objets")


@scenario("Estimation : calcul en direct (type, surface, gamme, options)")
async def t_estimate(page, mobile):
    await page.locator("#estimation").scroll_into_view_if_needed()
    await expect(page.locator("#estTotal")).to_have_text("203 000")
    await expect(page.locator("#estDuration")).to_have_text("10 mois")
    await click(page, mobile, "#typeSeg label:has-text('Rénovation')")
    await page.locator("#surface").evaluate("e => { e.value = 200; e.dispatchEvent(new Event('input', {bubbles: true})); }")
    await expect(page.locator("#surfaceOut")).to_have_text("200 m²")
    await click(page, mobile, "#rangeSeg label:has-text('Prestige')")
    await click(page, mobile, ".opt:has-text('Piscine')")
    await expect(page.locator("#estTotal")).to_have_text("280 000", timeout=3000)
    await expect(page.locator("#estDuration")).to_have_text("7 mois")
    await expect(page.locator("#estM2")).to_have_text("1 400 €")
    await expect(page.locator("#legend li")).to_have_count(4)
    await expect(page.locator("#legend li").nth(3)).to_contain_text("10 %")


@scenario("Estimation : envoi vers le formulaire de rendez-vous pré-rempli")
async def t_est_contact(page, mobile):
    await click(page, mobile, ".opt:has-text('Domotique')")
    await click(page, mobile, "#estToContact")
    await expect(page.locator("#fType")).to_have_value("neuf")
    await expect(page.locator("#fMsg")).to_have_value(re.compile("140 m².*domotique.*209 500 €"))
    await expect(page.locator("#fName")).to_be_focused(timeout=3000)
    assert int(await page.locator("#msgCount").inner_text()) > 20


@scenario("Méthode : onglets au clic et au clavier")
async def t_tabs(page, mobile):
    await click(page, mobile, "#tab-2")
    await expect(page.locator("#tab-2")).to_have_attribute("aria-selected", "true")
    await expect(page.locator("#panel-2")).to_be_visible()
    await expect(page.locator("#panel-0")).to_be_hidden()
    await page.locator("#tab-2").focus()
    await page.keyboard.press("ArrowRight")
    await expect(page.locator("#tab-3")).to_be_focused()
    await expect(page.locator("#panel-3")).to_contain_text("chaque semaine")
    await page.keyboard.press("End")
    await expect(page.locator("#panel-4")).to_be_visible()
    await page.keyboard.press("ArrowRight")
    await expect(page.locator("#panel-0")).to_be_visible()
    w = await page.evaluate("document.getElementById('stepBar').style.width")
    assert w == "20%", w


@scenario("Rendez-vous : validation des champs (vides, e-mail, téléphone, date, message)")
async def t_form_errors(page, mobile):
    await page.locator("#contact").scroll_into_view_if_needed()
    await click(page, mobile, "#contactForm button[type='submit']")
    for e in ["#eName", "#eEmail", "#eType", "#eDate", "#eMsg"]:
        await expect(page.locator(e)).not_to_be_empty()
    await expect(page.locator("#ePhone")).to_be_empty()
    await expect(page.locator("#fName")).to_be_focused()
    await expect(page.locator("#fName")).to_have_attribute("aria-invalid", "true")
    await page.locator("#fEmail").fill("nadia@studio")
    await page.locator("#fPhone").fill("12ab")
    await page.locator("#fDate").fill(next_weekday(6))  # dimanche
    await page.locator("#fMsg").fill("Trop court")
    await click(page, mobile, "#contactForm button[type='submit']")
    await expect(page.locator("#eEmail")).to_contain_text("invalide")
    await expect(page.locator("#ePhone")).to_contain_text("8 à 15 chiffres")
    await expect(page.locator("#eDate")).to_contain_text("dimanche")
    await expect(page.locator("#eMsg")).to_contain_text("20 caractères")
    await page.locator("#fDate").fill(dt.date.today().isoformat())
    await page.locator("#fDate").blur()
    await expect(page.locator("#eDate")).to_contain_text("à partir de demain")
    await page.locator("#fEmail").fill("nadia@studio.tn")
    await expect(page.locator("#eEmail")).to_be_empty()
    await expect(page.locator("#okModal")).to_be_hidden()


@scenario("Rendez-vous : demande valide, récapitulatif en modale et remise à zéro")
async def t_form_ok(page, mobile):
    await page.locator("#contact").scroll_into_view_if_needed()
    await page.locator("#fName").fill("Nadia Ben Salem")
    await page.locator("#fEmail").fill("nadia@exemple.tn")
    await page.locator("#fPhone").fill("+216 20 123 456")
    await page.locator("#fType").select_option("extension")
    date = next_weekday(1)  # mardi
    await page.locator("#fDate").fill(date)
    await click(page, mobile, "#contactForm label:has-text('En visio')")
    text = "Extension de 40 m² côté jardin avec une grande baie vitrée."
    await page.locator("#fMsg").fill(text)
    await expect(page.locator("#msgCount")).to_have_text(str(len(text)))
    await click(page, mobile, "#contactForm button[type='submit']")
    modal = page.locator("#okModal")
    await expect(modal).to_be_visible()
    await expect(page.locator("#okText")).to_contain_text("Merci Nadia")
    await expect(page.locator("#okRecap")).to_contain_text("Extension")
    await expect(page.locator("#okRecap")).to_contain_text("En visio")
    await expect(page.locator("#okRecap")).to_contain_text("mardi")
    await click(page, mobile, "#okModal .btn--primary")
    await expect(modal).to_be_hidden()
    await expect(page.locator("#fName")).to_have_value("")
    await expect(page.locator("#msgCount")).to_have_text("0")


@scenario("Accessibilité : lien d'évitement, libellés, focus piégé dans la modale")
async def t_a11y(page, mobile):
    await page.keyboard.press("Tab")
    await expect(page.locator(".skip")).to_be_focused()
    unlabeled = await page.evaluate("""[...document.querySelectorAll('input:not([type=hidden]), select, textarea, button')].filter(el => {
        if (el.closest('[hidden]')) return false;
        const lab = el.labels && el.labels.length ? [...el.labels].map(l => l.textContent).join('') : '';
        return !(lab.trim() || el.getAttribute('aria-label') || el.textContent.trim() || el.getAttribute('aria-labelledby'));
    }).map(el => el.outerHTML.slice(0, 80))""")
    assert not unlabeled, unlabeled
    await page.locator(".card__btn").first.focus()
    await page.keyboard.press("Enter")
    await expect(page.locator("#projectModal")).to_be_visible()
    for _ in range(8):
        await page.keyboard.press("Tab")
    inside = await page.evaluate("document.getElementById('projectModal').contains(document.activeElement)")
    assert inside
    await page.keyboard.press("Escape")
    contrast = await page.evaluate("""(() => {
        const lum = c => { const v = c.match(/\\d+/g).slice(0,3).map(n => { n/=255; return n <= .03928 ? n/12.92 : Math.pow((n+.055)/1.055, 2.4); }); return .2126*v[0]+.7152*v[1]+.0722*v[2]; };
        const a = lum(getComputedStyle(document.body).color), b = lum(getComputedStyle(document.body).backgroundColor);
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    })()""")
    assert contrast > 7, contrast


# ---------------------------------------------------------------- exécution
async def run():
    results = []
    t0 = time.time()
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for fmt, opts in FORMATS.items():
            mobile = fmt == "mobile"
            for title, fn in TESTS:
                ctx = await browser.new_context(**opts, locale="fr-FR")
                page = await ctx.new_page()
                errors = []
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(str(e)))
                ok, msg = True, ""
                try:
                    await page.goto(URL)
                    await page.evaluate("document.querySelectorAll('.reveal').forEach(e => e.classList.add('is-in'))")
                    await fn(page, mobile)
                    sw, cw = await page.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
                    assert sw <= cw, f"débordement horizontal {sw} > {cw}"
                    assert not errors, f"erreurs console : {errors}"
                except Exception as exc:  # noqa: BLE001
                    ok, msg = False, str(exc).splitlines()[0][:200]
                results.append((fmt, title, ok, msg))
                print(("OK  " if ok else "ÉCHEC") + f" [{fmt}] {title}" + (f" — {msg}" if msg else ""))
                await ctx.close()
        await browser.close()
    passed = sum(r[2] for r in results)
    total = len(results)
    lines = [
        "# Résultats des tests — Strata", "",
        f"- Date : {dt.datetime.now():%Y-%m-%d %H:%M}",
        "- Outil : Playwright (Chromium), fichier ouvert en local (`file://`)",
        "- Formats : desktop 1440×900 et mobile 390×844 (tactile activé)",
        "- Contrôles ajoutés à chaque test : aucune erreur console, aucun débordement horizontal",
        f"- **Résultat : {passed}/{total} réussis** ({time.time() - t0:.0f} s)", "",
        "| Format | Scénario | Résultat |", "|---|---|---|",
    ] + [f"| {f} | {t} | {'✅' if ok else '❌ ' + m} |" for f, t, ok, m in results]
    (ROOT / "tests" / "RESULTATS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\n{passed}/{total} réussis")
    return passed == total


if __name__ == "__main__":
    sys.exit(0 if asyncio.run(run()) else 1)
