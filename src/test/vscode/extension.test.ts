/// <reference types="mocha" />

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import * as vscode from "vscode";
import { decodeBundle, encodeBundle } from "../../node/accountSettings";
import { writeVerifiedExport } from "../../node/exportFile";
import { decryptSettings, encryptSettings } from "../../node/settingsEncryption";

suite("Infinite AI Workflow extension", () => {
  test("replaces a previous export with a readable encrypted settings file", async function () {
    this.timeout(10_000);
    const file = vscode.Uri.joinPath(vscode.Uri.file(tmpdir()), "octoai-test-" + randomUUID() + ".octoai");
    const password = randomUUID();
    const settings = { preferences: { defaultAgent: "codex" }, profiles: [], accounts: [] };
    await vscode.workspace.fs.writeFile(file, Buffer.from("old"));
    try {
      await writeVerifiedExport(file, await encryptSettings(encodeBundle(settings), password));
      const saved = await vscode.workspace.fs.readFile(file);
      assert.deepEqual(decodeBundle(await decryptSettings(saved, password)), settings);
    } finally {
      await vscode.workspace.fs.delete(file);
    }
  });

  test("uses the registered namespace for settings, commands and views", () => {
    const extension = vscode.extensions.getExtension("Darklight.octoai-infinite");
    assert.ok(extension);
    const { contributes, capabilities } = extension.packageJSON;
    const name = extension.packageJSON.displayName;
    assert.equal(contributes.configuration.title, name);
    assert.equal(contributes.viewsContainers.activitybar.find((view: { id: string }) => view.id === "multiagent")?.title, name);
    assert.equal(contributes.views.multiagent[0].contextualTitle, name);
    assert.equal(contributes.views.multiagent[0].name, name);
    for (const command of contributes.commands) assert.equal(command.category, name);
    const settings = Object.keys(contributes.configuration.properties);
    assert.ok(settings.includes("octoaiInfinite.codex.model"));
    assert.ok(!settings.includes("octoaiInfinite.smartChatTitles"));
    assert.ok(settings.includes("octoaiInfinite.claude.model"));
    assert.ok(settings.every((name) => name.startsWith("octoaiInfinite.")));
    assert.ok(vscode.workspace.getConfiguration("octoaiInfinite").has("defaultAgent"));
    for (const key of capabilities.untrustedWorkspaces.restrictedConfigurations) {
      assert.ok(settings.includes(key), `Missing restricted setting ${key}`);
    }
    for (const { command } of [...contributes.commands, ...contributes.keybindings]) {
      assert.ok(command.startsWith("octoaiInfinite."), command);
    }
    assert.equal(contributes.views.multiagent[0].id, "multiagent.workbench");
    assert.equal(contributes.viewsContainers.panel, undefined);
  });

  test("activates and registers every public command", async () => {
    const extension = vscode.extensions.getExtension(
      "Darklight.octoai-infinite",
    );
    assert.ok(extension, "the packaged extension must be discoverable");
    assert.equal(extension.packageJSON.displayName, "Infinite AI Workflow");
    assert.equal(extension.packageJSON.author.name, "JsonBlack Oleg Y.");
    assert.equal(extension.packageJSON.icon, "media/icon.png");

    await extension.activate();
    assert.equal(extension.isActive, true);

    const commands = new Set(await vscode.commands.getCommands(true));
    assert.equal(commands.has("octoaiInfinite.connectGithubRepo"), false);
    for (const { command } of extension.packageJSON.contributes.commands) {
      assert.equal(commands.has(command), true, `${command} is not registered`);
    }
  });

  test("opens settings from the palette and applies the language to a new chat", async function () {
    if (!process.env.OCTOAI_TEST_PROFILE) this.skip();
    this.timeout(15_000);
    const config = () => vscode.workspace.getConfiguration("octoaiInfinite");
    const previous = config().inspect("language")?.globalValue;
    const target = vscode.ConfigurationTarget.Global;
    const panels = () => vscode.window.tabGroups.all.flatMap(group => group.tabs.filter(tab =>
      tab.input instanceof vscode.TabInputWebview && tab.input.viewType.includes("multiagent.chat")));
    try {
      await vscode.commands.executeCommand("octoaiInfinite.openSettings");
      await config().update("language", "ru", target);
      await vscode.commands.executeCommand("octoaiInfinite.newSession");
      for (const [locale, expected] of [["ru", /^Новый чат/], ["es", /^Nuevo chat/], ["ar", /^محادثة جديدة/], ["en", /^New chat/]] as const) {
        if (locale !== "ru") await config().update("language", locale, target);
        for (let i = 0; i < 80 && !expected.test(panels()[0]?.label ?? ""); i++) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        assert.match(panels()[0].label, expected);
      }
    } finally {
      if (panels().length) await vscode.window.tabGroups.close(panels());
      await config().update("language", previous, target);
    }
  });

  test("opens a fresh Infinite AI Workflow panel after the editor tab is closed", async function () {
    this.timeout(15_000);
    const panels = () => vscode.window.tabGroups.all.flatMap((group) =>
      group.tabs.filter((tab) => tab.input instanceof vscode.TabInputWebview && tab.input.viewType.includes("multiagent.chat")),
    );
    const waitForCount = async (count: number) => {
      for (let attempt = 0; attempt < 60 && panels().length !== count; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      assert.equal(panels().length, count);
    };
    await vscode.commands.executeCommand("octoaiInfinite.newSession");
    await vscode.commands.executeCommand("octoaiInfinite.newSession");
    await waitForCount(2);
    assert.equal(panels()[0].group, panels()[1].group);
    assert.notEqual(panels()[0].label, panels()[1].label);
    await vscode.commands.executeCommand("octoaiInfinite.openWorkbench");
    await waitForCount(2);
    assert.ok(await vscode.window.tabGroups.close(panels()));
    await waitForCount(0);
    for (let cycle = 0; cycle < 2; cycle++) {
      await vscode.commands.executeCommand("octoaiInfinite.openWorkbench");
      await waitForCount(1);
      assert.ok(await vscode.window.tabGroups.close(panels()[0]));
      await waitForCount(0);
    }
  });
});
