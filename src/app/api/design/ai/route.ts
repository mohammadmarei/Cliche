// AI design studio: the customer describes a design in their own words and the model
// makes an original print for it. With GEMINI_API_KEY, a Gemini image model paints a real
// picture; its background is cut away so the print sits on the fabric, and it is wrapped in
// an SVG so the rest of the studio works unchanged. If that fails, Gemini draws a vector SVG.
// Otherwise Claude draws the SVG when ANTHROPIC_API_KEY is set; without a key (or if every
// call fails) a local generator makes a design from the same description.
import sharp from "sharp";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { isDark, offlineArt, sanitizeSvg } from "@/lib/design-art";

const Input = z.object({
  prompt: z.string().trim().min(2).max(400),
  text: z.string().trim().max(28).optional().default(""),
  style: z.string().max(30).optional().default(""),
  garment: z.enum(["tee", "hoodie", "tote", "cap"]),
  fabric: z.string().regex(/^#[0-9a-f]{6}$/i),
  locale: z.string().max(5).optional().default("en"),
});

const Output = z.object({
  title: z.string().describe("short catchy name for the design, in the customer's language"),
  svg: z.string().describe("the complete <svg> document"),
});

const SYSTEM = `You are the senior graphic designer of Cliché, a contemporary streetwear & gift brand. Customers describe the print they want; you draw it as one original, high-quality SVG that will be printed on a garment.

Quality bar — this must look like a graphic a real streetwear brand would sell, never like clip-art or an icon:
- Build a real composition: a clear focal subject, depth in 3–4 layers (background shape such as a circle, arch or badge → mid-ground → detailed foreground), and a deliberate frame (circular badge, arch, rounded square or free die-cut silhouette).
- Use plenty of detail: typically 40–120 elements. Draw recognisable, accurate silhouettes with real proportions (for a city: its actual landmark skyline — e.g. for Jerusalem the Dome of the Rock's golden dome on its octagonal base, the old city walls with crenellations, cypress and olive trees, stone houses with arched windows; for animals: correct anatomy).
- When the customer asks for something "real", "realistic" or a "photo", render a rich realistic vector illustration: linear/radial gradients for light and shade, highlights, fine line details, layered hills or sky — never a crude icon.
- Harmonious palette of 3–6 colours with strong contrast against the fabric colour (light artwork on dark fabric, dark artwork on light fabric). Gradients are welcome.
- Typography (only if text is given): bold, well-placed, part of the composition (on a banner, ribbon or arc), never overlapping the subject awkwardly.

Technical rules for the SVG:
- Root: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">, transparent background (no full-size background rect).
- Vector only: path, circle, ellipse, rect, polygon, polyline, line, g, defs, linearGradient, radialGradient, clipPath, text. No <image>, no external references, no <script>, no <foreignObject>, no CSS @import, no filters.
- Keep the artwork centred inside the 400×400 box with ~16px margin.
- Text: render exactly as given, font-family="Arial Black, Segoe UI, Tahoma, sans-serif"; Arabic text must stay in correct letter order (use direction="rtl" for Arabic).
- Keep the file under 40 KB; use short path data with integer coordinates.

Content rules:
- Create original art. Do not reproduce logos, brand marks, or copyrighted/trademarked characters; if asked, make an original design inspired by the general idea instead.
- No national flags unless the customer explicitly asks for them; landmarks and cities the customer names are fine.
- The title is short (2–4 words), in the customer's language (locale given).`;

function fallback(d: z.infer<typeof Input>, reason?: string) {
  const seed = Math.floor(Math.random() * 1e9);
  return Response.json({ ai: false, reason, title: d.text || d.prompt.slice(0, 24), svg: offlineArt({ prompt: `${d.prompt} ${d.style}`, text: d.text, fabric: d.fabric, seed }) });
}

const userMessage = (d: z.infer<typeof Input>) => `Customer's description: ${d.prompt}
Style preference: ${d.style || "designer's choice"}
Text to include: ${d.text ? `"${d.text}"` : "(none)"}
Garment: ${d.garment}; fabric colour ${d.fabric} (${isDark(d.fabric) ? "dark" : "light"})
Locale: ${d.locale}`;

// ---------- Gemini image model: a real painted / photographic print ----------

const KEY = [255, 0, 255]; // chroma background the model is asked to paint, cut away afterwards

const imagePrompt = (d: z.infer<typeof Input>) => `Create artwork to be printed on the ${d.garment === "tote" ? "side of a tote bag" : d.garment === "cap" ? "front of a cap" : `${d.garment === "hoodie" ? "back of a hoodie" : "front of a T-shirt"}`} of a contemporary clothing brand.

What the customer asked for (may be in any language): ${d.prompt}
Style: ${d.style || "the designer's choice — make it look premium, like a real streetwear graphic"}
${d.text ? `Include this text exactly, spelled correctly, letters in the right order: "${d.text}"` : "Do not add any text, letters, words or watermarks."}
The fabric is ${isDark(d.fabric) ? "dark" : "light"} (${d.fabric}), so the artwork must stand out clearly against it.

Composition rules:
- One single centred graphic, square format, filling about 85% of the canvas, with clean edges (like a die-cut sticker or a print transfer).
- Everything around the graphic is a perfectly flat, uniform solid magenta background (#FF00FF), with no shadow, gradient, texture, frame or ground.
- Never use magenta or pink inside the artwork itself.
- Original artwork only: no logos, brands or copyrighted characters.

Also reply with one short line: a catchy 2–4 word name for the design in the language of locale "${d.locale}".`;

/** Remove the flat background that touches the edges (flood fill from the border), with soft edges. */
async function cutOut(png: Buffer) {
  const { data, info } = await sharp(png).resize(720, 720, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = (i: number) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  // Background colour: median of the border pixels (the model's "magenta" is never exact).
  const border: number[][] = [];
  for (let x = 0; x < w; x += 4) border.push(px(x), px((h - 1) * w + x));
  for (let y = 0; y < h; y += 4) border.push(px(y * w), px(y * w + w - 1));
  const med = (k: number) => border.map((c) => c[k]).sort((a, b) => a - b)[border.length >> 1];
  const bg = [med(0), med(1), med(2)];
  const isKeyish = Math.hypot(bg[0] - KEY[0], bg[1] - KEY[1], bg[2] - KEY[2]) < 160;
  const dist = (i: number) => { const c = px(i); return Math.hypot(c[0] - bg[0], c[1] - bg[1], c[2] - bg[2]); };
  const HARD = 70, SOFT = 140;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (seen[i]) continue;
    seen[i] = 1;
    const dd = dist(i);
    if (dd >= SOFT) continue;
    data[i * 4 + 3] = dd <= HARD ? 0 : Math.round(((dd - HARD) / (SOFT - HARD)) * 255);
    if (isKeyish && dd > HARD) {
      // remove the magenta fringe on soft edges
      const g = data[i * 4 + 1];
      data[i * 4] = Math.min(data[i * 4], g + 40);
      data[i * 4 + 2] = Math.min(data[i * 4 + 2], g + 40);
    }
    const x = i % w, y = (i / w) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  // Crop to the artwork and keep the file small enough to live inside an order document.
  const img = sharp(data, { raw: { width: w, height: h, channels: 4 } });
  const trimmed = await img.png().toBuffer().then((b) => sharp(b).trim({ threshold: 1 }).toBuffer()).catch(() => img.png().toBuffer());
  return sharp(trimmed).resize(480, 480, { fit: "inside" }).webp({ quality: 74, alphaQuality: 80 }).toBuffer({ resolveWithObject: true });
}

// The free tier has no image quota: after a quota error, skip images for a while instead of
// paying the round-trip on every request.
let imagesOffUntil = 0;

async function geminiImage(d: z.infer<typeof Input>) {
  if (Date.now() < imagesOffUntil) return null;
  const models = [process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image", "gemini-2.5-flash-image"];
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 1500));
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: imagePrompt(d) }] }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: "1:1" } },
        }),
        signal: AbortSignal.timeout(90_000),
      }).catch(() => null);
      if (!res) continue;
      if (res.status === 429) {
        const msg = await res.text();
        if (/limit: 0|free_tier/i.test(msg)) { imagesOffUntil = Date.now() + 10 * 60_000; return null; }
        continue;
      }
      if ([500, 503].includes(res.status)) continue;
      if (!res.ok) break; // model not available: try the next one
      const json = await res.json();
      const parts: { text?: string; inlineData?: { data: string } }[] = json?.candidates?.[0]?.content?.parts ?? [];
      const b64 = parts.find((p) => p.inlineData?.data)?.inlineData?.data;
      if (!b64) break;
      const name = parts.map((p) => p.text ?? "").join(" ").split("\n").map((l) => l.replace(/[*#"“”_]/g, "").replace(/^[^:]{0,20}:\s*/, "").trim()).find((l) => l && l.length <= 40);
      const { data, info } = await cutOut(Buffer.from(b64, "base64"));
      // Fit the picture into the same 400×400 box the vector designs use.
      const k = 360 / Math.max(info.width, info.height);
      const iw = Math.round(info.width * k), ih = Math.round(info.height * k);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 400"><image x="${(400 - iw) / 2}" y="${(400 - ih) / 2}" width="${iw}" height="${ih}" href="data:image/webp;base64,${data.toString("base64")}"/></svg>`;
      return { title: name || d.text || d.prompt.slice(0, 24), svg, model };
    }
  }
  return null;
}

type Vector = { title: string; svg: string; model: string };
const sleep = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

/** Gemini draws the SVG: the first of these models that answers with a usable design. */
async function geminiVector(d: z.infer<typeof Input>, models: string[]): Promise<Vector | null> {
  for (const model of models) {
    const res = await callGemini(model, d).catch(() => null);
    if (!res?.ok) { console.warn(`[design] ${model}: ${res ? res.status : "no answer"}`); continue; }
    const json = await res.json().catch(() => null);
    const raw = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    const out = Output.safeParse((() => { try { return JSON.parse(raw); } catch { return null; } })());
    const svg = out.success && sanitizeSvg(out.data.svg);
    if (out.success && svg) return { title: out.data.title, svg, model };
    console.warn(`[design] ${model}: no usable design`);
  }
  return null;
}

// Everything starts at once and the best result that is ready in time wins: a real picture, then
// the bigger vector model (often 30 s or more, or too busy), then the fast one (about 10 s).
const VECTOR_WAIT_MS = 14_000; // how long a finished fast design waits for the bigger model

async function gemini(d: z.infer<typeof Input>) {
  const big = geminiVector(d, [process.env.GEMINI_MODEL || "gemini-3.5-flash"]);
  const fast = geminiVector(d, ["gemini-3.5-flash-lite", "gemini-3-flash-preview"]);
  const vector = (async () => (await Promise.race([big, sleep(VECTOR_WAIT_MS)])) ?? (await Promise.race([fast, big.then((v) => v ?? fast)])) ?? big)();

  const img = await Promise.race([geminiImage(d).catch(() => null), sleep(DEADLINE_MS - 2000)]);
  if (img) return Response.json({ ai: true, provider: "gemini-image", title: img.title, svg: img.svg });
  const v = await vector;
  return v ? Response.json({ ai: true, provider: "gemini", ...v }) : fallback(d, "gemini_error");
}

function callGemini(model: string, d: z.infer<typeof Input>) {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: userMessage(d) }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: { title: { type: "STRING" }, svg: { type: "STRING" } },
          required: ["title", "svg"],
        },
        ...(model.includes("lite") ? {} : { thinkingConfig: { thinkingLevel: "low" } }),
      },
    }),
    signal: AbortSignal.timeout(DEADLINE_MS),
  });
}

// The host cuts a function off after ~26 s (a bare 502). Answer before that: if the model
// is still working at the deadline, the local generator's design is returned instead.
const DEADLINE_MS = Number(process.env.AI_DEADLINE_MS) || 24_000;

export async function POST(req: Request) {
  const parsed = Input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "bad_input" }, { status: 400 });
  const d = parsed.data;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Response>((resolve) => {
    timer = setTimeout(() => resolve(fallback(d, "timeout")), DEADLINE_MS);
  });
  try {
    return await Promise.race([generate(d), late]);
  } finally {
    clearTimeout(timer);
  }
}

async function generate(d: z.infer<typeof Input>): Promise<Response> {
  if (process.env.GEMINI_API_KEY) {
    try {
      return await gemini(d);
    } catch {
      return fallback(d, "gemini_error");
    }
  }
  if (!process.env.ANTHROPIC_API_KEY) return fallback(d, "no_key");

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Output) },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: userMessage(d),
        },
      ],
    });

    const out = response.parsed_output;
    const svg = out && sanitizeSvg(out.svg);
    if (response.stop_reason === "refusal" || !out || !svg) return fallback(d, "no_design");
    return Response.json({ ai: true, title: out.title, svg });
  } catch (err) {
    if (err instanceof Anthropic.APIError) return fallback(d, `api_${err.status}`);
    return fallback(d, "unknown");
  }
}

export async function GET() {
  return Response.json({ ai: !!(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY) });
}
