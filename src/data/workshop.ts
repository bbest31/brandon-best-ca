// The workshop scroll story: which object stands for which chapter, how the
// camera frames it, and the short copy shown on screen. The long-form text
// for each chapter lives in content.ts.
//
// Picture positions come from layers.json, which `node work/prepare.mjs`
// writes whenever the art is re-exported. Everything is a fraction of the
// artwork (0 = left/top, 1 = right/bottom), so any resolution works.

import type { StoryId } from './content';
import layers from './layers.json';

export type LayerId = 'scene' | 'near';

/** The picture layers, back to front. */
export const plates: Record<LayerId, string | null> = {
  scene: layers.plates.scene ?? null,
  near: (layers.plates as Record<string, string>).near ?? null,
};

export type HeroId = 'games' | 'drone' | 'solar' | 'microscope' | 'arm' | 'cap' | 'poster';

export type Motion = 'rumble' | 'hover' | 'sheen' | 'nod' | 'swing' | 'lamp' | 'poster';

export type Hero = {
  /** Short name used for the hover label and screen readers. */
  label: string;
  /** Bounding box [x0, y0, x1, y1] of the cut-out. */
  box: [number, number, number, number];
  /** Where the leader line and hotspot ring attach. */
  anchor: [number, number];
  /** Glow colour when the object lights up. */
  glow: string;
  /** What the object does when it lights up. */
  motion: Motion;
  /** Cut-out image (transparent WebP) covering `box`. */
  src: string;
  /** True when the object is also painted into the room picture (it can glow but not move). */
  inPlate: boolean;
  /** Which story opens when someone clicks the object. */
  story: StoryId;
};

type HeroMeta = Omit<Hero, 'box' | 'src' | 'inPlate'>;

const meta: Record<HeroId, HeroMeta> = {
  games: { label: 'Game console', anchor: [0.07, 0.49], glow: '#93f29a', motion: 'rumble', story: 'start' },
  cap: { label: 'Graduation cap', anchor: [0.927, 0.62], glow: '#ffd56b', motion: 'swing', story: 'education' },
  drone: { label: 'Drone', anchor: [0.232, 0.226], glow: '#8fd3ff', motion: 'hover', story: 'work1' },
  solar: { label: 'Solar panel', anchor: [0.237, 0.36], glow: '#ffc65c', motion: 'sheen', story: 'work2' },
  microscope: { label: 'Microscope', anchor: [0.23, 0.54], glow: '#b6f0ff', motion: 'lamp', story: 'work3' },
  arm: { label: 'Robot arm', anchor: [0.338, 0.52], glow: '#ffa24a', motion: 'nod', story: 'curious' },
  poster: { label: 'Toronto poster', anchor: [0.9, 0.34], glow: '#ffe3b8', motion: 'poster', story: 'start' },
};

const art = layers.heroes as Record<string, { box: number[]; src: string; inPlate?: boolean }>;

export const heroes = Object.fromEntries(
  (Object.keys(meta) as HeroId[]).map((id) => [
    id,
    {
      ...meta[id],
      box: art[id].box as Hero['box'],
      src: art[id].src,
      inPlate: !!art[id].inPlate,
    },
  ]),
) as Record<HeroId, Hero>;

/** Where the intro's "that's me" line points: Brandon's shoulder, on the person layer. */
export const personAnchor: [number, number] = [0.448, 0.47];

/** The light bar over the pegboard, used for the lights-on moment. */
export const lightBar: [number, number, number, number] = [0.369, 0.083, 0.63, 0.104];

export type Cam = {
  /** Point on the artwork to look at (fractions). */
  x: number;
  y: number;
  /** Zoom: 1 shows the whole room. */
  z: number;
  /** Where on screen that point lands (fractions of the viewport). */
  ax: number;
  ay: number;
};

export type Beat = {
  id: string;
  /** Scroll range (0 to 1) where the camera holds on this beat. */
  hold: [number, number];
  cam: Cam;
  /** Objects that light up during this beat. The first one gets the leader line. */
  lights: HeroId[];
  /** Which side of the object the card sits on. */
  side: 'left' | 'right';
  story?: StoryId;
  headline: string;
  /** Lines under the headline, e.g. company and dates. */
  meta?: [string, string?];
  summary: string;
};

export const cover = {
  hold: [0, 0.03] as [number, number],
  cam: { x: 0.5, y: 0.5, z: 1, ax: 0.5, ay: 0.5 } as Cam,
  line: 'Serial builder doing product, design and engineering at early-stage startups.',
};

export const intro = {
  hold: [0.11, 0.165] as [number, number],
  cam: { x: 0.5, y: 0.5, z: 1, ax: 0.5, ay: 0.5 } as Cam,
  headline: "A startup generalist building products end to end.",
  summary:
    'Product, design and engineering, mostly at early-stage startups. Here is a look at my career so far.',
};

export const beats: Beat[] = [
  {
    id: 'start',
    hold: [0.21, 0.26],
    cam: { x: 0.07, y: 0.5, z: 1.85, ax: 0.3, ay: 0.5 },
    lights: ['games'],
    side: 'right',
    story: 'start',
    headline: 'Video games influenced my interest in technology',
    meta: ['Where it began'],
    summary:
      'I spent so much time playing video games that I eventually wanted to understand how they were built.',
  },
  {
    id: 'education',
    hold: [0.31, 0.36],
    cam: { x: 0.927, y: 0.62, z: 1.85, ax: 0.7, ay: 0.5 },
    lights: ['cap'],
    side: 'left',
    story: 'education',
    headline: 'Computing Science at the University of Alberta',
    meta: ['BSc, minor in Mathematics', '2013 to 2019'],
    summary:
      'Software engineering, databases, algorithms, AI and robotics, plus linear algebra and graph theory on the math side.',
  },
  {
    id: 'airmatrix',
    hold: [0.41, 0.46],
    cam: { x: 0.232, y: 0.226, z: 1.95, ax: 0.3, ay: 0.44 },
    lights: ['drone'],
    side: 'right',
    story: 'work1',
    headline: 'Shipping drone software at a pre-seed startup',
    meta: ['AirMatrix, Software Engineer & Product Manager', 'Aug 2020 to Apr 2022'],
    summary:
      'Part of an early team building traffice management software for drone operators.',
  },
  {
    id: 'enpowered',
    hold: [0.5, 0.55],
    cam: { x: 0.237, y: 0.36, z: 2, ax: 0.3, ay: 0.5 },
    lights: ['solar'],
    side: 'right',
    story: 'work2',
    headline: 'Making C&I clean energy projects easier to finance',
    meta: ['EnPowered, Product Manager', 'May 2022 to Sep 2024'],
    summary:
      'Product manager for a platform to streamline access to financing for commercial solar projects. We built tools for service providers to build and provide financing options to their customers and had an AI-enabled commercial financing application.',
  },
  {
    id: 'acorn',
    hold: [0.6, 0.65],
    cam: { x: 0.233, y: 0.53, z: 1.95, ax: 0.3, ay: 0.5 },
    lights: ['microscope'],
    side: 'right',
    story: 'work3',
    headline: 'Scaling a biotech startup',
    meta: ['Acorn Biolabs, Product Engineer', 'Sep 2024 to now'],
    summary:
      'I own product, design and engineering end to end: the clinic platform, internal lab operations portal, edge deployed computer vision model, and the AWS infrastructure under them.',
  },
  {
    id: 'projects',
    hold: [0.7, 0.75],
    cam: { x: 0.338, y: 0.52, z: 1.75, ax: 0.3, ay: 0.52 },
    lights: ['arm'],
    side: 'right',
    story: 'curious',
    headline: 'Side projects keep my hands busy',
    meta: ['On the bench right now'],
    summary:
      "Off the clock I'm usually building something just to understand how it works. Open the card to see what's on the bench.",
  },
];

export const finale = {
  hold: [0.82, 1] as [number, number],
  cam: { x: 0.9, y: 0.36, z: 1.55, ax: 0.7, ay: 0.5 } as Cam,
  lights: ['poster'] as HeroId[],
  headline: "Scaling companies and tinkering around in Toronto.",
  summary:
    "There's never been a better time to be tinkering around with technology. I'm always curious to hear what other people are building..",
};
