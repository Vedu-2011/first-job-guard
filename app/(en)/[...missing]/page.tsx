import { notFound } from "next/navigation";

/** Any address with no page of its own: shows not-found.tsx inside this language's layout, with a 404 status. */
export default function Missing() {
  notFound();
}
