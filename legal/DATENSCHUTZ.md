# WVT Countdown – Datenschutzhinweis

WVT Countdown erhebt keine personenbezogenen Daten und übermittelt keine Daten an den Urheber. Die Software enthält keine Nutzungsstatistik, keine Werbung und keine automatische Update-Prüfung. Eine Verbindung ins Internet entsteht ausschließlich bei der manuellen Update-Prüfung (siehe unten).

## Lokale Speicherung

- Einstellungen werden lokal unter `%APPDATA%\WVT Countdown\settings.json` gespeichert, einschließlich einer gegebenenfalls vergebenen PIN der Weboberfläche sowie selbst hinzugefügter Logos und Sounddateien.
- Konfigurationsdateien (`.wvtcd`) entstehen nur beim Export durch den Nutzer.
- Die Weboberfläche speichert Sprache, Farbschema, Anordnung und PIN im Browser des jeweiligen Geräts.
- Alle Einstellungen lassen sich unter Einstellungen › Allgemein zurücksetzen oder durch Löschen des genannten Ordners entfernen.

## Netzwerkfunktionen

Die Netzwerkfunktionen arbeiten ausschließlich im lokalen Netz und nur, soweit sie genutzt werden:

- TCP (Port 61002): Fernsteuerung; verbundene Geräte erhalten Statusmeldungen einschließlich des angezeigten Nachrichtentexts.
- UDP (Port 61003): Broadcast der Restzeit.
- OSC (standardmäßig aus): Empfang von Steuerbefehlen.
- Weboberfläche (standardmäßig aus): Anzeige und Steuerung im Browser über unverschlüsseltes HTTP.
- Aktionen: Versand der vom Nutzer eingerichteten Befehle an die eingerichteten Adressen.

## Manuelle Update-Prüfung

Nur bei Klick auf „Nach Updates suchen“ (Einstellungen › Allgemein) sendet die Software eine einzelne Anfrage an die Programmierschnittstelle von GitHub (api.github.com), um die Nummer der neuesten Version abzurufen. Dabei werden technisch bedingt die IP-Adresse des Rechners sowie die Programmkennung „WVT-Countdown“ an GitHub, Inc. übermittelt; es gelten die Datenschutzbestimmungen von GitHub. Die Software speichert das Ergebnis nicht und lädt nichts herunter. „Zur Download-Seite“ öffnet die Release-Seite im Standardbrowser.

## Nachrichtentexte

Nachrichtentexte werden angezeigt und an verbundene Steuergeräte übermittelt, jedoch nicht dauerhaft gespeichert, sofern sie nicht als Vorlage angelegt werden.

## Verantwortlichkeit

Der Urheber hat keinen Zugriff auf Daten, die mit der Software verarbeitet werden. Für den Einsatz der Software, insbesondere für Nachrichteninhalte und die Freigabe der Weboberfläche im Netzwerk, ist der jeweilige Betreiber verantwortlich.

Kontakt: Stefan Wacker, Wacker Veranstaltungstechnik, stefan@wacker-vt.de

---

# WVT Countdown – Privacy notice

WVT Countdown does not collect personal data and does not transmit any data to the author. It contains no analytics, no advertising and no automatic update check. The only internet connection is the manual update check: only when "Check for updates" is clicked, the software sends a single request to the GitHub API (api.github.com) to retrieve the latest version number; this technically transmits the computer's IP address and the program identifier "WVT-Countdown" to GitHub, Inc., subject to GitHub's privacy policy. Nothing is stored or downloaded.

Settings are stored locally in `%APPDATA%\WVT Countdown\settings.json` (including the web interface PIN and any logos and sounds added by the user). The web interface stores language, theme, layout and PIN in the browser of each device. All settings can be reset under Settings › General or removed by deleting that folder.

Network functions operate only within the local network and only when used: TCP port 61002 (remote control, status messages including the displayed message text), UDP port 61003 (broadcast of the remaining time), OSC (off by default), web interface (off by default, unencrypted HTTP) and user-defined actions. Message texts are displayed and sent to connected controllers but not stored permanently unless saved as a template.

The author has no access to data processed with the software. The operator is responsible for its use.
