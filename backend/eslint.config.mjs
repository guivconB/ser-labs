import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";

export default defineConfig([
  { files: ["**/*.{js,mjs,cjs,jsx}"], plugins: { js }, extends: ["js/recommended"], languageOptions: { globals: globals.node } },
  // Testes: libera describe/it/expect (o objeto `jest` é importado de @jest/globals por causa do ESM)
  { files: ["tests/**/*.js"], languageOptions: { globals: { ...globals.node, ...globals.jest } } },
  { ignores: ["coverage/"] },
]);
