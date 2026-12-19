import { createServer } from "vite";
const server = await createServer({ server: { strictPort: true, port: 5173 } });
await server.listen();
try {
  const { spawn } = await import("node:child_process");
  process.exitCode = await new Promise((resolve, reject) =>
    spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
      stdio: "inherit",
    })
      .on("error", reject)
      .on("exit", (code) => resolve(code ?? 1)),
  );
} finally {
  await server.close();
}
