import "server-only";
// Server-side Firestore access. The server signs in with the store's admin account
// (NEXT_PUBLIC_ADMIN_EMAILS[0] + ADMIN_PASSWORD), so security rules can keep orders
// and points writable by the admin only — prices, discounts and stock are decided here, not in the browser.
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};

let ready: Promise<Firestore> | null = null;

export function serverDb(): Promise<Firestore> {
  if (!ready) {
    ready = (async () => {
      const app: FirebaseApp = getApps().find((a) => a.name === "server") ?? initializeApp(config, "server");
      const email = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "").split(",")[0]?.trim();
      const password = process.env.ADMIN_PASSWORD;
      if (!email || !password) throw new Error("Server needs NEXT_PUBLIC_ADMIN_EMAILS and ADMIN_PASSWORD");
      const auth = getAuth(app);
      if (!auth.currentUser) await signInWithEmailAndPassword(auth, email, password);
      return getFirestore(app);
    })().catch((e) => {
      ready = null; // retry on the next request
      throw e;
    });
  }
  return ready;
}

/** Resolve a Firebase ID token sent by the browser to its uid (null if missing/invalid). */
export async function uidFromToken(idToken: string | null | undefined): Promise<string | null> {
  if (!idToken) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${config.apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { users?: { localId: string }[] };
    return data.users?.[0]?.localId ?? null;
  } catch {
    return null;
  }
}
