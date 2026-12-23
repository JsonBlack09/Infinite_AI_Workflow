/// <reference types="mocha" />

import assert from "node:assert/strict";
import * as vscode from "vscode";

suite("OctoAI-Infinite extension", () => {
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
    assert.ok(settings.includes("multiagent.codex.model"));
    assert.ok(!settings.includes("multiagent.smartChatTitles"));
    assert.ok(settings.includes("multiagent.claude.model"));
    assert.ok(settings.every((name) => name.startsWith("multiagent.")));
    assert.ok(vscode.workspace.getConfiguration("multiagent").has("defaultAgent"));
    for (const key of capabilities.untrustedWorkspaces.restrictedConfigurations) {
      assert.ok(settings.includes(key), `Missing restricted setting ${key}`);
    }
    for (const { command } of [...contributes.commands, ...contributes.keybindings]) {
      assert.ok(command.startsWith("multiagent."), command);
    }
    assert.equal(contributes.views.multiagent[0].id, "multiagent.workbench");
    assert.equal(contributes.viewsContainers.panel, undefined);
  });

  test("activates and registers every public command", async () => {
    const extension = vscode.extensions.getExtension(
      "Darklight.octoai-infinite",
    );
    assert.ok(extension, "the packaged extension must be discoverable");
    assert.equal(extension.packageJSON.displayName, "OctoAI-Infinite");
    assert.equal(extension.packageJSON.author.name, "JsonBlack Oleg Y.");
    assert.equal(extension.packageJSON.icon, "media/icon.png");

    await extension.activate();
    assert.equal(extension.isActive, true);

    const commands = new Set(await vscode.commands.getCommands(true));
    assert.equal(commands.has("multiagent.connectGithubRepo"), false);
    for (const command of [
      "multiagent.openWorkbench",
      "multiagent.newSession",
      "multiagent.refresh",
      "multiagent.connectLocalRepo",
      "multiagent.openSettings",
    ]) {
      assert.equal(commands.has(command), true, `${command} is not registered`);
    }
  });

  test("opens a fresh OctoAI-Infinite panel after the editor tab is closed", async function () {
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
    await vscode.commands.executeCommand("multiagent.newSession");
    await vscode.commands.executeCommand("multiagent.newSession");
    await waitForCount(2);
    assert.equal(panels()[0].group, panels()[1].group);
    assert.notEqual(panels()[0].label, panels()[1].label);
    await vscode.commands.executeCommand("multiagent.openWorkbench");
    await waitForCount(2);
    assert.ok(await vscode.window.tabGroups.close(panels()));
    await waitForCount(0);
    for (let cycle = 0; cycle < 2; cycle++) {
      await vscode.commands.executeCommand("multiagent.openWorkbench");
      await waitForCount(1);
      assert.ok(await vscode.window.tabGroups.close(panels()[0]));
      await waitForCount(0);
    }
  });
});
