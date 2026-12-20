// Separate, tab-scoped guest adapter. No credentials, analytics beacons or remote API calls.
const key = "garaad:visitor:v1";
const now = () => new Date().toISOString();
const timestamp = now();
const sample = (id, data) => ({
  id,
  created: timestamp,
  updated: timestamp,
  ...data,
});
const concepts = [
  ["Primary key", "Uniquely identifies a row in a table."],
  ["Foreign key", "Links a record to a key in another table."],
  ["SELECT", "Retrieves data from a table."],
  ["INSERT", "Adds new rows to a table."],
  ["UPDATE", "Changes existing rows in a table."],
];
function seed() {
  return {
    next: 100,
    preferences: {
      theme: "light",
      language: "en",
      daily: 60,
      focus: 25,
      short: 5,
      long: 15,
    },
    subjects: [
      sample(1, {
        name: "Database Systems",
        description: "Practice SQL and relational design",
        icon: "💻",
        color: "#7c3aed",
      }),
    ],
    notes: [
      sample(2, {
        subject: 1,
        title: "SQL essentials",
        pinned: true,
        summary: "",
        content:
          "## Relational databases\n\nA table organizes data into rows and columns. Each row describes a record, and each column stores one attribute.\n\n" +
          concepts.map(([a, b]) => "- **" + a + "** — " + b).join("\n") +
          "\n\nTry the **SQL quick check** quiz or flip through the **Database terms** deck.",
      }),
    ],
    quizzes: [
      sample(3, {
        title: "SQL quick check",
        subject: 1,
        difficulty: "Easy",
        questions: concepts.map(([term, definition], i) => ({
          text: definition + " Which term fits?",
          options: [0, 1, 2, 3].map(
            (j) => concepts[(i + j - (i % 4) + 5) % 5][0],
          ),
          correct: i % 4,
          explanation: term + " — " + definition,
        })),
      }),
    ],
    decks: [
      sample(4, {
        title: "Database terms",
        subject: 1,
        description: "Five essential concepts",
      }),
    ],
    flashcards: concepts.map(([front, back], i) =>
      sample(5 + i, { deck: 4, front, back, mastered: false }),
    ),
    conversations: [],
    goals: [],
    "study-sessions": [],
    "quiz-attempts": [],
  };
}
let db = seed();
try {
  db = JSON.parse(sessionStorage.getItem(key)) || db;
} catch {}
function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(db));
  } catch {
    fail("Tab storage unavailable. Changes may be lost on reload.");
  }
}
function fail(detail) {
  throw Object.assign(new Error(detail), { response: { data: { detail } } });
}
export function reset() {
  sessionStorage.removeItem(key);
  location.replace(location.pathname + "?reset=" + Date.now() + "#/app/dashboard");

}
export async function auth(action) {
  if (action !== "refresh")
    fail("Account access is disabled in the guest demo.");
}
export async function list(name) {
  return structuredClone(db[name]);
}
function insert(name, data) {
  const row = sample(db.next++, { ...data, updated: now() });
  db[name].unshift(row);
  return row;
}
function stats() {
  const attempts = db["quiz-attempts"];
  return {
    subjects: db.subjects.length,
    notes: db.notes.length,
    quizzes: attempts.length,
    average: attempts.length
      ? Math.round(
          attempts.reduce((sum, x) => sum + (100 * x.score) / x.total, 0) /
            attempts.length,
        )
      : null,
    flashcards: db.flashcards.length,
    minutes: db["study-sessions"].reduce(
      (sum, x) => sum + (x.status === "Completed" ? Number(x.actual) : 0),
      0,
    ),
  };
}
export async function available() {
  try {
    return (await globalThis.LanguageModel?.availability()) === "available";
  } catch {
    return false;
  }
}
async function infer(prompt, language, onText) {
  if (!(await available()))
    fail(
      "This demo needs an already installed browser AI model. Try the sample quiz and flashcards, or run GaraadAI locally with Ollama.",
    );
  if (language === "so")
    fail(
      "Somali AI is available in the local Ollama edition. Choose English for browser AI.",
    );
  let session;
  try {
    const signal = AbortSignal.timeout(90000);
    session = await globalThis.LanguageModel.create({
      signal,
      initialPrompts: [
        {
          role: "system",
          content:
            "You are GaraadAI. Explain concepts clearly and concisely in English. Acknowledge uncertainty.",
        },
      ],
    });
    let result = "";
    for await (const chunk of session.promptStreaming(prompt, { signal })) {
      result += chunk;
      onText?.(result);
    }
    if (!result.trim()) throw Error();
    return result;
  } catch {
    fail("Browser AI could not finish. Try a shorter English prompt.");
  } finally {
    session?.destroy();
  }
}
export async function streamReply(path, data, onText) {
  const [name, id, action] = path.split("/");
  const row = db[name].find((r) => r.id === +id);
  if (name === "notes") {
    const result = await infer(
      data.task + " the following note:\n" + row.content,
      data.language,
      onText,
    );
    if (data.task === "Summarize") row.summary = result;
    persist();
    return result;
  }
  const history =
    action === "regenerate"
      ? row.messages.slice(0, -1)
      : [...row.messages, { role: "user", content: data.content }];
  const result = await infer(
    history
      .slice(-8)
      .map((m) => m.role + ": " + m.content)
      .join("\n"),
    row.language,
    onText,
  );
  row.messages = [...history, { role: "assistant", content: result }];
  row.updated = now();
  persist();
  return result;
}
async function generate(name, data) {
  const count = data.count || 5;
  const source =
    db.notes.find((n) => n.id === +data.note)?.content || data.topic;
  const quiz = name === "quizzes";
  const binary = data.kind === "True or false";
  const format = quiz
    ? '{"text":"question","options":["choice","choice"],"correct":0,"explanation":"why"}'
    : '{"front":"question","back":"answer"}';
  const raw = await infer(
    "Return only a JSON array of " +
      count +
      " distinct " +
      (quiz
        ? (data.difficulty || "Easy") +
          " " +
          (data.kind || "multiple choice") +
          " quiz questions with a zero-based correct index"
        : "flashcards") +
      ". Each object follows " +
      format +
      ". " +
      (quiz
        ? binary
          ? "Use True and False options."
          : "Use four distinct options."
        : "") +
      " Source: " +
      source,
    data.language,
  );
  let rows;
  try {
    rows = JSON.parse(raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1));
  } catch {}
  const valid = (x) => typeof x === "string" && x.trim();
  if (
    !Array.isArray(rows) ||
    rows.length !== count ||
    !rows.every(
      (x) =>
        x &&
        (quiz
          ? valid(x.text) &&
            Array.isArray(x.options) &&
            x.options.length === (binary ? 2 : 4) &&
            x.options.every(valid) &&
            new Set(x.options).size === x.options.length &&
            Number.isInteger(x.correct) &&
            x.correct >= 0 &&
            x.correct < x.options.length &&
            valid(x.explanation)
          : valid(x.front) && valid(x.back)),
    )
  )
    fail(
      "The browser model returned invalid study items. Try fewer items or create them manually.",
    );
  if (quiz) return insert(name, { ...data, questions: rows });
  const deck =
    data.deck ||
    insert("decks", { title: data.title, subject: data.subject }).id;
  rows.forEach(({ front, back }) =>
    insert("flashcards", { deck, front, back }),
  );
  return {};
}
export async function api(path, input, method = input ? "post" : "get") {
  const data = structuredClone(input || {});
  if (path === "auth/me") return { first_name: "Guest", avatar: "G" };
  if (path === "dashboard" || path === "analytics") return stats();
  if (path === "preferences") {
    if (method === "patch") {
      Object.assign(db.preferences, data);
      persist();
    }
    return { ...db.preferences };
  }
  const [name, id, action] = path.split("/");
  const row = db[name]?.find?.((x) => x.id === +id);
  let result;
  if (id === "generate") result = await generate(name, data);
  else if (action === "submit") {
    const results = row.questions.map((q, i) => ({
      answer: q.options[q.correct],
      correct: data.answers[i] === q.correct,
      explanation: q.explanation,
    }));
    const score = results.filter((a) => a.correct).length;
    insert("quiz-attempts", {
      quiz: row.id,
      score,
      total: results.length,
      answers: data.answers,
    });
    result = { results, score };
  } else if (action === "review") {
    row.mastered = data.mastered;
    row.due = new Date(
      Date.now() + 86400000 * (row.mastered ? 7 : 1),
    ).toISOString();
    result = row;
  } else if (method === "delete") {
    db[name] = db[name].filter((x) => x.id !== +id);
    if (name === "subjects")
      for (const collection of ["notes", "quizzes", "decks", "study-sessions"])
        for (const x of db[collection]) if (x.subject === +id) x.subject = null;
    if (name === "decks")
      db.flashcards = db.flashcards.filter((x) => x.deck !== +id);
    if (name === "quizzes")
      db["quiz-attempts"] = db["quiz-attempts"].filter((x) => x.quiz !== +id);
  } else if (method === "patch") {
    Object.assign(row, data, { updated: now() });
    result = row;
  } else if (method === "post") {
    if (name === "conversations") data.messages = [];
    if (data.timer_id && db[name].some((x) => x.timer_id === data.timer_id))
      return {};
    if (name === "study-sessions") {
      data.status ||= "Planned";
      data.priority ||= "Medium";
    }
    if (
      name === "quizzes" &&
      data.questions.some((q) => new Set(q.options).size !== q.options.length)
    )
      fail("Answer choices must be distinct.");
    result = insert(name, data);
  } else return structuredClone(row);
  persist();
  return structuredClone(result);
}
