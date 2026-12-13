(() => {
'use strict';
const $ = id => document.getElementById(id);
const S = { file: null, img: null, base: null, rot: 0, fx: false, fy: false, crop: { l: 0, r: 0, t: 0, b: 0 }, k: 1, adj: { b: 100, c: 100, s: 100 }, fmt: 'png', tab: 'crop', cmp: false, bytes: null };
const cv = $('cv'), CAN_FILTER = 'filter' in CanvasRenderingContext2D.prototype;
const MAX_PIXELS = 50e6;

function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------- loading ---------- */
function load(file) {
  if (!file) return;
  if (!/^image\//.test(file.type)) return toast('That file is not an image. Choose a PNG, JPEG or WebP.');
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => {
    if (S.url) URL.revokeObjectURL(S.url);
    S.url = url; S.file = file; S.img = im;
    Object.assign(S, { rot: 0, fx: false, fy: false, k: 1, adj: { b: 100, c: 100, s: 100 }, crop: { l: 0, r: 0, t: 0, b: 0 } });
    $('before').src = url; $('name').value = file.name.replace(/\.[^.]+$/, '') + '-edited';
    $('drop').hidden = true; $('work').hidden = false; $('sheet').hidden = false; $('btnCompare').disabled = false;
    setCompare(false); syncUI(); buildBase(); render(); fillMeta();
    toast('Image loaded. Original stays untouched.');
  };
  im.onerror = () => { URL.revokeObjectURL(url); toast('Could not read that image. Try another file.'); };
  im.src = url;
}

/* ---------- pipeline ---------- */
function buildBase() {
  const w = S.img.naturalWidth, h = S.img.naturalHeight, odd = S.rot % 2;
  const c = document.createElement('canvas'); c.width = odd ? h : w; c.height = odd ? w : h;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate(S.rot * Math.PI / 2); x.scale(S.fx ? -1 : 1, S.fy ? -1 : 1);
  x.drawImage(S.img, -w / 2, -h / 2); S.base = c;
}
function region(full) {
  const B = S.base, c = full ? { l: 0, r: 0, t: 0, b: 0 } : S.crop;
  const sx = Math.round(B.width * c.l / 100), sy = Math.round(B.height * c.t / 100);
  return { sx, sy, sw: Math.max(1, Math.round(B.width * (1 - (c.l + c.r) / 100))), sh: Math.max(1, Math.round(B.height * (1 - (c.t + c.b) / 100))) };
}
function outSize() { const g = region(false); return [Math.max(1, Math.round(g.sw * S.k)), Math.max(1, Math.round(g.sh * S.k))]; }
function draw(c, w, h, full, opaque) {
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: !CAN_FILTER }), g = region(full), { b, c: ct, s } = S.adj;
  if (opaque) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
  x.imageSmoothingQuality = 'high';
  const adj = b !== 100 || ct !== 100 || s !== 100;
  if (adj && CAN_FILTER) x.filter = `brightness(${b}%) contrast(${ct}%) saturate(${s}%)`;
  x.drawImage(S.base, g.sx, g.sy, g.sw, g.sh, 0, 0, w, h); x.filter = 'none';
  if (adj && !CAN_FILTER) {
    const d = x.getImageData(0, 0, w, h), p = d.data, B = b / 100, C = ct / 100, Sa = s / 100;
    for (let i = 0; i < p.length; i += 4) {
      let r = p[i] * B, gr = p[i + 1] * B, bl = p[i + 2] * B;
      r = (r - 128) * C + 128; gr = (gr - 128) * C + 128; bl = (bl - 128) * C + 128;
      const y = .299 * r + .587 * gr + .114 * bl;
      p[i] = y + (r - y) * Sa; p[i + 1] = y + (gr - y) * Sa; p[i + 2] = y + (bl - y) * Sa;
    }
    x.putImageData(d, 0, 0);
  }
}
function render() {
  if (!S.base) return;
  const cropTab = S.tab === 'crop', [w, h] = cropTab ? [S.base.width, S.base.height] : outSize();
  const p = Math.min(1, 1400 / Math.max(w, h));
  draw(cv, Math.max(1, Math.round(w * p)), Math.max(1, Math.round(h * p)), cropTab, false);
  const cb = $('cropbox'); cb.hidden = !cropTab;
  Object.assign(cb.style, { left: S.crop.l + '%', right: S.crop.r + '%', top: S.crop.t + '%', bottom: S.crop.b + '%' });
  applyCompare();
}

/* ---------- UI sync ---------- */
function syncUI() {
  [['cl', 'l'], ['cr', 'r'], ['ct', 't'], ['cb', 'b']].forEach(([id, k]) => { $(id).value = S.crop[k]; $(id).previousElementSibling.textContent = S.crop[k] + '%'; });
  [['ab', 'b'], ['ac', 'c'], ['as', 's']].forEach(([id, k]) => { $(id).value = S.adj[k]; $(id).previousElementSibling.textContent = S.adj[k] + '%'; });
  const [w, h] = S.base ? outSize() : [0, 0]; $('rw').value = w || ''; $('rh').value = h || '';
  document.querySelectorAll('#scales .chip').forEach(b => b.classList.toggle('on', Math.abs(+b.dataset.s - S.k) < .005));
}
function fillMeta() {
  const f = S.file, [w, h] = [S.img.naturalWidth, S.img.naturalHeight];
  const rows = [['File', f.name], ['Type', f.type || 'unknown'], ['Size', (f.size / 1024).toFixed(0) + ' KB'], ['Original', w + ' × ' + h + ' px'], ['Modified', new Date(f.lastModified).toLocaleString()]];
  $('meta').innerHTML = '';
  rows.forEach(([a, b]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; $('meta').append(dt, dd); });
}
function setTab(t) {
  S.tab = t;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.panel').forEach(p => p.hidden = p.dataset.panel !== t);
  if (t === 'crop' && S.cmp) setCompare(false);
  syncUI(); render();
}
function setCompare(on) {
  S.cmp = on && S.tab !== 'crop';
  if (on && S.tab === 'crop') { setTab('adjust'); S.cmp = true; }
  $('btnCompare').setAttribute('aria-pressed', S.cmp); applyCompare();
}
function applyCompare() {
  ['before', 'tagB', 'tagA'].forEach(i => $(i).hidden = !S.cmp); $('cmp').hidden = !S.cmp;
  if (S.cmp) { const v = $('cmp').value; $('before').style.clipPath = `inset(0 ${100 - v}% 0 0)`; $('tagB').style.display = v > 15 ? '' : 'none'; $('tagA').style.display = v < 85 ? '' : 'none'; }
}

/* ---------- events ---------- */
$('btnOpen').onclick = $('btnPick').onclick = () => $('file').click();
$('file').onchange = e => { load(e.target.files[0]); e.target.value = ''; };
['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); $('drop').classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); if (ev === 'drop' || !e.relatedTarget) $('drop').classList.remove('over'); }));
document.addEventListener('drop', e => load(e.dataTransfer.files[0]));
$('btnCompare').onclick = () => setCompare(!S.cmp);
$('cmp').oninput = applyCompare;
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));

[['cl', 'l'], ['cr', 'r'], ['ct', 't'], ['cb', 'b']].forEach(([id, k]) => $(id).oninput = e => {
  const o = k === 'l' ? 'r' : k === 'r' ? 'l' : k === 't' ? 'b' : 't', v = Math.min(+e.target.value, 95 - S.crop[o]);
  S.crop[k] = v; document.querySelectorAll('#ratios .chip').forEach(c => c.classList.toggle('on', c.dataset.r === '0')); S.k = 1; syncUI(); render();
});
document.querySelectorAll('#ratios .chip').forEach(b => b.onclick = () => {
  document.querySelectorAll('#ratios .chip').forEach(c => c.classList.toggle('on', c === b));
  const r = +b.dataset.r, W = S.base.width, H = S.base.height; S.k = 1;
  if (!r) S.crop = { l: 0, r: 0, t: 0, b: 0 };
  else { let w = W, h = W / r; if (h > H) { h = H; w = H * r; } const px = (W - w) / 2 / W * 100, py = (H - h) / 2 / H * 100; S.crop = { l: px, r: px, t: py, b: py }; }
  Object.keys(S.crop).forEach(k => S.crop[k] = Math.round(S.crop[k] * 10) / 10); syncUI(); render();
});

$('rw').onchange = () => { const g = region(false); S.k = Math.min(Math.max(+$('rw').value, 1) / g.sw, Math.sqrt(MAX_PIXELS / (g.sw * g.sh))); syncUI(); };
$('rh').onchange = () => { const g = region(false); S.k = Math.min(Math.max(+$('rh').value, 1) / g.sh, Math.sqrt(MAX_PIXELS / (g.sw * g.sh))); syncUI(); };
document.querySelectorAll('#scales .chip').forEach(b => b.onclick = () => { S.k = +b.dataset.s; syncUI(); });

const turn = d => { S.rot = (S.rot + d + 4) % 4; S.crop = { l: 0, r: 0, t: 0, b: 0 }; S.k = 1; buildBase(); syncUI(); render(); };
$('rL').onclick = () => turn(-1); $('rR').onclick = () => turn(1);
const flip = k => { S.crop = { l: 0, r: 0, t: 0, b: 0 }; S[k] = !S[k]; buildBase(); syncUI(); render(); };
$('fH').onclick = () => flip('fx'); $('fV').onclick = () => flip('fy');

[['ab', 'b'], ['ac', 'c'], ['as', 's']].forEach(([id, k]) => $(id).oninput = e => { S.adj[k] = +e.target.value; e.target.previousElementSibling.textContent = S.adj[k] + '%'; render(); });
$('adjReset').onclick = () => { S.adj = { b: 100, c: 100, s: 100 }; syncUI(); render(); };

document.querySelectorAll('#fmts .chip').forEach(b => b.onclick = () => {
  S.fmt = b.dataset.f; document.querySelectorAll('#fmts .chip').forEach(c => c.classList.toggle('on', c === b)); $('qWrap').hidden = S.fmt !== 'jpeg';
});
$('q').oninput = e => e.target.previousElementSibling.textContent = e.target.value + '%';
$('q').previousElementSibling.textContent = '92%';

function save(blob, name) {
  const a = document.createElement('a'), u = URL.createObjectURL(blob);
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
$('btnExport').onclick = () => {
  if (!S.base) return;
  const [w, h] = outSize(), jpeg = S.fmt === 'jpeg', ext = jpeg ? 'jpg' : 'png', mime = 'image/' + S.fmt;
  const base = ($('name').value.trim() || 'edited').replace(/[\\/:*?"<>|]+/g, '_');
  const c = document.createElement('canvas');
  try { draw(c, w, h, false, jpeg); } catch (e) { return toast('Image is too large for this device. Reduce the size and try again.'); }
  c.toBlob(blob => {
    if (!blob) return toast('Export failed. Try a smaller size.');
    save(blob, base + '.' + ext);
    if ($('sidecar').checked) {
      const note = {
        tool: 'Gemini Image Studio (local, in-browser editor)', exportedAt: new Date().toISOString(),
        source: { fileName: S.file.name, type: S.file.type, bytes: S.file.size, width: S.img.naturalWidth, height: S.img.naturalHeight },
        attribution: $('attr').value || 'Not specified',
        edits: { rotationDegrees: S.rot * 90, flipHorizontal: S.fx, flipVertical: S.fy, cropPercent: S.crop, outputSize: [w, h], brightness: S.adj.b, contrast: S.adj.c, saturation: S.adj.s, format: mime },
        notice: 'This image was edited locally. Editing does not remove, bypass or disable SynthID or any other invisible watermark. Original metadata and content credentials are not carried over by this tool.'
      };
      setTimeout(() => save(new Blob([JSON.stringify(note, null, 2)], { type: 'application/json' }), base + '.provenance.json'), 400);
    }
    toast('Saved ' + w + ' × ' + h + ' ' + ext.toUpperCase());
  }, mime, jpeg ? +$('q').value / 100 : undefined);
};
$('btnOrig').onclick = () => S.file && (save(S.file, S.file.name), toast('Original copy saved.'));
$('btnReset').onclick = () => {
  Object.assign(S, { rot: 0, fx: false, fy: false, k: 1, adj: { b: 100, c: 100, s: 100 }, crop: { l: 0, r: 0, t: 0, b: 0 } });
  buildBase(); syncUI(); render(); toast('All edits reset.');
};
window.addEventListener('resize', render);
})();
