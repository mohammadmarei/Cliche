// Firebase ships getReactNativePersistence only in its react-native build, which the
// TypeScript "types" export condition hides. Metro resolves the real function at runtime.
import type { Persistence } from "@firebase/auth";

declare module "@firebase/auth" {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
