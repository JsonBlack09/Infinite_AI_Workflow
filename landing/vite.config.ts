import { fileURLToPath } from "node:url";
import { defineConfig, normalizePath } from "vite";
import react from "@vitejs/plugin-react";

const icon = normalizePath(fileURLToPath(new URL("../media/icon.png", import.meta.url)));

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "extension-icon",
      apply: "serve",
      transformIndexHtml(html) {
        // The favicon lives outside the dev server root. The build hashes it automatically.
        return html.replace("../media/icon.png", `/@fs/${icon}`);
      },
    },
  ],
  clearScreen: false,
  server: {
    fs: {
      allow: [
        ".", icon, "../media/marketplace-chat-tree.png", "../media/marketplace-account-quota.png",
        "../webview/src/support-octopus.webp",
      ],
    },
  },
});
