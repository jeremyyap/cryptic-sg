import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { buttonColour, signColour, tilePath } from "./lambda/tiles.mjs";

// Puts the player's styles in its page and preloads its fonts, so that the
// page has its colours and its loading screen from the first paint, without
// waiting for another file.
const inlineStyles: Plugin = {
  name: "inline-styles",
  transformIndexHtml: {
    order: "post",
    handler(html, { bundle, path }) {
      if (!bundle || path !== "/index.html") {
        return html;
      }
      const fonts = Object.keys(bundle)
        .filter((file) => /-latin-(wght|400)-normal-.*\.woff2$/.test(file))
        .map(
          (file) =>
            `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${file}">`,
        );
      return html.replace(
        /<link rel="stylesheet"[^>]* href="\/([^"]+)">/g,
        (_, file: string) => {
          const css = bundle[file];
          if (css?.type !== "asset") {
            throw new Error(`${file} isn't in the build`);
          }
          return [...fonts.splice(0), `<style>${css.source}</style>`].join(
            "\n    ",
          );
        },
      );
    },
  },
};

// index.html's loading screen has the day's tiles and colours, for each day of
// the week from Sunday. 1 January 2023 was a Sunday.
const dayColours: Plugin = {
  name: "day-colours",
  transformIndexHtml: (html) =>
    html.replace("__DAY_COLOURS__", () =>
      JSON.stringify(
        Array.from({ length: 7 }, (_, day) => {
          const date = `2023-01-0${day + 1}`;
          return {
            tiles: `url("/${tilePath(date)}")`,
            sign: signColour(date),
            buttons: buttonColour(date),
          };
        }),
      ),
    ),
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), inlineStyles, dayColours],
  build: {
    // The site's fonts stay out of the styles, which are in the page itself.
    assetsInlineLimit: (file) =>
      file.includes("@fontsource") ? false : undefined,
    rollupOptions: {
      // The player, and the editor at /editor/ (its own entry, so its code
      // never loads for players).
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        editor: resolve(import.meta.dirname, "editor/index.html"),
      },
    },
  },
  server: {
    // Its own port, so that Xword SG can run beside it.
    port: 5174,
    proxy: {
      "/api": { target: "https://cryptic.jeremyy.dev", changeOrigin: true },
    },
  },
});
