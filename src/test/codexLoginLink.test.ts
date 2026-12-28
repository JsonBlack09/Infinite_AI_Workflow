import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import test from "node:test";
import { codexLoginLink } from "../node/codexLoginLink";

const authUrl = "https://auth.openai.com/oauth/authorize?state=test&code_challenge=dummy";

for (const mode of ["success", "cancel", "invalid", "exit"]) {
  test("Codex sign-in link: " + mode, async context => {
    const stdout = new PassThrough(), stdin = new PassThrough();
    const child = Object.assign(new EventEmitter(), { stdout, stdin, exitCode: 0 });
    const calls: string[] = [];
    stdin.on("data", data => calls.push(JSON.parse(data.toString()).method));
    context.mock.method(require("node:child_process"), "spawn", () => child);
    const session = codexLoginLink({
      agent: "codex", label: "Example", binary: "codex", account_id: "example",
      env: [], args: ["login"], instructions: "",
    });
    const receive = (msg: object) => stdout.write(JSON.stringify(msg) + "\n");
    receive({ id: 1, result: {} });
    assert.deepEqual(calls, ["initialize", "initialized", "account/login/start"]);
    receive({ id: 2, result: { type: "chatgpt", loginId: "one",
      authUrl: mode === "invalid" ? authUrl.replace("auth.openai.com", "example.org") : authUrl } });
    assert.equal(await session.link, mode === "invalid" ? null : authUrl);
    receive({ method: "account/login/completed", params: { loginId: "other", success: true } });
    if (mode === "cancel") {
      let released = false;
      void session.closed.then(() => { released = true; });
      session.cancel();
      assert.equal(await session.done, false);
      assert.equal(released, false);
      child.emit("close");
      await session.closed;
      assert.equal(released, true);
    }
    if (mode === "exit") child.emit("close");
    if (mode === "success") receive({ method: "account/login/completed", params: { loginId: "one", success: true } });
    assert.equal(await session.done, mode === "success");
    if (mode === "cancel") assert.equal(calls.at(-1), "account/login/cancel");
    assert.ok(stdin.writableEnded);
  });
}
