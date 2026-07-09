# Bug Zoo Simulator API

Welcome to the **Bug Zoo Simulator API**, a robust backend event-simulation service instrumented with modern production-grade observability practices: structured JSON logging, Prometheus metrics, and distributed request tracing context.

This service implements a background engine that generates mock zoo events (e.g., enclosure containment breaches, animal feedings) and persists them in a SQLite data store. It exposes REST API endpoints for users to retrieve historical events, view aggregated statistical summaries, and query application metrics.

---

## Technical Stack
- **Runtime**: Node.js (v26)
- **Framework**: Express.js
- **Database**: SQLite (via `sqlite3`)
- **Logging**: Pino (with `AsyncLocalStorage` context tracing)
- **Monitoring**: prom-client (Prometheus format)
- **Testing**: Jest & Supertest

---

## Project Structure
```
├── src/
│   ├── api/
│   │   ├── routes.js              # REST endpoints (GET /events, GET /stats)
│   │   └── middleware.js          # Trace ID, request logging, and error middlewares
│   ├── engine/
│   │   └── simulator.js           # Background event generation loop
│   ├── store/
│   │   └── database.js            # SQLite database initialization and repo logic
│   ├── observability/
│   │   ├── logger.js              # Pino structured JSON logger setup
│   │   └── metrics.js             # Prometheus metrics registry and custom metrics
│   └── main.js                    # Application entry point
├── tests/
│   ├── unit/
│   │   └── simulator.test.js      # Mocked unit tests for simulator engine
│   └── integration/
│       └── api.test.js            # Integration tests for REST API & metrics
├── screenshots/                   # Telemetry text file evidence copies
│   ├── api_response.txt           # Successful /events response demonstrating headers
│   ├── logs.txt                   # Parsable JSON structures in standard output
│   └── metrics.txt                # Exposed /metrics endpoint text formatting
├── .env.example                   # Environment variable template
├── Dockerfile                     # Multi-stage container build definition
├── docker-compose.yml             # Container service orchestration
└── package.json                   # Project dependencies and script commands
```

---

## Setup & Startup Instructions

### 1. Prerequisites
- **Node.js**: v20 or higher (v26 recommended)
- **npm**: v10 or higher
- *(Optional)* **Docker** & **Docker Compose**

### 2. Standard Local Setup
To run the server and simulation engine concurrently:

1. **Clone and Navigate**:
   ```bash
   cd bug-zoo-simulator
   ```

2. **Configure Environment Variables**:
   Copy the example environment configuration file to `.env`:
   ```bash
   cp .env.example .env
   ```

3. **Install Dependencies**:
   ```bash
   npm install
   ```

4. **Start the Application**:
   Run the following command to start the simulation engine and the API server concurrently:
   ```bash
   npm start
   ```

### 3. Run Automated Tests
Execute the unit and integration tests to verify the correctness of the simulation probabilities and API logic:
```bash
npm run test
```

### 4. Running with Docker & Docker Compose
If you prefer running the project in a containerized environment:

- **Build and Start Container Services**:
  ```bash
  docker-compose up --build
  ```
- **Stop Containers**:
  ```bash
  docker-compose down
  ```

---

## Usage Guide (API Endpoints & Curl Examples)

### 1. GET /events
Retrieves the last 100 simulated zoo events, ordered by timestamp descending.
- **URL**: `/events`
- **Optional Query Parameters**:
  - `animal`: Filter strictly by animal name (e.g. `Lion`)
  - `severity`: Filter strictly by severity level (`INFO`, `WARN`, `ERROR`).
- **Curl Examples**:
  - **Retrieve all events**:
    ```bash
    curl -i http://localhost:8080/events
    ```
  - **Filter by animal**:
    ```bash
    curl -i "http://localhost:8080/events?animal=Lion"
    ```
  - **Filter by severity**:
    ```bash
    curl -i "http://localhost:8080/events?severity=ERROR"
    ```
  - **Combine filters**:
    ```bash
    curl -i "http://localhost:8080/events?animal=Tarantula&severity=ERROR"
    ```

- **Example JSON Response (HTTP 200 OK)**:
  ```json
  [
    {
      "id": "e0a6d595-dfbb-44ab-90f7-b8d1d8ef3f94",
      "timestamp": "2026-07-09T10:10:00.000Z",
      "animal": "Tarantula",
      "message": "Glass enclosure cracked!",
      "severity": "ERROR"
    }
  ]
  ```

### 2. GET /stats
Returns aggregated count metrics for all generated events.
- **URL**: `/stats`
- **Curl Example**:
  ```bash
  curl -i http://localhost:8080/stats
  ```
- **Example JSON Response (HTTP 200 OK)**:
  ```json
  {
    "animal_counts": {
      "Lion": 15,
      "Zebra": 8
    },
    "severity_counts": {
      "INFO": 19,
      "WARN": 2,
      "ERROR": 2
    }
  }
  ```

---

## Observability Walkthrough

This application is instrumented from the ground up to achieve high observability.

### 1. Structured JSON Logs
- **How to view**: Start the application locally or in Docker. Logs are output directly to `stdout` / `stderr` in standard JSON format.
- **Structure**:
  ```json
  {"level":"info","timestamp":"2026-07-09T04:49:10.795Z","service":"bug-zoo-simulator","trace_id":"7bf90aed-f9e5-4c28-b2cf-2ae6a0b3556b","method":"GET","path":"/events","message":"Incoming HTTP request: GET /events"}
  ```
- Each log contains:
  - `timestamp`: The ISO8601 string of when the log occurred.
  - `level`: The severity level (`info`, `warn`, `error`).
  - `message`: Description of the action.
  - `service`: Static name identifier (`bug-zoo-simulator`).
  - `trace_id`: The correlation request trace identifier.

### 2. Request Tracing Context (`X-Trace-Id`)
- **Where to find**: Check response headers of any request to `/events` or `/stats`. Look for the `X-Trace-Id` header.
- **How it works**: For every incoming request, middleware generates a unique UUID v4 trace ID, returns it to the client via the response headers, and binds it to the request lifecycle via Node's `AsyncLocalStorage`. Any log emitted downstream during that request (including error logs) automatically references this trace ID.

### 3. Prometheus Metrics Registry
- **How to view**: Hit the metrics endpoint in a browser or via curl:
  ```bash
  curl -i http://localhost:8080/metrics
  ```
- **Response Format**: It returns the standard Prometheus text exposition format (`Content-Type: text/plain`).
- **Telemetry exposed**:
  - `http_requests_total`: Counter tracking total REST API requests. Parameterized with labels `method` and `status_code`.
  - `events_generated_total`: Counter tracking total simulated events. Parameterized with labels `animal` and `severity`.
  - `active_animals_gauge`: Gauge exposing the total count of distinct animals tracked in the database.

---

## Screenshots / Evidence Copies

Proof of functionality is preserved inside the [screenshots/](file:///d:/NEW/screenshots) directory:
- [screenshots/logs.txt](file:///d:/NEW/screenshots/logs.txt): Copy of terminal output showing standard JSON structured logs.
- [screenshots/metrics.txt](file:///d:/NEW/screenshots/metrics.txt): Exponentiation output copy of the `/metrics` endpoint showing metric labels.
- [screenshots/api_response.txt](file:///d:/NEW/screenshots/api_response.txt): HTTP headers copy of a successful `/events` request showing the `X-Trace-Id` header.
