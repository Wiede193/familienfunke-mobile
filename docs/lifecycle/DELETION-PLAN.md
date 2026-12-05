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
