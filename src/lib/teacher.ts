import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AnswerKey } from "../engine/compile";

interface TeacherState {
  keys: Record<string, AnswerKey>; // "id@vN"
  manual: Record<string, Record<string, number>>; // mã kiểm của link → { câu: điểm }
  addKey: (k: AnswerKey) => void;
  setManual: (check: string, qid: string, v: number | null) => void;
}
export const keyId = (id: string, v: number) => `${id}@v${v}`;

/** Điểm tay và file đáp án riêng chỉ lưu trong localStorage của máy người dạy. */
export const useTeacher = create<TeacherState>()(
  persist(
    (set) => ({
      keys: {}, manual: {},
      addKey: (k) => set((s) => ({ keys: { ...s.keys, [keyId(k.id, k.version)]: k } })),
      setManual: (check, qid, v) => set((s) => {
        const cur = { ...(s.manual[check] ?? {}) };
        if (v === null) delete cur[qid]; else cur[qid] = v;
        return { manual: { ...s.manual, [check]: cur } };
      }),
    }),
    { name: "bai-link-teacher" },
  ),
);
