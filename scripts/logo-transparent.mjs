// Removes the white background around the Cliché logo (flood fill from the edges) and trims it.
import sharp from "sharp";

const src = "public/brand/logo.png";
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const seen = new Uint8Array(W * H);
const isBg = (i) => data[i * 4] > 225 && data[i * 4 + 1] > 225 && data[i * 4 + 2] > 225;
const stack = [];
for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
while (stack.length) {
  const p = stack.pop();
  if (seen[p] || !isBg(p)) continue;
  seen[p] = 1;
  data[p * 4 + 3] = 0;
  const x = p % W, y = (p / W) | 0;
  if (x > 0) stack.push(p - 1);
  if (x < W - 1) stack.push(p + 1);
  if (y > 0) stack.push(p - W);
  if (y < H - 1) stack.push(p + W);
}
// soften the anti-aliased fringe next to removed pixels
for (let p = 0; p < W * H; p++) {
  if (seen[p]) continue;
  const r = data[p * 4], g = data[p * 4 + 1], b = data[p * 4 + 2];
  const light = Math.min(r, g, b);
  const x = p % W;
  const nearBg = (x > 0 && seen[p - 1]) || (x < W - 1 && seen[p + 1]) || seen[p - W] || seen[p + W];
  if (nearBg && light > 180) data[p * 4 + 3] = Math.round(255 * (1 - (light - 180) / 75));
}
const out = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).trim().png().toFile("public/brand/logo-t.png");
console.log(out.width, out.height);
