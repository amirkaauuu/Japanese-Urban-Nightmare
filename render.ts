import { CAT_BY_ID } from "@/game/catalog";
import { FH, INDOOR, gy, type MapDef, type Zone } from "@/game/maps";
import type { MSnap, PSnap, Snap } from "@/game/types";

export interface Ent { x: number; f: number; d: number; mv: number; anim: number }
export interface RS {
  snap: Snap;
  map: MapDef;
  time: number;
  me: { id: string; x: number; f: number; d: number; mv: number; run: number; fl: number; hidden: boolean; anim: number; down: boolean };
  ents: Map<string, Ent>;
  camX: number;
  camY: number;
  isMon: boolean;
  near: { x: number; f: number } | null;
  fear: number;
  shake: number;
  flash: number;
  spectate: boolean;
}
interface Light { x: number; y: number; r: number; a: number; col?: string; cone?: { ang: number; w: number } }

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const R = (c: CanvasRenderingContext2D, col: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};
function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, col = "#fff", size = 7, align: CanvasTextAlign = "center") {
  c.font = `${size}px monospace`;
  c.textAlign = align;
  c.fillStyle = "rgba(0,0,0,0.85)";
  c.fillText(s, x + 1, y + 1);
  c.fillStyle = col;
  c.fillText(s, x, y);
}

const WALLS: Record<string, [string, string]> = {
  apt: ["#2a2430", "#1c1822"], shop: ["#2b3238", "#1d2328"], hall: ["#2b3030", "#1c2222"], gym: ["#2e2a24", "#1f1b17"],
  office: ["#2c2520", "#1d1814"], classroom: ["#2b2f2c", "#1c201d"], toilet: ["#27343a", "#1a2428"], basement: ["#22221f", "#161614"],
  train: ["#2a2f36", "#1b1f25"], control: ["#222a2e", "#171d20"], hut: ["#33271b", "#241a11"], temple: ["#2e1d1a", "#1f120f"],
  station: ["#23262a", "#16181b"], tunnel: ["#161618", "#0e0e10"], platform: ["#242830", "#171a20"],
};

function zoneBack(c: CanvasRenderingContext2D, z: Zone, y: number, rs: RS, x0: number, x1: number) {
  const top = y - FH + 6;
  const w = x1 - x0;
  const k = z.kind;
  const indoor = INDOOR.has(k) || k === "platform";
  const wc = WALLS[k];
  const powered = rs.snap.power;
  if (indoor && wc) {
    R(c, wc[0], x0, top, w, y - top);
    R(c, wc[1], x0, y - 14, w, 14);
    R(c, "#0c0c10", x0, y, w, 8);
    R(c, "#191920", x0, y, w, 1);
    R(c, "#0e0e12", x0, top - 6, w, 6);
  }
  const a = z.x0;
  switch (k) {
    case "street":
    case "bus":
    case "alley":
    case "yard": {
      // здания на фоне
      if (z.f === 0) {
        for (let bx = a; bx < z.x1; bx += 130) {
          const hh = 46 + hash(bx) * 28;
          const bw = 90 + hash(bx + 3) * 36;
          if (bx + bw < x0 || bx > x1) continue;
          const col = k === "alley" ? "#2a1f20" : k === "yard" ? "#232b30" : "#1d2230";
          R(c, col, bx, y - 6 - hh, bw, hh);
          R(c, "#12141c", bx, y - 6 - hh, bw, 3);
          for (let wy = y - hh; wy < y - 16; wy += 14)
            for (let wx = bx + 8; wx < bx + bw - 10; wx += 16) {
              const lit = hash(wx * 3 + wy) < (powered ? 0.35 : 0.1);
              R(c, lit ? "#c9a25a" : "#0d0f16", wx, wy, 7, 8);
            }
          if (k === "alley") {
            R(c, "#3b2a2a", bx + 4, y - 14, 3, 14);
            R(c, "#3b2a2a", bx + bw - 8, y - 30, 2, 24);
          }
        }
      }
      R(c, k === "alley" ? "#171315" : "#1b1c24", x0, y - 6, w, 6);
      R(c, "#101015", x0, y, w, 8);
      R(c, "#2a2b36", x0, y - 6, w, 1);
      if (k !== "yard") for (let lx = a + 10; lx < z.x1; lx += 40) R(c, "#3a3b46", lx, y + 3, 14, 1);
      // столбы
      for (let px = a + 60; px < z.x1; px += 260) {
        R(c, "#17171c", px, y - 70, 2, 70);
        R(c, "#17171c", px - 8, y - 66, 18, 2);
        c.strokeStyle = "#101014";
        c.beginPath();
        c.moveTo(px - 8, y - 65);
        c.quadraticCurveTo(px + 120, y - 50, px + 252, y - 65);
        c.stroke();
      }
      if (k === "bus") {
        const bx = a + 150;
        R(c, "#223037", bx, y - 40, 70, 34);
        R(c, "#2f4650", bx - 2, y - 42, 74, 3);
        R(c, "#3a5560", bx + 4, y - 36, 62, 26);
        R(c, "#c33", bx + 74, y - 52, 8, 8);
        R(c, "#888", bx + 77, y - 44, 2, 38);
        R(c, "#555", bx + 10, y - 16, 50, 3);
        txt(c, "バス", bx + 78, y - 55, "#e8e8e8", 6);
      }
      if (k === "yard") {
        R(c, "#2a3a2a", a + 20, y - 22, 40, 22);
        for (let fx = a; fx < z.x1; fx += 6) R(c, "#333", fx, y - 18, 1, 18);
        R(c, "#333", a, y - 18, z.x1 - a, 1);
      }
      break;
    }
    case "apt":
      for (let dx = a + 40; dx < z.x1 - 30; dx += 90) {
        if (z.f === 0 && dx > a + 120 && dx < a + 260) continue;
        R(c, "#3a2a22", dx, y - 34, 18, 34);
        R(c, "#c9a25a", dx + 14, y - 18, 2, 2);
        R(c, "#101014", dx + 5, y - 28, 8, 5);
      }
      for (let vx = a; vx < z.x1; vx += 22) R(c, "#241f2b", vx, top, 1, y - top - 14);
      if (z.f === 0) {
        for (let m = 0; m < 6; m++) R(c, "#4a4a55", a + 14 + m * 8, y - 26, 6, 8);
      }
      break;
    case "shop":
      R(c, "#c9d6e0", x0, y - 16, w, 2);
      for (let sx = a + 30; sx < z.x1 - 90; sx += 70) {
        R(c, "#3b3f46", sx, y - 40, 46, 40);
        for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) R(c, ["#c33", "#3a8", "#da3", "#38c"][Math.floor(hash(sx + r * 7 + q) * 4)], sx + 3 + q * 7, y - 37 + r * 9, 5, 5);
      }
      R(c, "#1e3a46", z.x1 - 80, y - 46, 40, 46);
      R(c, "#86e8ff", z.x1 - 77, y - 43, 34, 40);
      R(c, "#1e3a46", z.x1 - 77, y - 28, 34, 1);
      R(c, "#4a4038", z.x1 - 150, y - 18, 60, 18);
      txt(c, "24h", a + 40, top + 14, "#6f6", 8);
      break;
    case "hall":
      for (let lx = a + 20; lx < z.x1 - 20; lx += 18) {
        R(c, "#36403f", lx, y - 40, 14, 40);
        R(c, "#1a2020", lx + 3, y - 34, 8, 1);
        R(c, "#1a2020", lx + 3, y - 30, 8, 1);
      }
      R(c, "#5a4a30", z.x1 - 90, top + 16, 36, 22);
      R(c, "#d8d0b0", z.x1 - 86, top + 20, 12, 8);
      R(c, "#d8d0b0", z.x1 - 70, top + 24, 10, 8);
      break;
    case "gym":
      R(c, "#7a5a32", x0, y - 4, w, 4);
      for (let gx = a; gx < z.x1; gx += 24) R(c, "#6a4a28", gx, y - 4, 1, 4);
      R(c, "#4a3a28", a + 40, top + 8, 4, 22);
      R(c, "#c33", a + 38, top + 6, 8, 6);
      for (let wx = a + 100; wx < z.x1 - 40; wx += 80) {
        R(c, "#142030", wx, top + 6, 30, 12);
        R(c, "#1d3050", wx + 2, top + 8, 26, 8);
      }
      R(c, "#7a7a30", z.x1 - 120, y - 12, 60, 12);
      R(c, "#b0b030", z.x1 - 120, y - 12, 60, 2);
      break;
    case "classroom":
      R(c, "#0f3a2a", a + 30, top + 10, 90, 34);
      R(c, "#8a8a7a", a + 30, top + 44, 90, 2);
      txt(c, "宿題", a + 75, top + 30, "#c8d8c8", 8);
      for (let wx = z.x1 - 130; wx < z.x1 - 20; wx += 40) {
        R(c, "#101828", wx, top + 10, 30, 30);
        R(c, "#16223a", wx + 2, top + 12, 26, 26);
        R(c, "#101828", wx + 14, top + 10, 2, 30);
      }
      break;
    case "toilet":
      for (let tx = a + 10; tx < z.x1 - 10; tx += 8) for (let ty = y - 40; ty < y; ty += 8) R(c, (tx + ty) % 16 ? "#2a3c42" : "#24343a", tx, ty, 7, 7);
      for (const kx of [a + 80, a + 180, a + 280]) {
        R(c, "#355058", kx - 14, y - 36, 28, 36);
        R(c, "#1f3036", kx - 14, y - 36, 28, 2);
        R(c, "#cc4", kx + 6, y - 20, 2, 2);
      }
      R(c, "#aab", z.x1 - 70, top + 16, 28, 20);
      R(c, "#1c2430", z.x1 - 68, top + 18, 24, 16);
      break;
    case "office":
      R(c, "#4a3320", a + 30, y - 18, 56, 18);
      R(c, "#5a4128", a + 30, y - 20, 56, 3);
      R(c, "#3a2a1a", a + 130, y - 42, 30, 42);
      for (let sy = y - 38; sy < y - 6; sy += 8) R(c, "#6a4a30", a + 132, sy, 26, 1);
      R(c, "#555", z.x1 - 80, y - 20, 22, 20);
      R(c, "#222", z.x1 - 74, y - 14, 10, 8);
      R(c, "#c33", z.x1 - 71, y - 11, 4, 2);
      R(c, "#6a5030", a + 100, top + 10, 18, 24);
      break;
    case "basement":
      for (let bx = a + 50; bx < z.x1 - 50; bx += 150) {
        R(c, "#3a3a38", bx, y - 36, 34, 36);
        R(c, "#4a4a46", bx, y - 36, 34, 3);
        R(c, "#7a2a2a", bx + 12, y - 24, 10, 10);
      }
      R(c, "#4a3a2a", x0, top + 8, w, 3);
      R(c, "#4a3a2a", x0, top + 16, w, 2);
      break;
    case "platform":
      R(c, "#c9a82a", x0, y - 1, w, 1);
      for (let px = a + 80; px < z.x1; px += 180) {
        R(c, "#2c313b", px, top, 10, y - top);
        R(c, "#3a4050", px, top, 2, y - top);
      }
      for (let tx = a; tx < z.x1; tx += 10) R(c, "#1a1d24", tx, y - 14, 1, 14);
      R(c, "#1a5a4a", a + 30, top + 12, 50, 10);
      txt(c, z.name.slice(0, 9), a + 55, top + 20, "#cfe", 6);
      break;
    case "train":
      for (let sx = a + 20; sx < z.x1 - 40; sx += 120) {
        R(c, "#3a2a2a", sx, y - 16, 56, 16);
        R(c, "#4a3434", sx, y - 18, 56, 3);
        R(c, "#3a2a2a", sx, y - 30, 56, 12);
      }
      for (let wx = a + 80; wx < z.x1 - 30; wx += 120) {
        R(c, "#06070a", wx, top + 14, 36, 24);
        R(c, "#16181e", wx + 17, top + 14, 2, 24);
      }
      R(c, "#888", x0, top + 6, w, 1);
      for (let hx = a + 30; hx < z.x1 - 10; hx += 26) {
        R(c, "#999", hx, top + 7, 1, 10);
        R(c, "#999", hx - 2, top + 16, 5, 1);
      }
      break;
    case "station":
      for (let px = a + 60; px < z.x1; px += 200) {
        R(c, "#2c2f34", px, top, 14, y - top);
        R(c, "#1b1d21", px + 3, y - 22, 3, 6);
      }
      R(c, "#3a4a3a", a + 140, top + 14, 90, 12);
      txt(c, "トンネル →", a + 185, top + 23, "#9c9", 7);
      for (let tx = a; tx < z.x1; tx += 14) if (hash(tx) < 0.2) R(c, "#111", tx, y - 14, 6, 6);
      break;
    case "control":
      for (let mx = a + 20; mx < z.x1 - 20; mx += 50) {
        R(c, "#101820", mx, y - 34, 40, 20);
        R(c, powered ? "#28c8a0" : "#0a1218", mx + 3, y - 31, 34, 14);
        if (powered) for (let l = 0; l < 3; l++) R(c, "#0c3028", mx + 5, y - 29 + l * 4, 20 + hash(mx + l) * 10, 1);
      }
      R(c, "#3a3a40", a + 10, y - 14, z.x1 - a - 20, 3);
      break;
    case "tunnel":
      R(c, "#0b0b0d", x0, top, w, y - top);
      R(c, "#1c1c20", x0, y - 4, w, 4);
      R(c, "#4a4a50", x0, y - 5, w, 1);
      R(c, "#4a4a50", x0, y - 2, w, 1);
      for (let tx = a; tx < z.x1; tx += 12) R(c, "#2a2420", tx, y - 1, 8, 2);
      for (let px = a + 50; px < z.x1; px += 160) {
        R(c, "#17171b", px, top, 6, y - top);
        R(c, "#2a2a30", px, top + 20, 30, 1);
      }
      R(c, "#222", x0, top + 12, w, 2);
      break;
    case "forest":
    case "statues":
    case "gate": {
      for (let layer = 0; layer < 2; layer++) {
        const step = layer ? 70 : 110;
        for (let tx = a + (layer ? 20 : 0); tx < z.x1; tx += step) {
          const hh = 60 + hash(tx + layer) * 40;
          const col = layer ? "#0e1812" : "#0a120e";
          R(c, layer ? "#1a1510" : "#120e0b", tx, y - hh, 5 + layer * 2, hh);
          c.fillStyle = col;
          c.beginPath();
          c.arc(tx + 3, y - hh, 18 - layer * 4, 0, 7);
          c.arc(tx - 10, y - hh + 12, 13, 0, 7);
          c.arc(tx + 16, y - hh + 14, 13, 0, 7);
          c.fill();
        }
      }
      R(c, "#101810", x0, y - 4, w, 4);
      R(c, "#0a0c0a", x0, y, w, 8);
      for (let gx = a; gx < z.x1; gx += 9) if (hash(gx) < 0.5) R(c, "#1b2a1b", gx, y - 6 - hash(gx + 1) * 4, 1, 4 + hash(gx + 2) * 4);
      if (k === "statues") {
        for (let sx = a + 40; sx < z.x1 - 20; sx += 70) {
          R(c, "#58585a", sx, y - 20, 9, 20);
          R(c, "#6a6a6c", sx + 1, y - 26, 7, 7);
          R(c, "#a33", sx + 1, y - 19, 7, 5);
          R(c, "#48484a", sx - 2, y - 3, 13, 3);
        }
      }
      if (k === "gate") {
        const gx = a + 160;
        R(c, "#a52a22", gx, y - 62, 6, 62);
        R(c, "#a52a22", gx + 50, y - 62, 6, 62);
        R(c, "#c4322a", gx - 10, y - 66, 76, 5);
        R(c, "#1a1a1a", gx - 6, y - 70, 68, 3);
        R(c, "#a52a22", gx, y - 56, 56, 3);
      }
      break;
    }
    case "hut":
      for (let px = a; px < z.x1; px += 16) R(c, hash(px) < 0.5 ? "#3a2a1c" : "#33261a", px, top, 15, y - top - 14);
      R(c, "#5a5238", x0, y - 4, w, 4);
      for (let wx = a + 60; wx < z.x1 - 50; wx += 130) {
        R(c, "#c8c0a0", wx, top + 16, 28, 30);
        R(c, "#6a5a3a", wx + 13, top + 16, 2, 30);
        R(c, "#6a5a3a", wx, top + 30, 28, 2);
      }
      break;
    case "temple":
      for (let px = a + 30; px < z.x1; px += 110) {
        R(c, "#9a2a22", px, top, 10, y - top);
        R(c, "#2a0f0c", px, top, 10, 3);
      }
      R(c, "#5a3a20", x0, y - 3, w, 3);
      for (let lx = a + 60; lx < z.x1; lx += 110) {
        R(c, "#e8c070", lx, top + 12, 8, 12);
        R(c, "#6a3010", lx, top + 12, 8, 2);
      }
      R(c, "#d8d0c0", a + 20, top + 6, z.x1 - a - 40, 2);
      break;
  }
  if (!indoor && (k === "forest" || k === "street") && rs.snap.weather === "fog") {
    c.fillStyle = "rgba(120,130,150,0.12)";
    c.fillRect(x0, y - 50, w, 50);
  }
}

function hideSprite(c: CanvasRenderingContext2D, kind: string, x: number, y: number, lights: Light[]) {
  switch (kind) {
    case "locker":
      R(c, "#3c4a54", x - 7, y - 32, 14, 32);
      R(c, "#2a343c", x - 7, y - 32, 14, 2);
      for (let i = 0; i < 3; i++) R(c, "#141a1e", x - 4, y - 28 + i * 3, 8, 1);
      R(c, "#aab", x + 3, y - 16, 2, 3);
      break;
    case "closet":
      R(c, "#4a3322", x - 9, y - 34, 18, 34);
      R(c, "#3a2818", x - 9, y - 34, 18, 2);
      R(c, "#2a1c10", x, y - 32, 1, 30);
      R(c, "#d9b45a", x - 3, y - 17, 2, 3);
      R(c, "#d9b45a", x + 2, y - 17, 2, 3);
      break;
    case "vending":
      R(c, "#1f4a8a", x - 8, y - 32, 16, 32);
      R(c, "#7ad", x - 6, y - 29, 12, 18);
      R(c, "#222", x - 5, y - 8, 10, 3);
      for (let i = 0; i < 6; i++) R(c, ["#e44", "#4e4", "#ee4"][i % 3], x - 5 + (i % 3) * 4, y - 27 + Math.floor(i / 3) * 8, 3, 5);
      lights.push({ x, y: y - 18, r: 34, a: 0.55, col: "120,200,255" });
      break;
    case "bench":
      R(c, "#4a3a26", x - 14, y - 10, 28, 3);
      R(c, "#3a2c1c", x - 14, y - 16, 28, 2);
      R(c, "#222", x - 12, y - 8, 2, 8);
      R(c, "#222", x + 10, y - 8, 2, 8);
      break;
    case "dumpster":
      R(c, "#2a4a2c", x - 14, y - 18, 28, 18);
      R(c, "#1a3a1c", x - 15, y - 20, 30, 3);
      break;
    case "crate":
      R(c, "#5a4026", x - 10, y - 16, 20, 16);
      R(c, "#3a2816", x - 10, y - 16, 20, 2);
      R(c, "#3a2816", x - 10, y - 8, 20, 1);
      R(c, "#3a2816", x - 1, y - 16, 2, 16);
      break;
    case "shelf":
      R(c, "#3a3f46", x - 11, y - 30, 22, 30);
      for (let r = 0; r < 3; r++) R(c, "#252a30", x - 11, y - 22 + r * 9, 22, 1);
      break;
    case "bush":
      c.fillStyle = "#0f2414";
      c.beginPath();
      c.arc(x, y - 8, 11, 0, 7);
      c.arc(x - 9, y - 4, 8, 0, 7);
      c.arc(x + 9, y - 4, 8, 0, 7);
      c.fill();
      c.fillStyle = "#17341c";
      c.fillRect(x - 6, y - 12, 4, 2);
      break;
    case "mat":
      R(c, "#2a4a8a", x - 14, y - 10, 28, 10);
      R(c, "#1a3a6a", x - 14, y - 10, 28, 2);
      break;
    case "desk":
      R(c, "#6a4a2a", x - 12, y - 14, 24, 3);
      R(c, "#2a2a2a", x - 10, y - 11, 2, 11);
      R(c, "#2a2a2a", x + 8, y - 11, 2, 11);
      R(c, "#3a2a1a", x - 8, y - 11, 14, 5);
      break;
    case "boiler":
      c.fillStyle = "#4a4a46";
      c.beginPath();
      c.arc(x, y - 18, 14, 0, 7);
      c.fill();
      R(c, "#4a4a46", x - 14, y - 18, 28, 18);
      R(c, "#8a3030", x - 4, y - 24, 8, 8);
      R(c, "#2a2a28", x - 14, y - 6, 28, 2);
      break;
    case "seat":
      R(c, "#4a2a2a", x - 12, y - 12, 24, 4);
      R(c, "#3a2020", x - 12, y - 22, 24, 10);
      R(c, "#222", x - 10, y - 8, 2, 8);
      break;
    case "pillar":
      R(c, "#383c46", x - 6, y - 60, 12, 60);
      R(c, "#4a4f5c", x - 6, y - 60, 2, 60);
      break;
    case "pipes":
      R(c, "#4a3a30", x - 14, y - 30, 28, 4);
      R(c, "#4a3a30", x - 10, y - 30, 3, 30);
      R(c, "#3a2a22", x + 6, y - 30, 3, 30);
      break;
    case "statue":
      R(c, "#58585a", x - 5, y - 24, 10, 24);
      R(c, "#6a6a6c", x - 4, y - 31, 8, 8);
      R(c, "#a33", x - 4, y - 22, 8, 6);
      R(c, "#48484a", x - 8, y - 3, 16, 3);
      break;
    case "well":
      R(c, "#4a4a48", x - 11, y - 14, 22, 14);
      R(c, "#0a0a0a", x - 8, y - 14, 16, 3);
      R(c, "#5a4026", x - 11, y - 30, 2, 16);
      R(c, "#5a4026", x + 9, y - 30, 2, 16);
      R(c, "#5a4026", x - 13, y - 32, 26, 3);
      break;
  }
}

function itemSprite(c: CanvasRenderingContext2D, type: string, x: number, y: number, t: number, lights: Light[], keyId?: string) {
  const b = Math.sin(t * 3 + x) * 1.5;
  const yy = y - 10 + b;
  switch (type) {
    case "key":
      R(c, "#f0c850", x - 3, yy - 2, 4, 4);
      R(c, "#f0c850", x + 1, yy - 1, 5, 2);
      R(c, "#f0c850", x + 4, yy + 1, 1, 2);
      lights.push({ x, y: yy, r: 22, a: 0.6, col: "255,220,120" });
      break;
    case "battery":
      R(c, "#2a2a2a", x - 3, yy - 4, 6, 8);
      R(c, "#4de04d", x - 3, yy - 2, 6, 4);
      R(c, "#aaa", x - 1, yy - 6, 2, 2);
      lights.push({ x, y: yy, r: 20, a: 0.5, col: "120,255,120" });
      break;
    case "fuse":
      R(c, "#ddd", x - 2, yy - 4, 4, 8);
      R(c, "#f08030", x - 2, yy - 1, 4, 3);
      R(c, "#777", x - 3, yy - 5, 6, 1);
      lights.push({ x, y: yy, r: 20, a: 0.5, col: "255,160,80" });
      break;
    case "charm":
      R(c, "#f2ecd8", x - 3, yy - 5, 6, 10);
      R(c, "#c33", x - 2, yy - 3, 4, 2);
      R(c, "#222", x - 1, yy, 2, 3);
      lights.push({ x, y: yy, r: 26, a: 0.6, col: "255,240,200" });
      break;
    case "note":
      R(c, "#e8e0c0", x - 4, yy - 3, 8, 6);
      R(c, "#555", x - 3, yy - 1, 6, 1);
      R(c, "#555", x - 3, yy + 1, 4, 1);
      lights.push({ x, y: yy, r: 16, a: 0.4, col: "255,240,200" });
      break;
  }
  void keyId;
}

export function person(
  c: CanvasRenderingContext2D, x: number, y: number, d: number, anim: number, chId: string, skId: string,
  o: { down?: boolean; fl?: boolean; alpha?: number; name?: string; badge?: string; run?: boolean; em?: string; tilt?: number; ghost?: boolean },
) {
  const ch = CAT_BY_ID[chId]?.d || CAT_BY_ID.yuki.d!;
  const sk = CAT_BY_ID[skId]?.d || {};
  const hair = String(ch.hair), skin = String(ch.skin);
  const shirt = String(sk.shirt || ch.shirt), pants = String(sk.pants || ch.pants);
  const acc = String(sk.acc || ""), style = String(ch.style);
  c.save();
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  x = Math.round(x);
  y = Math.round(y);
  if (o.down) {
    R(c, "#4a0a0a", x - 12, y - 1, 24, 2);
    R(c, shirt, x - 8, y - 5, 12, 5);
    R(c, pants, x + 4, y - 4, 8, 4);
    R(c, skin, x - 13, y - 6, 6, 6);
    R(c, hair, x - 14, y - 7, 7, 3);
    R(c, "#111", x - 11, y - 4, 1, 1);
    if (o.name) txt(c, o.name, x, y - 12, "#ff9a9a", 6);
    c.restore();
    return;
  }
  const s = o.tilt === undefined ? Math.sin(anim) * (o.run ? 3 : 2) : 0;
  const bob = Math.abs(Math.cos(anim)) * (o.run ? 1 : 0.6) * (Math.abs(s) > 0 ? 1 : 0);
  y -= Math.round(bob);
  R(c, pants, x - 3 + s, y - 7, 3, 6);
  R(c, pants, x + 0 - s, y - 7, 3, 6);
  R(c, "#14141a", x - 3 + s, y - 1, 3, 1);
  R(c, "#14141a", x - s, y - 1, 3, 1);
  R(c, shirt, x - 4, y - 15, 8, 8);
  R(c, shirt, x - 5, y - 14 - (s > 0 ? 0 : 0), 2, 6);
  R(c, shirt, x + 3, y - 14, 2, 6);
  if (acc === "tie") R(c, "#c33", x - 1 + d, y - 15, 2, 5);
  if (acc === "obi") R(c, "#e8c85a", x - 4, y - 10, 8, 2);
  R(c, skin, x - 3, y - 21, 6, 6);
  R(c, hair, x - 4, y - 23, 8, 3);
  if (style === "bob") {
    R(c, hair, x - 4, y - 21, 2, 6);
    R(c, hair, x + 2, y - 21, 2, 6);
  } else if (style === "spiky") {
    R(c, hair, x - 3, y - 25, 1, 2);
    R(c, hair, x, y - 26, 1, 3);
    R(c, hair, x + 2, y - 25, 1, 2);
  } else if (style === "twin") {
    R(c, hair, x - 6, y - 22, 2, 9);
    R(c, hair, x + 4, y - 22, 2, 9);
    R(c, "#e44", x - 6, y - 22, 2, 1);
    R(c, "#e44", x + 4, y - 22, 2, 1);
  } else if (style === "long") {
    R(c, hair, x - d * 4 - (d > 0 ? 1 : 0), y - 21, 3, 12);
    R(c, hair, x - 4, y - 21, 1, 3);
    R(c, hair, x + 3, y - 21, 1, 3);
  }
  if (acc === "hood") {
    R(c, shirt, x - 4, y - 24, 8, 3);
    R(c, shirt, x - d * 4 - (d > 0 ? 1 : 0), y - 22, 2, 8);
  }
  if (acc === "cap") {
    R(c, "#15151a", x - 4, y - 25, 8, 3);
    R(c, "#15151a", x + (d > 0 ? 3 : -6), y - 23, 4, 1);
  }
  R(c, "#0a0a0a", x + (d > 0 ? 1 : -2), y - 19, 1, 2);
  if (o.fl) {
    R(c, shirt, x + (d > 0 ? 3 : -8), y - 14, 5, 2);
    R(c, "#d8d8d8", x + (d > 0 ? 7 : -10), y - 15, 3, 4);
  }
  if (o.name) {
    txt(c, (o.badge || "") + o.name, x, y - 28, "#e8e8f0", 6);
    if (o.em) txt(c, o.em, x, y - 38, "#fff", 10);
  } else if (o.em) txt(c, o.em, x, y - 32, "#fff", 10);
  c.restore();
}

export function monster(c: CanvasRenderingContext2D, m: MSnap, x: number, y: number, anim: number, t: number, mine: boolean) {
  x = Math.round(x);
  y = Math.round(y);
  const d = m.d >= 0 ? 1 : -1;
  const s = Math.sin(anim) * 2;
  c.save();
  switch (m.k) {
    case "kuchisake": {
      const dg = !!m.dg;
      const sway = Math.round(Math.sin(t * 2) * 1);
      R(c, "#a3a09a", x - 3 + s, y - 8, 3, 8);
      R(c, "#a3a09a", x - s, y - 8, 3, 8);
      R(c, "#7a1a1e", x - 5, y - 20, 10, 14);
      R(c, "#a3282e", x - 5, y - 20, 10, 4);
      R(c, "#c9b890", x - 6, y - 13, 12, 3);
      R(c, "#7a1a1e", x - 6 + sway, y - 19, 2, 10);
      R(c, "#7a1a1e", x + 4, y - 19, 2, 10);
      R(c, "#e8dcd0", x - 3, y - 27, 7, 8);
      R(c, "#050505", x - 5, y - 29, 11, 4);
      R(c, "#050505", x - 6 + sway, y - 28, 3, 18);
      R(c, "#050505", x + 4, y - 28, 3, 16);
      if (dg) {
        R(c, "#f4f4f4", x - 3, y - 23, 7, 4);
        R(c, "#111", x + (d > 0 ? 1 : -2), y - 25, 1, 2);
        R(c, "#999", x - 3, y - 21, 7, 1);
      } else {
        R(c, "#111", x - 3, y - 25, 2, 2);
        R(c, "#111", x + 1, y - 25, 2, 2);
        R(c, "#e8e8ff", x - 3, y - 25, 1, 1);
        R(c, "#e8e8ff", x + 2, y - 25, 1, 1);
        R(c, "#c2181e", x - 4, y - 22, 9, 2);
        R(c, "#7a0a10", x - 3, y - 21, 7, 1);
        R(c, "#d8d8e0", x + d * 6 - 1, y - 18, 1, 12);
        R(c, "#d8d8e0", x + d * 6 + 1, y - 18, 1, 12);
        R(c, "#d8d8e0", x + d * 5, y - 18, 4, 1);
        R(c, "#8a8a92", x + d * 6, y - 19, 1, 2);
      }
      break;
    }
    case "hanako": {
      const fl = Math.round(Math.sin(t * 3) * 1);
      R(c, "#e8e8f0", x - 4, y - 14 + fl, 8, 6);
      R(c, "#b0202a", x - 5, y - 9 + fl, 10, 6);
      R(c, "#e8e0e0", x - 2, y - 3 + fl, 2, 3 - fl);
      R(c, "#e8e0e0", x + 1, y - 3 + fl, 2, 3 - fl);
      R(c, "#dcd4d8", x - 3, y - 20 + fl, 6, 6);
      R(c, "#050505", x - 4, y - 22 + fl, 8, 3);
      R(c, "#050505", x - 4, y - 20 + fl, 2, 6);
      R(c, "#050505", x + 2, y - 20 + fl, 2, 6);
      R(c, "#000", x - 2, y - 18 + fl, 1, 2);
      R(c, "#000", x + 1, y - 18 + fl, 1, 2);
      R(c, "#a00", x - 1, y - 15 + fl, 2, 1);
      break;
    }
    case "hachishaku": {
      const sw = Math.round(Math.sin(t * 1.3) * 2);
      R(c, "#d8d8d0", x - 4 + sw / 2, y - 28, 9, 28);
      R(c, "#bcbcb4", x - 4 + sw / 2, y - 28, 2, 28);
      R(c, "#d8d8d0", x - 3 + sw, y - 44, 7, 17);
      R(c, "#d8d8d0", x - 2 + sw, y - 56, 5, 12);
      R(c, "#e8dcd0", x - 3 + sw, y - 60, 7, 6);
      R(c, "#f4f0e0", x - 7 + sw, y - 62, 15, 3);
      R(c, "#f4f0e0", x - 4 + sw, y - 65, 9, 4);
      R(c, "#000", x - 2 + sw, y - 58, 1, 2);
      R(c, "#000", x + 1 + sw, y - 58, 1, 2);
      R(c, "#c8c8c0", x - 6 + sw, y - 42, 2, 20);
      R(c, "#c8c8c0", x + 5 + sw, y - 42, 2, 20);
      break;
    }
    case "teke": {
      const cr = Math.sin(anim * 2) * 2;
      R(c, "#2a0606", x - d * 12, y - 2, 16, 2);
      R(c, "#7a1010", x - d * 8, y - 6, 12, 5);
      R(c, "#c8c0c0", x - d * 2, y - 11, 8, 8);
      R(c, "#b0a8a8", x - d * 1, y - 14, 6, 5);
      R(c, "#050505", x - d * 2 - 1, y - 16, 9, 4);
      R(c, "#050505", x - d * 6, y - 12, 4, 10);
      R(c, "#000", x + d * 2, y - 12, 1, 1);
      R(c, "#c8c0c0", x + d * (5 + cr), y - 3, 5, 2);
      R(c, "#c8c0c0", x + d * (2 - cr), y - 2, 5, 2);
      break;
    }
    case "entity": {
      c.globalAlpha = 0.9;
      const w = 40;
      c.fillStyle = "#020204";
      c.beginPath();
      c.moveTo(x - w / 2, y);
      for (let i = 0; i <= 8; i++) {
        const px = x - w / 2 + (i * w) / 8;
        c.lineTo(px, y - 8 - Math.sin(t * 2 + i) * 5 - (i % 2) * 6);
      }
      c.lineTo(x + w / 2, y);
      c.fill();
      c.fillRect(x - 14, y - 50 + Math.sin(t * 1.5) * 2, 28, 46);
      c.beginPath();
      c.arc(x, y - 56 + Math.sin(t * 1.5) * 2, 15, 0, 7);
      c.fill();
      for (let i = 0; i < 6; i++) R(c, "#020204", x - 22 + i * 8, y - 66 - Math.sin(t * 3 + i * 2) * 5, 3, 14);
      R(c, "#fff", x - 8, y - 58, 4, 5);
      R(c, "#fff", x + 3, y - 58, 4, 5);
      R(c, "#c00", x - 7, y - 57, 2, 3);
      R(c, "#c00", x + 4, y - 57, 2, 3);
      break;
    }
  }
  void mine;
  c.restore();
}

export function renderFrame(
  c: CanvasRenderingContext2D, lc: CanvasRenderingContext2D, W: number, H: number, rs: RS,
  camSpot?: { x: number; f: number },
) {
  const { snap, map } = rs;
  const t = rs.time;
  const isCam = !!camSpot;
  const sh = rs.shake > 0 ? { x: (Math.random() - 0.5) * rs.shake * 3, y: (Math.random() - 0.5) * rs.shake * 3 } : { x: 0, y: 0 };
  const camX = Math.round((isCam ? camSpot!.x - W / 2 : rs.camX) + sh.x);
  const camY = Math.round((isCam ? gy(camSpot!.f) - H * 0.72 : rs.camY) + sh.y);
  const lights: Light[] = [];
  const flickering = snap.fx.some((f) => f.n === "flicker");

  // ---- небо ----
  const sky = c.createLinearGradient(0, 0, 0, H);
  const th = map.theme;
  if (th === "metro") {
    sky.addColorStop(0, "#050508");
    sky.addColorStop(1, "#0b0c12");
  } else {
    sky.addColorStop(0, "#04050d");
    sky.addColorStop(0.7, th === "forest" ? "#0b1420" : "#141226");
    sky.addColorStop(1, "#1c1630");
  }
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  if (th !== "metro") {
    for (let i = 0; i < 46; i++) {
      const sx = (hash(i) * W * 1.5 - camX * 0.04 + W * 3) % W;
      const sy = hash(i + 50) * H * 0.5;
      if (Math.sin(t * 2 + i) > -0.6) R(c, "#8890b0", sx, sy, 1, 1);
    }
    const mx = W * 0.78 - camX * 0.03;
    c.fillStyle = "rgba(220,230,255,0.08)";
    c.beginPath();
    c.arc(mx, 34, 22, 0, 7);
    c.fill();
    c.fillStyle = "#cfd8f0";
    c.beginPath();
    c.arc(mx, 34, 11, 0, 7);
    c.fill();
    c.fillStyle = "#aab4d4";
    c.fillRect(mx - 4, 30, 3, 3);
    // далёкие силуэты
    c.fillStyle = th === "forest" ? "#070d0c" : "#0b0c16";
    for (let i = 0; i < 24; i++) {
      const bx = i * 70 - ((camX * 0.25) % 70) - 70;
      const hh = 22 + hash(i + Math.floor(camX * 0.25 / 70)) * 40;
      if (th === "forest") {
        c.beginPath();
        c.moveTo(bx, H * 0.7 - camY * 0.2 + 30);
        c.lineTo(bx + 22, H * 0.7 - hh - camY * 0.2 + 30);
        c.lineTo(bx + 44, H * 0.7 - camY * 0.2 + 30);
        c.fill();
      } else c.fillRect(bx, H * 0.72 - hh - camY * 0.2 + 30, 50, hh + 40);
    }
  }

  c.save();
  c.translate(-camX, -camY);
  const vx0 = camX - 40;
  const vx1 = camX + W + 40;

  // земля под нулевым этажом
  R(c, "#08080b", vx0, 0, vx1 - vx0, 600);
  // ---- зоны ----
  for (const z of map.zones) {
    if (z.x1 < vx0 || z.x0 > vx1) continue;
    const y = gy(z.f);
    if (y - FH > camY + H || y + 20 < camY) continue;
    zoneBack(c, z, y, rs, Math.max(z.x0, vx0), Math.min(z.x1, vx1));
  }
  // ---- двери/стены ----
  for (const d of map.doors) {
    if (d.x < vx0 || d.x > vx1) continue;
    const y = gy(d.f);
    const st = snap.doors[d.id] ?? 0;
    const top = y - FH + 6;
    if (d.solid) {
      R(c, "#1a1a20", d.x - 4, top, 8, y - top);
      for (let by = top; by < y; by += 5) R(c, "#25252d", d.x - 4 + ((by / 5) % 2 ? 0 : 3), by, 4, 1);
      continue;
    }
    // стена над дверью
    R(c, "#1a1a20", d.x - 3, top, 6, y - 38 - top);
    if (st === 1) {
      R(c, "#2a1c12", d.x - 2, y - 38, 2, 38);
      R(c, "#15100a", d.x + 1, y - 36, 3, 36);
    } else {
      R(c, st === 2 ? "#4a2c1c" : "#5a3a24", d.x - 3, y - 38, 6, 38);
      R(c, "#2a1a10", d.x - 3, y - 38, 6, 2);
      R(c, "#d9b45a", d.x + 1, y - 18, 1, 2);
      if (st === 2) {
        R(c, "#c22", d.x - 1, y - 24, 3, 3);
        lights.push({ x: d.x, y: y - 22, r: 14, a: 0.3, col: "255,40,40" });
      }
    }
  }
  // ---- лестницы ----
  for (const s of map.stairs) {
    if (s.x < vx0 || s.x > vx1) continue;
    const y = gy(s.f);
    if (s.kind === "ladder") {
      R(c, "#6a6a70", s.x - 4, s.toF < s.f ? y : y - 44, 1, 44);
      R(c, "#6a6a70", s.x + 4, s.toF < s.f ? y : y - 44, 1, 44);
      for (let i = 0; i < 9; i++) R(c, "#6a6a70", s.x - 4, (s.toF < s.f ? y : y - 44) + i * 5, 9, 1);
    } else if (s.toF > s.f) {
      for (let i = 0; i < 8; i++) R(c, "#3a342c", s.x - 14 + i * 3, y - 4 - i * 4, 18 - i * 3 + 6, 4);
      R(c, "#5a5040", s.x - 14, y - 36, 22, 1);
      txt(c, "▲", s.x + 6, y - 40, "#bbb", 6);
    } else {
      R(c, "#050507", s.x - 12, y, 26, 4);
      for (let i = 0; i < 5; i++) R(c, "#2a2620", s.x - 12 + i * 5, y + 1, 5, 1);
      txt(c, "▼", s.x, y - 6, "#999", 6);
    }
  }
  // ---- декор: камеры, монитор, выход ----
  for (const cm of map.cams) {
    if (cm.x < vx0 || cm.x > vx1) continue;
    const y = gy(cm.f) - FH + 18;
    R(c, "#333", cm.x - 3, y, 7, 4);
    R(c, Math.sin(t * 3) > 0 ? "#f22" : "#400", cm.x + 2, y + 1, 1, 1);
  }
  if (map.monitor && map.monitor.x > vx0 && map.monitor.x < vx1) {
    const y = gy(map.monitor.f);
    R(c, "#3a2a1a", map.monitor.x - 14, y - 12, 28, 12);
    R(c, "#101820", map.monitor.x - 11, y - 28, 22, 16);
    R(c, snap.power ? "#3fe0c0" : "#0a1214", map.monitor.x - 9, y - 26, 18, 12);
    if (snap.power) lights.push({ x: map.monitor.x, y: y - 20, r: 40, a: 0.5, col: "80,255,220" });
  }
  // ---- скрытия ----
  for (const h of map.hides) {
    if (h.x < vx0 || h.x > vx1) continue;
    hideSprite(c, h.kind, h.x, gy(h.f), lights);
  }
  // ---- задачи ----
  for (const tk of map.tasks) {
    const ts = snap.tasks.find((q) => q.id === tk.id);
    if (!ts || !ts.active) continue;
    const y = gy(tk.f);
    if (tk.kind === "slot") {
      if (tk.id === "power") {
        R(c, "#4a4e56", tk.x - 8, y - 28, 16, 22);
        R(c, "#2a2d33", tk.x - 8, y - 28, 16, 2);
        R(c, ts.done ? "#4f4" : "#f33", tk.x - 2, y - 24, 4, 4);
        R(c, "#111", tk.x - 6, y - 16, 12, 8);
        lights.push({ x: tk.x, y: y - 22, r: 22, a: 0.5, col: ts.done ? "100,255,100" : "255,60,60" });
      } else {
        R(c, "#6a6a6e", tk.x - 16, y - 12, 32, 12);
        R(c, "#7a7a7e", tk.x - 18, y - 15, 36, 4);
        for (let i = 0; i < (tk.count || 3); i++) {
          R(c, i < ts.have ? "#f2ecd8" : "#1a1a1a", tk.x - 10 + i * 8, y - 24, 5, 8);
          if (i < ts.have) lights.push({ x: tk.x - 8 + i * 8, y: y - 20, r: 34, a: 0.7, col: "255,230,180" });
        }
        R(c, "#e8c070", tk.x - 12, y - 18, 3, 3);
        R(c, "#e8c070", tk.x + 9, y - 18, 3, 3);
        lights.push({ x: tk.x, y: y - 16, r: 50, a: 0.4, col: "255,180,90" });
      }
    } else if (tk.kind === "code") {
      R(c, "#3a3e46", tk.x - 8, y - 30, 16, 30);
      R(c, "#101820", tk.x - 6, y - 28, 12, 8);
      R(c, ts.done ? "#4f4" : "#3fe0c0", tk.x - 5, y - 27, 10, 6);
      for (let i = 0; i < 9; i++) R(c, "#8a8f98", tk.x - 6 + (i % 3) * 4, y - 17 + Math.floor(i / 3) * 4, 3, 3);
      lights.push({ x: tk.x, y: y - 22, r: 30, a: 0.5, col: ts.done ? "100,255,100" : "80,255,220" });
    } else if (tk.points) {
      tk.points.forEach((p, i) => {
        const py = gy(p.f);
        const done = ts.done || (tk.kind === "ritual" && ts.prog > 0 && ts.prog * tk.points!.length > i + 0.99);
        if (tk.kind === "ritual") {
          R(c, "#5a5a5e", p.x - 7, py - 6, 14, 6);
          R(c, "#6a6a6e", p.x - 4, py - 22, 8, 16);
          R(c, "#7a7a7e", p.x - 8, py - 28, 16, 6);
          R(c, "#2a1a10", p.x - 4, py - 20, 8, 6);
          if (done || ts.prog > 0) {
            R(c, "#ffb040", p.x - 2, py - 19, 4, 4);
            lights.push({ x: p.x, y: py - 17, r: 22 + ts.prog * 90, a: 0.8, col: "255,170,60" });
          }
        } else {
          R(c, "#4a4e56", p.x - 5, py - 12, 10, 12);
          R(c, "#2a2d33", p.x - 2, py - 22, 4, 14);
          R(c, ts.done ? "#4f4" : "#e22", p.x - 3, py - 25, 6, 4);
          lights.push({ x: p.x, y: py - 14, r: 26, a: 0.5, col: ts.done ? "100,255,100" : "255,80,80" });
        }
      });
    }
  }
  // кабинки Ханако
  if (map.knocks) for (const k of map.knocks) R(c, "#42626c", k.x - 8, gy(k.f) - 30, 16, 30), R(c, "#2a4048", k.x - 8, gy(k.f) - 30, 16, 2);
  // выход
  {
    const e = map.exit;
    const ready = map.exitNeeds.every((n) => (n.startsWith("flag:") ? snap.flags[n.slice(5)] : snap.tasks.find((q) => q.id === n)?.done));
    const y = gy(e.f);
    R(c, "#10201a", e.x - 12, y - 44, 24, 44);
    R(c, ready ? "#2fe08a" : "#2a3a32", e.x - 10, y - 42, 20, 42);
    R(c, "#0a0a0a", e.x - 6, y - 38, 12, 38);
    txt(c, "出口", e.x, y - 47, ready ? "#7fffb8" : "#506058", 7);
    if (ready) lights.push({ x: e.x, y: y - 24, r: 60, a: 0.55, col: "60,255,140" });
  }
  // фонари
  for (const l of map.lamps) {
    if (l.x < vx0 - 80 || l.x > vx1 + 80) continue;
    const y = gy(l.f);
    const outdoor = !INDOOR.has(map.zones.find((z) => z.f === l.f && l.x >= z.x0 && l.x < z.x1)?.kind || "street");
    const off = !snap.power || snap.lampsOff.includes(l.id);
    let on = !off;
    if (on && flickering && Math.sin(t * 40 + l.x) > 0.2) on = false;
    if (on && hash(Math.floor(t * 6) + l.x) < 0.015) on = false;
    if (outdoor) {
      R(c, "#16161b", l.x, y - 52, 2, 52);
      R(c, "#16161b", l.x - 5, y - 54, 9, 3);
      R(c, on ? "#ffe8a8" : "#2a2a30", l.x - 5, y - 52, 8, 3);
    } else {
      R(c, "#222", l.x - 1, y - FH + 6, 2, 8);
      R(c, on ? "#fff4cc" : "#2a2a30", l.x - 6, y - FH + 14, 12, 3);
    }
    if (on) lights.push({ x: l.x, y: outdoor ? y - 50 : y - FH + 18, r: outdoor ? 80 : 90, a: 0.95, col: outdoor ? "255,222,140" : "255,244,200" });
  }
  // предметы
  for (const it of snap.items) {
    if (it.x < vx0 || it.x > vx1) continue;
    itemSprite(c, it.type, it.x, gy(it.f), t, lights, it.k);
  }
  // NPC-двойники
  for (const n of map.npcs) {
    if (n.x < vx0 || n.x > vx1) continue;
    monster(c, { id: n.id, k: "kuchisake", x: n.x, f: n.f, d: n.x > rs.me.x ? -1 : 1, mv: 0, s: "npc", dg: 1, ctrl: null }, n.x, gy(n.f), 0, t, false);
  }
  // ловушки (голос)
  for (const l of snap.lures) {
    const y = gy(l.f);
    c.globalAlpha = 0.5 + Math.sin(t * 6) * 0.3;
    txt(c, "❗", l.x, y - 30, "#7cf", 10);
    txt(c, l.name, l.x, y - 38, "#9cf", 6);
    c.globalAlpha = 1;
    lights.push({ x: l.x, y: y - 20, r: 24, a: 0.4, col: "100,180,255" });
  }

  // ---- существа ----
  const drawList: { y: number; fn: () => void }[] = [];
  const seenMonsters: MSnap[] = [];
  for (const p of snap.pl) {
    if (p.role === "m") continue;
    const isMe = p.id === snap.you;
    const e = rs.ents.get(p.id);
    const ex = isMe ? rs.me.x : e ? e.x : p.x;
    const ef = isMe ? rs.me.f : e ? e.f : p.f;
    if (ex < vx0 - 30 || ex > vx1 + 30) continue;
    if (p.st === "dead") continue;
    const hidden = isMe ? rs.me.hidden : !!p.hid;
    if (hidden) {
      if (isMe) {
        const y = gy(ef);
        R(c, "#e8e8ff", ex - 2, y - 22, 1, 1);
        R(c, "#e8e8ff", ex + 1, y - 22, 1, 1);
      }
      continue;
    }
    const ent = isMe ? { x: ex, f: ef, d: rs.me.d, mv: rs.me.mv, anim: rs.me.anim } : e || { x: p.x, f: p.f, d: p.d, mv: p.mv, anim: 0 };
    const fl = isMe ? rs.me.fl : p.fl;
    const icon = p.em ? String(CAT_BY_ID[p.em]?.d?.icon ?? "") : "";
    const bd = String(CAT_BY_ID[p.bd]?.d?.icon ?? "");
    const down = isMe ? rs.me.down || p.st === "down" : p.st === "down";
    drawList.push({
      y: 0,
      fn: () =>
        person(c, ent.x, gy(ent.f), ent.d, ent.anim, p.ch, p.sk, {
          down, fl: !!fl, name: isMe ? undefined : p.name, badge: bd ? bd + "" : "", run: !!p.run, em: icon, alpha: p.st === "down" ? 0.95 : 1,
        }),
    });
    if (down) {
      drawList.push({ y: 1, fn: () => {
        const yy = gy(ent.f) - 14;
        R(c, "#300", ent.x - 8, yy, 16, 2);
        R(c, "#e33", ent.x - 8, yy, Math.max(1, (16 * p.bleed) / 45), 2);
        if (p.rev > 0) {
          R(c, "#030", ent.x - 8, yy - 3, 16, 2);
          R(c, "#4f4", ent.x - 8, yy - 3, 16 * p.rev, 2);
        }
      } });
    }
    if (fl && p.st === "alive") {
      const fx = CAT_BY_ID[p.fx]?.d || CAT_BY_ID.classic.d!;
      const dir = ent.d >= 0 ? 1 : -1;
      lights.push({ x: ent.x + dir * 6, y: gy(ent.f) - 14, r: Number(fx.range), a: 1, col: String(fx.col), cone: { ang: Number(fx.ang), w: dir } });
    }
    if (isMe && !isCam) lights.push({ x: ent.x, y: gy(ent.f) - 12, r: 30, a: 0.8 });
    else if (p.st === "alive") lights.push({ x: ent.x, y: gy(ent.f) - 12, r: 18, a: 0.35 });
  }
  for (const m of snap.mo) {
    if (m.s === "sleep" || m.s === "gone") continue;
    if (m.ctrl && m.ctrl === snap.you && !rs.isMon) continue;
    const e = rs.ents.get(m.id);
    const mine = m.ctrl === snap.you;
    const ex = mine ? rs.me.x : e ? e.x : m.x;
    const ef = mine ? rs.me.f : e ? e.f : m.f;
    if (ex < vx0 - 40 || ex > vx1 + 40) continue;
    seenMonsters.push(m);
    const mm = mine ? { ...m, d: rs.me.d } : { ...m, d: e ? e.d : m.d };
    drawList.push({ y: 2, fn: () => monster(c, mm, ex, gy(ef), e ? e.anim : 0, t, mine) });
  }
  drawList.sort((a, b) => a.y - b.y).forEach((q) => q.fn());

  // подсказка взаимодействия
  if (rs.near && !isCam) {
    const y = gy(rs.near.f) - 42 + Math.sin(t * 5) * 1.5;
    txt(c, "▼", rs.near.x, y, "#ffe08a", 8);
  }
  // погода (в мировых координатах не нужна)
  c.restore();

  // ---- тьма ----
  const tod = snap.tod;
  const base = Math.min(0.97, 0.52 + 0.45 * tod);
  lc.globalCompositeOperation = "source-over";
  lc.clearRect(0, 0, W, H);
  lc.fillStyle = `rgba(2,3,10,${isCam ? 0.6 : base})`;
  lc.fillRect(0, 0, W, H);
  lc.globalCompositeOperation = "destination-out";
  // лунный свет на улицах
  for (const z of map.zones) {
    if (INDOOR.has(z.kind) || z.kind === "platform") continue;
    const y = gy(z.f) - camY;
    lc.fillStyle = `rgba(0,0,0,${0.2 * (1 - tod * 0.4)})`;
    lc.fillRect(z.x0 - camX, y - FH + 6, z.x1 - z.x0, FH);
  }
  const mons = rs.isMon;
  if (mons && !isCam) {
    const g = lc.createRadialGradient(rs.me.x - camX, gy(rs.me.f) - 12 - camY, 4, rs.me.x - camX, gy(rs.me.f) - 12 - camY, 110);
    g.addColorStop(0, "rgba(0,0,0,0.75)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    lc.fillStyle = g;
    lc.fillRect(rs.me.x - camX - 110, gy(rs.me.f) - 12 - camY - 110, 220, 220);
    for (const p of snap.pl) {
      if (p.role === "s" && p.st !== "dead" && p.rv) {
        const px = (rs.ents.get(p.id)?.x ?? p.x) - camX;
        const py = gy(p.f) - 12 - camY;
        const g2 = lc.createRadialGradient(px, py, 2, px, py, 36);
        g2.addColorStop(0, "rgba(0,0,0,0.9)");
        g2.addColorStop(1, "rgba(0,0,0,0)");
        lc.fillStyle = g2;
        lc.fillRect(px - 36, py - 36, 72, 72);
      }
    }
  }
  for (const L of lights) {
    const lx = L.x - camX;
    const ly = L.y - camY;
    if (lx < -L.r || lx > W + L.r || ly < -L.r || ly > H + L.r) continue;
    const g = lc.createRadialGradient(lx, ly, 1, lx, ly, L.r);
    g.addColorStop(0, `rgba(0,0,0,${L.a})`);
    g.addColorStop(0.6, `rgba(0,0,0,${L.a * 0.45})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    lc.fillStyle = g;
    if (L.cone) {
      lc.save();
      lc.beginPath();
      lc.moveTo(lx, ly);
      if (L.cone.ang >= 3) lc.arc(lx, ly, L.r, 0, 7);
      else {
        const a0 = L.cone.w > 0 ? 0 : Math.PI;
        lc.arc(lx, ly, L.r, a0 - L.cone.ang, a0 + L.cone.ang);
      }
      lc.closePath();
      lc.fill();
      lc.restore();
      // небольшое подсвечивание вокруг
      const g3 = lc.createRadialGradient(lx, ly, 1, lx, ly, 20);
      g3.addColorStop(0, "rgba(0,0,0,0.5)");
      g3.addColorStop(1, "rgba(0,0,0,0)");
      lc.fillStyle = g3;
      lc.fillRect(lx - 20, ly - 20, 40, 40);
    } else {
      lc.fillRect(lx - L.r, ly - L.r, L.r * 2, L.r * 2);
    }
  }
  lc.globalCompositeOperation = "source-over";
  c.drawImage(lc.canvas, 0, 0);

  // цветной свет поверх
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const L of lights) {
    if (!L.col) continue;
    const lx = L.x - camX;
    const ly = L.y - camY;
    if (lx < -L.r || lx > W + L.r || ly < -L.r || ly > H + L.r) continue;
    const g = c.createRadialGradient(lx, ly, 1, lx, ly, L.r * (L.cone ? 0.7 : 0.9));
    g.addColorStop(0, `rgba(${L.col},${L.cone ? 0.16 : 0.12 * L.a})`);
    g.addColorStop(1, `rgba(${L.col},0)`);
    c.fillStyle = g;
    if (L.cone && L.cone.ang < 3) {
      c.beginPath();
      c.moveTo(lx, ly);
      const a0 = L.cone.w > 0 ? 0 : Math.PI;
      c.arc(lx, ly, L.r, a0 - L.cone.ang, a0 + L.cone.ang);
      c.fill();
    } else c.fillRect(lx - L.r, ly - L.r, L.r * 2, L.r * 2);
  }
  c.restore();

  // глаза монстров светятся в темноте
  for (const m of seenMonsters) {
    if (m.k === "teke" || m.k === "hanako" || m.dg) continue;
    const e = rs.ents.get(m.id);
    const ex = (m.ctrl === snap.you ? rs.me.x : e ? e.x : m.x) - camX;
    const ey = gy(m.ctrl === snap.you ? rs.me.f : e ? e.f : m.f) - camY;
    const hh = m.k === "hachishaku" ? 58 : m.k === "entity" ? 56 : 25;
    c.fillStyle = m.k === "entity" ? "#ff3030" : "#ffffff";
    c.globalAlpha = 0.5 + Math.sin(t * 4 + ex) * 0.2;
    c.fillRect(Math.round(ex - 3), Math.round(ey - hh), 2, 2);
    c.fillRect(Math.round(ex + 2), Math.round(ey - hh), 2, 2);
    c.globalAlpha = 1;
  }

  if (isCam) return;

  // ---- погода (только на улице) ----
  const cxw = camX + W / 2;
  const cfl = Math.round(-(camY + H * 0.72) / FH);
  const zHere = map.zones.find((z) => z.f === cfl && cxw >= z.x0 && cxw < z.x1);
  const sheltered = th === "metro" || !zHere || INDOOR.has(zHere.kind) || zHere.kind === "platform";
  const w = sheltered ? "clear" : snap.weather;
  if (w === "rain" || w === "storm") {
    c.fillStyle = "rgba(160,180,220,0.35)";
    const n = w === "storm" ? 90 : 55;
    for (let i = 0; i < n; i++) {
      const rx = (hash(i) * (W + 60) + t * 40 * (w === "storm" ? 2 : 1)) % (W + 60) - 30;
      const ry = (hash(i + 99) * H + t * 260) % H;
      c.fillRect(Math.round(W - rx), Math.round(ry), 1, 5);
    }
  } else if (w === "snow") {
    c.fillStyle = "rgba(230,240,255,0.7)";
    for (let i = 0; i < 50; i++) {
      const sx = (hash(i) * W + Math.sin(t + i) * 8) % W;
      const sy = (hash(i + 7) * H + t * 22) % H;
      c.fillRect(Math.round(sx), Math.round(sy), 1, 1);
    }
  } else if (w === "fog") {
    for (let i = 0; i < 4; i++) {
      const fx = ((t * (4 + i * 2) + i * 140) % (W + 200)) - 100;
      const g = c.createLinearGradient(fx - 100, 0, fx + 100, 0);
      g.addColorStop(0, "rgba(140,150,170,0)");
      g.addColorStop(0.5, "rgba(140,150,170,0.10)");
      g.addColorStop(1, "rgba(140,150,170,0)");
      c.fillStyle = g;
      c.fillRect(fx - 100, H * (0.35 + i * 0.12), 200, 40);
    }
  }
  // вспышка молнии
  if (rs.flash > 0 || snap.fx.some((f) => f.n === "flash")) {
    c.fillStyle = `rgba(220,230,255,${0.35 * Math.max(rs.flash, 0.6)})`;
    c.fillRect(0, 0, W, H);
  }
  // виньетка + страх
  const vg = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, `rgba(0,0,0,${0.55 + rs.fear * 0.3})`);
  c.fillStyle = vg;
  c.fillRect(0, 0, W, H);
  if (rs.fear > 0.25) {
    c.fillStyle = `rgba(120,0,10,${(rs.fear - 0.25) * 0.28 * (0.6 + 0.4 * Math.sin(t * (4 + rs.fear * 6)))})`;
    c.fillRect(0, 0, W, H);
  }
  if (flickering && Math.sin(t * 50) > 0.7) {
    c.fillStyle = "rgba(0,0,0,0.5)";
    c.fillRect(0, 0, W, H);
  }
}
