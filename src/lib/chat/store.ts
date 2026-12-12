import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Provider } from "./providers";

interface ChatSettings {
  provider: Provider["id"];
  keys: Partial<Record<Provider["id"], string>>;
  models: Partial<Record<Provider["id"], string>>;
  sendAnswers: boolean;
  setProvider: (p: Provider["id"]) => void;
  setKey: (p: Provider["id"], k: string) => void;
  setModel: (p: Provider["id"], m: string) => void;
  setSendAnswers: (v: boolean) => void;
}

/** API key nằm trong localStorage của trình duyệt này, không gửi đi đâu ngoài nhà cung cấp đã chọn. */
export const useChatSettings = create<ChatSettings>()(
  persist(
    (set) => ({
      provider: "claude", keys: {}, models: {}, sendAnswers: true,
      setProvider: (provider) => set({ provider }),
      setKey: (p, k) => set((s) => ({ keys: { ...s.keys, [p]: k.trim() } })),
      setModel: (p, m) => set((s) => ({ models: { ...s.models, [p]: m.trim() } })),
      setSendAnswers: (sendAnswers) => set({ sendAnswers }),
    }),
    { name: "bai-link-chat" },
  ),
);

const hkey = (id: string, v: number) => `chat:${id}:v${v}`;
export function loadHistory(id: string, v: number): { role: "user" | "assistant"; content: string }[] {
  try { const x = JSON.parse(localStorage.getItem(hkey(id, v)) ?? "[]"); return Array.isArray(x) ? x : []; } catch { return []; }
}
export function saveHistory(id: string, v: number, h: { role: string; content: string }[]) {
  try { if (h.length) localStorage.setItem(hkey(id, v), JSON.stringify(h.slice(-40))); else localStorage.removeItem(hkey(id, v)); } catch { /* đầy bộ nhớ */ }
}
