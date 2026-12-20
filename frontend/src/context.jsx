import React, { useContext, createContext } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  Sparkles,
  Library,
  NotebookPen,
  ListChecks,
  Layers,
  CalendarDays,
  ChartColumn,
  Settings,
  Target,
} from "lucide-react";
export const Context = createContext({});
export const useApp = () => useContext(Context);
export const keys = [
  "dashboard",
  "conversations",
  "subjects",
  "notes",
  "quizzes",
  "decks",
  "study-sessions",
  "analytics",
  "goals",
  "settings",
];
export const names = [
  "Dashboard",
  "AI Tutor",
  "My Subjects",
  "Smart Notes",
  "Quizzes",
  "Flashcards",
  "Study Planner",
  "Progress",
  "Learning goals",
  "Settings",
];
export const icons = [
  LayoutDashboard,
  Sparkles,
  Library,
  NotebookPen,
  ListChecks,
  Layers,
  CalendarDays,
  ChartColumn,
  Target,
  Settings,
];
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img width="38" src={import.meta.env.BASE_URL + "favicon.svg"} alt="" />
      <strong>
        Garaad<span>AI</span>
      </strong>
    </Link>
  );
}
export function Language() {
  let { prefs, prefer } = useApp();
  return (
    <select
      aria-label="Language"
      value={prefs.language}
      onChange={(e) => prefer({ language: e.target.value })}
    >
      <option value="en">EN</option>
      <option value="so">SO</option>
    </select>
  );
}
