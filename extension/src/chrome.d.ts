/** The few Chrome extension APIs the popup uses (no @types/chrome dependency). */
declare namespace chrome {
  namespace tabs {
    interface Tab { id?: number; url?: string; title?: string }
    function query(q: { active: boolean; currentWindow: boolean }): Promise<Tab[]>;
    function create(p: { url: string }): Promise<Tab>;
  }
  namespace scripting {
    function executeScript<T>(p: { target: { tabId: number }; func: () => T }): Promise<{ result?: T }[]>;
  }
  namespace storage {
    const local: { get(key: string): Promise<Record<string, unknown>>; set(items: Record<string, unknown>): Promise<void> };
  }
}
/** Site address baked in at build time (the test build points it at a local server). */
declare const __SITE__: string;
