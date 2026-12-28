# Kontogruppen

Eine Kontogruppe bestimmt, wer eine Aufgabe ausführen kann. Ein Chat-Ordner organisiert Unterhaltungen. Sie können einem Ordner eine Gruppe zuweisen. Siehe [Zwei Gruppen mit 6 und 10 Konten](sharing.md) für ein vollständiges Beispiel.

## Erstellen und Auswählen einer Gruppe

1. Öffnen Sie **Einstellungen → Verbindungen**. Aktivieren Sie die Konten, beenden Sie die Anmeldung und erlauben Sie [Automatischer Wechsel](api.md) auf teilnehmenden API Profilen.
2. Wählen Sie **Einstellungen → Gruppen → Neue Gruppe erstellen** aus. Wählen Sie einen eindeutigen Namen bis zu 60 Zeichen. Namen sind groß- und kleinschreibungsunabhängig.
3. Fügen Sie Mitglieder auf der Registerkarte **Konten** hinzu. Jedes Konto gehört zu höchstens einer Gruppe. Verwenden Sie **…** auf einem Element, um es neu anzuordnen oder zwischen Gruppen zu verschieben.
4. Unter **Rotation** legen Sie die Strategie und die Aktion fest, die am Limit durchgeführt werden soll. Wählen Sie **Gruppe speichern** aus.
5. Klicken Sie auf das **Gruppenname** in der Kontoauswahl, um es für Ihre nächste Anfrage auszuwählen. Das Symbol links davon ändert die Strategie der Gruppe. Überprüfen Sie den Namen vor dem Senden. Sie können auch eine Gruppe zuweisen, wenn Sie einen Chat-Ordner erstellen oder umbenennen. **Keine Gruppenbeschränkung** entfernt diese Zuordnung.

![Die Registerkarte Konten zeigt sechs Mitglieder und ein Menü in jeder Zeile an](../../product/vscode-groups-members-0928.png)

## Wählen Sie eine andere Gruppe am Limit

![Die Entwicklungsgruppe verwendet die Listenreihenfolge und kann zur Übersetzungsgruppe wechseln](../../product/vscode-groups-simple-0928.png)

Der Screenshot zeigt ein bestimmtes Ziel. Um alle Freigabegruppen zuzulassen, wählen Sie die letzte Option in jeder Gruppe aus.

## Wie ein Mitglied ausgewählt wird

Konten, die jetzt starten können, haben Vorrang. Von diesen bevorzugt der Dienst die am wenigsten besuchten. Die Strategie bricht Bindungen.

| Strategie | Ergebnis |
| --- | --- |
| **Am meisten wöchentliche Quote verbleibend** | Der höchste verbleibende wöchentliche Prozentsatz gewinnt. Gleiche Messwerte folgen der Listenanordnung |
| **Der Reihe nach** | Folgt der Mitgliederordnung der Gruppe |
| **Deaktiviert** | Deaktiviert das automatische Umschalten. Die Gruppe stellt auch das Angebot von Kandidaten für andere Gruppen ein. |

In einem neuen Chat kann **Auto** zwischen qualifizierten Anbietern wählen. Eine Modellauswahl kann den Anbieter einschränken. Das Symbol neben **Keine Gruppe gefunden** steuert auch **Auto**. Wählen Sie eine Gruppe explizit aus, um mit ihren Mitgliedern zu beginnen.

## Lesen der Gruppenzählungen

![Beispiel-Kontingentprognose in 0.9.31 mit vier Aufgaben auf zwei Konten](../../product/vscode-account-tasks-0931.png)

**2/6** bedeutet, dass zwei der sechs Gruppenmitglieder verfügbar sind. Das **2** neben dem lilafarbenen Personen-Symbol bedeutet, dass beide beschäftigt sind. In der Tabelle zeigt E **▶ 3** und F **▶ 1** für insgesamt vier Aufgaben an.

- **Verfügbar** zählt die verbundenen Gruppenmitglieder, die für die Rotation ohne aktuelle Begrenzung berechtigt sind, einschließlich der beschäftigten Mitglieder. Von anderen Gruppen ausgeliehene Konten sind ausgeschlossen.
- Die **Menschen Symbol mit Menschen** zählt jedes besetzte Konto einmal.
- Ein **blau ▶** zeigt die Anzahl der Aufgaben für ein Konto an, einschließlich der Aufgaben, die noch genehmigt werden müssen. Das Symbol und die Anzahl verschwinden, wenn das Konto inaktiv ist.
- **Free** zählt verfügbare Mitglieder ohne aktive Aufgabe.

Lange Namen enden mit einem Auslassungszeichen. Fahren Sie mit der Maus über die Gruppe, um den vollständigen Namen, Kontingente, Zurücksetzungszeiten und aktive Chats anzuzeigen. Wenn alle beschäftigt sind, bestimmt [Erweiterte Einstellungen](#erweiterte-einstellungen), wann die nächste Aufgabe beginnen kann.

## Sortieren und Verschieben von Konten

Öffne die Kontoauswahl und **Fahren Sie mit der Maus über den Gruppennamen**. Durch Klicken auf den Namen wird die Gruppe für den Chat ausgewählt. Fokussieren Sie mit der Tastatur die Gruppe und drücken Sie **Tab**, um die Spaltenüberschriften zu erreichen.

Die Tabelle wird rechts neben der Gruppenliste oder links neben der Gruppe in einem Layout mit Rechts-nach-Links-Ausrichtung geöffnet. Schmale Paneele halten die Tabelle über oder unter dem Menü. Wechseln Sie zwischen Namen, um Gruppen zu vergleichen. Um ein Konto zu sortieren oder zu verschieben, wechseln Sie direkt zur Tabelle. Auf dem Weg können Sie andere Gruppennamen überqueren.

![Beispiel-Kontingentprognose in 0.9.32 mit der Kontentabelle rechts neben der Gruppenliste](../../product/vscode-group-side-0932.png)

- **Reset** listet zuerst den frühesten bekannten anstehenden Reset auf. Ein Konto, das zwei Limits erreicht hat, muss möglicherweise auf beide warten. Der Wochentag wird vor der Ortszeit angezeigt. Bewegen Sie den Mauszeiger über die Uhrzeit, um das vollständige Datum anzuzeigen.
- Klicken Sie auf **Konto**, **Plan**, **5h**, **Woche** oder **Reset**. Klicken Sie erneut, um die Sortierung umzukehren. Fehlende Werte werden als Bindestriche angezeigt und bleiben am Ende.
- Die Sortierung wirkt sich nur auf die Ansicht aus. Ändern Sie die Drehreihenfolge unter **Einstellungen → Gruppen → Konten**.

Klicken Sie auf das **Ordner links neben dem Provider-Symbol**, um die vollständige Adresse und Verfügbarkeitszählungen für andere Gruppen anzuzeigen. Wählen Sie ein Ziel, **Keine Gruppe gefunden** oder **Gruppe erstellen...**. Die Änderung wird sofort gespeichert und das Konto wird am Ende der Zielliste hinzugefügt. Eine laufende Aufgabe wird fortgesetzt und der Chat behält seine ausgewählte Gruppe bei.

Der Tisch bleibt für weitere Züge offen. Während die Auswahl geöffnet ist, stellt **Rückgängig** das zuletzt verschobene Konto an seiner ursprünglichen Position wieder her. Drücken Sie **Esc**, um die Zielliste zu schließen, dann die Tabelle, dann den Picker.

![Beispiel für das Verschieben eines Kontos in eine andere Gruppe](../../product/vscode-group-move-0929.png)

In dieser Beispielprognose melden die Demoverbindungen nur Zurücksetzungszeiten. Der Plan und die Quoten sind unbekannt. Nach dem Verschieben erscheint neben der Adresse die Schaltfläche Rückgängig.

![Rückgängig stellt die vorherige Position wieder her](../../product/vscode-group-undo-0929.png)

## Wenn die Gruppe an ihre Grenzen stößt

Wenn die Umschaltung aktiviert ist, wird die gewählte Aktion angewendet, sobald alle berechtigten Mitglieder ein Limit erreicht haben. Eine leere Gruppe, ein Anmeldefehler oder die Tatsache, dass alle Mitglieder alleine beschäftigt sind, löst keinen Wechsel aus.

| Action | Wo der Service aussieht |
| --- | --- |
| **Warten Sie auf Reset** | Die ursprüngliche Gruppe nach einem Reset |
| **Ein nicht gruppiertes Konto verwenden** | Ein ausgewähltes Konto oder die Wahl der Strategie Ungrouped |
| **Eine andere Gruppe verwenden** | Eine bestimmte Gruppe oder alle Gruppen, die Freigabe erlauben |
| **Verwenden Sie jedes verfügbare Konto** | Freigeben von Gruppen und nicht gruppierten Konten |

Jede Quelle bietet einen Kandidaten mit ihrer eigenen Strategie an. Qualifizieren sich mehrere Kandidaten, vergleicht die ursprüngliche Gruppe diese nach Last und eigener Strategie. Wenn Sie eine einzelne Quelle benannt haben, bleibt die Suche innerhalb dieser Auswahl, auch wenn sie nicht verfügbar ist. Überprüfen Sie [Was kann an einen anderen Anbieter gehen](rotation.md), bevor Sie die Freigabe aktivieren.

## Erweiterte Einstellungen

Neue Gruppen beginnen mit **Erweiterte Einstellungen** aus. Sharing, mehrere Tasks und parallele Ausführung sind erlaubt. Die eigene Arbeit der Gruppe hat keinen Vorrang. Gruppen, die vor der Einführung dieses Schalters gespeichert wurden, behalten ihre Einschränkungen bei aktivierten erweiterten Einstellungen bei. Wenn Sie es ausschalten, gelten die üblichen Regeln. Wenn Sie sie wieder aktivieren, werden Ihre gespeicherten Auswahlmöglichkeiten wiederhergestellt.

![Die Übersetzungsgruppe ermöglicht gemeinsame und parallele Aufgaben und priorisiert ihre eigenen Anfragen](../../product/vscode-groups-advanced-0928.png)

Überprüfen Sie die Gruppe **Der Besitzer des Kontos**. Deaktivieren Sie **Anderen Gruppen die Verwendung der Konten dieser Gruppe erlauben**, um Mitglieder nicht mehr anderen Gruppen anzubieten. Wenn die Freigabe aktiviert ist, gibt **Priorisieren Sie die Aufgaben dieser Gruppe** ausstehenden Arbeiten des Eigentümers Vorrang. Laufende Tasks werden fortgesetzt.

| Mehrere Aufgaben auf einem Konto zulassen | Erlauben Sie die parallele Ausführung von Tasks | Wenn alle berechtigten Mitglieder beschäftigt sind |
| --- | --- | --- |
| Off | Hidden | Warten Sie auf ein kostenloses Konto, ohne eines zuzuweisen |
| On | Off | Warteschlange auf einem bestimmten Konto, bis es frei ist |
| On | On | Starten einer neuen Aufgabe, wenn Kontingent und Dienstkapazität es zulassen |

Parallele Chats können dieselben Dateien bearbeiten. Verwenden Sie separate Arbeitsordner oder führen Sie verwandte Änderungen in der Reihenfolge aus. Das [Message Queue](queue.md) steuert Anfragen innerhalb eines Chats.

## Bearbeiten oder löschen

Trennen Sie Chats und Ordner, bevor Sie eine Gruppe löschen. Wenn Sie den Löschvorgang bestätigen, bleiben die Änderungen an anderen Gruppen im Formular ungespeichert. Wenn Sie eine Verbindung entfernen, wird auch das Konto aus der Gruppe entfernt. Leere Gruppen behalten ihre Einstellungen und werden während [Export](transfer.md) übersprungen.
