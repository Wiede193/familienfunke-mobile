# Kontolöschung: Entwurfs- und Sicherheitsanalyse – 05.12.2026
Bezug FF-PRIV-002 / R05 / M15-M16. **Keine Freigabe zur Kontolöschung und keine rechtliche Aufbewahrungsentscheidung.**
## Datenabhängigkeiten
[DELETION-DEPENDENCIES.json](DELETION-DEPENDENCIES.json) enthält 71 FK-Constraints aus public/private, identisch in Staging und Produktion am Prüftag. Darunter 43 direkte Referenzen auf auth.users, 33 mit CASCADE und 10 ohne ON DELETE CASCADE. Weitere 28 App-FK verknüpfen andere Tabellen.
- Direkte Löschblocker: private.familienfunke_account_suspension_log (actor_user_id); private.familienfunke_account_suspension_log (subject_user_id); private.familienfunke_verification_audit (reviewer_user_id); private.familienfunke_verification_audit (subject_user_id); private.familienfunke_verification_revocations (reviewer_user_id); private.familienfunke_verification_revocations (subject_user_id); private.ff_market_manual_decisions (reviewed_by); public.ff_market_listings (seller_id); public.ff_organizations (owner_id); public.ff_partner_events (creator_id). Maßgeblich ist der aktuelle Katalog.
- Eine bloße FK-Inventur erfasst weder Storage-Pfade noch Freitext, JSON, lokale Entwürfe, temporäre Anbieter-/Quota-Daten oder Backups.
## Rollback-Test
15/15 Einzelprüfungen in Staging an zwei neu erzeugten synthetischen Konten, anschließend erzwungene Ausnahme QA_ROLLBACK. Siehe EVIDENCE.md.
- Inventur zählt eigene und fremde Chatnachrichten und Storage-Metadaten korrekt im Test.
- Basaranzeige verhindert direkte Auth-Löschung durch FK; fehlgeschlagene Löschung lässt das Konto bestehen.
- Nach gezieltem Löschen der synthetischen Anzeige entfernt direkte Auth-Löschung Profil, Kontakt, eigene und fremde Nachrichten im gemeinsamen Chat, eigenes Ereignis, Anmeldung des anderen Kontos und Fotometadaten.
- Storage-Objektmetadaten und Geocoding-Zähler bleiben bestehen, anderes Konto bleibt bestehen. Kein Binärdatei-/HTTP-Test, keine produktiven Daten gelöscht.
## Entscheidungspunkte vor Implementierung
| Bereich | Entwurf / offene Entscheidung |
|---|---|
| Identität und Rechte | Antrag eindeutig authentifizieren, MFA für Betreiberaktionen, erneute Identitätsprüfung bei Bedarf; Berechtigungen und tatsächliche Revocation testen. |
| Gemeinsame Chats | Löschung oder Pseudonymisierung unter Berücksichtigung der Rechte anderer Beteiligter; bestehende Blockregel bleibt unabhängig. Keine pauschale Aufbewahrung ohne Rechtsgrundlage. |
| Ereignisse und Partner | Absage, Übergabe oder Löschung kontrolliert und nachvollziehbar; Anmeldungen/Termine anderer Nutzer berücksichtigen. |
| Basar | Anzeigen ausblenden, Abhängigkeiten und Bilddateien getrennt behandeln; Prüfung offener Meldungen und gesetzlicher Aufbewahrung. |
| Audit und Meldungen | Zweck, Rechtsgrundlage, Frist und ggf. notwendige Pseudonymisierung prüfen; keine unkontrollierte FK-Kaskade oder unbegrenzte Aufbewahrung. |
| Fotos/Dateien | Storage-API für tatsächliche Dateien; vor Metadaten-/Auth-Löschung sichere Bestandsaufnahme und verifizierte Dateientfernung. |
| Technische Daten | Push, Quoten, Geocoding-Zähler, Cursor, Sitzungen, Tokens und gerätebezogene lokale Inhalte gesondert prüfen. |
| Externe Dienste und Backups | Anbieterbezogene Rechteanfrage, zulässige Löschfristen, Restore-Verfahren gegen Wiederauftauchen bereits gelöschter Daten. |
## Vorgeschlagener Ablauf (noch nicht implementiert)
1. Antrag prüfen, Identität/Umfang/Fristen und rechtmäßige Ausnahmen dokumentieren, konkrete Freigabe einholen.
2. Nach Freigabe Konto kontrolliert sperren, neue Aktionen unterbinden und Sitzung/Push-Rechte entziehen; Reauth/Token-Lebensdauer nachweisen.
3. Vollständigen, datensparsamen Löschplan mit expliziten Datenklassen, Drittbetroffenheit und überprüfbaren Zielmengen erstellen. Sicherung/Wiederherstellung nach Datenschutzkonzept prüfen.
4. Nur freigegebene Schritte idempotent durchführen, Fehler pro Schritt dokumentieren; Storage- und Datenbankoperationen sind nicht eine gemeinsame Transaktion. Kein blindes Wiederholen. Auth-Entfernung erst nach Prüfung der Blocker.
5. Nachprüfung aller Datenklassen, fremder Konten und verbleibender rechtmäßiger Speicherung; Ergebnis geschützt dokumentieren und Betroffenen informieren.
6. Zunächst vollständig synthetische Staging-Abnahme inkl. Abbruch/Wiederaufnahme, Datenexport, Dateilöschung, Reauth, Restore und Fremddaten. Vor Produktivfreigabe fachliche Prüfung der Aufbewahrung/Chat-/Auditentscheidung.

## Ergänzung Exportentwurf
Der antragsgebundene [Exportentwurf](PRIVACY-EXPORT-DRAFT.md) ist nur in Staging eingerichtet. Die neue Audit-Tabelle enthält Betreiber-/Antragsreferenzen ohne FK und muss bei späterer Lösch-/Aufbewahrungsplanung ausdrücklich berücksichtigt werden. Der frühere 71-FK-Vergleich bleibt ein historischer Befund. Keine Löschaktion aktiviert.

## Erweiterte Löschvorprüfung – Staging-Pilot 05.12.2026
Migration database/ff_deletion_plan_preview_20261205.sql ausschließlich in Staging. ff_admin_deletion_plan_preview(p_request_id) ist rein lesend und ermittelt Zielkonto ausschließlich aus offenem/laufendem Löschantrag. Aktiver Owner, verpflichtendes MFA, verifizierter Faktor, AAL2 und tatsächlich vorhandene AAL2-Session desselben Owners erforderlich. Keine Berechtigung für anonyme Nutzer, normale Mitglieder, Moderatoren oder service_role. Rückgabe mode=plan_only, execution_permitted=false; weder Freigabe-Token noch Löschfunktion vorhanden.
- Zählt die zehn bekannten direkten FK-Blocker einzeln, die ausgewählten Folgen für fremde Nachrichten, Veranstaltungsanmeldungen, Kalender, Partnerdaten und Merkliste sowie verbleibende Referenzen in Storage, Geocoding, Audit, Cursor, Sessions und Push. Die Zahlen sind keine vollständige Löschbilanz; Zeilen können mehrfach in verschiedenen Kategorien zählen und sich nach Abruf ändern. Audit-IDs ohne FK (insbesondere Anträge, deren Zeilen bereits gelöscht wurden) müssen im späteren Aufbewahrungskonzept berücksichtigt werden. Scope-basierte Quoten, Freitexte, externe Dienste, physische Dateien und Backups weiterhin gesondert untersuchen.
- In der Betreiberansicht Datenschutzanfragen für Staging (VITE_FF_PRIVACY_EXPORT_DRAFT=1, exakte Staging-URL, eigener Publishable Key) erscheint zusätzlich „Erweiterte Löschfolgen prüfen (Staging)“. Admin-Commit 19a2d841d0e076a89969d5cd51501bf43bbd5724. Nur synthetische Testkonten. Keine neue Schaltfläche für Löschvollzug; Produktion bleibt unverändert.
- 25/25 Rollback-SQL-Prüfungen mit vier künstlichen Konten, Session-/MFA-Zeilen, Anzeigen, Kalender, Chats, Ereignissen, Storage-Metadaten und Audit. Erwartete Fremdbezüge korrekt gezählt, fremde Anträge getrennt, Zugriffsverbote wirksam, Datensätze unverändert; sämtliche Testdaten zurückgerollt. Kein echter Auth-/MFA-/HTTP-/Browser-Test. Siehe EVIDENCE.md.
Vor Löschvollzug weiterhin Betreiber-/Datenschutzentscheidung zu gemeinsamen Daten und Aufbewahrung, sichere Sitzungs- und Push-Sperre, tatsächliche Dateilöschung, vollständige Dateninventur, Wiederanlauf-/Restore-Test und sichere Abschlussprüfung erforderlich. M15/R05 bleiben offen.

## Ergänzung – Bearbeitungsstatus und Selbst-Abmeldung
[PRIVACY-REVIEW-AND-SESSIONS.md](PRIVACY-REVIEW-AND-SESSIONS.md) dokumentiert den neuen Staging-Piloten. Zwei zusätzliche private Tabellen: Review-Audit mit Antrag-FK CASCADE und Betreiberreferenz ohne FK, Push-Cutoff mit Auth-FK CASCADE. Historische FK-Inventur vom früheren Stand nicht als aktuellen Paritätsnachweis interpretieren. Die explizite globale Selbst-Abmeldung ist kein Löschvollzug und keine automatische Betreiber-Sitzungssperre. Vollständige Lösch-/Aufbewahrungsentscheidung weiterhin offen.

## Ergänzung Teilpaket-Freigabe
Die neue private ff_privacy_delivery enthält zusätzliche CASCADE-FK zu Empfängerkonto und Antrag, indirekte Betreiberreferenzen und einen Prüfhash. Keine Kopie des Exportinhalts. Aufbewahrung und Löschfolgen dieser Metadaten in künftiger Inventur berücksichtigen. Historische FK-Inventur nicht als aktuellen Paritätsnachweis interpretieren. Siehe [PRIVACY-DELIVERY-PILOT.md](PRIVACY-DELIVERY-PILOT.md).

## Begrenztes Löschlabor
[PRIVACY-SCOPE-AND-ERASURE-LAB.md](PRIVACY-SCOPE-AND-ERASURE-LAB.md): Privater SECURITY-INVOKER-Entwurf mit leeren Zulassungsdaten für synthetische Konten; nur eigene Suchaufträge und rein private Kalenderzeilen vorgesehen. Ausführungstest blockiert, keine Abnahme, kein Löschvollzug. Zwei neue CASCADE-FK (Allowlist zu Antrag/Auth) im künftigen Inventar berücksichtigen. Keine öffentlich nutzbare Funktion.

## Bildinventur und Aufbewahrung
[MEDIA-RETENTION-PLAN.md](MEDIA-RETENTION-PLAN.md) dokumentiert den neuen lesenden Staging-Piloten, aktuelle 77/71-FK-Differenz, Metadatenbestandsaufnahme und noch unbestätigte Aufbewahrungsvorschläge. Keine physische Dateilöschung, keine Änderung der Storage-Policies oder Löschfreigabe. Der blockierte Löschtest bleibt offen.
