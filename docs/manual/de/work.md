# Arbeiten mit Projektdateien

## Wählen Sie den Ordner und das Modell

Verwenden Sie die Ordnersteuerung neben der Schaltfläche Neuer Chat. Beginnen Sie in einem leeren Verzeichnis, Unterordner oder Git-Checkout. Die Erweiterung behält den von Ihnen gewählten Unterordner und überlässt Ihnen die Erstellung des Repositorys. Wählen Sie einen Ordner für einen neuen Chat aus. Nachdem die Arbeit begonnen hat, öffnet das Wechseln von Ordnern eine separate Registerkarte und lässt die ursprüngliche Aufgabe und den Entwurf intakt.

Wählen Sie ein verfügbares Modell und eine Argumentationsebene aus, falls unterstützt. Die Anbieterwahl kann unterschiedlich sein. Überprüfen Sie die Argumentation nach dem Wechsel der Modelle. In einem unterstützten Chat zeigt `/status` die Ausführungskonfiguration an.

## Wählen Sie Zugang aus

| Modus | Geeignet für alle |
| --- | --- |
| **Schreibgeschützt** | Code- und Planungsänderungen erkunden |
| **Arbeitsbereich** | Projektbearbeitungen mit Berechtigungsanfragen zur Überprüfung |
| **Vollzugriff** | Vertrauenswürdige Aufgaben, die Befehle oder Dateien außerhalb des Projekts erfordern. Gewöhnliche Eingabeaufforderungen können umgangen werden |

In einem lokalen Codex oder Claude Code Chat verwenden Sie die Zugriffssteuerung neben dem Eingabefeld oder geben `/permissions read-only`, `/permissions write` oder `/permissions full-access` ein. Ändert man den Zugriff während einer Ausführung, wird der aktuelle Schritt unterbrochen und die Aufgabe mit den neuen Berechtigungen fortgesetzt. Frühere Aktionen bleiben bestehen. Fortsetzen kann Quote verwenden.

API Profile haben [Zusätzliche Berechtigungen anfordern](api.md). Mit ACP steuert das installierte Programm den Zugriff. Der Autopilot verarbeitet nur Anfragen, die tatsächlich den Chat erreichen.

## Beispiel-Fix mit einem verifizierbaren Ergebnis

1. Verwenden Sie `git status --short` in einem Test-Checkout, um ausstehende Änderungen zu erfassen. Beginne mit **Schreibgeschützt**.
2. Fragen Sie „Suchen Sie die Exportfunktion CSV. Erklären Sie, was mit einem Komma in einem Produktnamen passiert, und schlagen Sie einen minimalen Test vor.“ Überprüfen Sie den Pfad und die Funktion im Projekt.
3. Überprüfen Sie den Plan und wechseln Sie zu **Arbeitsbereich**. Fordern Sie einen Regressionstest mit `Coffee, whole bean`, eine Reproduktion und eine Korrektur an. Überprüfen Sie den vorgeschlagenen Testbefehl separat.
4. Verwenden Sie `/diff` oder die Git-Ansicht des Editors. Überprüfen Sie, ob das Parsen von CSV ein einzelnes Feld mit dem Komma erzeugt und ob die vorhandenen Tests bestanden werden. Vergleichen Sie die geänderten Dateien mit Schritt 1.

Verwenden Sie das [Chat Queue](queue.md) für abhängige Änderungen in einem Checkout. Wählen Sie separate Arbeitsordner für unabhängige Arbeit. Speichern Sie alle Änderungen, die Sie vor dem Löschen einer älteren Aufgabe vornehmen müssen.
