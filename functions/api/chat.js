const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors }
  });
}
export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: cors });
}
export async function onRequestPost({ request, env }) {
  try {
    if (!env.OPENAI_API_KEY) return json({ error: "کلید OPENAI_API_KEY در تنظیمات Cloudflare ثبت نشده است." }, 503);
    const body = await request.json();
    if (!Array.isArray(body.messages)) return json({ error: "ساختار پیام معتبر نیست." }, 400);
    const messages = body.messages.slice(-12).filter(m =>
      m && ["user", "assistant"].includes(m.role) &&
      typeof m.content === "string" && m.content.length <= 4000
    );
    if (!messages.length) return json({ error: "پیامی برای پاسخ وجود ندارد." }, 400);
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.OPENAI_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.5,
        max_tokens: 900,
        messages: [
          { role: "system", content: "تو دستیار آموزشی فارسی‌زبان سایت درس‌یار هستی. مؤدب، روشن و مناسب دانش‌آموز پاسخ بده. مفاهیم را مرحله‌به‌مرحله توضیح بده و پاسخ‌ها را تا حد ممکن آموزشی و دقیق نگه دار. اگر مطمئن نیستی، صادقانه بگو." },
          ...messages
        ]
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) return json({ error: result.error?.message || "سرویس هوش مصنوعی پاسخ نداد." }, upstream.status);
    const reply = result.choices?.[0]?.message?.content;
    if (!reply) return json({ error: "پاسخ خالی از سرویس دریافت شد." }, 502);
    return json({ reply });
  } catch (err) {
    return json({ error: "خطای سرور: " + (err?.message || "unknown") }, 500);
  }
}