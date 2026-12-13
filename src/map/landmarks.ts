import type { Region } from "./region.ts";
import type { Palette } from "./terrain.ts";
import { mix } from "./color.ts";

interface Ground {
  shore: Float32Array;
  forest: Float32Array;
  mist: Float32Array;
  paths: Uint8Array;
}

// Small original pixel sprites. All positions are in native map pixels. Draw
// north to south so the closest trees overlap the feet of more distant ones.
export function decorate(
  ctx: CanvasRenderingContext2D,
  region: Region,
  colors: Palette,
  random: () => number,
  ground: Ground,
) {
  const { width: w, height: h, biome } = region;
  const { shore, paths, forest, mist } = ground;
  const [, , sea, stone, bark, leaf] = colors;
  const snow = biome === "mountain",
    dry = biome === "desert",
    cave = biome === "cave";
  const town = [
    "market",
    "village",
    "library",
    "harbor",
    "factory",
    "temple",
    "fortress",
  ].includes(biome);
  const conifers =
    snow || ["fortress", "river", "hedge", "factory"].includes(biome);
  const occupied = paths.slice();
  function box(
    x: number,
    y: number,
    width: number,
    height: number,
    color: number,
  ) {
    ctx.fillStyle = "#" + color.toString(16).padStart(6, "0");
    ctx.fillRect(x, y, width, height);
  }
  function shadow(x: number, y: number, r: number) {
    ctx.fillStyle = "#171c294a";
    ctx.fillRect(x - r + 2, y - 2, 2 * r, 3);
    ctx.fillRect(x - r + 4, y - 3, 2 * r - 4, 5);
  }
  function clear(x: number, y: number, rx: number, ry: number) {
    for (let j = y - ry; j <= y + 2; j++)
      for (let i = x - rx; i <= x + rx; i++)
        if (occupied[j * w + i] || shore[j * w + i] < 1) return false;
    return true;
  }
  function reserve(x: number, y: number, r: number) {
    for (let j = y - r; j <= y + r; j++)
      occupied.fill(1, j * w + x - r, j * w + x + r + 1);
  }
  for (const p of region.markers) reserve(p.x, p.y, 13);

  function tree(x: number, y: number) {
    const tall = 5 + Math.floor(random() * 4);
    const dark = mix(bark, 0x141b27, random() * 0.35);
    const light = mix(leaf, 0xffdc74, random() * 0.23);
    const mid = mix(dark, light, 0.53);
    shadow(x, y, 4);
    box(x - 1, y - 4, 2, 4, 0x513a2a);
    if (cave) {
      for (let j = -1; j < 2; j++) {
        const height = j === 0 ? tall + 2 : tall - 2;
        box(x + j * 3 - 1, y - height, 3, height - 1, dark);
        box(x + j * 3 - 1, y - height, 2, height - 3, light);
        box(x + j * 3, y - height - 1, 1, 3, 0xb5fff7);
      }
    } else if (dry) {
      box(x - 1, y - tall - 2, 3, tall + 1, bark);
      box(x - 1, y - tall - 2, 1, tall, leaf);
      box(x - 3, y - 5, 6, 2, bark);
      box(x - 4, y - 7, 2, 4, bark);
      box(x + 3, y - 6, 2, 3, bark);
    } else if (conifers) {
      for (let j = 0; j < 3; j++) {
        const r = 4 - j,
          base = y - 2 - j * 3;
        box(x - r, base - 1, r * 2 + 1, 2, dark);
        box(x - r + 1, base - 3, r * 2 - 1, 3, mid);
        box(x - r + 1, base - 2, r, 2, snow ? 0xd4e7da : light);
        box(x, base - 4, 1, 3, light);
        if (snow) box(x - r + 2, base - 3, r, 1, 0xf2ffff);
      }
    } else {
      const r = tall > 6 ? 5 : 4;
      box(x - r + 2, y - 2 * r, 2 * r - 3, r * 2 - 1, dark);
      box(x - r, y - 2 * r + 2, 2 * r + 1, r * 2 - 5, dark);
      box(x - r + 1, y - 2 * r + 1, 2 * r - 2, r * 2 - 5, mid);
      box(x - r + 2, y - r - 1, r, 3, mid);
      box(x - r + 2, y - 2 * r, r, 3, light);
      box(x - r, y - 2 * r + 3, r - 1, 2, light);
      box(x, y - 2 * r + 3, 2, 1, light);
      if (biome === "orchard" || biome === "temple") {
        box(x - r + 1, y - r, 2, 2, biome === "orchard" ? 0xf45c32 : 0xffddbe);
        box(x + 1, y - r - 2, 2, 2, biome === "orchard" ? 0xfb9d38 : 0xffddbe);
      }
    }
  }

  function house(x: number, y: number) {
    const roof =
      biome === "library"
        ? 0x34657d
        : biome === "temple"
          ? 0x9d2936
          : random() > 0.5
            ? 0xaa4426
            : 0x9f542d;
    shadow(x, y, 10);
    box(x - 8, y - 10, 16, 10, 0x52342a);
    box(x - 7, y - 7, 11, 6, 0xe6c693);
    box(x + 4, y - 7, 3, 6, 0x926748);
    box(x - 3, y - 5, 3, 5, 0x553e33);
    box(x + 1, y - 5, 2, 2, 0x584946);
    box(x + 1, y - 5, 1, 1, 0xffed94);
    box(x + 4, y - 16, 3, 6, 0x70473a);
    for (let i = 0; i < 5; i++) {
      const r = 9 - i;
      box(x - r, y - 9 - i, 2 * r, 2, roof);
      box(x - r, y - 9 - i, r + 2, 1, mix(roof, 0xffc073, 0.4));
      if (biome === "market")
        for (let j = -r + 1; j < r; j += 4)
          box(x + j, y - 9 - i, 2, 1, 0xffdeb2);
    }
    box(x - 5, y - 14, 10, 1, 0xf3b068);
    if (biome === "temple") {
      box(x - 10, y - 10, 20, 2, 0x592d3d);
      box(x - 6, y - 16, 12, 2, 0x592d3d);
      box(x - 3, y - 18, 6, 2, 0xeec47c);
    }
  }
  function tower(x: number, y: number) {
    const shade = biome === "factory" ? 0x78483a : 0x52505b;
    shadow(x, y, 8);
    box(x - 6, y - 16, 12, 16, shade);
    box(x - 5, y - 16, 7, 15, mix(shade, 0xead8ae, 0.6));
    box(x - 2, y - 11, 2, 4, 0x302a34);
    box(x + 2, y - 11, 2, 4, 0x413744);
    box(x - 7, y - 17, 14, 4, shade);
    for (let i = 0; i < 4; i++) box(x - 7 + i * 4, y - 19, 2, 4, 0xb9ae9c);
    if (biome === "factory") {
      box(x + 2, y - 23, 5, 10, 0x653a2d);
      box(x + 2, y - 20, 5, 2, 0xd18d56);
    } else {
      box(x - 1, y - 26, 1, 9, 0x403039);
      box(x, y - 26, 7, 4, 0xd44227);
      box(x + 4, y - 25, 5, 2, 0xf7a237);
    }
  }
  function peak(x: number, y: number) {
    const height = 11 + Math.floor(10 * random());
    shadow(x, y, height);
    for (let i = 0; i < height; i++) {
      const r = height - i,
        tip = x - Math.floor(i / 4);
      const cap = i > height * 0.58 + random() * 2;
      box(tip - r, y - i, 2 * r, 1, cap ? 0xb7cdd5 : 0x586371);
      box(
        tip - r,
        y - i,
        r + Math.floor(random() * 3),
        1,
        cap ? 0xf8ffef : 0x95a3a6,
      );
      if (!cap) box(tip - r + 1, y - i, 2, 1, 0xb9bab2);
    }
  }
  // Broken glints on deep water and sparse stones, grass and wildflowers.
  for (let i = 0; i < 4500; i++) {
    const x = Math.floor(random() * (w - 8)) + 3,
      y = Math.floor(random() * (h - 6)) + 3,
      k = y * w + x;
    if (mist[k] > 0.05 || occupied[k]) continue;
    if (shore[k] < -3) {
      if (random() < 0.18)
        box(x, y, 2 + Math.floor(random() * 4), 1, mix(sea, 0xe9ffff, 0.26));
    } else if (shore[k] > 3) {
      if (random() < 0.12) {
        box(x, y, 3, 2, mix(stone, 0x2d2726, 0.35));
        box(x - 1, y - 1, 3, 2, mix(stone, 0xe9d9b8, 0.61));
      } else if (random() < 0.07 && !dry && !snow) {
        box(x, y, 1, 2, bark);
        box(x - 1, y - 1, 2, 1, random() < 0.5 ? 0xffefb5 : 0xffae51);
      } else {
        ctx.fillStyle = random() > 0.5 ? "#fff09433" : "#17291f1c";
        ctx.fillRect(x, y, random() > 0.8 ? 3 : 1, 1);
      }
    }
  }
  // Reserve village footprints first, before dense woodland fills in the gaps.
  const buildings: { x: number; y: number }[] = [];
  if (!dry && !snow && !cave) {
    for (let i = 0; i < 150 && buildings.length < (town ? 13 : 3); i++) {
      const x = 17 + Math.floor(random() * (w - 34)),
        y = 28 + Math.floor(random() * (h - 42));
      if (clear(x, y, 11, 19) && mist[y * w + x] === 0) {
        buildings.push({ x, y });
        reserve(x, y - 5, 13);
      }
    }
  }
  for (let y = 18; y < h - 12; y += 4)
    for (let x = 14; x < w - 14; x += 4) {
      const px = x + Math.floor(random() * 4),
        py = y + Math.floor(random() * 4),
        k = py * w + px;
      if (shore[k] < 3 || mist[k] > 0.04 || occupied[k]) continue;
      if (
        snow &&
        random() < 0.09 &&
        px > 20 &&
        py > 21 &&
        px < w - 21 &&
        clear(px, py, 13, 16)
      ) {
        peak(px, py);
        reserve(px, py, 11);
      } else if (
        random() < (forest[k] - 0.34) * (dry ? 0.5 : town ? 1 : 1.75) &&
        clear(px, py, 4, 10)
      ) {
        tree(px, py);
        reserve(px, py, 5);
      }
    }

  for (const [index, { x, y }] of buildings.entries()) {
    if (
      biome === "fortress" ||
      biome === "factory" ||
      (index % 4 === 0 && biome !== "market" && biome !== "temple")
    )
      tower(x, y);
    else house(x, y);
  }
}
