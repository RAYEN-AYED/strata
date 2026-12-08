/* Strata — planificateur 3D : pièce, catalogue de mobilier, matériaux par pièce */
(function () {
  'use strict';
  const T = window.THREE;
  const S = window.Strata3D;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = $('#planner3d');
  if (!root) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const eur = (n) => Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cm = (m) => Math.round(m * 100);
  const mfmt = (m) => m.toFixed(2).replace('.', ',') + ' m';
  const toastEl = $('#toast');
  let toastTimer;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add('is-on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2400); };

  const fail = (msg) => { root.dataset.state = 'fallback'; $('#plFallback').hidden = false; $('#plFallback').textContent = msg; };
  if (!T || !S || !T.OrbitControls || !T.RoundedBoxGeometry) { fail("La vue 3D n'a pas pu se charger."); return; }

  /* =====================================================================
     Matériaux
     ===================================================================== */
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  const rnd = () => S.rnd();
  const TX = {
    grain: (c) => S.canvasTex('grain' + c, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = shade(c, 0.72 + rnd() * 0.5); g.globalAlpha = 0.25 + rnd() * 0.3; g.lineWidth = 0.6 + rnd() * 1.6;
        const y0 = rnd() * s; g.beginPath(); g.moveTo(0, y0);
        for (let x = 0; x <= s; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.012 + i) * (4 + rnd() * 3));
        g.stroke();
      }
      g.globalAlpha = 1;
    }),
    velvet: (c) => S.canvasTex('velvet' + c, 256, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 1800; i++) { g.fillStyle = i % 2 ? shade(c, 0.9) : shade(c, 1.1); g.globalAlpha = 0.25; g.fillRect(rnd() * s, rnd() * s, 1.4, 1.4); }
      g.globalAlpha = 1;
    }),
    boucle: (c) => S.canvasTex('boucle' + c, 256, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        g.strokeStyle = i % 3 ? shade(c, 0.86) : shade(c, 1.06); g.globalAlpha = 0.5; g.lineWidth = 1;
        g.beginPath(); g.arc(rnd() * s, rnd() * s, 1.2 + rnd() * 1.6, 0, 6.3); g.stroke();
      }
      g.globalAlpha = 1;
    }),
    leather: (c) => S.canvasTex('leather' + c, 256, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 5000; i++) { g.fillStyle = shade(c, 0.8 + rnd() * 0.35); g.globalAlpha = 0.35; g.fillRect(rnd() * s, rnd() * s, 1.6, 1.6); }
      g.strokeStyle = shade(c, 0.7); g.globalAlpha = 0.25;
      for (let i = 0; i < 30; i++) { g.beginPath(); const x = rnd() * s, y = rnd() * s; g.moveTo(x, y); g.quadraticCurveTo(x + rnd() * 30, y + rnd() * 10, x + rnd() * 50, y + rnd() * 20); g.stroke(); }
      g.globalAlpha = 1;
    }),
    marble: (c, v) => S.canvasTex('marble' + c + v, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) { g.fillStyle = shade(c, 0.94 + rnd() * 0.1); g.globalAlpha = 0.3; g.beginPath(); g.arc(rnd() * s, rnd() * s, 4 + rnd() * 14, 0, 6.3); g.fill(); }
      for (let k = 0; k < 9; k++) {
        g.strokeStyle = v; g.globalAlpha = 0.25 + rnd() * 0.45; g.lineWidth = 0.6 + rnd() * 2.2;
        let x = rnd() * s, y = 0; g.beginPath(); g.moveTo(x, y);
        while (y < s) { x += (rnd() - 0.45) * 40; y += 10 + rnd() * 26; g.lineTo(x, y); }
        g.stroke();
      }
      g.globalAlpha = 1;
    }),
    terrazzo: (c) => S.canvasTex('terrazzo' + c, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      const chips = ['#b5603f', '#8ea18b', '#3a3b3e', '#e9e3d6', '#d9b36a', '#9a9792'];
      for (let i = 0; i < 1300; i++) {
        g.fillStyle = chips[Math.floor(rnd() * chips.length)]; g.globalAlpha = 0.9;
        const x = rnd() * s, y = rnd() * s, r = 1.5 + rnd() * 6;
        g.beginPath(); for (let a = 0; a < 6; a++) { const rr = r * (0.6 + rnd() * 0.6); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill();
      }
      g.globalAlpha = 1;
    }),
    carpet: (c) => S.canvasTex('carpet' + c, 256, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) { g.fillStyle = shade(c, 0.82 + rnd() * 0.32); g.globalAlpha = 0.5; g.fillRect(rnd() * s, rnd() * s, 1.2, 1.2); }
      g.globalAlpha = 1;
    }),
    berber: (c) => S.canvasTex('berber' + c, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#2b2622'; g.lineWidth = 5; g.globalAlpha = 0.8;
      for (let y = 40; y < s; y += 110) for (let x = 40; x < s; x += 110) { g.beginPath(); g.moveTo(x, y + 30); g.lineTo(x + 30, y); g.lineTo(x + 60, y + 30); g.lineTo(x + 30, y + 60); g.closePath(); g.stroke(); }
      for (let i = 0; i < 7000; i++) { g.fillStyle = shade(c, 0.85 + rnd() * 0.25); g.globalAlpha = 0.35; g.fillRect(rnd() * s, rnd() * s, 1.3, 1.3); }
      g.globalAlpha = 1;
    }),
    herring: (c) => S.canvasTex('herring' + c, 1024, (g, s) => {
      g.fillStyle = shade(c, 0.5); g.fillRect(0, 0, s, s);
      const L = 128, W = 32;
      for (let y = -L; y < s + L; y += W * 2) {
        for (let x = -L; x < s + L; x += L) {
          for (const dir of [1, -1]) {
            g.save(); g.translate(x + (dir < 0 ? L / 2 : 0), y + (dir < 0 ? W : 0)); g.rotate(dir * Math.PI / 4);
            g.fillStyle = shade(c, 0.85 + rnd() * 0.3); g.fillRect(1, 1, L * 0.7 - 2, W - 2);
            g.restore();
          }
        }
      }
    }),
    tiles: (c) => S.TEX.tiles(c),
    paint: (c) => S.TEX.plaster(c),
    brick: (c) => S.TEX.brick(c),
    concrete: (c) => S.TEX.plaster(c),
    planks: (c) => S.TEX.planks(c),
    fabric: (c) => S.TEX.fabric(c),
    art: (a, b) => S.TEX.art(a, b)
  };

  /* Familles : chaque option = { id, nom, c (couleur), t (texture), k (coefficient de prix) } */
  const FAM = {
    tissu: [
      { id: 'lin-sable', nom: 'Lin sable', c: '#d3c09d', t: 'fabric', k: 1 },
      { id: 'bouclette', nom: 'Bouclette écrue', c: '#ebe5d8', t: 'boucle', k: 1.15 },
      { id: 'lin-anthracite', nom: 'Lin anthracite', c: '#4b4946', t: 'fabric', k: 1 },
      { id: 'velours-terracotta', nom: 'Velours terracotta', c: '#a64d34', t: 'velvet', k: 1.3 },
      { id: 'velours-sauge', nom: 'Velours sauge', c: '#6c876f', t: 'velvet', k: 1.3 },
      { id: 'velours-nuit', nom: 'Velours bleu nuit', c: '#263955', t: 'velvet', k: 1.3 },
      { id: 'velours-moutarde', nom: 'Velours moutarde', c: '#c0902f', t: 'velvet', k: 1.3 },
      { id: 'cuir-cognac', nom: 'Cuir cognac', c: '#874827', t: 'leather', k: 1.7 },
      { id: 'cuir-noir', nom: 'Cuir noir', c: '#22201e', t: 'leather', k: 1.7 }
    ],
    bois: [
      { id: 'chene-clair', nom: 'Chêne clair', c: '#c9a072', t: 'grain', k: 1 },
      { id: 'chene', nom: 'Chêne naturel', c: '#a4744a', t: 'grain', k: 1.1 },
      { id: 'noyer', nom: 'Noyer', c: '#5e3c24', t: 'grain', k: 1.35 },
      { id: 'teck', nom: 'Teck', c: '#8b5a32', t: 'grain', k: 1.25 },
      { id: 'frene-noir', nom: 'Frêne teinté noir', c: '#2b2623', t: 'grain', k: 1.2 },
      { id: 'bois-blanchi', nom: 'Bois blanchi', c: '#e0d4c0', t: 'grain', k: 1.05 }
    ],
    metal: [
      { id: 'noir-mat', nom: 'Métal noir mat', c: '#1e1e20', m: 0.55, r: 0.5, k: 1 },
      { id: 'laiton', nom: 'Laiton brossé', c: '#b88f3e', m: 1, r: 0.32, k: 1.3 },
      { id: 'inox', nom: 'Inox brossé', c: '#c3c6ca', m: 1, r: 0.3, k: 1.15 },
      { id: 'chrome', nom: 'Chrome', c: '#e6e8ea', m: 1, r: 0.08, k: 1.2 },
      { id: 'bronze', nom: 'Bronze', c: '#6a4a31', m: 1, r: 0.4, k: 1.25 },
      { id: 'blanc', nom: 'Métal blanc', c: '#efede8', m: 0.1, r: 0.45, k: 1 }
    ],
    pierre: [
      { id: 'marbre-blanc', nom: 'Marbre blanc', c: '#ecebe7', v: '#a9a6a0', t: 'marble', r: 0.18, k: 1.6 },
      { id: 'marbre-noir', nom: 'Marbre noir', c: '#1f1e1d', v: '#d6d1c7', t: 'marble', r: 0.15, k: 1.8 },
      { id: 'marbre-vert', nom: 'Marbre vert', c: '#2f4a3d', v: '#cfd9cf', t: 'marble', r: 0.15, k: 1.9 },
      { id: 'travertin', nom: 'Travertin', c: '#d7c4a2', v: '#b39b76', t: 'marble', r: 0.5, k: 1.4 },
      { id: 'terrazzo', nom: 'Terrazzo', c: '#efe9df', t: 'terrazzo', r: 0.35, k: 1.3 },
      { id: 'beton', nom: 'Béton ciré', c: '#a8a49c', t: 'concrete', r: 0.6, k: 1.1 }
    ],
    laque: [
      { id: 'blanc', nom: 'Laque blanche', c: '#f2f0eb', r: 0.35, k: 1 },
      { id: 'sable', nom: 'Laque sable', c: '#d6c4a4', r: 0.4, k: 1 },
      { id: 'sauge', nom: 'Laque sauge', c: '#8c9f89', r: 0.4, k: 1.05 },
      { id: 'terracotta', nom: 'Laque terracotta', c: '#bb6a4b', r: 0.4, k: 1.05 },
      { id: 'bleu', nom: 'Laque bleu profond', c: '#2f4f74', r: 0.4, k: 1.05 },
      { id: 'anthracite', nom: 'Laque anthracite', c: '#35373a', r: 0.4, k: 1.05 },
      { id: 'chene', nom: 'Placage chêne', c: '#b08155', t: 'grain', k: 1.2 },
      { id: 'noyer', nom: 'Placage noyer', c: '#5e3c24', t: 'grain', k: 1.35 }
    ],
    linge: [
      { id: 'blanc', nom: 'Coton blanc', c: '#f3f1ec', t: 'fabric', k: 1 },
      { id: 'lin', nom: 'Lin naturel', c: '#d6c9b2', t: 'fabric', k: 1.1 },
      { id: 'sauge', nom: 'Lin sauge', c: '#a6b59f', t: 'fabric', k: 1.1 },
      { id: 'terracotta', nom: 'Lin terracotta', c: '#c4866a', t: 'fabric', k: 1.1 },
      { id: 'gris', nom: 'Lin gris', c: '#9a9895', t: 'fabric', k: 1.1 },
      { id: 'bleu', nom: 'Lin bleu', c: '#8aa0b9', t: 'fabric', k: 1.1 }
    ],
    ceramique: [
      { id: 'blanc', nom: 'Céramique blanche', c: '#f6f5f2', r: 0.08, k: 1 },
      { id: 'blanc-mat', nom: 'Céramique blanc mat', c: '#ecebe7', r: 0.55, k: 1.1 },
      { id: 'noir', nom: 'Céramique noire', c: '#222224', r: 0.4, k: 1.2 },
      { id: 'sauge', nom: 'Céramique sauge', c: '#8fa18c', r: 0.3, k: 1.15 },
      { id: 'terracotta', nom: 'Terre cuite', c: '#b4603f', r: 0.75, k: 0.9 }
    ],
    verre: [
      { id: 'clair', nom: 'Verre clair', c: '#e8f1f3', op: 0.18, k: 1 },
      { id: 'fume', nom: 'Verre fumé', c: '#3d3b38', op: 0.45, k: 1.1 },
      { id: 'ambre', nom: 'Verre ambré', c: '#b07a3a', op: 0.4, k: 1.15 }
    ],
    tapis: [
      { id: 'ecru', nom: 'Laine écrue', c: '#e4dccb', t: 'carpet', k: 1 },
      { id: 'sable', nom: 'Jute sable', c: '#c7b18a', t: 'carpet', k: 0.9 },
      { id: 'terracotta', nom: 'Laine terracotta', c: '#b5664a', t: 'carpet', k: 1.1 },
      { id: 'sauge', nom: 'Laine sauge', c: '#8a9b83', t: 'carpet', k: 1.1 },
      { id: 'berbere', nom: 'Berbère', c: '#ece5d6', t: 'berber', k: 1.4 }
    ],
    abatjour: [
      { id: 'lin-blanc', nom: 'Lin blanc', c: '#f4efe6', t: 'fabric', glow: true, k: 1 },
      { id: 'lin-sable', nom: 'Lin sable', c: '#d8c7a6', t: 'fabric', glow: true, k: 1 },
      { id: 'metal-noir', nom: 'Métal noir', c: '#1e1e20', m: 0.6, r: 0.45, k: 1.1 },
      { id: 'laiton', nom: 'Laiton', c: '#b88f3e', m: 1, r: 0.3, k: 1.3 }
    ],
    toile: [
      { id: 'soleil', nom: 'Soleil terracotta', a: '#b5533a', b: '#d9c8a9', t: 'art', k: 1 },
      { id: 'collines', nom: 'Collines sauge', a: '#6f8a72', b: '#2f5d8a', t: 'art', k: 1 },
      { id: 'nuit', nom: 'Nuit bleue', a: '#263955', b: '#c0902f', t: 'art', k: 1.1 }
    ],
    ecran: [{ id: 'noir', nom: 'Écran noir', c: '#08090a', r: 0.12, m: 0.2, k: 1 }],
    plante: [
      { id: 'vert', nom: 'Vert profond', c: '#4a6a37', k: 1 },
      { id: 'olivier', nom: 'Olivier', c: '#8c9b6b', k: 1.2 }
    ],
    sol: [
      { id: 'parquet-chene', nom: 'Parquet chêne', c: '#c39868', t: 'planks', k: 1 },
      { id: 'chevron-noyer', nom: 'Chevron noyer', c: '#8b5e3b', t: 'herring', k: 1 },
      { id: 'beton-cire', nom: 'Béton ciré', c: '#b5b0a8', t: 'concrete', r: 0.55, k: 1 },
      { id: 'terrazzo', nom: 'Terrazzo', c: '#ece6db', t: 'terrazzo', r: 0.4, k: 1 },
      { id: 'marbre', nom: 'Marbre blanc', c: '#ecebe7', v: '#aaa7a1', t: 'marble', r: 0.2, k: 1 },
      { id: 'carreaux', nom: 'Carreaux ciment', c: '#e4ddd0', t: 'tiles', k: 1 },
      { id: 'moquette', nom: 'Moquette', c: '#b6ab99', t: 'carpet', k: 1 }
    ],
    mur: [
      { id: 'blanc', nom: 'Blanc cassé', c: '#eeeae2', t: 'paint', k: 1 },
      { id: 'lin', nom: 'Lin', c: '#e1d5c1', t: 'paint', k: 1 },
      { id: 'sauge', nom: 'Vert sauge', c: '#a5b39f', t: 'paint', k: 1 },
      { id: 'terracotta', nom: 'Terracotta', c: '#c78a6f', t: 'paint', k: 1 },
      { id: 'bleu', nom: 'Bleu gris', c: '#9eafbe', t: 'paint', k: 1 },
      { id: 'anthracite', nom: 'Anthracite', c: '#4a4a4c', t: 'paint', k: 1 },
      { id: 'brique', nom: 'Brique', c: '#a65a3f', t: 'brick', k: 1 },
      { id: 'beton', nom: 'Béton brut', c: '#b8b4ac', t: 'concrete', k: 1 }
    ]
  };
  const opt = (fam, id) => FAM[fam].find((o) => o.id === id) || FAM[fam][0];
  const texOf = (o) => (o.t === 'marble' ? TX.marble(o.c, o.v) : o.t === 'art' ? TX.art(o.a, o.b) : o.t ? TX[o.t](o.c) : null);

  const matCache = {};
  function material(fam, id) {
    const key = fam + ':' + id;
    if (matCache[key]) return matCache[key];
    const o = opt(fam, id);
    const map = texOf(o);
    let m;
    if (fam === 'verre') {
      m = new T.MeshPhysicalMaterial({ color: o.c, roughness: 0.04, metalness: 0, transparent: true, opacity: o.op, envMapIntensity: 1.2, depthWrite: false, side: T.DoubleSide });
    } else if (o.t === 'velvet') {
      m = new T.MeshPhysicalMaterial({ color: '#ffffff', map, roughness: 0.85, sheen: 1, sheenRoughness: 0.45, sheenColor: new T.Color(o.c).lerp(new T.Color('#ffffff'), 0.35), envMapIntensity: 0.5 });
    } else if (o.glow) {
      m = new T.MeshStandardMaterial({ color: '#ffffff', map, roughness: 0.9, emissive: '#ffd9a0', emissiveIntensity: 0.35, side: T.DoubleSide, envMapIntensity: 0.4 });
    } else {
      m = new T.MeshStandardMaterial({
        color: map ? '#ffffff' : o.c, map,
        roughness: o.r !== undefined ? o.r : (o.t === 'leather' ? 0.45 : o.t === 'grain' ? 0.6 : 0.85),
        metalness: o.m || 0, envMapIntensity: o.m ? 1 : 0.55
      });
    }
    return (matCache[key] = m);
  }
  const swatchCache = {};
  function swatch(fam, o) {
    const key = fam + o.id;
    if (swatchCache[key]) return swatchCache[key];
    const tex = texOf(o);
    let css;
    if (tex && tex.image && tex.image.toDataURL) {
      const c = document.createElement('canvas'); c.width = c.height = 48;
      c.getContext('2d').drawImage(tex.image, 0, 0, tex.image.width / (o.t === 'planks' || o.t === 'herring' ? 2 : 3), tex.image.height / (o.t === 'planks' || o.t === 'herring' ? 2 : 3), 0, 0, 48, 48);
      css = `url(${c.toDataURL('image/jpeg', 0.8)}) center / cover`;
    } else if (o.m) {
      css = `linear-gradient(135deg, ${shade(o.c, 1.35)}, ${o.c} 45%, ${shade(o.c, 0.6)})`;
    } else css = o.c;
    return (swatchCache[key] = css);
  }

  /* =====================================================================
     Géométrie
     ===================================================================== */
  const geoCache = {};
  const GB = (w, h, d) => geoCache['b' + w + h + d] || (geoCache['b' + w + h + d] = new T.BoxGeometry(w, h, d));
  const GR = (w, h, d, r) => geoCache['r' + w + h + d + r] || (geoCache['r' + w + h + d + r] = new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
  const GC = (rt, rb, h, s = 24) => geoCache['c' + rt + rb + h + s] || (geoCache['c' + rt + rb + h + s] = new T.CylinderGeometry(rt, rb, h, s));
  function part(g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const me = new T.Mesh(geo, mat);
    me.position.set(x, y, z);
    me.rotation.set(rx, ry, rz);
    me.castShadow = true;
    me.receiveShadow = true;
    g.add(me);
    return me;
  }
  const box = (g, w, h, d, x, y, z, m) => part(g, GB(w, h, d), m, x, y + h / 2, z);
  const rbox = (g, w, h, d, r, x, y, z, m) => part(g, GR(w, h, d, r), m, x, y + h / 2, z);
  const cyl = (g, rt, rb, h, x, y, z, m, s) => part(g, GC(rt, rb, h, s), m, x, y + h / 2, z);
  function legs4(g, w, d, h, r, m, inset = 0.06, taper = 0.75) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, r * taper, r, h, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), m, 12);
  }
  function books(g, x0, x1, y, z, depth) {
    let x = x0;
    const cols = ['#b5482f', '#2f5d8a', '#e3d6be', '#6b7f6a', '#2a2723', '#d9a35b', '#8a5a7a', '#f1ece3'];
    while (x < x1 - 0.03) {
      const w = 0.025 + rnd() * 0.035, h = 0.2 + rnd() * 0.1;
      if (rnd() > 0.85) { x += 0.12; continue; }
      box(g, w, h, depth, x + w / 2, y, z, matPlain(cols[Math.floor(rnd() * cols.length)]));
      x += w + 0.004;
    }
  }
  const plainCache = {};
  const matPlain = (c, r = 0.8) => plainCache[c + r] || (plainCache[c + r] = new T.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 0.5 }));
  function plantMesh(g, h, col, potR, potMat) {
    cyl(g, potR, potR * 0.78, potR * 1.5, 0, 0, 0, potMat, 28);
    const f = S.foliage(h * (h > 1.2 ? 0.22 : 0.32), col, 5, 1, 1.1);
    f.position.y = potR * 1.5 + h * 0.42;
    f.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(f);
    if (h > 1.2) {
      cyl(g, 0.025, 0.035, h * 0.5, 0, potR * 1.4, 0, matPlain('#5a4636'), 8);
      const f2 = S.foliage(h * 0.24, col, 4, 1, 1);
      f2.position.set(0.12, potR * 1.5 + h * 0.75, -0.05);
      f2.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.add(f2);
    }
  }

  /* =====================================================================
     Catalogue
     mount : floor (sol), rug (tapis, sans collision), wall (mural), ceiling (plafond)
     ===================================================================== */
  const CATS = [
    { id: 'salon', nom: 'Salon' }, { id: 'repas', nom: 'Cuisine & repas' }, { id: 'chambre', nom: 'Chambre' },
    { id: 'bureau', nom: 'Bureau' }, { id: 'bain', nom: 'Salle de bain' }, { id: 'deco', nom: 'Déco & lumière' }
  ];
  const ITEMS = [
    { id: 'canape', nom: 'Canapé 3 places', cat: 'salon', w: 2.2, d: 0.95, h: 0.82, price: 1490, slots: [['tissu', 'Revêtement', 'tissu', 'lin-sable'], ['pieds', 'Pieds', 'bois', 'chene']],
      build(g, m) {
        rbox(g, 2.2, 0.22, 0.95, 0.04, 0, 0.12, 0, m('tissu'));
        for (let i = 0; i < 3; i++) rbox(g, 0.66, 0.16, 0.78, 0.06, -0.68 + i * 0.68, 0.33, 0.07, m('tissu'));
        for (let i = 0; i < 3; i++) { const b = rbox(g, 0.66, 0.42, 0.2, 0.08, -0.68 + i * 0.68, 0.42, -0.34, m('tissu')); b.rotation.x = -0.12; }
        for (const s of [-1, 1]) rbox(g, 0.16, 0.56, 0.95, 0.05, s * 1.02, 0.12, 0, m('tissu'));
        rbox(g, 2.2, 0.5, 0.14, 0.04, 0, 0.3, -0.4, m('tissu'));
        legs4(g, 2.1, 0.85, 0.12, 0.025, m('pieds'));
      } },
    { id: 'canape-angle', nom: "Canapé d'angle", cat: 'salon', w: 2.7, d: 1.75, h: 0.82, price: 2390, slots: [['tissu', 'Revêtement', 'tissu', 'bouclette'], ['pieds', 'Pieds', 'metal', 'noir-mat']],
      build(g, m) {
        rbox(g, 2.7, 0.22, 0.95, 0.04, 0, 0.12, -0.4, m('tissu'));
        rbox(g, 0.95, 0.22, 0.85, 0.04, 0.875, 0.12, 0.45, m('tissu'));
        for (let i = 0; i < 3; i++) rbox(g, 0.72, 0.16, 0.78, 0.06, -0.95 + i * 0.74, 0.33, -0.33, m('tissu'));
        rbox(g, 0.85, 0.16, 0.86, 0.06, 0.88, 0.33, 0.42, m('tissu'));
        rbox(g, 2.7, 0.52, 0.18, 0.06, 0, 0.3, -0.79, m('tissu'));
        rbox(g, 0.16, 0.56, 0.95, 0.05, -1.27, 0.12, -0.4, m('tissu'));
        for (let i = 0; i < 3; i++) { const b = rbox(g, 0.7, 0.4, 0.18, 0.08, -0.95 + i * 0.74, 0.42, -0.62, m('tissu')); b.rotation.x = -0.12; }
        legs4(g, 2.6, 1.65, 0.12, 0.02, m('pieds'));
      } },
    { id: 'fauteuil', nom: 'Fauteuil', cat: 'salon', w: 0.82, d: 0.82, h: 0.8, price: 690, slots: [['tissu', 'Revêtement', 'tissu', 'velours-terracotta'], ['pieds', 'Pieds', 'bois', 'noyer']],
      build(g, m) {
        rbox(g, 0.82, 0.2, 0.8, 0.06, 0, 0.18, 0, m('tissu'));
        rbox(g, 0.66, 0.14, 0.62, 0.06, 0, 0.36, 0.06, m('tissu'));
        const b = rbox(g, 0.82, 0.48, 0.16, 0.07, 0, 0.32, -0.33, m('tissu')); b.rotation.x = -0.15;
        for (const s of [-1, 1]) rbox(g, 0.12, 0.42, 0.78, 0.05, s * 0.35, 0.18, 0, m('tissu'));
        legs4(g, 0.74, 0.72, 0.18, 0.022, m('pieds'));
      } },
    { id: 'pouf', nom: 'Pouf rond', cat: 'salon', w: 0.55, d: 0.55, h: 0.42, price: 220, slots: [['tissu', 'Revêtement', 'tissu', 'bouclette']],
      build(g, m) { rbox(g, 0.55, 0.42, 0.55, 0.2, 0, 0, 0, m('tissu')); } },
    { id: 'table-basse', nom: 'Table basse', cat: 'salon', w: 1.1, d: 0.6, h: 0.4, price: 540, slots: [['plateau', 'Plateau', 'pierre', 'travertin'], ['pieds', 'Piètement', 'metal', 'noir-mat']],
      build(g, m) {
        rbox(g, 1.1, 0.05, 0.6, 0.015, 0, 0.35, 0, m('plateau'));
        for (const s of [-1, 1]) box(g, 0.04, 0.35, 0.5, s * 0.45, 0, 0, m('pieds'));
        box(g, 0.24, 0.035, 0.17, 0.2, 0.4, 0.05, matPlain('#2f5d8a', 0.6));
        cyl(g, 0.05, 0.04, 0.16, -0.3, 0.4, -0.05, material('ceramique', 'terracotta'), 18);
      } },
    { id: 'table-appoint', nom: "Table d'appoint", cat: 'salon', w: 0.45, d: 0.45, h: 0.55, price: 190, slots: [['plateau', 'Plateau', 'bois', 'chene'], ['pied', 'Pied', 'metal', 'laiton']],
      build(g, m) { cyl(g, 0.225, 0.225, 0.03, 0, 0.52, 0, m('plateau'), 36); cyl(g, 0.02, 0.02, 0.5, 0, 0.02, 0, m('pied'), 12); cyl(g, 0.15, 0.15, 0.02, 0, 0, 0, m('pied'), 36); } },
    { id: 'meuble-tv', nom: 'Meuble TV', cat: 'salon', w: 1.8, d: 0.45, h: 0.5, price: 760, slots: [['facade', 'Façade', 'laque', 'chene'], ['pieds', 'Pieds', 'metal', 'noir-mat']],
      build(g, m) {
        box(g, 1.8, 0.38, 0.45, 0, 0.12, 0, m('facade'));
        for (let i = 0; i < 3; i++) box(g, 0.56, 0.32, 0.01, -0.6 + i * 0.6, 0.15, 0.226, m('facade'));
        legs4(g, 1.7, 0.36, 0.12, 0.018, m('pieds'));
      } },
    { id: 'tv', nom: 'Téléviseur mural', cat: 'salon', mount: 'wall', w: 1.4, d: 0.06, h: 0.8, elev: 1.05, price: 990, slots: [['cadre', 'Cadre', 'metal', 'noir-mat']],
      build(g, m) { box(g, 1.4, 0.8, 0.05, 0, 0, 0, m('cadre')); box(g, 1.36, 0.76, 0.01, 0, 0.02, 0.026, material('ecran', 'noir')); } },
    { id: 'bibliotheque', nom: 'Bibliothèque', cat: 'salon', w: 1.2, d: 0.36, h: 2.0, price: 890, slots: [['bois', 'Structure', 'bois', 'chene'], ['fond', 'Fond', 'laque', 'sauge']],
      build(g, m) {
        box(g, 1.2, 2.0, 0.02, 0, 0, -0.17, m('fond'));
        for (const s of [-1, 1]) box(g, 0.03, 2.0, 0.36, s * 0.585, 0, 0, m('bois'));
        for (let i = 0; i < 6; i++) box(g, 1.17, 0.03, 0.34, 0, i * 0.39, 0.01, m('bois'));
        S.reseed(17);
        for (let i = 0; i < 4; i++) books(g, -0.55, 0.55, 0.03 + i * 0.39 + 0.0, 0, 0.24);
      } },
    { id: 'tapis', nom: 'Tapis 240 × 170', cat: 'salon', mount: 'rug', w: 2.4, d: 1.7, h: 0.02, price: 420, slots: [['laine', 'Matière', 'tapis', 'ecru']],
      build(g, m) { rbox(g, 2.4, 0.015, 1.7, 0.006, 0, 0, 0, m('laine')).castShadow = false; } },
    { id: 'lampadaire', nom: 'Lampadaire arc', cat: 'deco', w: 0.4, d: 0.4, h: 1.75, price: 310, slots: [['metal', 'Structure', 'metal', 'laiton'], ['abat', 'Abat-jour', 'abatjour', 'lin-blanc']],
      build(g, m) {
        cyl(g, 0.17, 0.18, 0.03, 0, 0, 0, m('metal'), 32);
        cyl(g, 0.012, 0.012, 1.45, 0, 0.03, 0, m('metal'), 10);
        cyl(g, 0.15, 0.2, 0.26, 0, 1.46, 0, m('abat'), 32).material = m('abat');
        const bulb = part(g, new T.SphereGeometry(0.05, 16, 10), new T.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffe3b0', emissiveIntensity: 2 }), 0, 1.5, 0);
        bulb.castShadow = false;
      } },
    { id: 'suspension', nom: 'Suspension', cat: 'deco', mount: 'ceiling', w: 0.45, d: 0.45, h: 0.35, price: 240, slots: [['abat', 'Abat-jour', 'abatjour', 'metal-noir']],
      build(g, m) {
        cyl(g, 0.004, 0.004, 1.2, 0, 0.3, 0, matPlain('#1e1e20'), 6);
        const sh = part(g, new T.ConeGeometry(0.22, 0.28, 36, 1, true), m('abat'), 0, 0.16, 0);
        sh.material = m('abat');
        sh.material.side = T.DoubleSide;
        const bulb = part(g, new T.SphereGeometry(0.05, 16, 10), new T.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffe3b0', emissiveIntensity: 2 }), 0, 0.04, 0);
        bulb.castShadow = false;
      } },
    { id: 'plante', nom: 'Plante en pot', cat: 'deco', w: 0.5, d: 0.5, h: 1.0, price: 85, slots: [['pot', 'Pot', 'ceramique', 'blanc-mat'], ['feuillage', 'Feuillage', 'plante', 'vert']],
      build(g, m, o) { S.reseed(21); plantMesh(g, 1.0, opt('plante', o.feuillage).c, 0.18, m('pot')); } },
    { id: 'olivier', nom: 'Olivier en pot', cat: 'deco', w: 0.7, d: 0.7, h: 1.8, price: 260, slots: [['pot', 'Pot', 'ceramique', 'terracotta'], ['feuillage', 'Feuillage', 'plante', 'olivier']],
      build(g, m, o) { S.reseed(33); plantMesh(g, 1.8, opt('plante', o.feuillage).c, 0.25, m('pot')); } },
    { id: 'tableau', nom: 'Tableau', cat: 'deco', mount: 'wall', w: 0.9, d: 0.04, h: 0.65, elev: 1.25, price: 180, slots: [['toile', 'Œuvre', 'toile', 'soleil'], ['cadre', 'Cadre', 'bois', 'chene-clair']],
      build(g, m) { box(g, 0.9, 0.65, 0.03, 0, 0, 0, m('cadre')); box(g, 0.82, 0.57, 0.01, 0, 0.04, 0.016, m('toile')); } },
    { id: 'miroir', nom: 'Miroir rond', cat: 'deco', mount: 'wall', w: 0.7, d: 0.04, h: 0.7, elev: 1.25, price: 160, slots: [['cadre', 'Cadre', 'metal', 'laiton']],
      build(g, m) {
        part(g, new T.CylinderGeometry(0.35, 0.35, 0.025, 48), m('cadre'), 0, 0.35, 0, Math.PI / 2);
        part(g, new T.CylinderGeometry(0.33, 0.33, 0.01, 48), new T.MeshStandardMaterial({ color: '#dfe6ea', metalness: 1, roughness: 0.02 }), 0, 0.35, 0.012, Math.PI / 2);
      } },
    { id: 'rideaux', nom: 'Rideaux', cat: 'deco', mount: 'wall', w: 2.2, d: 0.12, h: 2.4, elev: 0.02, price: 230, slots: [['tissu', 'Tissu', 'linge', 'lin']],
      build(g, m) {
        part(g, GC(0.012, 0.012, 2.3, 8), matPlain('#1e1e20'), 0, 2.38, 0, 0, 0, Math.PI / 2);
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) cyl(g, 0.045, 0.045, 2.35, s * (0.75 + i * 0.07), 0, 0, m('tissu'), 10);
      } },
    { id: 'table-manger', nom: 'Table à manger', cat: 'repas', w: 1.9, d: 0.95, h: 0.75, price: 1190, slots: [['plateau', 'Plateau', 'bois', 'chene'], ['pieds', 'Piètement', 'metal', 'noir-mat']],
      build(g, m) { rbox(g, 1.9, 0.04, 0.95, 0.01, 0, 0.71, 0, m('plateau')); for (const s of [-1, 1]) { box(g, 0.05, 0.71, 0.8, s * 0.78, 0, 0, m('pieds')); } box(g, 1.5, 0.04, 0.04, 0, 0.55, 0, m('pieds')); } },
    { id: 'table-ronde', nom: 'Table ronde', cat: 'repas', w: 1.15, d: 1.15, h: 0.75, price: 890, slots: [['plateau', 'Plateau', 'pierre', 'marbre-blanc'], ['pied', 'Pied', 'bois', 'noyer']],
      build(g, m) { cyl(g, 0.575, 0.575, 0.035, 0, 0.715, 0, m('plateau'), 48); cyl(g, 0.12, 0.2, 0.7, 0, 0.015, 0, m('pied'), 32); cyl(g, 0.32, 0.32, 0.03, 0, 0, 0, m('pied'), 32); } },
    { id: 'chaise', nom: 'Chaise', cat: 'repas', w: 0.48, d: 0.52, h: 0.82, price: 180, slots: [['assise', 'Assise', 'tissu', 'lin-sable'], ['structure', 'Structure', 'bois', 'chene']],
      build(g, m) {
        rbox(g, 0.46, 0.06, 0.46, 0.02, 0, 0.43, 0.02, m('assise'));
        legs4(g, 0.44, 0.46, 0.43, 0.018, m('structure'), 0.03, 0.8);
        for (const s of [-1, 1]) box(g, 0.03, 0.4, 0.03, s * 0.19, 0.46, -0.2, m('structure'));
        const b = rbox(g, 0.42, 0.2, 0.04, 0.015, 0, 0.6, -0.21, m('structure')); b.rotation.x = -0.08;
      } },
    { id: 'tabouret', nom: 'Tabouret de bar', cat: 'repas', w: 0.4, d: 0.4, h: 0.75, price: 140, slots: [['assise', 'Assise', 'bois', 'noyer'], ['structure', 'Structure', 'metal', 'noir-mat']],
      build(g, m) { cyl(g, 0.18, 0.18, 0.05, 0, 0.7, 0, m('assise'), 32); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; part(g, GC(0.012, 0.012, 0.72, 8), m('structure'), Math.cos(a) * 0.12, 0.35, Math.sin(a) * 0.12, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); } part(g, new T.TorusGeometry(0.15, 0.008, 6, 32), m('structure'), 0, 0.28, 0, Math.PI / 2); } },
    { id: 'ilot', nom: 'Îlot central', cat: 'repas', w: 2.0, d: 0.95, h: 0.92, price: 2900, slots: [['facade', 'Façade', 'laque', 'blanc'], ['plan', 'Plan de travail', 'pierre', 'marbre-blanc']],
      build(g, m) { box(g, 1.96, 0.86, 0.85, 0, 0.0, -0.05, m('facade')); box(g, 2.0, 0.04, 0.95, 0, 0.86, 0, m('plan')); for (let i = 0; i < 3; i++) box(g, 0.6, 0.78, 0.01, -0.64 + i * 0.64, 0.04, -0.476, m('facade')); } },
    { id: 'cuisine', nom: 'Cuisine linéaire', cat: 'repas', w: 2.8, d: 0.64, h: 2.2, price: 5400, slots: [['facade', 'Façades', 'laque', 'sauge'], ['plan', 'Plan de travail', 'pierre', 'terrazzo'], ['poignees', 'Poignées & robinet', 'metal', 'laiton']],
      build(g, m) {
        box(g, 2.8, 0.86, 0.6, 0, 0.0, -0.02, m('facade'));
        box(g, 2.8, 0.04, 0.64, 0, 0.86, 0, m('plan'));
        for (let i = 0; i < 5; i++) { box(g, 0.54, 0.74, 0.012, -1.12 + i * 0.56, 0.06, 0.285, m('facade')); box(g, 0.2, 0.012, 0.02, -1.12 + i * 0.56, 0.74, 0.3, m('poignees')); }
        box(g, 0.6, 0.02, 0.42, 0.6, 0.895, 0.02, material('metal', 'inox'));
        cyl(g, 0.012, 0.012, 0.3, 0.6, 0.9, -0.22, m('poignees'), 10);
        box(g, 0.012, 0.012, 0.18, 0.6, 1.19, -0.14, m('poignees'));
        box(g, 2.8, 0.7, 0.35, 0, 1.5, -0.145, m('facade'));
        for (let i = 0; i < 5; i++) box(g, 0.54, 0.66, 0.012, -1.12 + i * 0.56, 1.52, 0.032, m('facade'));
        box(g, 2.8, 0.55, 0.01, 0, 0.9, -0.31, m('plan'));
        box(g, 0.58, 0.02, 0.5, -0.6, 0.9, 0.02, matPlain('#151516', 0.2));
      } },
    { id: 'frigo', nom: 'Réfrigérateur', cat: 'repas', w: 0.7, d: 0.7, h: 1.9, price: 1290, slots: [['finition', 'Finition', 'metal', 'inox']],
      build(g, m) { rbox(g, 0.7, 1.86, 0.68, 0.02, 0, 0.04, 0, m('finition')); box(g, 0.66, 0.008, 0.01, 0, 1.25, 0.345, matPlain('#2a2a2c')); box(g, 0.025, 0.5, 0.03, 0.28, 1.35, 0.36, material('metal', 'noir-mat')); box(g, 0.025, 0.5, 0.03, 0.28, 0.6, 0.36, material('metal', 'noir-mat')); } },
    { id: 'lit-double', nom: 'Lit double 160', cat: 'chambre', w: 1.75, d: 2.15, h: 1.1, price: 1290, slots: [['tete', 'Tête de lit', 'tissu', 'velours-sauge'], ['linge', 'Linge de lit', 'linge', 'blanc'], ['cadre', 'Cadre', 'bois', 'chene-clair']],
      build(g, m) {
        box(g, 1.7, 0.28, 2.05, 0, 0.06, 0.04, m('cadre'));
        rbox(g, 1.6, 0.22, 1.98, 0.05, 0, 0.32, 0.05, m('linge'));
        rbox(g, 1.62, 0.07, 1.3, 0.03, 0, 0.5, 0.42, m('linge')).material = material('linge', 'lin');
        for (const s of [-1, 1]) rbox(g, 0.62, 0.14, 0.4, 0.07, s * 0.38, 0.52, -0.72, m('linge'));
        rbox(g, 1.75, 1.1, 0.1, 0.04, 0, 0, -1.03, m('tete'));
        legs4(g, 1.6, 1.95, 0.06, 0.03, m('cadre'));
      } },
    { id: 'lit-simple', nom: 'Lit simple 90', cat: 'chambre', w: 1.0, d: 2.05, h: 0.9, price: 590, slots: [['tete', 'Tête de lit', 'bois', 'chene-clair'], ['linge', 'Linge de lit', 'linge', 'bleu']],
      build(g, m) { box(g, 0.98, 0.26, 1.98, 0, 0.06, 0.03, m('tete')); rbox(g, 0.9, 0.2, 1.92, 0.05, 0, 0.3, 0.04, m('linge')); rbox(g, 0.6, 0.13, 0.38, 0.06, 0, 0.5, -0.7, material('linge', 'blanc')); box(g, 1.0, 0.9, 0.06, 0, 0, -0.99, m('tete')); legs4(g, 0.9, 1.9, 0.06, 0.025, m('tete')); } },
    { id: 'chevet', nom: 'Table de chevet', cat: 'chambre', w: 0.45, d: 0.4, h: 0.5, price: 190, slots: [['corps', 'Corps', 'laque', 'sable'], ['poignee', 'Poignée', 'metal', 'laiton']],
      build(g, m) { box(g, 0.45, 0.38, 0.4, 0, 0.12, 0, m('corps')); box(g, 0.12, 0.015, 0.02, 0, 0.42, 0.21, m('poignee')); legs4(g, 0.4, 0.34, 0.12, 0.012, m('poignee'), 0.03, 1); cyl(g, 0.06, 0.07, 0.05, 0.1, 0.5, 0, material('ceramique', 'blanc'), 20); cyl(g, 0.008, 0.008, 0.22, 0.1, 0.55, 0, m('poignee'), 8); cyl(g, 0.08, 0.1, 0.12, 0.1, 0.74, 0, material('abatjour', 'lin-blanc'), 24); } },
    { id: 'armoire', nom: 'Armoire 2 portes', cat: 'chambre', w: 1.6, d: 0.6, h: 2.2, price: 1490, slots: [['facade', 'Façades', 'laque', 'blanc'], ['poignees', 'Poignées', 'metal', 'noir-mat']],
      build(g, m) { box(g, 1.6, 2.15, 0.58, 0, 0.05, 0, m('facade')); for (const s of [-1, 1]) { box(g, 0.79, 2.1, 0.015, s * 0.4, 0.07, 0.296, m('facade')); box(g, 0.02, 0.6, 0.03, s * 0.04, 0.9, 0.31, m('poignees')); } box(g, 1.56, 0.05, 0.54, 0, 0, 0, matPlain('#222')); } },
    { id: 'commode', nom: 'Commode', cat: 'chambre', w: 1.2, d: 0.48, h: 0.85, price: 690, slots: [['corps', 'Corps', 'laque', 'chene'], ['poignees', 'Poignées', 'metal', 'laiton'], ['pieds', 'Pieds', 'bois', 'chene']],
      build(g, m) { box(g, 1.2, 0.7, 0.48, 0, 0.15, 0, m('corps')); for (let i = 0; i < 3; i++) { box(g, 1.14, 0.21, 0.012, 0, 0.18 + i * 0.225, 0.242, m('corps')); cyl(g, 0.018, 0.018, 0.03, 0, 0.28 + i * 0.225, 0.26, m('poignees'), 12).rotation.x = Math.PI / 2; } legs4(g, 1.12, 0.4, 0.15, 0.02, m('pieds')); } },
    { id: 'bureau', nom: 'Bureau', cat: 'bureau', w: 1.4, d: 0.7, h: 0.75, price: 590, slots: [['plateau', 'Plateau', 'bois', 'chene-clair'], ['pieds', 'Piètement', 'metal', 'noir-mat']],
      build(g, m) {
        box(g, 1.4, 0.03, 0.7, 0, 0.72, 0, m('plateau'));
        for (const s of [-1, 1]) { box(g, 0.04, 0.72, 0.04, s * 0.66, 0, 0.3, m('pieds')); box(g, 0.04, 0.72, 0.04, s * 0.66, 0, -0.3, m('pieds')); box(g, 0.04, 0.04, 0.6, s * 0.66, 0.68, 0, m('pieds')); }
        box(g, 0.55, 0.32, 0.02, 0, 0.9, -0.2, matPlain('#111213', 0.2)); box(g, 0.04, 0.17, 0.04, 0, 0.75, -0.2, material('metal', 'inox'));
        box(g, 0.42, 0.015, 0.14, 0, 0.75, 0.12, matPlain('#e8e6e1', 0.5));
      } },
    { id: 'chaise-bureau', nom: 'Chaise de bureau', cat: 'bureau', w: 0.62, d: 0.62, h: 1.0, price: 340, slots: [['assise', 'Assise', 'tissu', 'lin-anthracite'], ['base', 'Base', 'metal', 'chrome']],
      build(g, m) {
        for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; part(g, GB(0.3, 0.03, 0.04), m('base'), Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, 0, -a, 0); part(g, new T.SphereGeometry(0.025, 10, 8), matPlain('#111'), Math.cos(a) * 0.29, 0.025, Math.sin(a) * 0.29); }
        cyl(g, 0.025, 0.025, 0.38, 0, 0.07, 0, m('base'), 12);
        rbox(g, 0.5, 0.09, 0.5, 0.04, 0, 0.45, 0, m('assise'));
        const b = rbox(g, 0.46, 0.5, 0.07, 0.04, 0, 0.6, -0.24, m('assise')); b.rotation.x = -0.1;
      } },
    { id: 'etagere', nom: 'Étagère murale', cat: 'bureau', mount: 'wall', w: 1.0, d: 0.25, h: 0.3, elev: 1.45, price: 120, slots: [['bois', 'Tablette', 'bois', 'noyer']],
      build(g, m) { box(g, 1.0, 0.03, 0.25, 0, 0, 0, m('bois')); S.reseed(9); books(g, -0.45, 0.2, 0.03, 0, 0.18); plantMesh(g, 0.3, '#4a6a37', 0.06, material('ceramique', 'blanc-mat')); } },
    { id: 'baignoire', nom: 'Baignoire îlot', cat: 'bain', w: 1.7, d: 0.78, h: 0.6, price: 1890, slots: [['cuve', 'Cuve', 'ceramique', 'blanc'], ['robinet', 'Robinetterie', 'metal', 'laiton']],
      build(g, m) {
        rbox(g, 1.7, 0.6, 0.78, 0.18, 0, 0, 0, m('cuve'));
        rbox(g, 1.52, 0.06, 0.6, 0.12, 0, 0.5, 0, material('verre', 'clair')).material = new T.MeshPhysicalMaterial({ color: '#cfe6ea', roughness: 0.05, transparent: true, opacity: 0.85 });
        cyl(g, 0.018, 0.018, 0.95, 0.95, 0, 0, m('robinet'), 10);
        box(g, 0.25, 0.02, 0.02, 0.86, 0.93, 0, m('robinet'));
      } },
    { id: 'douche', nom: "Douche à l'italienne", cat: 'bain', w: 1.2, d: 0.9, h: 2.0, price: 1590, slots: [['receveur', 'Receveur', 'pierre', 'beton'], ['verre', 'Paroi', 'verre', 'clair'], ['robinet', 'Robinetterie', 'metal', 'noir-mat']],
      build(g, m) {
        box(g, 1.2, 0.04, 0.9, 0, 0, 0, m('receveur'));
        box(g, 1.2, 1.95, 0.012, 0, 0.04, 0.44, m('verre'));
        box(g, 1.2, 0.02, 0.02, 0, 1.98, 0.44, m('robinet'));
        cyl(g, 0.012, 0.012, 1.3, 0.4, 0.8, -0.43, m('robinet'), 10);
        cyl(g, 0.13, 0.13, 0.012, 0.4, 2.0, -0.3, m('robinet'), 32);
        box(g, 0.012, 0.012, 0.13, 0.4, 2.08, -0.37, m('robinet'));
      } },
    { id: 'lavabo', nom: 'Meuble vasque', cat: 'bain', w: 0.9, d: 0.48, h: 0.88, price: 790, slots: [['meuble', 'Meuble', 'laque', 'chene'], ['vasque', 'Vasque', 'ceramique', 'blanc'], ['robinet', 'Robinetterie', 'metal', 'laiton']],
      build(g, m) {
        box(g, 0.9, 0.55, 0.48, 0, 0.2, 0, m('meuble'));
        box(g, 0.92, 0.03, 0.5, 0, 0.75, 0, material('pierre', 'marbre-blanc'));
        cyl(g, 0.2, 0.15, 0.12, 0, 0.78, 0.02, m('vasque'), 36);
        cyl(g, 0.014, 0.014, 0.28, 0, 0.78, -0.17, m('robinet'), 10);
        box(g, 0.014, 0.014, 0.12, 0, 1.05, -0.12, m('robinet'));
        legs4(g, 0.84, 0.42, 0.2, 0.015, m('robinet'), 0.03, 1);
      } },
    { id: 'wc', nom: 'WC suspendu', cat: 'bain', w: 0.38, d: 0.55, h: 0.8, price: 420, slots: [['ceramique', 'Céramique', 'ceramique', 'blanc']],
      build(g, m) { rbox(g, 0.36, 0.36, 0.52, 0.12, 0, 0.22, 0.02, m('ceramique')); rbox(g, 0.37, 0.03, 0.5, 0.1, 0, 0.58, 0.02, m('ceramique')); box(g, 0.38, 0.8, 0.12, 0, 0, -0.26, m('ceramique')); box(g, 0.16, 0.08, 0.01, 0, 0.95 - 0.2, -0.2, material('metal', 'chrome')); } },
    { id: 'serviettes', nom: 'Porte-serviettes', cat: 'bain', mount: 'wall', w: 0.6, d: 0.12, h: 0.9, elev: 0.7, price: 150, slots: [['metal', 'Métal', 'metal', 'noir-mat'], ['linge', 'Serviettes', 'linge', 'lin']],
      build(g, m) { for (let i = 0; i < 4; i++) part(g, GC(0.01, 0.01, 0.6, 8), m('metal'), 0, 0.05 + i * 0.28, 0.05, 0, 0, Math.PI / 2); rbox(g, 0.45, 0.5, 0.05, 0.02, 0, 0.35, 0.07, m('linge')); } }
  ];
  const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
  const mountOf = (def) => def.mount || 'floor';
  function priceOf(it) {
    const def = ITEM[it.type];
    const ks = def.slots.map(([key, , fam]) => opt(fam, it.mats[key]).k);
    return Math.round((def.price * ks.reduce((a, b) => a + b, 0) / ks.length) / 10) * 10;
  }

  /* =====================================================================
     Scène
     ===================================================================== */
  const canvas = $('#plCanvas');
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false }); } catch (e) { fail('La 3D WebGL est indisponible sur cet appareil.'); return; }
  S.setupRenderer(renderer);
  renderer.toneMappingExposure = 1.0;
  const scene = new T.Scene();
  const pm = new T.PMREMGenerator(renderer);
  if (T.RoomEnvironment) scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
  const bgLight = new T.Color('#e6e1d6'), bgDark = new T.Color('#1d1c1a');
  const syncBg = () => { scene.background = document.documentElement.dataset.theme === 'dark' ? bgDark : bgLight; requestRender(); };

  const hemi = new T.HemisphereLight('#fff6ea', '#7d7365', 0.55);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#fff0d8', 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const fill = new T.PointLight('#ffe2bd', 4, 0, 2);
  scene.add(fill);

  const cam = new T.PerspectiveCamera(45, 1, 0.02, 200);
  const controls = new T.OrbitControls(cam, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, minDistance: 1.2, maxDistance: 26, minPolarAngle: 0, maxPolarAngle: Math.PI, screenSpacePanning: true, rotateSpeed: 0.75 });

  const roomGroup = new T.Group();
  scene.add(roomGroup);
  const itemGroup = new T.Group();
  scene.add(itemGroup);
  let walls = [];
  let grid = null;

  /* ---------- État ---------- */
  const DEFAULT_ROOM = { w: 6, d: 4.6, h: 2.8, sol: 'parquet-chene', mur: 'blanc' };
  let state = { room: { ...DEFAULT_ROOM }, items: [] };
  let uidSeq = 1;
  let selected = null;
  let viewMode = 'perspective';
  const objects = new Map();

  /* ---------- Pièce ---------- */
  function buildRoom() {
    roomGroup.clear();
    walls = [];
    const { w, d, h } = state.room;
    const solO = opt('sol', state.room.sol), murO = opt('mur', state.room.mur);
    const floorMat = new T.MeshStandardMaterial({ color: '#ffffff', map: texOf(solO), roughness: solO.r !== undefined ? solO.r : 0.62, envMapIntensity: 0.6 });
    const fg = new T.BoxGeometry(w + 0.24, 0.12, d + 0.24);
    fg.translate(0, -0.06, 0);
    S.worldUV(fg, solO.t === 'herring' ? 2 : solO.t === 'planks' ? 1.6 : 1.2);
    const floor = new T.Mesh(fg, floorMat);
    floor.receiveShadow = true;
    floor.userData.floor = true;
    roomGroup.add(floor);
    const ceil = new T.Mesh(new T.PlaneGeometry(w + 0.24, d + 0.24), new T.MeshStandardMaterial({ color: '#f6f3ee', roughness: 0.95, envMapIntensity: 0.5, side: T.DoubleSide }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = h;
    ceil.userData.ceiling = true;
    ceil.visible = false;
    roomGroup.add(ceil);
    const wallMat = new T.MeshStandardMaterial({ color: '#ffffff', map: texOf(murO), roughness: 0.92, envMapIntensity: 0.45, side: T.DoubleSide });
    const baseMat = new T.MeshStandardMaterial({ color: '#f4f1ec', roughness: 0.6, envMapIntensity: 0.5 });
    const t = 0.12;
    const defs = [
      { id: 0, len: w, pos: [0, 0, -d / 2 - t / 2], ry: 0, n: [0, 0, 1], win: true },
      { id: 1, len: d, pos: [w / 2 + t / 2, 0, 0], ry: -Math.PI / 2, n: [-1, 0, 0] },
      { id: 2, len: w, pos: [0, 0, d / 2 + t / 2], ry: Math.PI, n: [0, 0, -1] },
      { id: 3, len: d, pos: [-w / 2 - t / 2, 0, 0], ry: Math.PI / 2, n: [1, 0, 0], door: true }
    ];
    defs.forEach((df) => {
      const g = new T.Group();
      g.position.set(...df.pos);
      g.rotation.y = df.ry;
      const L = df.len + 2 * t;
      const shape = new T.Shape([new T.Vector2(-L / 2, 0), new T.Vector2(L / 2, 0), new T.Vector2(L / 2, h), new T.Vector2(-L / 2, h)]);
      const winW = Math.min(2.2, df.len * 0.45), winH = Math.min(1.6, h - 1.0);
      if (df.win) shape.holes.push(new T.Path([new T.Vector2(-winW / 2, 0.85), new T.Vector2(-winW / 2, 0.85 + winH), new T.Vector2(winW / 2, 0.85 + winH), new T.Vector2(winW / 2, 0.85)]));
      const wg = new T.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
      wg.translate(0, 0, -t / 2);
      const wm = new T.Mesh(wg, wallMat);
      wm.castShadow = true;
      wm.receiveShadow = true;
      wm.userData.wall = df.id;
      g.add(wm);
      const base = new T.Mesh(new T.BoxGeometry(df.len, 0.08, 0.015), baseMat);
      base.position.set(0, 0.04, t / 2 + 0.008);
      base.userData.keep = true;
      g.add(base);
      if (df.win) {
        const fm = material('metal', 'noir-mat');
        const fr = (fw, fh, x, y) => { const me = new T.Mesh(new T.BoxGeometry(fw, fh, 0.06), fm); me.position.set(x, y, 0); me.castShadow = true; g.add(me); };
        fr(winW, 0.05, 0, 0.85); fr(winW, 0.05, 0, 0.85 + winH); fr(0.05, winH, -winW / 2, 0.85 + winH / 2); fr(0.05, winH, winW / 2, 0.85 + winH / 2); fr(0.04, winH, 0, 0.85 + winH / 2);
        const glass = new T.Mesh(new T.PlaneGeometry(winW, winH), new T.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.02, depthWrite: false }));
        glass.position.set(0, 0.85 + winH / 2, 0);
        g.add(glass);
        const sill = new T.Mesh(new T.BoxGeometry(winW + 0.1, 0.03, 0.2), baseMat);
        sill.position.set(0, 0.835, 0.06);
        g.add(sill);
        const skyC = document.createElement('canvas'); skyC.width = 64; skyC.height = 128;
        const sg = skyC.getContext('2d'); const gr = sg.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, '#8db7dd'); gr.addColorStop(0.7, '#dbe8f0'); gr.addColorStop(0.72, '#9db08a'); gr.addColorStop(1, '#7d9168');
        sg.fillStyle = gr; sg.fillRect(0, 0, 64, 128);
        const st = new T.CanvasTexture(skyC); st.encoding = T.sRGBEncoding;
        const out = new T.Mesh(new T.PlaneGeometry(winW + 0.1, winH + 0.1), new T.MeshBasicMaterial({ map: st, toneMapped: false }));
        out.position.set(0, 0.85 + winH / 2, -t / 2 - 0.01);
        out.userData.outside = true;
        g.add(out);
        g.userData.winW = winW;
      }
      if (df.door) {
        const dm = material('bois', 'chene');
        const door = new T.Mesh(new T.BoxGeometry(0.9, 2.05, 0.04), dm);
        door.position.set(df.len / 2 - 0.8, 1.025, t / 2 + 0.02);
        door.castShadow = true;
        g.add(door);
        const fr = new T.Mesh(new T.BoxGeometry(1.0, 2.1, 0.03), baseMat);
        fr.position.set(df.len / 2 - 0.8, 1.05, t / 2 + 0.005);
        g.add(fr);
        const hd = new T.Mesh(new T.BoxGeometry(0.14, 0.02, 0.04), material('metal', 'laiton'));
        hd.position.set(df.len / 2 - 0.42, 1.0, t / 2 + 0.06);
        g.add(hd);
      }
      g.userData.wallDef = df;
      roomGroup.add(g);
      walls.push(g);
    });
    // lumière du jour par la fenêtre
    sun.position.set(-1.2, h + 3.5, -d / 2 - 4.5);
    sun.target.position.set(0.6, 0, 0.6);
    const r = Math.max(w, d) * 0.8 + 1;
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 30 });
    sun.shadow.camera.updateProjectionMatrix();
    fill.position.set(0, h - 0.3, 0.5);
    if (grid) { scene.remove(grid); grid = null; }
    if (root.dataset.grid === 'on') addGrid();
    updateDims();
  }
  function addGrid() {
    const { w, d } = state.room;
    const n = Math.ceil(Math.max(w, d) / 0.5) * 2;
    grid = new T.GridHelper(n * 0.5, n, '#e07a5f', '#b8a98f');
    grid.material.transparent = true;
    grid.material.opacity = 0.45;
    grid.material.depthWrite = false;
    grid.position.y = 0.004;
    grid.renderOrder = 1;
    const clip = [new T.Plane(new T.Vector3(1, 0, 0), w / 2), new T.Plane(new T.Vector3(-1, 0, 0), w / 2), new T.Plane(new T.Vector3(0, 0, 1), d / 2), new T.Plane(new T.Vector3(0, 0, -1), d / 2)];
    grid.material.clippingPlanes = clip;
    renderer.localClippingEnabled = true;
    scene.add(grid);
  }

  /* ---------- Objets ---------- */
  const extents = (it) => {
    const def = ITEM[it.type];
    const a = it.rot;
    const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    return { hx: (c * def.w + s * def.d) / 2, hz: (s * def.w + c * def.d) / 2 };
  };
  function wallFrame(idx) {
    const { w, d } = state.room;
    return [
      { o: [0, -d / 2], u: [1, 0], n: [0, 1], len: w, ry: 0 },
      { o: [w / 2, 0], u: [0, 1], n: [-1, 0], len: d, ry: -Math.PI / 2 },
      { o: [0, d / 2], u: [-1, 0], n: [0, -1], len: w, ry: Math.PI },
      { o: [-w / 2, 0], u: [0, -1], n: [1, 0], len: d, ry: Math.PI / 2 }
    ][idx];
  }
  function placeWallItem(it) {
    const def = ITEM[it.type];
    const f = wallFrame(it.wall);
    it.along = clamp(it.along, -f.len / 2 + def.w / 2, f.len / 2 - def.w / 2);
    it.y = clamp(it.y, 0, state.room.h - def.h - 0.02);
    it.x = f.o[0] + f.u[0] * it.along + f.n[0] * def.d / 2;
    it.z = f.o[1] + f.u[1] * it.along + f.n[1] * def.d / 2;
    it.rot = f.ry;
  }
  function overlapping(it) {
    return new Set(state.items.filter((o) => o.uid !== it.uid && collides(it, it.x, it.z, it.rot, null, o)).map((o) => o.uid));
  }
  function collides(it, x, z, rot, ignore, only) {
    const m = mountOf(ITEM[it.type]);
    if (m !== 'floor') return false;
    const e = extents({ type: it.type, rot });
    return (only ? [only] : state.items).some((o) => {
      if (o.uid === it.uid || mountOf(ITEM[o.type]) !== 'floor' || (ignore && ignore.has(o.uid))) return false;
      const eo = extents(o);
      return Math.abs(x - o.x) < e.hx + eo.hx - 0.005 && Math.abs(z - o.z) < e.hz + eo.hz - 0.005;
    });
  }
  function clampInRoom(it, x, z, rot) {
    const e = extents({ type: it.type, rot });
    const { w, d } = state.room;
    return [clamp(x, -w / 2 + e.hx, w / 2 - e.hx), clamp(z, -d / 2 + e.hz, d / 2 - e.hz)];
  }
  function makeObject(it) {
    const def = ITEM[it.type];
    const g = new T.Group();
    const m = (key) => { const sl = def.slots.find((s) => s[0] === key); return material(sl[2], it.mats[key]); };
    def.build(g, m, it.mats);
    g.userData.uid = it.uid;
    g.traverse((o) => { o.userData.uid = it.uid; });
    return g;
  }
  function syncObject(it, rebuild) {
    let g = objects.get(it.uid);
    if (!g || rebuild) {
      if (g) itemGroup.remove(g);
      g = makeObject(it);
      objects.set(it.uid, g);
      itemGroup.add(g);
    }
    const mount = mountOf(ITEM[it.type]);
    if (mount === 'wall') placeWallItem(it);
    g.position.set(it.x, mount === 'wall' ? it.y : mount === 'ceiling' ? state.room.h - 1.5 : 0, it.z);
    g.rotation.y = it.rot;
  }
  function freeSpot(it) {
    const { w, d } = state.room;
    for (let r = 0; r < Math.max(w, d); r += 0.2) {
      const steps = Math.max(1, Math.round(r * 12));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const [x, z] = clampInRoom(it, Math.cos(a) * r, Math.sin(a) * r, it.rot);
        if (!collides(it, x, z, it.rot)) return [x, z];
      }
    }
    return null;
  }
  function addItem(type, at) {
    const def = ITEM[type];
    const it = { uid: uidSeq++, type, x: 0, z: 0, rot: 0, mats: Object.fromEntries(def.slots.map((s) => [s[0], s[3]])) };
    const mount = mountOf(def);
    if (mount === 'wall') {
      it.wall = at && at.wall !== undefined ? at.wall : 0;
      it.along = at && at.along !== undefined ? at.along : (state.items.filter((o) => o.wall === it.wall).length % 3 - 1) * 1.1;
      it.y = def.elev;
    } else if (at) {
      [it.x, it.z] = clampInRoom(it, at.x, at.z, 0);
      if (collides(it, it.x, it.z, 0)) { const s = freeSpot(it); if (s) [it.x, it.z] = s; }
    } else if (mount === 'floor') {
      const s = freeSpot(it);
      if (s) [it.x, it.z] = s; else toast('La pièce est pleine : objet posé au centre.');
    } else if (mount === 'ceiling') {
      const n = state.items.filter((o) => mountOf(ITEM[o.type]) === 'ceiling').length;
      it.x = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.9; it.z = 0;
      [it.x, it.z] = clampInRoom(it, it.x, it.z, 0);
    }
    state.items.push(it);
    syncObject(it, true);
    select(it.uid);
    changed();
    return it;
  }
  function removeItem(uid) {
    const i = state.items.findIndex((o) => o.uid === uid);
    if (i < 0) return;
    const [it] = state.items.splice(i, 1);
    const g = objects.get(uid);
    if (g) itemGroup.remove(g);
    objects.delete(uid);
    if (selected === uid) select(null);
    toast(`${ITEM[it.type].nom} retiré.`);
    changed();
  }
  function duplicate(uid) {
    const src = state.items.find((o) => o.uid === uid);
    if (!src) return;
    const it = addItem(src.type, mountOf(ITEM[src.type]) === 'wall' ? { wall: src.wall, along: src.along + ITEM[src.type].w + 0.1 } : { x: src.x + 0.3, z: src.z + 0.3 });
    it.mats = { ...src.mats };
    if (mountOf(ITEM[src.type]) === 'wall') it.y = src.y;
    syncObject(it, true);
    renderInspector();
    changed();
  }
  function rotate(uid, delta) {
    const it = state.items.find((o) => o.uid === uid);
    if (!it || mountOf(ITEM[it.type]) === 'wall') return;
    const rot = it.rot + delta;
    const [x, z] = clampInRoom(it, it.x, it.z, rot);
    if (collides(it, x, z, rot)) { toast('Pas assez de place pour tourner cet objet ici.'); flashBad(); return; }
    Object.assign(it, { rot, x, z });
    syncObject(it);
    changed();
  }
  function nudge(uid, dx, dz) {
    const it = state.items.find((o) => o.uid === uid);
    if (!it) return;
    if (mountOf(ITEM[it.type]) === 'wall') { it.along += dx || -dz; it.y += 0; syncObject(it); changed(); return; }
    const [x, z] = clampInRoom(it, it.x + dx, it.z + dz, it.rot);
    if (collides(it, x, z, it.rot)) { flashBad(); return; }
    it.x = x; it.z = z;
    syncObject(it);
    changed();
  }

  /* ---------- Sélection ---------- */
  const selBox = new T.BoxHelper(undefined, '#e07a5f');
  selBox.material.depthTest = false;
  selBox.material.transparent = true;
  selBox.renderOrder = 10;
  selBox.visible = false;
  scene.add(selBox);
  let badUntil = 0;
  function flashBad() { badUntil = performance.now() + 500; selBox.material.color.set('#d63a2a'); requestRender(); setTimeout(() => { selBox.material.color.set('#e07a5f'); requestRender(); }, 520); }
  function select(uid) {
    selected = uid;
    renderInspector();
    renderList();
    requestRender();
  }

  /* =====================================================================
     Rendu, cadrage et murs en coupe
     ===================================================================== */
  let needs = true;
  function requestRender() { needs = true; }
  controls.addEventListener('change', requestRender);
  let visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) requestRender(); }).observe(canvas);

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(r.width, r.height, false);
    cam.aspect = r.width / r.height;
    cam.updateProjectionMatrix();
    requestRender();
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas); else window.addEventListener('resize', resize);

  const tmpV = new T.Vector3();
  function cutaway() {
    const { w, d } = state.room;
    const p = cam.position;
    const inside = viewMode === 'visite';
    const vis = [inside || p.z > -d / 2, inside || p.x < w / 2, inside || p.z < d / 2, inside || p.x > -w / 2];
    walls.forEach((g, i) => g.children.forEach((c) => { c.visible = vis[i] || !!c.userData.keep; }));
    roomGroup.children.forEach((c) => { if (c.userData.ceiling) c.visible = inside; });
    state.items.forEach((it) => {
      if (mountOf(ITEM[it.type]) !== 'wall') return;
      const g = objects.get(it.uid);
      if (g) g.visible = vis[it.wall];
    });
    return vis;
  }
  const label = $('#plLabel');
  const dimEls = { w: $('#plDimW'), d: $('#plDimD') };
  function project(v) {
    tmpV.copy(v).project(cam);
    const r = canvas.getBoundingClientRect();
    return { x: (tmpV.x + 1) / 2 * r.width, y: (1 - tmpV.y) / 2 * r.height, behind: tmpV.z > 1 };
  }
  function updateOverlays() {
    const it = state.items.find((o) => o.uid === selected);
    const g = it && objects.get(it.uid);
    if (g && g.visible !== false) {
      selBox.setFromObject(g);
      selBox.visible = true;
      const bb = new T.Box3().setFromObject(g);
      const p = project(new T.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y + 0.08, (bb.min.z + bb.max.z) / 2));
      const c = project(new T.Vector3((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2));
      label.hidden = p.behind;
      label.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      label.dataset.cx = Math.round(c.x);
      label.dataset.cy = Math.round(c.y);
      const def = ITEM[it.type];
      label.innerHTML = `<b>${def.nom}</b><span>${cm(def.w)} × ${cm(def.d)} × ${cm(def.h)} cm</span>`;
    } else { selBox.visible = false; label.hidden = true; }
    const { w, d } = state.room;
    const pw = project(new T.Vector3(0, 0, d / 2 + 0.3)), pd = project(new T.Vector3(w / 2 + 0.3, 0, 0));
    dimEls.w.style.transform = `translate(${pw.x}px, ${pw.y}px) translate(-50%, -50%)`;
    dimEls.d.style.transform = `translate(${pd.x}px, ${pd.y}px) translate(-50%, -50%)`;
    dimEls.w.hidden = pw.behind || viewMode === 'visite';
    dimEls.d.hidden = pd.behind || viewMode === 'visite';
    const az = Math.round(((T.MathUtils.radToDeg(controls.getAzimuthalAngle()) % 360) + 360) % 360);
    const el = Math.round(90 - T.MathUtils.radToDeg(controls.getPolarAngle()));
    $('#plNeedle').style.transform = `rotate(${-az}deg)`;
    $('#plAz').textContent = `${az}°`;
    canvas.setAttribute('aria-valuetext', `Vue ${VIEW_NAMES[viewMode]}, orientation ${az} degrés, inclinaison ${el} degrés`);
    root.dataset.az = az;
    root.dataset.el = el;
  }
  const VIEW_NAMES = { perspective: '3D', dessus: 'de dessus', face: 'de face', visite: 'immersive 360°' };

  let tween = null;
  function frame(now) {
    requestAnimationFrame(frame);
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur);
      const e = 1 - Math.pow(1 - k, 3);
      cam.position.lerpVectors(tween.p0, tween.p1, e);
      controls.target.lerpVectors(tween.c0, tween.c1, e);
      if (k >= 1) tween = null;
      needs = true;
    }
    const moved = controls.update();
    if (!visible || document.hidden) return;
    if (!needs && !moved && !controls.autoRotate) return;
    needs = false;
    cutaway();
    updateOverlays();
    renderer.render(scene, cam);
    root.dataset.frames = String((+root.dataset.frames || 0) + 1);
  }
  function viewPose(mode) {
    const { w, d, h } = state.room;
    const R = Math.max(w, d) * Math.pow(Math.max(1, 1.2 / (cam.aspect || 1)), 0.85);
    if (mode === 'dessus') return { p: new T.Vector3(0, R * 1.55, 0.002), c: new T.Vector3(0, 0, 0) };
    if (mode === 'face') return { p: new T.Vector3(0, h * 0.62, d / 2 + R * 1.05), c: new T.Vector3(0, h * 0.4, 0) };
    if (mode === 'visite') {
      const e = new T.Vector3(w * 0.3, 1.6, d * 0.3);
      return { p: e, c: e.clone().add(new T.Vector3(-0.07, -0.012, -0.07)) };
    }
    return { p: new T.Vector3(R * 0.82, R * 0.88, R * 1.05), c: new T.Vector3(0, 0.6, 0) };
  }
  function setView(mode, instant) {
    viewMode = mode;
    const { p, c } = viewPose(mode);
    if (mode === 'visite') Object.assign(controls, { minDistance: 0.01, maxDistance: 0.6, rotateSpeed: -0.45, enablePan: false });
    else Object.assign(controls, { minDistance: 1.2, maxDistance: 26, rotateSpeed: 0.75, enablePan: true });
    cam.fov = mode === 'visite' ? 62 : 45;
    cam.updateProjectionMatrix();
    if (instant || reduceMotion) { cam.position.copy(p); controls.target.copy(c); controls.update(); }
    else tween = { t0: performance.now(), dur: 750, p0: cam.position.clone(), p1: p, c0: controls.target.clone(), c1: c };
    $$('.pl-view').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === mode)));
    root.dataset.view = mode;
    requestRender();
  }

  /* =====================================================================
     Pointeur : sélection, déplacement, dépôt depuis le catalogue
     ===================================================================== */
  const ray = new T.Raycaster();
  const ndc = new T.Vector2();
  const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function setNdc(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
  }
  function pickItem() {
    const hits = ray.intersectObjects(itemGroup.children.filter((g) => g.visible !== false), true);
    for (const h of hits) { if (h.object.userData.uid && h.object.visible) return h; }
    return null;
  }
  function floorPoint() { const p = new T.Vector3(); return ray.ray.intersectPlane(floorPlane, p) ? p : null; }
  function wallHit() {
    const meshes = walls.map((g) => g.children[0]).filter((m) => m.visible);
    const h = ray.intersectObjects(meshes, false)[0];
    return h ? { wall: h.object.userData.wall, point: h.point } : null;
  }
  function alongOf(wall, p) { const f = wallFrame(wall); return (p.x - f.o[0]) * f.u[0] + (p.z - f.o[1]) * f.u[1]; }

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    setNdc(e);
    const hit = pickItem();
    canvas.focus({ preventScroll: true });
    if (hit && hit.object.userData.uid === selected) {
      const uid = selected;
      const it = state.items.find((o) => o.uid === uid);
      const mount = mountOf(ITEM[it.type]);
      e.stopImmediatePropagation();
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      controls.enabled = false;
      const fp = floorPoint() || new T.Vector3(it.x, 0, it.z);
      drag = { uid, ignore: overlapping(it), id: e.pointerId, ox: it.x - fp.x, oz: it.z - fp.z, oy: mount === 'wall' ? it.y - hit.point.y : 0, moved: false, sx: e.clientX, sy: e.clientY };
      root.dataset.dragging = 'true';
    } else {
      drag = { uid: null, hitUid: hit ? hit.object.userData.uid : null, id: e.pointerId, sx: e.clientX, sy: e.clientY, none: true };
    }
  }, { capture: true });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.none || e.pointerId !== drag.id) return;
    const it = state.items.find((o) => o.uid === drag.uid);
    if (!it) return;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 3) drag.moved = true;
    setNdc(e);
    const mount = mountOf(ITEM[it.type]);
    const snap = e.shiftKey ? 0.001 : 0.05;
    if (mount === 'wall') {
      const wh = wallHit();
      if (!wh) return;
      it.wall = wh.wall;
      it.along = Math.round(alongOf(wh.wall, wh.point) / snap) * snap;
      it.y = Math.round((wh.point.y + drag.oy) / snap) * snap;
      syncObject(it);
    } else {
      const fp = floorPoint();
      if (!fp) return;
      let [x, z] = clampInRoom(it, Math.round((fp.x + drag.ox) / snap) * snap, Math.round((fp.z + drag.oz) / snap) * snap, it.rot);
      if (collides(it, x, z, it.rot, drag.ignore)) {
        if (!collides(it, x, it.z, it.rot, drag.ignore)) z = it.z;
        else if (!collides(it, it.x, z, it.rot, drag.ignore)) x = it.x;
        else { selBox.material.color.set('#d63a2a'); requestRender(); return; }
      }
      selBox.material.color.set('#e07a5f');
      it.x = x; it.z = z;
      syncObject(it);
    }
    requestRender();
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.none) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) select(drag.hitUid);
    } else {
      controls.enabled = true;
      selBox.material.color.set('#e07a5f');
      if (drag.moved) { changed(); renderInspector(); }
    }
    drag = null;
    root.dataset.dragging = 'false';
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // dépôt depuis le catalogue (glisser-déposer)
  let dragType = null;
  canvas.addEventListener('dragover', (e) => { if (dragType) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; root.classList.add('is-drop'); } });
  canvas.addEventListener('dragleave', () => root.classList.remove('is-drop'));
  canvas.addEventListener('drop', (e) => {
    e.preventDefault();
    root.classList.remove('is-drop');
    const type = e.dataTransfer.getData('text/plain').replace('strata:', '') || dragType;
    if (!ITEM[type]) return;
    setNdc(e);
    if (mountOf(ITEM[type]) === 'wall') {
      const wh = wallHit();
      addItem(type, wh ? { wall: wh.wall, along: alongOf(wh.wall, wh.point) } : null);
    } else {
      const fp = floorPoint();
      addItem(type, fp ? { x: fp.x, z: fp.z } : null);
    }
    toast(`${ITEM[type].nom} ajouté.`);
    dragType = null;
  });

  // clavier
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (selected !== null) {
      const step = e.shiftKey ? 0.25 : 0.05;
      const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[k];
      if (mv) { e.preventDefault(); nudge(selected, mv[0], mv[1]); return; }
      if (k === 'r' || k === 'R') { e.preventDefault(); rotate(selected, Math.PI / 4); return; }
      if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); removeItem(selected); return; }
      if (k === 'Escape') { e.preventDefault(); select(null); return; }
    }
    const rot = { ArrowLeft: 15, ArrowRight: -15 }[k];
    if (rot !== undefined) {
      e.preventDefault();
      const off = cam.position.clone().sub(controls.target).applyAxisAngle(new T.Vector3(0, 1, 0), T.MathUtils.degToRad(rot));
      cam.position.copy(controls.target).add(off);
      controls.update();
      requestRender();
    }
    if (k === '+' || k === '=' || k === '-') { e.preventDefault(); zoom(k === '-' ? 1.15 : 1 / 1.15); }
  });
  function zoom(f) {
    const off = cam.position.clone().sub(controls.target);
    const len = clamp(off.length() * f, controls.minDistance, controls.maxDistance);
    cam.position.copy(controls.target).add(off.setLength(len));
    controls.update();
    requestRender();
  }

  /* =====================================================================
     Interface : catalogue, inspecteur, liste, pièce
     ===================================================================== */
  const catTabs = $('#plCats');
  const catGrid = $('#plGrid');
  const catSearch = $('#plSearch');
  let curCat = 'salon';
  $('#plCatCount').textContent = `— ${ITEMS.length} objets, matières au choix`;
  catTabs.innerHTML = CATS.map((c, i) => `<button class="pl-cat" role="tab" type="button" id="plcat-${c.id}" data-cat="${c.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${c.nom}</button>`).join('');
  const thumbs = {};
  function renderCatalog() {
    const q = norm(catSearch.value.trim());
    const list = ITEMS.filter((i) => (q ? norm(i.nom + ' ' + CATS.find((c) => c.id === i.cat).nom).includes(q) : i.cat === curCat));
    catGrid.innerHTML = list.length ? list.map((i) => `
      <li><button class="pl-item" type="button" draggable="true" data-type="${i.id}" aria-label="Ajouter : ${i.nom}">
        <span class="pl-item__img">${thumbs[i.id] ? `<img src="${thumbs[i.id]}" alt="">` : '<i class="pl-spin"></i>'}</span>
        <span class="pl-item__txt"><b>${i.nom}</b><small>${cm(i.w)} × ${cm(i.d)} cm</small><em>dès ${eur(Math.round(i.price * Math.min(...i.slots.map(([, , f]) => Math.min(...FAM[f].map((o) => o.k)))) / 10) * 10)} €</em></span>
        <span class="pl-item__add" aria-hidden="true">+</span>
      </button></li>`).join('') : '<li class="pl-empty">Aucun objet ne correspond.</li>';
    queueThumbs(list.map((i) => i.id));
  }
  catTabs.addEventListener('click', (e) => { const b = e.target.closest('.pl-cat'); if (b) setCat(b.dataset.cat); });
  catTabs.addEventListener('keydown', (e) => {
    const tabs = $$('.pl-cat', catTabs);
    const i = tabs.indexOf(document.activeElement);
    const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (i < 0 || !n) return;
    e.preventDefault();
    const j = (i + n + tabs.length) % tabs.length;
    setCat(tabs[j].dataset.cat);
    tabs[j].focus();
  });
  function setCat(id) {
    curCat = id;
    catSearch.value = '';
    $$('.pl-cat', catTabs).forEach((b) => { const on = b.dataset.cat === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    renderCatalog();
  }
  catSearch.addEventListener('input', renderCatalog);
  catGrid.addEventListener('click', (e) => {
    const b = e.target.closest('.pl-item');
    if (!b) return;
    addItem(b.dataset.type);
    toast(`${ITEM[b.dataset.type].nom} ajouté à la pièce.`);
  });
  catGrid.addEventListener('dragstart', (e) => {
    const b = e.target.closest('.pl-item');
    if (!b) return;
    dragType = b.dataset.type;
    e.dataTransfer.setData('text/plain', 'strata:' + b.dataset.type);
    e.dataTransfer.effectAllowed = 'copy';
  });
  catGrid.addEventListener('dragend', () => { dragType = null; root.classList.remove('is-drop'); });

  // vignettes 3D du catalogue
  let thumbR = null, thumbScene = null, thumbCam = null;
  const thumbQueue = [];
  let thumbBusy = false;
  function queueThumbs(ids) {
    ids.forEach((id) => { if (!thumbs[id] && !thumbQueue.includes(id)) thumbQueue.push(id); });
    if (!thumbBusy) pumpThumbs();
  }
  function pumpThumbs() {
    const id = thumbQueue.shift();
    if (!id) { thumbBusy = false; return; }
    thumbBusy = true;
    try {
      if (!thumbR) {
        const c = document.createElement('canvas');
        thumbR = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
        thumbR.setSize(176, 176, false);
        S.setupRenderer(thumbR);
        thumbR.shadowMap.enabled = false;
        thumbScene = new T.Scene();
        if (T.RoomEnvironment) thumbScene.environment = new T.PMREMGenerator(thumbR).fromScene(new T.RoomEnvironment(), 0.04).texture;
        const l = new T.DirectionalLight('#ffffff', 2.4); l.position.set(-2, 4, 3); thumbScene.add(l, new T.HemisphereLight('#ffffff', '#999088', 0.8));
        thumbCam = new T.PerspectiveCamera(30, 1, 0.01, 50);
      }
      const def = ITEM[id];
      const g = makeObject({ uid: -1, type: id, mats: Object.fromEntries(def.slots.map((s) => [s[0], s[3]])) });
      thumbScene.add(g);
      const bb = new T.Box3().setFromObject(g);
      const c = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3());
      const r = Math.max(sz.x, sz.y, sz.z);
      const dir = mountOf(def) === 'wall' ? new T.Vector3(0.45, 0.25, 1) : new T.Vector3(1, 0.85, 1.25);
      thumbCam.position.copy(c).add(dir.normalize().multiplyScalar(r * 2.1));
      thumbCam.lookAt(c);
      thumbR.render(thumbScene, thumbCam);
      thumbs[id] = thumbR.domElement.toDataURL('image/png');
      thumbScene.remove(g);
      const img = catGrid.querySelector(`.pl-item[data-type="${id}"] .pl-item__img`);
      if (img) img.innerHTML = `<img src="${thumbs[id]}" alt="">`;
    } catch (err) { thumbs[id] = ''; }
    setTimeout(pumpThumbs, 16);
  }

  // inspecteur
  const insp = $('#plInspector');
  function swatchRow(fam, cur, attr) {
    return `<div class="pl-sw">${FAM[fam].map((o) => `<button type="button" class="pl-sw__b" ${attr}="${o.id}" aria-pressed="${o.id === cur}" title="${o.nom}" aria-label="${o.nom}" style="background:${swatch(fam, o)}"></button>`).join('')}</div>`;
  }
  function renderInspector() {
    const it = state.items.find((o) => o.uid === selected);
    if (!it) {
      insp.dataset.mode = 'room';
      const r = state.room;
      insp.innerHTML = `
        <p class="pl-insp__kicker">La pièce</p>
        <h3 class="pl-insp__title">Séjour · ${(r.w * r.d).toFixed(1).replace('.', ',')} m²</h3>
        <div class="pl-range"><label for="plW">Largeur <output>${mfmt(r.w)}</output></label><input type="range" id="plW" min="3" max="9" step="0.1" value="${r.w}"></div>
        <div class="pl-range"><label for="plD">Profondeur <output>${mfmt(r.d)}</output></label><input type="range" id="plD" min="3" max="8" step="0.1" value="${r.d}"></div>
        <div class="pl-range"><label for="plH">Hauteur sous plafond <output>${mfmt(r.h)}</output></label><input type="range" id="plH" min="2.4" max="3.6" step="0.05" value="${r.h}"></div>
        <p class="pl-slot__label">Sol <span>${opt('sol', r.sol).nom}</span></p>${swatchRow('sol', r.sol, 'data-sol')}
        <p class="pl-slot__label">Murs <span>${opt('mur', r.mur).nom}</span></p>${swatchRow('mur', r.mur, 'data-mur')}
        <p class="pl-slot__label">Modèles prêts à l'emploi</p>
        <div class="pl-presets">${Object.keys(PRESETS).map((k) => `<button type="button" class="btn btn--sm" data-preset="${k}">${PRESETS[k].nom}</button>`).join('')}</div>
        <button type="button" class="btn btn--sm btn--ghost pl-clear" id="plClear">Vider la pièce</button>
        <p class="pl-insp__hint">Astuce : cliquez un meuble dans la vue pour changer ses matières.</p>`;
      return;
    }
    const def = ITEM[it.type];
    const mount = mountOf(def);
    insp.dataset.mode = 'item';
    insp.innerHTML = `
      <button type="button" class="pl-back" id="plBack">← La pièce</button>
      <p class="pl-insp__kicker">${CATS.find((c) => c.id === def.cat).nom}</p>
      <h3 class="pl-insp__title" id="plItemName">${def.nom}</h3>
      <p class="pl-insp__meta">${cm(def.w)} × ${cm(def.d)} × ${cm(def.h)} cm · <b id="plItemPrice">${eur(priceOf(it))} €</b></p>
      ${def.slots.map(([key, lab, fam]) => `<div class="pl-slot" data-slot="${key}"><p class="pl-slot__label">${lab} <span>${opt(fam, it.mats[key]).nom}</span></p>${swatchRow(fam, it.mats[key], 'data-opt')}</div>`).join('')}
      ${mount === 'wall' ? `<div class="pl-range"><label for="plElev">Hauteur de pose <output>${mfmt(it.y)}</output></label><input type="range" id="plElev" min="0" max="${(state.room.h - def.h - 0.02).toFixed(2)}" step="0.05" value="${it.y}"></div>` : ''}
      <div class="pl-actions">
        ${mount !== 'wall' ? '<button type="button" class="btn btn--sm" data-act="rotl" aria-label="Tourner de 45 degrés vers la gauche">⟲ 45°</button><button type="button" class="btn btn--sm" data-act="rotr" aria-label="Tourner de 45 degrés vers la droite">⟳ 45°</button>' : ''}
        <button type="button" class="btn btn--sm" data-act="dup">Dupliquer</button>
        <button type="button" class="btn btn--sm pl-del" data-act="del">Supprimer</button>
      </div>
      <div class="pl-pad" role="group" aria-label="Déplacer l'objet de 5 cm">
        <button type="button" data-mv="0,-1" aria-label="Déplacer vers le fond">↑</button>
        <button type="button" data-mv="-1,0" aria-label="Déplacer vers la gauche">←</button>
        <button type="button" data-mv="1,0" aria-label="Déplacer vers la droite">→</button>
        <button type="button" data-mv="0,1" aria-label="Déplacer vers l'avant">↓</button>
      </div>
      <p class="pl-insp__hint">Glissez l'objet dans la vue pour le déplacer${mount === 'wall' ? ' le long des murs' : ''}. Clavier : flèches, R pour tourner, Suppr.</p>`;
  }
  insp.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const it = state.items.find((o) => o.uid === selected);
    if (b.id === 'plBack') { select(null); return; }
    if (b.id === 'plClear') { state.items.slice().forEach((o) => { itemGroup.remove(objects.get(o.uid)); objects.delete(o.uid); }); state.items = []; select(null); changed(); toast('Pièce vidée.'); return; }
    if (b.dataset.preset) { loadPreset(b.dataset.preset); toast(`Modèle « ${PRESETS[b.dataset.preset].nom} » chargé.`); return; }
    if (b.dataset.sol) { state.room.sol = b.dataset.sol; buildRoom(); renderInspector(); changed(); return; }
    if (b.dataset.mur) { state.room.mur = b.dataset.mur; buildRoom(); renderInspector(); changed(); return; }
    if (!it) return;
    if (b.dataset.opt) {
      const key = b.closest('.pl-slot').dataset.slot;
      it.mats[key] = b.dataset.opt;
      syncObject(it, true);
      renderInspector();
      changed();
      const nb = insp.querySelector(`.pl-slot[data-slot="${key}"] [data-opt="${b.dataset.opt}"]`);
      if (nb) nb.focus();
      return;
    }
    if (b.dataset.mv) { const [x, z] = b.dataset.mv.split(',').map(Number); nudge(it.uid, x * 0.05, z * 0.05); return; }
    const act = b.dataset.act;
    if (act === 'rotl') rotate(it.uid, Math.PI / 4);
    if (act === 'rotr') rotate(it.uid, -Math.PI / 4);
    if (act === 'dup') { duplicate(it.uid); toast('Objet dupliqué.'); }
    if (act === 'del') removeItem(it.uid);
  });
  insp.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'plElev') {
      const it = state.items.find((o) => o.uid === selected);
      it.y = +t.value; syncObject(it); t.previousElementSibling.querySelector('output').textContent = mfmt(it.y); changed(); return;
    }
    const key = { plW: 'w', plD: 'd', plH: 'h' }[t.id];
    if (!key) return;
    state.room[key] = +t.value;
    t.previousElementSibling.querySelector('output').textContent = mfmt(+t.value);
    insp.querySelector('.pl-insp__title').textContent = `Séjour · ${(state.room.w * state.room.d).toFixed(1).replace('.', ',')} m²`;
    buildRoom();
    state.items.forEach((it) => {
      if (mountOf(ITEM[it.type]) !== 'wall') [it.x, it.z] = clampInRoom(it, it.x, it.z, it.rot);
      syncObject(it);
    });
    changed();
  });

  // liste et résumé
  const listEl = $('#plList');
  function renderList() {
    listEl.innerHTML = state.items.length ? state.items.map((it) => {
      const def = ITEM[it.type];
      const mats = def.slots.map(([k, , f]) => opt(f, it.mats[k]).nom).join(' · ');
      return `<li class="${it.uid === selected ? 'is-sel' : ''}"><button type="button" class="pl-row" data-uid="${it.uid}" aria-pressed="${it.uid === selected}"><b>${def.nom}</b><small>${mats}</small></button><span class="pl-row__price">${eur(priceOf(it))} €</span><button type="button" class="pl-row__del" data-del="${it.uid}" aria-label="Supprimer ${def.nom}">×</button></li>`;
    }).join('') : '<li class="pl-empty">La pièce est vide : ajoutez un objet depuis le catalogue.</li>';
  }
  listEl.addEventListener('click', (e) => {
    const r = e.target.closest('.pl-row');
    if (r) { select(+r.dataset.uid); return; }
    const d = e.target.closest('.pl-row__del');
    if (d) removeItem(+d.dataset.del);
  });
  function stats() {
    const floorArea = state.room.w * state.room.d;
    const used = state.items.filter((o) => mountOf(ITEM[o.type]) === 'floor').reduce((s, o) => s + ITEM[o.type].w * ITEM[o.type].d, 0);
    const pct = Math.min(100, Math.round((used / floorArea) * 100));
    const n = state.items.length;
    $('#plCount').textContent = `${n} objet${n > 1 ? 's' : ''}`;
    $('#plOcc').textContent = `${pct} % du sol`;
    $('#plOcc').classList.toggle('is-warn', pct > 45);
    $('#plBudget').textContent = `${eur(state.items.reduce((s, o) => s + priceOf(o), 0))} €`;
    const ip = $('#plItemPrice');
    const it = state.items.find((o) => o.uid === selected);
    if (ip && it) ip.textContent = `${eur(priceOf(it))} €`;
  }
  function updateDims() {
    dimEls.w.textContent = mfmt(state.room.w);
    dimEls.d.textContent = mfmt(state.room.d);
  }

  /* ---------- Sauvegarde ---------- */
  const KEY = 'strata-pieces-v1';
  let saveTimer;
  function changed() {
    stats();
    renderList();
    updateDims();
    requestRender();
    clearTimeout(saveTimer);
    $('#plSaved').textContent = 'Enregistrement…';
    saveTimer = setTimeout(save, 250);
  }
  function save() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(state)); $('#plSaved').textContent = 'Enregistré automatiquement'; } catch (e) { $('#plSaved').textContent = ''; }
  }
  window.addEventListener('pagehide', save);
  function loadState(s) {
    state.items.forEach((o) => { itemGroup.remove(objects.get(o.uid)); objects.delete(o.uid); });
    state = { room: { ...DEFAULT_ROOM, ...s.room }, items: [] };
    buildRoom();
    s.items.forEach((o) => {
      if (!ITEM[o.type]) return;
      const def = ITEM[o.type];
      const it = { ...o, uid: uidSeq++, mats: { ...Object.fromEntries(def.slots.map((sl) => [sl[0], sl[3]])), ...(o.mats || {}) } };
      state.items.push(it);
      syncObject(it, true);
    });
    select(null);
    changed();
  }

  /* ---------- Modèles ---------- */
  const W = (type, wall, along, y, mats) => ({ type, wall, along, y, mats });
  const F = (type, x, z, rot = 0, mats) => ({ type, x, z, rot, mats });
  const PRESETS = {
    salon: { nom: 'Salon', room: { w: 6, d: 4.6, h: 2.8, sol: 'parquet-chene', mur: 'blanc' }, items: [
      F('tapis', 0.1, 0.2, Math.PI / 2), F('canape', -1.2, 0.2, Math.PI / 2), F('table-basse', 0.2, 0.2, Math.PI / 2), F('fauteuil', 0.95, -1.3, 0.35), F('fauteuil', 0.75, 1.75, Math.PI - 0.35, { tissu: 'velours-sauge' }),
      F('meuble-tv', 2.77, 0.2, -Math.PI / 2), W('tv', 1, 0.2, 0.98), F('bibliotheque', 1.75, -2.12), F('olivier', 0.0, -1.85), F('plante', 2.6, 1.95), F('lampadaire', -1.25, 1.85),
      W('tableau', 3, -0.2, 1.3), W('rideaux', 0, 0, 0.0), F('table-appoint', -1.25, -1.3), { type: 'suspension', x: 0.2, z: 0.2, rot: 0 }] },
    chambre: { nom: 'Chambre', room: { w: 4.6, d: 4.2, h: 2.7, sol: 'chevron-noyer', mur: 'sauge' }, items: [
      F('tapis', 0, -0.2, 0, { laine: 'berbere' }), F('lit-double', 0, -0.95, 0), F('chevet', -1.2, -1.86), F('chevet', 1.2, -1.86), F('armoire', 1.95, 0.9, -Math.PI / 2),
      F('commode', -1.65, 1.8, Math.PI), W('miroir', 2, 1.65, 1.25), F('plante', -1.9, -1.4), W('tableau', 0, 0, 1.45, { toile: 'collines' }), F('fauteuil', -1.6, 0.6, Math.PI / 2 + 0.5, { tissu: 'bouclette' }), { type: 'suspension', x: 0, z: 0.2, rot: 0 }] },
    repas: { nom: 'Cuisine & repas', room: { w: 6.4, d: 4.8, h: 2.8, sol: 'terrazzo', mur: 'blanc' }, items: [
      F('cuisine', -1.4, -2.08), F('frigo', 0.45, -2.03), F('ilot', -1.4, -0.45), F('tabouret', -2.0, 0.3), F('tabouret', -1.4, 0.3), F('tabouret', -0.8, 0.3),
      F('table-manger', 1.65, 0.9, Math.PI / 2), F('chaise', 1.12, 0.3, Math.PI / 2), F('chaise', 1.12, 1.4, Math.PI / 2), F('chaise', 2.18, 0.3, -Math.PI / 2), F('chaise', 2.18, 1.4, -Math.PI / 2),
      F('olivier', 2.75, -1.9), W('tableau', 1, 0.9, 1.35, { toile: 'nuit' }), { type: 'suspension', x: 1.65, z: 0.5, rot: 0 }, { type: 'suspension', x: 1.65, z: 1.3, rot: 0 }] },
    bureau: { nom: 'Bureau', room: { w: 4.2, d: 3.6, h: 2.7, sol: 'beton-cire', mur: 'bleu' }, items: [
      F('tapis', 0.2, 0.3, 0, { laine: 'sable' }), F('bureau', 0, -1.4), F('chaise-bureau', 0, -0.8, Math.PI), F('bibliotheque', -1.88, 0.1, Math.PI / 2, { fond: 'blanc' }), F('fauteuil', 1.35, 0.9, -Math.PI / 4 * 3, { tissu: 'cuir-cognac' }),
      F('lampadaire', 1.8, 1.4), F('plante', -1.75, 1.45), W('etagere', 1, 0, 1.5), W('tableau', 2, 0, 1.35, { toile: 'soleil' })] },
    bain: { nom: 'Salle de bain', room: { w: 3.8, d: 3.2, h: 2.6, sol: 'marbre', mur: 'beton' }, items: [
      F('baignoire', -0.6, -1.05), F('douche', 1.27, -1.1), F('lavabo', -1.6, 0.6, Math.PI / 2), F('wc', 1.6, 0.9, -Math.PI / 2), W('miroir', 3, -0.6, 1.25), W('serviettes', 2, 0.6, 0.7), F('plante', 0.9, 1.25)] }
  };
  function loadPreset(k) {
    const p = PRESETS[k];
    loadState({ room: p.room, items: p.items.map((i) => ({ ...i, mats: i.mats || {} })) });
    setView(viewMode === 'visite' ? 'visite' : viewMode, false);
  }

  /* ---------- Barre d'outils ---------- */
  $$('.pl-view').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  $('#plAuto').addEventListener('click', (e) => {
    controls.autoRotate = !controls.autoRotate;
    controls.autoRotateSpeed = viewMode === 'visite' ? -1.2 : 1.2;
    e.currentTarget.setAttribute('aria-pressed', String(controls.autoRotate));
    requestRender();
  });
  $('#plZoomIn').addEventListener('click', () => zoom(1 / 1.2));
  $('#plZoomOut').addEventListener('click', () => zoom(1.2));
  $('#plGridBtn').addEventListener('click', (e) => {
    const on = root.dataset.grid !== 'on';
    root.dataset.grid = on ? 'on' : 'off';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    if (on) addGrid(); else if (grid) { scene.remove(grid); grid = null; }
    requestRender();
  });
  $('#plListBtn').addEventListener('click', (e) => {
    const open = listEl.hidden;
    listEl.hidden = !open;
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  $('#plShot').addEventListener('click', () => {
    selBox.visible = false; label.hidden = true;
    cutaway();
    renderer.render(scene, cam);
    const a = document.createElement('a');
    a.href = renderer.domElement.toDataURL('image/png');
    a.download = 'strata-piece-3d.png';
    document.body.appendChild(a); a.click(); a.remove();
    requestRender();
    toast('Capture enregistrée.');
  });
  $('#plReset').addEventListener('click', () => { loadPreset('salon'); toast('Pièce réinitialisée.'); });
  new MutationObserver(syncBg).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- Démarrage ---------- */
  syncBg();
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  if (saved && saved.room && Array.isArray(saved.items)) loadState(saved); else loadPreset('salon');
  resize();
  setView('perspective', true);
  renderCatalog();
  root.dataset.state = 'ready';
  requestAnimationFrame(frame);
})();
