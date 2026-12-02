// Ember Drift — Sunset Loop: shared constants, the track shape and the five cars.
// A top-down arcade racer: 3 laps around the Sunset Loop, 5 cars, drift charges a
// boost meter, and the sun sinks a little every lap — finish before night falls.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const LAPS = 3;

// The Sunset Loop, as control points of a closed Catmull-Rom spline (world units).
// A long start straight, a sweeping right-hander, a tight hairpin at the top, an
// S-curve through the middle and a hairpin back down to the start line.
export const CONTROL_POINTS = [
  [430, 1180],
  [950, 1260],
  [1450, 1210],
  [1880, 1060],
  [2100, 760],
  [2040, 420],
  [1700, 290],
  [1360, 470],
  [1120, 720],
  [860, 470],
  [560, 310],
  [300, 560],
  [290, 900],
];
export const ROAD_HALF = 58;
export const WORLD_W = 2400;
export const WORLD_H = 1560;

// Car physics, in world units per second.
export const PHYSICS = {
  accel: 430,
  brake: 760,
  reverseMax: 190,
  drag: 0.55,
  offTrackDrag: 2.4,
  offTrackMax: 0.42,
  steerRate: 3.4,
  grip: 12,
  driftGrip: 4.5,
  driftSpeed: 300,
  boostAccel: 520,
  boostTop: 1.32,
  boostDrain: 34,
  boostCharge: 30,
};

// The five cars. Same chassis, different silhouettes, colours and handling —
// pick one on the title screen; the other four race as rivals.
export const CARS = [
  { id: 'ember', name: 'Ember', color: '#ff6a2a', dark: '#c73e08', top: 640, accel: 1.0, grip: 1.0, body: 'coupe', blurb: 'Balanced all-rounder' },
  { id: 'comet', name: 'Comet', color: '#37c8ff', dark: '#0d7fb8', top: 672, accel: 0.92, grip: 0.94, body: 'wedge', blurb: 'Fastest top speed' },
  { id: 'bramble', name: 'Bramble', color: '#7ee081', dark: '#2f8f3a', top: 612, accel: 1.1, grip: 1.06, body: 'hatch', blurb: 'Grips the corners' },
  { id: 'violet', name: 'Violet', color: '#b388ff', dark: '#6a3fd4', top: 628, accel: 1.04, grip: 0.98, body: 'coupe', blurb: 'Quick off the line' },
  { id: 'gold', name: 'Goldie', color: '#ffc93c', dark: '#c78d08', top: 600, accel: 1.14, grip: 1.02, body: 'truck', blurb: 'Rocket acceleration' },
];

// The sun's mood per lap: the light warms and the shadows lengthen as it sinks.
export const SUNSET = [
  { sky: '#ffd98a', grass: '#7fae4e', grassDark: '#6d9c40', sunY: 0.16, light: 1.0, label: 'Golden hour' },
  { sky: '#ff9e5e', grass: '#7d9c46', grassDark: '#6b8a3a', sunY: 0.42, light: 0.92, label: 'Dusk falls' },
  { sky: '#c65f8e', grass: '#6f7f52', grassDark: '#5f7046', sunY: 0.72, light: 0.82, label: 'Last light' },
];

export const COUNTDOWN_SECONDS = 3;
export const START_SPACING = 46;
