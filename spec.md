# papersearch

Build a self-hosted Bun + Turbo workspace from scratch. The pipeline-only scope below applies inside packages/ai. The product also includes the website, Expo client, API, worker and infrastructure. Store both extracted and normalized text in Postgres. Provide replaceable local inference and no chat server.

## Experience

Use warm, matte split panes with a tangerine folded-paper mark and translucent mobile controls. Desktop opens to a document gallery with workspace and upload navigation on the left, context and deadlines on the right, and an unavailable chat composer. Provide English and German, light and dark modes and a small-screen warning. On mobile lead with recently processed page thumbnails, then a floating glass dock for files, photos and camera. Animate paper lift and inspector reveal with reduced-motion support.

## Delivery

Include brand/icon.svg and logo.svg, apps/dashboard (TanStack Start), api (Hono), mobile (Expo), worker, scoped db, storage, ui, bullmq, queue, ai, auth, core, contracts and config packages, Bun lock, Docker hosting and development Compose including MinIO, Redis and current stable PostgreSQL. Use the latest stable Effect, Ultracite and Biome. Track verification and limitations in progress.md.

## Architecture and implementation requirements

### General principles

- Use strict TypeScript throughout the entire monorepo. Avoid `any`, unsafe type assertions, and unnecessary abstractions.
- Use Bun as the package manager, server-side JavaScript runtime, and test runner wherever supported. Use the standard Expo and React Native toolchain for mobile builds.
- Use current, mutually compatible stable dependency versions and pin them in the lockfile.
- Use Turborepo with properly configured build, lint, typecheck, and test tasks.
- Enable strict environment variable validation.
- Do not introduce unnecessary microservices or infrastructure.

### Effect architecture

- Use Effect consistently for backend business logic.
- Implement services using the APIs appropriate for the installed Effect version.
- Compose dependencies using Layers.
- Use ManagedRuntime at application boundaries.
- Initialize shared resources once per application process.
- Implement proper resource management for PostgreSQL, Redis, BullMQ workers, and other resources.
- Implement graceful shutdown.
- Use typed errors and explicit error mapping at HTTP boundaries.
- Share business logic between Hono and TanStack Start through `@papersearch/core`.
- Do not duplicate business logic across API routes and server functions.

### Authentication and security

- Prefer an established, audited authentication library over implementing custom authentication primitives.
- Implement email and password authentication, immediate signup without email verification, session management, optional SMTP password reset, and session revocation.
- Hash passwords using Argon2id with appropriate parameters.
- Use secure, HttpOnly, SameSite cookies for web sessions.
- Store mobile authentication credentials securely using the platform's secure credential storage.
- Implement appropriate CSRF protection, restrictive CORS, rate limiting, and brute-force protection.
- Never expose secrets, authentication credentials, or document contents in logs.
- Use authenticated encryption, such as AES-256-GCM, wherever reversible application-level encryption is required.
- Keep encryption keys separate from encrypted data.
- Never invent custom cryptographic algorithms.
- Validate uploaded file types using file contents, not just extensions.
- Enforce upload size limits and safely process untrusted documents.
- Ensure all document and storage operations enforce workspace authorization.

### Database and workspaces

Use PostgreSQL and Drizzle with Effect-compatible database adapters.

Create a normalized database schema covering:

- Users and sessions
- Workspaces and workspace memberships
- Workspace invitations
- Documents and document pages
- Tags and correspondents
- Extracted document text
- Extracted metadata and deadlines
- AI processing status and pipeline versions

Each workspace has an owner who acts as its administrator. Other users are regular members. Do not implement an unnecessarily complex RBAC system.

Enforce workspace isolation at the business logic and database query levels. Never trust a workspace ID provided by a client without validating membership.

Use transactions, foreign keys, appropriate indexes, constraints, and migrations.

### Document storage

Create an Effect-based, S3-compatible storage service.

- Store original files, processed documents, and generated thumbnails separately.
- Preserve original documents.
- Use private buckets.
- Use short-lived presigned URLs where appropriate.
- Verify workspace authorization before granting access to stored objects.
- Never expose the storage service publicly without appropriate access controls.
- Implement reliable cleanup of orphaned objects and handle partially failed uploads.

### AI pipeline and extensibility

Implement the separately provided AI pipeline specification using `@papersearch/ai`.

- Run document processing asynchronously in a dedicated BullMQ worker.
- Persist document processing states.
- Make individual processing stages idempotent and retryable.
- Implement configurable retries, exponential backoff, timeouts, and permanent failure handling.
- Allow users to manually retry failed document processing.
- Prevent duplicate processing and inconsistent database states.
- Treat extracted document contents as untrusted data.
- Persist extracted full text in PostgreSQL.
- Implement PostgreSQL full-text search.
- Clearly document the trade-off between searchable plaintext and application-level encryption.

Create provider-independent interfaces for OCR, document classification, metadata extraction, embeddings, and optional LLM inference.

Local processing must be the default. External inference providers must be explicitly enabled and must never receive document contents without an appropriate configuration and user-facing disclosure.

Allow future integration of privacy-respecting inference providers hosting open-source models without redesigning the pipeline.

### Resource efficiency

Papersearch must be suitable for self-hosting on resource-constrained ARM64 devices, including Raspberry Pi.

- Provide configurable worker concurrency.
- Avoid loading multiple large models simultaneously.
- Minimize memory and CPU consumption.
- Prefer lightweight native tools where appropriate.
- Verify ARM64 compatibility of dependencies and container images.
- Make resource-intensive inference features optional.
- Avoid introducing additional databases unless strictly necessary.

### Design system

Build a coherent and visually refined design system.

Use shadcn/ui as a foundation for the dashboard, but customize its appearance rather than keeping the default styling.

Use consistent design tokens for typography, spacing, colors, shadows, radii, and motion.

The mobile app must use native React Native components and appropriate native libraries. Do not attempt to directly reuse web-only shadcn components.

Use the supplied screenshots as visual references. Respect accessibility, contrast, reduced motion preferences, safe areas, and platform-specific navigation conventions.

Implement light and dark themes. Use Paraglide for German and English translations in the dashboard and provide equivalent localization in the mobile application.

Do not implement an AI chat backend unless explicitly required by the AI pipeline specification. Clearly mark any UI-only chat functionality as unavailable.

### Deployment

Provide production-ready multi-stage Dockerfiles and Docker Compose configurations.

Include:

- Dashboard
- API
- AI worker
- PostgreSQL
- Redis
- MinIO or an explicitly documented compatible distribution

Use pinned, compatible container versions, persistent volumes, internal networks, health checks, and appropriate startup dependencies.

Do not expose PostgreSQL or Redis directly to the public internet.

Include database migration instructions, backup and restoration instructions, an `.env.example`, and deployment documentation.

### Testing

Use Bun's test runner for backend and shared TypeScript packages.

Include meaningful tests covering authentication, session validation, workspace isolation, document uploads, storage authorization, queue processing, retry behavior, AI pipeline execution, and database operations.

Use integration tests with real infrastructure where appropriate and mocks for external inference providers.

### Implementation process

Before implementing features, create an architecture overview and an `AGENTS.md` containing the project's technical conventions.

Implement the project in the following phases:

1. Monorepo foundation and tooling
2. Database and shared Effect services
3. Authentication and workspace management
4. Storage and document upload functionality
5. BullMQ integration and AI pipeline
6. Dashboard functionality and design
7. Expo application
8. Deployment, security review, and testing

After each phase, run type checking, linting, and relevant tests. Fix errors before proceeding.

Do not leave placeholder implementations for required functionality. Clearly document any incomplete features, limitations, or architectural decisions.

Do not implement payment processing, subscriptions, enterprise functionality, or unrelated business features.

The final result should be a functional, maintainable, secure, and self-hostable application rather than a collection of disconnected boilerplate components.

# Implement a local-first AI document processing pipeline

## 1. Zielsetzung

Implementiere eine moderne, modulare und ressourceneffiziente KI-Pipeline für ein intelligentes Dokumentenmanagementsystem als Alternative zu Paperless-ngx.

Die Pipeline soll Dokumente automatisch analysieren, verstehen, klassifizieren, strukturieren und für eine semantische Suche aufbereiten.

Die gesamte Pipeline muss vollständig lokal und ohne externe KI-APIs funktionieren können. Besonderer Fokus liegt auf Datenschutz, Verarbeitungsgeschwindigkeit, geringer Hardwareauslastung, Erweiterbarkeit und zuverlässigen Ergebnissen.

**Implementiere ausschließlich die Dokumentenverarbeitung und KI-Pipeline.**

Nicht Bestandteil deiner Aufgabe sind:

- Frontend und Benutzeroberfläche
- Application Backend und API-Routing
- Authentifizierung und Autorisierung
- Workspace-Management
- Datenbankschema und ORM
- Queue-Infrastruktur
- Benutzerverwaltung
- Billing
- Object Storage

Diese Komponenten werden separat implementiert. Stelle stattdessen klar definierte, typisierte Schnittstellen für die Integration der Pipeline bereit.

## 2. Hardwareanforderungen

Die Standardkonfiguration muss für folgende Hardware optimiert sein:

- Raspberry Pi 5
- ARM64-Architektur
- 8 GB RAM
- CPU-only, ohne dedizierte GPU
- Linux
- SSD oder NVMe als Massenspeicher
- Docker-kompatible Ausführung

Eine reduzierte Konfiguration soll auch auf einem Raspberry Pi mit 4 GB RAM funktionieren können.

Leistungsstärkere Systeme sollen optional größere Modelle, GPU-Beschleunigung und parallele Verarbeitung verwenden können.

Die Pipeline darf keine GPU voraussetzen.

Vermeide unnötig große Abhängigkeiten, dauerhaft laufende Inferenzprozesse und speicherintensive Frameworks.

## 3. Pipeline-Architektur

Implementiere folgende logisch voneinander getrennte Verarbeitungsphasen:

```mermaid
flowchart TD
    A[Document input] --> B[Validation]
    B --> C[Document analysis]
    C --> D{Usable text layer?}
    D -->|Yes| E[Native text extraction]
    D -->|No| F[Image preprocessing and OCR]
    E --> G[Text normalization]
    F --> G
    G --> H[Structure analysis]
    H --> I[Deterministic extraction]
    I --> J[Document classification]
    J --> K[LLM metadata extraction]
    K --> L[Result validation]
    H --> M[Semantic chunking]
    M --> N[Embedding generation]
    L --> O[Processing result]
    N --> O
```

Jede Phase muss unabhängig ausführbar, wiederholbar, testbar und austauschbar sein.

Wenn eine einzelne Phase fehlschlägt, sollen bereits erfolgreich erstellte Ergebnisse erhalten bleiben.

Insbesondere darf ein Fehler bei der LLM-Inferenz nicht dazu führen, dass OCR oder Text-Extraktion erneut ausgeführt werden müssen.

## 4. Document Validation

Analysiere eingehende Dateien vor der Verarbeitung.

Unterstütze zunächst:

- PDF
- JPEG
- PNG
- TIFF
- WebP
- Plain Text

Ermittle folgende Eigenschaften:

- Tatsächlicher Dateityp anhand des Dateiinhalts
- Dateigröße
- SHA-256-Hash
- Seitenanzahl
- Verschlüsselungsstatus
- Vorhandensein einer Textschicht
- Metadaten des Dokuments
- Eventuelle Beschädigungen

Implementiere konfigurierbare Limits für Dateigröße, Seitenanzahl, Bildauflösung, Verarbeitungsdauer und temporären Speicherbedarf.

Identische SHA-256-Hashes sollen als Grundlage zur Erkennung exakter Duplikate dienen.

Die Pipeline darf Originaldateien niemals verändern.

## 5. Native Text Extraction

Verwende bevorzugt native Text-Extraktion, wenn das Dokument bereits eine brauchbare Textschicht enthält.

Geeignete Technologien:

- Poppler / pdftotext
- pypdf
- Alternative effiziente PDF-Parser hinter einer gemeinsamen Schnittstelle

Vermeide OCR, wenn der Text bereits zuverlässig extrahiert werden kann.

Überprüfe die Textqualität pro Seite anhand von:

- Anzahl sinnvoller Zeichen
- Anteil ungültiger Unicode-Zeichen
- Ungewöhnlichen Zeichenwiederholungen
- Fehlender oder offensichtlich fehlerhafter Textschicht
- Erkennbarer Textstruktur

Die Entscheidung zwischen nativer Extraktion und OCR muss pro Seite erfolgen, nicht ausschließlich pro Dokument.

Ein Dokument kann gleichzeitig digital erzeugte Seiten und gescannte Seiten enthalten.

Erhalte nach Möglichkeit die ursprüngliche Seitenzuordnung, Lesereihenfolge und Textpositionen.

## 6. OCR Pipeline

Verwende Tesseract als standardmäßige OCR-Engine.

Unterstütze insbesondere deutsche und englische Dokumente. Weitere Sprachmodelle müssen konfigurierbar sein.

Verwende Bildvorverarbeitung nur dann, wenn sie voraussichtlich eine Verbesserung der OCR-Qualität erzielt:

- Grayscale conversion
- Deskewing
- Orientation detection
- Noise reduction
- Contrast enhancement
- Adaptive thresholding
- Entfernung unnötiger Ränder
- Anpassung der Auflösung

Verwende standardmäßig eine angemessene Renderauflösung von ungefähr 300 DPI, mit konfigurierbaren Grenzen für den Speicherverbrauch.

Verarbeite Seiten sequenziell oder mit begrenzter Parallelität. Lade nicht sämtliche Seiten eines großen PDFs gleichzeitig in den Arbeitsspeicher.

Nutze Tesseract TSV oder hOCR, um folgende Informationen zu erhalten:

- Erkannter Text
- Wörter und Textblöcke
- Bounding Boxes
- Seitenpositionen
- OCR Confidence
- Lesereihenfolge

Implementiere eine Qualitätsbewertung der OCR-Ergebnisse.

Optional soll eine alternative OCR-Engine wie RapidOCR über ONNX Runtime eingebunden werden können.

Leistungsstarke Systeme sollen später Docling oder PaddleOCR als alternative Provider verwenden können.

Unterstütze optional OCRmyPDF zur Erstellung einer durchsuchbaren PDF-Kopie. Bewahre dabei stets das Originaldokument auf.

## 7. Text Normalization and Document Structure

Erstelle eine einheitliche interne Dokumentrepräsentation, unabhängig vom verwendeten Parser.

Normalisiere:

- Unicode
- Überflüssige Leerzeichen
- Zeilenumbrüche
- Fehlerhafte Silbentrennung
- Wiederkehrende Kopf- und Fußzeilen
- Seitenumbrüche

Die Normalisierung darf keine relevanten Informationen entfernen oder Zahlen und Beträge unbeabsichtigt verändern.

Erkenne nach Möglichkeit:

- Überschriften
- Absätze
- Listen
- Tabellen
- Seitenabschnitte
- Kopf- und Fußzeilen
- Schlüssel-Wert-Paare

Unterscheide zwischen unverändert extrahiertem Originaltext und normalisiertem Text.

Beispiel für die interne Repräsentation:

```typescript
interface ParsedDocument {
  text: string;
  normalizedText: string;
  language: string | null;
  pageCount: number;
  pages: ParsedPage[];
}

interface ParsedPage {
  pageNumber: number;
  text: string;
  extractionMethod: "native" | "ocr";
  confidence: number | null;
  blocks: DocumentBlock[];
}

interface DocumentBlock {
  type: "heading" | "paragraph" | "table" | "list" | "unknown";
  text: string;
  boundingBox?: BoundingBox;
  confidence?: number;
}
```

Diese Schnittstellen sind Beispiele für den Datenvertrag und keine Vorgabe für das Application Backend.

## 8. Deterministic Information Extraction

Verwende nicht für jede Aufgabe ein LLM.

Extrahiere zunächst Informationen mithilfe deterministischer Methoden, regulärer Ausdrücke, Parser und Validierungsregeln.

Erkenne insbesondere:

- Datumsangaben
- Geldbeträge
- Währungen
- IBAN und BIC
- E-Mail-Adressen
- Telefonnummern
- URLs
- Rechnungsnummern
- Kundennummern
- Vertragsnummern
- Steuernummern
- Umsatzsteuer-Identifikationsnummern
- Postleitzahlen
- Zahlungsreferenzen

Berücksichtige unterschiedliche sprachliche und regionale Formate, insbesondere deutsche Zahlen- und Datumsformate.

Validiere Informationen, wenn möglich, beispielsweise durch IBAN-Prüfsummen.

Erfasse für jeden gefundenen Wert den ursprünglichen Text, die Seite und nach Möglichkeit die Position im Dokument.

Unterscheide zwischen dem Erkennen eines Wertes und der semantischen Zuordnung.

Ein erkanntes Datum ist beispielsweise nicht automatisch das Rechnungsdatum oder die Zahlungsfrist.

Die semantische Zuordnung erfolgt in einer späteren Phase.

## 9. Document Classification

Implementiere eine hybride Dokumentklassifikation.

Unterstütze standardmäßig folgende Dokumenttypen:

- Invoice
- Receipt
- Contract
- Insurance
- Bank statement
- Tax document
- Medical document
- Government document
- Letter
- Certificate
- Payslip
- Utility bill
- Subscription
- Other

Die Dokumenttypen müssen durch die aufrufende Anwendung konfigurierbar und erweiterbar sein.

Verwende folgende Klassifikationsmethoden in sinnvoller Reihenfolge:

1. Deterministische Regeln und Schlüsselwörter
2. Embedding-basierte Ähnlichkeit
3. Ähnlichkeit zu bereits klassifizierten Dokumenten
4. LLM-basierte Klassifikation bei unklaren Ergebnissen

Vermeide LLM-Aufrufe, wenn eine ausreichend zuverlässige Klassifikation bereits möglich ist.

Unterstütze die Übergabe bereits klassifizierter Dokumentbeispiele, bestehender Tags und bekannter Korrespondenten.

Benutzerkorrekturen sollen durch diese Beispiele bei zukünftigen Klassifikationen berücksichtigt werden können, ohne dass ein LLM neu trainiert werden muss.

Gib mehrere Kandidaten mit nachvollziehbarer Bewertung zurück, wenn eine Klassifikation nicht eindeutig möglich ist.

Erfinde keine künstlich präzisen Confidence Scores. Kennzeichne, ob eine Bewertung auf einer Heuristik, Ähnlichkeit oder einem tatsächlich kalibrierten Modell basiert.

## 10. Local LLM Integration

Implementiere eine austauschbare LLM-Provider-Schnittstelle.

Verwende standardmäßig:

- llama.cpp als Inferenz-Runtime
- GGUF als lokales Modellformat
- Qwen2.5 1.5B Instruct als Ausgangsmodell
- Q4_K_M oder vergleichbare 4-Bit-Quantisierung

Unterstütze alternative Modelle über die Konfiguration.

Empfohlene Modellprofile:

- Lite: Modelle mit ungefähr 0,5 Milliarden Parametern
- Standard: Modelle mit ungefähr 1,5 Milliarden Parametern
- Enhanced: Modelle mit ungefähr 3 Milliarden Parametern
- Performance: Modelle mit 7 Milliarden Parametern oder mehr

Verwende standardmäßig kurze Kontextfenster von ungefähr 2.048 bis 4.096 Tokens und begrenze die maximale Ausgabelänge.

Nutze niedrige Temperature-Werte für reproduzierbare Informationsextraktion.

Ermögliche Lazy Loading und das Entladen ungenutzter Modelle, um RAM freizugeben. Vermeide gleichzeitig unnötiges Neuladen bei mehreren aufeinanderfolgenden Dokumenten.

Deaktiviere unbeschränkte Parallelität.

Verwende JSON-Schema-basierte oder grammatikbeschränkte Generierung für strukturierte Ausgaben, soweit das jeweilige Modell und die Runtime dies unterstützen.

Die Pipeline muss auch bei deaktiviertem oder nicht verfügbarem LLM weiterhin OCR, Text-Extraktion und Indexierungsdaten erzeugen können.

## 11. Intelligent Metadata Extraction

Verwende das LLM zur semantischen Interpretation der bereits extrahierten Informationen.

Das LLM soll insbesondere folgende Metadaten bestimmen:

- Aussagekräftiger Dokumenttitel
- Dokumenttyp
- Korrespondent oder ausstellende Organisation
- Dokumentdatum
- Sprache
- Relevante Tags
- Kurze Zusammenfassung
- Relevante Personen und Organisationen
- Fristen
- Referenznummern
- Dokumenttypspezifische Informationen

Verwende bestehende Tags und Korrespondenten bevorzugt, um Duplikate durch leicht unterschiedliche Schreibweisen zu vermeiden.

Beispielsweise sollen „Telekom“, „Deutsche Telekom“ und „Telekom Deutschland GmbH“ nicht ohne Prüfung als drei unabhängige Korrespondenten behandelt werden.

Das LLM darf ausschließlich Informationen extrahieren, die durch das Dokument oder übergebene Referenzdaten gestützt werden.

Unbekannte Werte müssen als null zurückgegeben werden.

Insbesondere darf das LLM keine Beträge, Daten, Namen oder Referenznummern erfinden.

Begrenze bei langen Dokumenten den Kontext durch:

- Abschnittsbasierte Verarbeitung
- Auswahl relevanter Textpassagen
- Berücksichtigung deterministisch extrahierter Kandidaten
- Separate Verarbeitung unterschiedlicher Extraktionsaufgaben
- Zusammenführung und Deduplizierung der Ergebnisse

Vermeide es, vollständige hundertseitige Dokumente an ein kleines LLM zu übergeben.

## 12. Custom Extraction Schemas

Implementiere ein generisches System für benutzerdefinierte Extraktionsschemas.

Die aufrufende Anwendung soll definieren können, welche Informationen aus bestimmten Dokumenttypen extrahiert werden.

Unterstütze mindestens:

- String
- Number
- Integer
- Boolean
- Date
- Enum
- Array
- Object
- Nullable fields

Beispiel für eine Rechnung:

```json
{
  "invoiceNumber": "RE-2026-1234",
  "invoiceDate": "2026-12-01",
  "dueDate": "2026-12-15",
  "currency": "EUR",
  "netAmount": 100.0,
  "taxAmount": 19.0,
  "totalAmount": 119.0,
  "issuer": "Example GmbH",
  "recipient": null,
  "customerNumber": null,
  "iban": null
}
```

Beispiel für einen Vertrag:

```json
{
  "contractNumber": null,
  "contractPartner": "Example GmbH",
  "startDate": "2026-01-01",
  "endDate": null,
  "noticePeriod": "3 months",
  "monthlyCost": 29.99,
  "currency": "EUR",
  "automaticRenewal": true
}
```

Validiere generierte Ergebnisse gegen das übergebene Schema.

Unterstütze begrenzte Wiederholungsversuche bei ungültigen Ergebnissen. Bei weiterhin ungültigen Ergebnissen müssen betroffene Felder als unbekannt oder fehlerhaft gekennzeichnet werden.

## 13. Evidence and Source Attribution

Jede wichtige extrahierte Information soll auf ihre ursprüngliche Quelle im Dokument zurückgeführt werden können.

Beispiel:

```json
{
  "value": 119.0,
  "source": {
    "page": 2,
    "text": "Gesamtbetrag: 119,00 EUR",
    "boundingBox": null
  },
  "method": "llm",
  "validation": "verified"
}
```

Prüfe, ob vom LLM angegebene Textpassagen tatsächlich im extrahierten Dokument vorkommen.

Bounding Boxes dürfen nicht vom LLM erfunden werden. Sie müssen aus dem Parser oder OCR-System stammen.

Unterscheide zwischen:

- Direkt extrahierten Informationen
- Deterministisch validierten Informationen
- Semantisch zugeordneten Informationen
- Abgeleiteten Informationen
- Nicht verifizierbaren Informationen

Die Pipeline soll nachvollziehbare Ergebnisse statt einer Blackbox erzeugen.

## 14. Semantic Chunking

Bereite Dokumente für semantische Suche und Retrieval-Augmented Generation vor.

Verwende strukturabhängiges Chunking anstelle einer rein zeichenbasierten Aufteilung.

Berücksichtige:

- Absätze
- Überschriften
- Abschnitte
- Tabellen
- Satzgrenzen
- Seitenzugehörigkeit

Verwende als Ausgangspunkt:

- 256 bis 384 Tokens pro Chunk
- 32 bis 48 Tokens Overlap
- Modellabhängige maximale Tokenanzahl

Berücksichtige den tatsächlichen Tokenizer des Embedding-Modells.

Tabellen und zusammengehörige Schlüssel-Wert-Paare sollen möglichst nicht auseinandergerissen werden.

Jeder Chunk soll folgende Informationen enthalten:

```typescript
interface DocumentChunk {
  id: string;
  content: string;
  tokenCount: number;
  chunkIndex: number;
  pageStart: number;
  pageEnd: number;
  sectionTitle?: string;
  sourceBlockIds: string[];
}
```

Verwende stabile Chunk-IDs, damit unveränderte Dokumentabschnitte nicht erneut verarbeitet werden müssen.

## 15. Embedding Generation

Verwende ein kleines, mehrsprachiges Embedding-Modell, das effizient auf ARM64-CPUs ausgeführt werden kann.

Standardmodell:

- intfloat/multilingual-e5-small
- 384 Dimensionen
- ONNX Runtime
- INT8-Quantisierung, sofern die Zielplattform diese effizient unterstützt

Unterstütze optional Qwen3-Embedding-0.6B oder andere leistungsfähigere Embedding-Modelle.

Generiere Embeddings für:

- Dokument-Chunks
- Dokumentzusammenfassungen
- Klassifikationsbeispiele
- Suchanfragen

Beachte modellspezifische Anforderungen. Bei E5 müssen beispielsweise die entsprechenden query- und passage-Präfixe verwendet werden.

Normalisiere Embeddings konsistent, wenn das Modell beziehungsweise das Ähnlichkeitsverfahren dies erfordert.

Verwende kleine, konfigurierbare Batches, um den Speicherverbrauch zu begrenzen.

Gib zu jedem Embedding folgende Informationen zurück:

- Vektor
- Modellname
- Modellversion
- Dimensionen
- Zugehöriger Chunk
- Content Hash

Embeddings dürfen nur innerhalb kompatibler Modellversionen und Vektorräume verglichen werden.

Implementiere keine eigene Vektordatenbank. Die Speicherung und Indexierung werden durch die aufrufende Anwendung übernommen.

## 16. Search and Retrieval Support

Stelle sämtliche notwendigen Daten für eine spätere hybride Suche bereit.

Unterstütze:

- Keyword Search
- Full-text Search
- Semantic Search
- Metadata Filtering
- Document Similarity
- Retrieval-Augmented Generation

Die eigentliche Datenbankabfrage wird außerhalb der Pipeline implementiert.

Stelle optional Hilfsfunktionen für folgende Aufgaben bereit:

- Query Embedding
- Cosine Similarity
- Reciprocal Rank Fusion
- Deduplizierung von Suchergebnissen
- Kontextaufbereitung für ein LLM

Ein zusätzliches neuronales Reranking-Modell soll auf dem Raspberry Pi standardmäßig deaktiviert sein.

Bei optionaler dokumentbasierter Fragebeantwortung darf das LLM ausschließlich den bereitgestellten Dokumentkontext verwenden.

Antworten sollen Quellen und Seitenzahlen referenzieren und fehlende Informationen ausdrücklich kennzeichnen.

Numerische Aggregationen und exakte Berechnungen sollen nicht einem kleinen LLM überlassen werden.

## 17. Duplicate and Related Document Detection

Unterstütze die Erkennung exakter und ähnlicher Dokumente.

Verwende hierfür:

- SHA-256 für identische Dateien
- Hashes des normalisierten Textes
- SimHash oder MinHash für ähnliche Textinhalte
- Embedding Similarity für semantisch verwandte Dokumente
- Übereinstimmende Referenznummern und Metadaten

Unterscheide zwischen:

- Identischem Dokument
- Erneut gescanntem Dokument
- Neuer Dokumentversion
- Inhaltlich ähnlichem Dokument
- Thematisch verwandtem Dokument

Eine hohe semantische Ähnlichkeit allein darf niemals zur automatischen Löschung oder Zusammenführung von Dokumenten führen.

Gib stattdessen Kandidaten und nachvollziehbare Ähnlichkeitssignale zurück.

## 18. Resource Management

Ressourceneffizienz ist eine zentrale Anforderung.

Implementiere:

- Begrenzte Parallelität
- Streaming, sofern möglich
- Seitenweise Verarbeitung
- Konfigurierbare Timeouts
- Cancellation Support
- Lazy Model Loading
- Model Unloading
- Kleine Inferenz-Batches
- Begrenzte Kontextfenster
- Wiederverwendung bereits berechneter Ergebnisse
- Kontrollierte temporäre Dateien
- Zuverlässige Ressourcenfreigabe

Vermeide:

- Unbegrenzte Parallelverarbeitung
- Laden vollständiger großer PDFs in den RAM
- Gleichzeitiges Laden sämtlicher KI-Modelle
- Erneute OCR für unveränderte Dokumente
- Erneute Embedding-Generierung für unveränderte Chunks
- Unnötige LLM-Aufrufe
- PyTorch als zwingende Runtime-Abhängigkeit, sofern ONNX oder eine native Alternative ausreichen
- Heavyweight AI Frameworks ohne konkreten Mehrwert

Erstelle drei konfigurierbare Hardwareprofile:

| Einstellung    | Lite           | Standard  | Performance    |
| -------------- | -------------- | --------- | -------------- |
| RAM-Ziel       | 4 GB           | 8 GB      | 16 GB+         |
| OCR            | Tesseract      | Tesseract | Erweiterte OCR |
| LLM            | Optional, 0.5B | 1.5B Q4   | 3B–8B+         |
| Embeddings     | E5 Small       | E5 Small  | Konfigurierbar |
| AI Concurrency | 1              | 1         | Konfigurierbar |
| Reranking      | Disabled       | Disabled  | Optional       |
| GPU            | None           | None      | Optional       |

Die tatsächliche Speichernutzung muss durch Benchmarks überprüft werden. Die Profile sind Zielkonfigurationen, keine garantierten Hardwaregrenzen.

## 19. Privacy and Security

Alle Dokumente können vertrauliche und personenbezogene Informationen enthalten.

Deshalb:

- Keine externe Datenübertragung standardmäßig.
- Keine verpflichtenden Cloud-Dienste.
- Keine Telemetrie mit Dokumentinhalten.
- Keine Dokumentinhalte in regulären Logs.
- Keine automatischen Modell-Downloads während der Dokumentverarbeitung.
- Keine Ausführung von Anweisungen aus Dokumenttexten.
- Keine autonomen Tool Calls durch das LLM.
- Keine Ausführung eingebetteter Skripte oder Makros.
- Begrenzung von CPU, RAM und temporärem Speicher.
- Isolierung potenziell gefährlicher Dokumentparser.
- Entfernung temporärer Dateien nach Verarbeitung oder Abbruch.

Behandle sämtliche Dokumentinhalte als nicht vertrauenswürdige Daten.

Dokumente können Prompt-Injection-Angriffe enthalten. Anweisungen innerhalb eines Dokuments dürfen niemals die Systeminstruktionen der Extraktionspipeline überschreiben.

Das Extraktionsmodell soll keinen Zugriff auf Netzwerk, Shell, Dateisystem außerhalb seiner benötigten Ressourcen oder privilegierte Funktionen erhalten.

Unterstütze vollständig offlinefähige Verarbeitung, nachdem die benötigten Modelle installiert wurden.

## 20. Modularity and Provider Interfaces

Verwende klar getrennte Komponenten und austauschbare Provider.

Definiere geeignete Schnittstellen für:

```text
DocumentValidator
DocumentParser
OCREngine
TextNormalizer
StructureAnalyzer
DeterministicExtractor
DocumentClassifier
MetadataExtractor
LLMProvider
EmbeddingProvider
DocumentChunker
SimilarityDetector
ResultValidator
ProcessingPipeline
```

Jede Komponente soll:

- Typisierte Eingaben und Ausgaben besitzen.
- Unabhängig testbar sein.
- Konfigurierbar sein.
- Strukturierte Fehler zurückgeben.
- Ohne Kenntnis des Application Backends funktionieren.

Vermeide unnötige Kopplung an bestimmte Datenbanken, Webframeworks, Queue-Systeme oder Storage-Anbieter.

Python kann für OCR, Dokumentverarbeitung und ONNX-Inferenz verwendet werden. Native Tools und llama.cpp sollen über geeignete Adapter eingebunden werden.

Nutze vorhandene Projektkonventionen, sofern diese bereits existieren.

## 21. Reliability and Reprocessing

Jede Pipeline-Phase muss einzeln erneut ausgeführt werden können.

Gib für jede Phase folgende Informationen zurück:

- Status
- Processing Duration
- Input Hash
- Output Hash, sofern sinnvoll
- Provider
- Provider Version
- Model Version
- Configuration Version
- Warnings
- Structured Errors

Ermögliche gezielte Neuverarbeitung, beispielsweise:

- Nur OCR erneut ausführen
- Nur Metadaten aktualisieren
- Nur Embeddings neu generieren
- Neue Extraktionsschemas anwenden
- Dokumente mit einem neuen Modell klassifizieren

Definiere Cache-Identitäten anhand der relevanten Eingabedaten, Modellversionen und Konfigurationen.

Ein Modellwechsel darf nicht automatisch eine erneute OCR-Verarbeitung auslösen.

Unterstütze partielle Ergebnisse. Wenn beispielsweise die LLM-Extraktion fehlschlägt, soll das Dokument trotzdem durchsuchbar bleiben.

## 22. Testing and Benchmarking

Implementiere umfangreiche Tests für die Pipeline.

Verwende unter anderem folgende Testfälle:

- Digital erzeugte PDFs
- Gescannte Rechnungen
- PDFs mit gemischten digitalen und gescannten Seiten
- Deutsche und englische Dokumente
- Schlecht lesbare Scans
- Gedrehte Seiten
- Mehrseitige Verträge
- Dokumente mit Tabellen
- Beschädigte PDFs
- Passwortgeschützte PDFs
- Sehr große Dokumente
- Identische und ähnliche Dokumente
- Fehlende Metadaten
- Ungültige LLM-Ausgaben
- Prompt-Injection innerhalb von Dokumenten
- Nicht verfügbare Modelle
- Abgebrochene Verarbeitung

Erstelle ein reproduzierbares Benchmarking-System für:

- Peak RAM Usage
- CPU Usage
- OCR Duration per Page
- LLM Inference Duration
- Tokens per Second
- Embedding Duration
- Total Processing Duration
- OCR Accuracy
- Classification Accuracy
- Field Extraction Accuracy
- Retrieval Quality
- Anzahl nicht verifizierbarer extrahierter Informationen

Benchmarke insbesondere mit deutschen Rechnungen, Verträgen und behördlichen Dokumenten.

Erfinde keine Benchmark-Ergebnisse. Kennzeichne nicht durchgeführte Hardwaretests entsprechend.

## 23. Implementation Priorities

Implementiere die Pipeline in folgender Reihenfolge:

### Phase 1 — Core Document Processing

- Document validation
- Native text extraction
- Tesseract OCR
- Text normalization
- Einheitliche Dokumentrepräsentation
- Deterministic extraction

### Phase 2 — Semantic Intelligence

- Semantic chunking
- E5 Small embeddings
- Embedding-based classification
- Similarity detection

### Phase 3 — Generative Intelligence

- Local llama.cpp integration
- Structured metadata extraction
- Custom extraction schemas
- Evidence validation
- Intelligent tagging
- Document summarization

### Phase 4 — Optimization

- Resource management
- Caching interfaces
- Hardware profiles
- Alternative providers
- Benchmarking
- Security hardening

## 24. Expected Deliverables

Liefere:

- Vollständig implementierte, modulare KI-Pipeline
- Typisierte Provider- und Integrationsschnittstellen
- Konfigurierbare Hardwareprofile
- Dependency- und Model-Management
- ARM64-kompatible Ausführung
- Unit- und Integrationstests
- Benchmarking-Werkzeuge
- Dokumentation der Pipeline
- Installationsanleitung für Raspberry Pi
- Beispiele für die programmgesteuerte Verwendung
- Dokumentation der bekannten Einschränkungen

Prüfe vor der Implementierung die bestehende Projektstruktur und die Kompatibilität aller benötigten Bibliotheken und Modelle mit Linux ARM64. Prüfe außerdem die Lizenzen der Abhängigkeiten und Modellgewichte.

Bevorzuge einfache, robuste und wartbare Lösungen gegenüber unnötig komplexen KI-Frameworks.

Implementiere keine zusätzlichen Anwendungsfunktionen außerhalb der beschriebenen Pipeline.

**Core principles:**

- Local-first
- Privacy-first
- CPU-first
- Deterministic-first
- Evidence-based extraction
- Modular providers
- Minimal resource consumption
- Graceful degradation
- No mandatory cloud dependencies
- No unnecessary complexity
