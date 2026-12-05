# Interne Gap-Bewertung und neun Arbeitspakete
Datum 05.12.2026 · keine unabhängige Prüfung und keine Konformitätsaussage nach ISO/IEC/IEEE 12207.
| Arbeitspaket | Lieferung | Status / verbleibender Nachweis |
|---|---|---|
| 1 Ist-Analyse / Normbezug | README, Architektur, Evidence | Projektbezogene Lücken erfasst. Vollständiger lizenzierter Normtext und detailliertes Tailoring offen. |
| 2 Anforderungen | REQUIREMENTS.json | 36 initiale Anforderungen mit IDs, Kriterien und Pfaden; Betreiber-/Nutzerreview und weitere Detaillierung offen. |
| 3 Architektur | ARCHITECTURE.md | Kernsystem und Datenflüsse dokumentiert. Vollständiges API-/Dateninventar, Bedrohungsmodell und aktuelle Backend-Driftprüfung offen. |
| 4 Risiken | RISKS.json | 16 initiale Risiken mit Bewertung und Maßnahmen. Subjektive Startbewertung; keine akzeptierten Restrisiken oder bestätigten Rollenzuweisungen. |
| 5 Traceability | REQUIREMENTS/ACCEPTANCE, Lifecycle-Prüfung | 20 manuelle Abnahmeszenarien; aktuelle automatische Tests zugeordnet, historische explizit gekennzeichnet. Keine Testabdeckung in Prozent des Programmcodes behauptet. |
| 6 Funktionsprüfung | EVIDENCE | 20/20 neue Staging-SQL-Tests, historische CI-Belege. HTTP/Moderation/Geräte/Last/Nutzer/Restore nicht abgeschlossen. |
| 7 Release | RELEASE.json, Gate | NO_GO; maschinenprüfbare formale Vollständigkeit und manuelle CI-Prüfung, keine echte Store-Sperre außerhalb des Workflows. |
| 8 Betrieb | OPERATIONS.md | Wartung, Lieferanten, Alarm, Backup, Stilllegung und Zuständigkeiten vorgeschlagen; Ausführung und konkrete Verantwortliche fehlen teilweise. |
| 9 Konformitätsprüfung | dieses Dokument | Interne Lückenbewertung, kein vollständiger Norm-Abgleich. Alle Produkt-Abnahmen offen, bis Belege dem konkreten Release zugeordnet sind. |
## Priorisierte Restarbeiten
1. Kritische Kontotrennung, Upload, Moderation und Kinderschutz live in Staging/auf Geräten prüfen. Testkonten sind bereit, dritte Sichtbarkeit und Secrets/echte Sitzungen noch klären.
2. Backup/Restore praktisch durchführen, Datenschutz-Löschung/Export einschließlich gemeinsamer Chats und Aufbewahrung umsetzen und abnehmen.
3. Admin-MFA, Alarmempfang, Quellen, Barrierefreiheit, Karte/TV und Last-/Nutzer-Validierung abschließen.
4. Betreiberrollen, Vertrags-/Lizenz-/Datenschutz- und Store-Prüfung abschließen. Originalnorm legal beschaffen, alle anwendbaren Anforderungen und formales Tailoring gegen Belege prüfen; ggf. unabhängigen Reviewer beauftragen.
5. Erst danach konkrete Version im Release-Record freigeben. Keine pauschale Aussage "ISO-zertifiziert" oder "100% normkonform".
