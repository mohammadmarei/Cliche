"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { auth, db, isAdminEmail } from "./firebase";

export type Profile = { name: string; email: string; points: number };

type AuthState = {
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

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
    isAdmin: isAdminEmail(user?.email),
    signIn: async (email, password) => {
      await signInWithEmailAndPassword(auth(), email, password);
    },
    signUp: async (name, email, password) => {
      const cred = await createUserWithEmailAndPassword(auth(), email, password);
      await updateProfile(cred.user, { displayName: name });
      await setDoc(doc(db, "users", cred.user.uid), { name, email, points: 0, createdAt: Date.now() });
    },
    signOut: () => fbSignOut(auth()),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
