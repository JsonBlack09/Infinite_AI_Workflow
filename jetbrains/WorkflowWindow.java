package com.darklight.workflow;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.intellij.icons.AllIcons;
import com.intellij.ide.impl.TrustedProjects;
import com.intellij.openapi.Disposable;
import com.intellij.openapi.project.DumbAware;
import com.intellij.openapi.project.DumbAwareAction;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.ui.Messages;
import com.intellij.openapi.util.Disposer;
import com.intellij.openapi.wm.ToolWindow;
import com.intellij.openapi.wm.ToolWindowFactory;
import com.intellij.ui.content.*;
import com.intellij.ui.jcef.*;
import com.intellij.ui.JBColor;
import org.cef.browser.CefBrowser;
import org.cef.browser.CefFrame;
import org.cef.handler.CefRequestHandlerAdapter;
import org.cef.network.CefRequest;

import javax.swing.*;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class WorkflowWindow implements ToolWindowFactory, DumbAware {
    @Override public void createToolWindowContent(Project project, ToolWindow window) {
        ContentManager manager = window.getContentManager();
        JLabel status = new JLabel("Starting Infinite AI Workflow…", SwingConstants.CENTER);
        Content sidebar = ContentFactory.getInstance().createContent(status, "Chats", false);
        sidebar.setCloseable(false);
        manager.addContent(sidebar);
        if (project.getBasePath() == null || !TrustedProjects.isTrusted(project)) {
            status.setText("Open a trusted local project to start Infinite AI Workflow.");
        } else if (!JBCefApp.isSupported()) {
            status.setText("Use a JetBrains Runtime with JCEF to open chats.");
        } else {
            new Session(project, window, sidebar);
        }
    }

    private static final class Session implements ContentManagerListener {
        private final ContentManager tabs;
        private final Content sidebar;
        private final Host host;
        private final Map<Integer, View> views = new HashMap<>();

        Session(Project project, ToolWindow window, Content sidebar) {
            tabs = window.getContentManager();
            this.sidebar = sidebar;
            host = new Host(project, this::receive, this::failed);
            Disposer.register(window.getDisposable(), host);
            tabs.addContentManagerListener(this);
            Disposer.register(host, () -> tabs.removeContentManagerListener(this));
            window.setTitleActions(List.of(
                DumbAwareAction.create("New chat", AllIcons.General.Add, e -> host.command("newSession")),
                DumbAwareAction.create("Refresh", AllIcons.Actions.Refresh, e -> host.command("refresh")),
                DumbAwareAction.create("Settings", AllIcons.General.Settings, e -> host.command("openSettings")),
                DumbAwareAction.create("License", AllIcons.Actions.Help, e -> host.command("license"))
            ));
            host.start();
        }

        private void failed(String reason) {
            sidebar.setComponent(new JLabel(reason, SwingConstants.CENTER));
            if (!tabs.isDisposed()) tabs.setSelectedContent(sidebar);
        }

        @Override public void selectionChanged(ContentManagerEvent event) {
            if (tabs.getSelectedContent() == event.getContent()) {
                views.forEach((id, view) -> {
                    if (view.content == event.getContent()) host.ui("focus", id, null);
                });
            }
        }

        @Override public void contentRemoved(ContentManagerEvent event) {
            views.entrySet().removeIf(entry -> {
                if (entry.getValue().content != event.getContent()) return false;
                host.ui("close", entry.getKey(), null);
                return true;
            });
        }

        private void receive(JsonObject packet) {
            String kind = packet.get("kind").getAsString();
            if (kind.equals("error")) {
                Messages.showErrorDialog(sidebar.getComponent(), packet.get("text").getAsString(), "Infinite AI Workflow");
                return;
            }
            int id = packet.get("id").getAsInt();
            View view = views.get(id);
            if (kind.equals("create")) {
                if (view == null) {
                    Content content = id == 0 ? sidebar : ContentFactory.getInstance().createContent(
                        new JPanel(), packet.get("title").getAsString(), false);
                    view = new View(host, content, id);
                    views.put(id, view);
                    if (id != 0) tabs.addContent(content);
                }
                view.load(host.page, packet.get("locale"));
            } else if (view != null) {
                switch (kind) {
                    case "message" -> view.post(packet.get("message"));
                    case "focus" -> {
                        if (tabs.getSelectedContent() != view.content) tabs.setSelectedContent(view.content);
                    }
                    case "title" -> view.content.setDisplayName(packet.get("title").getAsString());
                    case "close" -> {
                        views.remove(id);
                        tabs.removeContent(view.content, true);
                    }
                }
            }
        }
    }

    private static final class View implements Disposable {
        final Content content;
        final JBCefBrowser browser = new JBCefBrowser();
        final JBCefJSQuery query = JBCefJSQuery.create((JBCefBrowserBase) browser);
        final int id;
        final String url = "file:///workflow-" + UUID.randomUUID() + ".html";
        // JCEF may expose query functions in subframes too. Only the main
        // document receives this per-view prefix, separate from the CSP nonce.
        final String channel = UUID.randomUUID().toString();

        View(Host host, Content content, int id) {
            this.content = content;
            this.id = id;
            content.setComponent(browser.getComponent());
            content.setDisposer(this);
            browser.getJBCefClient().addRequestHandler(new CefRequestHandlerAdapter() {
                @Override public boolean onBeforeBrowse(CefBrowser b, CefFrame frame, CefRequest request,
                                                         boolean gesture, boolean redirect) {
                    String target = request.getURL();
                    if ("about:srcdoc".equals(target)) return frame.isMain();
                    return !url.equals(target) && !"about:blank".equals(target);
                }
            }, browser.getCefBrowser());
            // The page can send only workbench messages for its own tab.
            // Native requests and replies travel on the private host pipe.
            query.addHandler(payload -> {
                if (payload.startsWith(channel)) host.webMessage(id, payload.substring(channel.length()));
                return null;
            });
        }

        void load(String page, JsonElement locale) {
            browser.loadHTML(page.replace("@NONCE@", UUID.randomUUID().toString())
                .replace("@THEME@", JBColor.isBright() ? "light" : "dark")
                .replace("@SEND@", query.inject("'" + channel + "' + payload"))
                .replace("@VIEW@", id == 0 ? "sidebar" : "editor")
                .replace("@LOCALE@", locale.toString().replace("<", "\\u003c")), url);
        }

        void post(JsonElement message) {
            browser.getCefBrowser().executeJavaScript(
                "window.dispatchEvent(new MessageEvent('message',{data:" + message + "}))", url, 0);
        }

        @Override public void dispose() {
            Disposer.dispose(query);
            Disposer.dispose(browser);
        }
    }
}
