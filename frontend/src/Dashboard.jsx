import React from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
} from "recharts";
import { useApp, keys, names, icons } from "./context";
export function Welcome({ preview }) {
  let { user, t } = useApp();
  return (
    <div className="welcome">
      <div>
        <h2>
          {t("Welcome back")}
          {!preview ? ", " + user.first_name : ""}!
        </h2>
        {t("Ready to learn something new today?")}
      </div>
      <svg viewBox="0 0 160 110" width="155" aria-hidden="true">
        <ellipse
          cx="80"
          cy="54"
          rx="75"
          ry="31"
          fill="none"
          stroke="#ffffff66"
          transform="rotate(-23 80 54)"
        />
        <path d="M27 47L78 63 132 34 136 79 82 101 29 89Z" fill="#321979" />
        <path d="M27 40Q60 38 79 58L82 95Q65 79 30 82Z" fill="#ddd6fe" />
        <path d="M79 58Q96 33 129 29L132 72Q100 76 82 95" fill="white" />
        <path
          fill="#5eead4"
          d="M70 3Q72 22 91 24Q72 26 70 45Q67 26 49 24Q68 21 70 3M141 6l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"
        />
      </svg>
    </div>
  );
}
export function Stats({ preview }) {
  let { db, t } = useApp(),
    s = preview ? {} : db.stats;
  return (
    <div className="stats">
      {["subjects", "notes", "quizzes", "average", "flashcards", "minutes"]
        .slice(0, preview ? 3 : 6)
        .map((k, i) => {
          let I = icons[[2, 3, 4, 7, 5, 6][i]];
          return (
            <div className="box" key={k}>
              <I />
              <strong>
                {i === 3
                  ? s.average == null
                    ? "—"
                    : s.average + "%"
                  : s[k] || 0}
              </strong>
              {t(k)}
            </div>
          );
        })}
    </div>
  );
}
export default function Dashboard({ analytics }) {
  let { db, t, prefs } = useApp(),
    sessions = db["study-sessions"],
    done = sessions.filter((s) => s.status === "Completed"),
    now = new Date(),
    date = (d) => new Date(d).toDateString(),
    minutes = (rows) => rows.reduce((a, r) => a + r.actual, 0);
  function day(n) {
    let d = new Date();
    d.setDate(d.getDate() - n);
    return date(d);
  }
  let totals = {};
  done.forEach((x) => {
    let k = date(x.scheduled);
    totals[k] = (totals[k] || 0) + x.actual;
  });
  let week = Array.from({ length: 7 }, (_, i) => ({
    name: day(6 - i).slice(0, 3),
    min: totals[day(6 - i)] || 0,
  }));
  let streak = 0,
    offset = totals[day(0)] ? 0 : 1;
  while (totals[day(streak + offset)]) streak++;
  let scores = db["quiz-attempts"].map((a) => ({
    score: Math.round((a.score / a.total) * 100),
    title: db.quizzes.find((q) => q.id === a.quiz)?.title,
  }));
  let distribution = [...db.subjects, { id: null, name: "—" }]
    .map((s, i) => ({
      name: s.name,
      value: minutes(done.filter((x) => x.subject === s.id)),
      fill: s.color || "#2dd4bf",
    }))
    .filter((x) => x.value);
  return (
    <>
      {!analytics && <Welcome />}
      <Stats />
      <div className="row">
        {[1, 3, 4, 5, 6].map((i) => (
          <Link key={i} className="button" to={"/app/" + keys[i]}>
            {t(
              [
                "",
                "Ask AI Tutor",
                "",
                "Create note",
                "Generate quiz",
                "Create flashcards",
                "Schedule",
              ][i],
            )}{" "}
            ↗
          </Link>
        ))}
      </div>
      <div className="grid two">
        <div className="box">
          <h3>
            {t("Weekly activity")} · {week.reduce((a, x) => a + x.min, 0)} min
          </h3>
          <ResponsiveContainer width="100%" height={190}>
            <BarChart data={week}>
              <XAxis dataKey="name" />
              <YAxis width={34} />
              <Tooltip />
              <Bar dataKey="min" fill="#7c3aed" radius={6} />
            </BarChart>
          </ResponsiveContainer>
          {!done.length && t("Complete a session to see your activity.")}
        </div>
        <div className="box">
          <h3>
            {t("Daily goal")} · {week[6].min}/{prefs.daily} min
          </h3>
          <progress value={week[6].min} max={prefs.daily} />
          <p>
            {t("Study streak")} · {streak}
          </p>
          <p>
            {t("This month")} ·{" "}
            {minutes(
              done.filter(
                (x) =>
                  date(x.scheduled).slice(4, 7) === date(now).slice(4, 7) &&
                  new Date(x.scheduled).getFullYear() === now.getFullYear(),
              ),
            )}{" "}
            min
          </p>
          {t("Completed")} · {done.length} / {t("Mastered")} ·{" "}
          {db.flashcards.length
            ? Math.round(
                (100 * db.flashcards.filter((c) => c.mastered).length) /
                  db.flashcards.length,
              ) + "%"
            : "—"}
        </div>
        {analytics && scores.length > 0 && (
          <div className="box">
            <h3>{t("Quizzes")} %</h3>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={[...scores].reverse()}>
                <Tooltip />
                <YAxis domain={[0, 100]} />
                <Line dataKey="score" stroke="#7c3aed" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {analytics && distribution.length > 0 && (
          <div className="box">
            <h3>{t("My Subjects")}</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={distribution} dataKey="value" innerRadius={50} />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
        {[6, 3, 4, 1, 8].map((i) => {
          let rows =
            i === 6
              ? sessions
                  .filter(
                    (s) =>
                      s.status === "Planned" && new Date(s.scheduled) >= now,
                  )
                  .sort((a, b) => a.scheduled.localeCompare(b.scheduled))
              : i === 4
                ? scores
                : db[keys[i]];
          return (
            <Link className="box" key={i} to={"/app/" + keys[i]}>
              <h3>
                {t(
                  i === 6
                    ? "Upcoming sessions"
                    : i === 4
                      ? "Recent results"
                      : names[i],
                )}{" "}
                ↗
              </h3>
              {rows.slice(0, 3).map((r, j) => (
                <p key={j}>
                  {r.title}{" "}
                  {i === 4
                    ? r.score + "%"
                    : i === 6
                      ? new Date(r.scheduled).toLocaleString()
                      : i === 8
                        ? r.progress + "/" + r.target
                        : ""}
                </p>
              ))}
              {!rows.length && t("Nothing here yet. Open to get started.")}
            </Link>
          );
        })}
      </div>
    </>
  );
}
