// AI design studio: the customer describes a design in their own words and Claude
// draws an original, print-ready SVG for it. Without ANTHROPIC_API_KEY (or if the
// call fails) a local generator makes a design from the same description.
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

const SYSTEM = `You are the in-house graphic designer of Cliché, a contemporary clothing & gift brand. Customers describe the print they want; you draw it as a single original SVG that will be embroidered or printed on a garment.

Technical rules for the SVG:
- Root: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">, transparent background (no full-size background rect).
- Flat vector illustration only: paths, circles, rects, polygons, lines, gradients allowed. No <image>, no external references, no <script>, no <foreignObject>, no CSS @import.
- Keep the artwork centred and inside the 400×400 box with ~20px margin. At most 5 colours, all with strong contrast against the fabric colour given. Bold, clean shapes that read well when embroidered.
- Text only when the customer gives it: render it exactly as given, font-family="Arial Black, Segoe UI, Tahoma, sans-serif"; Arabic text must stay in correct letter order.
- Keep the file under 12 KB.

Content rules:
- Create original art. Do not reproduce logos, brand marks, or copyrighted/trademarked characters; if asked, make an original design inspired by the general idea instead.
- No national flags or country-specific symbols unless the customer explicitly asks for them.
- The title is in the customer's language (locale given).`;

function fallback(d: z.infer<typeof Input>, reason?: string) {
  const seed = Math.floor(Math.random() * 1e9);
  return Response.json({ ai: false, reason, title: d.text || d.prompt.slice(0, 24), svg: offlineArt({ prompt: `${d.prompt} ${d.style}`, text: d.text, fabric: d.fabric, seed }) });
}

export async function POST(req: Request) {
  const parsed = Input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "bad_input" }, { status: 400 });
  const d = parsed.data;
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
          content: `Customer's description: ${d.prompt}
Style preference: ${d.style || "designer's choice"}
Text to include: ${d.text ? `"${d.text}"` : "(none)"}
Garment: ${d.garment}; fabric colour ${d.fabric} (${isDark(d.fabric) ? "dark" : "light"})
Locale: ${d.locale}`,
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
  return Response.json({ ai: !!process.env.ANTHROPIC_API_KEY });
}
