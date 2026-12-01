import js from "@eslint/js";
import globals from "globals";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  // Ignore dependencies and generated reports.
  globalIgnores(["node_modules/**", "coverage/**", "dist/**"]),

  // Check library source code and tests.
  {
    files: ["src/**/*.js", "tests/**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: {
        ...globals.node,
      },
      ecmaVersion: "latest",
      sourceType: "module",
    },
  },
]);
