// Same Firebase project as the website (cliche-hackathon-ps). Config comes from mobile/.env (EXPO_PUBLIC_*).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import { type Auth, getAuth, getReactNativePersistence, initializeAuth } from "@firebase/auth";
import { type Firestore, getFirestore, initializeFirestore } from "firebase/firestore";

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};

export const app = getApps().length ? getApp() : initializeApp(config);

let firestore: Firestore;
try {
  // Long polling copes with mobile networks and emulators better than WebChannel streaming.
  firestore = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
} catch {
  firestore = getFirestore(app);
}
export const db = firestore;

let authInstance: Auth | undefined;
export function auth(): Auth {
  if (!authInstance) {
    try {
      authInstance = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    } catch {
      authInstance = getAuth(app);
    }
  }
  return authInstance;
}

/** The website, which hosts the order and tracking APIs. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://clishe.netlify.app").replace(/\/$/, "");
