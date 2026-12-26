import { readFile, realpath, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const imageExtension = /\.(?:png|jpe?g|gif|webp)$/i;
const maxImageBytes = 5 * 1024 * 1024;

function inside(root: string, file: string) {
  const relative = path.relative(root, file);
  return !!relative && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

function under(dir: string, child: string) {
  return !path.relative(dir, child) || inside(dir, child);
}

function screenshot(root: string, file: string) {
  return /^octoai-[\w.-]+(?:[/\\]|$)/i.test(path.relative(root, file));
}

export function parseTarget(href: string) {
  if (typeof href !== "string" || !href || href.length > 4096) return;
  try { return decodeTarget(href); } catch { return; }
}

function decodeTarget(href: string) {
  const [raw, fragment] = href.split(/[?#]/, 2);
  let name = decodeURIComponent(raw.replace(/^file:\/\/(?=\/)/i, "")).replace(/\\/g, "/");
  const suffix = name.match(/:(\d+)(?::(\d+))?$/);
  if (suffix) name = name.slice(0, -suffix[0].length);
  const position = fragment?.match(/^L(\d+)(?:C(\d+))?/i) ?? suffix;
  if (process.platform === "win32") name = name.replace(/^\/(?=[a-z]:\/)/i, "");
  const rest = process.platform === "win32" ? name.replace(/^[a-z]:\//i, "") : name;
  if (!name || name.startsWith("//") || /[:\x00-\x1f\u007f\u202a-\u202e\u2066-\u2069]/.test(rest)) return;
  if (process.platform === "win32" && (name.startsWith("/") || /[<>|"*]/.test(rest))) return;
  return { name, line: Number(position?.[1]) || 0, column: Number(position?.[2]) || 1 };
}

// Only follow links inside this chat's folders. Check both the requested path
// and its real destination so that a symlink can't expand the allowed roots.
export async function resolveMarkdownFile(href: string, roots: string[], preview: boolean) {
  const target = parseTarget(href);
  return target && trustedFile(target, roots, preview);
}

async function trustedFile(target: NonNullable<ReturnType<typeof parseTarget>>, roots: string[], preview: boolean) {
  if (preview && !imageExtension.test(target.name)) return;
  const { name, line, column } = target;
  const folders = roots.map(root => ({ root, temporary: false }));
  // Screenshots produced during local checks can live in Infinite AI Workflow's temp folders.
  if (path.isAbsolute(name) && imageExtension.test(name)) folders.push({ root: tmpdir(), temporary: true });
  for (const { root, temporary } of folders) {
    if (!path.isAbsolute(root) || /^[/\\]{2}/.test(root)) continue;
    try {
      // On Windows TEMP may use a short (8.3) name while chat links use the full name.
      const base = await realpath(root);
      const candidate = path.resolve(root, name);
      const parent = inside(root, candidate) ? root : base;
      if (!inside(parent, candidate) || (temporary && !screenshot(parent, candidate))) continue;
      const file = await realpath(candidate);
      if (!inside(base, file)) continue;
      if (temporary && !screenshot(base, file)) continue;
      if ((temporary || preview) && !imageExtension.test(file)) continue;
      const info = await stat(file);
      if (!info.isFile() || (preview && info.size > maxImageBytes)) continue;
      return { file, line, column };
    } catch { /* The same relative path may exist in a second working folder. */ }
  }
}

type LinkTarget = { file: string; line: number; column: number; directory: boolean; external: boolean; html: boolean };
type LinkFailure = { error: "invalid" | "missing" | "unavailable"; path: string };

// Only explicit link actions may reach this fallback. Automatic previews must
// never probe an arbitrary path or request access on behalf of a message.
export async function inspectMarkdownLink(href: string, roots: string[]): Promise<LinkTarget | LinkFailure> {
  const target = parseTarget(href);
  if (!target) return { error: "invalid", path: typeof href === "string" ? href.slice(0, 4096) : "" };
  // Check both extensions in case a link points to a different file type.
  const html = (file: string) => /\.html?$/i.test(target.name) && /\.html?$/i.test(file);
  const allowed = await trustedFile(target, roots, false);
  if (allowed) return { ...allowed, directory: false, external: false, html: html(allowed.file) };

  const { name, line, column } = target;
  const local = (file: string) => path.isAbsolute(file) && !/^[/\\]{2}/.test(file);
  const folders = roots.filter(local);
  const paths = path.isAbsolute(name) ? [path.normalize(name)] : folders.map(root => path.resolve(root, name));
  if (!paths.length) return { error: "unavailable", path: name };
  let failure: LinkFailure = { error: "missing", path: paths.join("\n") };
  let outside: LinkTarget | undefined;
  for (const candidate of paths) {
    try {
      const file = await realpath(candidate);
      if (!local(file)) return { error: "invalid", path: candidate };
      const info = await stat(file);
      if (!info.isFile() && !info.isDirectory()) return { error: "unavailable", path: candidate };
      if (info.isDirectory()) {
        for (const root of folders) {
          const base = await realpath(root).catch(() => undefined);
          if (!base) continue;
          if ((under(root, candidate) || under(base, candidate)) && under(base, file)) {
            return { file, line, column, directory: true, external: false, html: false };
          }
        }
      }
      outside ??= { file, line, column, directory: info.isDirectory(), external: true, html: info.isFile() && html(file) };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT" && code !== "ENOTDIR") failure = { error: "unavailable", path: candidate };
    }
  }
  return outside ?? failure;
}

export async function markdownImage(href: string, roots: string[]): Promise<string | undefined> {
  const resolved = await resolveMarkdownFile(href, roots, true);
  if (!resolved) return;
  const data = await readFile(resolved.file).catch(() => undefined);
  if (!data || data.length > maxImageBytes) return;
  let type: string;
  if (data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) type = "png";
  else if (data.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) type = "jpeg";
  else if (/^GIF8[79]a$/.test(data.toString("latin1", 0, 6))) type = "gif";
  else if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") type = "webp";
  else return;
  return "data:image/" + type + ";base64," + data.toString("base64");
}
