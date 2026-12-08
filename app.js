/* Strata — studio d'architecture : logique de la page */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const eur = (n) => Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Toast ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
  }

  /* ---------- Thème ---------- */
  const root = document.documentElement;
  const themeBtn = $('#themeToggle');
  function syncThemeBtn() {
    const dark = root.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'Activer le thème clair' : 'Activer le thème sombre');
    $('meta[name="theme-color"]').setAttribute('content', dark ? '#121211' : '#f3efe7');
  }
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('strata-theme', root.dataset.theme); } catch (e) { /* stockage indisponible */ }
    syncThemeBtn();
  });
  syncThemeBtn();

  /* ---------- Navigation ---------- */
  const burger = $('#burger');
  const nav = $('#nav');
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  }
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); burger.focus(); }
  });

  const header = $('#top');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window) {
    const links = $$('.nav a[href^="#"]');
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === '#' + en.target.id));
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach((s) => spy.observe(s));
  }

  /* ---------- Apparition au défilement ---------- */
  const revealTargets = $$('.sec-head, .toolbar, .estimator, .steps, .contact__intro, .form');
  revealTargets.forEach((el) => el.classList.add('reveal'));
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.08 });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Compteurs ---------- */
  function countUp(el, to, dur = 1600) {
    if (reduceMotion) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  $$('.count').forEach((el) => countUp(el, +el.dataset.to));

  /* ---------- Maquette 3D de l'accueil ---------- */
  (function hero3d() {
    const fig = $('#hero3d');
    const canvas = $('#heroCanvas');
    const stepEl = $('#buildStep');
    const bar = $('#buildBar');
    const rebuild = $('#rebuildBtn');
    const S = window.Strata3D;
    const fail = () => { fig.dataset.state = 'fallback'; rebuild.hidden = true; };
    if (!window.THREE || !S || !THREE.OrbitControls) { fail(); return; }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { fail(); return; }
    S.setupRenderer(renderer);
    const scene = new THREE.Scene();
    const model = S.build('atlas');
    scene.add(model.group);
    S.stage(scene, renderer, model.spec, { shadow: 2048 });
    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 5000);
    cam.position.set(26, 11, 27);
    const controls = new THREE.OrbitControls(cam, canvas);
    controls.target.set(1.5, 2.6, 0);
    Object.assign(controls, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: 0.08, minPolarAngle: 0.95, maxPolarAngle: 1.45, autoRotate: !reduceMotion, autoRotateSpeed: 0.7, rotateSpeed: 0.6 });
    controls.update();
    canvas.style.touchAction = 'pan-y';

    const STEPS = ['Terrain', 'Socle', 'Murs', 'Vitrages', 'Étage', 'Toiture', 'Finitions', 'Bassin', 'Paysage'];
    const DUR = 6200;
    let t0 = performance.now();
    let progress = reduceMotion ? 1 : 0;
    let visible = true;
    let resumeAt = 0;
    fig.dataset.state = progress >= 1 ? 'ready' : 'building';

    function resize() {
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(r.width, r.height, false);
      cam.aspect = r.width / r.height;
      cam.updateProjectionMatrix();
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);

    function azimuth() {
      const a = (THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()) + 360) % 360;
      return Math.round(a);
    }
    function frame(now) {
      if (progress < 1) {
        progress = Math.min(1, (now - t0) / DUR);
        if (progress >= 1) fig.dataset.state = 'ready';
      }
      S.assemble(model, progress);
      const i = Math.min(STEPS.length - 1, Math.floor(progress * STEPS.length));
      if (stepEl.textContent !== STEPS[i]) stepEl.textContent = STEPS[i];
      bar.style.width = Math.round(progress * 100) + '%';
      if (resumeAt && now > resumeAt) { controls.autoRotate = !reduceMotion; resumeAt = 0; }
      controls.update();
      canvas.setAttribute('aria-valuenow', azimuth());
      canvas.setAttribute('aria-valuetext', `Vue orientée à ${azimuth()} degrés`);
      renderer.render(scene, cam);
    }
    function loop(now) {
      if (visible && !document.hidden) frame(now);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(fig);
    }
    const pause = () => { controls.autoRotate = false; resumeAt = performance.now() + 5000; };
    controls.addEventListener('start', pause);
    canvas.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -15, ArrowRight: 15 }[e.key];
      if (d === undefined) return;
      e.preventDefault();
      pause();
      const off = cam.position.clone().sub(controls.target);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(d));
      cam.position.copy(controls.target).add(off);
      controls.update();
    });
    rebuild.addEventListener('click', () => {
      t0 = performance.now();
      progress = reduceMotion ? 1 : 0;
      fig.dataset.state = progress >= 1 ? 'ready' : 'building';
    });
  })();

  const CATS = { residentiel: 'Résidentiel', tertiaire: 'Tertiaire', public: 'Public', interieur: 'Intérieur' };
  const PROJECTS = [
    { id: 'atlas', nom: 'Maison Atlas', cat: 'residentiel', ville: 'Gammarth', annee: 2026, surface: 240,
      desc: "Deux volumes superposés : un socle vitré ouvert sur le jardin, et un étage en porte-à-faux qui protège la terrasse du soleil d'été.",
      budget: '620 000 €', duree: '14 mois' },
    { id: 'saline', nom: 'Villa Saline', cat: 'residentiel', ville: 'Hammamet', annee: 2025, surface: 310,
      desc: "Une villa de bord de mer en béton blanc et bois brûlé, avec des brise-soleil orientables et un patio rafraîchi par un bassin.",
      budget: '780 000 €', duree: '16 mois' },
    { id: 'atelier', nom: 'Atelier Nord', cat: 'tertiaire', ville: 'Lyon', annee: 2025, surface: 1200,
      desc: "Reconversion d'un entrepôt en bureaux partagés : brique d'origine conservée, plateaux libres et façade vitrée au nord pour une lumière stable.",
      budget: '2,9 M€', duree: '18 mois' },
    { id: 'mediatheque', nom: 'Médiathèque des Pins', cat: 'public', ville: 'Sousse', annee: 2024, surface: 2400,
      desc: "Une grande halle de lecture sous des sheds orientés au nord, une colonnade ombragée et un jardin de lecture planté de pins.",
      budget: '5,4 M€', duree: '26 mois' },
    { id: 'garance', nom: 'Loft Garance', cat: 'interieur', ville: 'Lyon', annee: 2026, surface: 140,
      desc: "Un ancien atelier de soierie transformé en loft : verrière d'atelier, cuisine en chêne et un salon baigné de lumière.",
      budget: '165 000 €', duree: '5 mois' },
    { id: 'ecole', nom: 'École Lumière', cat: 'public', ville: 'Bizerte', annee: 2023, surface: 3100,
      desc: "Une école de 14 classes autour d'une cour plantée, sous une toiture ondulée qui récupère l'eau de pluie pour les jardins pédagogiques.",
      budget: '6,8 M€', duree: '24 mois' },
    { id: 'patio', nom: 'Maison Patio', cat: 'residentiel', ville: 'Sidi Bou Saïd', annee: 2024, surface: 190,
      desc: "Une maison blanche à pignon vitré, organisée autour d'un patio intérieur. Les menuiseries bleues reprennent la tradition du village.",
      budget: '410 000 €', duree: '12 mois' },
    { id: 'celeste', nom: 'Appartement Céleste', cat: 'interieur', ville: 'Annecy', annee: 2025, surface: 95,
      desc: "Un trois-pièces repensé avec vue sur le lac : cloisons supprimées, bibliothèque sur mesure et teintes minérales apaisées.",
      budget: '98 000 €', duree: '4 mois' },
    { id: 'horizon', nom: 'Siège Horizon', cat: 'tertiaire', ville: 'Sfax', annee: 2026, surface: 4800,
      desc: "Le siège d'une entreprise régionale : huit niveaux protégés par des lames verticales, un jardin suspendu et un atrium central.",
      budget: '11,2 M€', duree: '30 mois' }
  ];

  const grid = $('#grid');
  const searchInput = $('#search');
  const sortSel = $('#sort');
  const resultCount = $('#resultCount');
  const emptyBox = $('#empty');
  let cat = 'tous';
  let visible = [];

  function highlight(text, q) {
    if (!q) return esc(text);
    const n = norm(text);
    const i = n.indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function renderGrid() {
    const q = norm(searchInput.value.trim());
    visible = PROJECTS.filter((p) => (cat === 'tous' || p.cat === cat) &&
      (!q || norm(`${p.nom} ${p.ville} ${CATS[p.cat]} ${p.annee}`).includes(q)));
    const s = sortSel.value;
    visible.sort((a, b) => s === 'surface' ? b.surface - a.surface : s === 'nom' ? a.nom.localeCompare(b.nom, 'fr') : b.annee - a.annee || b.surface - a.surface);
    grid.innerHTML = visible.map((p, i) => `
      <li class="card" style="--i:${(i * 0.05).toFixed(2)}s" data-id="${p.id}">
        <button class="card__btn" type="button" aria-label="Ouvrir le projet ${esc(p.nom)}">
          <div class="card__media"><img src="img/${p.id}.jpg" alt="" width="1600" height="1200" loading="lazy" decoding="async"><span class="card__badge">${CATS[p.cat]}</span></div>
          <div class="card__body">
            <span class="card__title">${highlight(p.nom, q)}</span>
            <span class="card__meta"><span>${highlight(p.ville, q)}</span><span>${eur(p.surface)} m²</span><span>${p.annee}</span></span>
          </div>
        </button>
      </li>`).join('');
    const n = visible.length;
    resultCount.textContent = n ? `${n} projet${n > 1 ? 's' : ''} affiché${n > 1 ? 's' : ''}` : '';
    emptyBox.hidden = n > 0;
  }

  $$('.chip').forEach((chip) => chip.addEventListener('click', () => {
    cat = chip.dataset.cat;
    $$('.chip').forEach((c) => { const on = c === chip; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
    renderGrid();
  }));
  searchInput.addEventListener('input', renderGrid);
  sortSel.addEventListener('change', renderGrid);
  $('#resetFilters').addEventListener('click', () => {
    searchInput.value = '';
    sortSel.value = 'recent';
    $$('.chip')[0].click();
    searchInput.focus();
  });
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (e.key === '/' && !['input', 'textarea', 'select'].includes(tag) && !document.querySelector('.modal:not([hidden])')) {
      e.preventDefault();
      searchInput.focus();
    }
  });
  grid.addEventListener('click', (e) => {
    const li = e.target.closest('.card');
    if (li) openProject(li.dataset.id, e.target.closest('button'));
  });
  renderGrid();

  /* ---------- Modales ---------- */
  let lastFocus = null;
  function openModal(m, opener) {
    lastFocus = opener || document.activeElement;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => $('.modal__panel', m).focus());
  }
  function closeModal(m) {
    m.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  $$('.modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(m); });
    m.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(m); return; }
      if (e.key === 'Tab') {
        const f = $$('button, [href], input, select, textarea', m).filter((el) => !el.disabled && el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === $('.modal__panel', m))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  });

  const pModal = $('#projectModal');
  const compare = $('#compare');
  const cmpRange = $('#cmpRange');
  let currentIdx = 0;
  function setCompare(v) {
    v = Math.max(0, Math.min(100, v));
    compare.style.setProperty('--pos', v + '%');
    cmpRange.value = v;
  }
  function fillProject(p) {
    $('#cmpBefore').innerHTML = `<img src="img/${p.id}-plan.jpg" alt="Plan au trait du projet ${esc(p.nom)}" width="1600" height="1200">`;
    $('#cmpAfter').innerHTML = `<img src="img/${p.id}.jpg" alt="Rendu 3D du projet ${esc(p.nom)}" width="1600" height="1200">`;
    $('#pmCat').textContent = `${CATS[p.cat]} · ${p.ville}`;
    $('#pmTitle').textContent = p.nom;
    $('#pmDesc').textContent = p.desc;
    $('#pmFacts').innerHTML = [['Surface', eur(p.surface) + ' m²'], ['Livraison', p.annee], ['Budget', p.budget], ['Durée', p.duree]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    setCompare(50);
  }
  function openProject(id, opener) {
    currentIdx = visible.findIndex((p) => p.id === id);
    fillProject(visible[currentIdx]);
    openModal(pModal, opener);
  }
  function stepProject(d) {
    currentIdx = (currentIdx + d + visible.length) % visible.length;
    fillProject(visible[currentIdx]);
  }
  $('#pmPrev').addEventListener('click', () => stepProject(-1));
  $('#pmNext').addEventListener('click', () => stepProject(1));
  pModal.addEventListener('keydown', (e) => {
    if (e.target === cmpRange) return;
    if (e.key === 'ArrowRight') stepProject(1);
    if (e.key === 'ArrowLeft') stepProject(-1);
  });
  cmpRange.addEventListener('input', () => setCompare(+cmpRange.value));
  let cmpDrag = false;
  const cmpFromEvent = (e) => {
    const r = compare.getBoundingClientRect();
    setCompare(((e.clientX - r.left) / r.width) * 100);
  };
  compare.addEventListener('pointerdown', (e) => { cmpDrag = true; cmpFromEvent(e); });
  window.addEventListener('pointermove', (e) => { if (cmpDrag) cmpFromEvent(e); });
  window.addEventListener('pointerup', () => { cmpDrag = false; });

  /* ---------- Estimation ---------- */
  const estForm = $('#estForm');
  const BASE = { neuf: 1450, renovation: 900, extension: 1650, interieur: 520 };
  const GAMME = { essentielle: 0.85, signature: 1, prestige: 1.4 };
  const OPTS = { solaire: 9800, domotique: 6500, piscine: 28000, jardin: 7200 };
  const SPLIT = { neuf: [0.12, 0.5, 0.38], renovation: [0.12, 0.3, 0.58], extension: [0.12, 0.48, 0.4], interieur: [0.15, 0.2, 0.65] };
  const SEG_COLORS = ['#d9c8a9', '#e07a5f', '#93ab95', '#7fb0dd'];
  const SEG_NAMES = ['Conception', 'Gros œuvre', 'Second œuvre', 'Options'];
  let shownTotal = 0;
  let estAnim;
  let lastEstimate = null;

  function computeEstimate() {
    const fd = new FormData(estForm);
    const type = fd.get('type');
    const gamme = fd.get('gamme');
    const surface = +$('#surface').value;
    const opts = fd.getAll('opt');
    const work = surface * BASE[type] * GAMME[gamme];
    const optTotal = opts.reduce((s, o) => s + OPTS[o], 0);
    const total = Math.round((work + optTotal) / 100) * 100;
    const months = { neuf: 6 + surface / 40, renovation: 3 + surface / 60, extension: 4 + surface / 50, interieur: 1.5 + surface / 90 }[type] * (gamme === 'prestige' ? 1.15 : 1);
    const parts = SPLIT[type].map((r) => work * r).concat(optTotal);
    return { type, gamme, surface, opts, total, months: Math.round(months), parts, m2: total / surface };
  }
  function renderEstimate() {
    const est = computeEstimate();
    lastEstimate = est;
    $('#surfaceOut').textContent = est.surface + ' m²';
    const from = shownTotal, to = est.total;
    cancelAnimationFrame(estAnim);
    const t0 = performance.now(), dur = reduceMotion ? 0 : 600;
    const tick = (t) => {
      const k = dur ? Math.min(1, (t - t0) / dur) : 1;
      shownTotal = from + (to - from) * (1 - Math.pow(1 - k, 3));
      $('#estTotal').textContent = eur(Math.round(shownTotal / 100) * 100);
      if (k < 1) estAnim = requestAnimationFrame(tick);
      else { shownTotal = to; $('#estTotal').textContent = eur(to); }
    };
    estAnim = requestAnimationFrame(tick);
    $('#estRange').textContent = `Fourchette : ${eur(est.total * 0.92 / 100 * 100)} € – ${eur(est.total * 1.08)} €`;
    $('#estDuration').textContent = est.months + ' mois';
    $('#estM2').textContent = eur(est.m2) + ' €';
    const C = 2 * Math.PI * 46;
    const sum = est.parts.reduce((a, b) => a + b, 0);
    let off = 0;
    $('#donut').innerHTML = `<circle cx="60" cy="60" r="46" stroke="rgba(255,255,255,.08)"/>` + est.parts.map((v, i) => {
      const len = (v / sum) * C;
      const c = `<circle cx="60" cy="60" r="46" stroke="${SEG_COLORS[i]}" stroke-dasharray="${Math.max(0, len - (len > 2 ? 1.5 : 0)).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`;
      off += len;
      return c;
    }).join('');
    $('#legend').innerHTML = est.parts.map((v, i) => `<li><i style="background:${SEG_COLORS[i]}"></i>${SEG_NAMES[i]}<b>${Math.round((v / sum) * 100)} %</b></li>`).join('');
  }
  estForm.addEventListener('input', renderEstimate);
  estForm.addEventListener('change', renderEstimate);
  renderEstimate();

  $('#estToContact').addEventListener('click', () => {
    const est = lastEstimate;
    $('#fType').value = est.type;
    const labels = { solaire: 'panneaux solaires', domotique: 'domotique', piscine: 'piscine', jardin: 'paysagisme' };
    const opts = est.opts.length ? `, options : ${est.opts.map((o) => labels[o]).join(', ')}` : '';
    $('#fMsg').value = `Estimation en ligne : ${est.surface} m², gamme ${est.gamme}${opts}. Budget indicatif ${eur(est.total)} €.`;
    $('#fMsg').dispatchEvent(new Event('input'));
    $('#contact').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    setTimeout(() => $('#fName').focus({ preventScroll: true }), reduceMotion ? 0 : 500);
    toast('Estimation ajoutée à votre demande de rendez-vous.');
  });

  /* ---------- Méthode (onglets) ---------- */
  const STEPS = [
    { t: 'Écoute', h: 'On commence par vous écouter.', p: "Une visite du terrain ou du lieu, vos habitudes, votre budget, vos envies. Rien n'est dessiné avant d'avoir compris.", l: ['Visite et relevé du site', 'Programme et budget cible', 'Faisabilité réglementaire'], c: [['Durée', '2 semaines'], ['Livrable', 'Programme'], ['Rendez-vous', '2']] },
    { t: 'Esquisse', h: 'Trois idées, une direction.', p: 'Nous dessinons trois esquisses contrastées, à la main puis en maquette 3D, pour choisir ensemble la bonne direction.', l: ['3 esquisses comparées', 'Maquette 3D navigable', 'Première estimation'], c: [['Durée', '3 semaines'], ['Livrable', 'Esquisses + 3D'], ['Rendez-vous', '2']] },
    { t: 'Conception', h: 'Chaque détail est décidé.', p: "Plans, matériaux, lumière, devis des entreprises : le projet est figé avant le chantier pour éviter les mauvaises surprises.", l: ['Plans d\'exécution', 'Choix des matériaux', 'Permis et appels d\'offres'], c: [['Durée', '2 à 4 mois'], ['Livrable', 'Dossier complet'], ['Rendez-vous', '4']] },
    { t: 'Chantier', h: 'On suit tout, chaque semaine.', p: 'Une réunion de chantier hebdomadaire, un compte rendu photo envoyé le soir même et un planning partagé en ligne.', l: ['Réunion hebdomadaire', 'Compte rendu photo', 'Suivi du budget en direct'], c: [['Durée', '6 à 18 mois'], ['Livrable', 'Comptes rendus'], ['Visites', '1 / semaine']] },
    { t: 'Livraison', h: 'Les clés, et un an de suivi.', p: 'Réception des travaux, levée des réserves, carnet d\'entretien du bâtiment, puis une visite de contrôle un an après.', l: ['Réception et réserves', "Carnet d'entretien", 'Visite à 12 mois'], c: [['Durée', '1 mois'], ['Livrable', 'Clés + carnet'], ['Garantie', '10 ans']] }
  ];
  const tabsBox = $('#stepTabs');
  const panelsBox = $('#stepPanels');
  tabsBox.innerHTML = STEPS.map((s, i) => `<button class="step-tab" role="tab" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span>0${i + 1}</span><b>${s.t}</b></button>`).join('');
  panelsBox.innerHTML = STEPS.map((s, i) => `
    <div class="step-panel" role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}" tabindex="0" ${i ? 'hidden' : ''}>
      <div><h3>${s.h}</h3><p>${s.p}</p><ul>${s.l.map((x) => `<li>${x}</li>`).join('')}</ul></div>
      <div class="step-card">${s.c.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    </div>`).join('');
  const tabs = $$('.step-tab', tabsBox);
  function selectStep(i, focus) {
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; });
    $$('.step-panel', panelsBox).forEach((p, j) => { p.hidden = i !== j; });
    $('#stepBar').style.width = ((i + 1) / STEPS.length) * 100 + '%';
    if (focus) tabs[i].focus();
    tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  tabs.forEach((t, i) => t.addEventListener('click', () => selectStep(i)));
  tabsBox.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = tabs.length - 1;
    if (n !== null) { e.preventDefault(); selectStep(n, true); }
  });

  /* ---------- Formulaire de rendez-vous ---------- */
  const form = $('#contactForm');
  const fDate = $('#fDate');
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tomorrow = new Date(); tomorrow.setHours(0, 0, 0, 0); tomorrow.setDate(tomorrow.getDate() + 1);
  fDate.min = iso(tomorrow);
  const msg = $('#fMsg');
  msg.addEventListener('input', () => { $('#msgCount').textContent = msg.value.length; });

  const RULES = {
    fName: (v) => v.trim().length < 2 ? 'Indiquez votre nom (2 caractères minimum).' : (/[0-9@]/.test(v) ? 'Le nom ne doit contenir que des lettres.' : ''),
    fEmail: (v) => !v.trim() ? 'Indiquez votre adresse e-mail.' : (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.trim()) ? '' : 'Adresse e-mail invalide (exemple : nom@domaine.com).'),
    fPhone: (v) => { if (!v.trim()) return ''; const d = v.replace(/[\s.\-()]/g, ''); return /^\+?\d{8,15}$/.test(d) ? '' : 'Numéro invalide : 8 à 15 chiffres, indicatif accepté.'; },
    fType: (v) => v ? '' : 'Choisissez un type de projet.',
    fDate: (v) => {
      if (!v) return 'Choisissez une date.';
      const d = new Date(v + 'T00:00:00');
      if (isNaN(d)) return 'Date invalide.';
      if (d < tomorrow) return 'Choisissez une date à partir de demain.';
      if (d.getDay() === 0) return 'Le studio est fermé le dimanche.';
      return '';
    },
    fMsg: (v) => v.trim().length < 20 ? `Décrivez votre projet en 20 caractères minimum (${v.trim().length}/20).` : ''
  };
  function check(id) {
    const el = $('#' + id);
    const m = RULES[id](el.value);
    const err = $('#e' + id.slice(1));
    err.textContent = m;
    el.classList.toggle('is-invalid', !!m);
    el.setAttribute('aria-invalid', String(!!m));
    return !m;
  }
  Object.keys(RULES).forEach((id) => {
    const el = $('#' + id);
    el.addEventListener('blur', () => { if (el.value) check(id); });
    el.addEventListener('input', () => { if (el.classList.contains('is-invalid')) check(id); });
    el.addEventListener('change', () => { if (el.classList.contains('is-invalid')) check(id); });
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = Object.keys(RULES).filter((id) => !check(id));
    if (bad.length) {
      $('#' + bad[0]).focus();
      toast(bad.length === 1 ? 'Un champ est à corriger.' : `${bad.length} champs sont à corriger.`);
      return;
    }
    const d = new Date(fDate.value + 'T00:00:00');
    const dateTxt = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const fmt = new FormData(form).get('format');
    const first = $('#fName').value.trim().split(/\s+/)[0];
    $('#okText').textContent = `Merci ${first} ! Nous vous confirmons le créneau par e-mail sous 24 h.`;
    $('#okRecap').innerHTML = [['Projet', $('#fType').selectedOptions[0].textContent], ['Date', dateTxt], ['Format', fmt], ['E-mail', $('#fEmail').value.trim()]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    openModal($('#okModal'), form.querySelector('[type="submit"]'));
    form.reset();
    $('#msgCount').textContent = '0';
    Object.keys(RULES).forEach((id) => { $('#' + id).classList.remove('is-invalid'); $('#' + id).removeAttribute('aria-invalid'); });
  });
})();
