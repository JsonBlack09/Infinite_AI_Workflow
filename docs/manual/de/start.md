# Installation und erster Chat

## VS Code

1. In VS Code 1.99 oder später, öffnen Sie **Erweiterungen** und finden Sie [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) durch **Darklight**. Suchen Sie nach `Darklight.octoai-infinite` und wählen Sie **Install**.
2. Für die manuelle Installation laden Sie die **VSIX** von [Releases](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) für Windows, Linux oder macOS und die entsprechende x64- oder ARM64-Architektur herunter. Wählen Sie **Erweiterungen → … → Installieren von VSIX...** und wählen Sie diese Datei aus.
3. Öffnen Sie einen vertrauenswürdigen Ordner, den Sie kennen. Wählen Sie das Oktopus-Symbol in der Aktivitätsleiste oder führen Sie **Infinite AI Workflow: Chat öffnen** in der Befehlspalette aus.
4. Die Oberfläche beginnt in Englisch. Benutzt den Globus neben dem Komponisten oder **☰ → Einstellungen öffnen → Allgemein → Sprache der Benutzeroberfläche**. Wählen Sie **Sprache von VS Code verwenden**, um den Editor zu übereinstimmen. Die Befehlspalette folgt immer der Editorsprache.

## JetBrains

In einer IDE-Version 2026.1 oder höher öffnen Sie **Einstellungen → Plugins → Marketplace**, suchen [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) und wählen **Install**. Für die manuelle Installation von 2024.3 laden Sie das JetBrains Plugin ZIP für Ihre Plattform herunter. Wählen Sie das intakte Archiv in **Einstellungen → Plugins → ⚙ → Plugin von Festplatte installieren...** aus.

Starten Sie neu, wenn Sie dazu aufgefordert werden. Öffnen Sie ein vertrauenswürdiges lokales Projekt und wählen Sie **View → Werkzeug Windows → Infinite AI Workflow → Neuer Chat**. Verwenden Sie die Werkzeugfenster-Aktionen für Einstellungen und Lizenzverwaltung.

## Bevor Sie senden

Bestätigen Sie Ihre Nutzung. In VS Code führen Sie **Infinite AI Workflow: Lizenz für die Nutzung** aus. Die Wahl wird lokal gespeichert. Einzelpersonen können das Projekt kostenlos nutzen, einschließlich kommerzieller Kundenarbeit. Organisationen benötigen eine kostenpflichtige Lizenz, um in ihrem Namen zu arbeiten. Siehe [Projektbedingungen](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) oder [Eine Lizenz anfordern](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Öffnen Sie **☰ → Einstellungen öffnen → Verbindungen → Verbindung hinzufügen** und [Wählen Sie ein Model oder Agent](connections.md).
2. Wählen Sie **Neuer Chat** oder **Speichern und Chat starten**. Wählen Sie für den ersten Agentenlauf **Schreibgeschützt** und überprüfen Sie den Ordner.
3. Fragen Sie „Schlagen Sie zwei Felder für einen Bestellbericht vor.“ Nach der Antwort fragen Sie „Verwenden Sie diese Felder in einem CSV-Header.“ Überprüfen Sie, ob die gleichen Namen wiederkehren. Dieser Test benötigt keinen privaten Daten- oder Dateizugriff.
4. Öffnen Sie die Unterhaltung aus der Liste erneut. Überprüfen Sie die beiden Meldungen, Verbindungsname und Modell. Wenn die Antwort fehlt, siehe [Fehlerbehebung](troubleshooting.md).

![Beispielaufgabe, Chatverlauf und Änderungen zur Überprüfung in VS Code](../../../media/marketplace-workbench.png)

## Upgrades

Beenden Sie zuerst die aktive Arbeit. Beim Upgrade von 0.7.x deaktivieren Sie die alte Erweiterung, behalten ihre Daten und starten alle VS Code-Fenster neu. Überprüfen Sie Verlauf und Konten, bevor Sie die alte Installation entfernen. [Export von Einstellungen](transfer.md) schließt Anmeldedaten aus.
