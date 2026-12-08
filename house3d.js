/* Strata — maquettes 3D des projets (Three.js)
   Chaque projet est construit pièce par pièce : terrain, socle, murs, vitrages,
   volumes, toiture, détails et paysage. La même maquette sert au rendu réaliste
   et au plan au trait. */
(function (global) {
  'use strict';
  const T = global.THREE;

  /* ---------- Aléatoire reproductible ---------- */
  let seed = 7;
  const reseed = (s) => { seed = s % 2147483647 || 7; };
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const hash = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };

  /* ---------- Textures procédurales ---------- */
  const texCache = {};
  function canvasTex(key, size, draw, srgb = true) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const keep = seed;
    reseed(key.length * 131 + size);
    draw(g, size);
    seed = keep;
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.encoding = T.sRGBEncoding;
    texCache[key] = t;
    return t;
  }
  const shadeHex = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  function speckle(g, s, n, rmin, rmax, colors, alpha) {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = alpha * (0.3 + rnd() * 0.7);
      g.fillStyle = colors[Math.floor(rnd() * colors.length)];
      const r = rmin + rnd() * (rmax - rmin);
      g.beginPath();
      g.arc(rnd() * s, rnd() * s, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  const TEX = {
    plaster: (c) => canvasTex('plaster' + c, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      speckle(g, s, 9000, 0.4, 1.4, [shadeHex(c, 0.93), shadeHex(c, 1.04)], 0.5);
      speckle(g, s, 40, 20, 70, [shadeHex(c, 0.97), shadeHex(c, 1.02)], 0.25);
    }),
    concrete: (c) => canvasTex('concrete' + c, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      speckle(g, s, 60, 20, 90, [shadeHex(c, 0.92), shadeHex(c, 1.05)], 0.22);
      speckle(g, s, 14000, 0.4, 1.3, [shadeHex(c, 0.85), shadeHex(c, 1.08)], 0.45);
      g.strokeStyle = shadeHex(c, 0.86); g.globalAlpha = 0.55; g.lineWidth = 1.2;
      for (let y = 0; y <= s; y += s / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); }
      for (let x = 0; x <= s; x += s / 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke(); }
      g.globalAlpha = 0.6; g.fillStyle = shadeHex(c, 0.8);
      for (let y = s / 8; y < s; y += s / 4) for (let x = s / 8; x < s; x += s / 4) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }),
    boards: (c) => canvasTex('boards' + c, 512, (g, s) => {
      const n = 8, w = s / n;
      for (let i = 0; i < n; i++) {
        g.fillStyle = shadeHex(c, 0.86 + rnd() * 0.28); g.fillRect(i * w, 0, w, s);
        g.strokeStyle = shadeHex(c, 0.78); g.globalAlpha = 0.35;
        for (let k = 0; k < 9; k++) {
          const x0 = i * w + rnd() * w; g.lineWidth = 0.6 + rnd();
          g.beginPath(); g.moveTo(x0, 0);
          for (let y = 0; y <= s; y += 16) g.lineTo(x0 + Math.sin(y * 0.02 + k) * 2.5, y);
          g.stroke();
        }
        g.globalAlpha = 1;
        g.fillStyle = shadeHex(c, 0.42); g.fillRect(i * w, 0, 3, s);
      }
    }),
    planks: (c) => canvasTex('planks' + c, 1024, (g, s) => {
      const rows = 10, h = s / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rnd() * 300;
        while (x < s) {
          const len = 260 + rnd() * 340;
          g.fillStyle = shadeHex(c, 0.9 + rnd() * 0.18); g.fillRect(x, r * h, len, h);
          g.strokeStyle = shadeHex(c, 0.7); g.globalAlpha = 0.3;
          for (let k = 0; k < 6; k++) {
            const y0 = r * h + rnd() * h; g.lineWidth = 0.5 + rnd();
            g.beginPath(); g.moveTo(x, y0);
            for (let xx = x; xx < x + len; xx += 20) g.lineTo(xx, y0 + Math.sin(xx * 0.015 + k) * 2);
            g.stroke();
          }
          g.globalAlpha = 0.9; g.fillStyle = shadeHex(c, 0.5);
          g.fillRect(x, r * h, 2, h); g.fillRect(x, r * h, len, 2);
          g.globalAlpha = 1;
          x += len;
        }
      }
    }),
    brick: (c) => canvasTex('brick' + c, 512, (g, s) => {
      g.fillStyle = '#cfc4b4'; g.fillRect(0, 0, s, s);
      const bh = s / 16, bw = s / 4;
      for (let r = 0; r < 16; r++) {
        const off = (r % 2) * bw / 2;
        for (let i = -1; i < 5; i++) {
          g.fillStyle = shadeHex(c, 0.75 + rnd() * 0.4);
          g.fillRect(i * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
        }
      }
      speckle(g, s, 5000, 0.4, 1.2, ['#3a2018', '#e8b89a'], 0.25);
    }),
    tiles: (c) => canvasTex('tiles' + c, 512, (g, s) => {
      const n = 4, w = s / n;
      g.fillStyle = shadeHex(c, 0.7); g.fillRect(0, 0, s, s);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        g.fillStyle = shadeHex(c, 0.92 + rnd() * 0.14);
        g.fillRect(i * w + 2, j * w + 2, w - 4, w - 4);
      }
      speckle(g, s, 6000, 0.4, 1.2, [shadeHex(c, 0.85), shadeHex(c, 1.06)], 0.4);
    }),
    seams: (c) => canvasTex('seams' + c, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += s / 8) {
        g.fillStyle = shadeHex(c, 1.35); g.fillRect(x, 0, 3, s);
        g.fillStyle = shadeHex(c, 0.6); g.fillRect(x + 3, 0, 2, s);
      }
      speckle(g, s, 3000, 0.4, 1, [shadeHex(c, 0.9), shadeHex(c, 1.1)], 0.3);
    }),
    grass: () => canvasTex('grass', 512, (g, s) => {
      g.fillStyle = '#58682f'; g.fillRect(0, 0, s, s);
      speckle(g, s, 80, 20, 60, ['#6b8746', '#56703a', '#738c4c'], 0.35);
      for (let i = 0; i < 26000; i++) {
        g.strokeStyle = ['#4a5e2a', '#76884a', '#62743a', '#8a9a58', '#4f6230', '#9a9660'][Math.floor(rnd() * 5)];
        g.globalAlpha = 0.5 + rnd() * 0.5; g.lineWidth = 1;
        const x = rnd() * s, y = rnd() * s;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4); g.stroke();
      }
      g.globalAlpha = 1;
    }),
    leaves: (c) => canvasTex('leaves' + c, 256, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      speckle(g, s, 2500, 1, 4, [shadeHex(c, 0.6), shadeHex(c, 1.3), shadeHex(c, 0.85)], 0.7);
    }),
    fabric: (c) => canvasTex('fabric' + c, 256, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      g.globalAlpha = 0.12;
      for (let i = 0; i < s; i += 2) { g.fillStyle = i % 4 ? '#000' : '#fff'; g.fillRect(i, 0, 1, s); g.fillRect(0, i, s, 1); }
      g.globalAlpha = 1;
      speckle(g, s, 2000, 0.4, 1, [shadeHex(c, 0.85), shadeHex(c, 1.12)], 0.4);
    }),
    rug: (c) => canvasTex('rug' + c, 512, (g, s) => {
      g.fillStyle = c; g.fillRect(0, 0, s, s);
      g.strokeStyle = shadeHex(c, 0.7); g.lineWidth = 10; g.strokeRect(30, 30, s - 60, s - 60);
      g.lineWidth = 3; g.strokeRect(56, 56, s - 112, s - 112);
      speckle(g, s, 9000, 0.4, 1.2, [shadeHex(c, 0.85), shadeHex(c, 1.12)], 0.5);
    }),
    art: (a, b) => canvasTex('art' + a + b, 256, (g, s) => {
      g.fillStyle = '#f1ece3'; g.fillRect(0, 0, s, s);
      g.fillStyle = a; g.beginPath(); g.arc(s * 0.38, s * 0.42, s * 0.24, 0, 7); g.fill();
      g.fillStyle = b; g.fillRect(s * 0.45, s * 0.5, s * 0.36, s * 0.3);
      g.strokeStyle = '#2a2723'; g.lineWidth = 3; g.beginPath(); g.moveTo(s * 0.1, s * 0.8); g.lineTo(s * 0.9, s * 0.62); g.stroke();
    }),
    interior: () => canvasTex('interior', 512, (g, s) => {
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#3b3a37'); gr.addColorStop(0.55, '#24231f'); gr.addColorStop(0.75, '#4a4136'); gr.addColorStop(1, '#5d5143');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 3; i++) {
        const x = s * (0.15 + i * 0.33), y = s * 0.12;
        const rg = g.createRadialGradient(x, y, 2, x, y, s * 0.22);
        rg.addColorStop(0, 'rgba(255,214,160,.85)'); rg.addColorStop(1, 'rgba(255,214,160,0)');
        g.fillStyle = rg; g.fillRect(0, 0, s, s);
      }
      g.fillStyle = 'rgba(230,220,200,.10)'; g.fillRect(s * 0.85, 0, s * 0.08, s);
    }),
    leafCard: (c) => canvasTex('leafCard' + c, 256, (g, s) => {
      g.clearRect(0, 0, s, s);
      for (let i = 0; i < 420; i++) {
        const a = rnd() * Math.PI * 2, d = Math.pow(rnd(), 0.7) * s * 0.44;
        const x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d;
        g.save(); g.translate(x, y); g.rotate(rnd() * Math.PI * 2);
        g.fillStyle = shadeHex(c, 0.6 + rnd() * 0.75);
        g.beginPath(); g.ellipse(0, 0, 3 + rnd() * 5, 1.6 + rnd() * 2.2, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }),
    sky: () => canvasTex('sky', 1024, (g, s) => {
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#5f93c9'); gr.addColorStop(0.45, '#8fb6dc'); gr.addColorStop(0.8, '#cfdfea'); gr.addColorStop(1, '#ece6d8');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 26; i++) {
        const x = rnd() * s, y = s * (0.08 + rnd() * 0.45), w = 60 + rnd() * 180;
        for (let k = 0; k < 14; k++) {
          const cx = x + (rnd() - 0.5) * w, cy = y + (rnd() - 0.5) * w * 0.18, r = w * (0.12 + rnd() * 0.18);
          const rg = g.createRadialGradient(cx, cy, 1, cx, cy, r);
          rg.addColorStop(0, 'rgba(255,255,255,.32)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = rg; g.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
      }
    }),
    asphalt: () => canvasTex('asphalt', 512, (g, s) => {
      g.fillStyle = '#55575a'; g.fillRect(0, 0, s, s);
      speckle(g, s, 16000, 0.4, 1.4, ['#3f4144', '#6a6c70', '#4b4d50'], 0.6);
    }),
    gravel: () => canvasTex('gravel', 512, (g, s) => {
      g.fillStyle = '#cbbfa8'; g.fillRect(0, 0, s, s);
      speckle(g, s, 14000, 0.8, 2.4, ['#b3a68f', '#ddd2bd', '#a59881', '#e8dfcd'], 0.8);
    })
  };

  /* ---------- Matériaux ---------- */
  const matCache = {};
  function M(key, make) { return matCache[key] || (matCache[key] = make()); }
  const std = (o) => new T.MeshStandardMaterial(Object.assign({ envMapIntensity: 0.16 }, o));
  const MAT = {
    render: (c = '#efeae1') => M('render' + c, () => std({ color: '#ffffff', map: TEX.plaster(c), roughness: 0.92 })),
    concrete: (c = '#c8c3ba') => M('concrete' + c, () => std({ color: '#ffffff', map: TEX.concrete(c), roughness: 0.88 })),
    boards: (c = '#9a6440') => M('boards' + c, () => std({ color: '#ffffff', map: TEX.boards(c), roughness: 0.8 })),
    planks: (c = '#a8774f') => M('planks' + c, () => std({ color: '#ffffff', map: TEX.planks(c), roughness: 0.65 })),
    brick: (c = '#a65a3f') => M('brick' + c, () => std({ color: '#ffffff', map: TEX.brick(c), roughness: 0.9 })),
    tiles: (c = '#d9d1c3') => M('tiles' + c, () => std({ color: '#ffffff', map: TEX.tiles(c), roughness: 0.8 })),
    roof: (c = '#3b3d40') => M('roof' + c, () => std({ color: '#ffffff', map: TEX.seams(c), roughness: 0.5, metalness: 0.45 })),
    metal: (c = '#2a2a2c') => M('metal' + c, () => std({ color: c, roughness: 0.42, metalness: 0.65 })),
    paint: (c) => M('paint' + c, () => std({ color: c, roughness: 0.6 })),
    glass: () => M('glass', () => new T.MeshPhysicalMaterial({ color: '#ffffff', map: TEX.interior(), roughness: 0.02, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.75 })),
    winGlass: () => M('winGlass', () => new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.12, envMapIntensity: 0.4, depthWrite: false })),
    glow: (c = '#ffd9a0') => M('glow' + c, () => std({ color: '#2a2016', emissive: c, emissiveIntensity: 0.55, roughness: 0.9 })),
    water: () => M('water', () => new T.MeshPhysicalMaterial({ color: '#1f9bbf', roughness: 0.03, metalness: 0.15, clearcoat: 1, transparent: true, opacity: 0.93, envMapIntensity: 0.6 })),
    poolTile: () => M('poolTile', () => std({ color: '#ffffff', map: TEX.tiles('#7cc7dc'), roughness: 0.5 })),
    grass: () => M('grass', () => std({ color: '#ffffff', map: TEX.grass(), roughness: 1 })),
    leaves: (c) => M('leaves' + c, () => std({ color: '#ffffff', map: TEX.leaves(c), roughness: 0.95 })),
    trunk: () => M('trunk', () => std({ color: '#5a4636', roughness: 0.95 })),
    fabric: (c) => M('fabric' + c, () => std({ color: '#ffffff', map: TEX.fabric(c), roughness: 1 })),
    rug: (c) => M('rug' + c, () => std({ color: '#ffffff', map: TEX.rug(c), roughness: 1 })),
    asphalt: () => M('asphalt', () => std({ color: '#ffffff', map: TEX.asphalt(), roughness: 0.95 })),
    gravel: () => M('gravel', () => std({ color: '#ffffff', map: TEX.gravel(), roughness: 1 })),
    hill: (c) => M('hill' + c, () => std({ color: c, roughness: 1 }))
  };

  /* ---------- Géométrie ---------- */
  function worldUV(geo, scale) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let u, v;
      if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); }
      else if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
      else { u = p.getX(i); v = p.getY(i); }
      uv.setXY(i, u / scale, v / scale);
    }
    uv.needsUpdate = true;
    return geo;
  }
  function mesh(geo, mat, cast = true) {
    const m = new T.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }
  /** Boîte définie par ses bornes ; pivot à la base pour la croissance. */
  function box(x0, x1, y0, y1, z0, z1, mat, uv = 2, cast = true) {
    const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    worldUV(g, uv);
    g.translate(0, -y0, 0);
    const m = mesh(g, mat, cast);
    m.position.y = y0;
    return m;
  }
  function rbox(w, h, d, r, mat) {
    const g = T.RoundedBoxGeometry ? new T.RoundedBoxGeometry(w, h, d, 4, r) : new T.BoxGeometry(w, h, d);
    return mesh(g, mat);
  }
  /** Prisme extrudé selon z à partir d'un profil (x, y). */
  function prism(points, z0, z1, mat, uv = 2) {
    const sh = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false });
    g.translate(0, 0, z0);
    g.computeVertexNormals();
    worldUV(g, uv);
    return mesh(g, mat);
  }

  /* ---------- Constructeur de maquette ---------- */
  function Builder() {
    this.group = new T.Group();
    this.parts = [];
    this.trees = [];
  }
  Builder.prototype.add = function (obj, stage, anim = 'grow') {
    obj.userData.stage = stage;
    obj.userData.anim = anim;
    obj.userData.base = { y: obj.position.y, sx: obj.scale.x, sy: obj.scale.y, sz: obj.scale.z };
    this.group.add(obj);
    this.parts.push(obj);
    return obj;
  };

  function blob(r, detail, mat) {
    const g = new T.IcosahedronGeometry(r, detail);
    const p = g.attributes.position, nrm = g.attributes.normal;
    const v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i));
      const k = 1 + (hash(Math.round(v.x * 50), Math.round(v.y * 50), Math.round(v.z * 50)) - 0.5) * 0.34;
      v.multiplyScalar(k);
      p.setXYZ(i, v.x, v.y * 0.9, v.z);
      v.normalize();
      nrm.setXYZ(i, v.x, v.y, v.z);
    }
    return mesh(g, mat);
  }
  const GREENS = ['#56713a', '#61793f', '#4b6634', '#6b8445', '#4f6a3a'];
  /** Feuillage : noyau sombre + cartes de feuilles fusionnées, normales radiales. */
  function foliage(r, col, count = 7, sx = 1, sy = 0.85) {
    const grp = new T.Group();
    const core = blob(r * 0.5, 2, MAT.leaves(shadeHexHex(col, 0.55)));
    core.scale.set(sx, sy, sx);
    grp.add(core);
    const pos = [], nor = [], uvs = [];
    const q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), c = new T.Vector3();
    for (let k = 0; k < count; k++) {
      const a = rnd() * Math.PI * 2, el = (rnd() - 0.35) * Math.PI * 0.8, d = r * (0.25 + rnd() * 0.45);
      c.set(Math.cos(a) * Math.cos(el) * d * sx, Math.sin(el) * d * sy, Math.sin(a) * Math.cos(el) * d * sx);
      const cr = r * (0.55 + rnd() * 0.35);
      for (let j = 0; j < 14; j++) {
        e.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI); q.setFromEuler(e);
        const pg = new T.PlaneGeometry(cr * 1.6, cr * 1.6).toNonIndexed();
        const off = new T.Vector3((rnd() - 0.5) * cr * 0.6, (rnd() - 0.5) * cr * 0.6, (rnd() - 0.5) * cr * 0.6).add(c);
        const P = pg.attributes.position, U = pg.attributes.uv;
        for (let i = 0; i < P.count; i++) {
          v.set(P.getX(i), P.getY(i), P.getZ(i)).applyQuaternion(q).add(off);
          pos.push(v.x, v.y, v.z);
          const n = v.clone(); n.y += r * 0.25; n.normalize();
          nor.push(n.x, n.y, n.z);
          uvs.push(U.getX(i), U.getY(i));
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    const key = 'card' + col;
    const mat = M(key, () => std({ map: TEX.leafCard(col), alphaTest: 0.5, side: T.DoubleSide, roughness: 0.85 }));
    const leaves = mesh(g, mat);
    leaves.customDepthMaterial = M(key + 'd', () => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: TEX.leafCard(col), alphaTest: 0.5 }));
    grp.add(leaves);
    return grp;
  }
  function shadeHexHex(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (x) => Math.max(0, Math.min(255, Math.round(x * k))).toString(16).padStart(2, '0');
    return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
  }
  function tree(B, x, z, h, r, kind = 'round', stage = 8) {
    const grp = new T.Group();
    grp.position.set(x, 0, z);
    const col = kind === 'olive' ? ['#8d9c6c', '#97a576', '#84955f'][Math.floor(rnd() * 3)] : GREENS[Math.floor(rnd() * GREENS.length)];
    if (kind === 'pine') {
      grp.add(mesh(new T.CylinderGeometry(0.14, 0.24, h * 0.62, 8).translate(0, h * 0.31, 0), MAT.trunk()));
      for (let i = 0; i < 3; i++) {
        const f = foliage(r * (0.95 - i * 0.2), '#3e5a33', 6, 1.25, 0.45);
        f.position.y = h * (0.62 + i * 0.12);
        grp.add(f);
      }
    } else if (kind === 'cypress') {
      grp.add(mesh(new T.CylinderGeometry(0.1, 0.14, h * 0.2, 6).translate(0, h * 0.1, 0), MAT.trunk()));
      for (let i = 0; i < 4; i++) {
        const f = foliage(r * (1 - i * 0.16), '#3f5833', 4, 1, 1.25);
        f.position.y = h * (0.25 + i * 0.2);
        grp.add(f);
      }
    } else {
      const th = h * (kind === 'olive' ? 0.42 : 0.5);
      const trunk = mesh(new T.CylinderGeometry(0.09 * h / 6, 0.17 * h / 6, th + r * 0.6, 8).translate(0, (th + r * 0.6) / 2, 0), MAT.trunk());
      if (kind === 'olive') trunk.rotation.z = 0.1;
      grp.add(trunk);
      const n = kind === 'olive' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd();
        const f = foliage(r * (0.62 + rnd() * 0.2), col, 6);
        f.position.set(Math.cos(a) * r * 0.42, th + r * (0.5 + rnd() * 0.4), Math.sin(a) * r * 0.42);
        grp.add(f);
      }
      const top = foliage(r * 0.7, col, 6);
      top.position.y = th + r * 1.05;
      grp.add(top);
    }
    grp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    grp.userData.tree = { r: kind === 'cypress' ? r : r * 1.05, h, kind };
    B.trees.push(grp);
    return B.add(grp, stage, 'pop');
  }
  function shrub(B, x, z, r, stage = 8, col) {
    const b = foliage(r, col || GREENS[Math.floor(rnd() * 5)], 4, 1.25, 0.75);
    b.position.set(x, r * 0.6, z);
    b.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    b.userData.shrub = true;
    b.userData.tree = { r, h: r, kind: 'shrub' };
    B.trees.push(b);
    return B.add(b, stage, 'pop');
  }
  function hedge(B, x0, x1, z0, z1, h, stage = 8) {
    const m = box(x0, x1, 0, h, z0, z1, MAT.leaves('#4a6533'), 1);
    return B.add(m, stage, 'grow');
  }

  /* ---------- Contexte : sol, collines ---------- */
  function ground(B, opts = {}) {
    const g = new T.PlaneGeometry(420, 420, 160, 160);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv, P = g.attributes.position;
    const cols = [];
    const nz = (x, z) => Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * 0.5 + Math.sin(z * 0.13 + x * 0.05) * 0.35 + Math.sin((x + z) * 0.31) * 0.15;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 140, uv.getY(i) * 140);
      const k = nz(P.getX(i), P.getZ(i));
      cols.push(0.86 + k * 0.12, 0.88 + k * 0.1, 0.78 + k * 0.08);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    const m = mesh(g, M('grassV', () => std({ map: TEX.grass(), vertexColors: true, roughness: 1 })), false);
    m.userData.ground = true;
    B.group.add(m);
    if (opts.hills !== false) {
      reseed(99);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + rnd() * 0.3;
        const d = 150 + rnd() * 50;
        const h = new T.Mesh(new T.SphereGeometry(40 + rnd() * 40, 24, 12), MAT.hill(['#5f7448', '#6a7d50', '#566a43'][i % 3]));
        h.scale.y = 0.1 + rnd() * 0.08;
        h.position.set(Math.cos(a) * d, -2, Math.sin(a) * d);
        h.userData.context = true;
        B.group.add(h);
      }
    }
  }

  /* ---------- Projets ---------- */
  function villa(B, o) {
    const plat = MAT.tiles(o.paving || '#d9d0c0');
    // socle avec bassin
    B.add(box(-11, 11, 0, 0.6, -6, 4.8, plat, 2), 1);
    B.add(box(-11, 3, 0, 0.6, 4.8, 9, plat, 2), 1);
    B.add(box(3, 11, 0, 0.6, 8.8, 9, plat, 2), 1);
    B.add(box(3, 11, 0, 0.06, 4.8, 8.8, MAT.poolTile(), 1), 1);
    // rez-de-chaussée
    const g0 = MAT.render(o.c1);
    B.add(box(-7, 6, 0.6, 3.6, -5, 3.6, g0, 3), 2);
    B.add(box(-6.4, 1.6, 0.75, 3.35, 3.6, 3.72, MAT.glass(), 4), 3, 'drop');
    for (const x of [-6.45, -4.4, -2.4, -0.4, 1.55]) B.add(box(x, x + 0.08, 0.7, 3.4, 3.62, 3.8, MAT.metal(), 1), 3, 'drop');
    B.add(box(-6.45, 1.63, 3.35, 3.43, 3.62, 3.8, MAT.metal(), 1), 3, 'drop');
    B.add(box(2.6, 4.1, 0.6, 3.1, 3.6, 3.7, MAT.boards(o.door || '#8a5a3a'), 1.5), 3, 'drop');
    B.add(box(-7.02, -6.98, 1, 3.2, -4, 1, MAT.glass(), 4), 3, 'drop');
    // dalle et étage en porte-à-faux
    B.add(box(-4.2, 11.2, 3.6, 3.9, -4.7, 3.9, MAT.concrete('#cfcac1'), 3), 4, 'drop');
    const up = o.upper === 'boards' ? MAT.boards(o.c2) : MAT.render(o.c2);
    B.add(box(-4, 11, 3.9, 6.8, -4.5, 3.6, up, 2.5), 4, 'drop');
    B.add(box(-3.2, 3.2, 4.3, 6.3, 3.6, 3.72, MAT.glass(), 4), 5, 'drop');
    B.add(box(10.98, 11.1, 4.4, 6.3, -3.5, 2.5, MAT.glass(), 4), 5, 'drop');
    for (let x = 3.9; x < 10.6; x += 0.42) B.add(box(x, x + 0.14, 4.0, 6.7, 3.66, 3.86, o.slats ? MAT.boards(o.slats) : MAT.metal('#3a3532'), 1), 6, 'drop');
    B.add(box(-4.15, 11.15, 6.8, 7.1, -4.65, 3.75, MAT.concrete('#d6d1c8'), 3), 5, 'drop');
    B.add(box(10.45, 10.65, 0.6, 3.6, 3.0, 3.2, MAT.metal(), 1), 4, 'grow');
    // terrasse bois, eau, garde-corps
    B.add(box(6, 11, 0.6, 0.66, -4, 4.6, MAT.planks('#9b6c48'), 3), 6, 'drop');
    const water = box(3, 11, 0.06, 0.48, 4.8, 8.8, MAT.water(), 2, false);
    water.userData.water = true;
    B.add(water, 7, 'grow');
    // mobilier extérieur
    for (const x of [7, 8.6]) {
      B.add(box(x, x + 1.1, 0.66, 0.9, 0.5, 2.4, MAT.paint('#f1ece4'), 1), 7, 'drop');
    }
    // paysage
    hedge(B, -11, -8, 7.4, 8.6, 1.1);
    tree(B, -14, -2, 7.5, 2.6, 'round');
    tree(B, -12.5, 7, 5.5, 2.0, 'olive');
    tree(B, 14.5, -5, 8, 2.8, 'round');
    tree(B, -4, -11, 9, 3.2, 'round');
    tree(B, 6, -10.5, 8, 2.6, 'round');
    tree(B, 14, 7.5, 6, 1.2, 'cypress');
    tree(B, 15.5, 4, 6.5, 1.1, 'cypress');
    for (const [x, z] of [[-9.5, 2], [-8.5, -3], [-9.8, 5.5], [12.5, 9.5], [1.5, 10.6], [-3, 10.2]]) shrub(B, x, z, 0.8 + rnd() * 0.5);
    // allée
    for (let i = 0; i < 6; i++) B.add(box(-1.4 + (i % 2) * 0.3, 0.4 + (i % 2) * 0.3, 0, 0.04, 9.4 + i * 1.1, 10.2 + i * 1.1, MAT.tiles('#cfc6b6'), 1), 1);
  }

  function pitched(B, o) {
    const wall = MAT.render(o.c1);
    const frame = MAT.paint(o.frame || '#2f5d8a');
    B.add(box(-8, 12, 0, 0.35, -8, 9, MAT.tiles(o.paving || '#ddd5c6'), 2), 1);
    // volume principal à pignon
    B.add(box(-4.5, 4.5, 0.35, 3.6, -6, 6, wall, 3), 2);
    const gable = prism([[-4.5, 3.6], [4.5, 3.6], [0, 7.2]], -6, 6, wall, 3);
    B.add(gable, 4, 'drop');
    // toiture deux pans
    const pitch = Math.atan2(3.6, 4.5), len = Math.hypot(4.5, 3.6) + 0.7;
    for (const s of [-1, 1]) {
      const g = new T.BoxGeometry(len, 0.22, 13);
      worldUV(g, 3);
      const r = mesh(g, MAT.roof(o.roof || '#34363a'));
      r.rotation.z = -s * pitch;
      const k = len / 2 - 0.02;
      r.position.set(s * Math.cos(pitch) * k, 7.32 - Math.sin(pitch) * k, 0);
      B.add(r, 5, 'drop');
    }
    // pignon vitré et baie
    const tri = prism([[-2.6, 3.75], [2.6, 3.75], [0, 5.95]], 6.0, 6.1, MAT.glass(), 4);
    B.add(tri, 5, 'drop');
    B.add(box(-2.4, 2.4, 0.35, 3.3, 6.0, 6.1, MAT.glass(), 4), 3, 'drop');
    for (const x of [-2.5, -0.05, 2.4]) B.add(box(x, x + 0.1, 0.35, 3.4, 6.02, 6.18, frame, 1), 3, 'drop');
    B.add(box(-2.6, 2.6, 3.3, 3.45, 6.02, 6.18, frame, 1), 3, 'drop');
    for (const z of [-3.5, 0.5]) {
      B.add(box(-4.6, -4.52, 1.3, 2.8, z, z + 1.6, MAT.glass(), 4), 3, 'drop');
      B.add(box(-4.66, -4.5, 1.2, 1.3, z - 0.1, z + 1.7, frame, 1), 3, 'drop');
    }
    // aile basse
    B.add(box(4.5, 10.5, 0.35, 3.2, -1, 6, MAT.render(o.c2 || o.c1), 3), 2);
    B.add(box(4.3, 10.7, 3.2, 3.45, -1.2, 6.2, MAT.concrete('#d9d4cb'), 3), 5, 'drop');
    for (const x of [5.6, 8.1]) {
      B.add(box(x, x + 1.6, 1.0, 2.6, 6.0, 6.08, MAT.glass(), 4), 3, 'drop');
      B.add(box(x - 0.08, x + 1.68, 0.92, 1.0, 6.0, 6.2, frame, 1), 3, 'drop');
      B.add(box(x - 0.1, x + 1.7, 2.6, 2.7, 6.0, 6.25, frame, 1), 3, 'drop');
    }
    // murets du patio, pots
    B.add(box(-8, -5.5, 0.35, 1.2, 8.7, 9, wall, 2), 6);
    B.add(box(-8, -7.7, 0.35, 1.2, 2, 9, wall, 2), 6);
    for (const [x, z] of [[-3.4, 7.2], [3.4, 7.2]]) {
      B.add(box(x - 0.35, x + 0.35, 0.35, 1.0, z - 0.35, z + 0.35, MAT.paint('#c96f4a'), 1), 6);
      shrub(B, x, z, 0.55, 8, '#6e8650').position.y = 1.35;
    }
    tree(B, -6.3, 5, 5, 1.9, 'olive');
    tree(B, 9, -5, 6.5, 2.4, 'olive');
    tree(B, -10, -6, 8, 2.8, 'round');
    tree(B, 15, -2, 7, 1.0, 'cypress');
    tree(B, 14, 5, 5.5, 2.0, 'olive');
    for (const [x, z] of [[11.5, 8], [-9.5, 10.5], [6, 10.5]]) shrub(B, x, z, 0.8);
  }

  function tower(B, o) {
    const n = o.floors, fh = 3.4, W = 9, D = 6.5;
    B.add(box(-30, 30, 0, 0.05, 9, 17, MAT.asphalt(), 4, false), 0);
    B.add(box(-30, 30, 0, 0.18, 6.6, 9, MAT.tiles('#cfc8bb'), 1.5, false), 0);
    B.add(box(-W - 2, W + 8, 0, 0.18, -D - 2, 6.6, MAT.tiles('#d8d1c4'), 2), 1);
    const shell = o.brick ? MAT.brick(o.c1) : MAT.concrete(o.c1);
    for (let i = 0; i < n; i++) {
      const y = 0.18 + i * fh;
      B.add(box(-W, W, y, y + 0.45, -D, D, shell, 2), 2 + i * 0.35, 'drop');
      B.add(box(-W + 0.4, W - 0.4, y + 0.45, y + fh, -D + 0.4, D - 0.4, i === 0 ? MAT.glass() : MAT.glass(), 4), 2.2 + i * 0.35, 'grow');
      if (i > 0) B.add(box(-W + 0.6, W - 0.6, y + 0.45, y + 1.6, D - 0.5, D - 0.42, MAT.glow(o.glow), 4), 2.2 + i * 0.35, 'grow');
    }
    const top = 0.18 + n * fh;
    B.add(box(-W, W, top, top + 0.7, -D, D, shell, 2), 2 + n * 0.35, 'drop');
    if (o.brick) {
      for (let x = -W; x <= W - 0.6; x += 3) B.add(box(x, x + 0.6, 0.18, top, D - 0.05, D + 0.25, shell, 2), 5, 'grow');
      for (let z = -D; z <= D - 0.6; z += 3.25) B.add(box(W - 0.05, W + 0.25, 0.18, top, z, z + 0.6, shell, 2), 5, 'grow');
      B.add(box(-W - 0.2, W + 0.2, top + 0.7, top + 0.9, -D - 0.2, D + 0.2, MAT.metal('#2c2b2a'), 2), 6, 'drop');
    } else {
      const fin = MAT.paint(o.c2);
      for (let x = -W + 0.3; x < W; x += 1.2) B.add(box(x, x + 0.14, 0.9, top, D, D + 0.9, fin, 1), 5, 'grow');
      for (let z = -D + 0.3; z < D; z += 1.2) B.add(box(W, W + 0.9, 0.9, top, z, z + 0.14, fin, 1), 5, 'grow');
      for (const [x, z] of [[-5, -2], [0, 2], [5, -3]]) tree(B, x, z, 3.5, 1.3, 'round', 7).position.y = top + 0.7;
    }
    // marquise et annexe
    B.add(box(-4, 4, 3.2, 3.45, D, D + 2.4, MAT.metal('#2c2b2a'), 2), 6, 'drop');
    B.add(box(W, W + 7, 0.18, 4.2, -2, 5, o.brick ? MAT.render('#e7e0d3') : MAT.render('#e9e3d8'), 3), 3);
    B.add(box(W + 0.5, W + 6.5, 1.0, 3.4, 4.98, 5.08, MAT.glass(), 4), 4, 'drop');
    B.add(box(W - 0.2, W + 7.2, 4.2, 4.45, -2.2, 5.2, MAT.metal('#2c2b2a'), 2), 5, 'drop');
    for (let x = -24; x <= 24; x += 8) tree(B, x, 7.8, 7, 2.2, 'round');
    tree(B, -16, -6, 9, 3, 'round');
    tree(B, 22, -4, 8, 2.6, 'round');
    for (const [x, z] of [[-12, 4], [13, 6], [17, 2]]) shrub(B, x, z, 0.9);
  }

  function civic(B, o) {
    const L = 17, D = 7;
    B.add(box(-24, 24, 0, 0.3, -11, 14, MAT.tiles('#ddd4c3'), 2.5), 1);
    B.add(box(-L + 0.8, L - 0.8, 0.3, 5, -D + 0.6, D - 1, MAT.glass(), 4), 3, 'grow');
    B.add(box(-L + 1, L - 1, 0.3, 1.4, D - 1.1, D - 1.02, MAT.glow(o.glow || '#ffe0b0'), 4), 3, 'grow');
    B.add(box(-L, -L + 0.8, 0.3, 5, -D, D, MAT.render(o.c1), 2), 2);
    B.add(box(L - 0.8, L, 0.3, 5, -D, D, MAT.render(o.c1), 2), 2);
    B.add(box(-L, L, 0.3, 5, -D, -D + 0.6, MAT.render(o.c1), 2), 2);
    for (let x = -L + 1.8; x < L - 1; x += 2.6) {
      const c = mesh(new T.CylinderGeometry(0.28, 0.28, 4.7, 18).translate(0, 2.35, 0), MAT.concrete('#e5dfd4'));
      c.position.set(x, 0.3, D - 0.2);
      B.add(c, 2.5, 'grow');
    }
    B.add(box(-L - 0.3, L + 0.3, 5, 5.6, -D - 0.3, D + 0.4, MAT.concrete('#ddd7cc'), 3), 4, 'drop');
    if (o.curve) {
      const g = new T.PlaneGeometry(2 * L + 0.6, 2 * D + 0.7, 96, 4);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, 5.6 + 1.6 * Math.pow(Math.abs(Math.sin((x + L) * Math.PI / 11.5)), 1.4)); }
      g.computeVertexNormals();
      worldUV(g, 3);
      const roof = mesh(g, MAT.roof(o.c2));
      roof.material = MAT.paint(o.c2);
      roof.material.side = T.DoubleSide;
      roof.position.z = 0.05;
      B.add(roof, 5, 'drop');
    } else {
      for (let i = 0; i < 6; i++) {
        const x0 = -L + i * (2 * L / 6), x1 = x0 + 2 * L / 6;
        B.add(prism([[x0, 5.6], [x1, 5.6], [x0, 8.2]], -D, D, MAT.roof(o.c2), 2), 5 + i * 0.1, 'drop');
        B.add(box(x0, x0 + 0.08, 5.6, 8.2, -D, D, MAT.glass(), 4), 5 + i * 0.1, 'drop');
      }
    }
    // parvis
    for (let i = 0; i < 5; i++) B.add(box(-L + 2 + i * 7, -L + 5 + i * 7, 0.3, 0.75, 10, 11, MAT.concrete('#d2ccc1'), 2), 6);
    const tk = o.pines ? 'pine' : 'round';
    for (const [x, z, h] of [[-21, -4, 10], [-21, 6, 9], [21, -6, 11], [21, 5, 9], [-10, 13, 8], [3, 13.5, 8.5], [14, 12.5, 7.5]]) tree(B, x, z, h, o.pines ? 2.6 : 2.4, tk);
    for (const [x, z] of [[-14, 9], [-6, 9.4], [8, 9.2], [16, 9]]) shrub(B, x, z, 0.9);
    tree(B, -6, -13, 10, 3, 'round');
    tree(B, 8, -13, 9, 3, 'round');
  }

  function interior(B, o) {
    const H = o.h || 4.2;
    B.add(box(-6, 6, -0.1, 0, -5, 5, MAT.planks(o.floor || '#b8875c'), 2.4), 1);
    const wall = MAT.render(o.wall || '#ece6dc');
    // mur du fond avec verrière (ouverture)
    const wx0 = o.window[0], wx1 = o.window[1], wy0 = 0.5, wy1 = H - 0.5;
    B.add(box(-6, wx0, 0, H, -5.25, -5, wall, 3), 2);
    B.add(box(wx1, 6, 0, H, -5.25, -5, wall, 3), 2);
    B.add(box(wx0, wx1, 0, wy0, -5.25, -5, wall, 3), 2);
    B.add(box(wx0, wx1, wy1, H, -5.25, -5, wall, 3), 2);
    B.add(box(-6.25, -6, 0, H, -5.25, 5, wall, 3), 2);
    B.add(box(6, 6.25, 0, H, -5.25, 5, wall, 3), 2);
    B.add(box(-6.25, 6.25, H, H + 0.2, -5.25, 5, std({ color: '#ffffff', map: TEX.plaster('#f6f2ec'), roughness: 0.9, emissive: '#3a3530', emissiveIntensity: 0.35 }), 3, true), 2);
    const steel = MAT.metal('#1f1f21');
    const cols = o.grid[0], rows = o.grid[1];
    for (let i = 0; i <= cols; i++) { const x = wx0 + (wx1 - wx0) * i / cols; B.add(box(x - 0.04, x + 0.04, wy0, wy1, -5.2, -5.08, steel, 1), 3, 'drop'); }
    for (let j = 0; j <= rows; j++) { const y = wy0 + (wy1 - wy0) * j / rows; B.add(box(wx0, wx1, y - 0.04, y + 0.04, -5.2, -5.08, steel, 1), 3, 'drop'); }
    const pane = box(wx0, wx1, wy0, wy1, -5.16, -5.14, MAT.winGlass(), 4, false);
    pane.userData.plan = false;
    B.add(pane, 3, 'drop');
    // dehors
    if (o.view === 'lake') {
      const lake = box(-80, 80, -0.4, -0.35, -120, -12, std({ color: '#3d7d95', roughness: 0.15, metalness: 0.2, envMapIntensity: 0.6 }), 4, false);
      lake.userData.context = true;
      B.group.add(lake);
      for (let i = 0; i < 7; i++) {
        const m = new T.Mesh(new T.ConeGeometry(26 + i * 3, 16 + (i % 3) * 6, 28), MAT.hill(['#8394a3', '#90a0ad', '#7a8b9b'][i % 3]));
        m.position.set(-70 + i * 22, 4, -115 - (i % 2) * 18);
        m.userData.context = true;
        B.group.add(m);
      }
      for (let i = 0; i < 6; i++) {
        const f = new T.Mesh(new T.SphereGeometry(16, 24, 12), MAT.hill(['#5d7356', '#667c5c', '#566b50'][i % 3]));
        f.scale.y = 0.35;
        f.position.set(-60 + i * 25, -2, -85 - (i % 2) * 8);
        f.userData.context = true;
        B.group.add(f);
      }
    } else {
      reseed(5);
      for (let i = 0; i < 12; i++) {
        const h = 6 + rnd() * 14, x = -40 + i * 7 + rnd() * 3;
        const b = box(x, x + 5 + rnd() * 3, -3, h, -40 - rnd() * 20, -30, MAT.render(['#e3d6c4', '#d8c3a8', '#c9b49a', '#e9e1d4'][i % 4]), 3);
        b.userData.context = true;
        B.group.add(b);
      }
      for (let i = 0; i < 4; i++) tree(B, -14 + i * 9, -16, 6, 2.2, 'round', 9).userData.context = true;
    }
    // canapé
    const fab = MAT.fabric(o.sofa);
    const S = new T.Group();
    S.add(rbox(3.4, 0.42, 1.05, 0.08, fab).translateY(0.33));
    for (let i = 0; i < 3; i++) S.add(rbox(1.08, 0.2, 0.95, 0.08, fab).translateX(-1.12 + i * 1.12).translateY(0.62).translateZ(0.04));
    for (let i = 0; i < 3; i++) { const b = rbox(1.06, 0.62, 0.22, 0.1, fab); b.position.set(-1.12 + i * 1.12, 0.92, -0.42); b.rotation.x = -0.12; S.add(b); }
    for (const s of [-1, 1]) S.add(rbox(0.24, 0.7, 1.05, 0.08, fab).translateX(s * 1.82).translateY(0.42));
    for (const [x, z] of [[-1.6, -0.4], [1.6, -0.4], [-1.6, 0.4], [1.6, 0.4]]) S.add(mesh(new T.CylinderGeometry(0.03, 0.025, 0.14, 8).translate(0, 0.07, 0), steel).translateX(x).translateZ(z));
    S.position.set(o.sofaAt[0], 0, o.sofaAt[1]);
    S.rotation.y = o.sofaRot || 0;
    S.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    B.add(S, 6, 'drop');
    // tapis, table basse
    const rug = box(-2.1, 2.1, 0, 0.02, -1.5, 1.5, MAT.rug(o.rug), 4.2, false);
    rug.position.x = o.sofaAt[0]; rug.position.z = o.sofaAt[1] + 1.7;
    B.add(rug, 5, 'drop');
    const tbl = new T.Group();
    tbl.add(mesh(new T.CylinderGeometry(0.62, 0.62, 0.06, 40).translate(0, 0.42, 0), MAT.planks('#7a5232')));
    tbl.add(mesh(new T.CylinderGeometry(0.08, 0.14, 0.4, 16).translate(0, 0.2, 0), steel));
    tbl.add(mesh(new T.BoxGeometry(0.3, 0.05, 0.22).translate(0.1, 0.47, 0.05), MAT.paint(o.accent)));
    tbl.position.set(o.sofaAt[0] + 0.1, 0, o.sofaAt[1] + 1.7);
    tbl.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    B.add(tbl, 6, 'drop');
    // bibliothèque
    const sh = new T.Group();
    const wood = MAT.planks('#9b6c48');
    for (const x of [0, 2.4]) sh.add(mesh(new T.BoxGeometry(0.05, 2.6, 0.38).translate(x, 1.3, 0), steel));
    for (let j = 0; j < 5; j++) sh.add(mesh(new T.BoxGeometry(2.45, 0.05, 0.38).translate(1.2, 0.2 + j * 0.6, 0), wood));
    reseed(31);
    const bookCols = ['#b5482f', '#2f5d8a', '#e3d6be', '#6b7f6a', '#2a2723', '#d9a35b', '#8a5a7a'];
    for (let j = 0; j < 4; j++) {
      let x = 0.1;
      while (x < 2.2) {
        const w = 0.05 + rnd() * 0.06, hh = 0.32 + rnd() * 0.18;
        if (rnd() > 0.82) { x += 0.25; continue; }
        sh.add(mesh(new T.BoxGeometry(w, hh, 0.26).translate(x + w / 2, 0.225 + j * 0.6 + hh / 2, 0), MAT.paint(bookCols[Math.floor(rnd() * bookCols.length)])));
        x += w + 0.008;
      }
    }
    sh.position.set(o.shelf[0], 0, o.shelf[1]);
    sh.rotation.y = o.shelf[2];
    sh.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    B.add(sh, 6, 'drop');
    // plante
    const pl = new T.Group();
    pl.add(mesh(new T.CylinderGeometry(0.28, 0.22, 0.55, 24).translate(0, 0.275, 0), MAT.paint('#e9e2d6')));
    for (let i = 0; i < 6; i++) { const b = blob(0.32 + rnd() * 0.12, 2, MAT.leaves('#46683a')); b.position.set((rnd() - 0.5) * 0.5, 0.95 + rnd() * 0.7, (rnd() - 0.5) * 0.5); pl.add(b); }
    pl.position.set(o.plant[0], 0, o.plant[1]);
    pl.userData.tree = { r: 0.55, h: 1.6, kind: 'plant' };
    B.trees.push(pl);
    pl.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    B.add(pl, 7, 'pop');
    // suspension
    const lamp = new T.Group();
    lamp.add(mesh(new T.CylinderGeometry(0.008, 0.008, 1.2, 6).translate(0, -0.6, 0), steel));
    lamp.add(mesh(new T.ConeGeometry(0.34, 0.32, 32, 1, true).translate(0, -1.32, 0), MAT.paint(o.accent)));
    const bulb = mesh(new T.SphereGeometry(0.08, 16, 8).translate(0, -1.44, 0), MAT.glow('#fff1d6'));
    bulb.castShadow = false;
    lamp.add(bulb);
    lamp.position.set(o.sofaAt[0] + 0.1, H, o.sofaAt[1] + 1.7);
    B.add(lamp, 7, 'drop');
    // tableau
    const art = box(-0.8, 0.8, 1.4, 2.5, -0.05, 0, std({ map: TEX.art(o.accent, o.sofa), roughness: 0.9 }), 1);
    art.position.set(o.art[0], 1.4, o.art[1]);
    art.rotation.y = o.art[2];
    B.add(art, 7, 'drop');
    if (o.island) {
      B.add(box(2.4, 5.2, 0, 0.92, -3.4, -2.4, MAT.render('#f4f1ec'), 2), 6);
      B.add(box(2.35, 5.25, 0.92, 0.98, -3.45, -2.35, MAT.planks('#9b6c48'), 2), 6, 'drop');
      for (const x of [3, 4.5]) {
        const st = new T.Group();
        st.add(mesh(new T.CylinderGeometry(0.2, 0.2, 0.06, 24).translate(0, 0.72, 0), MAT.planks('#7a5232')));
        st.add(mesh(new T.CylinderGeometry(0.03, 0.05, 0.7, 8).translate(0, 0.35, 0), steel));
        st.position.set(x, 0, -1.9);
        st.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        B.add(st, 7, 'drop');
      }
    }
  }

  const PROJECTS = {
    atlas: { kind: villa, o: { c1: '#efe9df', c2: '#b8573c', upper: 'render', door: '#8a5a3a' }, cam: [21, 5.2, 27], target: [1.5, 2.8, 0], fov: 33, sun: [-0.62, 0.42, 0.66] },
    saline: { kind: villa, o: { c1: '#f3f0ea', c2: '#3a332e', upper: 'boards', slats: '#b98b5e', door: '#6b5644', paving: '#e2dacb' }, cam: [-19, 4.6, 27], target: [1.5, 2.8, 0], fov: 34, sun: [0.55, 0.36, 0.75], flip: true },
    atelier: { kind: tower, o: { floors: 5, brick: true, c1: '#a65a3f', glow: '#ffd7a0' }, cam: [27, 5.5, 34], target: [2, 8, 0], fov: 38, sun: [-0.6, 0.5, 0.62] },
    mediatheque: { kind: civic, o: { c1: '#ece3d2', c2: '#b87a4f', pines: true }, cam: [27, 6.5, 36], target: [0, 3.6, 0], fov: 37, sun: [-0.55, 0.34, 0.76] },
    garance: { kind: interior, o: { h: 4.4, window: [-5, 3], grid: [6, 4], sofa: '#b5533a', rug: '#d9c8a9', accent: '#2f5d8a', floor: '#b07f55', sofaAt: [-1.2, -1.4], shelf: [-5.8, 1.2, Math.PI / 2], plant: [2.8, -4.2], art: [5.97, 0.6, -Math.PI / 2], island: true }, cam: [4.6, 1.75, 4.6], target: [-1.2, 1.5, -3.2], fov: 54, sun: [0.35, 0.5, -0.8], interior: true },
    ecole: { kind: civic, o: { c1: '#f2ede3', c2: '#6f8a72', curve: true, glow: '#fff0c8' }, cam: [-26, 6.5, 37], target: [0, 3.8, 0], fov: 37, sun: [0.58, 0.42, 0.7], flip: true },
    patio: { kind: pitched, o: { c1: '#f6f3ed', frame: '#2f5d8a', roof: '#33363b' }, cam: [17, 4.2, 24], target: [1.5, 3.2, 0], fov: 36, sun: [-0.6, 0.45, 0.66] },
    celeste: { kind: interior, o: { h: 3.1, window: [-4.5, 4.5], grid: [3, 1], sofa: '#2f5d8a', rug: '#e8e1d4', accent: '#d9714f', floor: '#c9a27a', wall: '#e6e8e4', sofaAt: [-1, -1.3], shelf: [5.8, -2.5, -Math.PI / 2], plant: [-4.6, -4.1], art: [-5.97, 0.4, Math.PI / 2], view: 'lake' }, cam: [3.8, 1.6, 4.6], target: [-1, 1.2, -3.4], fov: 56, sun: [-0.4, 0.45, -0.8], interior: true },
    horizon: { kind: tower, o: { floors: 8, brick: false, c1: '#e4ddd0', c2: '#b5533a', glow: '#ffe2b8' }, cam: [29, 4, 40], target: [2, 13.5, 0], fov: 42, sun: [-0.55, 0.5, 0.66] }
  };

  /** Construit la maquette d'un projet. */
  function build(id) {
    const P = PROJECTS[id];
    reseed(id.length * 977 + id.charCodeAt(0));
    const B = new Builder();
    if (!P.interior) ground(B);
    P.kind(B, P.o);
    if (P.flip) B.group.scale.x = -1;
    B.group.traverse((o) => { if (o.userData.context) o.traverse((m) => { m.castShadow = false; }); });
    B.group.updateMatrixWorld(true);
    // contour fantôme utilisé pendant la construction
    const ghost = new T.Group();
    const lineMat = new T.LineBasicMaterial({ color: '#4f86c6', transparent: true, opacity: 0.8 });
    B.parts.forEach((p) => {
      if (p.userData.tree || p.userData.shrub || p.userData.context) return;
      p.updateMatrixWorld(true);
      p.traverse((m) => {
        if (!m.isMesh) return;
        const e = new T.LineSegments(new T.EdgesGeometry(m.geometry, 25), lineMat);
        e.matrixAutoUpdate = false;
        m.updateMatrixWorld(true);
        const inv = new T.Matrix4().copy(B.group.matrixWorld).invert();
        e.matrix.copy(inv.multiply(m.matrixWorld));
        ghost.add(e);
      });
    });
    B.group.add(ghost);
    return { group: B.group, parts: B.parts, trees: B.trees, ghost, lineMat, spec: P };
  }

  /* ---------- Assemblage animé (0 → 1) ---------- */
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const backOut = (k) => { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  function assemble(model, p) {
    const maxStage = 9;
    model.parts.forEach((o, i) => {
      const st = o.userData.stage;
      const t0 = 0.04 + (st / maxStage) * 0.72 + ((i * 37) % 11) * 0.004;
      const k = Math.max(0, Math.min(1, (p - t0) / 0.14));
      const b = o.userData.base;
      o.visible = k > 0 || st === 0;
      if (st === 0) return;
      if (o.userData.anim === 'grow') {
        o.scale.y = b.sy * Math.max(0.001, easeOut(k));
        o.position.y = b.y;
      } else if (o.userData.anim === 'drop') {
        o.position.y = b.y + (1 - easeOut(k)) * 6;
      } else {
        const s = Math.max(0.001, backOut(k));
        o.scale.set(b.sx * s, b.sy * s, b.sz * s);
      }
    });
    model.lineMat.opacity = 0.8 * (1 - Math.max(0, Math.min(1, (p - 0.82) / 0.16)));
    model.ghost.visible = model.lineMat.opacity > 0.01;
  }

  /* ---------- Ciel, soleil, rendu ---------- */
  function setupRenderer(renderer) {
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.physicallyCorrectLights = true;
  }
  function stage(scene, renderer, spec, opts = {}) {
    const sunDir = new T.Vector3(...spec.sun).normalize();
    let sky = null;
    if (T.Sky) {
      sky = new T.Sky();
      sky.scale.setScalar(4000);
      const u = sky.material.uniforms;
      u.turbidity.value = 2.4;
      u.rayleigh.value = 2.6;
      u.mieCoefficient.value = 0.003;
      u.mieDirectionalG.value = 0.82;
      u.sunPosition.value.copy(sunDir);
      scene.background = TEX.sky();
      const pm = new T.PMREMGenerator(renderer);
      const envScene = new T.Scene();
      const sky2 = new T.Sky();
      sky2.scale.setScalar(4000);
      Object.keys(u).forEach((k) => { sky2.material.uniforms[k].value = u[k].value; });
      envScene.add(sky2);
      const ground2 = new T.Mesh(new T.CircleGeometry(3000, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: spec.interior ? '#8d7a62' : '#55653f' }));
      ground2.position.y = -5;
      envScene.add(ground2);
      scene.environment = pm.fromScene(envScene, 0.02).texture;
      pm.dispose();
    } else {
      scene.background = new T.Color('#cfdde6');
    }
    if (!spec.interior) scene.fog = new T.Fog('#c9d6dc', 110, 420);
    const sun = new T.DirectionalLight('#ffeed6', spec.interior ? 7 : 6.2);
    sun.position.copy(sunDir).multiplyScalar(80);
    sun.castShadow = true;
    const size = opts.shadow || 2048;
    sun.shadow.mapSize.set(size, size);
    const r = spec.interior ? 12 : 34;
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 200 });
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    scene.add(new T.HemisphereLight('#dfe9f2', '#6f6650', spec.interior ? 0.6 : 0.2));
    if (spec.interior) {
      const fill = new T.PointLight('#ffe7c4', 18, 14, 2);
      fill.position.set(1.5, 3.2, 2);
      scene.add(fill);
      const lampLight = new T.PointLight('#ffd9a0', 6, 6, 2);
      lampLight.position.set(spec.o.sofaAt[0] + 0.1, spec.o.h - 1.6, spec.o.sofaAt[1] + 1.7);
      scene.add(lampLight);
      scene.environmentIntensity = 0.6;
    }
    return { sun, sky };
  }
  function camera(spec, aspect) {
    const c = new T.PerspectiveCamera(spec.fov, aspect, 0.1, 5000);
    c.position.set(...spec.cam);
    c.lookAt(...spec.target);
    return c;
  }

  global.Strata3D = { PROJECTS, build, assemble, setupRenderer, stage, camera, MAT, TEX, canvasTex, worldUV, foliage, reseed, rnd };
})(window);
