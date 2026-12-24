package com.darklight.workflow;

import com.google.gson.*;
import com.intellij.ide.impl.TrustedProjects;
import com.intellij.ide.plugins.PluginManagerCore;
import com.intellij.openapi.Disposable;
import com.intellij.openapi.application.PathManager;
import com.intellij.openapi.extensions.PluginId;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.util.SystemInfo;

import javax.swing.SwingUtilities;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.Locale;
import java.util.concurrent.*;
import java.util.function.Consumer;

/** One child and one ordered pipe per project. Never wait for I/O on the UI thread. */
final class Host implements Disposable {
    private static final Gson JSON = new Gson();
    private final Project project;
    private final Consumer<JsonObject> receive;
    private final Consumer<String> failed;
    private final BlockingQueue<String> outbound = new LinkedBlockingQueue<>();
    private final Path runtime;
    private final NativeActions actions;
    private volatile boolean closed;
    private volatile Process process;
    volatile String page;

    Host(Project project, Consumer<JsonObject> receive, Consumer<String> failed) {
        this.project = project;
        this.receive = receive;
        this.failed = failed;
        runtime = PluginManagerCore.getPlugin(PluginId.getId("com.darklight.infiniteAIWorkflow"))
                .getPluginPath().resolve("runtime");
        actions = new NativeActions(project);
    }

    void start() {
        Thread.startVirtualThread(() -> {
            try {
                page = Files.readString(runtime.resolve("page.html"));
                Path node = runtime.resolve(SystemInfo.isWindows ? "node.exe" : "node");
                if (!SystemInfo.isWindows && !Files.isExecutable(node) && !node.toFile().setExecutable(true, true))
                    throw new IOException("Node runtime is not executable");
                if (closed) return;
                var builder = new ProcessBuilder(node.toString(), runtime.resolve("host.cjs").toString(),
                    project.getBasePath(), Path.of(PathManager.getConfigPath(), "infinite-ai-workflow").toString(),
                    Locale.getDefault().toLanguageTag()).directory(runtime.toFile());
                builder.environment().remove("NODE_OPTIONS");
                builder.environment().remove("NODE_PATH");
                Process child = builder.redirectError(ProcessBuilder.Redirect.DISCARD).start();
                process = child;
                if (closed) { child.destroy(); return; }
                Thread.startVirtualThread(() -> write(child));
                try (var input = child.inputReader(StandardCharsets.UTF_8)) {
                    String line;
                    while ((line = input.readLine()) != null) {
                        if (closed) continue;
                        JsonObject packet = JsonParser.parseString(line).getAsJsonObject();
                        if ("native".equals(packet.get("kind").getAsString())) {
                            Runnable action = () -> invoke(packet);
                            if (packet.get("op").getAsString().startsWith("secret")) action.run();
                            else later(action);
                        } else later(() -> receive.accept(packet));
                    }
                }
            } catch (IOException | RuntimeException e) {
                // Pipe contents can include private chats and credentials. Do not log them.
                later(() -> failed.accept("Could not run Infinite AI Workflow (" + e.getClass().getSimpleName() + ")."));
                return;
            } finally {
                outbound.offer("");
                if (!closed && process != null) process.destroy();
            }
            later(() -> failed.accept("Infinite AI Workflow stopped. Reopen the project to restart it."));
        });
    }

    private void later(Runnable action) {
        SwingUtilities.invokeLater(() -> {
            if (!closed && !project.isDisposed()) action.run();
        });
    }

    private void write(Process child) {
        try (var output = child.outputWriter(StandardCharsets.UTF_8)) {
            while (true) {
                String line = outbound.take();
                if (line.isEmpty()) break;
                output.write(line);
                output.newLine();
                output.flush();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException ignored) {
            child.destroy();
        }
    }

    private void invoke(JsonObject request) {
        JsonObject reply = new JsonObject();
        reply.addProperty("kind", "reply");
        reply.add("id", request.get("id"));
        try {
            reply.add("value", JSON.toJsonTree(actions.perform(request)));
        } catch (Exception e) {
            reply.addProperty("error", "IDE action failed: " + request.get("op").getAsString());
        }
        if (!closed) outbound.offer(reply.toString());
    }

    void command(String command) { ui("command", 0, new JsonPrimitive(command)); }

    void webMessage(int id, String payload) {
        JsonElement message = JsonParser.parseString(payload);
        if (message.isJsonObject()) ui("message", id, message);
    }

    void ui(String op, int id, JsonElement message) {
        if (closed || project.isDisposed() || !TrustedProjects.isTrusted(project)) return;
        JsonObject data = new JsonObject();
        data.addProperty("id", id);
        data.addProperty("op", op);
        data.add("message", message);
        JsonObject wrapper = new JsonObject();
        wrapper.addProperty("kind", "ui");
        wrapper.add("data", data);
        outbound.offer(wrapper.toString());
    }

    @Override public void dispose() {
        closed = true;
        outbound.clear();
        outbound.offer("{\"kind\":\"shutdown\"}");
        outbound.offer("");
        Process child = process;
        if (child != null) Thread.startVirtualThread(() -> {
            try {
                if (!child.waitFor(9, TimeUnit.SECONDS)) child.destroyForcibly();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
    }
}
