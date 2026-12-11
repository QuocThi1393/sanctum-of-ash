// Story cutscenes: full-screen still pictures with typed subtitles and an optional voice line per picture.
// The game is frozen while one plays. A / Enter / click: finish the line, then go on. B / Esc: skip it all.
// The markup is #cutscene in index.html, the look in style.css. Pictures load only when a cutscene starts.
const TYPE_CPS = 32;          // letters typed per second
const HOLD_MS = 2200;         // time a finished line stays before the next picture...
const HOLD_PER_CHAR = 18;     // ...plus a little more for long lines
const FADE_MS = 900;          // cross-fade between pictures

let root = null, imgs = [], subWho, subText, dots;
let slides = [], idx = -1, typed = 0, typeT = 0, holdT = 0, raf = 0, last = 0, done = null, active = false, front = 0;
let opts = {}, voice = null, voiceDone = true, voiceEl = null; // one element for every line: an iPhone lets it play again once a tap started it

function build() {
  if (root) return;
  root = document.getElementById("cutscene");
  imgs = [...root.querySelectorAll(".cs-img")];
  subWho = root.querySelector(".cs-who"); subText = root.querySelector(".cs-text"); dots = root.querySelector(".cs-dots");
  root.addEventListener("click", () => cutsceneInput("next"));
}

function stopVoice() {
  if (voice) { voice.onended = voice.onerror = null; voice.pause(); voice = null; }
  voiceDone = true;
}

function showSlide(i) {
  idx = i; typed = 0; typeT = 0; holdT = 0;
  const s = slides[i], k = s.slow || 1;
  const dur = ((s.text.length / TYPE_CPS) * 1000 + HOLD_MS + s.text.length * HOLD_PER_CHAR) * k + FADE_MS;
  // cross-fade: the new picture comes in on the other image, then slowly zooms in
  front ^= 1;
  const im = imgs[front], old = imgs[front ^ 1];
  im.style.transition = "none"; im.style.transform = "scale(1) translate(0,0)";
  im.src = s.img; void im.offsetWidth;
  im.style.transition = `opacity ${FADE_MS}ms ease, transform ${dur}ms linear`;
  im.classList.add("on"); old.classList.remove("on");
  im.style.transform = `scale(1.07) translate(${(i % 2 ? -1 : 1) * 1.2}%,-1%)`;
  subWho.textContent = s.who || "";
  subWho.style.display = s.who ? "" : "none";
  subText.classList.toggle("narr", !s.who);
  subText.textContent = "";
  dots.innerHTML = slides.map((_, n) => `<i class="${n === i ? "on" : ""}"></i>`).join("");
  stopVoice();
  if (s.voice) {
    voiceDone = false;
    voice = voiceEl || (voiceEl = new Audio());
    voice.src = s.voice;
    voice.volume = Math.max(0, Math.min(1, opts.voiceVolume ? opts.voiceVolume() : 1));
    voice.onended = voice.onerror = () => { voiceDone = true; };
    voice.play().catch(() => { voiceDone = true; });
  }
  opts.onSlide?.(s, i);
}

const line = (s) => (s.who ? `"${s.text}"` : s.text);

function tick(now) {
  if (!active) return;
  const dt = Math.min(100, now - (last || now)); last = now;
  const s = slides[idx], full = line(s), k = s.slow || 1;
  if (typed < full.length) {
    typeT += dt; typed = Math.min(full.length, Math.floor(typeT * TYPE_CPS / 1000 / k));
    subText.textContent = full.slice(0, typed);
  } else if (voiceDone) {
    // the line stays a moment after the text is typed and the voice has finished
    holdT += dt;
    if (holdT >= (HOLD_MS + s.text.length * HOLD_PER_CHAR) * k * (s.voice ? 0.5 : 1)) return next();
  }
  raf = requestAnimationFrame(tick);
}

function next() {
  cancelAnimationFrame(raf);
  if (idx + 1 >= slides.length) return finish();
  showSlide(idx + 1); last = 0; raf = requestAnimationFrame(tick);
}

function finish() {
  cancelAnimationFrame(raf); stopVoice(); active = false;
  root.style.display = "none";
  imgs.forEach((im) => { im.classList.remove("on"); im.removeAttribute("src"); });
  const cb = done; done = null; cb?.();
}

// list: [{ img, who?, text, slow?, voice? }] — who empty = narration (italic, no quotes); slow 1.25 = that picture 25% slower
// options: { voiceVolume(): 0–1, onSlide(slide, index) }
export function playCutscene(list, onEnd, options = {}) {
  build();
  slides = list; done = onEnd || null; opts = options; active = true; front = 1; idx = -1;
  list.forEach((s) => { const p = new Image(); p.src = s.img; }); // start loading every picture now
  root.style.display = "block";
  next();
}
export function cutsceneActive() { return active; }
// "next": finish typing the line (and its voice), or go to the next picture · "skip": end the cutscene
export function cutsceneInput(action) {
  if (!active) return false;
  if (action === "skip") { finish(); return true; }
  const full = line(slides[idx]);
  if (typed < full.length || !voiceDone) { typed = full.length; typeT = 1e9; subText.textContent = full; stopVoice(); }
  else next();
  return true;
}
