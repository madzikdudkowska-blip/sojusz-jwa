// Odczyt listy CONTRIBUTORS (Alliance Championship, Jurassic World Alive) ze screena.
// Punkty: własne rozpoznawanie cyfr (wzorce z czcionki gry). Nicki: Tesseract.js.
const JWA_OCR = (() => {
  const R = { W: 900, y0: 0.49, y1: 0.905, nx0: 0.294, nx1: 0.72, px0: 0.735, px1: 0.885 };
  const TPL = {"0":{"g":"00000378873000000000598558960000000288200289200000059500005940000006930000497000000793000039700000069300004970000007930000497000000793000049700000079300003970000007930000497000000793000049700000079300004980000007930000497000000793000049700000069300004960000004950000694000000288300388100000005985589500000000036887300000","a":1.958},"1":{"g":"00000002681000000000015999300000000003589930000000000002893000000000000069300000000000006930000000000000693000000000000069300000000000006930000000000000693000000000000069300000000000006930000000000000693000000000000069300000000000006930000000000000693000000000000069400000000000006930000000000000593000000000000048100000","a":0.985},"2":{"g":"00000468873000000001598557960000000388200289300000059500005950000017920000497100000450000049600000000000006940000000000001881000000000000495000000000000297100000000000169300000000000049600000000000018710000000000005940000000000004950000000000001881000000000000693000000000000389200000000000069975332000000004888887740000","a":1.947},"3":{"g":"00001498862000000002796338840000000495000188100000089200006940000006500000698000000000000069700000000000007920000000000002850000000000004850000000000004993000000000000159710000000000000297000000000000006930000000000000595000000000000059500000077100006950000007930000793000000496100288100000018963588300000000148885200000","a":1.992},"4":{"g":"00000000487200000000000389840000000000058994000000000006589400000000002216840000000000410684000000000130058400000000032005830000000014100583000000003300058300000000520005830000000371000584000000077200169510000018963358984000001688878999710000011111289720000000000006941000000000000584000000000000048300000000000003720000","a":2.071},"5":{"g":"00016878876200000002998777620000000295100000000000028200000000000002810000000000000281000000000000039200000000000003952233100000000399856982000000028610039700000000210000781000000000000069300000000000005940000000000000494000000000000049400000014000005930000003930000681000000296000186000000016952278200000000157886200000","a":1.81},"6":{"g":"00000378874000000000396236950000000178100178000000029500002700000004940000000000000593000000000000059300000000000005940000000000000597124520000000059963479400000005982002881000000594000059200000059300004950000006930000396000000693000039500000049300004930000002940000591000000177100177000000002862269300000000036886200000","a":1.87},"7":{"g":"00005788888500000000223359970000000000000596000000000000048400000000000005820000000000001771000000000000385000000000000148300000000000015810000000000001681000000000000176000000000000038400000000000004820000000000001671000000000000186000000000000038500000000000004840000000000000582000000000000176000000000000006400000000","a":1.544},"8":{"g":"00000368863000000000386336940000000287100178100000039400005930000003930000495000000493000049400000028400005920000000571001861000000028622782000000000699897000000000288558920000000178100177100000049400005940000007930000297000000892000019800000079200002970000006930000396000000395000058300000016741147610000000145666410000","a":1.951},"9":{"g":"00000378862000000000686226840000000287100178100000059400005930000007930000496000000893000049600000089200004960000007930000497000000594000059610000039710027960000001698436996000000013521179600000000011005960000000000000497000000000000049600000000000005951000002620000593000000275100178200000006862368500000000147875300000","a":2.004}};
  const T = Object.entries(TPL).map(([d, t]) => { const v = new Float32Array(321); for (let i = 0; i < 320; i++) v[i] = +t.g[i] / 9; v[320] = t.a; return [d, v]; });
  let worker = null;

  async function getWorker(onStatus) {
    if (worker) return worker;
    onStatus && onStatus('Ładuję silnik OCR (pierwszy raz trwa dłużej)…');
    worker = await Tesseract.createWorker('eng');
    return worker;
  }

  // obraz przeskalowany do szerokości 900 px, żeby wzorce cyfr pasowały na każdym telefonie
  async function normalize(file) {
    const bmp = await createImageBitmap(file);
    const k = R.W / bmp.width, c = document.createElement('canvas');
    c.width = R.W; c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }
  function crop(img, x0, x1, y0, y1, k) {
    const sx = Math.round(img.width * x0), sy = Math.round(img.height * y0);
    const sw = Math.round(img.width * (x1 - x0)), sh = Math.round(img.height * (y1 - y0));
    const c = document.createElement('canvas'); c.width = sw * k; c.height = sh * k;
    c.getContext('2d', { willReadFrequently: true }).drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return { c, sy, k };
  }

  /* ---- punkty ---- */
  function binPoints(c) {
    const g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height;
    const d = g.getImageData(0, 0, W, H), p = d.data;
    for (let j = 0; j < p.length; j += 4) { const v = (255 - p[j]) < 25 ? 0 : 255; p[j] = p[j + 1] = p[j + 2] = v; }
    // usuń ciemne plamy przy lewej krawędzi (skośne tło)
    const blk = (x, y) => p[(y * W + x) * 4] === 0, st = [];
    for (let y = 0; y < H; y++) for (const x of [0, 1, 2]) if (blk(x, y)) st.push(x, y);
    while (st.length) {
      const y = st.pop(), x = st.pop();
      if (x < 0 || y < 0 || x >= W || y >= H || !blk(x, y)) continue;
      const i = (y * W + x) * 4; p[i] = p[i + 1] = p[i + 2] = 255;
      st.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
    return { p, W, H };
  }
  function readPoints(img) {
    const { c, sy } = crop(img, R.px0, R.px1, R.y0, R.y1, 1);
    const S = binPoints(c), { p, W, H } = S, B = (x, y) => p[(y * W + x) * 4] === 0;
    const rowc = new Array(H).fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (B(x, y)) rowc[y]++;
    const bands = []; let s = -1;
    for (let y = 0; y <= H; y++) { const on = y < H && rowc[y] > 0; if (on && s < 0) s = y; if (!on && s >= 0) { bands.push([s, y]); s = -1; } }
    const out = [];
    for (const [y0, y1] of bands) {
      if (y1 - y0 < W * 0.12) continue;
      // kolumny -> plamy
      let gl = [], a = -1;
      for (let x = 0; x <= W; x++) {
        let on = false; if (x < W) for (let y = y0; y < y1; y++) if (B(x, y)) { on = true; break; }
        if (on && a < 0) a = x; if (!on && a >= 0) { gl.push([a, x]); a = -1; }
      }
      let glyphs = [];
      for (const [x0, x1] of gl) {
        let t = y1, b = y0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (B(x, y)) { if (y < t) t = y; if (y > b) b = y; }
        if (b - t < (y1 - y0) * 0.5) continue;
        glyphs.push({ x0, x1, y0: t, y1: b + 1 });
      }
      // sklej rozerwane cyfry
      const m = [];
      for (const g of glyphs) {
        const l = m[m.length - 1];
        if (l) { const h = Math.max(l.y1 - l.y0, g.y1 - g.y0); if (g.x0 - l.x1 <= 2 && g.x1 - l.x0 <= 0.52 * h && (l.x1 - l.x0) < 0.3 * h && (g.x1 - g.x0) < 0.3 * h) { l.x1 = g.x1; l.y0 = Math.min(l.y0, g.y0); l.y1 = Math.max(l.y1, g.y1); continue; } }
        m.push({ ...g });
      }
      // rozetnij sklejone cyfry
      const parts = [];
      for (const g of m) {
        const w = g.x1 - g.x0, h = g.y1 - g.y0, n = Math.max(1, Math.round(w / (0.47 * h)));
        if (n === 1) { parts.push(g); continue; }
        const col = x => { let k = 0; for (let y = g.y0; y < g.y1; y++) if (B(x, y)) k++; return k; };
        let prev = g.x0;
        for (let k = 1; k < n; k++) {
          const e = g.x0 + k * w / n, r = 0.25 * w / n; let bx = Math.round(e), bc = 1e9;
          for (let x = Math.round(e - r); x <= Math.round(e + r); x++) { const cc = col(x); if (cc < bc) { bc = cc; bx = x; } }
          parts.push({ x0: prev, x1: bx, y0: g.y0, y1: g.y1 }); prev = bx;
        }
        parts.push({ x0: prev, x1: g.x1, y0: g.y0, y1: g.y1 });
      }
      let digits = '';
      for (const g0 of parts) {
        let t = g0.y1, b = g0.y0, l = g0.x1, r = g0.x0;
        for (let y = g0.y0; y < g0.y1; y++) for (let x = g0.x0; x < g0.x1; x++) if (B(x, y)) { if (y < t) t = y; if (y > b) b = y; if (x < l) l = x; if (x > r) r = x; }
        if (r < l) continue;
        digits += classify(S, { x0: l, x1: r + 1, y0: t, y1: b + 1 });
      }
      if (digits.length >= 1 && digits.length <= 6) out.push({ points: parseInt(digits, 10), y: sy + (y0 + y1) / 2 });
    }
    return out;
  }
  function classify(S, gl) {
    const { p, W } = S, gw = gl.x1 - gl.x0, gh = gl.y1 - gl.y0, N = 20, M = 16, v = new Float32Array(321);
    const sc = N / gh, off = (M - gw * sc) / 2;
    for (let r = 0; r < N; r++) for (let q = 0; q < M; q++) {
      let s = 0;
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const sx = gl.x0 + (q + (b + .5) / 3 - off) / sc, sy = gl.y0 + (r + (a + .5) / 3) / sc;
        if (sx >= gl.x0 && sx < gl.x1 && sy < gl.y1 && p[(Math.floor(sy) * W + Math.floor(sx)) * 4] === 0) s++;
      }
      v[r * M + q] = s / 9;
    }
    v[320] = gw / gh * 4;
    let bd = '?', be = Infinity;
    for (const [d, t] of T) { let e = 0; for (let i = 0; i < 321; i++) e += (v[i] - t[i]) ** 2; if (e < be) { be = e; bd = d; } }
    return bd;
  }

  // nick czytany osobno dla każdego wiersza: pas nad środkiem liczby punktów
  const ROLE = /(member|veteran|officer|leader|last\s*online|\bago\b|top\s*contri)/i;
  const clean = s => (s || '').replace(/[^\p{L}\p{N}_.\-]/gu, '');
  async function ocrBand(img, y, up, down, psm, w) {
    const x0 = Math.round(img.width * R.nx0), x1 = Math.round(img.width * R.nx1), y0 = Math.round(y - up), y1 = Math.round(y + down), k = 2, m = 10;
    const c = document.createElement('canvas');
    c.width = (x1 - x0 + 2 * m) * k; c.height = (y1 - y0 + 2 * m) * k;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, x0, y0, x1 - x0, y1 - y0, m * k, m * k, (x1 - x0) * k, (y1 - y0) * k);
    await w.setParameters({ tessedit_pageseg_mode: psm });
    return (await w.recognize(c)).data;
  }
  async function rowName(img, y, w) {
    const r = await ocrBand(img, y, 44, 0, '7', w), a = clean(r.text);
    if (a.length >= 2 && r.confidence >= 80) return a;
    // druga próba: cały wiersz, pierwsza linijka, która nie jest rolą; wygrywa pewniejszy odczyt
    const d = await ocrBand(img, y, 50, 40, '6', w);
    const ls = (d.lines || []).map(l => ({ t: clean(l.text), raw: l.text || '', c: l.confidence }))
      .filter(l => l.t.length >= 2 && !ROLE.test(l.raw)).sort((x, z) => z.c - x.c);
    const b = ls[0];
    if (b && (a.length < 2 || b.c > r.confidence)) return b.t;
    return a;
  }

  async function read(file, onStatus) {
    const img = await normalize(file);
    const w = await getWorker(onStatus);
    const rows = [];
    for (const p of readPoints(img)) {
      const name = await rowName(img, p.y, w);
      if (/^previous/i.test(name)) continue;
      rows.push({ name, points: p.points });
    }
    return rows;
  }
  return { read, readPoints, normalize };
})();
