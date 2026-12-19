import React, { useState as state } from "react";
import { useApp, names, keys } from "./context";
import { api } from "./services/api";
import { Quiz, Review, Questions, NoteTools, AIOptions } from "./Practice";
const fields = {
  subjects: "name description color icon",
  notes: "title subject content pinned",
  decks: "title subject description",
  flashcards: "front back",
  quizzes: "title subject difficulty",
  "study-sessions": "title subject scheduled duration actual priority status",
  goals: "title description target progress deadline",
};
const choices = {
  icon: ["📚", "🧮", "💻", "🌍", "🔬", "🎨"],
  priority: ["Medium", "Low", "High"],
  status: ["Planned", "In-progress", "Completed", "Cancelled"],
  difficulty: ["Easy", "Medium", "Hard"],
};
export function local(d) {
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function Subject({ value, change }) {
  let { db, t } = useApp();
  return (
    <select
      aria-label="Subject"
      value={value || ""}
      onChange={(e) => change(+e.target.value || null)}
    >
      <option value="">{t("All subjects")}</option>
      {db.subjects.map((s) => (
        <option value={s.id} key={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}
function Editor({ page, initial, close }) {
  let { t, save, busy } = useApp(),
    [data, set] = state({
      color: "#7C3AED",
      duration: 25,
      actual: 0,
      progress: 0,
      ...initial,
    }),
    [ai, toggle] = state(false),
    [questions, update] = state([{ text: "", options: ["", ""], correct: 0 }]);
  function change(key, value) {
    set({ ...data, [key]: value });
  }
  async function submit(e) {
    e.preventDefault();
    let payload = { ...data };
    if (page === "study-sessions") {
      payload.scheduled = new Date(data.scheduled).toISOString();
      if (data.status === "Completed" && !+data.actual)
        payload.actual = data.duration;
    }
    if (page === "quizzes" && !data.id && !ai) payload.questions = questions;
    if (
      await save(
        page + (data.id ? "/" + data.id : ai ? "/generate" : ""),
        payload,
        data.id ? "patch" : "post",
      )
    )
      close();
  }
  return (
    <form className="box editor" onSubmit={submit}>
      <div className="row">
        <h3>
          {t(data.id ? "Edit" : "Create")} ·{" "}
          {t(names[keys.indexOf(page)] || "Flashcards")}
        </h3>
        <button type="button" onClick={close}>
          {t("Cancel")}
        </button>
      </div>
      {fields[page].split(" ").map((k) => {
        let type =
          {
            scheduled: "datetime-local",
            deadline: "date",
            color: "color",
            duration: "number",
            actual: "number",
            progress: "number",
            target: "number",
            pinned: "checkbox",
          }[k] || "text";
        let props = {
          value:
            k === "scheduled" && data[k]
              ? local(new Date(data[k]))
              : (data[k] ?? ""),
          onChange: (e) =>
            change(k, type === "checkbox" ? e.target.checked : e.target.value),
          required: !["description", "pinned"].includes(k),
        };
        return (
          <label key={k}>
            {t(k)}
            {k === "subject" ? (
              <Subject value={data.subject} change={(v) => change(k, v)} />
            ) : choices[k] ? (
              <select {...props} value={data[k] || choices[k][0]}>
                {choices[k].map((v) => (
                  <option key={v} value={v}>
                    {t(v)}
                  </option>
                ))}
              </select>
            ) : ["content", "description", "front", "back"].includes(k) ? (
              <textarea rows={k === "content" ? 10 : 3} {...props} />
            ) : (
              <input
                type={type}
                checked={!!data[k]}
                min={["duration", "target"].includes(k) ? 1 : 0}
                {...props}
              />
            )}
          </label>
        );
      })}
      {page === "notes" && (
        <p>
          {(data.content || "").match(/\S+/g)?.length || 0} {t("words")} ·{" "}
          {data.updated && new Date(data.updated).toLocaleString()}
        </p>
      )}
      {page === "quizzes" && !data.id && (
        <>
          <label>
            <input type="checkbox" checked={ai} onChange={() => toggle(!ai)} />
            {t("Generate with AI")}
          </label>
          {ai ? (
            <AIOptions data={data} set={set} />
          ) : (
            <Questions {...{ questions, update }} />
          )}
        </>
      )}
      <button disabled={busy} className="primary">
        {t("Save")}
      </button>
    </form>
  );
}
export default function Library({ page, deck }) {
  let { db, t, remove, save } = useApp(),
    [edit, set] = state(null),
    [find, search] = state(""),
    [subject, filter] = state(null),
    [opened, open] = state(null),
    [reverse, sort] = state(false),
    [day, date] = state(""),
    [span, range] = state(7),
    [status, select] = state("");
  let item = db[page].find((x) => x.id === opened),
    planner = page === "study-sessions";
  let rows = db[page].filter(
    (x) =>
      (!deck || x.deck === deck) &&
      (!subject || x.subject === subject) &&
      [x.title, x.name, x.content, x.front, x.back, x.description]
        .join(" ")
        .toLowerCase()
        .includes(find.toLowerCase()) &&
      (!status || x.status === status) &&
      (!day ||
        (new Date(x.scheduled) >= new Date(day + "T00:00") &&
          new Date(x.scheduled) <
            new Date(
              new Date(day + "T00:00").setDate(
                new Date(day + "T00:00").getDate() + span,
              ),
            ))),
  );
  if (reverse) rows.reverse();
  if (planner) rows.sort((a, b) => a.scheduled.localeCompare(b.scheduled));
  if (page === "notes")
    rows.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  if (edit)
    return <Editor page={page} initial={edit} close={() => set(null)} />;
  if (item)
    return (
      <>
        <button onClick={() => open(null)}>← {t("Back")}</button>
        <h2>{item.name || item.title}</h2>
        {page === "decks" ? (
          <>
            <Review deck={item.id} />
            <Library page="flashcards" deck={item.id} />
          </>
        ) : page === "quizzes" ? (
          <Quiz quiz={item} />
        ) : page === "notes" ? (
          <NoteTools note={item} />
        ) : (
          <div className="box">
            {item.description}
            {["notes", "quizzes", "decks", "study-sessions"].map((k) => (
              <div key={k}>
                <h3>{t(names[keys.indexOf(k)])}</h3>
                {db[k]
                  .filter((x) => x.subject === item.id)
                  .map((x) => (
                    <p key={x.id}>
                      {x.title} {x.status && t(x.status)} {x.actual || ""}
                    </p>
                  ))}
              </div>
            ))}
          </div>
        )}
      </>
    );
  return (
    <>
      <div className="row">
        <input
          type="search"
          placeholder={t("Search")}
          value={find}
          onChange={(e) => search(e.target.value)}
        />
        {fields[page].includes("subject") && (
          <Subject value={subject} change={filter} />
        )}
        {page === "notes" && (
          <button onClick={() => sort(!reverse)}>
            {t("Date")} {reverse ? "↑" : "↓"}
          </button>
        )}
        <button
          className="primary"
          onClick={() =>
            set({ subject, deck, difficulty: "Easy", kind: "Multiple choice" })
          }
        >
          + {t("Create")}
        </button>
      </div>
      {planner && (
        <div className="row">
          <input
            aria-label="Date"
            type="date"
            value={day}
            onChange={(e) => date(e.target.value)}
          />
          <select value={span} onChange={(e) => range(+e.target.value)}>
            <option value="1">{t("Day")}</option>
            <option value="7">{t("Week")}</option>
          </select>
          <select value={status} onChange={(e) => select(e.target.value)}>
            <option value="">{t("status")}</option>
            {choices.status.map((k) => (
              <option value={k} key={k}>
                {t(k)}
              </option>
            ))}
          </select>
        </div>
      )}
      {!rows.length && (
        <div className="empty">
          {t("No matches. Create an item or change filters.")}
        </div>
      )}
      <div className="grid two">
        {rows.map((x) => {
          let path = page + "/" + x.id,
            sub = db.subjects.find((s) => s.id === x.subject);
          return (
            <section
              className="box"
              key={x.id}
              style={{ borderTopColor: x.color || sub?.color }}
            >
              <small>
                {sub?.name} {x.pinned ? "📌" : ""}{" "}
                {new Date(x.updated).toLocaleDateString()}
              </small>
              <h3>
                {x.icon} {x.title || x.name || x.front}
              </h3>
              <p>
                {(x.description || x.content || x.back || "").slice(0, 160)}
              </p>
              {planner && (
                <p>
                  {new Date(x.scheduled).toLocaleString()} · {x.duration} min ·{" "}
                  {t(x.priority)} · {t(x.status)}
                </p>
              )}
              {x.target && (
                <p>
                  {x.deadline} · {x.progress}/{x.target}
                  <progress max={x.target} value={x.progress} />
                </p>
              )}
              {x.due && (
                <p>
                  {t(x.mastered ? "Mastered" : "Review again")} ·{" "}
                  {new Date(x.due).toLocaleDateString()}
                </p>
              )}
              <div className="row">
                {["subjects", "decks", "quizzes", "notes"].includes(page) && (
                  <button onClick={() => open(x.id)}>{t("Open")} →</button>
                )}
                {(planner || x.target) && (
                  <button
                    onClick={() =>
                      save(
                        path,
                        planner
                          ? {
                              status: "Completed",
                              actual: x.actual || x.duration,
                            }
                          : { progress: x.target },
                        "patch",
                      )
                    }
                  >
                    {t("Complete")}
                  </button>
                )}
                <button onClick={() => set(x)}>{t("Edit")}</button>
                <button onClick={() => remove(path)}>{t("Delete")}</button>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
