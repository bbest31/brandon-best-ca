// Scroll engine for the workshop story.
//
// A fixed 16:9 "world" holds the picture layers. A 2.5D camera (look-at point,
// zoom, screen anchor) is a pure function of scroll progress p, so any frame
// can be reproduced with ?p=0.42. Closer layers move further for the same
// camera move, which is what makes the depth read.
//
// QA hooks: ?p=<0..1>, ?screenshot=1, ?reducedMotion=1.

import { stories, type StoryId } from '../data/content';
import { beats, cover, finale, heroes, intro, personAnchor, type Cam, type HeroId } from '../data/workshop';

type LayerKey = 'scene' | 'title' | 'mid' | 'near' | 'door';
type Xf = { tx: number; ty: number; s: number };

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector(sel) as T | null;
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll(sel)) as T[];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- Settings ----------

const OVERSCAN = 1.08;
const RATIO = 16 / 9;

/** k: how much a layer moves for a camera pan. g: extra zoom when the camera pushes in. px/py: pointer drift. */
const LP: Record<LayerKey, { k: number; g: number; px: number; py: number; bottom?: boolean }> = {
  scene: { k: 1, g: 0, px: 7, py: 4 },
  title: { k: 1.05, g: 0.05, px: -5, py: -3 },
  mid: { k: 1.1, g: 0.1, px: -12, py: -6, bottom: true },
  near: { k: 1.15, g: 0.2, px: -20, py: -10, bottom: true },
  door: { k: 1, g: 0, px: -34, py: -16 },
};

// ---------- Environment ----------

const html = document.documentElement;
const params = new URLSearchParams(location.search);
const SHOT = params.get('screenshot') === '1';
const P_FORCED = params.has('p') ? clamp(parseFloat(params.get('p') || '0') || 0, 0, 1) : null;
const REDUCED = params.get('reducedMotion') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches && !REDUCED && !SHOT;
html.classList.toggle('is-reduced', REDUCED);
html.classList.toggle('is-shot', SHOT);
html.classList.add('js');

const world = $('#world')!;
const veil = $('#veil')!;
const loader = $('#stage-loader')!;
const corner = $('#corner')!;
const coverLine = $('#cover-line')!;
const leaderPath = $<SVGPathElement>('#leader-path')!;
const leaderDot = $<SVGCircleElement>('#leader-dot')!;
const leaderSvg = $<SVGSVGElement>('#leader')!;
const darkFx = $('.fx-dark')!;
const lightFx = $('.fx-lightbar')!;

const layerEls = $$('[data-layer]').map((el) => ({ el, key: el.dataset.layer as LayerKey }));
const dimmable = $$('.layer-dimmable img');
const hasLayer = (k: LayerKey) => layerEls.some((l) => l.key === k && l.el.querySelector('img'));
const HAS_DOOR = hasLayer('door');
const HAS_NEAR = hasLayer('near');
const HAS_MID = hasLayer('mid');

const litEls = new Map<HeroId, HTMLElement>($$('.hero-lit').map((el) => [el.dataset.hero as HeroId, el]));
const baseEls = new Map<HeroId, HTMLElement>($$('.hero-base').map((el) => [el.dataset.hero as HeroId, el]));
const hotspots = $$<HTMLButtonElement>('.hotspot');
const cards = new Map<string, HTMLElement>($$('[data-beat]').map((el) => [el.dataset.beat!, el]));

/** Every object sits on the room layer (the desk is part of the room picture). */
const heroLayer = (_id: HeroId): LayerKey => (HAS_MID ? 'scene' : 'scene');

// ---------- Timeline ----------

type Stop = {
  id: string;
  hold: [number, number];
  cam: Cam;
  lead?: HeroId;
  lights: HeroId[];
};

const stops: Stop[] = [
  { id: 'cover', hold: cover.hold, cam: { ...cover.cam, z: HAS_DOOR ? cover.cam.z : 1 }, lights: [] },
  { id: 'intro', hold: intro.hold, cam: intro.cam, lights: [] },
  ...beats.map((b) => ({ id: b.id, hold: b.hold, cam: b.cam, lead: b.lights[0], lights: b.lights })),
  { id: 'finale', hold: finale.hold, cam: finale.cam, lead: finale.lights[0], lights: finale.lights },
];

let vw = innerWidth;
let vh = innerHeight;
let Ws = 0;
let Hs = 0;
let portrait = false;

/** Camera for a stop on this screen shape. */
function stopCam(s: Stop): Cam {
  let c = { ...s.cam };
  // Objects on a closer layer move further; aim so the object itself lands on the anchor.
  if (s.lead && heroLayer(s.lead) !== 'scene') {
    const k = LP[heroLayer(s.lead)].k;
    const [u, v] = heroes[s.lead].anchor;
    c.x = 0.5 + (u - 0.5) / k;
    c.y = 0.5 + (v - 0.5) / k;
  }
  if (portrait) {
    if (s.id === 'cover' || s.id === 'intro') {
      c = { ...c, ay: 0.46 };
    } else {
      c = { ...c, ax: 0.5, ay: 0.3, z: 1 + (c.z - 1) * 0.35 };
    }
  }
  return c;
}

function camAt(p: number): Cam {
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (p <= s.hold[1]) {
      if (p >= s.hold[0] || i === 0) return stopCam(s);
      const a = stopCam(stops[i - 1]);
      const b = stopCam(s);
      const t = (p - stops[i - 1].hold[1]) / (s.hold[0] - stops[i - 1].hold[1]);
      const e = easeInOut(t);
      // Pull back a little while travelling between far-apart objects, like a real camera move.
      const dist = Math.hypot(b.x - a.x, (b.y - a.y) * 0.56);
      const dip = Math.min(0.32, dist * 0.55) * Math.sin(Math.PI * t);
      let z = lerp(a.z, b.z, e) - dip;
      if (a.z >= 1 && b.z >= 1) z = Math.max(1, z);
      return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z, ax: lerp(a.ax, b.ax, e), ay: lerp(a.ay, b.ay, e) };
    }
  }
  return stopCam(stops[stops.length - 1]);
}

/** Keep the room covering the screen: never show past the edge of the artwork. */
function clampCam(c: Cam): Cam {
  if (c.z < 1) return c;
  const m = 14;
  const sw = Ws * c.z;
  const sh = Hs * c.z;
  const fit = (val: number, a: number, size: number, span: number) => {
    const lo = (a * size + m) / span;
    const hi = 1 - (size - a * size + m) / span;
    return lo > hi ? 0.5 : clamp(val, lo, hi);
  };
  return { ...c, x: fit(c.x, c.ax, vw, sw), y: fit(c.y, c.ay, vh, sh) };
}

/** How present a stop is at p: 0 outside, 1 inside its hold, eased at the edges. */
function presence(s: Stop, p: number) {
  const [a, b] = s.hold;
  const fadeIn = s.id === 'cover' ? 1 : smooth(a - 0.022, a + 0.004, p);
  const fadeOut = b >= 1 ? 1 : 1 - smooth(b - 0.004, b + 0.022, p);
  return Math.min(fadeIn, fadeOut);
}

// ---------- Layout ----------

function layout() {
  vw = innerWidth;
  vh = innerHeight;
  portrait = vw / vh < 0.95;
  Ws = Math.max(vw, vh * RATIO) * OVERSCAN;
  Hs = Ws / RATIO;
  Object.assign(world.style, {
    width: `${Ws}px`,
    height: `${Hs}px`,
    left: `${(vw - Ws) / 2}px`,
    top: `${(vh - Hs) / 2}px`,
  });
  leaderSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  html.classList.toggle('is-portrait', portrait);
  dirty = true;
}

// ---------- Input ----------

let pCur = P_FORCED ?? 0;
let pTarget = pCur;
const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
let hoverHero: HeroId | null = null;
let dialogHero: HeroId | null = null;
let dirty = true;

function maxScroll() {
  return Math.max(1, document.documentElement.scrollHeight - innerHeight);
}

function readScroll() {
  if (SHOT && P_FORCED !== null) return;
  const t = clamp(scrollY / maxScroll(), 0, 1);
  if (t !== pTarget) {
    pTarget = t;
    dirty = true;
  }
}

if (FINE) {
  addEventListener(
    'pointermove',
    (e) => {
      ptr.tx = e.clientX / vw - 0.5;
      ptr.ty = e.clientY / vh - 0.5;
      dirty = true;
    },
    { passive: true },
  );
}

addEventListener('resize', layout);

function scrollToP(p: number) {
  const top = p * maxScroll();
  scrollTo({ top, behavior: REDUCED ? 'auto' : 'smooth' });
}

function gotoBeat(id: string) {
  if (id === 'top') return scrollToP(0);
  const s = stops.find((st) => st.id === id);
  if (s) scrollToP((s.hold[0] + s.hold[1]) / 2);
}

// ---------- Rendering ----------

const xf: Record<LayerKey, Xf> = {
  scene: { tx: 0, ty: 0, s: 1 },
  title: { tx: 0, ty: 0, s: 1 },
  mid: { tx: 0, ty: 0, s: 1 },
  near: { tx: 0, ty: 0, s: 1 },
  door: { tx: 0, ty: 0, s: 1 },
};

function layerXf(key: LayerKey, c: Cam): Xf {
  const L = LP[key];
  const s = c.z * (1 + (c.z - 1) * L.g);
  let tx = c.ax * vw - vw / 2 - Ws * s * L.k * (c.x - 0.5);
  let ty = c.ay * vh - vh / 2 - Hs * s * L.k * (c.y - 0.5);
  tx += ptr.x * L.px;
  ty += ptr.y * L.py;
  if (L.bottom) {
    // Cut-outs bleed off the bottom: never let their cut edge rise into view.
    const bottom = vh / 2 + (Hs * s) / 2 + ty;
    if (bottom < vh + 2) ty += vh + 2 - bottom;
  }
  return { tx, ty, s };
}

/** Screen position of a point (fractions of the artwork) on a layer. */
function project(key: LayerKey, u: number, v: number): [number, number] {
  const t = xf[key];
  return [vw / 2 + (u - 0.5) * Ws * t.s + t.tx, vh / 2 + (v - 0.5) * Hs * t.s + t.ty];
}

function heroScreen(id: HeroId) {
  const h = heroes[id];
  const key = heroLayer(id);
  const [ax, ay] = project(key, h.anchor[0], h.anchor[1]);
  const [x0, y0] = project(key, h.box[0], h.box[1]);
  const [x1, y1] = project(key, h.box[2], h.box[3]);
  return { ax, ay, x0, y0, x1, y1 };
}

/** Only touch the DOM when a value actually changes. */
const styleCache = new WeakMap<Element, Record<string, string>>();
function setStyle(el: HTMLElement | SVGElement, prop: string, value: string) {
  let c = styleCache.get(el);
  if (!c) styleCache.set(el, (c = {}));
  if (c[prop] === value) return;
  c[prop] = value;
  el.style.setProperty(prop, value);
}

let activeCardId: string | null = null;

function render(p: number) {
  const cam = clampCam(camAt(p));

  // Lights: the room starts dark and the tube flickers on as the camera pushes in.
  let lit = smooth(0.035, 0.092, p);
  const f1 = Math.exp(-(((p - 0.055) / 0.004) ** 2));
  const f2 = Math.exp(-(((p - 0.066) / 0.003) ** 2));
  lit = lit * (1 - 0.8 * f1) * (1 - 0.55 * f2);

  // Title drifts up and away at its own depth.
  const T = smooth(0.01, 0.065, p);

  // Door rushes past the camera.
  const D = smooth(0.028, 0.105, p);

  for (const key of Object.keys(xf) as LayerKey[]) xf[key] = layerXf(key, cam);
  xf.title.ty -= T * vh * 0.1;
  xf.title.s *= 1 + T * 0.1;
  if (HAS_DOOR) xf.door.s *= 1 + 2.4 * Math.pow(D, 1.7);

  for (const { el, key } of layerEls) {
    const t = xf[key];
    setStyle(el, 'transform', `translate3d(${t.tx.toFixed(2)}px, ${t.ty.toFixed(2)}px, 0) scale(${t.s.toFixed(5)})`);
  }

  const titleLayer = layerEls.find((l) => l.key === 'title')?.el;
  if (titleLayer) {
    setStyle(titleLayer, 'opacity', (1 - T).toFixed(3));
    setStyle(titleLayer, 'visibility', T >= 0.999 ? 'hidden' : 'visible');
  }
  for (const { el, key } of layerEls) {
    if (key === 'door') setStyle(el, 'visibility', D >= 0.995 ? 'hidden' : 'visible');
  }

  setStyle(darkFx, 'opacity', ((1 - lit) * 0.74).toFixed(3));
  setStyle(lightFx, 'opacity', lit.toFixed(3));
  const bright = 0.36 + 0.64 * lit;
  for (const img of dimmable) setStyle(img, 'filter', bright > 0.995 ? 'none' : `brightness(${bright.toFixed(3)})`);

  setStyle(coverLine, 'opacity', (1 - smooth(0.004, 0.028, p)).toFixed(3));
  setStyle(coverLine, 'visibility', p > 0.028 ? 'hidden' : 'visible');

  // Header appears once scrolling starts.
  const showCorner = p > 0.07;
  if (corner.classList.contains('is-visible') !== showCorner) {
    corner.classList.toggle('is-visible', showCorner);
    corner.inert = !showCorner;
  }

  // Which beat is on screen, and how strongly.
  let best: Stop | null = null;
  let bestV = 0;
  for (const s of stops) {
    if (s.id === 'cover') continue;
    const v = presence(s, p);
    if (v > bestV) {
      bestV = v;
      best = s;
    }
  }
  const cardId = best && bestV > 0.5 ? best.id : null;
  if (cardId !== activeCardId) {
    if (activeCardId) cards.get(activeCardId)?.classList.remove('is-visible');
    if (cardId) cards.get(cardId)?.classList.add('is-visible');
    activeCardId = cardId;
  }

  // Objects that glow: the beat's objects, plus whatever is hovered or open.
  const on = new Set<HeroId>();
  if (best && bestV > 0.35) best.lights.forEach((h) => on.add(h));
  const focus = dialogHero ?? hoverHero;
  if (focus) on.add(focus);
  for (const [id, el] of litEls) {
    const want = on.has(id);
    if (el.classList.contains('is-on') !== want) {
      el.classList.toggle('is-on', want);
      // The copy in the room hides once the glowing copy has faded in, so moving objects never leave a ghost.
      baseEls.get(id)?.classList.toggle('is-lifted', want);
    }
  }

  // Spotlight: dim the room around the object in focus.
  const spotHero = focus ?? (best && bestV > 0.2 ? best.lead : undefined);
  let veilAlpha = 0;
  if (focus) veilAlpha = 0.5;
  else if (best?.lead) veilAlpha = 0.58 * bestV;
  if (spotHero && veilAlpha > 0.001) {
    const h = heroScreen(spotHero);
    const r = Math.max(h.x1 - h.x0, h.y1 - h.y0) * 0.62 + 24;
    const offX = (Ws - vw) / 2;
    const offY = (Hs - vh) / 2;
    setStyle(veil, '--sx', `${((h.x0 + h.x1) / 2 + offX).toFixed(1)}px`);
    setStyle(veil, '--sy', `${((h.y0 + h.y1) / 2 + offY).toFixed(1)}px`);
    setStyle(veil, '--sr', `${r.toFixed(1)}px`);
  }
  setStyle(veil, 'opacity', veilAlpha.toFixed(3));

  // Hotspot rings sit on each object once the lights are on.
  const showSpots = p > intro.hold[0] - 0.03 && !dialogHero;
  for (const btn of hotspots) {
    const id = btn.dataset.hero as HeroId;
    const h = heroScreen(id);
    const w = Math.max(44, h.x1 - h.x0);
    const hh = Math.max(44, h.y1 - h.y0);
    const onScreen = h.ax > 8 && h.ax < vw - 8 && h.ay > 60 && h.ay < vh - 8;
    const isLead = !!best && bestV > 0.5 && best.lead === id;
    const visible = showSpots && onScreen && !isLead && !(portrait && activeCardId && activeCardId !== 'intro');
    setStyle(btn, 'transform', `translate3d(${(h.x0 + h.x1) / 2 - w / 2}px, ${(h.y0 + h.y1) / 2 - hh / 2}px, 0)`);
    setStyle(btn, 'width', `${w.toFixed(0)}px`);
    setStyle(btn, 'height', `${hh.toFixed(0)}px`);
    setStyle(btn, '--rx', `${(h.ax - (h.x0 + h.x1) / 2 + w / 2).toFixed(1)}px`);
    setStyle(btn, '--ry', `${(h.ay - (h.y0 + h.y1) / 2 + hh / 2).toFixed(1)}px`);
    if (btn.classList.contains('is-visible') !== visible) {
      btn.classList.toggle('is-visible', visible);
      btn.tabIndex = visible ? 0 : -1;
    }
  }

  // Leader line from the object to its card.
  drawLeader(best, bestV);
}

function drawLeader(best: Stop | null, v: number) {
  const card = best ? cards.get(best.id) : null;
  let point: [number, number] | null = null;
  if (best?.lead) {
    const h = heroScreen(best.lead);
    point = [h.ax, h.ay];
  } else if (best?.id === 'intro' && !portrait) {
    point = project(HAS_NEAR ? 'near' : 'scene', personAnchor[0], personAnchor[1]);
  }
  if (!card || !point || v < 0.5) {
    setStyle(leaderSvg, 'opacity', '0');
    return;
  }
  const r = card.getBoundingClientRect();
  const [hx, hy] = point;
  let ax: number;
  let ay: number;
  let ex: number;
  let ey: number;
  if (hx > r.right) {
    ax = r.right;
    ay = r.top + 30;
    ex = ax + 34;
    ey = ay;
  } else if (hx < r.left) {
    ax = r.left;
    ay = r.top + 30;
    ex = ax - 34;
    ey = ay;
  } else {
    ax = clamp(hx, r.left + 28, r.right - 28);
    ay = r.top;
    ex = ax;
    ey = ay - 26;
  }
  const draw = clamp((v - 0.5) * 2.4, 0, 1);
  leaderPath.setAttribute('d', `M${hx.toFixed(1)},${hy.toFixed(1)} L${ex.toFixed(1)},${ey.toFixed(1)} L${ax.toFixed(1)},${ay.toFixed(1)}`);
  leaderDot.setAttribute('cx', hx.toFixed(1));
  leaderDot.setAttribute('cy', hy.toFixed(1));
  setStyle(leaderPath, 'stroke-dashoffset', (1 - draw).toFixed(3));
  setStyle(leaderSvg, 'opacity', '1');
  setStyle(leaderSvg, '--glow', card.style.getPropertyValue('--glow') || '#f3efe8');
}

function frame() {
  readScroll();
  const ease = SHOT || REDUCED ? 1 : 0.13;
  const dp = pTarget - pCur;
  if (Math.abs(dp) > 0.00002) {
    pCur += dp * ease;
    dirty = true;
  } else if (pCur !== pTarget) {
    pCur = pTarget;
    dirty = true;
  }
  if (FINE) {
    const dx = ptr.tx - ptr.x;
    const dy = ptr.ty - ptr.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.0005) {
      ptr.x += dx * 0.07;
      ptr.y += dy * 0.07;
      dirty = true;
    }
  }
  if (dirty) {
    dirty = false;
    render(pCur);
  }
  requestAnimationFrame(frame);
}

// ---------- Dialogs ----------

const storyDialog = $<HTMLDialogElement>('#story-dialog')!;
const storyContent = $('#story-content')!;

const heroForStory = (id: StoryId): HeroId | null => {
  const b = beats.find((x) => x.story === id);
  return b ? b.lights[0] : null;
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

function openStory(id: StoryId, hero?: HeroId | null) {
  const entry = stories[id];
  storyContent.replaceChildren();
  const glow = hero ? heroes[hero].glow : '#f3efe8';
  storyDialog.style.setProperty('--glow', glow);
  if (Array.isArray(entry)) {
    storyContent.append(el('h2', '', 'Side projects'));
    for (const s of entry) {
      const block = el('section', 'sheet-project');
      block.append(el('h3', '', s.title));
      s.body.forEach((para) => block.append(el('p', '', para)));
      storyContent.append(block);
    }
  } else {
    storyContent.append(el('h2', '', entry.title));
    if (entry.kicker) storyContent.append(el('p', 'mono sheet-meta', entry.kicker));
    entry.body.forEach((para) => storyContent.append(el('p', '', para)));
  }
  $('#story-title')?.removeAttribute('id');
  storyContent.querySelector('h2')!.id = 'story-title';
  dialogHero = hero ?? heroForStory(id);
  // Dock the sheet on the side away from the object so its glow stays in view.
  if (dialogHero) storyDialog.dataset.dock = heroScreen(dialogHero).ax > vw / 2 ? 'left' : 'right';
  openDialog(storyDialog);
}

function openDialog(d: HTMLDialogElement) {
  d.showModal();
  html.classList.add('has-dialog');
  dirty = true;
}

for (const d of $$<HTMLDialogElement>('dialog')) {
  d.addEventListener('close', () => {
    html.classList.remove('has-dialog');
    if (d === storyDialog) dialogHero = null;
    dirty = true;
  });
  // Click on the backdrop closes.
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
}

document.addEventListener('click', (e) => {
  const t = (e.target as Element).closest<HTMLElement>('[data-story], [data-dialog], [data-goto]');
  if (!t) return;
  if (t.dataset.dialog) {
    openDialog($<HTMLDialogElement>(`#${t.dataset.dialog}`)!);
  } else if (t.dataset.goto) {
    const open = t.closest('dialog');
    if (open) (open as HTMLDialogElement).close();
    gotoBeat(t.dataset.goto);
  } else if (t.dataset.story) {
    openStory(t.dataset.story as StoryId, (t.dataset.hero as HeroId) || null);
  }
});

for (const btn of hotspots) {
  const id = btn.dataset.hero as HeroId;
  const enter = () => {
    hoverHero = id;
    dirty = true;
  };
  const leave = () => {
    if (hoverHero === id) hoverHero = null;
    dirty = true;
  };
  btn.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && enter());
  btn.addEventListener('pointerleave', leave);
  btn.addEventListener('focus', () => btn.matches(':focus-visible') && enter());
  btn.addEventListener('blur', leave);
}

// ---------- QA ----------

/**
 * For ?screenshot=1 captures: report where text actually sits (tight to the
 * glyphs, not the element box), so the contrast audit samples what is
 * behind the letters rather than the rounded corners of a button.
 */
function collectQaTextBoxes() {
  const effOpacity = (node: Element) => {
    let op = 1;
    for (let cur: Element | null = node; cur; cur = cur.parentElement) {
      const cs = getComputedStyle(cur);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      op *= parseFloat(cs.opacity || '1');
    }
    return op;
  };
  const boxes: Record<string, unknown>[] = [];
  for (const node of $$('h1, h2, h3, p, a, button')) {
    if (node.closest('dialog:not([open])')) continue;
    const text = (node.textContent || '').trim();
    if (!text || node.querySelector('h1, h2, h3, p, a, button')) continue;
    const op = effOpacity(node);
    if (op < 0.25) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    const x0 = Math.max(0, Math.round(r.left));
    const y0 = Math.max(0, Math.round(r.top));
    const x1 = Math.min(vw, Math.round(r.right));
    const y1 = Math.min(vh, Math.round(r.bottom));
    if (x1 - x0 < 4 || y1 - y0 < 4) continue;
    const cs = getComputedStyle(node);
    boxes.push({
      label: `${node.tagName.toLowerCase()}: ${text.replace(/\s+/g, ' ').slice(0, 36)}`,
      color: cs.color,
      opacity: op,
      fontSize: parseFloat(cs.fontSize),
      fontWeight: parseInt(cs.fontWeight, 10) || 400,
      x0,
      y0,
      x1,
      y1,
    });
  }
  (window as unknown as { __QA_TEXT_BOXES__: unknown }).__QA_TEXT_BOXES__ = boxes;
}

// ---------- Boot ----------

function boot() {
  layout();
  if (P_FORCED !== null) {
    scrollTo(0, P_FORCED * maxScroll());
    pCur = pTarget = P_FORCED;
  } else {
    pCur = pTarget = clamp(scrollY / maxScroll(), 0, 1);
  }
  render(pCur);

  const bootImgs = $$<HTMLImageElement>('img[data-boot]');
  const loaded = bootImgs.map(
    (img) =>
      new Promise<void>((resolve) => {
        if (img.complete && img.naturalWidth > 0) return resolve();
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
        setTimeout(resolve, 15000);
      }),
  );

  Promise.all([Promise.all(loaded), document.fonts.ready]).then(() => {
    if (SHOT) loader.style.display = 'none';
    else loader.classList.add('is-done');
    // Warm up the object cut-outs so they never flash in empty.
    for (const img of $$<HTMLImageElement>('.hero-lit img')) img.decode?.().catch(() => {});
    dirty = true;
    render(pCur);
    if (SHOT) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          collectQaTextBoxes();
          document.body.id = 'screenshot-ready';
        }),
      );
    }
  });

  requestAnimationFrame(frame);
}

boot();
