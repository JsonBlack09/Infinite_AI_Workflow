package com.darklight.workflow;

import com.google.gson.JsonObject;
import com.intellij.credentialStore.CredentialAttributes;
import com.intellij.ide.BrowserUtil;
import com.intellij.ide.actions.RevealFileAction;
import com.intellij.ide.impl.TrustedProjects;
import com.intellij.ide.passwordSafe.PasswordSafe;
import com.intellij.openapi.fileEditor.OpenFileDescriptor;
import com.intellij.openapi.ide.CopyPasteManager;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.ui.Messages;
import com.intellij.openapi.vfs.LocalFileSystem;
import com.intellij.openapi.wm.WindowManager;
import org.jetbrains.plugins.terminal.LocalTerminalDirectRunner;
import org.jetbrains.plugins.terminal.ShellStartupOptions;
import org.jetbrains.plugins.terminal.TerminalToolWindowManager;

import javax.swing.*;
import java.awt.datatransfer.StringSelection;
import java.io.File;
import java.net.URI;
import java.util.*;

final class NativeActions {
    private final Project project;

    NativeActions(Project project) { this.project = project; }

    Object perform(JsonObject request) {
        if (!TrustedProjects.isTrusted(project)) throw new IllegalStateException();
        String op = request.get("op").getAsString();
        switch (op) {
            case "secretGet", "secretSet" -> {
                var key = new CredentialAttributes("Infinite AI Workflow/" + project.getLocationHash()
                    + "/" + request.get("key").getAsString());
                var safe = PasswordSafe.getInstance();
                if (op.equals("secretGet")) return safe.getPassword(key);
                safe.setPassword(key, request.has("value") ? request.get("value").getAsString() : null);
            }
            case "copy" -> CopyPasteManager.getInstance().setContents(
                new StringSelection(request.get("text").getAsString()));
            case "external" -> {
                URI uri = URI.create(request.get("url").getAsString());
                if (!(Set.of("http", "https").contains(uri.getScheme()) ||
                    ("file".equals(uri.getScheme()) && uri.getPath().matches("(?i).*\\.html?")))) return false;
                BrowserUtil.browse(uri);
            }
            case "reveal" -> RevealFileAction.openFile(new File(request.get("file").getAsString()));
            case "open" -> {
                var file = LocalFileSystem.getInstance().refreshAndFindFileByIoFile(
                    new File(request.get("file").getAsString()));
                if (file == null) throw new IllegalArgumentException();
                int line = request.has("line") ? request.get("line").getAsInt() : -1;
                int col = request.has("column") ? request.get("column").getAsInt() : 0;
                new OpenFileDescriptor(project, file, line, col).navigate(true);
            }
            case "file" -> { return file(request); }
            case "choose" -> {
                var options = new ArrayList<String>();
                request.getAsJsonArray("labels").forEach(s -> options.add(s.getAsString()));
                String title = request.has("text") ? request.get("text").getAsString() : "Infinite AI Workflow";
                if (options.isEmpty()) return -1;
                if (request.has("notice")) {
                    options.add(Messages.getCancelButton());
                    return Messages.showDialog(project, title, "Infinite AI Workflow", options.toArray(String[]::new),
                                               options.size() - 1, Messages.getQuestionIcon());
                }
                var list = new JList<>(options.toArray(String[]::new));
                list.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
                list.setVisibleRowCount(Math.min(9, options.size()));
                list.setSelectedIndex(0);
                var parent = WindowManager.getInstance().getFrame(project);
                int result = JOptionPane.showConfirmDialog(parent, new JScrollPane(list), title,
                    JOptionPane.OK_CANCEL_OPTION, JOptionPane.PLAIN_MESSAGE);
                return result == JOptionPane.OK_OPTION ? list.getSelectedIndex() : -1;
            }
            case "terminal" -> terminal(request);
            default -> throw new IllegalArgumentException();
        }
        return true;
    }

    private String[] file(JsonObject request) {
        var parent = WindowManager.getInstance().getFrame(project);
        var picker = new JFileChooser(project.getBasePath());
        if (request.has("save")) {
            if (request.has("suggested")) picker.setSelectedFile(new File(request.get("suggested").getAsString()));
            if (picker.showSaveDialog(parent) != JFileChooser.APPROVE_OPTION) return null;
            File file = picker.getSelectedFile();
            if (file.exists() && Messages.showYesNoDialog(project, file.getAbsolutePath(),
                "Replace existing file?", Messages.getWarningIcon()) != Messages.YES) return null;
            return new String[]{file.getAbsolutePath()};
        }
        if (request.get("folders").getAsBoolean()) picker.setFileSelectionMode(JFileChooser.DIRECTORIES_ONLY);
        picker.setMultiSelectionEnabled(request.get("multi").getAsBoolean());
        if (picker.showOpenDialog(parent) != JFileChooser.APPROVE_OPTION) return null;
        return picker.isMultiSelectionEnabled()
            ? Arrays.stream(picker.getSelectedFiles()).map(File::getAbsolutePath).toArray(String[]::new)
            : new String[]{picker.getSelectedFile().getAbsolutePath()};
    }

    private void terminal(JsonObject request) {
        // Preserve the launcher's argument boundaries and isolated provider environment.
        List<String> args = new ArrayList<>();
        request.getAsJsonArray("argv").forEach(a -> args.add(a.getAsString()));
        Map<String,String> environment = new HashMap<>(System.getenv());
        if (request.has("env")) request.getAsJsonObject("env").entrySet().forEach(e -> {
            if (e.getValue().isJsonNull()) environment.remove(e.getKey());
            else environment.put(e.getKey(), e.getValue().getAsString());
        });
        var runner = new LocalTerminalDirectRunner(project) {
            @Override public String getDefaultTabTitle() { return request.get("name").getAsString(); }
            @Override public ShellStartupOptions configureStartupOptions(ShellStartupOptions options) {
                return options.builder().workingDirectory(project.getBasePath())
                    .shellCommand(args).envVariables(environment).build();
            }
        };
        TerminalToolWindowManager.getInstance(project).createNewSession(runner);
    }
}
