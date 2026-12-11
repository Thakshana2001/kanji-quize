// /api/explain : 漢字を受け取り、Workers AI で「読み・意味・級・例文」を JSON で返す
// APIキーもトークンも使わない（env.AI バインディング）
const MODEL = "@cf/meta/llama-3.1-8b-instruct";

const schema = {
  type: "object",
  properties: {
    reading: { type: "string" },
    meaning: { type: "string" },
    level: { type: "string", enum: ["N5", "N4", "N3", "N2", "N1"] },
    example: { type: "string" },
  },
  required: ["reading", "meaning", "level", "example"],
};

const SYSTEM =
  "あなたは日本語学校の先生です。留学生に、漢字の読みと意味をやさしい日本語で教えます。" +
  "reading は、いちばんよく使う読みを、ひらがなだけで書く。" +
  "meaning は20文字以内。example は、その漢字を使った短い例文（30文字以内）。";

function parse(r) {
  if (r && typeof r === "object") return r;
  try { return JSON.parse(r); } catch {}
  const m = typeof r === "string" && r.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch {} }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/explain" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { body = {}; }
      const kanji = String(body.kanji || "").trim();
      // 空・長すぎ・漢字以外は断る（無料枠を守るため）
      if (!/^[\u4e00-\u9fff々]{1,4}$/.test(kanji))
        return Response.json({ error: "漢字を1〜4文字で入力してください" }, { status: 400 });
      try {
        const out = await env.AI.run(MODEL, {
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: `漢字：${kanji}` },
          ],
          response_format: { type: "json_schema", json_schema: schema },
          temperature: 0.2,
        });
        const d = parse(out.response);
        // 使う前に確認する（授業の「必ず確認」）
        if (!d || !/^[\u3041-\u309fー]{1,20}$/.test(d.reading || "") || !d.meaning)
          return Response.json({ error: "AIの答えを読み取れませんでした" }, { status: 502 });
        return Response.json({
          reading: d.reading,
          meaning: String(d.meaning).slice(0, 30),
          level: ["N5", "N4", "N3", "N2", "N1"].includes(d.level) ? d.level : "N5",
          example: String(d.example || "").slice(0, 60),
        });
      } catch {
        return Response.json({ error: "AIがいま使えません。時間をおいてください" }, { status: 502 });
      }
    }
    return new Response("Not Found", { status: 404 });
  },
};
