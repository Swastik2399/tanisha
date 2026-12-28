const canvas = document.getElementById("c"), ctx = canvas.getContext("2d");
const layer = document.createElement("canvas"), lx = layer.getContext("2d");
const caption = document.getElementById("caption");
const W = 1000, H = 1400, words = [];
const make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const mask = make(W * 2, H * 2), pic = make(W, H), face = make(W, H);
const fx = face.getContext("2d");
const song = new Audio("song.mp3");
song.loop = true;
let eyes, EW, EH, skins, frames, last, clock = 0, paused = false, started = false, missing = false;

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = layer.width = innerWidth * d;
  canvas.height = layer.height = innerHeight * d;
}
addEventListener("resize", resize);
resize();

function buildWords() {
  const m = mask.getContext("2d");
  m.scale(2, 2);
  m.font = "bold 10px sans-serif";
  m.fillStyle = "#fff";
  let i = 0;
  for (let y = 9; y < H + 9; y += 9) {
    for (let x = -(y % 37); x < W; ) {
      const t = LANGUAGES[i++ % LANGUAGES.length][1];
      const w = m.measureText(t).width;
      words.push({ t, x, y, w });
      m.fillText(t, x, y);
      x += w + 3;
    }
  }
}

function tint(source) {
  const p = pic.getContext("2d");
  const s = Math.max(W / source.width, H / source.height);
  const w = source.width * s, h = source.height * s;
  p.drawImage(source, (W - w) / 2, (H - h) / 2, w, h);
  const img = p.getImageData(0, 0, W, H), a = img.data;
  for (let i = 0; i < a.length; i += 4) {
    let v = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / 255;
    v = Math.min(1, Math.max(0, (v - .5) * 1.4 + .53));
    a[i] = 15 + 235 * v * v;
    a[i + 1] = 30 + 220 * v * Math.sqrt(v);
    a[i + 2] = 75 + 180 * v;
  }
  p.putImageData(img, 0, 0);
}

function placeholder() {
  const c = make(W, H), g = c.getContext("2d");
  g.fillStyle = "#ccc";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#222";
  for (const x of [340, 660]) {
    g.beginPath();
    g.ellipse(x, 590, 90, 40, 0, 0, 7);
    g.fill();
  }
  return c;
}

// First visit: tap both eyes
function setup() {
  const taps = [];
  let box;
  const show = () => {
    if (eyes) return;
    const s = Math.min(canvas.width / W, canvas.height / H);
    box = { s, x: (canvas.width - W * s) / 2, y: (canvas.height - H * s) / 2 };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(pic, box.x, box.y, W * s, H * s);
    ctx.fillStyle = "#ff3b6b";
    for (const e of taps) {
      ctx.beginPath();
      ctx.arc(box.x + e.x * W * s, box.y + e.y * H * s, 8, 0, 7);
      ctx.fill();
    }
    caption.textContent = missing ? "photo.jpg not found"
      : taps.length ? "Now tap the other eye" : "Tap the center of one eye";
    requestAnimationFrame(show);
  };
  canvas.onclick = ev => {
    if (missing) return;
    const d = canvas.width / canvas.clientWidth;
    taps.push({
      x: +((ev.clientX * d - box.x) / (W * box.s)).toFixed(3),
      y: +((ev.clientY * d - box.y) / (H * box.s)).toFixed(3)
    });
    if (taps.length < 2) return;
    taps.sort((a, b) => a.x - b.x);
    localStorage.setItem("eyes:" + location.pathname, JSON.stringify(taps));
    prompt("To save for everyone, paste this as your pic.js",
      `const PIC = { file: "${PIC.file}", leftEye: ${JSON.stringify(taps[0])}, rightEye: ${JSON.stringify(taps[1])}, ready: true };`);
    start(taps);
  };
  show();
}

// Both eyes close and open together
function blink(b) {
  fx.drawImage(pic, 0, 0);
  if (b <= 0) return;
  eyes.forEach(([x, y], i) => {
    fx.save();
    fx.beginPath();
    fx.ellipse(x, y, EW, EH, 0, 0, 7);
    fx.clip();
    fx.fillStyle = skins[i];
    fx.fillRect(x - EW, y - EH, EW * 2, EH * 2 * b);
    fx.restore();
  });
}

function lashes(b) {
  ctx.strokeStyle = "#030817";
  ctx.lineWidth = EH * .25;
  ctx.lineCap = "round";
  for (const [x, y] of eyes) {
    const edge = y - EH + EH * 1.7 * b;
    ctx.beginPath();
    ctx.moveTo(x - EW * .9, edge - EH * .25);
    ctx.quadraticCurveTo(x, edge + EH * .5, x + EW * .9, edge - EH * .25);
    ctx.stroke();
  }
}

// 5 languages pop out while zoomed
function popOut(cw, ch) {
  const spots = [[.3, .17], [.7, .27], [.5, .68], [.3, .79], [.7, .9]];
  const round = Math.floor(clock / 3);
  spots.forEach(([sx, sy], i) => {
    const t = clock % 3 - i * .2;
    if (t <= 0) return;
    const u = Math.min(t / .45, 1) - 1;
    const scale = 1 + 2.7 * u * u * u + 1.7 * u * u;
    const [name, phrase] = LANGUAGES[(round * 5 + i) % LANGUAGES.length];
    const size = cw * .065;
    ctx.save();
    ctx.translate(cw * sx, ch * sy);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.max(0, Math.min(1, (3 - clock % 3) * 3));
    ctx.textAlign = "center";
    ctx.shadowColor = "#3d8bff";
    ctx.shadowBlur = size * .8;
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${size}px Georgia, serif`;
    ctx.fillText(phrase, 0, 0, cw * .55);
    ctx.font = `${size * .45}px sans-serif`;
    ctx.fillStyle = "#b8d4ff";
    ctx.fillText(name, 0, size * .8);
    ctx.restore();
  });
}

const ease = t => t * t * (3 - 2 * t);

function start(points) {
  eyes = points.map(e => [e.x * W, e.y * H]);
  const [L, R] = eyes;
  EW = Math.hypot(R[0] - L[0], R[1] - L[1]) * .28;
  EH = EW * .55;
  const p = pic.getContext("2d");
  skins = eyes.map(([x, y]) => `rgb(${p.getImageData(x, Math.min(H - 1, y + EH * 1.6), 1, 1).data.slice(0, 3)})`);

  const mid = words.reduce((a, b) =>
    Math.hypot(b.x + b.w / 2 - 500, b.y - 600) < Math.hypot(a.x + a.w / 2 - 500, a.y - 600) ? b : a);
  const first = [mid.x + mid.w / 2, mid.y - 3, 14], all = [500, 700, 1];
  frames = [[0, ...first], [2, ...first], [7, ...all], [10, ...all],
    [13, ...L, 3.5], [17, ...L, 4.5], [20, ...R, 3.5], [24, ...R, 4.5],
    [28, ...all], [31, ...all], [35, ...first]];

  canvas.onclick = () => {
    if (!started) { started = true; clock = 0; }
    else paused = !paused;
    if (paused) song.pause();
    else song.play().catch(() => {});
  };
  requestAnimationFrame(draw);
}

function camera(t) {
  let i = 0;
  while (t >= frames[i + 1][0]) i++;
  const a = frames[i], b = frames[i + 1];
  const k = ease((t - a[0]) / (b[0] - a[0]));
  const z = a[3] * Math.pow(b[3] / a[3], k);
  const m = a[3] === b[3] ? k : (1 / z - 1 / a[3]) / (1 / b[3] - 1 / a[3]);
  return { x: a[1] + (b[1] - a[1]) * m, y: a[2] + (b[2] - a[2]) * m, z };
}

function draw(now) {
  if (!paused) clock += Math.min((now - (last || now)) / 1000, .05);
  last = now;
  const t = clock % 35, cam = camera(t);
  const cw = canvas.width, ch = canvas.height;
  const k = Math.max(cw / W, Math.min(ch / H, cw / W * 1.3)) * cam.z;
  const move = [k, 0, 0, k, cw / 2 - cam.x * k, ch / 2 - cam.y * k];

  const p = clock % 2.5;
  const b = p < .6 ? Math.min(1, Math.sin(p / .6 * Math.PI) * 1.4) : 0;
  blink(b);

  lx.setTransform(1, 0, 0, 1, 0, 0);
  lx.globalCompositeOperation = "source-over";
  lx.clearRect(0, 0, cw, ch);
  lx.setTransform(...move);
  if (cam.z < 2) lx.drawImage(mask, 0, 0, W, H);
  else {
    lx.font = "bold 10px sans-serif";
    lx.fillStyle = "#fff";
    const hw = cw / 2 / k, hh = ch / 2 / k;
    for (const w of words)
      if (Math.abs(w.y - cam.y) < hh + 12 && w.x < cam.x + hw && w.x + w.w > cam.x - hw)
        lx.fillText(w.t, w.x, w.y);
  }
  lx.globalCompositeOperation = "source-in";
  lx.drawImage(face, 0, 0);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#030817";
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(...move);
  ctx.globalAlpha = .35;
  ctx.drawImage(face, 0, 0);
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  if (b > 0) {
    ctx.setTransform(...move);
    lashes(b);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (cam.z > 2) popOut(cw, ch);

  const text = !started ? "Tap to play ♪"
    : t < 4 ? "before 2026 ends, I made you this"
    : t < 8 ? "every “I love you”"
    : t < 12 ? "became you" : t > 28 && t < 33 ? "I love you ❤" : "";
  if (text) caption.textContent = text;
  caption.style.opacity = text ? 1 : 0;
  requestAnimationFrame(draw);
}

function begin(source) {
  tint(source);
  buildWords();
  const saved = JSON.parse(localStorage.getItem("eyes:" + location.pathname));
  if (location.hash !== "#set" && PIC.ready) start([PIC.leftEye, PIC.rightEye]);
  else if (location.hash !== "#set" && saved) start(saved);
  else setup();
}

const photo = new Image();
photo.onload = () => begin(photo);
photo.onerror = () => { missing = true; begin(placeholder()); };
photo.src = PIC.file;
