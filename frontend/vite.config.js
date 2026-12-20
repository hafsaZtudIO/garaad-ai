import { fileURLToPath } from "node:url";
export default ({ mode }) =>
  mode === "demo"
    ? {
        base: "./",
        resolve: {
          alias: [
            {
              find: /^\.\/services\/api$/,
              replacement: fileURLToPath(
                new URL("./src/services/guest.js", import.meta.url),
              ),
            },
          ],
        },
        build: { outDir: "demo-dist" },
      }
    : {};
