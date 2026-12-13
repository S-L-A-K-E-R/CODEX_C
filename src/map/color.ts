export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function mix(a: number, b: number, t: number) {
  return (
    (lerp(a >> 16, b >> 16, t) << 16) |
    (lerp((a >> 8) & 255, (b >> 8) & 255, t) << 8) |
    lerp(a & 255, b & 255, t)
  );
}
