import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import ZooDatabase from '../../src/store/database.js';
import { createRouter } from '../../src/api/routes.js';
import { tracingMiddleware, requestLoggingMiddleware, errorHandlerMiddleware } from '../../src/api/middleware.js';
import { registry, eventsGeneratedTotal } from '../../src/observability/metrics.js';

describe('Zoo Bug Simulator REST API - Integration Tests', () => {
  let db;
  let app;

  beforeAll(async () => {
    // 1. Initialize an in-memory database
    db = new ZooDatabase(':memory:');
    await db.init();

    // 2. Insert mock events
    const mockEvents = [
      { id: '1', timestamp: '2026-07-09T10:00:00.000Z', animal: 'Lion', message: 'Roared', severity: 'INFO' },
      { id: '2', timestamp: '2026-07-09T10:01:00.000Z', animal: 'Zebra', message: 'Refused food', severity: 'WARN' },
      { id: '3', timestamp: '2026-07-09T10:02:00.000Z', animal: 'Lion', message: 'Escaped!', severity: 'ERROR' },
      { id: '4', timestamp: '2026-07-09T10:03:00.000Z', animal: 'Panda', message: 'Sleeping', severity: 'INFO' },
      { id: '5', timestamp: '2026-07-09T10:04:00.000Z', animal: 'Zebra', message: 'Running', severity: 'INFO' }
    ];

    for (const event of mockEvents) {
      await db.insertEvent(event);
      // Simulate registry increment
      eventsGeneratedTotal.labels(event.animal, event.severity).inc();
    }

    // 3. Initialize Express test app
    app = express();
    app.use(express.json());
    app.use(tracingMiddleware);
    app.use(requestLoggingMiddleware);
    app.use('/', createRouter(db));
    app.use(errorHandlerMiddleware);
  });

  afterAll(async () => {
    await db.close();
  });

  describe('GET /events', () => {
    test('should retrieve up to 100 recent events ordered by timestamp descending', async () => {
      const res = await request(app)
        .get('/events')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(res.headers['x-trace-id']).toBeDefined();
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(5);
      
      // Check descending ordering by timestamp
      const timestamps = res.body.map(e => e.timestamp);
      const sortedTimestamps = [...timestamps].sort((a, b) => b.localeCompare(a));
      expect(timestamps).toEqual(sortedTimestamps);

      // Verify the schema of an event object
      const event = res.body[0];
      expect(event).toHaveProperty('id');
      expect(event).toHaveProperty('timestamp');
      expect(event).toHaveProperty('animal');
      expect(event).toHaveProperty('message');
      expect(event).toHaveProperty('severity');
    });

    test('should filter events by animal successfully', async () => {
      const res = await request(app)
        .get('/events?animal=Lion')
        .expect(200);

      expect(res.body.length).toBe(2);
      expect(res.body.every(e => e.animal === 'Lion')).toBe(true);
    });

    test('should filter events by severity successfully', async () => {
      const res = await request(app)
        .get('/events?severity=ERROR')
        .expect(200);

      expect(res.body.length).toBe(1);
      expect(res.body[0].severity).toBe('ERROR');
    });

    test('should return 400 Bad Request for invalid severity parameter', async () => {
      const res = await request(app)
        .get('/events?severity=FATAL')
        .expect('Content-Type', /json/)
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('Invalid severity');
    });
  });

  describe('GET /stats', () => {
    test('should aggregate counts by animal and severity', async () => {
      const res = await request(app)
        .get('/stats')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(res.body).toHaveProperty('animal_counts');
      expect(res.body).toHaveProperty('severity_counts');

      expect(res.body.animal_counts).toEqual({
        Lion: 2,
        Zebra: 2,
        Panda: 1
      });

      expect(res.body.severity_counts).toEqual({
        INFO: 3,
        WARN: 1,
        ERROR: 1
      });
    });
  });

  describe('GET /metrics', () => {
    test('should return Prometheus formatted metrics', async () => {
      const res = await request(app)
        .get('/metrics')
        .expect('Content-Type', /text\/plain/)
        .expect(200);

      expect(res.text).toContain('events_generated_total');
      expect(res.text).toContain('http_requests_total');
      expect(res.text).toContain('active_animals_gauge');
    });
  });
});
