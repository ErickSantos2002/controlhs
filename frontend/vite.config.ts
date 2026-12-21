/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  root: ".", // garante que a raiz é o diretório atual (opcional, só para evitar erros)
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'https://authapicontrolhs.healthsafetytech.com',
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/api/, ''),
      }
    }
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  test: {
    // jsdom: os testes usam localStorage, sessionStorage e window.location.
    environment: "jsdom",
    restoreMocks: true,
    // Do Node 25 em diante o Node define um `localStorage` global que esconde
    // o do jsdom; desligar o Web Storage do Node devolve o do jsdom (mesma
    // correção do ChamadosHS).
    execArgv: ["--no-experimental-webstorage"],
  },
});
