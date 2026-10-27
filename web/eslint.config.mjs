import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

export default [
  ...nextCoreWebVitals,
  {
    rules: {
      "react/no-unescaped-entities": "warn",
      // New in eslint-plugin-react-hooks 7 (React Compiler checks). They flag existing
      // effect and ref patterns across many screens; reported as warnings until those
      // screens are refactored, so lint keeps failing only on real errors.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
];
