/**
 * Gọi thẳng từ trình duyệt tới nhà cung cấp LLM (không có backend).
 * API key do người dùng tự nhập, chỉ lưu ở localStorage của máy này.
 */
export type ChatRole = "user" | "assistant";
export interface ChatMsg { role: ChatRole; content: string }

export interface StreamOpts {
  apiKey: string;
  model: string;
  system: string;
  messages: ChatMsg[];
  signal?: AbortSignal;
  maxTokens?: number;
  onDelta: (text: string) => void;
}

export interface Provider {
  id: "claude" | "gemini" | "openai";
  label: string;
  /** false: chưa hiện thực, hiện mờ trong giao diện. */
  enabled: boolean;
  keyUrl: string;
  keySteps: string[];
  keyPlaceholder: string;
  models: string[];
  defaultModel: string;
  stream: (o: StreamOpts) => Promise<void>;
}

export class ChatError extends Error {}

/** Đọc luồng SSE, gọi `onData` với phần sau "data:" của từng sự kiện. */
export async function readSse(body: ReadableStream<Uint8Array>, onData: (data: string) => void) {
  const reader = body.getReader(); const dec = new TextDecoder(); let buf = "";
  const flush = (line: string) => { const l = line.replace(/\r$/, ""); if (l.startsWith("data:")) { const d = l.slice(5).trim(); if (d && d !== "[DONE]") onData(d); } };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) { flush(buf.slice(0, i)); buf = buf.slice(i + 1); }
  }
  buf += dec.decode(); if (buf) flush(buf);
}

async function failure(res: Response, name: string): Promise<ChatError> {
  let detail = "";
  try { const j = await res.json(); detail = j?.error?.message ?? ""; } catch { /* không phải JSON */ }
  const hint =
    res.status === 401 || res.status === 403 ? `API key của ${name} không đúng hoặc chưa có quyền. Kiểm tra lại trong phần Cài đặt.`
    : res.status === 400 && /api key|api_key/i.test(detail) ? `API key của ${name} không hợp lệ.`
    : res.status === 404 ? "Không tìm thấy model này. Hãy chọn tên model khác trong Cài đặt."
    : res.status === 429 ? `${name} báo vượt giới hạn sử dụng (hoặc hết hạn mức). Thử lại sau một lúc.`
    : res.status >= 500 ? `${name} đang gặp sự cố (${res.status}). Thử lại sau.`
    : `${name} trả lỗi ${res.status}.`;
  return new ChatError(detail ? `${hint}\n${detail}` : hint);
}

async function post(url: string, headers: Record<string, string>, body: unknown, name: string, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ChatError(`Không kết nối được tới ${name}. Kiểm tra mạng, hoặc trình chặn quảng cáo/VPN đang chặn.`);
  }
  if (!res.ok) throw await failure(res, name);
  if (!res.body) throw new ChatError("Trình duyệt không hỗ trợ nhận dữ liệu dạng luồng.");
  return res.body;
}

export const claude: Provider = {
  id: "claude", label: "Claude (Anthropic)", enabled: true,
  keyUrl: "https://console.anthropic.com/settings/keys",
  keySteps: [
    "Đăng nhập (hoặc đăng ký) tại console.anthropic.com.",
    "Vào Settings → API keys, bấm Create Key và đặt tên tuỳ ý.",
    "Sao chép key (bắt đầu bằng sk-ant-…) — chỉ hiện một lần.",
    "Tài khoản cần có số dư (Billing → Buy credits) thì key mới gọi được.",
  ],
  keyPlaceholder: "sk-ant-...",
  models: ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"],
  defaultModel: "claude-sonnet-5-5",
  async stream({ apiKey, model, system, messages, signal, maxTokens, onDelta }) {
    const body = await post("https://api.anthropic.com/v1/messages", {
      "x-api-key": apiKey, "anthropic-version": "2023-06-01",
      // bắt buộc để Anthropic cho phép gọi từ trình duyệt
      "anthropic-dangerous-direct-browser-access": "true",
    }, { model, max_tokens: maxTokens ?? 2048, system, messages, stream: true }, "Claude", signal);
    await readSse(body, (d) => {
      let e: any; try { e = JSON.parse(d); } catch { return; }
      if (e.type === "content_block_delta" && e.delta?.type === "text_delta") onDelta(e.delta.text);
      else if (e.type === "error") throw new ChatError(`Claude: ${e.error?.message ?? "lỗi không rõ"}`);
    });
  },
};

export const gemini: Provider = {
  id: "gemini", label: "Gemini (Google)", enabled: true,
  keyUrl: "https://aistudio.google.com/apikey",
  keySteps: [
    "Đăng nhập tài khoản Google tại aistudio.google.com.",
    "Mở trang API keys, bấm Create API key (chọn hoặc tạo một project).",
    "Sao chép key (bắt đầu bằng AIza…).",
    "Có gói miễn phí với giới hạn số lượt/phút; dùng nhiều có thể cần bật thanh toán.",
  ],
  keyPlaceholder: "AIza...",
  models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.5-flash-lite"],
  defaultModel: "gemini-2.5-flash",
  async stream({ apiKey, model, system, messages, signal, maxTokens, onDelta }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const body = await post(url, { "x-goog-api-key": apiKey }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: maxTokens ?? 2048 },
    }, "Gemini", signal);
    await readSse(body, (d) => {
      let e: any; try { e = JSON.parse(d); } catch { return; }
      if (e.error) throw new ChatError(`Gemini: ${e.error.message ?? "lỗi không rõ"}`);
      if (e.promptFeedback?.blockReason) throw new ChatError("Gemini từ chối trả lời câu hỏi này (bộ lọc an toàn).");
      for (const p of e.candidates?.[0]?.content?.parts ?? []) if (typeof p.text === "string") onDelta(p.text);
    });
  },
};

/** Chưa hiện thực: giữ chỗ để thêm sau mà không đổi giao diện/kho lưu. */
export const openai: Provider = {
  id: "openai", label: "OpenAI (sắp có)", enabled: false,
  keyUrl: "https://platform.openai.com/api-keys",
  keySteps: ["Đăng nhập tại platform.openai.com.", "Vào API keys → Create new secret key.", "Sao chép key (bắt đầu bằng sk-…)."],
  keyPlaceholder: "sk-...",
  models: ["gpt-5"], defaultModel: "gpt-5",
  async stream() { throw new ChatError("OpenAI chưa được hỗ trợ."); },
};

export const PROVIDERS: Provider[] = [claude, gemini, openai];
export const getProvider = (id: string) => PROVIDERS.find((p) => p.id === id && p.enabled) ?? claude;
