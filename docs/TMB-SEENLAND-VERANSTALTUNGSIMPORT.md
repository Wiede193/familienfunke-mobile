# Seenland Oder-Spree / TMB – Veranstaltungsdaten für Familienfunke

Stand: 06.12.2026. **Status: externe Verlinkung implementiert, lizenzierter Import noch nicht aktiv.**

## Quelle und Lizenz
- Regionaler Originalkalender: https://www.seenland-oderspree.de/veranstaltungen
- Offizielle Datenschnittstelle: https://tourismusnetzwerk-brandenburg.de/service/contentnetzwerk/veranstaltungsdatenbank
- Angebot App-Integration: https://tourismusnetzwerk-brandenburg.de/beteiligungsangebote/veranstaltungsdatenbank-brandenburg-integration-von-veranstaltungen-auf-die-eigene-websiteapp
- Kontakt: contentnetzwerk@reiseland-brandenburg.de
- TMB nennt 125 EUR zzgl. MwSt. einmalig für eine individuelle XML-Schnittstelle; deren Nutzung kostenfrei. Datennutzungsvertrag vor Übergabe erforderlich; aktuelle Konditionen und kommerzielle App-Nutzung bestätigen lassen.
- Nicht ungeprüft Texte/Bilder übernehmen. Open Data Knowledge Graph wird laut TMB derzeit mit CC BY-NC-ND für POIs/Events beliefert; keine pauschale kommerzielle Nutzungsfreigabe daraus ableiten. https://tourismusnetzwerk-brandenburg.de/service/contentnetzwerk/open-data-knowledge-graph
- Wunsch: sämtliche bereitgestellten zukünftigen Veranstaltungen der Region, später ganz Brandenburg, soweit der Vertrag dies erlaubt. Nicht-touristische Veranstaltungen und Ausbuchungen ausdrücklich anfragen.

## Umsetzung nach Zugang
1. Autorisierte XML-URL und Dokumentation sowie Beispiel-Feed erhalten; Lizenzbedingungen, Quellenangabe, Löschpflicht, Text-/Bildrechte klären. Keine Kosten auslösen ohne Zustimmung.
2. Bestehende Edge Function ff-official-event-sync erweitern. Format xml_tmb ist derzeit ausdrücklich gesperrt. Kein HTML-Massenabruf als Ersatz. Feed-Adresse nur serverseitig, HTTPS-Allowlist, keine Weiterleitungen, Größen- und Zeitlimits, XML-Parser ohne externe Entitäten/DTD, keine geheimen URL-Bestandteile in Logs oder App.
3. Region, Ort und ggf. PLZ aus einzelnen Datensätzen zuordnen. Der bestehende Normalisierer setzt Ort/Landkreis aus der Quellenkonfiguration und ist für einen überregionalen Feed ungeeignet. Orte außerhalb der derzeitigen Datenbank-Allowlist ergänzen, nicht falsch zuordnen.
4. Stabile externe Event-ID plus Termin-ID verwenden; Serien, mehrere Uhrzeiten am selben Tag, Verschiebungen und Absagen berücksichtigen. Keine erfundenen Zeitpunkte. Titel/Ort/Datum und Uhrzeit mit Bestand abgleichen; manuell gepflegte Einträge nicht unkontrolliert überschreiben.
5. Nächtliche Aktualisierung nach TMB-Feed-Update; serverseitig zwischenspeichern. Erst vollständigen erfolgreichen Snapshot validieren, dann Änderungen übernehmen. Fehlende Einträge nicht bei Teilabruf oder Fehler als Absage werten. Lizenzkonforme Behandlung von Texten, Bildern und Quellen.
6. Bisherige Familienfilter beibehalten, vollständiges allgemeines Angebot getrennt zugänglich machen; endgültige Veröffentlichungskriterien mit Nutzer festlegen. Bestehende Candidate-Review-Schranke nicht stillschweigend entfernen.
7. App-Abfrage vor Massendatenimport auf serverseitige Region-/Kategorie-Filter und stabile Pagination umstellen; aktuell 100 Ergebnisse je Abfrage, lokales Filtern erst danach. Kalender-Markierungen und private Vormerkungen prüfen.
8. Staging: Testfeed mit Mehrfachterminen, Absage, Änderungsdatum, Dubletten, falschem Ort, ungültigem XML, Netzwerkfehler, vollständiger vs. unvollständiger Lieferung. RLS unverändert, öffentliche Datensätze für App-Nutzer nur lesbar. Erst danach produktiv aktivieren.

## Zwischenlösung
Originalkalender über Link im Haupt-Veranstaltungsbereich öffnen. Keine Behauptung, alle Termine seien bereits in der internen Datenbank. Keine neue automatische Abrufplanung, kein Datennutzungsvertrag und keine Zahlung ausgelöst. Neue App-Version nötig, Link und Gerätefunktion noch praktisch prüfen.
