import React, { useState as state } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { useApp } from "./context";
import { api, streamReply } from "./services/api";
export function Rich({ text }) {
  return (
    <Markdown skipHtml remarkPlugins={[gfm]} components={{ img: () => null }}>
      {text}
    </Markdown>
  );
}
export function AIOptions({ data, set }) {
  let { db, t } = useApp();
  return (
    <>
      {["topic", "note", "count", "language", "kind"].map((k) => {
        let options = {
          note: [
            ["", t("Choose note")],
            ...db.notes.map((n) => [n.id, n.title]),
          ],
          count: [5, 10, 15, 20].map((i) => [i, i]),
          language: [
            ["en", "English"],
            ["so", "Somali"],
          ],
          kind: [
            ["Multiple choice", t("Multiple choice")],
            ["True or false", t("True or false")],
          ],
        }[k];
        function change(e) {
          set({
            ...data,
            [k]: k === "count" ? +e.target.value : e.target.value,
          });
        }
        return (
          <label key={k}>
            {t(k)}
            {options ? (
              <select value={data[k] || options[0][0]} onChange={change}>
                {options.map(([v, l]) => (
                  <option value={v} key={v}>
                    {l}
                  </option>
                ))}
              </select>
            ) : (
              <input
                required={!data.note}
                value={data.topic || ""}
                onChange={change}
              />
            )}
          </label>
        );
      })}
    </>
  );
}
export function Questions({ questions, update }) {
  let { t } = useApp();
  return (
    <>
      {questions.map((q, i) => {
        function put(fields) {
          update(questions.map((x, j) => (i === j ? { ...x, ...fields } : x)));
        }
        return (
          <fieldset key={i}>
            <legend>
              {t("Question")} {i + 1}
            </legend>
            <input
              required
              aria-label="Question"
              value={q.text}
              onChange={(e) => put({ text: e.target.value })}
            />
            <p>{t("Select the correct answer")}</p>
            {q.options.map((o, j) => (
              <div className="row" key={j}>
                <input
                  type="radio"
                  aria-label={"Correct " + j}
                  checked={q.correct === j}
                  onChange={() => put({ correct: j })}
                />
                <input
                  required
                  aria-label={"Option " + j}
                  value={o}
                  onChange={(e) =>
                    put({
                      options: q.options.map((v, n) =>
                        n === j ? e.target.value : v,
                      ),
                    })
                  }
                />
              </div>
            ))}
            {q.options.length < 4 && (
              <button
                type="button"
                onClick={() => put({ options: [...q.options, ""] })}
              >
                + {t("Option")}
              </button>
            )}
            <input
              placeholder={t("Explanation")}
              onChange={(e) => put({ explanation: e.target.value })}
            />
          </fieldset>
        );
      })}
      <button
        type="button"
        onClick={() =>
          update([...questions, { text: "", options: ["", ""], correct: 0 }])
        }
      >
        + {t("Question")}
      </button>
    </>
  );
}
export function Quiz({ quiz }) {
  let { t, run, reload, busy } = useApp(),
    qs = quiz.questions,
    n = qs.length,
    [i, go] = state(0),
    [answers, set] = state(Array(n).fill(null)),
    [result, show] = state(null),
    [started, start] = state(() => new Date());
  if (result) {
    let blank = answers.filter((a) => a == null).length;
    return (
      <div className="box">
        <h2>
          {result.score}/{n} · {Math.round((result.score * 100) / n)}%
        </h2>
        {t("Incorrect")} {n - result.score - blank} · {t("Unanswered")} {blank}
        {result.results.map((r, j) => (
          <p key={j}>
            {r.correct ? "✓" : "×"} {qs[j].text} — {r.answer} · {r.explanation}
          </p>
        ))}
        <button
          onClick={() => {
            go(0);
            set(Array(n).fill(null));
            show(null);
            start(new Date());
          }}
        >
          {t("Retake")}
        </button>
      </div>
    );
  }
  return (
    <div className="box">
      {i + 1}/{n}
      <progress value={i + 1} max={n} />
      <h3>{qs[i].text}</h3>
      {qs[i].options.map((o, j) => (
        <label key={j}>
          <input
            type="radio"
            checked={answers[i] === j}
            onChange={() => set(answers.map((a, k) => (k === i ? j : a)))}
          />
          {o}
        </label>
      ))}
      <div className="row">
        <button disabled={!i} onClick={() => go(i - 1)}>
          {t("Previous")}
        </button>
        {i < n - 1 ? (
          <button onClick={() => go(i + 1)}>{t("Next")}</button>
        ) : (
          <button
            disabled={busy}
            className="primary"
            onClick={() =>
              run(async () => {
                show(
                  await api("quizzes/" + quiz.id + "/submit", {
                    answers,
                    started,
                  }),
                );
                await reload();
              })
            }
          >
            {t("Submit")}
          </button>
        )}
      </div>
    </div>
  );
}
export function Review({ deck }) {
  let { db, t, save, busy } = useApp(),
    [i, go] = state(0),
    [back, flip] = state(false),
    [order, sort] = state([]),
    [data, set] = state(null);
  let cards = db.flashcards
      .filter((c) => c.deck === deck)
      .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || a.id - b.id),
    n = cards.length,
    c = cards[i % n];
  function step(j) {
    flip(false);
    go((j + n) % n);
  }
  async function review(mastered) {
    if (await save("flashcards/" + c.id + "/review", { mastered })) step(i + 1);
  }
  return (
    <div className="box">
      <button onClick={() => set(data ? null : { deck })}>
        {t("Generate with AI")}
      </button>
      {data && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await save("flashcards/generate", data)) set(null);
          }}
        >
          <AIOptions {...{ data, set }} />
          <button disabled={busy}>{t("Generate")}</button>
        </form>
      )}
      {c && (
        <>
          <p>
            {(i % n) + 1}/{n}
          </p>
          <button
            className={"card " + (back ? "flip" : "")}
            onClick={() => flip(!back)}
          >
            <span>{back ? c.back : c.front}</span>
          </button>
          <div className="row">
            <button onClick={() => step(i - 1)}>{t("Previous")}</button>
            <button onClick={() => step(i + 1)}>{t("Next")}</button>
            <button
              onClick={() => {
                sort(cards.map((x) => x.id).sort(() => Math.random() - 0.5));
                step(0);
              }}
            >
              {t("Shuffle")}
            </button>
            <button disabled={busy} onClick={() => review(false)}>
              {t("Review again")}
            </button>
            <button
              disabled={busy}
              className="primary"
              onClick={() => review(true)}
            >
              {t("Mastered")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
export function NoteTools({ note }) {
  let { t, run, reload, busy, db, putRecord } = useApp(),
    [output, set] = state(note.summary),
    [language, choose] = state("en");
  function ask(task) {
    run(async () => {
      let data = {
        language,
        note: note.id,
        subject: note.subject,
        title: note.title,
      };
      if (task === "Quizzes" || task === "Flashcards") {
        await api(
          task === "Quizzes" ? "quizzes/generate" : "flashcards/generate",
          data,
        );
        set(t("Saved") + " · " + t(task));
      } else {
        set("");
        const answer = await streamReply(
          "notes/" + note.id + "/summarize",
          { task, language },
          set,
        );
        set(answer);
        if (task === "Summarize")
          putRecord("notes", { ...note, summary: answer });
        return;
      }
      await reload();
    });
  }
  return (
    <div className="box">
      <Rich text={note.content} />
      <div className="row">
        <button onClick={() => navigator.clipboard.writeText(note.content)}>
          {t("Copy")}
        </button>
        {["md", "txt"].map((ext) => (
          <a
            key={ext}
            href={
              "data:text/plain;charset=utf-8," +
              encodeURIComponent(note.content)
            }
            download={note.title + "." + ext}
          >
            ↓ .{ext}
          </a>
        ))}
      </div>
      <hr />
      <div className="row">
        <select
          aria-label="AI language"
          onChange={(e) => choose(e.target.value)}
        >
          <option value="en">English</option>
          <option value="so">Somali</option>
        </select>
        {[
          "Summarize",
          "Extract concepts",
          "Explain",
          "Revision questions",
          "Translate",
          "Quizzes",
          "Flashcards",
        ].map((k) => (
          <button key={k} disabled={busy} onClick={() => ask(k)}>
            {t(k)}
          </button>
        ))}
      </div>
      <Rich text={output} />
    </div>
  );
}
