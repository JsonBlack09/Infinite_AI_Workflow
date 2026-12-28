# Kontowechsel und Aufgabenfortsetzung

Wenn ein Konto sein Limit erreicht, wählt die Erweiterung automatisch das nächste verfügbare Konto des gleichen oder eines anderen Anbieters aus und setzt die gleiche Aufgabe auf der gleichen Registerkarte fort. Dazu müssen die Rotation und ein geeignetes Ziel aktiviert sein.

## Automatische Umschaltung aktivieren

1. Öffnen Sie **Einstellungen → Verbindungen**. Melden Sie sich bei mindestens zwei berechtigten Konten an. Aktivieren Sie für API Profile **Automatischer Wechsel** und gewähren Sie die für die Aufgabe benötigten Werkzeuge.
2. Öffnen Sie **Einstellungen → Gruppen** und [Konten zu einer Gruppe hinzufügen](groups.md). Wählen Sie unter **Rotation** eine Strategie und entscheiden Sie, was am Limit passiert. Speichern Sie die Gruppe.
3. Klicken Sie in der Kontoauswahl auf den Gruppennamen, um zuerst die Mitglieder zu verwenden. Verwenden Sie das Symbol neben dem Namen, um die Strategie zu ändern. **Deaktiviert** deaktiviert das Schalten.
4. Überprüfen Sie die [Haushalt](usage.md). Ein Token-Ziel ermöglicht das Umschalten. Ein prozentuales Wochenbudget bindet die Aufgabe an ein Konto an.

## Vergleichen Sie Strategien

Das erste Konto ist an seiner Grenze. Der zweite hat 40% Wochenquoten übrig und der dritte hat 75%. Beide sind im Leerlauf und unterstützen die Aufgabe.

| Strategie | Nächstes Konto |
| --- | --- |
| **Der Reihe nach** | Das zweite Konto. Auswahl umfließt am Ende der Liste |
| **Am meisten wöchentliche Quote verbleibend** | Der dritte Bericht. Dies ist die Standardeinstellung für neue Chats. Krawatten folgen der Listenanordnung |

Konten ohne wöchentliche Messungen liegen hinter gemessenen Konten zurück. Bei fehlenden Lesungen gilt die Listenreihenfolge. Follow-ups und Strategieänderungen halten den aktuellen Kontostand. Wählen Sie erneut **Auto**, um erneut zu wählen. Bei deaktiviertem Wechsel beginnt **Auto** mit dem ersten verfügbaren Konto und bleibt dort.

## Wenn die letzte Antwort das Kontingent aufgebraucht hat

Senden Sie die Nachverfolgung im selben Chat. Ein berechtigtes Konto übernimmt die Aufgabe. Andernfalls erscheint **Warten auf Quote** neben der ausstehenden Nachricht. Vermeiden Sie es, es zweimal zu senden. Wenn die automatische Wiederaufnahme aktiviert ist, wartet der Dienst auf den frühesten bekannten Reset. Bei keiner Rückstellungszeit beträgt das Standardintervall für Wiederholungen zehn Minuten. In VS Code prüfen Sie `octoaiInfinite.autoResumeOnLimitReset`.

Erweitern Sie **Am Limit** für die Reset-Zeiten. Wenn Kontingent verfügbar ist, überprüfen Sie [Werkzeugzugriff](api.md) und [Besetzte Konten](queue.md). Providerquoten und Gebühren gelten weiterhin.

## Was der nächste Agent erhält

Wenn die Arbeit nie begonnen hat, kann die vollständige Anforderung erneut versucht werden. Wenn der Agent die von Ihnen autorisierte Arbeit fortsetzt, wird er aufgefordert, das Ergebnis einer unterbrochenen Aktion zu überprüfen, bevor er sie erneut versucht. Der Arbeitsordner und die gespeicherten Änderungen bleiben erhalten. Die in der Warteschlange befindliche Arbeit wartet auf den aktuellen Task.

Das nächste Konto kann Ihre letzten Nachrichten, Antworten, Entscheidungen, Dateipfade, Code und Prüfergebnisse erhalten. Der Dienst schließt rohe Terminalprotokolle und Formularfelder aus, die als geheim markiert sind.

**Vor dem Aktivieren der Rotation**, stellen Sie sicher, dass jeder potenzielle Anbieter diese Informationen erhalten kann. Der Empfänger kann die gesamte Konversation erhalten, einschließlich Code und Daten, die in normale Nachrichten eingefügt wurden. Um den Kontext vor dem Senden selbst zu überprüfen, verwenden Sie [Neuer Chat mit Kontext](history.md).

## Wie das Gesprächsgedächtnis funktioniert

Bei Kontoänderungen bleiben Diskussionen erhalten, bevor Sie Arbeiten zuweisen. Der Assistent schlägt beispielsweise zwei Gruppierungsmethoden vor. Sie antworten „der zweite“ und fragen, warum. Beide Optionen, Ihre Antwort und die Frage, reisen zusammen. Der Assistent wird gebeten, die Frage zu beantworten. Um auf einen Vorschlag zu reagieren, benötigen wir Ihre Zustimmung.

- **Aktuelle Austauschprogramme.** Die Erweiterung liest öffentliche Nachrichten in der Reihenfolge entlang des ausgewählten Zweiges, einschließlich Assistenten-Antworten und öffentliche Antworten auf Formulare. Ein kurzes Gespräch reist in vollem Umfang. Eine frühere Pause kann an der ursprünglichen Stelle vor einer späteren Anforderung zur Fortsetzung angezeigt werden.
- **Geschichte** Nach einer Antwort in einem langen Gespräch kann dieselbe Verbindung Alternativen, Gründe, Entscheidungen und Korrekturen zusammenfassen. Diese separate Hintergrundanforderung verbraucht Token. Die Erweiterung speichert die Zusammenfassung und die letzte bedeckte Nachricht lokal. Das nächste Update verwendet diese Zusammenfassung und nachfolgende Austausche.
- **Arbeitszustand.** Wenn Tools ausgeführt wurden, enthalten die letzten Aufrufe ihre Namen und ob sie erfolgreich waren, fehlgeschlagen sind oder ein unbekanntes Ergebnis haben. Dateiänderungen und unvollendete Schritte werden separat angezeigt. Eine Diskussion ohne Aktionen hat keinen Arbeitsbereich.

**Was passiert an einem Schalter**

Eine Frage bleibt eine Frage. Ein kurzes „do it“ folgt dem Vorschlag, auf den es sich bezieht. Öffentliche Formularfragen halten ihre Optionen in Ordnung. Die Erweiterung wartet darauf, dass Sie ein offenes Formular beantworten. Wenn nach einer bestätigten endgültigen Antwort ein Limit erreicht wird, wartet der Dienst auf die nächste Nachricht. Angehaltene Arbeit bleibt angehalten. Mit dem Stoppknopf können Sie die Arbeit zuverlässig stoppen. Das Modell interpretiert Freiformanweisungen.

Wenn ein Limit die Arbeit unterbricht, erhält der nächste Agent Informationen über vorherige Operationen. Überprüfen Sie ein unsicheres Ergebnis, bevor Sie den Vorgang wiederholen. Historische Nachrichten und Zusammenfassungen alleine berechtigen nicht zu Aktionen.

**Wie viel passt**

Der Dienst schätzt die Textgröße und erlaubt bis zu 60% des Kontextfensters des Empfängers für den Verlauf und die Anfrage. So bleibt Platz für Anweisungen, Werkzeuge und die Antwort. Sie können das Fenster für ein [benutzerdefiniert API](api.md) angeben. Unbekannte Fenster gehen standardmäßig auf eine Schätzung von 8,192 Token für API und lokale Modelle oder 32,768 für andere Verbindungen. Wenn Sie das Modell nach dem Öffnen eines Entwurfs ändern, kann es sein, dass ältere Texte wieder verkürzt werden. Die Anfrage am Ende bleibt intakt.

Bei plötzlichem Limit verwendet der Dienst die gespeicherte Zusammenfassung und so viele nachfolgende Austausche wie nötig. Ohne Zusammenfassung werden jüngere Austausche bevorzugt. Eine sehr lange Nachricht kann bis zum Ende gekürzt werden. Überprüfen Sie wichtige Details in der [Neuer Chat-Entwurf](history.md). Das Öffnen ruft das Modell nicht auf.

Der Dienst fordert eine Zusammenfassung zwischen Antworten in einer lokalen Hostsitzung an. Mit einem Token-Budget überprüft es die verbleibende Bereitstellung und zeichnet die vom Anbieter gemeldete Nutzung auf. Wöchentliche prozentuale Limits, monetäre Obergrenzen und isolierte Laufzeiten deaktivieren diese Hintergrundanforderung. Der Dienst wechselt nicht zwischen Konten, um eine Zusammenfassung zu erstellen.
