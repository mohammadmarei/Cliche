// Try-on filter: real store pieces (cut out of their product photos) drawn on the person, following
// their shoulders (tops) or head (caps). Body tracking is Google's MediaPipe pose model, loaded from
// a CDN and run inside the browser: neither the camera picture nor an uploaded photo leaves the device.
// Same drawing maths as the app (mobile/src/tryon/page.ts); keep the two in step.

/** A cut-out piece and where its anchor points sit in the image (fractions of width and height). */
export type TryPiece = {
  id: string; // product id; the cut-out is public/tryon/<id>.webp
  kind: "top" | "cap";
  /** top: the wearer's shoulder joints (image-left, image-right). cap: the two ends of the band. */
  l: [number, number];
  r: [number, number];
  hip?: number;
};

export const TRY_PIECES: TryPiece[] = [
  { id: "39f91d1173c000d8940f6a4eff2086c1", kind: "top", l: [0.1847, 0.2071], r: [0.8623, 0.2071], hip: 0.9372 },
  { id: "d41a7a9678da7dd089453153e611b35a", kind: "top", l: [0.2169, 0.2556], r: [0.7586, 0.2556], hip: 0.9288 },
  { id: "dd47491790a15b9bda531dbf0d44cd85", kind: "top", l: [0.1992, 0.1546], r: [0.84, 0.1546], hip: 0.9076 },
  { id: "f18df93007a8c3b17fc2aa502bea5e00", kind: "top", l: [0.2224, 0.1521], r: [0.8063, 0.1521], hip: 0.9035 },
  { id: "c38bb3466740b8621b0d958425be8e07", kind: "cap", l: [0.03, 0.55], r: [0.85, 0.62] },
  { id: "07c56e636bb924a83403eeb312d5ca7b", kind: "cap", l: [0.08, 0.62], r: [0.97, 0.66] },
];
export const cutout = (id: string) => `/tryon/${id}.webp`;

const VISION = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

type Landmark = { x: number; y: number; visibility?: number };
type Result = { landmarks?: Landmark[][] };
type Pose = { detect(i: CanvasImageSource): Result; detectForVideo(v: HTMLVideoElement, t: number): Result; close(): void };
type Vision = {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
  PoseLandmarker: { createFromOptions(files: unknown, o: object): Promise<Pose> };
};
type Pt = { x: number; y: number; ok: boolean };
type Fit = { s: number; ox: number; oy: number; m: boolean; w: number; h: number };

/** loading: preparing · searching: running, nobody found · tracking: piece is on */
export type TryStatus = "loading" | "searching" | "tracking";
export type TryError = "camera" | "model" | "photo";

export class TryOn {
  private g: CanvasRenderingContext2D;
  private imgs = new Map<string, HTMLImageElement>();
  private piece = TRY_PIECES[0];
  private facing: "user" | "environment" = "user";
  private stream: MediaStream | null = null;
  private poses: Partial<Record<"VIDEO" | "IMAGE", Promise<Pose>>> = {};
  private photo: ImageBitmap | null = null;
  private pts: Pt[] | null = null;
  private lastT = -1;
  private raf = 0;
  private run = 0; // bumped on every start/stop, so a slow step of an old run is ignored
  private ro: ResizeObserver;

  constructor(
    private video: HTMLVideoElement,
    private canvas: HTMLCanvasElement,
    private onStatus: (s: TryStatus) => void,
  ) {
    this.g = canvas.getContext("2d")!;
    for (const p of TRY_PIECES) {
      const i = new Image();
      i.onload = () => this.photo && this.drawPhoto();
      i.src = cutout(p.id);
      this.imgs.set(p.id, i);
    }
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(canvas);
    this.size();
  }

  /** Live camera. Rejects with a TryError. */
  async camera() {
    const run = this.reset();
    this.onStatus("loading");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch {
      throw "camera" satisfies TryError;
    }
    if (run !== this.run) return stream.getTracks().forEach((t) => t.stop());
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play().catch(() => {});
    if (run !== this.run) return;
    let pose: Pose | null = null;
    this.loop(() => pose);
    const loaded = await this.model("VIDEO");
    if (run !== this.run) return;
    pose = loaded;
    this.onStatus("searching");
  }

  /** A photo from the visitor's device instead of the camera. Rejects with a TryError. */
  async still(file: Blob) {
    const run = this.reset();
    this.onStatus("loading");
    let photo: ImageBitmap;
    try {
      photo = await createImageBitmap(file);
    } catch {
      throw "photo" satisfies TryError;
    }
    if (run !== this.run) return photo.close();
    this.photo = photo;
    this.drawPhoto();
    const pose = await this.model("IMAGE");
    if (run !== this.run) return;
    const lm = pose.detect(photo).landmarks?.[0];
    // kept as fractions of the photo, so it can be redrawn at any size
    this.pts = lm ? lm.map((p) => ({ x: p.x, y: p.y, ok: (p.visibility ?? 1) > 0.5 })) : null;
    this.drawPhoto();
    this.onStatus(lm ? "tracking" : "searching");
  }

  wear(id: string) {
    this.piece = TRY_PIECES.find((p) => p.id === id) ?? this.piece;
    if (this.photo) this.drawPhoto();
  }

  flip() {
    this.facing = this.facing === "user" ? "environment" : "user";
    return this.camera();
  }

  /** The picture as shown, with the piece on (an uploaded photo at its own proportions). */
  snap(): Promise<Blob | null> {
    let out = this.canvas;
    if (this.photo) {
      const k = Math.min(1, 1600 / Math.max(this.photo.width, this.photo.height));
      out = document.createElement("canvas");
      out.width = Math.round(this.photo.width * k);
      out.height = Math.round(this.photo.height * k);
      this.paintPhoto(out.getContext("2d")!, { s: k, ox: 0, oy: 0, m: false, w: out.width, h: out.height });
    }
    return new Promise((ok) => out.toBlob(ok, "image/jpeg", 0.92));
  }

  stop() {
    this.reset();
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  destroy() {
    this.stop();
    this.ro.disconnect();
    for (const p of Object.values(this.poses)) p.then((x) => x.close()).catch(() => {});
    this.poses = {};
  }

  // ---- internals

  private reset() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.photo?.close();
    this.photo = null;
    this.pts = null;
    this.lastT = -1;
    return ++this.run;
  }

  private model(mode: "VIDEO" | "IMAGE") {
    const made = (this.poses[mode] ??= (async () => {
      const url = `${VISION}/vision_bundle.mjs`;
      const v = (await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ url)) as Vision;
      const files = await v.FilesetResolver.forVisionTasks(`${VISION}/wasm`);
      return v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: "CPU" }, runningMode: mode, numPoses: 1 });
    })());
    return made.catch((e) => {
      console.error("try-on model", e);
      delete this.poses[mode]; // so a retry loads it again
      throw "model" satisfies TryError;
    });
  }

  private size() {
    const d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(this.canvas.clientWidth * d), h = Math.round(this.canvas.clientHeight * d);
    if (!w || !h || (w === this.canvas.width && h === this.canvas.height)) return;
    this.canvas.width = w;
    this.canvas.height = h;
    if (this.photo) this.drawPhoto();
  }

  private loop(pose: () => Pose | null) {
    let seen = false;
    const v = this.video, c = this.canvas, g = this.g;
    const frame = () => {
      this.raf = requestAnimationFrame(frame);
      if (!v.videoWidth) return;
      const s = Math.max(c.width / v.videoWidth, c.height / v.videoHeight);
      const f: Fit = { s, ox: (c.width - v.videoWidth * s) / 2, oy: (c.height - v.videoHeight * s) / 2, m: this.facing === "user", w: c.width, h: c.height };
      const picture = () => {
        g.save();
        if (f.m) { g.translate(c.width, 0); g.scale(-1, 1); }
        g.drawImage(v, f.ox, f.oy, v.videoWidth * s, v.videoHeight * s);
        g.restore();
      };
      picture();
      const p = pose();
      if (p && v.currentTime !== this.lastT) {
        this.lastT = v.currentTime;
        let lm: Landmark[] | undefined;
        try { lm = p.detectForVideo(v, performance.now()).landmarks?.[0]; } catch { return; }
        if (!!lm !== seen) { seen = !!lm; this.onStatus(seen ? "tracking" : "searching"); }
        const now = lm?.map((q) => {
          const x = f.ox + q.x * v.videoWidth * s;
          return { x: f.m ? c.width - x : x, y: f.oy + q.y * v.videoHeight * s, ok: (q.visibility ?? 1) > 0.5 };
        });
        // ease towards the new pose so the piece does not shake
        const old = this.pts;
        this.pts = !now ? null : old ? now.map((q, i) => ({ x: old[i].x + (q.x - old[i].x) * 0.55, y: old[i].y + (q.y - old[i].y) * 0.55, ok: q.ok })) : now;
      }
      if (this.pts) this.drawPiece(g, this.pts, picture);
    };
    frame();
  }

  private drawPhoto() {
    const c = this.canvas, p = this.photo!;
    const s = Math.min(c.width / p.width, c.height / p.height);
    this.g.clearRect(0, 0, c.width, c.height);
    this.paintPhoto(this.g, { s, ox: (c.width - p.width * s) / 2, oy: (c.height - p.height * s) / 2, m: false, w: p.width * s, h: p.height * s });
  }

  private paintPhoto(g: CanvasRenderingContext2D, f: Fit) {
    g.save();
    g.beginPath();
    g.rect(f.ox, f.oy, f.w, f.h);
    g.clip();
    const picture = () => g.drawImage(this.photo!, f.ox, f.oy, f.w, f.h);
    picture();
    if (this.pts) this.drawPiece(g, this.pts.map((q) => ({ x: f.ox + q.x * f.w, y: f.oy + q.y * f.h, ok: q.ok })), picture);
    g.restore();
  }

  private drawPiece(g: CanvasRenderingContext2D, pts: Pt[], picture: () => void) {
    const piece = this.piece, img = this.imgs.get(piece.id);
    if (!img?.complete || !img.naturalWidth) return;
    const W = img.naturalWidth, H = img.naturalHeight;
    let L: { x: number; y: number }, R: { x: number; y: number }, sy = 1;
    if (piece.kind === "top") {
      const [a, b] = [pts[11], pts[12]].sort((p, q) => p.x - q.x);
      if (!a.ok || !b.ok) return;
      [L, R] = [a, b];
      const hipL = pts[23], hipR = pts[24];
      if (piece.hip && hipL.ok && hipR.ok) {
        const torso = (hipL.y + hipR.y - (L.y + R.y)) / 2;
        const want = (piece.hip - (piece.l[1] + piece.r[1]) / 2) * H;
        const k = Math.hypot(R.x - L.x, R.y - L.y) / (Math.hypot(piece.r[0] - piece.l[0], piece.r[1] - piece.l[1]) * W);
        if (torso > 0) sy = Math.min(1.3, Math.max(0.8, torso / (want * k)));
      }
    } else {
      // the band sits a little above the ears, tilted with the head
      const [eL, eR] = [pts[7], pts[8]].sort((p, q) => p.x - q.x);
      if (!eL.ok && !eR.ok) return;
      const ex = eR.x - eL.x, ey = eR.y - eL.y, d = Math.hypot(ex, ey) || 1;
      const ux = ey / d, uy = -ex / d, mx = ex / d, my = ey / d; // "up" and "across" the head
      const lift = d * 0.85, grow = d * 0.2;
      L = { x: eL.x + ux * lift - mx * grow, y: eL.y + uy * lift - my * grow };
      R = { x: eR.x + ux * lift + mx * grow, y: eR.y + uy * lift + my * grow };
    }
    const ax = piece.l[0] * W, ay = piece.l[1] * H, bx = piece.r[0] * W, by = piece.r[1] * H;
    const k = Math.hypot(R.x - L.x, R.y - L.y) / Math.hypot(bx - ax, by - ay);
    g.save();
    g.translate(L.x, L.y);
    g.rotate(Math.atan2(R.y - L.y, R.x - L.x) - Math.atan2(by - ay, bx - ax));
    g.scale(k, k * sy);
    g.translate(-ax, -ay);
    g.drawImage(img, 0, 0);
    g.restore();
    if (piece.kind === "top") this.faceInFront(g, pts, picture);
  }

  /** Paint the face again over a top, so a collar or hood never covers the chin. */
  private faceInFront(g: CanvasRenderingContext2D, pts: Pt[], picture: () => void) {
    const nose = pts[0], [eL, eR] = [pts[7], pts[8]].sort((p, q) => p.x - q.x);
    if (!nose.ok) return;
    const d = Math.max(Math.hypot(eR.x - eL.x, eR.y - eL.y), Math.hypot(pts[11].x - pts[12].x, pts[11].y - pts[12].y) * 0.3);
    g.save();
    g.beginPath();
    g.ellipse(nose.x, nose.y, d * 0.52, d * 0.78, Math.atan2(eR.y - eL.y, eR.x - eL.x), 0, Math.PI * 2);
    g.clip();
    picture();
    g.restore();
  }
}
