import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    fs: {
      allow: [".", "../media/marketplace-chat-tree.png", "../media/marketplace-account-quota.png"],
    },
  },
  build: {
    sourcemap: true,
  },
});
