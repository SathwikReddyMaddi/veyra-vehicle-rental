import react from "eslint-plugin-react";
import globals from "globals";
export default [
  {
    files: ["src/**/*.jsx", "src/**/*.js"],
    plugins: { react },
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "react/jsx-uses-vars": "error",
      "react/jsx-uses-react": "error",
      "no-unused-vars": "error",
      "no-undef": "error",
    },
  },
];
