// PixelMe · gerador de avatar em pixel art · Lucas Costa
// Tudo roda no navegador: a foto nunca é enviada para servidor nenhum.

const $ = (s) => document.querySelector(s);

/* ---------- Paletas ---------- */
const hex = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const PALETAS = [
  { id: "auto", nome: "Fiel à foto", cores: null },
  { id: "pico8", nome: "PICO-8", cores: "000000 1D2B53 7E2553 008751 AB5236 5F574F C2C3C7 FFF1E8 FF004D FFA300 FFEC27 00E436 29ADFF 83769C FF77A8 FFCCAA".split(" ").map(hex) },
  { id: "gameboy", nome: "Game Boy", cores: "0F380F 306230 8BAC0F 9BBC0F".split(" ").map(hex) },
  { id: "neon", nome: "Neon", cores: "0C0D0C 26301C 5E7A26 9CC93A C6F24E F4F2EC".split(" ").map(hex) },
  { id: "sepia", nome: "Sépia", cores: "2B1D0E 5C4023 8F6B43 C9A77C F0E0C6".split(" ").map(hex) },
  { id: "pb", nome: "Preto e branco", cores: "000000 555555 AAAAAA FFFFFF".split(" ").map(hex) }
];
const GRADES = [16, 24, 32, 40, 48, 64];

/* ---------- Estado ---------- */
const st = {
  img: null, cx: 0, cy: 0, zoom: 1,
  grade: 32, paleta: "auto", cores: 12,
  fundo: "manter", corFundo: hex("c6f24e"), tol: 22, contorno: true,
  bri: 0, con: 15, sat: 15, dither: false, gradeOn: false,
  saida: null // ImageData N×N do resultado
};

/* ---------- Monta os controles ---------- */
$("#grades").innerHTML = GRADES.map((g) => `<button type="button" data-v="${g}" aria-pressed="${g === st.grade}">${g}×${g}</button>`).join("");
$("#paletas").innerHTML = PALETAS.map((p) => `
  <button type="button" class="pal" data-v="${p.id}" aria-pressed="${p.id === st.paleta}">
    <span class="pal__sw">${p.cores ? p.cores.slice(0, 8).map((c) => `<i style="background:rgb(${c})"></i>`).join("") : '<i class="pal__auto"></i>'}</span>
    <span>${p.nome}</span>
  </button>`).join("");

const grupo = (sel, chave, conv = (v) => v) => {
  $(sel).addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b) return;
    st[chave] = conv(b.dataset.v);
    $(sel).querySelectorAll("button[data-v]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    atualizarVisiveis();
    agendar();
  });
};
grupo("#grades", "grade", Number);
grupo("#paletas", "paleta");
grupo("#fundos", "fundo");

const slider = (id, chave) => {
  const el = $("#" + id), out = $("#out-" + id);
  el.addEventListener("input", () => { st[chave] = Number(el.value); if (out) out.textContent = el.value; agendar(); });
};
slider("cores", "cores"); slider("tol", "tol"); slider("bri", "bri"); slider("con", "con"); slider("sat", "sat");
$("#cor-fundo").addEventListener("input", (e) => { st.corFundo = hex(e.target.value.slice(1)); agendar(); });
$("#contorno").addEventListener("change", (e) => { st.contorno = e.target.checked; agendar(); });
$("#dither").addEventListener("change", (e) => { st.dither = e.target.checked; agendar(); });
$("#grade-on").addEventListener("change", (e) => { st.gradeOn = e.target.checked; desenharSaida(); });

function atualizarVisiveis() {
  $("#ctl-cores").hidden = st.paleta !== "auto";
  $("#row-fundo").hidden = st.fundo === "manter";
  $("#row-contorno").hidden = st.fundo === "manter";
  $("#dica-fundo").hidden = st.fundo === "manter";
  $("#cor-fundo").closest("label").hidden = st.fundo !== "cor";
}
atualizarVisiveis();

/* ---------- Carregar foto ---------- */
const arquivo = $("#arquivo"), drop = $("#drop");
function carregar(src, inicio) {
  const im = new Image();
  im.onload = () => {
    st.img = im;
    const i = inicio || { x: 0.5, y: 0.42, zoom: 1.25 };
    st.cx = im.naturalWidth * i.x; st.cy = im.naturalHeight * i.y; st.zoom = i.zoom;
    $("#zoom").value = st.zoom;
    drop.hidden = true; $("#crop").hidden = false; $("#exemplo").hidden = true;
    ["#baixar", "#copiar", "#comparar"].forEach((s) => ($(s).disabled = false));
    $("#vazio").hidden = true;
    limitar(); agendar();
  };
  im.onerror = () => status("Não consegui abrir essa imagem. Tente outro arquivo.", true);
  im.src = src;
}
arquivo.addEventListener("change", () => { const f = arquivo.files[0]; if (f) carregar(URL.createObjectURL(f)); });
["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("is-over"); }));
drop.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f && f.type.startsWith("image/")) carregar(URL.createObjectURL(f)); });
$("#exemplo").addEventListener("click", () => carregar("exemplo.jpg", { x: 0.55, y: 0.36, zoom: 2.1 }));
$("#trocar").addEventListener("click", () => arquivo.click());

/* ---------- Recorte (arrastar e zoom) ---------- */
const cvCrop = $("#cv-crop"), ctxCrop = cvCrop.getContext("2d");
const lado = () => Math.min(st.img.naturalWidth, st.img.naturalHeight) / st.zoom;
function limitar() {
  const l = lado() / 2, w = st.img.naturalWidth, h = st.img.naturalHeight;
  st.cx = Math.min(Math.max(st.cx, l), w - l);
  st.cy = Math.min(Math.max(st.cy, l), h - l);
}
let arrasto = null;
cvCrop.addEventListener("pointerdown", (e) => { if (!st.img) return; arrasto = { x: e.clientX, y: e.clientY, cx: st.cx, cy: st.cy }; cvCrop.setPointerCapture(e.pointerId); });
cvCrop.addEventListener("pointermove", (e) => {
  if (!arrasto) return;
  const k = lado() / cvCrop.getBoundingClientRect().width;
  st.cx = arrasto.cx - (e.clientX - arrasto.x) * k;
  st.cy = arrasto.cy - (e.clientY - arrasto.y) * k;
  limitar(); agendar();
});
["pointerup", "pointercancel"].forEach((t) => cvCrop.addEventListener(t, () => (arrasto = null)));
$("#zoom").addEventListener("input", (e) => { st.zoom = Number(e.target.value); limitar(); agendar(); });
cvCrop.addEventListener("wheel", (e) => {
  if (!st.img) return; e.preventDefault();
  st.zoom = Math.min(4, Math.max(1, st.zoom * (e.deltaY < 0 ? 1.06 : 0.94)));
  $("#zoom").value = st.zoom; limitar(); agendar();
}, { passive: false });

/* ---------- Processamento ---------- */
// distância "redmean": mais próxima de como o olho humano compara cores
const dist2 = (a, b) => {
  const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
};
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

function amostrar(N) {
  // reduz o recorte para N×N fazendo a média de blocos 4×4 (fica mais limpo que só encolher)
  const S = N * 4, c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high";
  const l = lado();
  x.drawImage(st.img, st.cx - l / 2, st.cy - l / 2, l, l, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data, px = [];
  for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const o = ((y * 4 + j) * S + (xx * 4 + i)) * 4;
      r += d[o]; g += d[o + 1]; b += d[o + 2];
    }
    px.push([r / 16, g / 16, b / 16]);
  }
  return px;
}

function ajustar(px) {
  const c = st.con * 2.55, f = (259 * (c + 255)) / (255 * (259 - c)), s = 1 + st.sat / 100, b = st.bri * 1.6;
  return px.map(([r, g, bl]) => {
    r = f * (r - 128) + 128 + b; g = f * (g - 128) + 128 + b; bl = f * (bl - 128) + 128 + b;
    const l = 0.299 * r + 0.587 * g + 0.114 * bl;
    return [clamp(l + (r - l) * s), clamp(l + (g - l) * s), clamp(l + (bl - l) * s)];
  });
}

function mascaraFundo(px, N) {
  // fundo = tudo que está ligado à borda e tem cor parecida com a da borda
  const fundo = new Uint8Array(N * N);
  if (st.fundo === "manter") return fundo;
  // suaviza antes de comparar, para a textura de uma parede não virar "manchas"
  const orig = px;
  px = orig.map((_, i) => {
    const x = i % N, y = (i / N) | 0, s = [0, 0, 0]; let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const q = orig[ny * N + nx]; s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; n++;
    }
    return [s[0] / n, s[1] / n, s[2] / n];
  });
  const borda = [];
  for (let i = 0; i < N; i++) borda.push(i, (N - 1) * N + i, i * N, i * N + N - 1);
  const ref = [0, 1, 2].map((k) => { const v = borda.map((i) => px[i][k]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const lim = (st.tol * 3) ** 2, fila = [];
  for (const i of borda) if (!fundo[i] && dist2(px[i], ref) < lim) { fundo[i] = 1; fila.push(i); }
  while (fila.length) {
    const i = fila.pop(), x = i % N, y = (i / N) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const n = ny * N + nx;
      if (!fundo[n] && dist2(px[n], ref) < lim && dist2(px[n], px[i]) < lim * 0.6) { fundo[n] = 1; fila.push(n); }
    }
  }
  // pixels de frente quase cercados por fundo viram fundo (limpa respingos)
  for (let passada = 0; passada < 2; passada++) {
    const novo = fundo.slice();
    for (let i = 0; i < N * N; i++) {
      if (fundo[i]) continue;
      const x = i % N, y = (i / N) | 0; let viz = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || fundo[ny * N + nx]) viz++;
      }
      if (viz >= 3) novo[i] = 1;
    }
    fundo.set(novo);
  }
  return fundo;
}

function kmeans(cores, k) {
  if (!cores.length) return [[0, 0, 0]];
  k = Math.min(k, cores.length);
  // começa com cores espalhadas pela luminosidade, depois refina
  const ord = [...cores].sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
  let c = Array.from({ length: k }, (_, i) => ord[Math.floor(((i + 0.5) / k) * ord.length)].slice());
  for (let it = 0; it < 10; it++) {
    const soma = c.map(() => [0, 0, 0, 0]);
    for (const p of cores) {
      let m = 0, md = Infinity;
      for (let j = 0; j < c.length; j++) { const d = dist2(p, c[j]); if (d < md) { md = d; m = j; } }
      soma[m][0] += p[0]; soma[m][1] += p[1]; soma[m][2] += p[2]; soma[m][3]++;
    }
    c = soma.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : c[j]));
  }
  return c.map((x) => x.map(Math.round));
}

function quantizar(px, fundo, N, pal) {
  const out = px.map((p) => p.slice());
  const perto = (p) => { let m = pal[0], md = Infinity; for (const q of pal) { const d = dist2(p, q); if (d < md) { md = d; m = q; } } return m; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (fundo[i]) continue;
    const velho = out[i], novo = perto(velho);
    out[i] = novo.slice();
    if (!st.dither) continue;
    const erro = [velho[0] - novo[0], velho[1] - novo[1], velho[2] - novo[2]];
    const espalhar = (dx, dy, f) => {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny >= N || nx >= N || fundo[ny * N + nx]) return;
      const q = out[ny * N + nx];
      for (let k = 0; k < 3; k++) q[k] = clamp(q[k] + erro[k] * f);
    };
    espalhar(1, 0, 7 / 16); espalhar(-1, 1, 3 / 16); espalhar(0, 1, 5 / 16); espalhar(1, 1, 1 / 16);
  }
  return out;
}

function processar() {
  const N = st.grade;
  let px = ajustar(amostrar(N));
  const fundo = mascaraFundo(px, N);
  const frente = px.filter((_, i) => !fundo[i]);
  const paleta = PALETAS.find((p) => p.id === st.paleta);
  const pal = paleta.cores || kmeans(frente.length ? frente : px, st.cores);
  const q = quantizar(px, fundo, N, pal);
  const img = new ImageData(N, N);
  const contornar = st.contorno && st.fundo !== "manter";
  for (let i = 0; i < N * N; i++) {
    const o = i * 4, x = i % N, y = (i / N) | 0;
    let cor = q[i], a = 255;
    if (fundo[i]) {
      const vizinhoFrente = contornar && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx >= 0 && ny >= 0 && nx < N && ny < N && !fundo[ny * N + nx];
      });
      if (vizinhoFrente) cor = [14, 14, 14];
      else if (st.fundo === "cor") cor = st.corFundo;
      else a = 0;
    }
    img.data[o] = cor[0]; img.data[o + 1] = cor[1]; img.data[o + 2] = cor[2]; img.data[o + 3] = a;
  }
  st.saida = img;
}

/* ---------- Desenho ---------- */
const cvOut = $("#cv-out"), ctxOut = cvOut.getContext("2d");
function desenharRecorte(alvo, ctx) {
  const l = lado();
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, alvo.width, alvo.height);
  ctx.drawImage(st.img, st.cx - l / 2, st.cy - l / 2, l, l, 0, 0, alvo.width, alvo.height);
}
function desenharSaida() {
  if (!st.saida) return;
  const N = st.saida.width, t = document.createElement("canvas");
  t.width = t.height = N; t.getContext("2d").putImageData(st.saida, 0, 0);
  ctxOut.clearRect(0, 0, cvOut.width, cvOut.height);
  ctxOut.imageSmoothingEnabled = false;
  ctxOut.drawImage(t, 0, 0, cvOut.width, cvOut.height);
  if (st.gradeOn) {
    const p = cvOut.width / N;
    ctxOut.strokeStyle = "rgba(0,0,0,.25)"; ctxOut.lineWidth = 1;
    ctxOut.beginPath();
    for (let i = 1; i < N; i++) { const v = Math.round(i * p) + 0.5; ctxOut.moveTo(v, 0); ctxOut.lineTo(v, cvOut.height); ctxOut.moveTo(0, v); ctxOut.lineTo(cvOut.width, v); }
    ctxOut.stroke();
  }
}
let pedido = 0;
function agendar() {
  if (!st.img) return;
  cancelAnimationFrame(pedido);
  pedido = requestAnimationFrame(() => {
    desenharRecorte(cvCrop, ctxCrop);
    try { processar(); desenharSaida(); status(""); }
    catch (e) { status("Não consegui processar essa imagem.", true); console.error(e); }
  });
}

/* ---------- Comparar, baixar e copiar ---------- */
const comparar = $("#comparar");
const mostrarOriginal = (sim) => { if (!st.img) return; sim ? desenharRecorte(cvOut, ctxOut) : desenharSaida(); };
comparar.addEventListener("pointerdown", () => mostrarOriginal(true));
["pointerup", "pointerleave", "pointercancel"].forEach((t) => comparar.addEventListener(t, () => mostrarOriginal(false)));
comparar.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); mostrarOriginal(true); } });
comparar.addEventListener("keyup", () => mostrarOriginal(false));

function pngGrande() {
  const tam = Number($("#escala").value), N = st.saida.width;
  const t = document.createElement("canvas"); t.width = t.height = N; t.getContext("2d").putImageData(st.saida, 0, 0);
  const c = document.createElement("canvas"); c.width = c.height = tam;
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, tam, tam);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}
$("#baixar").addEventListener("click", async () => {
  const blob = await pngGrande(), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `meu-avatar-pixel-${st.grade}.png`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  status("Imagem baixada ✓");
});
$("#copiar").addEventListener("click", async () => {
  try { await navigator.clipboard.write([new ClipboardItem({ "image/png": pngGrande() })]); status("Imagem copiada ✓ Cole onde quiser."); }
  catch { status("Seu navegador não deixou copiar. Use o botão Baixar.", true); }
});
function status(t, erro) { const s = $("#status"); s.textContent = t; s.classList.toggle("is-erro", !!erro); }
