import assert from "node:assert/strict";
import test from "node:test";
import { bundle } from "./support";

const modulePromise = bundle("webview/src/composerDrafts.ts");
const file = (id: string) => ({ id, name: id + ".txt", mime: "text/plain", data: "YQ==" });
const packed = (text: string, ...ids: string[]) =>
  text + "\n\n<octoai-attachments>" + JSON.stringify(ids.map(file)) + "</octoai-attachments>";

test("a new conversation and existing chats keep independent drafts in each view", async () => {
  const { ComposerDrafts } = await modulePromise;
  const drafts = new ComposerDrafts();
  const otherView = new ComposerDrafts();
  drafts.setText(null, "New task");
  drafts.setText("a", "Первый");
  const ids = drafts.threadIds();
  drafts.setText("a", "Первый чат");
  assert.equal(drafts.threadIds(), ids, "typing does not refresh the whole chat list");
  drafts.setText("b", "Unrelated");
  assert.equal(otherView.get("a").text, "");
  assert.equal(drafts.get(null).text, "New task");
  assert.equal(drafts.get("a").text, "Первый чат");
  drafts.submit("b", false, () => true);
  drafts.setText(null, "");
  assert.deepEqual([...drafts.threadIds()], ["a"]);
  drafts.forget("a");
  assert.equal(drafts.threadIds().size, 0);
});

test("memory checks defer a reload until all drafts, edits and failed sends are cleared", async () => {
  const { ComposerDrafts } = await modulePromise;
  const { canReload } = await bundle("webview/src/health.ts");
  const drafts = new ComposerDrafts();
  const field = { value: "" };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { querySelectorAll: () => [field] } });
  try {
    assert.equal(canReload(drafts), true);
    drafts.setText("hidden", "Another conversation");
    assert.equal(canReload(drafts), false);
    drafts.submit("hidden", false, () => true);
    drafts.recover(null, packed("", "image").trim());
    assert.equal(canReload(drafts), false);
    drafts.recover(null, "Delayed failure");
    drafts.removeFile(null, "image");
    assert.equal(canReload(drafts), false);
    drafts.dismiss(null);
    drafts.beginEdit("other", "old", "Text");
    drafts.setText("other", "");
    assert.equal(canReload(drafts), false);
    drafts.finishEdit("other");
    field.value = "Other form";
    assert.equal(canReload(drafts), false);
    field.value = "";
    assert.equal(canReload(drafts), true);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("a late failure never overwrites newer text, files, or another failed message", async () => {
  const { ComposerDrafts } = await modulePromise;
  const drafts = new ComposerDrafts();
  drafts.recover("a", packed("", "current").trim());
  drafts.recover("a", packed("Не отправлено", "first"));
  drafts.recover("a", "Second");
  drafts.setText("b", "Other chat");
  assert.deepEqual(drafts.get("a").attachments, [file("current")]);
  assert.equal(drafts.get("a").failed.length, 2);
  drafts.setText("a", "Newer");
  drafts.restore("a");
  assert.equal(drafts.get("a").text, "Newer\n\nНе отправлено");
  assert.deepEqual(drafts.get("a").attachments, [file("current"), file("first")]);
  drafts.submit("a", false, () => true);
  assert.equal(drafts.get("a").failed[0].text, "Second");
  drafts.dismiss("a");
  assert.equal(drafts.threadIds().has("a"), false);
  assert.equal(drafts.get("b").text, "Other chat");
});

test("local commands keep files out of settings and available for the next turn", async () => {
  const { ComposerDrafts } = await modulePromise;
  const drafts = new ComposerDrafts();
  drafts.recover("a", packed("/model default", "report"));
  drafts.submit("a", true, (...args: unknown[]) => {
    assert.deepEqual(args, ["/model default", []]);
    return true;
  });
  assert.equal(drafts.get("a").text, "");
  assert.deepEqual(drafts.get("a").attachments, [file("report")]);
  drafts.setText("a", "/plan next steps");
  drafts.submit("a", false, () => false);
  assert.equal(drafts.get("a").text, "/plan next steps");
  drafts.submit("a", false, (...args: unknown[]) => {
    assert.deepEqual(args, ["/plan next steps", [file("report")], undefined]);
    return true;
  });
  assert.equal(drafts.threadIds().size, 0);
});

test("a restore over the attachment limit keeps both messages until there is room", async () => {
  const { ComposerDrafts } = await modulePromise;
  const drafts = new ComposerDrafts();
  drafts.recover("a", packed("Current", ...Array.from({ length: 10 }, (_, i) => String(i))));
  drafts.recover("a", packed("Failed", "extra"));
  assert.throws(() => drafts.restore("a"), /10 files/);
  assert.equal(drafts.get("a").text, "Current");
  assert.equal(drafts.get("a").failed.length, 1);
  drafts.removeFile("a", "2");
  drafts.restore("a");
  assert.equal(drafts.get("a").attachments.length, 10);
  assert.equal(drafts.get("a").text, "Current\n\nFailed");
});

test("finishing an edit brings back the original draft and leaves other chats alone", async () => {
  const { ComposerDrafts } = await modulePromise;
  const drafts = new ComposerDrafts();
  drafts.recover("a", packed("Keep this", "original"));
  drafts.beginEdit("a", "first", packed("Revising", "edit"));
  drafts.setText("a", "Changed");
  drafts.beginEdit("b", "different", "Other");
  drafts.recover("a", "Failed in the meantime");
  drafts.restore("a");
  assert.equal(drafts.get("a").text, "Changed");
  assert.equal(drafts.get("a").edit.eventId, "first");
  drafts.finishEdit("a");
  assert.equal(drafts.get("a").text, "Keep this");
  assert.deepEqual(drafts.get("a").attachments, [file("original")]);
  assert.equal(drafts.get("a").failed.length, 1);
  assert.equal(drafts.get("b").edit.eventId, "different");
  drafts.finishEdit("b");
  assert.equal(drafts.threadIds().has("b"), false);
});

test("a continuation keeps edit text, attachments and previous drafts without editing archived events", async () => {
  const { ComposerDrafts } = await modulePromise;
  const drafts = new ComposerDrafts();
  drafts.recover("a", packed("Unsent", "first"));
  drafts.beginEdit("a", "old-event", packed("My edit", "second"));
  drafts.continueIn("a", "b");
  assert.deepEqual([...drafts.threadIds()], ["b"]);
  assert.equal(drafts.get("b").edit, null);
  assert.equal(drafts.get("b").text, "My edit");
  drafts.restore("b");
  assert.equal(drafts.get("b").text, "My edit\n\nUnsent");
  assert.deepEqual(drafts.get("b").attachments, [file("second"), file("first")]);
});

test("a slow file read follows its draft and cannot resurrect a deleted chat", async () => {
  const { ComposerDrafts } = await modulePromise;
  const drafts = new ComposerDrafts();
  const readers: (() => void)[] = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis, "FileReader");
  Object.defineProperty(globalThis, "FileReader", { configurable: true, value: class {
    result = "data:text/plain;base64,YQ==";
    onload!: () => void;
    readAsDataURL() { readers.push(() => this.onload()); }
  } });
  try {
    const files = [{ name: "test.txt", size: 1, type: "text/plain" }];
    const first = drafts.addFiles("a", files);
    const second = drafts.addFiles("b", files);
    drafts.continueIn("a", "next");
    drafts.continueIn("next", "last");
    drafts.setText("last", "Typed while reading");
    drafts.forget("b");
    readers.forEach((finish) => finish());
    await Promise.all([first, second]);
    assert.equal(drafts.get("last").text, "Typed while reading");
    assert.equal(drafts.get("last").attachments[0].data, "YQ==");
    assert.equal(drafts.get("last").reading, false);
    assert.deepEqual([...drafts.threadIds()], ["last"]);
    await assert.rejects(drafts.addFiles("last", [{ size: 20 * 1024 * 1024 }]), /20 MB/);
    assert.equal(readers.length, 2, "oversized selections are rejected before loading files");
  } finally {
    if (previous) Object.defineProperty(globalThis, "FileReader", previous);
    else Reflect.deleteProperty(globalThis, "FileReader");
  }
});
