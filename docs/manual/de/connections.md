# Verbindungen und Modelle

Öffnen Sie **☰ → Einstellungen öffnen → Verbindungen → Verbindung hinzufügen**. Entscheiden Sie, was das Modell sehen soll.

| Ziel | Verbindung | Prüfen |
| --- | --- | --- |
| Eingesetzten Code erklären | Textchat | Sendet die Konversation ohne Projektwerkzeuge |
| Fehler finden und beheben | Installierter Agent oder [API Profil](api.md) mit Tools | Arbeitsordner, Modell und Berechtigungen |
| Fortsetzen über Kontingentgrenzen hinweg | Zwei oder mehr qualifizierte Konten | Drehberechtigung und kompatible Werkzeuge auf jeder |
| Arbeiten Sie durch ein lokales ACP Programm | ACP Agent | Die ausführbare Datei ist für den Editor sichtbar und angemeldet |

![Vier Anschlussarten in VS Code](../../product/connections/vscode-add.png)

## Lokale Modelle

1. Starten Sie Ollama oder LM Studio, laden Sie ein Modell und aktivieren Sie den API Server.
2. Öffnen Sie **Lokalmodell**. Die Erweiterung prüft `http://127.0.0.1:11434/v1` für Ollama und `http://127.0.0.1:1234/v1` für LM Studio.
3. Für einen anderen Port wählen Sie **Anderer lokaler Server** und geben die Basis URL ein. Wählen Sie ein entdecktes Modell aus oder geben Sie die genaue ID ein.
4. Wenn eine leere Liste angezeigt wird, testen Sie die Ermittlung vom Erweiterungshost. Führen Sie für Ollama in PowerShell den folgenden Befehl aus.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Eine Liste von IDs bestätigt den Katalogzugriff. Senden Sie eine kurze Chat-Nachricht, um die Rückschlüsse zu überprüfen. Ersatz-Port `1234` für LM Studio.

## Editor-Modelle und Cloud-Services

- **VS Code Modelle finden** zeigt Modelle, die der Editor zur Verfügung stellt. Überprüfen Sie die Provider-Erweiterung und melden Sie sich mit demselben Profil an.
- Melden Sie sich für **OpenRouter** oder **Hugging Face** über den Browser in einem lokalen VS Code-Fenster an. Geben Sie ggf. unter **Hugging Face · Erweiterte Suche** die öffentliche Anwendungs-ID ein.
- Unter **Cloud-Anbieter** suchen Sie nach Name oder Domain. Für eine andere Adresse richten Sie ein [benutzerdefiniert API](api.md) ein.

## Installierte Agenten

Installieren Sie für Codex oder Claude Code das entsprechende Programm. Wählen Sie **Installierter Agent → Anmelden**, schließen Sie die Anmeldung ab und überprüfen Sie den Kontostatus. In VS Code, **Anmeldelink kopieren** neben Codex Anmeldung können Sie einen Browser auf dem gleichen Rechner wählen. Lassen Sie den Editor geöffnet. Beim erneuten Kopieren wird der gleiche Link bis zur Fertigstellung, Stornierung oder Ablauf zurückgegeben. Halten Sie diesen Link privat.

ACP verbindet Chat mit einem Agentenprogramm. Melden Sie sich über das Editor-Terminal an. Google Antigravity verwendet `agy acp --login`, Mistral Vibe verwendet `vibe` und Kimi Code verwendet `kimi login`. Die [Ausführbare Dateien für Chat](reference.md) kann sich von Login-Befehlen unterscheiden. Starten Sie den Editor nach PATH-Änderungen neu. Das Agentenprogramm steuert seine Tools und Berechtigungen.

## Verbindungen verwalten

Chat zeigt aktivierte Verbindungen an. Star häufig verwendete Modelle. Sie können die Modell- und Argumentationsebene für jeden unterstützten Agenten separat speichern. Lassen Sie diese Felder für Anbieterstandards leer.

Durch Pausieren wird die Verbindung ausgeblendet und die Anmeldeinformationen und der Verlauf bleiben erhalten. Überprüfen Sie den Namen, bevor Sie **… → Konto löschen** wählen. Bei einer verknüpften Textverbindung können Sie in den Chat-Modus zurückkehren, während die Textverbindung beibehalten wird. Überprüfen Sie [Projektzugriff](work.md), bevor Sie mit Dateien arbeiten.
