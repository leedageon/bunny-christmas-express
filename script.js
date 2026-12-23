// ───────── 에셋: 같은 이름으로 파일을 바꾸면 그대로 교체됩니다 ─────────
const IMG = 'assets/images/', AUD = 'assets/audio/';
const IMAGES = {
  background: IMG + 'background.webp',
  open: IMG + 'background-open.webp',      // background 와 같은 구도에서 문이 열리고 산타가 선 장면
  ending: IMG + 'santa-ending.webp',
  front: IMG + 'bunny-front.webp',
  hop: IMG + 'bunny-hop.webp',             // 오른쪽을 보는 옆모습
  approach: IMG + 'bunny-approach.webp',
  kiss: IMG + 'bunny-kiss.webp',           // 카메라를 안 쓸 때 화면에 뽀뽀
  kissSide: IMG + 'bunny-kiss-side.webp',  // 카메라 속 사용자를 따라다니는 토끼. 왼쪽을 보는 옆모습
  letter: IMG + 'bunny-letter.webp',       // 오른쪽을 보는 옆모습
  back: IMG + 'bunny-back.webp',
  paper: IMG + 'letter-paper.webp',        // 편지지. style.css 에서 사용
  envelope: IMG + 'envelope.webp',
};
const SOUNDS = { bgm: AUD + 'christmas-bgm.mp3', bells: AUD + 'bells.mp3', hop: AUD + 'snow-hop.mp3', kiss: AUD + 'kiss.mp3' };
const NOSE = { x: .08, y: .445 };          // bunny-kiss-side 이미지 안에서 코끝의 위치(0~1)
const DOOR = { x: 1072, y: 470 };         // 배경(1600x900) 안에서 오두막 문 앞의 위치

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const $ = (id) => document.getElementById(id);
const sleep = (s) => new Promise(r => gsap.delayedCall(s, r));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

// ───────── 이미지 ─────────
const EL = { background: 'background', open: 'background-open', ending: 'ending-art', kiss: 'kiss', kissSide: 'kiss-side' };
for (const [name, id] of Object.entries(EL)) $(id).src = IMAGES[name];
// 포즈를 바꿀 때 깜빡이지 않도록 미리 디코딩하고 붙들어 둡니다
const preloaded = Object.values(IMAGES).map(src => Object.assign(new Image(), { src }));
const assetsReady = Promise.all(preloaded.map(i => i.decode().catch(() => console.warn('이미지를 찾지 못했어요:', i.src))));

// ───────── 월드 카메라 ─────────
let W, H, base;
const cam = { x: 0, y: 0, z: 1 };
const home = () => ({ x: W > H ? 800 : DOOR.x, y: 480 });

function view() {
  const s = base * cam.z, hw = W / s / 2, hh = H / s / 2;
  return { s, x: clamp(cam.x, hw, 1600 - hw), y: clamp(cam.y, hh, 900 - hh) };
}
const toScreen = (x, y) => { const v = view(); return { x: W / 2 + (x - v.x) * v.s, y: H / 2 + (y - v.y) * v.s, s: v.s }; };

// ───────── 토끼 ─────────
const bunny = { x: 0, y: 0, s: 1, h: 0, sq: 1, flip: 1, on: false };
const small = () => W > H ? 1 : .75;   // 세로 화면에서는 토끼를 작게
const setPose = (n) => { $('bunny').src = IMAGES[n]; };

function drawWorld() {
  const v = view();
  $('world').style.transform = `translate(${W / 2 - v.x * v.s}px, ${H / 2 - v.y * v.s}px) scale(${v.s})`;
  const b = bunny;
  $('bunny').style.visibility = b.on ? 'visible' : 'hidden';
  $('bunny').style.transform = `translate(${b.x}px, ${b.y - b.h * b.s}px) scale(${b.s * b.flip * (2 - b.sq)}, ${b.s * b.sq})`;
  $('shadow').style.opacity = b.on ? .45 - b.h / 320 : 0;
  $('shadow').style.transform = `translate(${b.x}px, ${b.y}px) scale(${b.s * (1 - b.h / 300)})`;
}

function land() {
  const p = toScreen(bunny.x, bunny.y);
  for (let i = 0; i < 16; i++) particles.push({ kind: 'puff', x: p.x + rand(-40, 40) * bunny.s * p.s, y: p.y, vx: rand(-90, 90) * bunny.s, vy: rand(-150, -30) * bunny.s, r: rand(2, 6) * Math.max(.3, bunny.s), life: 1 });
  const i = document.createElement('i');
  const angle = Math.atan2(bunny.dy, bunny.dx) * 180 / Math.PI;
  i.style.cssText = `left:${bunny.x}px;top:${bunny.y}px;transform:scale(${bunny.s * 1.3}, ${bunny.s * .9}) rotate(${angle}deg)`;
  $('prints').append(i);
  sfx('hop', bunny.s);
}

async function hopTo(to, count, each, height = 70) {
  const from = { x: bunny.x, y: bunny.y, s: bunny.s };
  bunny.dx = to.x - from.x; bunny.dy = to.y - from.y;
  const tl = gsap.timeline();
  for (let i = 1; i <= count; i++) {
    const t = i / count, at = (i - 1) * each;
    // 멀어질 때 화면상 속도가 일정하도록 크기는 등비로 줄입니다
    const s = from.s * (to.s / from.s) ** t;
    const k = Math.abs(to.s - from.s) < .01 ? t : (s - from.s) / (to.s - from.s);
    tl.to(bunny, { x: from.x + bunny.dx * k, y: from.y + bunny.dy * k, s, duration: each * .84, ease: 'none' }, at)
      .to(bunny, { h: height, sq: 1.05, duration: each * .42, ease: 'power2.out' }, at)
      .to(bunny, { h: 0, duration: each * .42, ease: 'power2.in' }, at + each * .42)
      .call(land, null, at + each * .84)
      .to(bunny, { sq: .87, duration: each * .08 }, at + each * .84)
      .to(bunny, { sq: 1, duration: each * .08 }, at + each * .92);
  }
  await tl;
}

// ───────── 눈·눈가루·하트 ─────────
const fx = $('fx').getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let flakes = [], particles = [];

function resize() {
  W = innerWidth; H = innerHeight;
  base = Math.max(W / 1600, H / 900);
  const d = Math.min(devicePixelRatio, 2);
  $('fx').width = W * d; $('fx').height = H * d;
  fx.setTransform(d, 0, 0, d, 0, 0);
  flakes = Array.from({ length: calm ? 30 : clamp(W * H / 6500, 60, 190) | 0 }, () => {
    const z = Math.random();
    return { x: rand(0, W), y: rand(0, H), r: .8 + z * z * 3.4, v: 16 + z * 44, p: rand(0, 6.3), a: .45 + z * .5 };
  });
  if (!busy) Object.assign(cam, home(), { z: 1 });
}

function drawFx(t, dt) {
  fx.clearRect(0, 0, W, H);
  fx.fillStyle = '#fff';
  for (const f of flakes) {
    f.y += f.v * dt; f.x += Math.sin(t * .6 + f.p) * 12 * dt;
    if (f.y > H + 5) { f.y = -5; f.x = rand(0, W); }
    fx.globalAlpha = f.a;
    fx.beginPath(); fx.arc(f.x, f.y, f.r, 0, 6.3); fx.fill();
  }
  particles = particles.filter(p => (p.life -= dt * (p.kind === 'heart' ? .42 : 1.5)) > 0);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    fx.globalAlpha = Math.min(1, p.life * 1.6);
    if (p.kind === 'puff') {
      p.vy += 340 * dt;
      fx.fillStyle = '#fff'; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 6.3); fx.fill();
    } else {
      p.vx *= .985; p.vy = p.vy * .985 - 14 * dt;
      fx.save(); fx.translate(p.x, p.y); fx.rotate(Math.sin(t * 2 + p.r) * .25); fx.scale(p.r, p.r);
      fx.fillStyle = p.color; fx.beginPath(); fx.moveTo(0, .9);
      fx.bezierCurveTo(-1.6, -.2, -.8, -1.3, 0, -.5); fx.bezierCurveTo(.8, -1.3, 1.6, -.2, 0, .9);
      fx.fill(); fx.restore();
    }
  }
  fx.globalAlpha = 1;
}

function hearts(x, y) {
  for (let i = 0; i < 24; i++) {
    const a = rand(-Math.PI, 0), v = rand(60, 250);
    particles.push({ kind: 'heart', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(8, 21), life: rand(.7, 1.1), color: ['#f08ea0', '#e45f7a', '#f9b9c2'][i % 3] });
  }
}

// ───────── 소리 (mp3 가 없으면 직접 합성) ─────────
let ac, master, soundOn = true, bgmStarted = false;
const files = {};
for (const [n, src] of Object.entries(SOUNDS)) {
  const a = new Audio(src);
  a.oncanplaythrough = () => { files[n] = a; };
}

function note(freq, at, len, vol, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + len);
  o.connect(g).connect(master); o.start(at); o.stop(at + len);
  return o;
}
function noise(at, len, vol, freq) {
  const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(master); s.start(at);
}
function sfx(name, vol = 1) {
  if (!ac || !soundOn) return;
  if (files[name]) { const a = files[name].cloneNode(); a.volume = clamp(vol, .1, 1); a.play().catch(() => {}); return; }
  const t = ac.currentTime + .01;
  if (name === 'hop') { noise(t, .13, .8 * vol, 1500); noise(t + .05, .1, .5 * vol, 2600); }
  if (name === 'bells') for (let i = 0; i < 6; i++) for (const f of [2093, 2794, 3729]) note(f, t + i * .16, .3, .035);
  if (name === 'kiss') {
    const o = note(420, t, .16, .4); o.frequency.exponentialRampToValueAtTime(1500, t + .1);
    noise(t + .08, .05, 1, 2400);
    [1319, 1661, 1976].forEach((f, i) => note(f, t + .2 + i * .09, .9, .08));
  }
}

// 고요한 밤 (1818, 저작권 만료). [음, 박]
const N = { 0: 0, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E4: 329.6, F4: 349.2, F5: 698.5, E5: 659.3, D4: 293.7, C4: 261.6 };
const TUNE = 'G4 1.5,A4 .5,G4 1,E4 3,G4 1.5,A4 .5,G4 1,E4 3,D5 2,D5 1,B4 3,C5 2,C5 1,G4 3,A4 2,A4 1,C5 1.5,B4 .5,A4 1,G4 1.5,A4 .5,G4 1,E4 3,A4 2,A4 1,C5 1.5,B4 .5,A4 1,G4 1.5,A4 .5,G4 1,E4 3,D5 2,D5 1,F5 1.5,D5 .5,B4 1,C5 3,E5 3,C5 1,G4 1,E4 1,G4 1.5,F4 .5,D4 1,C4 3,0 3'
  .split(',').map(s => s.split(' ')).map(([n, b]) => [N[n], +b]);
let tuneTimer;
function playTune(at = ac.currentTime + .1) {
  for (const [f, beats] of TUNE) { if (f) { note(f * 2, at, 2, .07); note(f * 4, at, .8, .018); note(f, at, 2.2, .03, 'triangle'); } at += beats * .52; }
  tuneTimer = setTimeout(() => playTune(Math.max(at, ac.currentTime + .1)), Math.max(0, (at - ac.currentTime - .5) * 1000));
}
function startAudio() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); }
  ac.resume();
  if (bgmStarted) return;
  bgmStarted = true;
  if (files.bgm) { files.bgm.loop = true; files.bgm.volume = .5; files.bgm.play().catch(() => {}); } else playTune();
}
$('sound').onclick = () => {
  soundOn = !soundOn;
  startAudio();
  master.gain.value = soundOn ? 1 : 0;
  if (files.bgm) files.bgm.muted = !soundOn;
  $('sound').textContent = soundOn ? 'Sound on' : 'Sound off';
  $('sound').setAttribute('aria-pressed', soundOn);
};

// ───────── 얼굴 인식 (MediaPipe, 전부 브라우저 안에서 처리) ─────────
let detectorReady, stream;
const video = $('video');
const face = { seen: false, x: 0, y: 0, w: 0, mid: 0, pucker: 0, side: 1 };   // side: 토끼가 있는 쪽. 1 오른쪽, -1 왼쪽

function loadDetector() {
  return detectorReady ??= (async () => {
    const { FilesetResolver, FaceLandmarker } = await import(MP + '/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(MP + '/wasm');
    const make = (delegate) => FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: FACE_MODEL, delegate }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true });
    return make('GPU').catch(() => make('CPU'));
  })().catch(e => { detectorReady = null; throw e; });
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('이 주소에서는 카메라를 쓸 수 없어요');
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  video.srcObject = stream;
  await video.play();
  const d = await Promise.race([loadDetector(), new Promise((_, no) => setTimeout(() => no(new Error('얼굴 인식을 불러오지 못했어요')), 20000))]);
  d.detectForVideo(video, performance.now());   // 첫 추론이 느려서 장면 시작 전에 미리 한 번
  return d;
}
function stopCamera() {
  stream?.getTracks().forEach(t => t.stop());
  stream = video.srcObject = null;
}
function cameraMessage(e) {
  if (e.name === 'NotAllowedError') return '카메라 권한이 꺼져 있어서 토끼가 화면에 뽀뽀할게요';
  if (e.name === 'NotFoundError') return '카메라를 찾지 못해서 토끼가 화면에 뽀뽀할게요';
  if (e.name === 'NotReadableError') return '다른 앱이 카메라를 쓰고 있어서 토끼가 화면에 뽀뽀할게요';
  return (e.message || '카메라를 켜지 못했어요') + '. 토끼가 화면에 뽀뽀할게요';
}

const mirror = $('mirror').getContext('2d');
function drawMirror() {
  const c = mirror.canvas, d = Math.min(devicePixelRatio, 2), cw = Math.round(W * d), ch = Math.round(H * d);
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  if (video.readyState < 2) return;
  const s = Math.max(cw / video.videoWidth, ch / video.videoHeight), vw = video.videoWidth * s, vh = video.videoHeight * s;
  mirror.setTransform(-1, 0, 0, 1, cw, 0);
  mirror.drawImage(video, (cw - vw) / 2, (ch - vh) / 2, vw, vh);
}

let lastFrame = -1;
function trackFace(detector) {
  if (video.readyState < 2 || video.currentTime === lastFrame) return;
  lastFrame = video.currentTime;
  const r = detector.detectForVideo(video, performance.now());
  const lm = r.faceLandmarks[0];
  if (!lm) { face.seen = false; return; }
  // drawMirror 와 같은 꽉 채우기 + 좌우 반전을 거친 화면 좌표로 변환
  const s = Math.max(W / video.videoWidth, H / video.videoHeight), vw = video.videoWidth * s, vh = video.videoHeight * s;
  const at = (i) => ({ x: W - (lm[i].x * vw + (W - vw) / 2), y: lm[i].y * vh + (H - vh) / 2 });
  const right = [at(234), at(50)], left = [at(454), at(280)];   // [얼굴 옆선, 볼] - 화면에 보이는 방향 기준
  const [side, cheek] = face.side > 0 ? right : left, other = (face.side > 0 ? left : right)[0];
  const k = face.seen ? .45 : 1;
  face.x += (cheek.x + (side.x - cheek.x) * .25 - face.x) * k;
  face.y += (cheek.y + (side.y - cheek.y) * .25 - face.y) * k;
  face.w += (Math.hypot(side.x - other.x, side.y - other.y) - face.w) * k;
  face.mid += ((side.x + other.x) / 2 - face.mid) * k;
  face.pucker = r.faceBlendshapes[0]?.categories.find(c => c.categoryName === 'mouthPucker')?.score ?? 0;
  face.seen = true;
}

// ───────── 장면 ─────────
let busy = false;

async function caption(text) {
  $('caption').textContent = text;
  gsap.fromTo('#caption', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .5 });
}
const captionOff = () => gsap.to('#caption', { opacity: 0, duration: .35 });

async function foldLetter() {
  const r = $('letter').getBoundingClientRect();
  const c = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  const spot = { x: view().x + Math.min(120, W / base * .24), y: 770 };
  const p = toScreen(spot.x, spot.y);
  gsap.set('#post', { x: c.x, y: c.y, scale: 1, autoAlpha: 0, rotation: 0 });
  await gsap.timeline()
    .to('#letter', { scaleY: 176 / r.height, scaleX: 236 / r.width, duration: .65, ease: 'power2.inOut' })
    .fromTo('#post', { scale: .9 }, { autoAlpha: 1, scale: 1.08, duration: .3, ease: 'power2.out' }, '-=.15')
    .set('#letter', { autoAlpha: 0 })
    .to('#post', { scale: 1, duration: .25, ease: 'back.out(3)' })
    .to('#post', { x: p.x, y: p.y, scale: .36 * small() * p.s, rotation: -8, duration: .7, ease: 'power2.in' }, '+=.35');
  return spot;
}

const FOLLOW_SECONDS = 10;   // 입술을 내밀지 않아도 이만큼 따라다닌 뒤에는 뽀뽀합니다

async function kissWithCamera(detector) {
  const origin = toScreen(bunny.x, bunny.y - 100);
  const img = $('kiss-side'), mark = $('mark');
  Object.assign(face, { seen: false, x: W * .5, y: H * .45, w: Math.min(W, H) * .4, mid: W / 2, pucker: 0, side: 1 });
  // gap: 볼에서 떨어진 거리(얼굴 폭 기준), pull: 따라붙는 빠르기
  const chase = { x: W * 1.5, y: H * .5, gap: 6, pull: 2.6, turn: -1, tilt: 0, hop: 0, locked: false, marked: false };

  const follow = (t, ms) => {
    drawMirror();
    trackFace(detector);
    const dt = Math.min(ms, 50) / 1000, c = chase;
    // 사용자가 화면 끝으로 가면 넓은 쪽으로 옮겨 앉습니다
    if (!c.locked && c.gap < 1) {
      if (face.side > 0 && face.mid > W * .6) face.side = -1;
      else if (face.side < 0 && face.mid < W * .4) face.side = 1;
    }
    // 좁은 휴대폰 화면에서는 얼굴을 덜 가리도록 화면 폭에 맞춰 작게
    const size = Math.min(Math.max(face.w * 2.7, 160), W * .62, H * 1.2);
    const k = 1 - Math.exp(-dt * c.pull), px = c.x;
    let tx = face.x + face.side * face.w * c.gap;
    // 얼굴이 화면을 거의 채워도 토끼 머리는 화면 안에 남깁니다
    if (!c.locked && c.gap < 1) tx = face.side > 0 ? Math.min(tx, W - size * .5) : Math.max(tx, size * .5);
    c.x += (tx - c.x) * k;
    c.y += (face.y - c.y) * k;
    const speed = Math.abs(c.x - px) / dt / face.w;           // 초당 얼굴 폭 몇 개만큼 움직였나
    c.hop += (clamp(speed * .3, 0, .28) - c.hop) * Math.min(1, dt * 8);
    c.turn += (-face.side - c.turn) * Math.min(1, dt * 12);   // 언제나 사용자를 바라봅니다
    const y = c.y - Math.abs(Math.sin(t * 9)) * c.hop * face.w;
    img.style.width = img.style.height = size + 'px';
    img.style.transformOrigin = `${NOSE.x * 100}% ${NOSE.y * 100}%`;
    img.style.transform = `translate(${c.x - size * NOSE.x}px, ${y - size * NOSE.y}px) scaleX(${-c.turn}) rotate(${c.tilt}deg)`;
    if (c.marked) gsap.set(mark, { x: face.x, y: face.y, scale: face.w / 330, rotation: -14 * face.side });
  };
  gsap.ticker.add(follow);
  try {
    const R = Math.hypot(W, H);
    gsap.set('#cam', { autoAlpha: 1 });
    $('stage').classList.add('mirror');
    await gsap.fromTo('#cam', { clipPath: `circle(0px at ${origin.x}px ${origin.y}px)` }, { clipPath: `circle(${R}px at ${origin.x}px ${origin.y}px)`, duration: .9, ease: 'power2.inOut' });
    gsap.set('#cam', { clipPath: 'none' });   // 휴대폰을 돌려도 화면이 잘리지 않게

    // 얼굴을 찾을 때까지 최대 8초
    for (let i = 0; i < 80 && !face.seen; i++) { if (i === 8) $('hint').textContent = '얼굴을 화면 가운데에 보여 주세요'; await sleep(.1); }

    // 졸졸 따라다니기. 3초 뒤부터는 입술을 내밀면 바로 뽀뽀
    $('hint').textContent = '움직여 보세요. 토끼가 따라가요!';
    chase.gap = .55;
    for (let i = 0; i < FOLLOW_SECONDS * 10; i++) {
      if (i === 40) $('hint').textContent = '입술을 쭉 내밀면 뽀뽀해 줄게요';
      if (i > 30 && face.seen && face.pucker > .55) break;
      await sleep(.1);
    }
    $('hint').textContent = '';

    chase.locked = true;
    gsap.to(chase, { pull: 30, duration: .4 });
    await gsap.to(chase, { gap: 0, duration: .5, ease: 'power2.in' });
    sfx('kiss'); hearts(face.x, face.y); caption('A little kiss for you!');
    chase.marked = true;
    gsap.set(mark, { opacity: .85 });
    await gsap.to(chase, { gap: -.05, duration: .16, yoyo: true, repeat: 1 });
    await sleep(.3);
    await gsap.to(chase, { gap: .5, tilt: 6, duration: .5, ease: 'power2.out' });
    hearts(face.x, face.y);
    await sleep(1.3);
    captionOff();
    gsap.to(chase, { gap: 5, duration: .6, ease: 'power2.in' });
    gsap.to(mark, { opacity: 0, duration: .4, delay: .3 });
    await gsap.fromTo('#cam', { clipPath: `circle(${Math.hypot(W, H)}px at ${origin.x}px ${origin.y}px)` }, { clipPath: `circle(0px at ${origin.x}px ${origin.y}px)`, immediateRender: false, duration: .8, delay: .25, ease: 'power2.inOut' });
  } finally {
    gsap.ticker.remove(follow);
    gsap.set('#cam', { autoAlpha: 0 });
    $('stage').classList.remove('mirror');
    stopCamera();
  }
}

async function kissTheLens() {
  await gsap.fromTo('#kiss', { autoAlpha: 0, scale: .45, y: H * .2 }, { autoAlpha: 1, scale: .8, y: 0, duration: .7, ease: 'power1.out' });
  bunny.on = false;   // 큰 얼굴 뒤에 작은 토끼가 겹쳐 보이지 않게
  await gsap.to('#kiss', { scale: 1.35, duration: .5, ease: 'power2.in' });
  sfx('kiss'); caption('A little kiss for you!');
  hearts(W / 2, H * .5);
  gsap.set('#mark', { x: W / 2, y: H * .5, scale: Math.min(W, H) / 420, rotation: -8, opacity: .85 });
  await gsap.to('#kiss', { scale: .85, duration: .5, ease: 'power2.out' });
  await sleep(1.1);
  captionOff();
  gsap.to('#mark', { opacity: 0, duration: .5 });
  bunny.on = true;
  await gsap.to('#kiss', { scale: .45, y: H * .2, autoAlpha: 0, duration: .5 });
}

async function deliver(spot) {
  // 편지 물기
  setPose('hop'); bunny.flip = 1;
  await hopTo({ x: spot.x - 105 * small(), y: 772, s: small() }, 1, .5, 40);
  await gsap.to(bunny, { sq: .86, duration: .2 });
  setPose('letter'); gsap.set('#post', { autoAlpha: 0 });
  sfx('bells');
  await gsap.to(bunny, { sq: 1, duration: .25, ease: 'back.out(3)' });
  caption('Special delivery!');
  await sleep(.35);

  // 오두막으로
  setPose('back');
  gsap.to(cam, { x: DOOR.x, y: DOOR.y - 60, z: Math.min(2.6, 1.05 * W / base / 330), duration: 4, ease: 'power1.inOut' });
  gsap.delayedCall(2.2, captionOff);
  gsap.delayedCall(2.7, openDoor);
  await hopTo({ x: DOOR.x + 44, y: DOOR.y + 24, s: .19 }, 9, .42, 80);
  setPose('letter'); bunny.flip = -1;   // 산타를 바라보며 편지를 내밉니다
}

function openDoor() {
  sfx('bells');
  gsap.to('#background-open', { opacity: 1, duration: .9 });
}

async function play(detector) {
  sfx('bells');
  const spot = await foldLetter();

  // 토끼 등장
  const v = view(), hw = W / v.s / 2;
  setPose('hop');
  Object.assign(bunny, { x: v.x - hw - 150, y: 720, s: .72 * small(), h: 0, sq: 1, flip: 1, on: true });
  caption('Here comes a bunny!');
  const stopX = spot.x - Math.min(230, hw * .85);
  await hopTo({ x: stopX, y: 760, s: .95 * small() }, W > H ? 5 : 3, .44);
  setPose('front');
  await sleep(.45);
  captionOff();

  // 뽀뽀
  setPose('approach');
  await hopTo({ x: v.x, y: 850, s: 1.5 * small() }, 2, .42, 50);
  await (detector ? kissWithCamera(detector) : kissTheLens());
  setPose('front');
  Object.assign(bunny, { x: stopX, y: 770, s: small() });

  await deliver(spot);
  await sleep(1.4);

  // 엔딩
  await gsap.to('#ending-art', { opacity: 1, duration: 1.2 });
  gsap.set('#ending', { autoAlpha: 1 });
  await gsap.from('#ending > *', { opacity: 0, y: 18, duration: .7, stagger: .25 });
  $('replay').focus({ preventScroll: true });
}

$('letter').onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  $('wish').blur();
  $('send').disabled = $('wish').disabled = $('use-camera').disabled = true;
  startAudio();
  let detector = null;
  if ($('use-camera').checked) {
    $('send').textContent = '토끼를 부르는 중...';
    try { detector = await startCamera(); }
    catch (err) {
      console.warn('camera', err);
      stopCamera();
      $('send').textContent = cameraMessage(err);
      await sleep(2.2);
    }
  }
  await assetsReady;
  await play(detector);
};

$('replay').onclick = () => {
  gsap.set('#ending', { autoAlpha: 0 });
  gsap.set('#letter', { clearProps: 'transform,opacity,visibility' });
  gsap.set(['#background-open', '#ending-art'], { opacity: 0 });
  $('prints').replaceChildren();
  particles = [];
  bunny.on = false;
  $('letter').reset();
  $('send').textContent = 'Send to Santa';
  $('send').disabled = $('wish').disabled = $('use-camera').disabled = false;
  busy = false;
  resize();
  gsap.from('#letter', { opacity: 0, y: 24, duration: .6, clearProps: 'transform,opacity' });
};

addEventListener('resize', resize);
addEventListener('pagehide', stopCamera);
resize();
gsap.ticker.add((t, ms) => { drawWorld(); drawFx(t, Math.min(ms, 50) / 1000); });
loadDetector().catch(() => {});   // 미리 받아 두면 보내기 직후 기다림이 짧아집니다
