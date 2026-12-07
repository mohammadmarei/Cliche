// Seeds Firestore with the sample catalogue. Run: npm run seed
// Signs in as the admin (creating the account the first time), because the
// security rules only let admins write the catalogue.
import { initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { collection, doc, getDocs, getFirestore, terminate, writeBatch } from "firebase/firestore";

const DELETE = {};
import { ARTISANS, CATEGORIES, MATERIALS, PATTERNS, PRODUCTS, RECYCLE_POINTS } from "../src/lib/seed-data";

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const auth = getAuth(app);
const db = getFirestore(app);

const email = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "").split(",")[0]?.trim();
const password = process.env.ADMIN_PASSWORD;

async function signInAdmin() {
  if (!email || !password) throw new Error("Set NEXT_PUBLIC_ADMIN_EMAILS and ADMIN_PASSWORD in .env.local");
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch {
    await createUserWithEmailAndPassword(auth, email, password);
    console.log(`Created admin account ${email}`);
  }
}

async function main() {
  await signInAdmin();
  // Replace the old catalogue, then write in batches (Firestore max 500 ops per batch)
  const ops: [string, string, object][] = [];
  const put = (col: string, items: { id: string }[]) => items.forEach(({ id, ...data }) => ops.push([col, id, data]));
  for (const col of ["products", "categories"]) {
    const old = await getDocs(collection(db, col));
    for (const d of old.docs) ops.push([col, d.id, DELETE]);
  }
  put("patterns", PATTERNS);
  put("materials", MATERIALS);
  put("artisans", ARTISANS);
  put("categories", CATEGORIES);
  put("products", PRODUCTS.map((p) => ({ ...p, createdAt: Date.now() - (1000 - p.createdAt) * 60_000 })));
  put("recyclePoints", RECYCLE_POINTS);
  ops.push(["users", auth.currentUser!.uid, { name: "Cliché Admin", email, points: 0 }]);

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const [col, id, data] of ops.slice(i, i + 400)) {
      if (data === DELETE) batch.delete(doc(db, col, id));
      else batch.set(doc(db, col, id), data, { merge: col === "users" });
    }
    await batch.commit();
  }
  console.log(`Seeded ${PRODUCTS.length} products, ${PATTERNS.length} patterns, ${MATERIALS.length} materials, ${RECYCLE_POINTS.length} recycle points.`);
  await terminate(db);
  process.exit(0);
}

main().catch((e) => {
  console.error(e.code ?? "", e.message);
  if (e.code === "auth/operation-not-allowed" || e.code === "auth/configuration-not-found")
    console.error("→ Enable Email/Password sign-in: Firebase console → Authentication → Sign-in method.");
  process.exit(1);
});
