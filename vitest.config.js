import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        coverage: {
            provider: "v8",

            // Include all source files, even if tests do not import them.
            include: ["src/**/*.js"],

            // Exclude generated files and dependencies.
            exclude: ["node_modules/**", "coverage/**"],

            // Generate terminal, HTML and machine-readable reports.
            reporter: ["text", "html", "json-summary", "lcov"],

            // Require at least 70% coverage for every metric.
            thresholds: {
                statements: 70,
                branches: 70,
                functions: 70,
                lines: 70
            }
        }
    }
});
