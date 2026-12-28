# Chatverlauf und Kontext

## Eine Unterhaltung suchen

Suche **Session Manager** nach Titel oder Anfrage. **Aktiv** zeigt arbeitende und wartende Aufgaben. **Entwürfe** findet unversandte Nachrichten. Titel stammen von der ersten sinnvollen Anfrage lokal. **Umbenennen** ändert die gesamte Kette. **Titel neu generieren** baut den Namen ohne Modellquoten neu auf. Verwenden Sie Ordner, um Chats zu organisieren und [Kontogruppen erstellen](groups.md), um auszuwählen, wer an ihnen arbeitet.

**Lokal** zeigt die Aufgaben der installierten Agenten und lokale Server-Chats an. **Cloud** zeigt externe APIs, VS Code Modelle und verfügbare Claude Code Historie. Beim Umschalten von Listen werden keine Projektdateien hochgeladen. Aktualisieren Sie mit einer kompatiblen Claude Code-Erweiterung den Cloud-Verlauf für den schreibgeschützten Zugriff. Es bleibt im Speicher, bis das Fenster geschlossen wird.

## Wiederverwenden einer Eingabeaufforderung

Klicken Sie in das Nachrichtenfeld eines Agenten oder Models Chat.

1. Drücken Sie **↑**, um Ihre letzte gesendete Eingabeaufforderung aufzurufen. Drücken Sie sie erneut, um weiter zurückzugehen.
2. Drücke **↓**, um vorwärts zu gehen. Ein weiterer Druck nach der neuesten Eingabeaufforderung stellt Ihren Entwurf und die Cursorposition wieder her.
3. Um eine Aufforderung erneut zu senden, bearbeiten Sie sie bei Bedarf und drücken Sie **Enter**. Die Pfeile senden niemals eine Nachricht. Das Original bleibt im Gespräch.

In einer mehrzeiligen Nachricht ruft **↑** eine Eingabeaufforderung in der ersten Zeile auf und **↓** bewegt sich in der letzten Zeile vorwärts. Dazu gehören Linien, die sich um das Fenster drehen. Ansonsten bewegen die Pfeile den Cursor.

Jeder Chat hat seine eigene Geschichte. Gespeicherte Eingabeaufforderungen bleiben nach einem Neustart verfügbar, einschließlich der Eingabeauffordern aus früheren Teilen derselben Aufgabe. Mit Rückruf wird nur der Text zurückgeholt. Fügen Sie alle Dateien, die Sie benötigen, erneut an. Nicht gesendete Entwürfe bleiben im Speicher, solange der Tab geöffnet ist.

## Einen vorherigen Teil wiederholen

![Beispiel, das Teil vier über drei früheren Chats zeigt](../../../media/marketplace-chat-tree.png)

Nach drei Schaltern ist Teil vier oben. Die drei früheren Chats werden unten angezeigt, neueste zuerst. Die Suche findet zusammengefaltete Teile. Wählen Sie **Aktuellen Chat öffnen** am Ende eines früheren Teils, um zurückzukehren. Vergleichen Sie ihre [Statistiken](usage.md).

Klicken Sie bei langen Antworten oben auf die festgehaltene Anfrage, um sie vollständig zu lesen. Die Pfeile auf der rechten Seite bewegen sich zwischen den Anfragen. Der Zähler öffnet eine Liste mit Suche ab zehn geladenen Anfragen. Kopieren Sie einen Codeblock oder eine Tabelle für sich oder verwenden Sie **Kopieren** unter der Antwort für die gesamte Markdown-Nachricht.

## Neuer Chat mit Kontext

Wählen Sie **⋯ → Neuer Chat mit Kontext** in der gewünschten Zeile. Sie können einen früheren Teil auswählen, ohne ihn zu öffnen.

![Chat-Zeilenmenü in VS Code](../../product/vscode-chat-context.png)

Überprüfen Sie den Kontext der Unterhaltung auf der neuen Registerkarte und die Kopie des Entwurfstexts aus einem geöffneten Chat. Entfernen Sie unerwünschte Details, überprüfen Sie Ordner, Berechtigungen und Konto und fügen Sie Anhänge erneut hinzu. Das Model erhält den Text, wenn Sie ihn senden. Der separate Chat startet ohne die ursprüngliche Warteschlange und Worktrees. Kopieren Sie wichtige Entwürfe, bevor Sie das Fenster neu laden.

Der Entwurf behält die Sprecher und die Nachrichtenreihenfolge bei. Wenn Sie „die zweite Option“ sehen, überprüfen Sie, ob die vorherige Antwort die Liste der Optionen enthält. Für eine längere Diskussion lesen Sie bitte das [Zusammenfassung und aktuelle Austausch](rotation.md).

## Teil oder Kette löschen

[Exportieren der Konversation](transfer.md) und speichern Sie nützliche Worktree-Bearbeitungen zuerst. Im aktuellen Chat zeigt **⋯ → Löschen** die Anzahl der Teile an. Das Löschen aller Teile schließt reduzierte Chats ein. Das Löschen einer früheren Zeile wirkt sich nur auf diesen Teil aus. Überprüfen Sie die Zählung vor der Bestätigung.
