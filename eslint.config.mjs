import { defineConfig, globalIgnores } from "eslint/config";
import vitest from "@vitest/eslint-plugin";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";
import jestDom from "eslint-plugin-jest-dom";
import jsxA11y from "eslint-plugin-jsx-a11y";
import playwright from "eslint-plugin-playwright";
import sonarjs from "eslint-plugin-sonarjs";
import testingLibrary from "eslint-plugin-testing-library";
import tseslint from "typescript-eslint";

const MAX_COGNITIVE_COMPLEXITY = 10;
const MAX_FUNCTION_LINES = 60;
const MAX_FILE_LINES = 150;
const MAX_PARAMS = 3;

export default defineConfig([
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" } },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
  ...nextVitals,
  ...nextTs,
  { rules: jsxA11y.flatConfigs.strict.rules },
  sonarjs.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    extends: [...tseslint.configs.strictTypeChecked, ...tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/array-type": [
        "error",
        { default: "array-simple", readonly: "array-simple" },
      ],
      "sonarjs/cognitive-complexity": ["error", MAX_COGNITIVE_COMPLEXITY],
      "max-lines-per-function": [
        "error",
        { max: MAX_FUNCTION_LINES, skipBlankLines: true, skipComments: true },
      ],
      "max-lines": ["error", { max: MAX_FILE_LINES, skipBlankLines: true, skipComments: true }],
      "max-params": ["error", MAX_PARAMS],
      "no-nested-ternary": "error",
      "no-console": "error",
      eqeqeq: ["error", "always"],
      "prefer-const": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-unnecessary-condition": "error",
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    files: ["tests/**/*.ts", "tests/**/*.tsx"],
    rules: {
      "max-lines": "off",
      "max-lines-per-function": "off",
      "sonarjs/no-nested-functions": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-unsafe-class-instance-assignment": "off",
    },
  },
  {
    ...vitest.configs.recommended,
    files: ["tests/unit/**", "tests/api/**", "tests/components/**", "tests/*.ts"],
    rules: { ...vitest.configs.recommended.rules },
  },
  {
    ...testingLibrary.configs["flat/react"],
    files: ["tests/components/**/*.{ts,tsx}"],
    rules: {
      ...testingLibrary.configs["flat/react"].rules,
      "testing-library/no-unnecessary-act": "off",
      "testing-library/prefer-presence-queries": "off",
      "testing-library/render-result-naming-convention": "off",
    },
  },
  {
    // Legacy tests that still query the DOM structure or branch around expects; new tests get the
    // strict rules. Burn this list down rather than adding to it.
    files: [
      "tests/components/ui/Icons.test.tsx",
      "tests/components/ui/LoadingPlaceholder.test.tsx",
      "tests/components/ui/Alert.test.tsx",
      "tests/components/plan/RoutineList.test.tsx",
      "tests/components/plan/PlanWorkspace.test.tsx",
      "tests/components/plan/IndoorHacks.test.tsx",
      "tests/components/plan/HealthGuidance.test.tsx",
      "tests/components/plan/ForecastStrip.test.tsx",
      "tests/components/summary/PlanSummary.test.tsx",
      "tests/components/intake/IntakeForm.test.tsx",
      "tests/components/SavedPlanNotice.test.tsx",
    ],
    rules: { "testing-library/no-node-access": "off", "testing-library/no-container": "off" },
  },
  { files: ["tests/unit/intakeForm.test.ts"], rules: { "vitest/no-conditional-expect": "off" } },
  {
    ...jestDom.configs["flat/recommended"],
    files: ["tests/components/**/*.{ts,tsx}"],
  },
  {
    ...playwright.configs["flat/recommended"],
    files: ["tests/e2e/**/*.ts"],
    rules: {
      ...playwright.configs["flat/recommended"].rules,
      "playwright/expect-expect": [
        "error",
        { assertFunctionNames: ["expect", "expectNoViolations"] },
      ],
    },
  },
  {
    files: ["*.config.ts", "*.config.mjs", "*.setup.ts"],
    rules: { "@typescript-eslint/no-unsafe-assignment": "off" },
  },
  prettier,
  // eslint-config-prettier turns `curly` off; "all" never conflicts with Prettier, so restore it.
  { rules: { curly: ["error", "all"] } },
]);
