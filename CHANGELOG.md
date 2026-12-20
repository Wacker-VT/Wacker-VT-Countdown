# Änderungsprotokoll

## 1.14.1

Neu
- Einstellungen › Allgemein › Lizenz & Datenschutz: Lizenztexte von Chromium und den übrigen Electron-Komponenten.
- Datei THIRD-PARTY-LICENSES.txt mit den Lizenzen aller enthaltenen Fremdkomponenten.

Geändert
- Lizenz- und Haftungshinweise vervollständigt.

## 1.14.0

Neu
- Nach Updates suchen (Einstellungen › Allgemein): prüft nur auf Klick, ob eine neuere Version veröffentlicht wurde, und öffnet bei Bedarf die Download-Seite. Es wird nichts automatisch heruntergeladen oder installiert.

## 1.13.1

Neu
- Handbuch als PDF in jedem Release.

Geändert
- UDP-Broadcast beginnt mit `WVTCD:` (20 Zeichen: `WVTCD:±ssssssIFB0000`).

Behoben
- Einstellungen › Ausgabe & Fernsteuerung: Die Auswahl des Ausgabe-Monitors zeigte statt „Automatisch“ den Text der Vollbild-Option.

## 1.13.0

Neu
- Veröffentlichung als Open Source unter der MIT-Lizenz.
- Einstellungen › Allgemein › Lizenz & Datenschutz: Lizenz, Haftungshinweis, Datenschutzhinweis und Lizenzen der verwendeten Fremdsoftware.
- Neues Programm-Icon.

Geändert
- Antwort auf `VERSION`: `VERSION WVT-COUNTDOWN <version> PROTOCOL 3`.
- UDP-Broadcast beginnt mit `WVCT:`.

## 1.12.0

Neu
- Versteckte Überraschung in der Steuerung.

Geändert
- Statusformat 3: `SHOWN` enthält bei analoger Uhr die Uhrzeit.
- Das Änderungsprotokoll befindet sich unter Einstellungen › Allgemein › Version.

## 1.11.2

Geändert
- Das Ausgabefenster erscheint nicht mehr in der Taskleiste und bleibt sichtbar, wenn der Mauszeiger über der Taskleisten-Vorschau des Steuerfensters liegt.

## 1.11.1

Neu
- Startbild und Ladefenster beim Programmstart.
- Statusformat 3: neues Feld `SHOWN` mit dem Haupttext der Ausgabe.

## 1.11.0

Neu
- Logo als Vektorgrafik mit Varianten für helle und dunkle Flächen.
- Neues Programm-Icon und einheitliche Akzentfarbe.
- Auffällige Nachricht: Textfarbe und Blinkfarben einstellbar.
- Uhrzeit-Einblendung frei positionierbar.
- Bei zwei oder mehr Monitoren öffnet sich die Ausgabe beim Start automatisch im Vollbild (abschaltbar).

Geändert
- Neue Reihenfolge im Bereich Steuerung: Zeit anpassen, Presets, Zeit einstellen, Zielzeit.
- Schrift der Oberfläche: Segoe UI.

Behoben
- Flackern der Vollbild-Ausgabe beim Wiederherstellen des minimierten Steuerfensters.

## 1.10.0

Neu
- Statusformat 3: neues Feld `MSGTEXT` mit dem angezeigten Nachrichtentext.

Geändert
- Die IP-Adressen in den Einstellungen aktualisieren sich automatisch, z. B. nach einem WLAN-Wechsel.

Behoben
- Browser-Anzeige auf Android: Der Bildschirm bleibt auch nach Benachrichtigungstönen eingeschaltet.

## 1.9.0

Neu
- Statusformat 3 (`UPDATEMODE 3`).
- TCP-Befehle `OVERLAY` und `PRESET`.

## 1.8.5

Geändert
- Einstellungen neu gegliedert.

## 1.8.4

Geändert
- Breiterer Einstellungsbereich auf großen Bildschirmen.

## 1.8.3

Geändert
- Die Schriftwahl gilt nur für die Ausgabe. Neue Schriftliste mit Suche und Vorschau.

## 1.8.2

Neu
- Farbregeln und Aktionen wahlweise in Prozent der eingestellten Dauer.
- Schrift wählbar aus allen installierten Schriften.
- Alle Einstellungen auf Standard zurücksetzen.
- Browser-Anzeige: Der Bildschirm von Smartphone und Tablet bleibt eingeschaltet.

Geändert
- Zeitraffer-Regler über die volle Breite.

## 1.8.1

Behoben
- Uhrzeit-Einblendung im Testbild war verdeckt.
- `JOG` wirkt auch bei gestopptem Timer.

## 1.8.0

Neu
- Konfiguration speichern und laden (`.wvtcd`, ZIP-Format mit Logo und Sounds).
- OSC-Steuerung.
- Bereiche der Steuerung lassen sich anordnen.

Geändert
- Zielzeit im Bereich Steuerung.
- Testbild zeigt die tatsächliche Auflösung und die Uhrzeit-Einblendung.

## 1.7.0

Neu
- Kopfleiste der Browser-Steuerung mit aktueller Zeit, auf Smartphones schmaler.
- Sprachwahl in den Einstellungen.

Geändert
- Zeit anpassen mit vier Tasten (±1 und ±10 Minuten).

Behoben
- Browser-Anzeige passt auf Smartphones vollständig auf den Bildschirm.

## 1.6.0

Neu
- QR-Code für die Links der Weboberfläche.
- Auffällige Nachrichten auch in der Uhranzeige.

Geändert
- Electron 44 und electron-builder 26.

## 1.5.0

Neu
- Anzeige der verbundenen Browser.
- Überzeit in der Steuerung sichtbar, auch wenn die Ausgabe bei 00:00 stehen bleibt.

Geändert
- Dezente Nachricht unter bzw. über der Zeit.

## 1.4.0

Neu
- Dunkler Modus für die Steuerung.

## 1.3.0

Neu
- Logogröße je Anzeigemodus einstellbar.

## 1.2.0

Neu
- Logoposition je Anzeigemodus, freie Positionierung in Prozent.
- Testbild mit Textfeld, Bildrand-Markierung und Sicherheitsrahmen.
- Zeitraffer in 1-%-Schritten.

## 1.1.0

Neu
- Weboberfläche mit Anzeige (`/display`) und Steuerung (`/control`), optional mit PIN.
- Optionales Logo in der Ausgabe.
- Hinweis beim Einblenden der Ausgabe mit nur einem Monitor.

## 1.0.0

- Erste Version.
