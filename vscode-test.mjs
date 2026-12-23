export default {
  files: "out/test/vscode/**/*.test.js",
  workspaceFolder: ".",
  useInstallation: process.env.VSCODE_EXECUTABLE_PATH
    ? { fromPath: process.env.VSCODE_EXECUTABLE_PATH }
    : undefined,
};
