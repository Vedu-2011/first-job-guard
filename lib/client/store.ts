"use client";
// Device-only storage. Profile, shifts and the last paystub are saved in localStorage only. (A photo or a story does go to the AI reader: see /about#privacy.)
import { useMemo, useSyncExternalStore } from "react";
import { Profile, type ShiftInput, type PaystubInput } from "@/lib/schema";
import { MAYA_PROFILE, MAYA_SHIFTS, MAYA_PAYSTUB } from "@/lib/sample/maya";

const KEYS = { profile: "fjg.profile", shifts: "fjg.shifts", paystub: "fjg.paystub", sample: "fjg.sample" } as const;
type Key = keyof typeof KEYS;
const EVENT = "fjg-store";

const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: Key, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEYS[key]);
  } catch {
    return fallback;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: unknown = fallback;
  if (raw) {
    try {
      value = JSON.parse(raw);
    } catch {
      value = fallback;
    }
  }
  cache.set(key, { raw, value });
  return value as T;
}

function write(key: Key, value: unknown) {
  try {
    if (value === null || value === undefined) window.localStorage.removeItem(KEYS[key]);
    else window.localStorage.setItem(KEYS[key], JSON.stringify(value));
  } catch {
    /* storage full or blocked: the app still works for this visit */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const EMPTY: ShiftInput[] = [];

function useKey<T>(key: Key, fallback: T): T {
  return useSyncExternalStore(subscribe, () => read(key, fallback), () => fallback);
}

/** null until the person fills /start (or loads the sample). */
export function useProfile(): Profile | null {
  const raw = useKey<unknown>("profile", null);
  return useMemo(() => {
    const parsed = Profile.safeParse(raw);
    return parsed.success ? parsed.data : null;
  }, [raw]);
}
export const useShifts = () => useKey<ShiftInput[]>("shifts", EMPTY);
export const usePaystub = () => useKey<PaystubInput | null>("paystub", null);
export const useIsSample = () => useKey<boolean>("sample", false);
/** True once the client has read storage (false during server render). */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);

export const saveProfile = (p: Profile) => { write("profile", p); write("sample", false); };
export const saveShifts = (s: ShiftInput[]) => write("shifts", s);
export const savePaystub = (p: PaystubInput | null) => write("paystub", p);

export function addShift(s: ShiftInput) {
  const list = read<ShiftInput[]>("shifts", EMPTY);
  const id = s.id ?? `s-${list.length + 1}-${s.date}-${s.start.replace(":", "")}`;
  saveShifts([...list, { ...s, id }].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)));
}
export function removeShift(id: string) {
  saveShifts(read<ShiftInput[]>("shifts", EMPTY).filter((s) => s.id !== id));
}

/** True when this device holds something the person entered themselves. Shifts or a paystub added on top of Maya's week count too. */
export function hasOwnData() {
  const shifts = read<ShiftInput[]>("shifts", EMPTY), paystub = read<PaystubInput | null>("paystub", null);
  if (!read("sample", false)) return Boolean(read<unknown>("profile", null) || paystub || shifts.length);
  return shifts.some((s) => !s.sample) || Boolean(paystub && JSON.stringify(paystub) !== JSON.stringify(MAYA_PAYSTUB));
}
/** Every sample button uses this: asks before replacing what the person saved. False when they said no. */
export function loadSampleAsking(question: string): boolean {
  if (hasOwnData() && !window.confirm(question)) return false;
  loadSample();
  return true;
}

/** Loads Maya (made-up 15-year-old) so anyone can see the app work. */
export function loadSample() {
  write("profile", MAYA_PROFILE);
  write("shifts", MAYA_SHIFTS);
  write("paystub", MAYA_PAYSTUB);
  write("sample", true);
}
export function clearAll() {
  (Object.keys(KEYS) as Key[]).forEach((k) => write(k, null));
}
