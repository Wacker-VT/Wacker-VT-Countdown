# WVT Countdown – Datenschutz

**Kurz:** WVT Countdown sammelt keine Daten, hat keine Benutzerkonten, keine Werbung, keine Statistik und sendet nichts an den Urheber oder ins Internet. Es gibt keine automatische Update-Prüfung. Alles bleibt auf dem Rechner bzw. im eigenen Netzwerk.

## Was auf dem Rechner gespeichert wird
- Einstellungen in `%APPDATA%\WVT Countdown\settings.json`: Farben, Presets, Nachrichtenvorlagen, Aktionen, Netzwerk-Einstellungen, ggf. die PIN der Weboberfläche sowie selbst hinzugefügte Logos und Sounddateien.
- Konfigurations-Dateien (`.wvtcd`) nur, wenn sie über „Konfiguration speichern“ selbst angelegt werden.
- Die Steueroberfläche merkt sich im Browser-Speicher des jeweiligen Geräts Sprache, Farbschema, Anordnung der Blöcke, die PIN der Weboberfläche (nur im Browser) und den Bestwert des kleinen Spiels.
- Löschen: Einstellungen › Allgemein › „Alles auf Standard zurücksetzen“, oder den Ordner `%APPDATA%\WVT Countdown` löschen.

## Netzwerk (nur im eigenen Netz, nur wenn genutzt)
- **TCP 61002:** Fernsteuerung (z. B. Bitfocus Companion). Verbundene Geräte erhalten Statuszeilen mit Zeit, Zustand und dem gerade angezeigten Nachrichtentext.
- **UDP 61003:** sendet die Restzeit als Broadcast ins lokale Netz (nur Zeitwert, keine sonstigen Inhalte).
- **OSC (Standard 8000):** nur Empfang, standardmäßig aus.
- **Weboberfläche (Standard 61080):** standardmäßig aus. Wenn eingeschaltet, können Geräte im Netz die Anzeige und, je nach Einstellung, die Steuerung aufrufen. Die Verbindung ist unverschlüsselt (HTTP); bitte nur in vertrauenswürdigen Netzen nutzen und eine PIN setzen.
- **Aktionen:** Eingerichtete TCP- und UDP-Aktionen senden genau die eingegebenen Befehle an die eingegebenen Adressen.
- Die Oberfläche lädt keine Inhalte aus dem Internet (keine Online-Schriften, keine Fremdskripte); QR-Codes werden im Programm erzeugt.

## Nachrichtentexte
Nachrichten an Redner können Namen oder andere Angaben enthalten. Sie werden auf der Ausgabe angezeigt und an verbundene Steuergeräte gemeldet, aber nicht dauerhaft gespeichert (außer als selbst angelegte Vorlage).

## Verantwortung
Der Urheber verarbeitet keine Daten der Nutzer. Wer das Programm einsetzt, ist für die eigene Nutzung verantwortlich (z. B. Inhalte von Nachrichten, Freigabe der Weboberfläche im Netz).

Kontakt: Stefan Wacker, Wacker Veranstaltungstechnik.

---

# WVT Countdown – Privacy (English)

WVT Countdown collects no data, has no accounts, ads or analytics and sends nothing to the author or the internet; there is no automatic update check. Settings are stored locally in `%APPDATA%\WVT Countdown\settings.json` (including the web PIN and any logos/sounds you add); the control interface keeps language, theme, layout, web PIN and game high score in the browser storage of each device. Network functions only work inside your own network and only when used: TCP 61002 (remote control, status lines incl. the current message text), UDP 61003 (broadcast of the remaining time), OSC (receive only, off by default), web interface (off by default, unencrypted HTTP – use a PIN and trusted networks only) and user-defined TCP/UDP actions. No online resources are loaded. Message texts are shown and reported to connected controllers but not stored permanently. Reset everything via Settings › General › "Reset all", or delete the folder `%APPDATA%\WVT Countdown`.
