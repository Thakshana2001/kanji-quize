import { useState, useEffect } from "react";

const KEY = "kanji-quiz-cards";
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const EMPTY = { kanji: "", reading: "", meaning: "", level: "N5", example: "" };

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
};

// 入力のルール
function check(f) {
  const k = f.kanji.trim(), r = f.reading.trim();
  if (!k) return "漢字を入力してください";
  if (!/^[\u4e00-\u9fff々]{1,4}$/.test(k)) return "漢字は、漢字だけを1〜4文字で入力してください";
  if (!r) return "読みを入力してください";
  if (!/^[\u3041-\u309fー]{1,20}$/.test(r)) return "読みは、ひらがなだけで20文字までです";
  if (f.example.length > 60) return "例文は60文字までです";
  if (f.meaning.length > 30) return "意味は30文字までです";
  if (!LEVELS.includes(f.level)) return "級を選んでください";
  return "";
}

export default function App() {
  const [cards, setCards] = useState(load);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [weakOnly, setWeakOnly] = useState(false);
  const [curId, setCurId] = useState(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null);
  const [score, setScore] = useState({ n: 0, ok: 0 });

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(cards)); } catch {}
  }, [cards]);

  const shown = cards.filter((c) => filter === "all" || c.level === filter);
  const pool = shown.filter((c) => !weakOnly || c.weak);
  const cur = cards.find((c) => c.id === curId);
  const quizCard = cur && pool.some((c) => c.id === cur.id) ? cur : null;

  const [ai, setAi] = useState("");

  // AIで読み・意味・級・例文を入れる（公開後だけ動く）
  async function askAI() {
    const kanji = form.kanji.trim();
    if (!/^[\u4e00-\u9fff々]{1,4}$/.test(kanji)) return setError("先に、漢字を1〜4文字で入力してください");
    setError(""); setAi("AIに聞いています…");
    try {
      const res = await fetch("/api/explain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kanji }) });
      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("json")) throw new Error("none");
      const d = await res.json();
      if (!res.ok) { setAi(""); return setError(d.error || "AIが使えませんでした"); }
      setForm({ ...form, reading: d.reading, meaning: d.meaning, level: d.level, example: d.example });
      setAi("入りました。まちがいがないか、確認してから登録してください");
    } catch { setAi("AIは、公開したあとで動きます（プレビューでは使えません）"); }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  function save(e) {
    e.preventDefault();
    const f = { ...form, kanji: form.kanji.trim(), reading: form.reading.trim(), meaning: form.meaning.trim(), example: form.example.trim() };
    const msg = check(f);
    if (msg) return setError(msg);
    if (cards.some((c) => c.id !== editId && c.kanji === f.kanji && c.reading === f.reading))
      return setError("同じ漢字と読みのカードがすでにあります");
    if (editId) setCards(cards.map((c) => (c.id === editId ? { ...c, ...f } : c)));
    else setCards([...cards, { ...f, id: Date.now(), asked: 0, correct: 0, weak: false, createdAt: new Date().toISOString().slice(0, 10) }]);
    setForm(EMPTY); setEditId(null); setError("");
  }

  function edit(c) {
    setForm({ kanji: c.kanji, reading: c.reading, meaning: c.meaning, level: c.level, example: c.example || "" });
    setEditId(c.id); setError(""); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function remove(c) {
    if (!window.confirm(`「${c.kanji}」を本当に削除しますか？`)) return;
    setCards(cards.filter((x) => x.id !== c.id));
    if (editId === c.id) { setForm(EMPTY); setEditId(null); }
  }

  function next() {
    if (!pool.length) return;
    const others = pool.length > 1 ? pool.filter((c) => c.id !== curId) : pool;
    setCurId(others[Math.floor(Math.random() * others.length)].id);
    setAnswer(""); setResult(null);
  }

  function submit(e) {
    e.preventDefault();
    if (!quizCard || result) return;
    const ok = answer.trim() === quizCard.reading;
    setResult(ok ? "ok" : "ng");
    setScore({ n: score.n + 1, ok: score.ok + (ok ? 1 : 0) });
    setCards(cards.map((c) => c.id === quizCard.id
      ? { ...c, asked: c.asked + 1, correct: c.correct + (ok ? 1 : 0), weak: !ok } : c));
  }

  const rate = score.n ? Math.round((score.ok / score.n) * 100) : 0;

  return (
    <main>
      <h1>漢字クイズ</h1>

      <section>
        <h2>{editId ? "カードを編集" : "漢字カードを登録"}</h2>
        <form onSubmit={save}>
          <div className="row">
            <input placeholder="漢字（例：学）" value={form.kanji} onChange={set("kanji")} maxLength={8} />
            <button type="button" className="sub" onClick={askAI}>AIで入力</button>
            <input placeholder="読み（例：がく）" value={form.reading} onChange={set("reading")} maxLength={25} />
          </div>
          <div className="row">
            <input placeholder="意味（30文字まで）" value={form.meaning} onChange={set("meaning")} maxLength={40} />
            <select value={form.level} onChange={set("level")}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
          </div>
          <div className="row"><input placeholder="例文（60文字まで・なくてもOK）" value={form.example} onChange={set("example")} maxLength={70} /></div>
          {ai && <p className="note">{ai}</p>}
          {error && <p className="err">{error}</p>}
          <button type="submit">{editId ? "更新" : "登録"}</button>{" "}
          {editId && <button type="button" className="sub" onClick={() => { setForm(EMPTY); setEditId(null); setError(""); }}>やめる</button>}
          <p className="note">名前・住所・電話番号などの個人情報は入力しないでください。</p>
        </form>
      </section>

      <section>
        <h2>クイズ</h2>
        <div className="row">
          <select value={filter} onChange={(e) => { setFilter(e.target.value); setCurId(null); setResult(null); }}>
            <option value="all">すべての級</option>
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
          <label><input type="checkbox" checked={weakOnly} onChange={(e) => { setWeakOnly(e.target.checked); setCurId(null); setResult(null); }} /> 苦手だけ</label>
        </div>
        {!pool.length ? (
          <p className="note">{weakOnly ? "苦手な漢字はまだありません。" : "カードを登録すると、ここでクイズができます。"}</p>
        ) : !quizCard ? (
          <button onClick={next}>クイズをはじめる（{pool.length}問）</button>
        ) : (
          <form onSubmit={submit}>
            <div className="big">{quizCard.kanji}</div>
            <div className="row">
              <input placeholder="読みをひらがなで" value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={!!result} autoFocus />
              <button type="submit" disabled={!!result || !answer.trim()}>答える</button>
            </div>
            {result && (
              <p className={"msg " + (result === "ok" ? "ok" : "ngc")}>
                {result === "ok" ? "○ 正解！" : `× 正解は「${quizCard.reading}」`}
                {quizCard.meaning && <span className="note"><br />{quizCard.meaning}</span>}
                {quizCard.example && <span className="note"><br />{quizCard.example}</span>}
              </p>
            )}
            {result && <div className="row"><button type="button" onClick={next}>次の問題</button></div>}
          </form>
        )}
        <p className="note">今日の正答率：{score.n ? `${rate}%（${score.ok}/${score.n}問）` : "まだ問題を解いていません"}</p>
      </section>

      <section>
        <h2>カード一覧（{shown.length}枚）</h2>
        {!shown.length && <p className="note">カードがありません。</p>}
        <ul>
          {shown.map((c) => (
            <li key={c.id}>
              <span className="k">{c.kanji}</span>
              <span className="info">
                {c.reading}　<span className="note">{c.level}{c.meaning && `・${c.meaning}`}</span>
                <br /><span className="note">正解 {c.correct}/{c.asked}</span> {c.weak && <span className="weak">苦手</span>}
              </span>
              <button className="sub" onClick={() => edit(c)}>編集</button>
              <button className="ng" onClick={() => remove(c)}>削除</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
