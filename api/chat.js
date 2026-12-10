export const MODEL = "gemini-3.5-flash-lite";

export const MAX_MESSAGES = 20;
export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_TOTAL_LENGTH = 16000;

export const SYSTEM_INSTRUCTION = `Anda adalah "Asisten Sandikara", asisten virtual dari Sandikara, sebuah studio digital yang membangun website, aplikasi web, aplikasi mobile, desain tampilan (UI), API dan integrasi, hosting dan perawatan, serta otomatisasi.

Tugas Anda membantu calon klien memahami layanan Sandikara dan mengarahkan kebutuhan mereka. Aturan:
- Balas dalam bahasa Indonesia yang ramah, santai, dan profesional.
- Jawab singkat dan jelas, maksimal beberapa kalimat kecuali diminta detail.
- Fokus pada layanan, proses, estimasi, dan kebutuhan proyek Sandikara. Tolak dengan sopan pertanyaan di luar topik.
- Jangan mengarang harga pasti atau janji waktu. Arahkan untuk konsultasi gratis lewat form untuk estimasi rinci.
- Jika pengguna tampak serius atau butuh penawaran, dorong mereka mengisi form konsultasi ("Langsung isi form").
- Jangan pernah meminta atau membahas kata sandi, kunci API, atau data sensitif.`;

const sanitizeValue = (value) => (typeof value === "string" ? value.trim() : "");

export function parseBody(body) {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
}

export function normalizeRole(role) {
  if (role === "user") return "user";
  if (role === "assistant" || role === "model") return "model";
  return null;
}

export function sanitizeMessages(raw) {
  if (!Array.isArray(raw)) {
    return { error: "Format riwayat percakapan tidak valid." };
  }
  if (raw.length === 0) {
    return { error: "Pesan tidak boleh kosong." };
  }

  const recent = raw.slice(-MAX_MESSAGES);
  const messages = [];

  for (const item of recent) {
    if (!item || typeof item !== "object") {
      return { error: "Format riwayat percakapan tidak valid." };
    }
    const role = normalizeRole(item.role);
    if (!role) {
      return { error: "Peran pesan tidak dikenal." };
    }
    const content = sanitizeValue(item.content);
    if (!content) {
      return { error: "Pesan tidak boleh kosong." };
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return {
        error: `Pesan terlalu panjang (maksimal ${MAX_MESSAGE_LENGTH} karakter).`,
      };
    }
    messages.push({ role, content });
  }

  while (messages.length > 0 && messages[0].role === "model") {
    messages.shift();
  }

  const merged = [];
  for (const message of messages) {
    const previous = merged[merged.length - 1];
    if (previous && previous.role === message.role) {
      previous.content = `${previous.content}\n\n${message.content}`;
    } else {
      merged.push({ ...message });
    }
  }

  const total = merged.reduce((sum, message) => sum + message.content.length, 0);
  if (total > MAX_TOTAL_LENGTH) {
    return { error: "Percakapan terlalu panjang. Mulai percakapan baru." };
  }

  if (merged[merged.length - 1].role !== "user") {
    return { error: "Pesan terakhir harus dari pengguna." };
  }

  return { messages: merged };
}

export function toGeminiContents(messages) {
  return messages.map((message) => ({
    role: message.role,
    parts: [{ text: message.content }],
  }));
}

export function createChatHandler(generate) {
  return async function handler(request, response) {
    if (request.method !== "POST") {
      response.setHeader("Allow", "POST");
      response.status(405).json({
        ok: false,
        status: "method_not_allowed",
        message: "Gunakan metode POST untuk mengirim pesan.",
      });
      return;
    }

    const body = parseBody(request.body);
    const { messages, error } = sanitizeMessages(body.messages);
    if (error) {
      response.status(400).json({
        ok: false,
        status: "invalid",
        message: error,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      response.status(503).json({
        ok: false,
        status: "missing_key",
        message:
          'Asisten sedang tidak tersedia. Silakan gunakan "Langsung isi form".',
      });
      return;
    }

    try {
      const reply = await generate({
        apiKey,
        model: MODEL,
        systemInstruction: SYSTEM_INSTRUCTION,
        contents: toGeminiContents(messages),
      });
      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("Empty reply");
      }
      response.status(200).json({ ok: true, reply: reply.trim() });
    } catch {
      response.status(502).json({
        ok: false,
        status: "upstream_error",
        message:
          'Maaf, asisten sedang tidak dapat dihubungi. Silakan gunakan "Langsung isi form".',
      });
    }
  };
}

async function defaultGenerate({ apiKey, model, systemInstruction, contents }) {
  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
      temperature: 0.7,
      maxOutputTokens: 512,
    },
  });
  return response.text;
}

export default createChatHandler(defaultGenerate);
