import { test, expect } from "@playwright/test";
test("Student workflow", async ({ page: p }) => {
  p.on("pageerror", (e) => console.log(e.message));
  let button = (name) => p.getByRole("button", { name, exact: true }),
    click = (name) => button(name).click(),
    fill = (k, v) => p.locator('input[name="' + k + '"]').fill(v),
    link = (name) => p.getByRole("link", { name, exact: true }).first().click();
  async function sizes(name) {
    for (let width of [375, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      await p.waitForTimeout(180);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
        name + width,
      ).toBeLessThanOrEqual(width);
      if (name === "landing" || name === "dashboard")
        await p.screenshot({ path: "../screenshots/" + name + width + ".png" });
    }
  }
  await p.goto("/");
  await p.locator("h1").waitFor();
  await sizes("landing");
  await p.goto("/app/dashboard");
  await expect(p).toHaveURL(/login/);
  await link("Register");
  let id = "student" + Date.now(),
    password = crypto.randomUUID();
  for (let [k, v] of Object.entries({
    first_name: "Student",
    username: id,
    email: id + "@example.org",
    password,
    confirm: password,
  }))
    await fill(k, v);
  await click("Register");
  await p.locator(".welcome").waitFor();
  await sizes("dashboard");
  await click("Theme");
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await p.getByLabel("Language", { exact: true }).selectOption("so");
  await expect(p.getByText("Soo dhowow", { exact: false })).toBeVisible();
  await p.getByLabel("Language", { exact: true }).selectOption("en");
  await link("My Subjects");
  await click("+ Create");
  await p.locator(".editor input[type=text]").fill("Algebra");
  await click("Save");
  await p.getByText("📚 Algebra").waitFor();
  async function create(section, title) {
    await link(section);
    await click("+ Create");
    await p.locator(".editor input[type=text]").first().fill(title);
  }
  await create("Smart Notes", "Lecture");
  await p.locator("textarea").fill("Linear algebra");
  await p
    .getByLabel("Subject", { exact: true })
    .selectOption({ label: "Algebra" });
  await click("Save");
  await click("Open →");
  await expect(p.getByText("Linear algebra")).toBeVisible();
  await create("Flashcards", "Deck");
  await click("Save");
  await click("Open →");
  await click("+ Create");
  await p.locator("textarea").first().fill("Front side");
  await p.locator("textarea").last().fill("Back side");
  await click("Save");
  await click("Front side");
  await expect(button("Back side")).toBeVisible();
  await click("Mastered");
  await create("Quizzes", "Practice");
  await p.getByLabel("Question", { exact: true }).fill("2+2?");
  await p.getByLabel("Option 0").fill("4");
  await p.getByLabel("Option 1").fill("5");
  await click("Save");
  await click("Open →");
  await p.getByLabel("4", { exact: true }).check();
  await click("Submit");
  await p.getByText(/100%/).waitFor();
  await create("Study Planner", "Revision");
  await p.locator("input[type=datetime-local]").fill("2026-01-01T10:00");
  await click("Save");
  await click("Complete");
  await p.getByText(/25 min.*Completed/).waitFor();
  await link("AI Tutor");
  await sizes("chat");
  await click("Logout");
  await link("Login");
  await fill("username", id);
  await fill("password", "bad");
  await click("Login");
  await expect(p.getByRole("alert")).toContainText("Invalid");
  await fill("password", password);
  await click("Login");
  await p.locator(".welcome").waitFor();
  await p.reload();
  await p.locator(".welcome").waitFor();
});
