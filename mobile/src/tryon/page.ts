// The try-on page that runs inside a WebView: the camera, Google's MediaPipe pose model (loaded
// from a CDN, so the first open needs internet) and a canvas that draws the chosen piece on the
// person, following their shoulders (tops) or head (caps) on every frame.
//
// Messages to the app (window.ReactNativeWebView.postMessage, JSON):
//   {type:"ready"} model loaded · {type:"track", on} a person is / is no longer found
//   {type:"photo", data} a JPEG data URL · {type:"error", message}
// Commands from the app (injectJavaScript): tryon.piece(id) · tryon.flip() · tryon.snap()

/** A cut-out piece and where its anchor points sit in the image (fractions of width and height). */
export type PagePiece = {
  id: string;
  kind: "top" | "cap";
  src: string; // data URL
  /** top: the wearer's shoulder joints as seen in the photo (image-left, image-right) and the hip line.
   *  cap: the two ends of the band, where it meets the temples. */
  l: [number, number];
  r: [number, number];
  hip?: number;
};

const VISION = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

export function tryOnHtml(pieces: PagePiece[], first: string) {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{position:fixed;inset:0;width:100%;height:100%}video{display:none}</style>
</head><body><video id="v" playsinline muted autoplay></video><canvas id="c"></canvas>
<script type="module">
const PIECES = ${JSON.stringify(pieces)};
const send = (m) => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m));
const v = document.getElementById("v"), c = document.getElementById("c"), g = c.getContext("2d");
const imgs = {};
for (const p of PIECES) { const i = new Image(); i.src = p.src; imgs[p.id] = i; }
let piece = PIECES.find((p) => p.id === ${JSON.stringify(first)}) || PIECES[0];
let facing = "user", stream = null, pose = null, smooth = null, seen = false, lastT = -1;

async function camera() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  v.srcObject = stream;
  await v.play();
}

function size() {
  const d = window.devicePixelRatio || 1;
  c.width = Math.round(innerWidth * d); c.height = Math.round(innerHeight * d);
}
addEventListener("resize", size); size();

// video pixel -> canvas pixel (cover fit, mirrored for the front camera)
function fit() {
  const s = Math.max(c.width / v.videoWidth, c.height / v.videoHeight);
  return { s, ox: (c.width - v.videoWidth * s) / 2, oy: (c.height - v.videoHeight * s) / 2, m: facing === "user" };
}
function toScreen(lm, f) {
  const x = f.ox + lm.x * v.videoWidth * f.s, y = f.oy + lm.y * v.videoHeight * f.s;
  return { x: f.m ? c.width - x : x, y, ok: (lm.visibility ?? 1) > 0.5 };
}

function drawPiece(pts) {
  const img = imgs[piece.id];
  if (!img || !img.complete || !img.naturalWidth) return;
  const W = img.naturalWidth, H = img.naturalHeight;
  let L, R, sy = 1;
  if (piece.kind === "top") {
    [L, R] = [pts[11], pts[12]].sort((a, b) => a.x - b.x);
    if (!L.ok || !R.ok) return;
    const hipL = pts[23], hipR = pts[24];
    if (piece.hip && hipL.ok && hipR.ok) {
      const torso = ((hipL.y + hipR.y) - (L.y + R.y)) / 2;
      const want = (piece.hip - (piece.l[1] + piece.r[1]) / 2) * H;
      const k = Math.hypot(R.x - L.x, R.y - L.y) / (Math.hypot(piece.r[0] - piece.l[0], piece.r[1] - piece.l[1]) * W);
      if (torso > 0) sy = Math.min(1.3, Math.max(0.8, torso / (want * k)));
    }
  } else {
    // the band sits a little above the ears, tilted with the head
    const [eL, eR] = [pts[7], pts[8]].sort((a, b) => a.x - b.x);
    if (!eL.ok && !eR.ok) return;
    const nose = pts[0];
    const ex = eR.x - eL.x, ey = eR.y - eL.y, d = Math.hypot(ex, ey) || 1;
    const ux = ey / d, uy = -ex / d; // "up" across the head
    const lift = d * 0.85, grow = d * 0.2;
    const mx = ex / d, my = ey / d;
    L = { x: eL.x + ux * lift - mx * grow, y: eL.y + uy * lift - my * grow };
    R = { x: eR.x + ux * lift + mx * grow, y: eR.y + uy * lift + my * grow };
    if (nose && nose.ok && uy > 0) return; // upside-down guess: skip the frame
  }
  const ax = piece.l[0] * W, ay = piece.l[1] * H, bx = piece.r[0] * W, by = piece.r[1] * H;
  const k = Math.hypot(R.x - L.x, R.y - L.y) / Math.hypot(bx - ax, by - ay);
  const rot = Math.atan2(R.y - L.y, R.x - L.x) - Math.atan2(by - ay, bx - ax);
  g.save();
  g.translate(L.x, L.y); g.rotate(rot); g.scale(k, k * sy); g.translate(-ax, -ay);
  g.drawImage(img, 0, 0);
  g.restore();
}

function frame() {
  requestAnimationFrame(frame);
  if (!v.videoWidth) return;
  const f = fit();
  g.save();
  if (f.m) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(v, f.ox, f.oy, v.videoWidth * f.s, v.videoHeight * f.s);
  g.restore();
  if (!pose || v.currentTime === lastT) { if (smooth) drawPiece(smooth); return; }
  lastT = v.currentTime;
  let r;
  try { r = pose.detectForVideo(v, performance.now()); } catch { return; }
  const lm = r.landmarks && r.landmarks[0];
  if (!lm) { if (seen) { seen = false; smooth = null; send({ type: "track", on: false }); } return; }
  if (!seen) { seen = true; send({ type: "track", on: true }); }
  const pts = lm.map((p) => toScreen(p, f));
  // ease towards the new pose so the piece does not shake
  smooth = smooth ? pts.map((p, i) => ({ x: smooth[i].x + (p.x - smooth[i].x) * 0.55, y: smooth[i].y + (p.y - smooth[i].y) * 0.55, ok: p.ok })) : pts;
  drawPiece(smooth);
}

window.tryon = {
  piece(id) { piece = PIECES.find((p) => p.id === id) || piece; },
  async flip() { facing = facing === "user" ? "environment" : "user"; smooth = null; try { await camera(); } catch (e) { send({ type: "error", message: String(e) }); } },
  snap() { send({ type: "photo", data: c.toDataURL("image/jpeg", 0.9) }); },
};

(async () => {
  try { await camera(); } catch (e) { send({ type: "error", message: "camera: " + e }); return; }
  requestAnimationFrame(frame);
  try {
    const { FilesetResolver, PoseLandmarker } = await import("${VISION}/vision_bundle.mjs");
    const files = await FilesetResolver.forVisionTasks("${VISION}/wasm");
    const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: "${MODEL}", delegate }, runningMode: "VIDEO", numPoses: 1 });
    // CPU: the GPU delegate inside an Android WebView can run without finding anyone
    pose = await make("CPU");
    send({ type: "ready" });
  } catch (e) { send({ type: "error", message: "model: " + e }); }
})();
</script></body></html>`;
}
