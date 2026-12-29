# Nachrichtenwarteschlange

**Warteschlange** unter dem Eingabefeld steuert die Zustellung in einem Chat. Es beginnt. Ihre Wahl übersteht Neustarts und Kontoänderungen.

| Staat | Enter oder Senden | Alt+Enter |
| --- | --- | --- |
| Idle Chat, leere Liste | Jetzt starten | Jetzt starten |
| Arbeiten, Queue off | Die aktuelle Aufgabe klären | Den nächsten Task in die Warteschlange stellen |
| Arbeiten, Queue on | Den nächsten Task in die Warteschlange stellen | Die aktuelle Aufgabe klären |
| Idle Chat, Liste pausiert | Hinzufügen, wenn Warteschlange aktiviert ist, sonst jetzt starten | Diese Aktion einmal rückgängig machen |

**Shift+Enter** fügt eine Zeile hinzu. Wenn Sie Warteschlange deaktivieren, ändert sich die Art und Weise, wie neue Nachrichten gesendet werden, und die vorhandene Liste wird beibehalten.

## Aufgaben in der Reihenfolge planen

Aktivieren Sie Warteschlange, während der Agent einen Export schreibt. Senden Sie „Test CSV Felder mit Kommas“, dann „Aktualisieren Sie das Beispiel im Guide“. Beide werden über dem Eingabefeld angezeigt. Verwenden Sie **Alt+Enter** für eine sofortige Klärung wie „Die aktuellen Spaltennamen beibehalten“.

- Neuanordnen, Bearbeiten, Senden oder Löschen von Elementen in der Liste. **Rückgängig** ist zehn Sekunden nach dem letzten Löschen verfügbar.
- Das Bearbeiten einer Zeile hält die automatische Zustellung. **Speichern** oder Enter bewahrt Anhänge mit dem überarbeiteten Text. **Abbrechen** oder Esc behält das Original. Wenn Sie den Tab während der Bearbeitung geschlossen haben, markieren Sie **Bearbeiten wieder öffnen** und **Bearbeiten abbrechen**.
- **Task pausieren** hält die Liste fest und **Fortsetzen** lässt sie los. **Stoppen** stoppt auch den Lauf und Autopilot. **Aufgabe fortsetzen** setzt die aktuelle Aufgabe fort. **Starten Sie als nächstes** startet die erste ausstehende Aufgabe, wenn sie nicht blockiert wird.
- Wenn der Agent kein sofortiges Update durchführen kann, wählen Sie **Warteschlange** oder **Stoppen und senden**. Überprüfen Sie für **Lieferung unbestätigt**, ob der Agent die Nachricht empfangen hat, bevor Sie sie erneut senden. Es gibt keinen automatischen Wiederholungsversuch.

## Warum eine Nachricht immer noch wartet

Die nächste Aufgabe wartet auf das Ende der aktuellen Aufgabe. Überprüfen Sie offene Fragen, Berechtigungen, automatische Fortsetzung, Budget und Pausen. Nach einem Kontowechsel wird zuerst die aktuelle Aufgabe fortgesetzt. Überprüfen Sie nach einem Upgrade **Wiederhergestellte Nachrichten**, bevor Sie **Starten Sie als nächstes** wählen.

Wenn Sie während eines Laufvorgangs Gruppen ändern oder ein anderes Konto auswählen, bleibt eine Nachricht beim Versuch, sie der alten Warteschlange hinzuzufügen, im Verfasser. Warten Sie, bis die Aufgabe abgeschlossen ist, und senden Sie mit der neuen Auswahl oder wechseln Sie zurück und setzen Sie die Nachricht in die Warteschlange.

| Was Sie sehen | Was wartet auf Sie |
| --- | --- |
| Nachricht über dem Eingabefeld | Die nächste Anfrage in diesem Chat |
| **Warten auf ein idle Konto** | Noch kein Konto zugewiesen. Prüfen, ob mehrere Aufgaben erlaubt sind |
| **Warteschlange auf Konto** und ein Name | Einem Konto zugewiesen, dessen Gruppe parallele Ausführung deaktiviert hat |
| **Warten auf Quote** | Benötigt ein verfügbares Konto oder eine Quotenzurücksetzung |

[Erweiterte Gruppeneinstellungen](groups.md) Steuern Sie gleichzeitige Arbeit aus verschiedenen Chats. Bei abhängigen Aufgaben sollten Sie die Anfragen in einem Chat speichern und ihre Reihenfolge in der Liste überprüfen.
