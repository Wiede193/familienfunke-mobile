# Familienfunke – Softwarelebenszyklus und Prozessbasis

[Prüfstand Android-Beta und E-Mail-Registrierung vom 28.12.2026](BETA-2026-12-28.md)

Stand 05.12.2026 · interner Entwurf, keine ISO-Konformitätserklärung.
Referenz: ISO/IEC/IEEE 12207:2026, zweite Ausgabe 04/2026, https://www.iso.org/standard/90219.html ; IEEE https://standards.ieee.org/ieee/12207/11416/ . Grundlage sind öffentliche Kurzbeschreibung und bisherige Projektunterlagen, nicht der vollständige kostenpflichtige Normtext. Die nachfolgenden Prozessgruppen sind unser eigener, risikoorientierter Projektzuschnitt. Formales Tailoring und Soll/Ist gegen alle Normforderungen bleiben offen.
Geltung: native Familienfunke-App, Admin-Web (separates Repository), Supabase-Datenbank/Auth/Storage/Edge, externe Dienste, Inhalte und Betrieb. Keine neue Funktion, keine Produktionsmigration in dieser Änderung.
## Steuerung
| Bereich | Ergebnis / Regel | Verantwortliche Rolle (noch zu bestätigen) |
|---|---|---|
| Vereinbarungen | Dienstleister-, Datenschutz-, Lizenz- und Übergabeprüfung; Freigabe von Kosten und Verträgen | Betreiber |
| Organisation | Definition of Done, Qualität, Infrastruktur, Wissen/Quellen, Zuständigkeiten und Vertretung | Betreiber/Entwicklung |
| Technisches Management | Anforderungen, Risiko, Konfiguration, Änderungen, Messung, Qualität, Entscheidungen, Nachweise | Produkt/Entwicklung/QA |
| Technik | Analyse, Architektur, Implementierung, Integration, Verifikation, Validierung, Übergang, Betrieb, Wartung, Außerbetriebnahme | Entwicklung/QA/Betrieb |
Die Rollen können in einem kleinen Team teilweise bei derselben Person liegen. Für kritische Freigaben möglichst zweite prüfende Person; selbst geschriebene Tests allein ersetzen keine unabhängige Abnahme.
## Verbindlicher Arbeitsvorschlag ab diesem Commit
1. Änderungsbedarf mit FF-ID, Quelle/Nutzerziel, Risiko, Akzeptanz und betroffenen Schnittstellen erfassen.
2. Alternative/Entscheidung dokumentieren; bei Sicherheit, Datenschutz, Kosten oder Änderung des zugesagten Verhaltens ausdrückliche Betreiberentscheidung. Keine neue Produktionsfreigabe ohne Sicherungs-/Rückkehrplan.
3. Kleine, überprüfbare Änderung in Git; Tests und ggf. Migration gemeinsam versionieren, keine Secrets, keine echten Konten im Test, Staging getrennt halten.
4. Verifikation: CI, gezielte Unit-/Quellcode-Checks, Integration/SQL/HTTP und Plattformtests passend zur Anforderung; Fehler dürfen nicht durch Entfernen von Prüfungen verschwinden. Historische Tests mit Begründung und Ersatz markieren.
5. Validierung: echte erwachsene Testpersonen bearbeiten typische Aufgaben; dokumentierte Abweichung, Ergebnis, Datum und Build. Ein bestandener Build ist keine Nutzerabnahme.
6. Freigabekandidat festlegen und alle Nachweise an seine App-/Admin-Commits, Backendstand, Testumgebung und Geräte binden. Öffentliche Freigabe nur nach dokumentiertem Gate und Betreiberentscheidung.
7. Betrieb: Status, Vorfall, Quellenpflege, Sicherheitsupdates, Datenschutzrechte, Restore-Probe; daraus neue Anforderungen erzeugen.
## Verzeichnis
- [Anforderungsregister](REQUIREMENTS.json) – eindeutige IDs, Kriterien, Implementierungspfade und Testzuordnung.
- [Architektur](ARCHITECTURE.md) – Systemgrenzen, Datenflüsse, Vertrauen, Entscheidungen.
- [Risikoregister](RISKS.json) – anfängliche Einschätzungen; Betreiber bestätigt Eintritt, Auswirkung und Restrisiko.
- [Manuelle Abnahme](ACCEPTANCE.json) – Soll und Testverfahren für offene reale Prüfungen.
- [Prüfnachweise](EVIDENCE.md) – bestätigte Ergebnisse und ihre Grenzen.
- [Betrieb und Stilllegung](OPERATIONS.md) – Zuständigkeiten und Ablauf.
- [Freigabeentscheidung](RELEASE.json) – aktuell NO_GO, keine Freigabefiktion.
- [Interne Bewertung](AUDIT.md) – neun Arbeitspakete und offene Norm-/Produktlücken.
## Dokumentations- und Änderungsregeln
REQUIREMENTS und ACCEPTANCE enthalten die gemeinsame Basis, keine Behauptung vollständiger Spezifikation aller Spezialfälle. Neue Anforderungen vor Implementierung eintragen; offene Kriterien mit Test-ID verbinden; die Traceability-Prüfung prüft Dateien, IDs, Referenzen, CI-Abdeckung. Der Betreiber entscheidet über vorgeschlagene Ziele (z.B. p95 und RPO/RTO).
Testprotokoll: FF-ID/M-ID, Datum, App-/Admin-SHA, Backend-Migration/Projekt (nur Staging bei Schreibtests), Plattform/Version, künstliche Fixtures, Soll/Ist, Ergebnis, Prüfer, Nachweislink, Abweichung. Keine PII/Secrets/echte Fotos im öffentlichen Repository.
Definition of Done: Kriterien erfüllt bzw. Abweichung ausdrücklich entschieden, Tests und Risiko aktualisiert, keine ungeklärte kritische Regression, Dokumentation und Änderungsnachweis vorhanden.
Release-Sperre: node scripts/check-lifecycle.mjs --release APP_SHA ADMIN_SHA prüft die formale Vollständigkeit des Records; der manuelle Workflow prüft zusätzlich den erfolgreichen Native-CI-Lauf des angegebenen App-Commits. Nicht gleichbedeutend mit kryptografisch oder rechtlich verifizierter Freigabe; direkter EAS/Store-Upload bleibt organisatorisch gesperrt und kann außerhalb dieses Workflows technisch erfolgen. Keine Änderungen an Store-/EAS-Zugriffsrechten ohne Betreiberentscheidung.

Vor GO zusätzlich ein eindeutiges Backend-Baseline-Kennzeichen mit Migrations-/Edge-/Staging-Abgleich und Konfigurationsnachweis sowie die geprüften installierbaren Artefakte verlinken; alle manuellen Ergebnisse müssen dieselbe Backend-Baseline referenzieren. Geschlossene Risiken benötigen Prüfer, Datum und Beleg. Diese formale Kontrolle prüft nicht den Inhalt eines externen Nachweises.

- [Löschfolgen und Entscheidungspunkte](DELETION-PLAN.md) – katalogbasierte Abhängigkeiten und synthetischer Rollback-Nachweis; keine automatische Löschung.

## Nachtrag – striktere Freigabeevidenz (06.12.2026)
Formales Gate prüft jetzt die vollständige Menge der Pflichtabnahmen (auch bei direktem Aufruf), echte nicht zukünftige Kalenderdaten und Review vor Betreiberfreigabe. Vier getrennte kanonische GitHub-Run-URLs (mobile Native/Dependency und Admin Build/Dependency) sind erforderlich. Der manuelle main-Workflow prüft die exakt hinterlegten mobilen Run-IDs via GitHub API einschließlich Workflowpfad, Commit, main, Ereignis, Repository und aktuellem erfolgreichen Abschluss. Das private Admin-Repository ist mit dem mobilen Repository-Token nicht automatisch nachgewiesen; beide Admin-Links und sämtliche externen Nachweise bleiben ausdrücklich manuell zu prüfen. Kein Store-Deployment oder Zugriffsrechtewechsel. NO_GO bleibt unverändert. 

- [Aktualisierte Abnahmemappe](PRETEST-READINESS.md) – geordneter späterer Einstieg in echte Pflichtprüfungen, keine Freigabe.
- [Technisches Bedrohungsmodell](THREAT-MODEL.md) – Reviewentwurf mit Risiken, Grenzen und offenen Abnahmen.
