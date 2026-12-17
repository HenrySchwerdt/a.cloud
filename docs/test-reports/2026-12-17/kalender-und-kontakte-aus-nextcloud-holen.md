# Kalender und Kontakte aus Nextcloud holen

Stand der Prüfung: PR 9, 17.12.2026. Geprüft mit selbst erzeugten Dateien im Nextcloud-Stil, nicht mit einer echten Nextcloud-Datei. Was nicht geprüft ist, steht unten.

## Kalender

1. In Nextcloud: Kalender-App, beim Kalender die drei Punkte, "Exportieren". Man erhält eine `.ics`-Datei je Kalender.
2. In a.cloud: `Kalender`, links bei "Meine Kalender" das Plus ("Kalender hinzufügen"), "Neuer Kalender", Namen eingeben, `Speichern`. Für jeden Nextcloud-Kalender ein eigener Kalender.
3. Beim neuen Kalender die drei Punkte ("Optionen für …"), `.ics-Datei importieren`, die Datei wählen. Es erscheint "n neue und 0 geänderte Termine importiert".
4. Termine prüfen (Monatsansicht in die Zukunft blättern): Serien, einzeln verschobene Termine, ausgenommene Tage, Erinnerungen, deutsche Texte, Zeitzonen und der Sommerzeitwechsel kamen im Test richtig an. Der Import darf wiederholt werden, es entstehen keine Doppelten.

Was dabei nicht mitkommt:
- **Aufgaben (VTODO) gehen verloren**, ohne Meldung; a.cloud hat im Web keine Aufgabenansicht. Aufgaben vorher anders sichern.
- Die Kalenderfarbe wird nicht übernommen: Farbe beim Kalender selbst wählen.
- Erinnerungen werden nur angezeigt, solange der Kalender im Browser offen ist.
- Einladungen: Teilnehmer mit Adressen, die zu keinem a.cloud-Konto gehören, werden nicht angemailt.

Alternative, ebenfalls geprüft: die einzelne Datei per CalDAV ablegen (`PUT /remote.php/dav/calendars/<benutzer>/personal/<name>.ics`); sie kommt unverändert zurück.

## Kontakte

1. In Nextcloud: Kontakte, beim Adressbuch die drei Punkte oder Einstellungen, "Herunterladen" (`.vcf`).
2. In a.cloud: `Kontakte` > `Importieren` > `Datei auswählen`. Danach "n Kontakte erstellt".
3. Gruppen (Kategorien) werden zu Labels. Fotos, mehrere Nummern und Adressen, Geburtstag, Notizen und Umlaute bleiben erhalten. Der Geburtstag erscheint im Kalender "Geburtstage".
4. Den Import ein zweites Mal auszuführen ist unschädlich ("Kontakte übersprungen, weil sie schon vorhanden sind"; Erkennung über die UID).
5. Doppelte mit anderer UID: `Duplikate` > `Zusammenführen`. Labels, Foto und Nummern werden zusammengelegt.
6. 3.000 Kontakte in einer Datei brauchten 2 Sekunden.

Grenzen: Die Liste zeigt 100 Kontakte je Seite. Labelnamen sind nicht durchsuchbar. Ein vCard-Export aus a.cloud selbst wurde nicht geprüft.
