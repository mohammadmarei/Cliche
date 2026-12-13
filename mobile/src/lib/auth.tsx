// Same accounts as the website: Firebase email/password, and a users/{uid} profile holding the points.
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut, updateProfile, type User } from "@firebase/auth";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "./firebase";

export type Profile = { name: string; email: string; points: number };

type AuthState = {
  user: User | null;
  profile: Profile | null;
  ready: boolean;
  isAdmin: boolean;
  /** Best display name: profile, then auth, then the email's local part. */
  name: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const ADMINS = (process.env.EXPO_PUBLIC_ADMIN_EMAILS ?? "").split(",").map((e: string) => e.trim().toLowerCase()).filter(Boolean);

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stopProfile: (() => void) | undefined;
    const stop = onAuthStateChanged(auth(), (u) => {
      setUser(u);
      setReady(true);
      stopProfile?.();
      setProfile(null);
      if (u) {
        stopProfile = onSnapshot(
          doc(db, "users", u.uid),
          (snap) => setProfile(snap.exists() ? (snap.data() as Profile) : null),
          () => setProfile(null),
        );
      }
    });
    return () => {
      stop();
      stopProfile?.();
    };
  }, []);

  const value: AuthState = {
    user,
    profile,
    ready,
    isAdmin: !!user?.email && ADMINS.includes(user.email.toLowerCase()),
    name: profile?.name || user?.displayName || user?.email?.split("@")[0] || "",
    signIn: async (email, password) => {
      await signInWithEmailAndPassword(auth(), email.trim(), password);
    },
    signUp: async (name, email, password) => {
      const cred = await createUserWithEmailAndPassword(auth(), email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await setDoc(doc(db, "users", cred.user.uid), { name: name.trim(), email: email.trim().toLowerCase(), points: 0, createdAt: Date.now() });
    },
    signOut: () => fbSignOut(auth()),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Firebase auth error code → website message key (account.*). */
export function authErrorKey(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (code.includes("email-already-in-use")) return "account.errInUse";
  if (code.includes("weak-password")) return "account.errWeak";
  if (code.includes("invalid-email")) return "account.errEmail";
  if (code.includes("too-many-requests")) return "account.errMany";
  if (code.includes("network")) return "account.errNetwork";
  return "account.error";
}
