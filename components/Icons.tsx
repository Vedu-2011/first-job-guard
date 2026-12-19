import type { Verdict } from "@/lib/schema";

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Mark = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <rect x="4" y="9" width="56" height="51" rx="15" fill="#15130F" />
    <rect x="23" y="2" width="18" height="13" rx="5" fill="#15130F" />
    <rect x="27" y="6" width="10" height="4" rx="2" fill="#FFD43B" />
    <path d="M19 36l9 9 17-18" fill="none" stroke="#FFD43B" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Camera = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>);
export const Calendar = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>);
export const Home = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M3 11 12 4l9 7v9H3z" /></svg>);
export const Receipt = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></svg>);
export const Pin = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>);
export const Dots = () => (<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>);
export const Plus = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>);
export const Upload = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>);
export const Copy = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>);
export const Message = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>);
export const Mail = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>);
export const Share = () => (<svg viewBox="0 0 24 24" {...line} aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" /></svg>);

export function VerdictIcon({ v }: { v: Verdict }) {
  if (v === "ok") return (<svg viewBox="0 0 24 24" {...line} strokeWidth={3} aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>);
  if (v === "may_break") return (<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 1 21h22L12 2zm-1 7h2v6h-2V9zm0 8h2v2h-2v-2z" /></svg>);
  return (<svg viewBox="0 0 24 24" {...line} strokeWidth={2.6} aria-hidden="true"><path d="M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7V14" /><circle cx="12" cy="18" r="0.6" fill="currentColor" /></svg>);
}
