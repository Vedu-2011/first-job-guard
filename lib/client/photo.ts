"use client";
import type { ReadResponse } from "@/lib/schema/read";

const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.85;

/** Shrinks a photo in the browser before upload (smaller, faster, and strips camera metadata). */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", JPEG_QUALITY));
  } catch {
    return file;
  }
}

/** Sends the photo to a reader route. The server passes it to the AI reader and saves nothing. */
export async function readPhoto<T>(endpoint: string, file: File): Promise<ReadResponse<T>> {
  if (!navigator.onLine) return { ok: false, error: "offline" };
  const body = new FormData();
  body.append("image", await shrink(file), "photo.jpg");
  try {
    const res = await fetch(endpoint, { method: "POST", body });
    const json = (await res.json()) as ReadResponse<T>;
    return json && typeof json === "object" && "ok" in json ? json : { ok: false, error: "server" };
  } catch {
    return { ok: false, error: navigator.onLine ? "server" : "offline" };
  }
}
