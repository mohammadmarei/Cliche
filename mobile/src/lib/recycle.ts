// Drop-off points (Firestore recyclePoints, public) and a small distance helper.
import { collection, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";
import type { RecyclePoint } from "@shared/types";
import { db } from "./firebase";

export type { RecyclePoint };

let cache: RecyclePoint[] | null = null;

export function useRecyclePoints() {
  const [points, setPoints] = useState<RecyclePoint[] | null>(cache);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (cache && tries === 0) return;
    let live = true;
    getDocs(collection(db, "recyclePoints"))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as RecyclePoint), id: d.id })).filter((p) => p.active !== false);
        // local points first (by distance from Ramallah), partners abroad last
        list.sort((a, b) => Math.hypot(a.lat - 31.9, a.lng - 35.2) - Math.hypot(b.lat - 31.9, b.lng - 35.2));
        cache = list;
        if (live) {
          setPoints(list);
          setFailed(false);
        }
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [tries]);
  return { points, failed, retry: () => setTries((n) => n + 1) };
}

/** Great-circle distance in km. */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
