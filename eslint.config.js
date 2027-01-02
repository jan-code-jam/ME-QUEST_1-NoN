import globals from "globals";

const sharedRules = {
  "no-undef": "error",
};

export default [
  {
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        Phaser: "readonly",
      },
    },
    rules: sharedRules,
  },
  {
    files: ["tests/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
    },
    rules: sharedRules,
  },
];
