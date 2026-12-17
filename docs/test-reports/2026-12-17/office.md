# Funktionsliste Office: Docs, Sheets, Slides

Tester: Office-Prüfung auf Port 8093, Datenbank pr9_t2, Pull Request 9 (Commit 37c15a3), Debug-Build, Chromium de-DE 1440x860 und 390x844. Konten: anna (Admin), bob (normal). Stand 17.12.2026.

Verfahren: Jede Funktion wurde im Browser bedient und danach auf einem zweiten Weg geprüft: Neuladen, heruntergeladene Datei (Teile per `unzip`/Python gelesen), Rechnen und Rendern mit `soffice --headless`, oder Abfrage des Modells (`GET /office/{id}/model`). „OK“ heißt: Wirkung nach Neuladen und in der Datei da. Wo mein Skript Schuld hätte sein können, wurde ein zweiter Weg versucht (das ist unter den Befunden angegeben).

Hinweis zur Umgebung: Mitten im Test wurde `server/public/build` im gemeinsamen Baum neu gebaut (11:41); mein Server lieferte danach 404 auf die Skripte, ich habe ihn mit `pr9-up.sh` neu gestartet. Die Ergebnisse davor und danach sind nicht verwechselt.

## Zählung

| Urteil | Anzahl |
|---|---|
| OK | 64 |
| HAKT | 21 |
| KAPUTT | 18 |
| FEHLT | 7 |
| NICHT GETESTET | 8 |
| zusammen | 118 |

## Tabelle (nach Schaden geordnet: Datenverlust und falsche Dateien zuerst)

| Bereich | Funktion | Urteil | Was passiert |
|---|---|---|---|
| Sheets | Blatt löschen (im Editor angelegtes Blatt) | KAPUTT | Speichern schlägt mit 422 fehl: „Nicht gespeichert“, danach gehen alle weiteren Änderungen nicht in die Datei. |
| Sheets | Rückgängig/Wiederholen über 10 gemischte Schritte | KAPUTT | Eingaben, Format, Zeile einfügen, Sortieren gehen; „Blatt hinzufügen“ rückgängig sendet removedSheets und der Server antwortet 422, danach wird nichts mehr gespeichert. |
| Sheets | 20.000 Zeilen: Zelle ändern oder sortieren und speichern | KAPUTT | Server antwortet 500 (Konverter von SIGXCPU beendet); Anzeige „Nicht gespeichert, neuer Versuch“, nichts kommt in die Datei. Debug-Build, Release nicht geprüft. |
| Speichern | Nach dem Tippen sofort neu laden (unter 1,5 s) | KAPUTT | Die Anfrage wird beim Neuladen abgebrochen, der letzte Satz fehlt; ein Browser-Tab, das sofort schließt, sendet nichts (Automatisierung, echter Browser nicht gegengeprüft). |
| Docs | Tabelle: Zeile/Spalte löschen per Rechtsklick auf eine andere Zelle | KAPUTT | Gelöscht wird die Spalte/Zeile des alten Cursors, nicht die angeklickte. |
| Docs | Link einfügen und Eingabetaste im Adressfeld | KAPUTT | Link wird nicht gesetzt, der markierte Text wird durch Zeilenumbrüche ersetzt. |
| Docs | Seite einrichten (Format, Querformat, Ränder) | KAPUTT | Wirkt nur im Editor; Datei behält A4 hoch und 2,54 cm, nach Neuladen steht wieder 2,54 im Dialog. |
| Docs | Checkliste | KAPUTT | Im Editor Kästchen, nach Neuladen und in der Datei nur ein normaler Aufzählungspunkt. |
| Sheets | ZÄHLENWENN, ZÄHLENWENNS, LÄNGE, GLÄTTEN, SÄUBERN, KGRÖSSTE | KAPUTT | Im Editor richtiger Wert, in der Datei steht der deutsche Name: LibreOffice rechnet #NAME?. |
| Sheets | Datum, Uhrzeit, Prozent und „12€“ eintippen | KAPUTT | „17.12.2026“, „12:30“, „50%“ bleiben Text (linksbündig), SUMME/Sortierung/Datumsrechnung greifen nicht. |
| Sheets | WENNS (und andere neue Funktionen wie XVERWEIS) in der Datei | KAPUTT | Ohne _xlfn.-Vorsatz gespeichert, LibreOffice rechnet WENNS als #NAME? (Excel vermutlich ebenso). |
| Sheets | TEXT(Zahl;"0,00") | KAPUTT | TEXT(1234,5;"0,00") ergibt „1.234“, TEXT(5;"0,00") ergibt „005“ statt „1234,50“ / „5,00“. |
| Sheets | Matrix-Funktionen (SEQUENZ, SORTIEREN, FILTER, MTRANS) | KAPUTT | Es erscheint nur der erste Wert, die Ergebnisse laufen nicht in die Nachbarzellen. |
| Docs | Tabelle ohne Rahmen in importierter Datei speichern | KAPUTT | Beim ersten Speichern bekommt eine Tabelle ohne Rahmen ein tblBorders mit Linien auf allen Seiten (Optik der Datei ändert sich). |
| Docs | Hervorhebungsfarbe | KAPUTT | Im Editor gelb, in der Datei ungültiges w:highlight w:val="#ffff00": LibreOffice zeigt keine Hervorhebung, Word kann die Datei beanstanden. |
| Docs | Absatzformat Titel und Untertitel | KAPUTT | Im Editor groß, in der Datei fehlt die Stildefinition: in LibreOffice/Word wird „Titel“ normaler Text. |
| Docs | Kommentar mit Cmd+Enter absenden | KAPUTT | Der Kommentar wird gesendet, zusätzlich fügt das Dokument einen Seitenumbruch ein. |
| Docs | Bilder in einem Dokument mit mehreren Bildern beim ersten Öffnen | KAPUTT | Von 10 Bildern fehlten 3 (404 auf /office/{id}/media), erst Neuladen holt sie; im Korpus-Lauf (jeweils eine Datei nacheinander) kam das nicht vor. |
| Docs | Schreibgeschützt geteilt (Betrachter) | HAKT | Server sperrt sauber (403), aber der Editor zeigt weiter „Bearbeiten“, eine aktive Symbolleiste und keinen Hinweis; Tippen tut nichts. |
| Docs | Version wiederherstellen | HAKT | Datei geht zurück, aber der offene Editor zeigt weiter den alten Text bis zum Neuladen. |
| Sheets | Fett, Kursiv, Durchgestrichen, Schriftgröße | HAKT | Wirkt, aber die Schrift der Zelle wechselt in der Datei von Arial zu Calibri. |
| Sheets | Fixieren (1 Zeile, 1 Spalte, keine) | HAKT | „1 Zeile“ fixiert alles bis zur aktiven Zeile (stand bei Zeile 8: 8 Zeilen). |
| Sheets | Einfügen aus Excel-/Google-HTML und Text | HAKT | Werte kommen an; Fett/Füllung fehlen, Datum bleibt Text, eingefügte Formel zeigt eine leere Zelle bis zum Neuladen. |
| Speichern | Zwei Personen gleichzeitig am selben Dokument | HAKT | Gleicher klarer Dialog; kein gemeinsames Bearbeiten, wer später speichert muss als Kopie sichern. |
| Docs | Absatzformat Überschrift 1 bis 3 anwenden | HAKT | Der Eintrag öffnet nur ein Untermenü, erst der zweite Klick „anwenden“ setzt das Format (Heading1 steht in der Datei). |
| Sheets | Diagramm einfügen (Säulen, Linie) | HAKT | Diagramm ist da und steht in der Datei (barChart/lineChart), aber alle Balken sind schwarz. |
| Slides | Titel und Text (Layout „Titel und Inhalt“), Text tippen | HAKT | Funktioniert und steht in der pptx; leere Platzhalter zeigen keinen Hinweis („Titel hinzufügen“), nur einen Aufzählungspunkt. |
| Handy | Docs, Sheets auf dem Handy (390 px) | HAKT | Öffnet im Lesemodus; Menüleiste bei „Einfüg…“ abgeschnitten, Tools/Hilfe/Daten nicht erreichbar; Seitentext winzig. Bearbeiten nach Moduswechsel funktioniert und speichert. |
| Dateien | Darstellung docx gegenüber LibreOffice (5 Dateien) | HAKT | Kopf-/Fußzeilen früherer Abschnitte und Fußnoten fehlen im Editor, Bild im Fließtext nur als Platzhalter, Tabelle ohne Rahmen bekommt Rahmen. |
| Dateien | Darstellung xlsx gegenüber LibreOffice (5 Dateien) | HAKT | Diagramm schwarz und als Säulen statt Balken, Bild im Blatt fehlt, Formelzellen aus LibreOffice zeigen #ERROR!. |
| Dateien | Darstellung pptx gegenüber LibreOffice (5 Dateien) | HAKT | Stern als Rechteck, Diagramm als Platzhalter „object“, Tabellenformat fehlt, Bildausschnitt ignoriert, Aufzählungszeichen als Kästchen. |
| Docs | Versionsverlauf zeigen (mehrere Sitzungen) | HAKT | Liste nur mit Uhrzeit und Größe, keine Vorschau; zusätzlich zeigt die Liste in einer einzigen Sitzung nur „Aktuelle Version“, auch nach „Jetzt speichern“. |
| Sheets | Weitere Formate (Zahl, Datum, Uhrzeit …) | HAKT | Liste da; das eingebaute Datumsformat der Datei erscheint als 12-31-25 (US-Reihenfolge) in der deutschen Oberfläche. |
| Sheets | Summe-Menü (Σ) | HAKT | Liegt hinter „Mehr“, Einträge heißen englisch SUM, AVERAGE, COUNT; Ergebnis stimmt. |
| Sheets | DATUM, HEUTE als Datum anzeigen | HAKT | Zeigt die Seriennummer 46373 statt 17.12.2026. |
| Sheets | Mehrere Blätter (hinzufügen, umbenennen, Duplizieren-Menü) | HAKT | Funktioniert, aber das erste Blatt heißt „Sheet1“, neue „Tabellenblatt2“. |
| Sheets | Rechtsklick auf eine Zelle | HAKT | Menü nur mit Löschen, Zeile/Spalte einfügen und löschen, Verbinden/Trennen; kein Ausschneiden, Kopieren, Einfügen. |
| Docs | Format übertragen | HAKT | Nur mit Ziehen über den Zieltext, ein Dreifachklick überträgt nichts. |
| Docs | Bild einfügen (Knopf → „Vom Computer hochladen“) | HAKT | Funktioniert und liegt als media/…png in der Datei, aber zwei Schritte; Alt-Text ist vorbelegt mit dem Dateinamen „red.png“. |
| Docs | Tabelle: Rahmen/Linien einstellen | FEHLT | Die Tabellenleiste hat keine Rahmenwahl; nur Zellenfarbe, Ausrichtung, Verbinden, Kopfzeile, Formate, Löschen. |
| Sheets | RANG, AGGREGAT, VARIANZ | FEHLT | Im Editor #NAME?. |
| Slides | Neue Präsentation anlegen (Neu-Menü in Dateien) | FEHLT | Das Neu-Menü bietet nur Ordner, Dokument, Tabelle, Upload, Termin, Kontakt, Vorgang; ein Deck lässt sich nur per Hochladen oder Aufruf von POST /office anlegen. |
| Slides | Tabelle einfügen | FEHLT | Kein Menüeintrag und kein Knopf. |
| Slides | Tabelle in importierter Datei bearbeiten | FEHLT | Tabellen werden angezeigt (ohne Fett, Füllung, Rahmen), Zelltext lässt sich nicht ändern; Datei bleibt unverändert. |
| Slides | Rechtsklick auf Shape oder Folienfläche | FEHLT | Kein Menü; nur im Filmstreifen (Duplizieren, Ausblenden, Löschen). |
| Handy | Slides auf dem Handy | FEHLT | Nur Ansicht mit Vor/Zurück, auch im „Bearbeiten“-Modus keine Bearbeitung. |
| Docs | Tabelle: Tabellenformate-Galerie, Spalte per Ziehen verschieben | NICHT GETESTET | Popover der Galerie ließ sich nicht automatisch bedienen, Verschieben-Griffe nicht geprüft. |
| Docs | Bild: Textumbruch-Menü | NICHT GETESTET | Knopf „Textumbruch“ vorhanden, nicht geprüft. |
| Docs | Zoom, Dokumentgliederung | NICHT GETESTET | Zoom ändert die Anzeige auf 110 %; Gliederung öffnet, Inhalt nicht geprüft. |
| Docs | Kopie erstellen, Hilfe → Tastenkürzel, Einfügen → Link/Seitenzahl-Untermenüs | NICHT GETESTET | Menüeintrag reagiert, Ergebnis (Kopie, Dialog) nicht weiter geprüft. |
| Docs | Einfügen aus Word (Paste von Formatierung) | NICHT GETESTET | Nicht ausgeführt. |
| Sheets | Filter-Auswahl anwenden (Dropdown am Spaltenkopf) | NICHT GETESTET | Nicht ausgeführt. |
| Sheets | Bilder im Blatt, Datenüberprüfung, Notizen/Kommentare zu Zellen, benannte Bereiche, Spaltenbreite ziehen | NICHT GETESTET | Bilder und Notizen aus importierten Dateien bleiben in der Datei, einfügen oder anzeigen ließ sich nichts (Bild wird nicht gezeigt, siehe Dateien). |
| Slides | Textfeld/Titel mit Aufzählung, Link, Zentriert, Schriftgröße | NICHT GETESTET | Knöpfe gedrückt, Wirkung in der Datei nicht geprüft. |
| Docs | Neues Dokument aus Neu-Menü, Text tippen, Neuladen, Download | OK | Text erscheint nach Neuladen und steht im heruntergeladenen docx (Teil word/document.xml). |
| Docs | Fett, Kursiv, Unterstrichen, Durchgestrichen, Hoch-/Tiefgestellt | OK | Alle fünf Formate stehen als Run-Eigenschaften in der Datei. |
| Docs | Textfarbe | OK | Farbe steht als w:color in der Datei. |
| Docs | Schriftart und Schriftgröße (Knöpfe + / −) | OK | Times New Roman und Größenänderung stehen in der Datei. |
| Docs | Ausrichten (zentriert, Blocksatz), Einzug, Zeilenabstand doppelt | OK | w:jc, w:ind und w:spacing stehen in der Datei. |
| Docs | Aufzählung und Nummerierte Liste | OK | Eigene Listen mit numbering.xml, Neuladen zeigt sie wieder. |
| Docs | Link einfügen mit Übernehmen | OK | Hyperlink samt Relationship steht in der Datei. |
| Docs | Seitenumbruch (Strg+Enter / Einfügen) | OK | w:br w:type="page" steht in der Datei. |
| Docs | Kopfzeile, Fußzeile, Seitenzahl | OK | header/footer-Teile mit PAGE-Feld stehen in der Datei; die Datei enthält nach dem zweiten Speichern doppelte, unbenutzte Teile header2/footer2. |
| Docs | Datum einfügen, Sonderzeichen einfügen | OK | „17. Dezember 2026“ und „‚“ landen im Text der Datei. |
| Docs | Tabelle einfügen (Raster, Stile), Zellen tippen mit Tab | OK | 3×4-Tabelle mit tblGrid in der Datei; Zeilen/Spalten kommen nach Neuladen wieder. |
| Docs | Tabelle: Kopfzeile färben (Zellenfarbe) | OK | w:shd fill d9ead3 in den markierten Zellen, auch nach Neuladen. |
| Docs | Tabelle: Spalte rechts einfügen, Zeile unterhalb einfügen | OK | Spalten- und Zeilenzahl ändern sich im Editor und in der Datei. |
| Docs | Tabelle: Zellen verbinden | OK | w:gridSpan steht in der Datei. |
| Docs | Tabelle: Spaltenbreite ziehen | OK | tcW/gridCol ändern sich (3004/604 dxa). |
| Docs | Tabelle: vertikale Ausrichtung | OK | w:vAlign bottom steht in der Datei. |
| Docs | Tabelle: Kopfzeile-Schalter (Titelzeile wiederholen) | OK | w:tblHeader steht in der Datei. |
| Docs | Bild: 8 Griffe, Größe ziehen, Ausrichtung | OK | Größe 4,17 → 2,6 Zoll steht als wp:extent in der Datei; die Datei bekommt dabei eine überflüssige zweite Bild-Relationship. |
| Docs | Kommentar hinzufügen (Knopf, Panel) | OK | comments.xml mit Autor, Datum und Text steht in der Datei. |
| Docs | Suchen und Ersetzen (Cmd+H), Alle ersetzen | OK | Alle drei „Haus“ → „Boot“ in einem Schritt, ein Rückgängig stellt alle wieder her. |
| Docs | Rückgängig / Wiederholen (Knopf, Strg+Z) | OK | Funktioniert über mehrere Schritte. |
| Docs | Formatierung löschen | OK | Fett fällt weg. |
| Docs | Wortanzahl (Tools) | OK | Zeigt Seiten, Wörter, Zeichen. |
| Docs | Drucken (Knopf, Menü, Strg+P) | OK | Ruft den Druckdialog des Browsers auf. |
| Docs | Teilen-Dialog, Person als Betrachter/Bearbeiter hinzufügen | OK | Bob wird gefunden, Rolle wählbar, Zugriff greift sofort. |
| Docs | Titel umbenennen (Klick auf Namen) | OK | Dateiname wird zu „Umbenannt-Test.docx“. |
| Docs | Download (Datei → Herunterladen) | OK | docx öffnet in LibreOffice. |
| Docs | Rechtsklick im Text/in der Tabelle | OK | Menü mit Ausschneiden, Kopieren, Einfügen, Link, Tabellenbefehlen (die Tabellenbefehle: siehe oben). |
| Sheets | Zahlen/Text eintippen, Neuladen, Download | OK | Zellen stehen nach Neuladen da, xlsx mit Formeln und Cache-Werten. |
| Sheets | Deutsche Formeln: SUMME, WENN, SVERWEIS, XVERWEIS, SUMMEWENNS, SUMMENPRODUKT, MITTELWERT, INDEX/VERGLEICH, WENNFEHLER | OK | Werte stimmen, in der Datei stehen englische Namen (SUM, VLOOKUP, XLOOKUP …). |
| Sheets | Fehlerwerte (#DIV/0!, #NAME?, #VALUE!) | OK | Rot angezeigt; in der Datei als t="e". |
| Sheets | Absolute Bezüge ($B$2), Bezug auf anderes Blatt (Zahlen!A1) | OK | Werte stimmen, LibreOffice rechnet dasselbe. |
| Sheets | Neu berechnen nach Änderung einer Zelle | OK | B1 folgt A1 sofort. |
| Sheets | Füllgriff (Reihe 1,2 → 6; Formel nach unten) | OK | Reihe 3…6 und F1*2 → F2*2, F3*2, F4*2. |
| Sheets | Sortieren A–Z / Z–A (Menü und Spaltenkopf) | OK | Zeilen bleiben zusammen, Stile wandern mit. |
| Sheets | Filter erstellen | OK | autoFilter ref="I1:J4" steht in der Datei. |
| Sheets | Bedingte Formatierung (Größer als 30 → rot) | OK | Zellen färben sich, cfRule steht in der Datei. |
| Sheets | Zellen verbinden, Zellen trennen | OK | mergeCell erscheint und verschwindet in der Datei. |
| Sheets | Blatt löschen (Blatt aus importierter Datei) | OK | Speichern 200. |
| Sheets | Füllfarbe, Textfarbe, rechtsbündig, Textumbruch, Währung, Prozent, Dezimalstellen | OK | Stile stehen in styles.xml und an den Zellen. |
| Sheets | 20.000 Zeilen: öffnen, scrollen, Summen in der Statusleiste | OK | Öffnet in 5 s, Strg+Pfeil springt in 1,6 s, Statusleiste zeigt Summe/Anzahl. |
| Sheets | Rechtsklick Zeilenkopf / Spaltenkopf / Blatt-Tab | OK | Einfügen, Löschen, Ausblenden, Fixieren, Sortieren, Umbenennen, Duplizieren, Farbe, Verschieben. |
| Sheets | Menü Daten → Zeile/Spalte löschen, Bearbeiten → Löschen, Entf | OK | Richtige Zeile/Spalte/Zelle wird entfernt. |
| Sheets | Zoom, Drucken, Versionsverlauf, Herunterladen | OK | Zoom 50–200 %, Druckaufruf, Versionsdialog, xlsx-Download. |
| Slides | Neue Folie mit Layout (Titelfolie, Titel und Inhalt, Zwei Spalten, Leer) | OK | Folie erscheint, Platzhalter wechseln. |
| Slides | Shape verschieben und vergrößern (ziehen) | OK | Position und Größe stehen als a:off/a:ext in der pptx und nach Neuladen. |
| Slides | Bild einfügen | OK | Bild erscheint, media/…png in der Datei. |
| Slides | Form einfügen (Rechteck, abgerundet, Ellipse, Linie, Pfeil) | OK | prst-Geometrien stehen in der Datei; „Pfeil“ wird als Linie gespeichert. |
| Slides | Textfeld | OK | Text steht in der Datei. |
| Slides | Füllfarbe, Linienfarbe, Textfarbe, Fett | OK | srgbClr und b="1" in der Datei. |
| Slides | Hintergrund der Folie (Farbfeld) | OK | p:bg mit solidFill steht in der Datei; Hex-Feld mit Enter nicht wirksam geprüft. |
| Slides | Sprechernotizen | OK | notesSlide mit Text steht in der Datei, bleibt bei der richtigen Folie. |
| Slides | Folien umsortieren (Ziehen im Filmstreifen) | OK | Reihenfolge und Notizen wandern mit. |
| Slides | Folie duplizieren, Folie löschen, Folie ausblenden | OK | Anzahl stimmt in der Datei, show="0" wird gesetzt. |
| Slides | Präsentieren (Ansicht → Präsentation von Anfang / ab dieser Folie) | OK | Vollbild mit „1 / 3“; Weiterblättern nur bis zur zweiten Folie geprüft. |
| Slides | Herunterladen, Rückgängig, Löschen, Duplizieren per Cmd+D, Anordnen | OK | Download pptx, Rückgängig stellt Form zurück. |
| Dateien | Alle 85 Korpusdateien öffnen (26 docx, 33 xlsx, 26 pptx) | OK | Alle öffnen ohne Meldung, kein Konsolenfehler, keine 4xx beim Öffnen, kein schreibgeschütztes Banner. |
| Dateien | Ein Wort/Zelle ändern, speichern, Download (docx) | OK | 26/26 speichern (mit Zielabsatz im Hauptteil); alle übrigen Teile bleiben bytegleich. |
| Dateien | Ein Wort/Zelle ändern, speichern, Download (xlsx) | OK | 33/33; Diagramme, Zeichnungen, Kommentare, Tabellen, bedingte Formate bleiben; nur calcChain.xml entfällt. |
| Dateien | Ein Text ändern, speichern, Download (pptx) | OK | 14 von 26 hatten ein bearbeitbares Textfeld, alle 14 speichern; übrige Teile bleiben bytegleich. |
| Speichern | Zwei Tabs derselben Person, gleichzeitig tippen | OK | Zweiter Tab bekommt „Diese Datei wurde anderswo geändert“ mit drei Auswahlmöglichkeiten; nichts geht verloren, der zuerst Gespeicherte bleibt. |
| Speichern | Seite verlassen (Dateien öffnen) kurz nach dem Tippen | OK | Gespeichert. |
| Speichern | Server stoppen während des Tippens, wieder starten | OK | „Nicht gespeichert, neuer Versuch“, nach dem Start ca. 15 s später ist alles in der Datei. |
| Speichern | Schreibgeschützte Freigabe: Direktaufruf der API | OK | PUT als Betrachter liefert 403. |

## Befunde im Einzelnen (KAPUTT zuerst, dann HAKT)

Bilder liegen in `bilder/` (Vorsatz `office-`). Ursachen sind Fundstellen im geprüften Code; wo nur ein Verdacht besteht, steht das dabei.

### KAPUTT

**1. Sheets: ein im Editor angelegtes Blatt lässt sich nicht löschen, danach wird nichts mehr gespeichert**
- Schritte: neue Tabelle, Zahl in A1, „+“ (Tabellenblatt hinzufügen), 2,5 s warten, Rechtsklick auf „Tabellenblatt2“, Löschen, im Dialog „Löschen“ bestätigen. Dasselbe nach vorherigem Neuladen der Seite.
- Erwartet: Blatt weg, Zustand „Gespeichert“.
- Tatsächlich: Antwort 422 `unreadable_file`, oben rot „Nicht gespeichert: Der Server kann diese Änderung nicht übernehmen“, ein Dialog bietet nur „Meine Version als Kopie speichern“. Eine weitere Eingabe danach kommt nicht in die Datei (Modell blieb bei zwei Blättern). Blätter aus einer importierten Datei (lo-book.xlsx, „Second sheet“) lassen sich löschen.
- Bilder: `bilder/office-sheets-blatt-loeschen-422.webp`, `bilder/office-sheets-undo-422.webp`
- Ursache: Serverlog `an office conversion failed error="the file has no the file has no xl/worksheets/sheet2.xml"` (pr9-8093.log, z. B. Zeile 304, 553). `crates/office/src/xlsx/apply.rs:71` entfernt das Blatt aus dem Modell, der Dateischreiber sucht danach den Teil sheet2.xml im Ausgangspaket (nicht weiter verfolgt, Doppeltext „the file has no the file has no“ in der Meldung).

**2. Sheets: Rückgängig über zehn gemischte Schritte**
- Schritte: A1=1, A2=2, A1 fett, B1 =A1+A2, C1:D1 verbinden, Zeile einfügen, Sortieren Z–A, Fixieren, Blatt hinzufügen, Eingabe auf Blatt 1; dann zehnmal Cmd+Z.
- Erwartet: Schritt für Schritt zurück bis zum leeren Blatt.
- Tatsächlich: Der erste Schritt geht zurück. Der Rückgang von „Blatt hinzufügen“ schickt `removedSheets:["s2"]` und der Server antwortet 422 (gleiche Ursache wie Punkt 1). Ab da steht „Nicht gespeichert“, die Datei bleibt auf dem Stand vor dem Rückgängig. Rückgängig von Eingaben, Format, Zeile einfügen und Sortieren allein funktioniert (5 Eingaben, 5 Rückgängig, 3 Wiederholen geprüft).
- Bild: `bilder/office-sheets-undo-422.webp`

**3. Sheets: 20.000 Zeilen werden nicht gespeichert (Debug-Build)**
- Schritte: xlsx mit 20.000 Zeilen × 5 Spalten (657 KB, selbst erzeugt, mit Formeln und Datum) per WebDAV hochladen, öffnen, eine Zelle ändern oder Daten → Sortieren Z–A.
- Erwartet: Speichern wie bei kleinen Dateien.
- Tatsächlich: Öffnen 5 s, Scrollen und Strg+Pfeil flüssig, Sortieren im Editor sichtbar richtig. Jedes Speichern endet mit 500, `converter_failed`, Log: `the converter failed: signal: 24 (SIGXCPU)`; Anzeige „Nicht gespeichert, neuer Versuch“, die Datei bleibt unverändert (Größe 657122 und Zeitstempel des Uploads). Beim Öffnen sendet der Editor schon ein PATCH mit 0 Byte.
- Bild: `bilder/office-sheets-20000-zeilen-nicht-gespeichert.webp`
- Ursache: CPU-Limit des Konverter-Kindprozesses (`server/src/support/office.rs:83`). Ob ein Release-Build darunter bleibt, habe ich nicht geprüft.

**4. Docs: sofort nach dem Tippen neu laden verliert den letzten Satz**
- Schritte: Dokument öffnen, Text tippen, nach 300 ms die Seite neu laden (F5).
- Erwartet: Text bleibt (oder „Seite verlassen?“-Hinweis).
- Tatsächlich: Beim Neuladen wird zwar ein PUT ausgelöst, die Datei hat den Text danach nicht. Beim Wechsel auf eine andere Seite (Dateien) nach 300 ms und nach 1 s wird gespeichert. Ein sofort geschlossener Tab sendete in meinem Lauf gar keine Anfrage (Playwright-`page.close`; im echten Browser nicht gegengeprüft).
- Ursache (Verdacht): `port/useLeaveFlush.ts` ruft `flush()`, aber `port/httpPort.ts:23` nutzt `call(...)` ohne `keepalive`; Browser brechen so eine Anfrage beim Neuladen ab. Autosave-Verzögerung 1,5 s (`port/types.ts:29`).

**5. Docs: Rechtsklick auf Tabellenzelle, dann Spalte/Zeile löschen trifft die falsche Zeile oder Spalte**
- Schritte: Tabelle 3×4 mit A1…D3, Cursor steht in D3. Rechtsklick auf B2, „Spalte löschen“. Dann Cursor in B1, Rechtsklick auf A2, „Zeile löschen“.
- Erwartet: Spalte B bzw. Zeile 2 verschwindet.
- Tatsächlich: Spalte D bzw. Zeile 1 verschwindet (die des alten Cursors). Erst nach einem Linksklick in dieselbe Zelle und dann Rechtsklick stimmt es. Rückgängig ist möglich.
- Bild: `bilder/office-docs-tabelle-rechtsklick.webp`
- Ursache (Verdacht): `docs/DocsPage.tsx:89` (Radix-ContextMenu um den Editor): der Rechtsklick verschiebt die Auswahl im Browser, der Editor übernimmt sie nicht rechtzeitig.

**6. Docs: Eingabetaste im Link-Dialog löscht den markierten Text**
- Schritte: Wort markieren, Cmd+K, Adresse tippen, Eingabetaste (statt „Übernehmen“). Mit echtem Tippen wiederholt.
- Erwartet: Link wird gesetzt.
- Tatsächlich: Kein Link; statt des Wortes stehen zwei leere Absätze, in der Datei `<w:p/><w:p><w:r><w:br/></w:r></w:p>`. Mit dem Knopf „Übernehmen“ klappt es.
- Bild: `bilder/office-docs-link-dialog-enter.webp` (Dialog vor der Eingabetaste)
- Ursache: `docs/dialogs/LinkDialog.tsx:44` (`onKeyDown` ohne `preventDefault`, der Dialog schließt und die Taste trifft den Editor).

**7. Docs: Seite einrichten wirkt nur im Editor**
- Schritte: Datei → Seite einrichten, Ränder 1,5 cm, Querformat, Übernehmen; danach noch etwas tippen, herunterladen, Seite neu laden, Dialog erneut öffnen.
- Erwartet: Papier und Ränder in der Datei.
- Tatsächlich: Im Editor Querformat, in der Datei `pgSz 11906×16838` und `pgMar 1440` unverändert, Dialog zeigt wieder 2,54.
- Bild: `bilder/office-docs-seiteneinrichtung-nur-im-editor.webp`
- Ursache: `crates/office/src/docx/parts.rs:18-19` liest pgSz/pgMar, einen Schreibweg dafür habe ich nicht gefunden (nur die Vorlage `docx/lists.rs:83`).

**8. Docs: Checkliste wird beim Speichern zur Aufzählung**
- Schritte: Zeile tippen, Knopf „Checkliste“, Enter, zweite Zeile, 3,5 s warten, Seite neu laden.
- Erwartet: Kästchen bleiben.
- Tatsächlich: Nach dem Neuladen zwei Aufzählungspunkte, in numbering.xml `bullet •`.
- Bild: `bilder/office-docs-checkliste-nach-reload.webp`

**9. Sheets: Funktionen mit Umlaut stehen deutsch in der Datei**
- Schritte: `=ZÄHLENWENN(A2:A5;"Apfel")`, `=LÄNGE("Hallo")`, `=GLÄTTEN(" a ")`, `=KGRÖSSTE(A1:A5;2)`, Eingabe mit Enter, speichern, Datei laden.
- Erwartet: `COUNTIF`, `LEN`, `TRIM`, `LARGE` in der Datei.
- Tatsächlich: In `sheet1.xml` steht `<f>ZÄHLENWENN(A2:A5,"Apfel")</f>`. Im Editor stimmt der Wert; `soffice` mit erzwungenem Neurechnen (Einstellung OOXMLRecalcMode=0) rechnet `#NAME?`. Dieselben Funktionen ohne Umlaut (SUMME, WENN, SVERWEIS, XVERWEIS, SUMMEWENNS …) sind richtig übersetzt.
- Bild: `bilder/office-sheets-formeln.webp`
- Ursache (Verdacht): Das Namenspaar steht in `sheets/engine/functionNames.ts` (`COUNTIF|ZÄHLENWENN`), die Rückübersetzung in `engine/formula.ts:48` greift nur für als „func“ erkannte Wörter; der Scanner erkennt Namen mit Ä, Ö, Ü offenbar nicht.

**10. Sheets: Datum, Uhrzeit, Prozent und Betrag mit Eurozeichen bleiben Text**
- Schritte: In H1 `17.12.2026`, H3 `12:30`, H4 `50%`, H8 `12€` tippen, Enter. (`1,5` und `1.234,5` werden richtig zu Zahlen.)
- Erwartet: Datum/Zeit/Prozent als Zahl mit Format.
- Tatsächlich: Alles linksbündiger Text (`"v":"17.12.2026"`), auch nach Neuladen. Daten aus eingefügten Excel-Tabellen (`17.12.2026`) ebenso.
- Bild: `bilder/office-sheets-datum-bleibt-text.webp`

**11. Sheets: neuere Funktionen ohne `_xlfn.` in der Datei**
- Schritte: `=WENNS(B2>5;"a";B2>2;"b")` tippen, speichern, Datei mit `soffice` neu rechnen.
- Tatsächlich: In der Datei `IFS(...)`, LibreOffice rechnet `#NAME?`; Excel braucht für IFS, XLOOKUP, SORT, FILTER, SEQUENCE den Vorsatz `_xlfn.` (aus Kenntnis, in Excel nicht nachgeprüft). XVERWEIS rechnet LibreOffice 24+ trotzdem.

**12. Sheets: TEXT mit deutschem Formatcode**
- Schritte: `=TEXT(1234,5;"0,00")` und `=TEXT(5;"0,00")`.
- Erwartet: „1234,50“ und „5,00“.
- Tatsächlich: „1.234“ und „005“ (das Komma im Code wird als Tausendertrennzeichen behandelt). Der falsche Wert wird auch als Cache in die Datei geschrieben.

**13. Sheets: Matrix-Funktionen laufen nicht in Nachbarzellen**
- Schritte: `=SEQUENZ(3)`, `=SORTIEREN(A1:A5;1;-1)`, `=FILTER(A1:A5;A1:A5>2)`, `=MTRANS(A1:A3)` in freie Zellen.
- Erwartet: Ergebnis füllt 3, 5, 3, 3 Zellen.
- Tatsächlich: Nur die erste Zelle zeigt einen Wert (1, 5, 3, 3), in der Datei kein Array-Bereich. Wenn Nachbarzellen belegt sind, kommt `#ÜBERLAUF!`.
- Bild: `bilder/office-sheets-array-kein-spill.webp`

**14. Docs: Tabelle ohne Rahmen bekommt beim Speichern Rahmen**
- Schritte: `tbl-cell-props.docx` (Tabelle ohne Rahmen, LibreOffice zeigt sie ohne Linien) öffnen, ein Wort ändern, speichern.
- Tatsächlich: Der Editor zeichnet Linien, die gespeicherte Datei enthält neu `w:tblPr/w:tblBorders` mit Linien an allen Seiten.
- Bild: `bilder/office-vergleich-docx-tbl-cell-props.webp`

**15. Docs: Hervorhebung ist in der Datei ungültig**
- Schritte: Text markieren, Hervorhebungsfarbe gelb, speichern, Datei laden.
- Tatsächlich: `<w:highlight w:val="#ffff00"/>` (erlaubt sind nur Farbnamen wie `yellow`); LibreOffice zeigt keine Hervorhebung, Word könnte die Datei als beschädigt melden (nicht in Word geprüft).
- Bilder: `bilder/office-docs-titel-hervorhebung-editor.webp` (Editor), `bilder/office-docs-titel-hervorhebung-lo.webp` (LibreOffice)
- Ursache: `crates/office/src/docx/runs.rs:195-199` schreibt den Farbwert unverändert.

**16. Docs: „Titel“ und „Untertitel“ gehen in der Datei verloren**
- Schritte: Absatz, Absatzformat Titel, Untertitel, speichern, mit LibreOffice rendern.
- Tatsächlich: Die Datei verweist auf `Title`/`Subtitle`, `styles.xml` definiert nur Normal und Heading 1–3; LibreOffice zeigt den „Titel“ in 11 pt wie Normaltext. Die Schrift-Größe des Untertitels (34 Halbpunkt) steht noch am Run.
- Bilder: gleiche zwei wie oben.
- Ursache: `crates/office/src/docx/lists.rs:85` (Konstante STYLES).

**17. Docs: Cmd+Enter im Kommentarfeld fügt einen Seitenumbruch ein**
- Schritte: Text markieren, „Kommentar hinzufügen“, Text tippen, Cmd+Enter.
- Tatsächlich: Kommentar wird gesendet (`comments.xml`), zusätzlich steht `<w:br w:type="page"/>` im Dokument.

**18. Docs: Bilder fehlen beim ersten Öffnen**
- Schritte: docx mit 10 kleinen Bildern hochladen (frisch, ohne Cache) und öffnen; dasselbe nach Neuladen.
- Tatsächlich: 1. Öffnen 7 von 10 Bildern (3 × 404 auf `/office/{id}/media?part=…`), 2. Öffnen 9 von 10, 3. Öffnen 10 von 10. Beim Bearbeiten und Speichern bleiben alle 10 Bilder in der Datei. Im Korpus-Lauf mit je einer Datei nach der anderen (85 Dateien) trat kein 404 auf.
- Bild: `bilder/office-bilder-404.webp`
- Ursache: bekannter Grenzwert „zwei Umwandlungen je Person gleichzeitig“; die Bildanfragen werden nicht wiederholt.

### HAKT

**Schreibgeschützte Freigabe (Betrachter).** Anna teilt ein Dokument mit Bob als Betrachter. Bob sieht die volle Symbolleiste und im Modusknopf „Bearbeiten“, ohne Hinweis; Tippen geschieht nicht (`contenteditable=false`). Direkter PUT liefert 403, Download und Kopie erlaubt. Bild: `bilder/office-docs-betrachter-ohne-hinweis.webp`.

**Version wiederherstellen.** Nach „Wiederherstellen“ geht die Datei zurück, der geöffnete Editor zeigt weiter den neuen Text, bis man neu lädt. Die Liste nennt nur Uhrzeit und Größe, mehrere Einträge tragen dieselbe Minute; in einer einzigen Sitzung zeigt sie auch nach dreimal „Jetzt speichern“ nur „Aktuelle Version“. Bild: `bilder/office-docs-versionen.webp`.

**Sheets: Fett/Kursiv/Durchgestrichen ändert die Schrift.** Zelle mit Standard (Arial) fett machen: das Format in der Datei ist `Calibri 11 fett`; die Nachbarzellen bleiben Arial. (Die Symbolleiste zeigt Größe 10, die Datei hat 11.)

**Sheets: „Fixieren → 1 Zeile“.** Bei aktiver Zeile 8 fixiert der Eintrag 8 Zeilen. Bei Zeile 1 stimmt es.

**Sheets: Einfügen aus Excel/Google.** Werte kommen an (auch `1.234,50` → 1234,5), Fett/Füllung nicht, Datum als Text, eine eingefügte Formel zeigt eine leere Zelle, bis man neu lädt.

**Docs: zwei Personen.** Sauberer Dialog „Diese Datei wurde anderswo geändert … Deine Änderungen sind noch da“ mit „Hier weiterbearbeiten / Neueste Version öffnen / Meine Version als Kopie speichern“, aber kein Zusammenführen. Bild: `bilder/office-docs-konflikt-dialog.webp`.

**Docs: Absatzformat.** Klick auf „Überschrift 1“ öffnet ein Untermenü („anwenden“ / „an Auswahl anpassen“); wer nur klickt, bekommt kein Format.

**Sheets: Diagramm.** Balken schwarz, Achse unbeschriftet; im Vergleich zeigt LibreOffice für `chart_bar01.xlsx` rote und blaue waagerechte Balken. Bild: `bilder/office-sheets-diagramm-schwarz.webp`.

**Slides: leere Platzhalter.** Nach „Titel und Inhalt“ ist die Folie scheinbar leer (nur ein Aufzählungspunkt); man muss die unsichtbare Fläche doppelklicken.

**Handy.** Docs/Sheets öffnen im Lesemodus (Modusknopf „Ansehen“), Menüleiste bei „Einfüg…“ abgeschnitten (Tools, Hilfe bzw. Daten, Hilfe nicht erreichbar), Dokumenttext winzig; nach Moduswechsel lässt sich tippen und es wird gespeichert (Dokument „Handy Text“, Zelle 42). Slides: nur Ansehen mit Vor/Zurück. Bilder: `bilder/office-phone-document-text.webp`, `bilder/office-phone-document-getippt.webp`, `bilder/office-phone-spreadsheet-eingabe.webp`, `bilder/office-phone-presentation-edit.webp`.

**Weiteres (klein):** Sheets-Summe-Menü englisch (SUM, AVERAGE …); Sheets-Rechtsklick auf Zelle ohne Ausschneiden/Kopieren/Einfügen; `DATUM`/`HEUTE` ohne Datumsformat; eingebautes Datumsformat als 12-31-25; Blattnamen „Sheet1“ und „Tabellenblatt2“; Bild-Alt-Text mit Dateiname vorbelegt; Bild einfügen braucht zwei Klicks; Format übertragen verlangt Ziehen; beim Speichern entstehen unbenutzte doppelte Teile (`header2/footer2`, zweite Bild-Relationship); `#ERROR!` wird als Cache-Wert einer fehlerhaften Formel in die Datei geschrieben (kein gültiger Excel-Fehlercode); Konsole meldet bei jedem Editor die CSP-Verletzung „Applying inline style violates … style-src“.

## Echte Dateien (crates/office/tests/corpus)

| Art | Dateien | Öffnen | Ändern, speichern, laden |
|---|---|---|---|
| docx | 26 | 26 ohne Fehler | 26 speichern; nur `word/document.xml` (und Kommentare) ändern sich, alle anderen Teile bytegleich |
| xlsx | 33 | 33 ohne Fehler | 33 speichern; `calcChain.xml` entfällt (array_formula01, outline01), sonst Diagramme, Zeichnungen, Kommentare, Tabellen, bedingte Formate unverändert |
| pptx | 26 | 26 ohne Fehler | 11 speichern; 11 haben kein Textfeld zum Ändern, bei 4 (cht-charts, shp-access-chart, shp-common-props, tbl-cell) ist das einzige Ziel Diagramm/Tabelle/Objekt und nicht bearbeitbar; übrige Teile bytegleich |

- 404 auf Bilder: 0 von 85 im Einzellauf; mit einem frisch hochgeladenen Dokument mit 10 Bildern 3/10, dann 1/10, dann 0/10 (siehe Befund 18).
- Beim Speichern geändert außer dem Edit: docx entfernen `w:proofErr`, `w:lastRenderedPageBreak`, `w:rsid…`, teilen Runs und lassen redundantes `w:jc start` weg (lo-wide: 1564 → 1, Text gleich); Tabelle ohne Rahmen bekommt Rahmen (Befund 14). xlsx: bei `lo-book.xlsx`/`lo-wide.xlsx` stehen die LibreOffice-Formeln `of:=…` weiter, der Wert wird zu `#ERROR!` (Original: `#VALUE!`, schon dort kaputt). Teil `[Content_Types].xml`, `workbook.xml.rels` und neue `sharedStrings.xml` werden ergänzt, wenn die Datei keine hatte.
- Bildvergleiche (Editor links, LibreOffice rechts), je 5 pro Art:
  - docx: `bilder/office-vergleich-docx-lo-report.webp` (Fußnote und Fußzeile fehlen im Editor, Bild im Text nur als Platzhalter ▣, andere Schrift), `…-having-images.png` (gleich, alle 6 Bilder da), `…-tbl-cell-props.png` (Rahmen im Editor, keine im Original), `…-hdr-header-footer.png` (Kopf „Header for section-1“ und Fuß fehlen im Editor, die Datei behält sie), `…-par-alignment.png` (gleich).
  - xlsx: `bilder/office-vergleich-xlsx-lo-book.webp` (Zeile 1 hoch, #ERROR! gegen Err:510, verbundener Block anders breit), `…-chart_bar01.png` (Diagramm schwarz, Säulen statt Balken), `…-cond_format01.png` (gleich), `…-merge_cells01.png` (gleich), `…-image01.png` (Bild im Blatt fehlt im Editor).
  - pptx: `bilder/office-vergleich-pptx-lo-deck.webp` (Stern als Rechteck, Aufzählungszeichen als Kästchen, Rahmen des Textfelds fehlt), `…-shp-picture.png` (Bildausschnitt ignoriert), `…-tbl-cell.png` (Tabelle ohne Fett, Füllung, Rahmen, Schrift), `…-cht-charts.png` (Diagramm nur Platzhalter „object“), `…-lyt-shapes.png` (beide leer).

## Nicht getestet (und warum)

- Word-/Excel-/PowerPoint-Programme selbst (nicht vorhanden): Aussagen zu „Word öffnet das nicht“ sind Schlüsse aus LibreOffice und dem Format.
- Docs: Einfügen aus Word, Bildumbruch (Textumbruch-Menü), Tabellenformate-Galerie, Spalten per Ziehen verschieben, Dokumentgliederung und Kopie erstellen (Eintrag reagiert, Ergebnis nicht geöffnet), Rechtschreibung, Vorschlagsmodus (nicht vorhanden), „Alles auswählen“, Ruler-Einzug.
- Sheets: Dropdown des Filters, Diagramm bearbeiten, Datenüberprüfung (kein Menüeintrag gefunden), Notizen/Kommentare einfügen (kein Eintrag), benannte Bereiche, Spalte/Zeile per Ziehen in der Größe, Ausblenden, Zellschutz, Release-Geschwindigkeit bei 20.000 Zeilen.
- Slides: Aufzählung, Zentrieren, Link und Schriftgröße in der Datei geprüft, Übergänge/Animationen (nicht vorhanden), Weiterblättern in der Präsentation über Folie 2 hinaus, Tabelle einfügen (nicht vorhanden).
- Alle Menü- und Knopfeinträge einmal: Docs vollständig durchgeklickt (Eintrag für Eintrag, jeder reagiert; Untermenüs einzeln); Sheets und Slides einzeln über Skripte (Datei, Bearbeiten, Ansicht, Einfügen, Format, Daten/Folie, Rechtsklick auf Kopf/Blatt/Filmstreifen). Einträge, die nichts tun: **keine gefunden**, aber folgende fehlen, obwohl man sie erwartet: Rechtsklick auf Shape/Folie (Slides), Ausschneiden/Kopieren/Einfügen im Zellenmenü (Sheets), Rahmen für Tabellen (Docs), Tabelle einfügen und Neu → Präsentation.
- Handy: je ein Blick wie vorgegeben; Querformat und Tastatur-Überdeckung nicht geprüft.
- Nebenwirkungen meiner Läufe: Dateien mit Namen `Docs-*`, `Sheets-*`, `Folien-*`, `c-*` (Korpus) und `big20k.xlsx` in den Konten anna und bob der Datenbank pr9_t2.

## Testartefakte, die ich selbst verursacht habe (kein Befund)

- Mehrfach ging beim ersten Versuch ein Test in die Irre (zuerst abgeschnittene Tab-Zeile, Datei-Menü blieb offen, Bild in Diagramm-Fläche geklickt, falsche Zeilenhöhe bei Zeile > 31); jeweils auf anderem Weg wiederholt.
- Das Sheets-Datei-Menü hat keinen Eintrag „Jetzt speichern“ (Autosave); ein früher Lauf mit offenem Menü hatte Eingaben verschluckt. Wertungen oben stützen sich nur auf den Wiederholungslauf.
