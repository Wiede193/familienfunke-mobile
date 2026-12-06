# Edge Functions – Sicherheitsreview 06.12.2026
Interne Quellcodeprüfung; keine Live-HTTP-Prüfung, keine Penetrationsprüfung, kein Deployment.
Alle zwölf produktiven index.ts-Einstiegspunkte vor diesem Änderungskandidaten gegen GitHub verglichen: 12/12 textgleich (trim). Hilfsdateien, externe Bibliotheksauflösung, Secrets und Laufzeit nicht vollständig abgeglichen.
| Funktion | Produktivversion | Gateway verify_jwt | Kontrolle im Quellcode / offener Punkt |
|---|---:|---|---|
| moderate-content | 5 | false | user-Wrapper, Text max. 10000 Zeichen, ff_moderation_claim, lokale Sprachprüfung, KI-Ausfall blockiert; JSON vor Größencheck eingelesen |
| moderate-photo | 2 | false | user, eigene pending Foto-ID/Pfad, Quote, JPEG-Anfang/5MiB, ausstehend bei Fehler, Status-/Pfad-/Caption-Abgleich; kein tatsächlicher Bild-/Kinderschutznachweis |
| send-message | 7 | false | user, Kontaktteilnehmer, Blockierung, Freigabe, Status, Moderation vor Insert, Request-ID; tatsächliche DB-Trigger/HTTP-/Race-Prüfung offen |
| moderate-market-listing | 2 | true | stillgelegte Route antwortet 410 |
| ff-market-review | 7 | false | user oder separat geprüfter Cron-Nachweis; aktive Codepfade pausieren kostenpflichtige Review, manuelle Prüfung; tatsächliche Direktveröffentlichung/DB-Regeln gesondert bewerten |
| ff-market-scan | 6 | false | user; automatischer kostenpflichtiger Scan derzeit hart deaktiviert |
| ff-app-assistant | 15 | false | user; kostenpflichtiger Assistent derzeit hart deaktiviert |
| ff-family-map-search | 1 | false | user, feste Koordinaten-/Radius-/Ergebnisgrenzen und Timeout; bisher keine explizite serverseitige Quote, JSON ohne Bytegrenze; Kandidat siehe unten |
| ff-geocode | 1 | true | user, Suchtextgrenze, ff_geocode_claim, HTTPS/Redirect-Sperre; Request.text vor Größencheck |
| ff-decision-sync | 3 | false | eigener Token, Datenbankautorisierung, begrenzte Quellen-/Redirect-Prüfung |
| ff-decision-track | 2 | false | eigener Token, Datenbankautorisierung, 15 fällige Einträge, Byte-/Zeitgrenze; rohe Fehlertexte gesondert prüfen |
| ff-official-event-sync | 2 | false | eigener Token, Datenbankautorisierung, Quellprüfung, Timeout/Redirect-Sperre |
Gateway aus bedeutet nicht automatisch anonyme Berechtigung: user-Wrapper prüft JWT; getrennte Cron-/Tokenwege müssen tatsächlich getestet werden. Aktuelle Supabase-Dokumentation empfiehlt Gateway-Prüfung für reine Nutzer-JWT-Routen beizubehalten; bestehende Flags erst nach getrenntem Staging-Kompatibilitätstest ändern. https://supabase.com/docs/guides/functions/auth und https://supabase.com/docs/guides/functions/auth-headers . @supabase/server@^1 und weitere nicht exakt fixierte Laufzeitimporte sind ein offener Lieferkettenpunkt. Keine Secrets ausgelesen.
## Kartenkandidat (nicht deployed)
Separate private Zählertabellen und service_role-only RPC ff_map_search_claim, RLS aktiviert, keine Orts-/Suchhistorie, freigegebene Erwachsene, UTC-Tag, vorgeschlagen 20 Aufrufe je Nutzer/150 insgesamt täglich, mindestens 2 Sekunden global zwischen Reservierungen. Transaktionssperre analog Geocoding; kein Einsatz von bestehenden Geocoder-Kontingenten. Das konservative Beta-Limit ist keine Lastkapazitätszusage, Betreiber muss es für tatsächliche Nutzungsanforderungen und Anbieter-Fair-Use überprüfen. SQL-Datei ist nur Kandidat, noch in keinem Projekt ausgeführt. Vor Deployment zuerst Staging-SQL prüfen (ACL, RLS, Grenzwerte, Tagwechsel, Parallelität, Lösch-/Aufbewahrungspfad); anschließend Edge inkl. lokaler Hilfsdatei bereitstellen und echte Auth-/429-/Fehler-/Kartenprüfung durchführen. Ohne RPC verweigert Kandidat Suche, daher nicht isoliert produktiv ausrollen. Kein Schema-/Flagwechsel in Produktion.
Request bis 2048 Byte, Overpass-Antwort bis 1.5 MB (tatsächliche Bytes), keine Redirects, unveränderte Ortsgrenzen, ungültiges Schema/Fehler nicht als erfolgreiche leere Ergebnisliste. Keine Ausgabe roher Fehlerdetails. Tests mit künstlichen Response-Objekten und Quellcode-Verträgen; keine echten Aufrufe. Bytebegrenzung ersetzt keine Plattform-Zeitlimits. Weitere Endpunkte später ebenfalls auf Byte-/Zeitgrenzen, Logging, atomare Rechteprüfung und genaue Abhängigkeiten prüfen.
## Kinderschutz
Erfolgreiche technische Moderation bedeutet nicht, dass alle ungeeigneten Inhalte erkannt werden. Die expliziten Status-/Fehlerpfade sind Teilbelege; Missbrauch, Grenzfälle, direkte Basar-Publikation, Meldung/Entscheidung und menschliche Eskalation bleiben M03/M04/M05/M06/M08/M09/M20. Keine manuelle Abnahme geschlossen. Keine KI aktiviert, keine API-Kosten, kein Live-Deployment. NO_GO unverändert.

## Ergänzung zum Prüfzweig vom 06.12.2026

Alle zwölf Einstiegspunkte sind im lokalen Deno-Ladetest erfasst. Der Kandidat begrenzt das Einlesen verarbeiteter Anfragen anhand der tatsächlichen Bytes und auf zehn Sekunden ab Lesebeginn. Fehler beim Einlesen nutzen die vorhandene Antwort mit HTTP 400. Für die Textgrenzen ist Platz für JSON-Escapes vorgesehen.

| Anfrage | Maximale Bytes |
|---|---:|
| Textmoderation | 65.536 |
| Nachricht | 16.384 |
| Foto-ID, Inserat-ID, signierter Review-Aufruf und drei Synchronisationsjobs | 1.024 |
| Geocoding | 1.500 |
| Kartensuche | 2.048 |
| Pausierter Assistent / pausierter Artikelscan | 10.000 / 3.000.000 |

Die stillgelegte Route antwortet direkt mit 410. Datenbank- und Storage-Abrufe über den SDK-Client erhalten 15 Sekunden je Fetch. Die drei Synchronisationsjobs geben ihren Datenbank- und Quellenabrufen zusätzlich eine gemeinsame Frist von 75 Sekunden ab Clientaufbau. Anbieteraufrufe behalten ihre kürzeren oder modellspezifischen Fristen. Die Protokolle enthalten für die geänderten Fehlerpfade feste Meldungen. Bei der Fehlersuche stehen dadurch weniger Detailinformationen zur Verfügung.

Die direkten Laufzeitimporte sind exakt versioniert. Die Deno-Sperrdatei enthält auch die transitiven Versionen und Integritätswerte. Die Prüfung läuft aus `supabase/functions` mit `deno cache --frozen */index.ts` und dem lokalen Einstiegspunkttest. Der gemeinsame Paketgraph verwendet `@supabase/server@1.10.0` und `@supabase/supabase-js@2.109.0`. Das frühere SDK 2.80.0 stellte den vom Wrapper benötigten Export für CORS nicht bereit.

Offen bleiben insbesondere die Auslieferung des gleichen Paketgraphen in Staging, Authentifizierung über das Gateway, das Verhalten bereits gestarteter Datenbankoperationen bei einem Netzabbruch sowie reale Laufzeiten der Synchronisationsjobs. Ein abgebrochener HTTP-Abruf belegt keinen Rollback einer bereits angenommenen Schreiboperation. Freigabe NO_GO.
