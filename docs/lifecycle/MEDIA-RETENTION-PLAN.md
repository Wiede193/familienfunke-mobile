# Bildinventur, Aufbewahrung und Löschreihenfolge
Stand 05.12.2026 · FF-PRIV-002 / FF-SEC-003 / FF-OPS-002 / R01 / R05 / M04 / M05 / M15 / M16.
**Staging-Pilot und Entscheidungsvorlage. Keine rechtliche Freigabe, keine Dateilöschung.**

## Lesende Bestandsaufnahme (05.12.2026)
| Umgebung | Profilbild-Metadaten | Basarbild-Metadaten | Verknüpfte Pfade | Fehlende Metadaten | Unverknüpfte Metadaten | Falsche Pfadpräfixe |
|---|---:|---:|---:|---:|---:|---:|
| Staging | 1 | 0 | 1 | 0 | 0 | 0 |
| Produktion | 4 | 2 | 6 | 0 | 0 | 0 |

Beide Buckets privat, je 5 MiB Größenlimit; Profilbilder JPEG/PNG/WebP, Basar JPEG. Versioning_status DISABLED, keine Lifecycle-Konfiguration, keine archivierten Objektzeilen oder Löschmarker zum Messzeitpunkt. Keine Aussage zu providerinternen Kopien oder Backups. Nur aggregierte Metadaten, keine Bildinhalte, Nutzeridentitäten oder Dateipfade erfasst. SQL-Abgleich ist kein Nachweis vorhandener physischer Bytes oder funktionierender HTTP-Abrufe.
Die bestehenden Storage-Policies gewähren einen eigenen Profilbild-Löschpfad, aber keinen entsprechenden normalen Basarbild-DELETE-Pfad. Keine neue pauschale DELETE-Policy eingeführt. Derzeitige Basar-Bearbeitung, Uploadabbrüche und Datei-Aufräumweg separat abnehmen. Signierte Basar-Links und ältere Profilbild-Links können bis Ablauf weiterwirken; bestehende Kopien/Cache nicht technisch zurückholen.

## Antragsgebundene Bildinventur (Staging)
Migration database/ff_privacy_media_inventory_20261205.sql. Nur aktiver Owner mit MFA, AAL2 und noch bestehender passender Session; ausschließlich Anträge auf Auskunft, Export oder Löschung in Bearbeitung mit protokolliertem Beginn. Keine fremde Ziel-UUID, keine Dateipfade, keine Downloadlinks.
Je Bucket: Anzahl verknüpfter Pfade, fehlender aktueller Metadaten, vorhandener aktueller Objektzeilen, archivierter Versionen/Löschmarker, nicht mit eigenen Datensätzen verknüpfter Objekte, abweichender Pfad-/Eigentümerzuordnung und fremder Referenzkonflikte. Ermittelt Zuordnung aus Metadaten und Pfadpräfix; Auffälligkeit ist kein sicherer Eigentums- oder Löschbeweis. Mehrfachzählung zwischen Kategorien möglich. Abfrage prüft auch andere Referenzen, gibt aber nur aggregierte Zahlen zurück. Vollständige Tabellenscans der Referenzen sind für kleine Staging-Bestände akzeptabel, Skalierung vor Produktivfreigabe messen. Keine Storage-Mutation.
Admin-UI auf Commit 91a10f16ae04ba4e3fe57dec91ce99be198573da: exakte Staging-URL plus VITE_FF_PRIVACY_EXPORT_DRAFT=1, bearbeiteter Antrag > Bildinventur abrufen. Keine Ausführungsschaltfläche. 20/20 SQL-Rollback-Prüfungen mit synthetischen Konten, fehlenden Bildreferenzen, Session-/MFA-Zeilen. Kein Upload, keine neuen Storage-Zeilen, kein HTTP-Test; Konflikt-/Altversionspfade wurden im Katalog und Code betrachtet, aber noch nicht mit positiven Konfliktfixtures abgenommen. Produktion unverändert.

## Vorgeschlagene Aufbewahrungsmatrix
Die DSGVO verlangt Zweckbindung, Speicherbegrenzung und angemessenen Schutz (Art. 5), berücksichtigt Rechte Dritter bei Auskunft (Art. 15 Abs. 4) und enthält Löschgründe und Ausnahmen (Art. 17). Bearbeitungsfristen nach Art. 12 Abs. 3 gesondert beachten. Quelle: https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu . Folgende Werte sind **unbestätigte technische Vorschläge**, keine Rechtsgrundlagen und keine gesetzlichen Mindest- oder Höchstfristen. Keine automatische Löschroutine.
| Datenklasse | Auslöser / vorgeschlagene Regel | Vor Freigabe klären |
|---|---|---|
| Konten, Profile, Profilbilder | Zweckende / bestätigter Löschanspruch; nicht pauschal 30 Tage weiter speichern | Identität, Zugriffssperre, Rechte am Bild, gesetzliche Ausnahmen |
| Eigene Anzeigen und Bilddateien | Ende des Angebots / Löschantrag; zeitnahe Entfernung nicht mehr benötigter Bilder | Meldungen, gesetzliche Pflichten, fremde Referenzen, Cache/Links |
| Nicht verknüpfte Uploads | Vorschlag: nach 24h ohne aktive Upload-/Entwurfszuordnung prüfen; keine automatische Entfernung | Race mit Upload/Entwurf, Nachweis Eigentümer, offene Moderation |
| Private Suchaufträge/Kalender/Präferenzen | Zweckende, eigener Löschwunsch | Referenzen und gemeinsam genutzte Inhalte |
| Chats, Kontakte, Veranstaltungen, Meldungen | Einzelfallentscheidung; kein pauschaler Zeitraum | Rechte Dritter, Missbrauchsschutz, rechtmäßige Restaufbewahrung |
| Push-Geräte und Warteschlange | Widerruf bzw. Abmeldung zeitnah | Unterwegs befindliche Nachrichten, tatsächlicher Auth-Widerruf |
| Technische Quoten und Logs | Vorschlag: 30 Tage nach Zweckprüfung, kürzer wenn möglich | Support, Sicherheit, Abrechnungs- und Missbrauchszweck, aktuelle Cron-/Providerfristen |
| Exportfreigaben | 24h Abrufberechtigung bereits im Pilot; Aufbewahrung der Metadaten gesondert entscheiden | Prüf- und Rechtsnachweis, Hash/IDs sind nicht anonym |
| Prüfprotokolle/Datenschutzfälle | Keine feste Frist ohne bestätigten Zweck und rechtliche Bewertung | Nachweispflichten, Rechtsansprüche, Pseudonymisierung, Zugriff und Fristen |
| Verschlüsselte Backups | Vorschlag: rollierende 30 Tage, erst nach Restore-Abnahme und rechtlicher Prüfung verbindlich | Restaufbewahrung, Schlüssel, dokumentierte Löschsperren, Restore-Reconciliation |
| Externe Anbieter und lokale Kopien | Anbieterbezogene Fristen und Geräte-Löschung prüfen | AVV, Datenstandort, Cache, Logs, Moderation, Dienstleister-Exit |

Regeln müssen Zweck, Datenart, Ereignis, Frist, Ausnahmen, zuständige Rolle, technische Umsetzung und Nachweis enthalten. Keine der Vorschlagsfristen darf bestehende Löschansprüche verzögern. Betreiber und fachliche Datenschutzprüfung ausstehend.

## Geplanter Datei-Löschablauf (nicht implementiert)
1. Antrag, Identität, freigegebene Datenklassen, Rechte Dritter, Aufbewahrung und tatsächlichen Sitzungs-/Schreibzugriff prüfen. Neue Uploads kontrolliert unterbinden; vorhandene Dateizugriffe und signierte URLs bewerten.
2. Antragsgebundene Inventur, konkrete Dateiidentität und alle Verweise in geschütztem Betreiberprozess prüfen; Abweichungen, Dubletten oder Fremdbezüge stoppen den automatischen Pfad. Keine Pfade oder personenbezogenen Daten in Git/Logs.
3. Nur nach dokumentierter Einzelfreigabe und geprüfter Wiederherstellbarkeit die offizielle Storage-API für konkrete Objekte verwenden. **Niemals SQL-Löschung von storage.objects als physische Dateilöschung behandeln.** Supabase dokumentiert, dass SQL lediglich Metadaten entfernt: https://supabase.com/docs/guides/storage/schema/design und https://supabase.com/docs/guides/storage/management/delete-objects .
4. API-Ergebnis und tatsächliche Nichtverfügbarkeit prüfen, anschließend App-Metadaten kontrolliert abgleichen. Unterschiedliche Transaktionsgrenzen beachten. Bei Fehler keine Vollständigkeit melden, keine unkontrollierte Wiederholung. Sperren, Nachweise, verbleibende Kopien und rechtmäßige Aufbewahrung gesondert behandeln.
5. In isolierter Testumgebung mit ausdrücklich künstlichen Dateien Upload, Download, Fremdzugriff, Abbruch, Konflikt, API-Dateientfernung und Restore nachweisen. Die zuvor blockierte Datenlöschabnahme bleibt offen und wird nicht umgangen.

## Aktuelle Fremdschlüsselabweichungen
77 in Staging, 71 in Produktion. Alle 71 bisherigen Definitionen identisch; sechs zusätzliche CASCADE-FK nur in Staging: ff_privacy_delivery (recipient_id, request_id), ff_privacy_erase_fixture_allowlist (request_id, user_id), ff_privacy_push_cutoff (user_id), ff_privacy_review_started (request_id). Keine neuen NO-ACTION-Blocker festgestellt. 10 ursprüngliche direkte Blocker bleiben. Die neuen privaten Tabellen/indirekten Audit-IDs müssen bei Aufbewahrung und Löschung berücksichtigt werden. Frühere 71-FK-Baseline ist historisch.
Release NO_GO. Kein vollständig abgenommener Lösch- oder Datenportabilitätsprozess.
