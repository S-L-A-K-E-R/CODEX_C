import { lerp, mix } from "./color.ts";
import { type Region, randomSequence, routePoints } from "./region.ts";
import type { Biome } from "../data/chapterMaps.ts";
import { decorate } from "./landmarks.ts";

// Grass shadow, sunlit ground, deep water, exposed rock, dark and light foliage.
export type Palette = readonly [number, number, number, number, number, number];
const palettes: Record<Biome, Palette> = {
  meadow: [0x63814d, 0xc0c567, 0x214764, 0x865637, 0x1d4b37, 0x75a448],
  village: [0x738450, 0xd7b86c, 0x2d586d, 0x815437, 0x224f40, 0x9dab48],
  hedge: [0x426b4c, 0x9bbb5d, 0x235166, 0x745339, 0x133f37, 0x609041],
  river: [0x4a7751, 0xc2c86e, 0x1b436b, 0x80523f, 0x1c4939, 0x6da347],
  island: [0x5a9c74, 0xc7d56d, 0x09587b, 0x965e41, 0x185040, 0x73ae45],
  library: [0x8e865b, 0xdbc88d, 0x405679, 0x7e5146, 0x5b3939, 0xcf7040],
  mountain: [0x687d8a, 0xe3ede5, 0x223963, 0x695a59, 0x203d49, 0x467363],
  orchard: [0x799346, 0xe0c969, 0x245871, 0x8f6143, 0x31542b, 0x91b039],
  market: [0x988054, 0xe8c574, 0x2a5a6c, 0x91543e, 0x603837, 0xe28b40],
  cave: [0x3f4358, 0x81758e, 0x242e50, 0x463546, 0x25445d, 0x51c4ce],
  factory: [0x6a6956, 0xb4966d, 0x263e53, 0x59423d, 0x343b37, 0x858646],
  desert: [0xc9844f, 0xf5d58a, 0x176781, 0x9d5037, 0x335844, 0x789641],
  harbor: [0x55836b, 0xc4bf79, 0x13476b, 0x88513a, 0x194446, 0x64a061],
  temple: [0x6a8e7c, 0xccc987, 0x254669, 0x785255, 0x824154, 0xf59a91],
  fortress: [0x655f58, 0xb79761, 0x313044, 0x573f3e, 0x2a3a39, 0x925141],
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));
// Interpolate seeded noise at several scales. The same seed gives the same
// coastline, slopes and tree clusters on every visit, independent of progress.
function field(
  width: number,
  height: number,
  size: number,
  random: () => number,
) {
  const stride = Math.ceil(width / size) + 1;
  const samples = Float32Array.from(
    { length: stride * (Math.ceil(height / size) + 1) },
    random,
  );
  return (x: number, y: number) => {
    const u = x / size,
      v = y / size,
      i = Math.floor(u),
      j = Math.floor(v),
      k = i + j * stride;
    return lerp(
      lerp(samples[k], samples[k + 1], u - i),
      lerp(samples[k + stride], samples[k + stride + 1], u - i),
      v - j,
    );
  };
}

export function paintRegion(ctx: CanvasRenderingContext2D, world: Region) {
  const { width: w, height: h, seed, biome } = world;
  const palette = palettes[biome];
  const [ground, light, sea, rock] = palette;
  const random = randomSequence(seed);
  const broad = field(w, h, 47, random),
    hills = field(w, h, 18, random),
    detail = field(w, h, 6, random);
  const count = w * h;
  const shore = new Float32Array(count);
  const elevation = new Uint8Array(count);
  const mist = new Float32Array(count);
  const forest = new Float32Array(count);
  const paths = new Uint8Array(count);
  const portrait = h > w;
  const phase = seed % 13,
    center = 150 + (seed % 169);
  const marine = biome === "island" || biome === "harbor";
  const rocky =
    biome === "mountain" || biome === "cave" || biome === "fortress";
  const winding = biome === "river";
  const pixels = ctx.createImageData(w, h);
  const rgba = pixels.data;

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const u = portrait ? y : x,
        v = portrait ? 256 - x : y;
      const large = broad(x, y),
        mid = hills(x, y),
        small = detail(x, y);
      const rough = (mid - 0.5) * 16 + (small - 0.5) * 7 + random() * 1.7;
      // A soft, ragged parchment margin surrounds the explored region.
      const bend = Math.sin(u / 48 + phase) * 10 + Math.cos(u / 81 + phase) * 6;
      const border =
        1 -
        Math.pow(Math.abs(u - 240) / 226, 3) -
        Math.pow(Math.abs(v - 128 - bend) / 105, 3);
      const edge = border * 43 + rough + (large - 0.5) * 32;
      mist[i] = clamp((10 - edge) / 18);
      let channel =
        Math.abs(
          u -
            center -
            30 * Math.sin(v / 41 + phase) -
            14 * Math.cos(v / 18 + phase),
        ) - (rocky ? 4 : 8);
      if (winding)
        channel =
          Math.abs(v - 128 - 39 * Math.sin(u / 56) - 16 * Math.cos(u / 18)) -
          11;
      if (marine)
        channel =
          Math.abs(Math.sin(u / 48 + Math.sin(v / 66) * 0.7)) * 48 -
          (biome === "island" ? 16 : 9);
      if (biome === "desert") channel = Math.hypot(u - 170, v - 140) - 17;
      if (biome === "orchard" || biome === "hedge")
        channel = Math.hypot(u - center, (v - 112) * 1.5) - 38;
      if (biome === "fortress")
        channel = Math.max(Math.abs(u - 300) * 0.47, Math.abs(v - 130)) - 32;
      const coast = edge - (marine ? 24 : 12);
      const land = Math.min(coast, channel + rough * 0.5);
      shore[i] = land;
      const ridge = large * 0.52 + mid * 0.35 + small * 0.13;
      elevation[i] =
        land > 0
          ? 1 +
            Math.floor(
              clamp((ridge - 0.32) * 2) * clamp(land / 12) * (rocky ? 5 : 3),
            )
          : 0;
      forest[i] = mid * 0.55 + large * 0.45;
    }

  // Put each stop on a small patch of solid ground even at a river bend.
  for (const p of world.markers)
    for (let y = p.y - 18; y <= p.y + 18; y++)
      for (let x = p.x - 18; x <= p.x + 18; x++) {
        const i = y * w + x;
        const radius = 14 - Math.hypot(x - p.x, y - p.y) + detail(x, y) * 3;
        if (radius > 0) {
          shore[i] = Math.max(shore[i], radius);
          elevation[i] = Math.max(elevation[i], 1);
          mist[i] = 0;
        }
      }

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const grain = random(),
        level = elevation[i],
        land = shore[i];
      let color;
      if (level === 0) {
        const shallows = clamp(1 + land / 15);
        color = mix(
          sea,
          marine ? 0x56cabb : 0x5d9c9b,
          0.48 * shallows + detail(x, y) * 0.12,
        );
        if (land > -1.15 && grain > 0.24) color = mix(color, 0xd4e7c9, 0.56);
        if (grain < 0.012) color = mix(color, 0xdefff6, 0.34);
      } else {
        const cover = clamp(
          (1 - forest[i]) * 0.66 + detail(x, y) * 0.36 + grain * 0.1,
        );
        color = mix(ground, light, Math.round(cover * 7) / 7);
        if (land < 2) color = mix(color, 0xf2ce8b, 0.65);
        // A sunlit rim and a short south-facing wall give each terrace relief.
        if (elevation[i + w] < level || elevation[i + 1] < level)
          color = mix(color, 0xffedb5, 0.28);
        if (level > 1 && biome === "mountain")
          color = mix(color, 0xf3ffff, level * 0.12);
      }
      for (let d = 1; d <= 4; d++) {
        if (
          y < d ||
          elevation[i - d * w] <= level ||
          d > 1 + (elevation[i - d * w] - level) * (rocky ? 2 : 1)
        )
          continue;
        color = mix(
          rock,
          0x281e31,
          0.05 * d + 0.16 * detail(x, y) + 0.12 * ((x >> 1) % 2),
        );
        break;
      }
      if (mist[i] > 0) {
        const parchment = mix(
          0xba8e61,
          0xf9dfaa,
          0.48 + broad(x, y) * 0.37 + grain * 0.11,
        );
        color = mix(color, parchment, mist[i]);
      }
      const noise = (grain - 0.5) * 9;
      rgba[i * 4] = (color >> 16) + noise;
      rgba[i * 4 + 1] = ((color >> 8) & 255) + noise;
      rgba[i * 4 + 2] = (color & 255) + noise;
      rgba[i * 4 + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);

  // Stamp stepped paths at native resolution. Side trails are narrower, with
  // spaced pavers. Water crossings use planks and dark timber rails.
  for (const [index, trail] of world.trails.entries()) {
    const points = routePoints(trail, seed + index);
    const radius = trail.side ? 1 : 3;
    for (const layer of ["edge", "dirt", "stones"]) {
      points.forEach(({ x, y }, step) => {
        const i = y * w + x;
        const bridge = shore[i] < 1.4;
        paths[i] = 1;
        if (layer === "edge") {
          const r = radius + 1;
          ctx.fillStyle = bridge
            ? "#49322b"
            : trail.side
              ? "#76543690"
              : "#7e512fb0";
          ctx.fillRect(x - r, y - r, 2 * r + 1, 2 * r + 1);
        } else if (layer === "dirt") {
          ctx.fillStyle = bridge
            ? "#ae7143"
            : trail.side
              ? "#cea261"
              : "#d6a165";
          ctx.fillRect(x - radius, y - radius, 2 * radius + 1, 2 * radius + 1);
        } else if (bridge) {
          if (step % 6) return;
          const before = points[Math.max(0, step - 4)],
            after = points[Math.min(points.length - 1, step + 4)];
          const horizontal =
            Math.abs(after.x - before.x) > Math.abs(after.y - before.y);
          ctx.fillStyle = "#543226";
          ctx.fillRect(
            x - (horizontal ? 0 : radius + 1),
            y - (horizontal ? radius + 1 : 0),
            horizontal ? 1 : radius * 2 + 3,
            horizontal ? radius * 2 + 3 : 1,
          );
          ctx.fillStyle = "#efb775";
          ctx.fillRect(
            x - (horizontal ? -1 : radius),
            y - (horizontal ? radius : -1),
            horizontal ? 1 : radius * 2 + 1,
            horizontal ? radius * 2 + 1 : 1,
          );
        } else if (step % (trail.side ? 11 : 5) === 0) {
          ctx.fillStyle = trail.side
            ? "#fff1c1"
            : random() < 0.5
              ? "#efbc7d"
              : "#bf8753";
          ctx.fillRect(
            x - 1,
            y - (trail.side ? 0 : Math.floor(random() * 4) - 1),
            2,
            trail.side ? 2 : 1,
          );
        }
      });
    }
  }
  decorate(ctx, world, palette, random, { shore, forest, paths, mist });
}
