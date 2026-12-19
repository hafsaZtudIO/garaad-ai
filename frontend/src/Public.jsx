import React, { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, Eye, Sparkles } from "lucide-react";
import { useApp, Brand, Language, icons, names } from "./context";
import { auth, api } from "./services/api";
import { Welcome, Stats } from "./Dashboard";
import "./styles/public.css";
export function Landing() {
  let { t, user } = useApp(),
    start = user ? "/app/dashboard" : "/register";
  return (
    <div className="landing">
      <header>
        <Brand />
        <nav>
          {["Home", "Features", "How It Works", "About"].map((k) => (
            <a key={k} href={"#" + k}>
              {t(k)}
            </a>
          ))}
        </nav>
        <Language />
        {!user && <Link to="/login">{t("Login")}</Link>}
        <Link className="primary" to={start}>
          {t(user ? "Dashboard" : "Get Started")} <ArrowRight />
        </Link>
      </header>
      <div className="hero" id="Home">
        <div>
          <small className="badge">
            <Sparkles /> {t("Learn. Understand. Excel.")}
          </small>
          <h1>
            {t("Your Intelligent")} <span>{t("Learning")}</span>{" "}
            {t("Companion.")}
          </h1>
          <p>
            {t(
              "Transform the way you learn with your personal AI tutor, smart notes, interactive quizzes, flashcards and personalized study planner.",
            )}
          </p>
          <div className="row">
            <Link to={start} className="primary">
              {t("Get Started for Free")} <ArrowRight />
            </Link>
            <a className="button" href="#Features">
              {t("Explore Features")}
            </a>
          </div>
        </div>
        <div className="scene">
          <div className="preview">
            <div className="mini">
              <Brand />
              {names.slice(0, 8).map((k, i) => {
                let I = icons[i];
                return (
                  <div key={k}>
                    <I />
                    {t(k)}
                  </div>
                );
              })}
            </div>
            <div className="canvas">
              <h3>{t("Dashboard")}</h3>
              <Welcome preview />
              <Stats preview />
              <h3>{t("Weekly activity")}</h3>
              <div className="empty">
                0 min · {t("Complete a session to see your activity.")}
              </div>
            </div>
          </div>
          <div className="float">
            <Sparkles /> {t("Ask AI Tutor")} →
          </div>
        </div>
      </div>
      <section id="Features">
        <small>{t("Features")}</small>
        <h2>{t("One space for every study session")}</h2>
        <div className="grid">
          {[1, 3, 4, 5, 6, 7].map((i, j) => {
            let I = icons[i];
            return (
              <div className="box" key={i}>
                <I />
                <h3>{t(names[i])}</h3>
                <p>
                  {t(
                    [
                      "Explore difficult concepts step by step.",
                      "Organize lectures and summarize notes.",
                      "Write or generate practice tests.",
                      "Review cards at spaced intervals.",
                      "Schedule classes and focused revision.",
                      "See where your study time goes.",
                    ][j],
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </section>
      <section id="How It Works">
        <h2>{t("How It Works")}</h2>
        {[
          "Create your account.",
          "Organize your subjects and study materials.",
          "Learn, practice and track your progress.",
        ].map((s, i) => (
          <p key={s}>
            {i + 1}. {t(s)}
          </p>
        ))}
      </section>
      <section id="About">
        <h2>{t("About")}</h2>
        <p>
          {t(
            "Built for Somali university students and learners everywhere. Keep lecture notes, exam practice and deadlines together in English or Somali.",
          )}
        </p>
        <h3>{t("Frequently asked questions")}</h3>
        <details>
          <summary>{t("Do I need AI?")}</summary>
          {t(
            "Only AI tools require local Ollama. All manual study tools work without it.",
          )}
        </details>
        <details>
          <summary>{t("Where is my data?")}</summary>
          {t("On the computer running Django, in SQLite.")}
        </details>
        <Link className="primary" to={start}>
          {t("Get Started")}
        </Link>
      </section>
      <footer>
        <Brand /> Hafsa Saleban · Gollis University ·{" "}
        <a href="https://github.com/hafsaZtudIO">GitHub ↗</a>
      </footer>
    </div>
  );
}
export function Login({ register = false }) {
  let { t, user, run, enter, busy, prefs } = useApp(),
    [show, toggle] = useState(false);
  if (user) return <Navigate to="/app/dashboard" />;
  function submit(e) {
    e.preventDefault();
    let data = Object.fromEntries(new FormData(e.target));
    if (register) {
      let [first, ...rest] = data.first_name.trim().split(/\s+/);
      data.first_name = first;
      data.last_name = rest.join(" ");
    }
    run(async () => {
      await auth(register ? "register" : "login", data);
      if (register) await api("preferences", prefs, "patch");
      await enter();
    });
  }
  return (
    <div className="center">
      <form className="box login" key={String(register)} onSubmit={submit}>
        <div className="row">
          <Brand />
          <Language />
        </div>
        <h2>{t(register ? "Create your account." : "Welcome back")}</h2>
        {(register
          ? [
              "full name",
              "username",
              "email",
              "password",
              "confirm",
              "university",
              "field",
            ]
          : ["username", "password"]
        ).map((k) => (
          <label key={k}>
            {t(!register && k === "username" ? "Username or email" : k)}
            <input
              name={k === "full name" ? "first_name" : k}
              required={!["university", "field"].includes(k)}
              type={
                k === "email"
                  ? "email"
                  : ["password", "confirm"].includes(k) && !show
                    ? "password"
                    : "text"
              }
              minLength={register && k === "password" ? 8 : 1}
            />
          </label>
        ))}
        <div className="row">
          {!register && (
            <label>
              <input type="checkbox" name="remember" />
              {t("Remember me")}
            </label>
          )}
          <button
            type="button"
            aria-label="Show password"
            onClick={() => toggle(!show)}
          >
            <Eye />
          </button>
        </div>
        <button className="primary" disabled={busy}>
          {t(register ? "Register" : "Login")}
        </button>
        <Link to={register ? "/login" : "/register"}>
          {t(register ? "Login" : "Register")}
        </Link>
      </form>
    </div>
  );
}
