import * as THREE from "three";
import type { TextureKind } from "./bodies";

const cache = new Map<TextureKind, THREE.CanvasTexture>();

function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w = 512, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  return { c, g, w, h };
}

function finish(c: HTMLCanvasElement) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function paintPixels(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  fn: (u: number, v: number, x: number, y: number) => [number, number, number, number],
) {
  const img = g.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, gc, b, a] = fn(x / w, y / h, x, y);
      const i = (y * w + x) * 4;
      d[i] = r;
      d[i + 1] = gc;
      d[i + 2] = b;
      d[i + 3] = a;
    }
  }
  g.putImageData(img, 0, 0);
}

function mix(a: number[], b: number[], t: number): [number, number, number, number] {
  const u = Math.min(1, Math.max(0, t));
  return [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
    255,
  ];
}

function craters(
  g: CanvasRenderingContext2D,
  rnd: () => number,
  count: number,
  w: number,
  h: number,
  dark: string,
  rim: string,
) {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 1.5 + rnd() * (i < count * 0.15 ? 14 : 6);
    g.fillStyle = dark;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = rim;
    g.lineWidth = Math.max(0.6, r * 0.18);
    g.beginPath();
    g.arc(x - r * 0.15, y - r * 0.15, r * 0.72, 0, Math.PI * 2);
    g.stroke();
  }
}

function drawSun(g: CanvasRenderingContext2D, w: number, h: number) {
  paintPixels(g, w, h, (u, v, x, y) => {
    const n =
      Math.sin(u * 46 + Math.sin(v * 22) * 3.2) * 0.5 +
      Math.sin(v * 28 + u * 14) * 0.35 +
      (hash(x, y) - 0.5) * 0.25;
    const hot = n > 0.45 ? 1 : n > 0.1 ? 0.55 : 0;
    return mix([196, 92, 36], [255, 236, 196], 0.45 + n * 0.35 + hot * 0.35);
  });
}

function drawMercury(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(3);
  g.fillStyle = "#8d8884";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#6e6a66";
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 30 + rnd() * 70, 16 + rnd() * 28, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  craters(g, rnd, 90, w, h, "#5c5854", "#b1aca6");
}

function drawVenus(g: CanvasRenderingContext2D, w: number, h: number) {
  paintPixels(g, w, h, (u, v, x, y) => {
    const warp = Math.sin(u * 10 + v * 6) * 0.08;
    const band = Math.sin((v + warp) * 38 + Math.sin(u * 16) * 1.4);
    const grain = (hash(x, y) - 0.5) * 0.15;
    return mix([186, 150, 86], [244, 228, 186], 0.5 + band * 0.28 + grain);
  });
}

function drawEarth(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(11);
  g.fillStyle = "#1a4d86";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#163f72";
  for (let i = 0; i < 22; i++) {
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 40 + rnd() * 90, 14 + rnd() * 24, rnd(), 0, Math.PI * 2);
    g.fill();
  }
  const lands: Array<[number, number, number, number, number, string]> = [
    [0.17, 0.34, 78, 46, -0.5, "#6d914c"],
    [0.2, 0.42, 36, 48, 0.3, "#5f8544"],
    [0.27, 0.66, 30, 72, 0.35, "#3e7a40"],
    [0.5, 0.32, 34, 20, -0.2, "#7d9a56"],
    [0.52, 0.5, 52, 74, 0.05, "#c6a25e"],
    [0.53, 0.62, 30, 36, 0, "#3f7340"],
    [0.7, 0.34, 100, 42, -0.15, "#7a8c48"],
    [0.8, 0.3, 36, 24, 0.4, "#c2b48a"],
    [0.84, 0.7, 32, 18, -0.3, "#c4a15a"],
  ];
  for (const [nx, ny, rx, ry, rot, color] of lands) {
    g.fillStyle = "#1c3a28";
    g.beginPath();
    g.ellipse(nx * w, ny * h, rx + 5, ry + 4, rot, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(nx * w, ny * h, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  }
  const pole = g.createLinearGradient(0, 0, 0, h);
  pole.addColorStop(0, "rgba(236,244,250,0.95)");
  pole.addColorStop(0.09, "rgba(236,244,250,0)");
  pole.addColorStop(0.9, "rgba(236,244,250,0)");
  pole.addColorStop(1, "rgba(236,244,250,0.92)");
  g.fillStyle = pole;
  g.fillRect(0, 0, w, h);
}

function drawClouds(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(19);
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,255,255,${0.18 + rnd() * 0.45})`;
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 18 + rnd() * 70, 6 + rnd() * 16, rnd() * 2, 0, Math.PI * 2);
    g.fill();
  }
}

function drawMars(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(23);
  g.fillStyle = "#c4653c";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#8d3e2c";
  for (let i = 0; i < 16; i++) {
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 24 + rnd() * 80, 12 + rnd() * 30, rnd() * 2, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#d88962";
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 16 + rnd() * 40, 8 + rnd() * 16, rnd(), 0, Math.PI * 2);
    g.fill();
  }
  craters(g, rnd, 40, w, h, "#7a3828", "#e0a080");
  const pole = g.createLinearGradient(0, 0, 0, h);
  pole.addColorStop(0, "rgba(245,248,252,0.9)");
  pole.addColorStop(0.07, "rgba(245,248,252,0)");
  pole.addColorStop(0.93, "rgba(245,248,252,0)");
  pole.addColorStop(1, "rgba(245,248,252,0.75)");
  g.fillStyle = pole;
  g.fillRect(0, 0, w, h);
}

function drawBanded(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  dark: number[],
  mid: number[],
  light: number[],
  freq: number,
  spot?: { u: number; v: number; color: number[] },
) {
  paintPixels(g, w, h, (u, v, x, y) => {
    const n = Math.sin(u * 14 + Math.sin(v * 30) * 2) * 0.35 + (hash(x, y) - 0.5) * 0.2;
    const band = Math.sin(v * Math.PI * freq + n);
    let col: [number, number, number, number];
    if (band > 0.25) col = mix(mid, light, band);
    else if (band > -0.2) col = mix(dark, mid, (band + 0.2) / 0.45);
    else col = mix(dark, mid, 0.15 + n * 0.1);
    if (spot) {
      const dx = (u - spot.u) * w;
      const dy = (v - spot.v) * h;
      const ell = (dx * dx) / (78 * 78) + (dy * dy) / (42 * 42);
      if (ell < 1) {
        const edge = ell > 0.72 ? (1 - ell) / 0.28 : 1;
        return mix(col, spot.color, 0.82 * edge);
      }
    }
    return col;
  });
}

function drawUranus(g: CanvasRenderingContext2D, w: number, h: number) {
  paintPixels(g, w, h, (u, v, x, y) => {
    const band = Math.sin(v * 26 + u * 2) * 0.15 + (hash(x, y) - 0.5) * 0.08;
    return mix([120, 196, 186], [214, 242, 236], 0.55 + band);
  });
}

function drawNeptune(g: CanvasRenderingContext2D, w: number, h: number) {
  paintPixels(g, w, h, (u, v, x, y) => {
    const n = Math.sin(v * 34 + Math.sin(u * 12) * 1.5) * 0.22 + (hash(x, y) - 0.5) * 0.1;
    let col = mix([28, 62, 150], [92, 140, 210], 0.45 + n);
    const dx = (u - 0.32) * w;
    const dy = (v - 0.42) * h;
    if ((dx * dx) / (36 * 36) + (dy * dy) / (22 * 22) < 1) col = mix(col, [18, 36, 90], 0.7);
    return col;
  });
}

function drawMoon(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(29);
  g.fillStyle = "#b7b3ac";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#8e8a84";
  for (let i = 0; i < 10; i++) {
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 50, 14 + rnd() * 30, rnd(), 0, Math.PI * 2);
    g.fill();
  }
  craters(g, rnd, 70, w, h, "#6e6a64", "#dedad4");
}

function drawIo(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(31);
  g.fillStyle = "#e2c15a";
  g.fillRect(0, 0, w, h);
  const paints = ["#d07a32", "#f2e2a0", "#c45028", "#efe6c8"];
  for (let i = 0; i < 28; i++) {
    g.fillStyle = paints[i % paints.length] ?? "#e2c15a";
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 12 + rnd() * 48, 8 + rnd() * 26, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  craters(g, rnd, 18, w, h, "#2a241c", "#f0d48a");
}

function drawEuropa(g: CanvasRenderingContext2D, w: number, h: number) {
  paintPixels(g, w, h, (u, v, x, y) => {
    const crack =
      Math.abs(Math.sin(u * 34 + Math.sin(v * 20) * 5.5)) < 0.07 ||
      Math.abs(Math.sin(v * 22 + u * 8)) < 0.045;
    const grain = (hash(x, y) - 0.5) * 0.08;
    if (crack) return mix([120, 92, 70], [90, 70, 54], grain + 0.5);
    return mix([214, 206, 196], [248, 246, 240], 0.6 + grain);
  });
}

function drawGanymede(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(37);
  g.fillStyle = "#b7ada0";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#6e655c";
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 40 + rnd() * 70, 24 + rnd() * 36, rnd(), 0, Math.PI * 2);
    g.fill();
  }
  craters(g, rnd, 50, w, h, "#4a453f", "#ddd6cc");
}

function drawCallisto(g: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = mulberry32(41);
  g.fillStyle = "#5c564f";
  g.fillRect(0, 0, w, h);
  craters(g, rnd, 110, w, h, "#3a3632", "#9a938a");
}

const painters: Record<TextureKind, (g: CanvasRenderingContext2D, w: number, h: number) => void> = {
  sun: drawSun,
  mercury: drawMercury,
  venus: drawVenus,
  earth: drawEarth,
  mars: drawMars,
  jupiter: (g, w, h) =>
    drawBanded(g, w, h, [92, 58, 36], [186, 116, 70], [236, 214, 180], 18, {
      u: 0.62,
      v: 0.58,
      color: [176, 72, 58],
    }),
  saturn: (g, w, h) => drawBanded(g, w, h, [176, 146, 96], [214, 186, 130], [244, 230, 196], 14),
  uranus: drawUranus,
  neptune: drawNeptune,
  moon: drawMoon,
  io: drawIo,
  europa: drawEuropa,
  ganymede: drawGanymede,
  callisto: drawCallisto,
  clouds: drawClouds,
};

export function getTexture(kind: TextureKind): THREE.CanvasTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const { c, g, w, h } = canvas();
  painters[kind](g, w, h);
  const tex = finish(c);
  if (kind === "clouds") {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  cache.set(kind, tex);
  return tex;
}
