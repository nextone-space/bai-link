import { create } from "zustand";

/** Trạng thái hộp thoại Cài đặt AI dùng chung (người học, giáo viên). Không lưu. */
export const useAiDialog = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({
  open: false, show: () => set({ open: true }), hide: () => set({ open: false }),
}));
