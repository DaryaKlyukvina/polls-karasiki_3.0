/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API и WebSocket проксируются на бэкенд: фронт и API работают с одного адреса,
// поэтому cookie гостя (voter_token) отправляется без настройки CORS.
const target = process.env.API_TARGET ?? "http://localhost:18083";

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // React и роутер меняются редко — отдельный файл остаётся в кэше браузера после обновлений приложения.
        codeSplitting: {
          groups: [
            { name: "vendor", test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            // Генератор QR — отдельный файл с понятным именем, грузится только в окне «Поделиться».
            { name: "qrcode", test: /node_modules[\\/](qrcode|dijkstrajs|pngjs)[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": { target, changeOrigin: false },
      "/media": { target, changeOrigin: false },
      "/ws": { target, ws: true, changeOrigin: false },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      "/api": { target, changeOrigin: false },
      "/media": { target, changeOrigin: false },
      "/ws": { target, ws: true, changeOrigin: false },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
});
