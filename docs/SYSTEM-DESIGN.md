# System Design 
## Functional modules

```text
Home Dashboard
Chat
Workspace
System Design
Algorithms
Refactor Lab
System Telemetry
Logs
Settings
```

## Primary data flows

### Generation

```text
Prompt
  -> API v2 validation
  -> Ollama service
  -> Ollama /api/chat
  -> NDJSON stream
  -> browser token meter
  -> persist final assistant message
```

### Workspace edit

```text
File selection
  -> API v2
  -> path containment
  -> read file
  -> editor
  -> save
  -> validation
  -> path containment
  -> write file
```

### Dashboard telemetry

```text
Dashboard visible
  -> individual service checks
  -> activity terminal updates
  -> status cards update
```

The dashboard does not wait for the checks to complete before becoming usable.

## Reliability principles

- bounded local network calls
- progressive enhancement
- isolation of optional dependencies
- deterministic database initialization
- graceful process shutdown
- explicit failure states

## Observability

Each HTTP request receives a request ID.

Request logs include method, path, status and duration.

System data is directly visible in the studio.

## Scalability context

This is a local single-user application. Horizontal server scaling is not a goal.

The architecture instead optimizes for:

- predictability
- local privacy
- low operational overhead
- codebase clarity
- safe tooling boundaries
