import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registry } from '../observability/metrics.js';
import logger from '../observability/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

/**
 * Creates and returns the router mapped to the data store.
 * @param {ZooDatabase} db 
 */
export function createRouter(db) {
  
  // 0. GET / (Serves the dashboard UI)
  router.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  // 1. GET /events
  router.get('/events', async (req, res, next) => {
    try {
      const { animal, severity } = req.query;

      // Validate severity filter
      if (severity) {
        const upperSeverity = severity.toUpperCase();
        if (upperSeverity !== 'INFO' && upperSeverity !== 'WARN' && upperSeverity !== 'ERROR') {
          logger.warn({ severity }, 'Client requested GET /events with invalid severity query parameter');
          return res.status(400).json({
            error: `Invalid severity: '${severity}'. Allowed values are INFO, WARN, ERROR.`
          });
        }
      }

      // Fetch from db (up to 100 items, order by timestamp descending)
      const events = await db.getLatestEvents(100, animal, severity);
      return res.status(200).json(events);
    } catch (err) {
      next(err);
    }
  });

  // 2. GET /stats
  router.get('/stats', async (req, res, next) => {
    try {
      const stats = await db.getStats();
      return res.status(200).json(stats);
    } catch (err) {
      next(err);
    }
  });

  // 3. GET /metrics
  router.get('/metrics', async (req, res, next) => {
    try {
      res.setHeader('Content-Type', registry.contentType);
      const metricsText = await registry.metrics();
      return res.status(200).send(metricsText);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
