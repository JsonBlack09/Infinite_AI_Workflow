// VS Code discovers package.nls.<language>.json beside package.json in a
// development checkout and in the installed VSIX. Keep the sources together.
import { copyFile, readdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const source = new URL("locales/manifest/", root);
const files = await readdir(source);
for (const name of files.filter(name => /^[a-z]+(?:-[a-z]+)?\.json$/.test(name))) {
  await copyFile(new URL(name, source), new URL("package.nls." + name, root));
}
