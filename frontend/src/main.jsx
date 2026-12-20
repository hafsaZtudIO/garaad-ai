import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  HashRouter,
  Routes,
  Route,
  Navigate,
  Link,
  NavLink,
  useParams,
} from "react-router-dom";
import { Moon, Sun, Menu, LogOut } from "lucide-react";
import {
  Context,
  useApp,
  Brand,
  Language,
  keys,
  names,
  icons,
} from "./context";
import { auth, api, list } from "./services/api";
import { Landing, Login } from "./Public";
import Library from "./Library";
import Dashboard from "./Dashboard";
import { Timer, Settings, Chat } from "./Tools";
import so from "./locales/so.json";
import en from "./locales/en.json";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-800.css";
import "./styles/global.css";
import "./styles/mobile.css";

const guest = import.meta.env.MODE === "demo";
const Router = guest ? HashRouter : BrowserRouter;
function GuestNotice({ page }) {
  const [ready, setReady] = state(false);
  const { prefs } = useApp();
  useEffect(() => {
    import("./services/guest").then((m) => m.available()).then(setReady);
  }, []);
  const so = prefs.language === "so";
  return (
    <div className="guest-note">
      <strong>{so ? "Tijaabo" : "Live demo"}</strong>
      <div>
        {so
          ? "Xogtu waxay ku jirtaa tab-kan oo keliya. Ha gelin xog gaar ah."
          : "Sample workspace · Changes stay in this tab. Use fictional data."}
        <div>
          {ready
            ? so
              ? "AI Ingiriisi ah ayaa diyaar ah."
              : "On-device AI available in English. Check generated answers."
            : so
              ? "AI lama heli karo. Isku day imtixaanka iyo kaararka."
              : "Browser AI unavailable. Try the sample quiz or flashcards."}{" "}
          <a
            href="https://github.com/hafsaZtudIO/garaad-ai#readme"
            target="_blank"
            rel="noopener noreferrer"
          >
            {so ? "Hagaha Ollama" : "Ollama setup"} ↗
          </a>
        </div>
      </div>
      {page === "dashboard" && (
        <NavLink className="primary" to="/app/quizzes">
          {so ? "Imtixaan" : "Try a quiz"} →
        </NavLink>
      )}
    </div>
  );
}
function Shell() {
  let { page } = useParams(),
    [collapsed, toggle] = state(false),
    { t, user, prefs, prefer, logout } = useApp();
  if (!user) return <Navigate to="/login" />;
  let index = keys.indexOf(page);
  if (index < 0) return <Navigate to="/app/dashboard" />;
  return (
    <div className={"shell " + (collapsed ? "toggle" : "")}>
      <aside>
        <Brand />
        {keys.map((key, i) => {
          let Icon = icons[i];
          return (
            <NavLink key={key} onClick={() => toggle(false)} to={"/app/" + key}>
              <Icon />
              {t(names[i])}
            </NavLink>
          );
        })}
        <button onClick={logout}>
          <LogOut />
          {guest
            ? prefs.language === "so"
              ? "Dib u bilow"
              : "Reset demo"
            : t("Logout")}
        </button>
      </aside>
      <main>
        <header>
          <button aria-label="Menu" onClick={() => toggle(!collapsed)}>
            <Menu />
          </button>
          <b>{t(names[index])}</b>
          <div className="push" />
          <button
            aria-label="Theme"
            onClick={() =>
              prefer({ theme: prefs.theme === "light" ? "dark" : "light" })
            }
          >
            {prefs.theme === "light" ? <Moon /> : <Sun />}
          </button>
          <Language />
          <Link className="avatar" to="/app/settings">
            {user.avatar || user.first_name[0]}
          </Link>
        </header>
        <article key={page}>
          {guest && <GuestNotice page={page} />}
          {index === 0 || index === 7 ? (
            <Dashboard analytics={index === 7} />
          ) : index === 9 ? (
            <Settings />
          ) : index === 1 ? (
            <Chat />
          ) : (
            <Library page={page} />
          )}
        </article>
        <Timer />
      </main>
    </div>
  );
}
function ProgressNotice() {
  const { t } = useApp();
  const [elapsed, setElapsed] = state(0);
  useEffect(() => {
    const start = Date.now(),
      timer = setInterval(
        () => setElapsed(Math.floor((Date.now() - start) / 1000)),
        1000,
      );
    return () => clearInterval(timer);
  }, []);
  return elapsed >= 2 ? (
    <div className="toast" style={{ pointerEvents: "none" }} role="status">
      {t("Working…")} {elapsed}s
    </div>
  ) : null;
}
function App() {
  let [user, setUser] = state(null),
    [prefs, set] = state({
      language: guest ? "en" : localStorage.lang || "en",
      theme: "light",
    }),
    [db, update] = state({}),
    [ready, start] = state(false),
    [error, warn] = state(""),
    [busy, loading] = state(false),
    [toast, say] = state("");
  let t = (k) => (prefs.language === "so" ? so : en)[k] || k;
  async function run(fn, message) {
    warn("");
    loading(true);
    try {
      await fn();
      if (message) {
        say(t(message));
        setTimeout(() => say(""), 2500);
      }
      return true;
    } catch (e) {
      let data = e.response?.data;
      if (e.code === "ECONNABORTED")
        data = {
          detail: "Request timed out. Try a shorter question or fewer items.",
        };
      warn(
        typeof data === "object"
          ? Object.values(data)
              .flat()
              .map((x) => (typeof x === "object" ? JSON.stringify(x) : x))
              .join(" • ")
          : "Cannot reach Django. Start the backend.",
      );
      return false;
    } finally {
      loading(false);
    }
  }
  async function reload() {
    let entries = await Promise.all(
      [...keys.slice(1, 7), "goals", "flashcards", "quiz-attempts"].map(
        async (key) => [key, await list(key)],
      ),
    );
    update({ ...Object.fromEntries(entries), stats: await api("dashboard") });
  }
  async function enter() {
    let u = await api("auth/me"),
      p = await api("preferences");
    await reload();
    set(p);
    setUser(u);
  }
  useEffect(() => {
    auth("refresh")
      .then(() => run(enter))
      .catch(() => {})
      .finally(() => start(true));
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    document.documentElement.lang = prefs.language;
    if (!guest) localStorage.lang = prefs.language;
  }, [prefs]);
  function prefer(p) {
    set({ ...prefs, ...p });
    if (user) run(() => api("preferences", p, "patch"));
  }
  function save(path, data, method) {
    return run(async () => {
      await api(path, data, method);
      await reload();
    }, "Saved");
  }
  function remove(path) {
    return (
      window.confirm(t("Delete this item and its dependent records?")) &&
      save(path, {}, "delete")
    );
  }
  function logout() {
    if (guest) {
      if (confirm("Reset this tab and restore sample data?"))
        import("./services/guest").then((m) => m.reset());
      return;
    }
    run(async () => {
      await auth("logout");
      location.assign("/");
    });
  }
  return (
    <Context.Provider
      value={{
        user,
        db,
        putRecord: (key, row) =>
          update((old) => ({
            ...old,
            [key]: [row, ...old[key].filter((x) => x.id !== row.id)],
          })),
        prefs,
        t,
        prefer,
        save,
        remove,
        enter,
        reload,
        logout,
        busy,
        run,
      }}
    >
      {busy && (
        <>
          <div className="loading" />
          <ProgressNotice />
        </>
      )}
      {error && (
        <button role="alert" className="toast error" onClick={() => warn("")}>
          {t(error)} ×
        </button>
      )}
      {toast && <div className="toast">{toast}</div>}
      {!ready ? (
        <div className="skeleton" />
      ) : (
        <Routes>
          {guest ? (
            <Route
              path="*"
              element={<Navigate replace to="/app/dashboard" />}
            />
          ) : (
            <>
              {" "}
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Login register />} />
              <Route path="*" element={<Navigate to="/" />} />
            </>
          )}
          <Route path="/app/:page" element={<Shell />} />
        </Routes>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <Router>
    <App />
  </Router>,
);
