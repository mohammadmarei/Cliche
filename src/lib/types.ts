import type { MotifKey } from "./tatreez/motifs";

export type L10n = Record<string, string>; // { ar, en, es, ...future locales }

export type EcoTag = "recycled" | "organic" | "lowWater" | "handmade" | "local";

export type Material = { id: string; name: L10n; eco: boolean; color: string };

export type Artisan = { id: string; name: string; village: L10n; bio: L10n };

export type Category = { id: string; name: L10n; order: number };

export type Pattern = {
  id: string; // slug
  lat: number;
  lng: number;
  motifs: MotifKey[];
  palette: string[];
  name: L10n;
  meaning: L10n;
};

export type Product = {
  id: string;
  category: string; // Category.id
  price: number; // ILS
  compareAt?: number | null;
  color: string; // used for illustrated mockups when there is no photo
  threads: string[];
  image?: string | null; // main photo
  images?: string[]; // gallery
  sizes: string[];
  ecoTags: EcoTag[];
  featured: boolean;
  stock: number;
  name: L10n;
  description: L10n;
  story: L10n;
  patternId?: string;
  artisanId?: string;
  materials: { materialId: string; percent: number }[];
  createdAt: number;
};

export type RecyclePoint = {
  id: string;
  name: L10n;
  city: string;
  address: string;
  lat: number;
  lng: number;
  hours: string;
  active: boolean;
};
