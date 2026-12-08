// Seeds sample "Pass it on" giveaways and recycling pickups built from the real catalogue.
// Run: npm run seed:community   (re-running replaces the previous samples)
// Every sample doc carries `sample: true` so it can be found and removed later.
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDocs, getFirestore, query, terminate, updateDoc, where } from "firebase/firestore";
import { PRODUCTS } from "../src/lib/seed-data";

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const auth = getAuth(app);
const db = getFirestore(app);

const DAY = 864e5;
const now = Date.now();

// who gives / where
const PEOPLE = [
  { name: "لينا", city: { ar: "رام الله", en: "Ramallah", es: "Ramala" } },
  { name: "يوسف", city: { ar: "نابلس", en: "Nablus", es: "Nablus" } },
  { name: "سارة", city: { ar: "بيت لحم", en: "Bethlehem", es: "Belén" } },
  { name: "كريم", city: { ar: "بيرزيت", en: "Birzeit", es: "Birzeit" } },
  { name: "ميرا", city: { ar: "رام الله", en: "Ramallah", es: "Ramala" } },
  { name: "عمر", city: { ar: "الخليل", en: "Hebron", es: "Hebrón" } },
  { name: "رهف", city: { ar: "جنين", en: "Jenin", es: "Yenín" } },
  { name: "Lucía", city: { ar: "مدريد", en: "Madrid", es: "Madrid" } },
];

// listing notes per condition (ar/en/es)
const NOTES: Record<string, Record<string, string>> = {
  new: { ar: "انهدت لي ومقاسها مش مناسب، لسا بالتيكيت.", en: "A gift that didn't fit — tags still on.", es: "Un regalo que no me quedaba — aún con etiqueta." },
  likeNew: { ar: "لبستها مرتين بس، نظيفة ومكوية.", en: "Worn twice, clean and pressed.", es: "Usada dos veces, limpia y planchada." },
  good: { ar: "بحالة منيحة، التطريز سليم تمامًا.", en: "In good shape, the embroidery is intact.", es: "En buen estado, el bordado está intacto." },
  worn: { ar: "ملبوسة كتير بس لسا فيها عمر.", en: "Well loved, but plenty of life left.", es: "Muy usada, pero le queda vida." },
};

const pickCat = (cat: string, n: number) => PRODUCTS.filter((p) => p.category === cat && p.image).slice(0, n);

async function clearSamples(col: string) {
  const snap = await getDocs(query(collection(db, col), where("sample", "==", true)));
  for (const d of snap.docs) await deleteDoc(d.ref);
  return snap.size;
}

async function main() {
  const email = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set NEXT_PUBLIC_ADMIN_EMAILS and ADMIN_PASSWORD in .env.local");
  const { user } = await signInWithEmailAndPassword(auth, email, password);

  console.log("removed old samples:", await clearSamples("listings"), "listings,", await clearSamples("recycleRequests"), "pickups");

  // ---- Pass it on: 10 giveaways from apparel + accessories ----
  const pieces = [...pickCat("hoodies", 3), ...pickCat("tshirts", 3), ...pickCat("caps", 1), ...pickCat("kids", 1), ...pickCat("bags", 1), ...pickCat("kuffiyeh", 1)];
  const conds = ["likeNew", "good", "new", "worn", "good", "likeNew", "good", "new", "likeNew", "good"];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const who = PEOPLE[i % PEOPLE.length];
    const cond = conds[i % conds.length];
    const fit = p.sizes.filter((s) => ["S", "M", "L", "XL"].includes(s));
    const size = fit.length ? fit[(i * 3 + 1) % fit.length] : p.sizes[0] ?? "—";
    const ref = await addDoc(collection(db, "listings"), {
      userId: user.uid,
      userName: who.name,
      title: p.name.ar,
      titles: p.name,
      description: NOTES[cond].ar,
      descriptions: NOTES[cond],
      city: who.city.ar,
      cities: who.city,
      size: size === "One size" ? "—" : size,
      condition: cond,
      photo: p.image,
      productId: p.id,
      status: "pending",
      sample: true,
      createdAt: now - (i * 1.7 + 0.3) * DAY,
    });
    await updateDoc(doc(db, "listings", ref.id), { status: i === 3 || i === 7 ? "given" : "approved" });
  }
  console.log("listings:", pieces.length);

  // ---- Recycling pickups: what came back and how many points it earned ----
  const pickups = [
    { name: "لينا", city: "Ramallah", address: "Al-Irsal St.", items: 6, status: "collected", notes: "هوديين قدام وتيشيرتات" },
    { name: "يوسف", city: "Nablus", address: "Rafidia", items: 4, status: "collected", notes: "قطع مقطوعة وكوفية قديمة" },
    { name: "سارة", city: "Bethlehem", address: "Star St.", items: 9, status: "collected", notes: "ملابس أطفال وشنط" },
    { name: "كريم", city: "Birzeit", address: "Main campus", items: 3, status: "scheduled", notes: "طواقي وتيشيرت" },
    { name: "ميرا", city: "Ramallah", address: "Al-Tireh", items: 5, status: "pending", notes: "" },
    { name: "عمر", city: "Hebron", address: "Ein Sara St.", items: 7, status: "pending", notes: "كيس ملابس شتوية" },
  ];
  for (let i = 0; i < pickups.length; i++) {
    const x = pickups[i];
    await addDoc(collection(db, "recycleRequests"), {
      ...x,
      userId: null,
      phone: "+970 59 000 000" + i,
      date: "",
      points: x.items * 10,
      sample: true,
      createdAt: now - (i * 2.3 + 0.5) * DAY,
    });
  }
  console.log("pickups:", pickups.length);

  // remove the end-to-end test entries
  for (const col of ["listings", "recycleRequests"]) {
    const snap = await getDocs(collection(db, col));
    for (const d of snap.docs) {
      const v = d.data();
      if (String(v.title ?? "").includes("(تجربة)") || v.address === "Test street") {
        await deleteDoc(d.ref);
        console.log("removed test entry from", col);
      }
    }
  }
  await terminate(db);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
