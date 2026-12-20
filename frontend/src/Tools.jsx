import React, { useState as state, useEffect } from "react";
import { Timer as Clock } from "lucide-react";
import { api, streamReply } from "./services/api";
import { useApp } from "./context";
import { Subject } from "./Library";
import { Rich } from "./Practice";
export function Chat() {
  let { db, t, save, run, putRecord, remove, busy } = useApp(),
    [id, open] = state(null),
    [query, search] = state(""),
    [text, set] = state(""),
    [lang, select] = state("en");
  const [pending, preview] = state(null);
  let chat = db.conversations.find((c) => c.id === id);
  function send(redo) {
    run(async () => {
      let c =
        chat ||
        (await api("conversations", {
          title: text.trim().slice(0, 90),
          language: lang,
        }));
      open(c.id);
      if (!chat) putRecord("conversations", c);
      const previous = redo
        ? c.messages.slice(0, -1)
        : [...c.messages, { role: "user", content: text }];
      const show = (answer) =>
        preview({
          id: c.id,
          messages: [...previous, { role: "assistant", content: answer }],
        });
      show("");
      try {
        const answer = await streamReply(
          "conversations/" + c.id + (redo ? "/regenerate" : "/messages"),
          { content: text },
          show,
        );
        putRecord("conversations", {
          ...c,
          messages: [...previous, { role: "assistant", content: answer }],
        });
        set("");
      } finally {
        preview(null);
      }
    });
  }
  const messages =
    pending && pending.id === id ? pending.messages : chat?.messages;
  const tail = React.useRef(null);
  useEffect(() => {
    if (pending) tail.current?.scrollIntoView({ block: "nearest" });
  }, [pending]);
  return (
    <div className="chat">
      <div className="box">
        <button
          disabled={!!pending}
          onClick={() => {
            open(null);
            set("");
          }}
        >
          + {t("New chat")}
        </button>
        <input
          type="search"
          placeholder={t("Search")}
          onChange={(e) => search(e.target.value)}
        />
        {db.conversations
          .filter((c) => c.title.toLowerCase().includes(query.toLowerCase()))
          .map((c) => (
            <button disabled={!!pending} key={c.id} onClick={() => open(c.id)}>
              {c.title}
            </button>
          ))}
      </div>
      <div className="box">
        <div className="row">
          <select
            aria-label="AI language"
            value={chat?.language || lang}
            onChange={(e) =>
              chat
                ? save(
                    "conversations/" + id,
                    { language: e.target.value },
                    "patch",
                  )
                : select(e.target.value)
            }
          >
            <option value="en">English</option>
            <option value="so">Somali</option>
          </select>
          {chat && (
            <>
              <button
                onClick={() => {
                  let title = prompt(t("title"), chat.title);
                  if (title) save("conversations/" + id, { title }, "patch");
                }}
              >
                {t("Rename")}
              </button>
              <button onClick={() => remove("conversations/" + id)}>
                {t("Delete")}
              </button>
            </>
          )}
        </div>
        {!messages?.length && (
          <>
            <h2>{t("Ask AI Tutor")}</h2>
            {["Explain recursion", "How do I revise for exams?"].map((k) => (
              <button key={k} onClick={() => set(t(k))}>
                {t(k)}
              </button>
            ))}
          </>
        )}
        {messages?.map((m, i) => (
          <div key={i} className={m.role}>
            <b>{m.role === "assistant" ? "GaraadAI" : t("You")}</b>
            <Rich text={m.content || t("Thinking…")} />
            <button onClick={() => navigator.clipboard.writeText(m.content)}>
              {t("Copy")}
            </button>
          </div>
        ))}
        <div ref={tail} />
        {!!messages?.length && (
          <button disabled={busy} onClick={() => send(true)}>
            {t("Regenerate")}
          </button>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(false);
          }}
        >
          <textarea
            required
            disabled={!!pending}
            value={text}
            maxLength={8000}
            onChange={(e) => set(e.target.value)}
            placeholder={t("Ask a question")}
          />
          <button className="primary" disabled={busy || !text.trim()}>
            {busy ? t("Thinking…") : t("Send")}
          </button>
        </form>
      </div>
    </div>
  );
}
export function Timer() {
  let { prefs, save, t } = useApp(),
    [visible, show] = state(false),
    [mode, choose] = state("focus"),
    [duration, set] = state(prefs.focus),
    [end, start] = state(null),
    [left, tick] = state(duration * 60),
    [subject, change] = state(null),
    [record, queue] = state(null);
  function reset(n) {
    set(n);
    tick(n * 60);
    start(null);
  }
  useEffect(() => {
    if (!end) return;
    let interval = setInterval(() => {
      let seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      tick(seconds);
      if (!seconds) {
        clearInterval(interval);
        start(null);
        show(true);
        if (mode === "focus") {
          let row = {
            timer_id: crypto.randomUUID(),
            title: "Pomodoro",
            scheduled: new Date(end - duration * 60000),
            duration,
            actual: duration,
            status: "Completed",
            subject,
          };
          queue(row);
          save("study-sessions", row).then((ok) => {
            if (ok) queue(null);
          });
        }
      }
    }, 250);
    return () => clearInterval(interval);
  }, [end]);
  return (
    <div className="timer">
      {visible && (
        <div className="box">
          <select
            disabled={!!end}
            value={mode}
            onChange={(e) => {
              choose(e.target.value);
              reset(prefs[e.target.value]);
            }}
          >
            {["focus", "short", "long"].map((k) => (
              <option value={k} key={k}>
                {t(k)}
              </option>
            ))}
          </select>
          <input
            aria-label="Minutes"
            type="number"
            min="1"
            max="1440"
            disabled={!!end}
            value={duration}
            onChange={(e) => reset(+e.target.value)}
          />
          {!end && <Subject value={subject} change={change} />}
          <div className="row">
            <button
              disabled={!left || duration > 1440 || duration < 1}
              onClick={() => start(end ? null : Date.now() + left * 1000)}
            >
              {t(end ? "Pause" : "Start")}
            </button>
            <button onClick={() => reset(duration)}>{t("Reset")}</button>
            {record && (
              <button
                onClick={async () => {
                  if (await save("study-sessions", record)) queue(null);
                }}
              >
                {t("Retry")}
              </button>
            )}
          </div>
        </div>
      )}
      <button className="primary" onClick={() => show(!visible)}>
        <Clock />
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </button>
    </div>
  );
}
export function Settings() {
  let { user, prefs, t, run, enter, prefer, logout, busy } = useApp();
  return (
    <div className="grid two">
      {[
        [
          "profile",
          "first_name last_name username email university field biography avatar",
        ],
        ["preferences", "language theme daily focus short long"],
        ["auth/change-password", "password new"],
        ["account", "password"],
      ]
        .filter(
          ([key]) => import.meta.env.MODE !== "demo" || key === "preferences",
        )
        .map(([key, fields]) => (
          <form
            key={key}
            className="box"
            onSubmit={(e) => {
              e.preventDefault();
              let data = Object.fromEntries(new FormData(e.target));
              if (
                key === "account" &&
                !confirm(t("Permanently delete your account?"))
              )
                return;
              run(async () => {
                await api(
                  key,
                  data,
                  key === "account"
                    ? "delete"
                    : key.startsWith("auth")
                      ? "post"
                      : "patch",
                );
                if (key === "account" || key.startsWith("auth"))
                  location.assign("/login");
                else await enter();
              }, "Saved");
            }}
          >
            <h3>{t(key)}</h3>
            {fields.split(" ").map((k) => (
              <label key={k}>
                {t(k)}
                {["theme", "language"].includes(k) ? (
                  <select name={k} defaultValue={prefs[k]}>
                    {(k === "theme" ? ["light", "dark"] : ["en", "so"]).map(
                      (v) => (
                        <option key={v} value={v}>
                          {t(v)}
                        </option>
                      ),
                    )}
                  </select>
                ) : (
                  <input
                    name={k}
                    maxLength={k === "avatar" ? 2 : 180}
                    type={
                      ["password", "new"].includes(k)
                        ? "password"
                        : k === "email"
                          ? "email"
                          : key === "preferences"
                            ? "number"
                            : "text"
                    }
                    required={
                      ![
                        "last_name",
                        "biography",
                        "field",
                        "avatar",
                        "university",
                      ].includes(k)
                    }
                    defaultValue={user[k] ?? prefs[k]}
                  />
                )}
              </label>
            ))}
            <button disabled={busy} className="primary">
              {t(key === "account" ? "Delete" : "Save")}
            </button>
          </form>
        ))}
    </div>
  );
}
