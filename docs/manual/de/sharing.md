# Zwei Gruppen mit 6 und 10 Konten

Zwei Gruppen können sich gegenseitig helfen, ohne einen zusätzlichen Berechtigungsschritt. Wenn **Erweiterte Einstellungen** deaktiviert ist, ist das Teilen bereits erlaubt.

## Gegenseitigen Zugriff einrichten

Öffnen Sie jede Gruppe unter **Einstellungen → Gruppen**. Überprüfen Sie diese Einstellungen auf der Registerkarte **Rotation** und speichern Sie jede Gruppe.

| Setting | Gruppe A | Gruppe B |
| --- | --- | --- |
| Mitglieder | A1…A6 | B1…B10 |
| Auto-Switching | Am meisten wöchentliche Quote verbleibend | Am meisten wöchentliche Quote verbleibend |
| Wenn die Gruppe an ihre Grenzen stößt | Verwenden Sie jedes verfügbare Konto | Verwenden Sie jedes verfügbare Konto |
| Erweiterte Einstellungen | Off | Off |

Wähle im Chat **A** aus. Nehmen Sie an, dass alle Mitglieder angemeldet sind, die für die Aufgabe erforderlichen Tools unterstützen und die einzigen verfügbaren Konten sind. Lassen Sie das wöchentliche prozentuale Budget aus.

1. Solange A ein berechtigtes Mitglied mit Quote hat, verwendet A seine eigenen Konten. Mehr Kontingente in B allein lösen keinen Switch aus.
2. Sobald alle sechs Konten ihre Grenzen erreicht haben, bietet B ein Mitglied an. Unter den gleichermaßen beschäftigten Konten mit Messwerten wählt B den höchsten Prozentsatz des verbleibenden wöchentlichen Kontingents.
3. Selbst wenn alle zehn Mitglieder beschäftigt sind, kann ein geeignetes Mitglied von B mit Quote parallel eine andere Aufgabe starten, vorbehaltlich der Servicekapazität.
4. Wenn das Kontingent von A mitten in der Aufgabe zurückgesetzt wird, bleibt die laufende Aufgabe bei B. Die nächste Anfrage kann an A zurückkehren. Das funktioniert in beide Richtungen.

**Gearbeitetes Beispiel.** Bei gleicher Last und ohne wöchentliche Messwerte gab ein Testserver HTTP 429 für jedes Mitglied der ursprünglichen Gruppe zurück. A1 → … → A6 → B1 · B1 → … → B10 → A1. Die tatsächliche Bestellung variiert je nach Verfügbarkeit, Last und Kontingent.

## Eine Richtung ändern

Die Aktion am Limit steuert, wohin die Arbeit dieser Gruppe gehen kann. Die Freigabe steuert, ob andere Gruppen Mitglieder dieser Gruppe verwenden können.

| Änderung der ursprünglichen Einstellung | Kann A B benutzen? | Kann B A benutzen? |
| --- | --- | --- |
| Die Anfangseinstellungen beibehalten | Ja | Ja |
| Setzen Sie B auf **Warten Sie auf Reset** | Ja | No |
| Aktivieren Sie die erweiterten Einstellungen in B und deaktivieren Sie die Freigabe dort | No | Ja |
| Setzen Sie beide auf **Warten Sie auf Reset** | No | No |

Diese Tabelle geht von einer aktiven Strategie in beiden Gruppen aus. Die Auswahl von **Deaktiviert** unter **Auto-Switching** in B verhindert, dass B einen Kandidaten anbietet und automatisch zu A wechselt.

## Beschränken Sie den Umfang

- **Nur A und B.** Die breite Option kann eine zukünftige dritte Gruppe oder nicht gruppierte Konten umfassen. Setzen Sie **Eine andere Gruppe verwenden** in jedem und wählen Sie die anderen nach Namen.
- **Nur die Arbeit dieser Gruppe.** Wählen Sie **Warten Sie auf Reset** und deaktivieren Sie die Freigabe in den erweiterten Einstellungen. Weisen Sie dem Chat diese Gruppe zu. **Auto** hat einen breiteren Anwendungsbereich.
- **Teilen Sie, eine Aufgabe nach der anderen.** In der Besitzergruppe erlauben Sie mehrere Aufgaben und deaktivieren die Option für verschachtelte Parallelen. Deaktivieren Sie beide, wenn Sie auch vermeiden möchten, dass ein bestimmtes Konto einer ausstehenden Aufgabe zugewiesen wird.

## Falls der Chat wartet

Überprüfen Sie [Kontoauswahl](groups.md) und [Queue Status](queue.md). Ein besetztes Konto, eine fehlgeschlagene Anmeldung und fehlende Toolberechtigungen sind separate Probleme. Wenn alle berechtigten Kontingente erschöpft sind, markieren Sie [Automatische Wiederaufnahme](rotation.md). Eine Zusammenfassung Ihrer Arbeit kann einen anderen Anbieter erreichen.
