import sqlite3 from 'sqlite3';
import logger from '../observability/logger.js';
import { activeAnimalsGauge } from '../observability/metrics.js';

class ZooDatabase {
  constructor(dbPath) {
    logger.info({ dbPath }, 'Initializing SQLite database');
    this.db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        logger.error({ err }, 'Failed to connect to SQLite database');
      } else {
        logger.info('Connected to SQLite database');
      }
    });
  }

  // Helper method to wrap db.run in a Promise
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function (err) {
        if (err) return reject(err);
        resolve({ lastID: this.lastID, changes: this.changes });
      });
    });
  }

  // Helper method to wrap db.all in a Promise
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  // Helper method to wrap db.get in a Promise
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  // Helper method to wrap db.exec in a Promise
  exec(sql) {
    return new Promise((resolve, reject) => {
      this.db.exec(sql, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  async init() {
    try {
      await this.exec(`
        CREATE TABLE IF NOT EXISTS events (
          id TEXT PRIMARY KEY,
          timestamp TEXT NOT NULL,
          animal TEXT NOT NULL,
          message TEXT NOT NULL,
          severity TEXT NOT NULL
        )
      `);

      await this.exec(`CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp DESC)`);
      await this.exec(`CREATE INDEX IF NOT EXISTS idx_events_animal ON events(animal)`);
      await this.exec(`CREATE INDEX IF NOT EXISTS idx_events_severity ON events(severity)`);

      logger.info('Database structure and indexes initialized');
      await this.updateActiveAnimalsGauge();
    } catch (err) {
      logger.error({ err }, 'Failed to initialize database tables/indexes');
      throw err;
    }
  }

  async insertEvent(event) {
    try {
      await this.run(
        `INSERT INTO events (id, timestamp, animal, message, severity) VALUES (?, ?, ?, ?, ?)`,
        [event.id, event.timestamp, event.animal, event.message, event.severity]
      );
      await this.updateActiveAnimalsGauge();
    } catch (err) {
      logger.error({ err, eventId: event.id }, 'Database insert event failed');
      throw err;
    }
  }

  async getLatestEvents(limit = 100, animalFilter = null, severityFilter = null) {
    try {
      let query = `SELECT id, timestamp, animal, message, severity FROM events`;
      const conditions = [];
      const params = [];

      if (animalFilter) {
        conditions.push(`animal = ?`);
        params.push(animalFilter);
      }

      if (severityFilter) {
        conditions.push(`severity = ?`);
        params.push(severityFilter);
      }

      if (conditions.length > 0) {
        query += ` WHERE ` + conditions.join(' AND ');
      }

      query += ` ORDER BY timestamp DESC LIMIT ?`;
      params.push(limit);

      return await this.all(query, params);
    } catch (err) {
      logger.error({ err, animalFilter, severityFilter }, 'Database query events failed');
      throw err;
    }
  }

  async getStats() {
    try {
      const animalRows = await this.all(`SELECT animal, COUNT(*) as count FROM events GROUP BY animal`);
      const severityRows = await this.all(`SELECT severity, COUNT(*) as count FROM events GROUP BY severity`);

      const animal_counts = {};
      for (const row of animalRows) {
        animal_counts[row.animal] = row.count;
      }

      const severity_counts = {
        INFO: 0,
        WARN: 0,
        ERROR: 0
      };
      for (const row of severityRows) {
        severity_counts[row.severity] = row.count;
      }

      return {
        animal_counts,
        severity_counts
      };
    } catch (err) {
      logger.error({ err }, 'Database query stats failed');
      throw err;
    }
  }

  async updateActiveAnimalsGauge() {
    try {
      const row = await this.get(`SELECT COUNT(DISTINCT animal) as count FROM events`);
      const count = row ? row.count : 0;
      activeAnimalsGauge.set(count);
    } catch (err) {
      logger.error({ err }, 'Failed to compute active animals for Prometheus gauge');
    }
  }

  close() {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) {
          logger.error({ err }, 'Failed to close SQLite database');
          return reject(err);
        }
        logger.info('SQLite database connection closed successfully');
        resolve();
      });
    });
  }
}

export default ZooDatabase;
