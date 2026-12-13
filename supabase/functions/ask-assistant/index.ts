// Supabase Edge Function: ask-assistant  (Trợ lý AI dùng Google Gemini)
// Khóa API chỉ nằm trong Secrets của Supabase (GEMINI_API_KEY), không có trong mã web.
// Triển khai:  supabase functions deploy ask-assistant
// Hàm yêu cầu người dùng đã đăng nhập (verify_jwt mặc định = bật).
// Tùy chọn: đặt secret GEMINI_MODEL để đổi model (mặc định gemini-2.5-flash).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown) {
  // Luôn trả HTTP 200 để trang đọc được thông báo lỗi cụ thể
  return new Response(JSON.stringify(body), { headers: { ...CORS, "content-type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const key =
      Deno.env.get("GEMINI_API_KEY") ||
      Deno.env.get("GEMINI API KEY") ||
      Deno.env.get("GOOGLE_API_KEY") ||
      "";
    if (!key) return json({ error: "Chưa cấu hình secret GEMINI_API_KEY trên Supabase." });

    const { messages, context, system } = await req.json();
    if (!Array.isArray(messages) || !messages.length) return json({ error: "Thiếu câu hỏi." });

    // Gemini yêu cầu lượt đầu là 'user' và các lượt xen kẽ user/model
    const contents: { role: string; parts: { text: string }[] }[] = [];
    for (const m of messages.slice(-10)) {
      const role = m && m.role === "assistant" ? "model" : "user";
      const text = String((m && m.content) || "").slice(0, 4000);
      if (!text) continue;
      const last = contents[contents.length - 1];
      if (last && last.role === role) last.parts[0].text += "\n" + text;
      else contents.push({ role, parts: [{ text }] });
    }
    while (contents.length && contents[0].role !== "user") contents.shift();
    if (!contents.length) return json({ error: "Thiếu câu hỏi." });

    const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
    const sys = String(system || "").slice(0, 3000) + "\n\nDỮ LIỆU:\n" + String(context || "").slice(0, 400000);

    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents,
          generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
        }),
      },
    );
    const j = await r.json();
    if (!r.ok) return json({ error: (j && j.error && j.error.message) || "Lỗi gọi Gemini (" + r.status + ")" });
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const reply = parts.map((p: { text?: string }) => p.text || "").join("").trim();
    if (!reply) return json({ error: "Gemini không trả về nội dung (có thể bị chặn bởi bộ lọc an toàn)." });
    return json({ reply });
  } catch (e) {
    return json({ error: String((e as Error).message || e) });
  }
});
