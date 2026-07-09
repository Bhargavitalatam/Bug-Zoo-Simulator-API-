import express from 'express';
import dotenv from 'dotenv';
import logger from './observability/logger.js';
import ZooDatabase from './store/database.js';
import { startSimulator, stopSimulator } from './engine/simulator.js';
import { tracingMiddleware, requestLoggingMiddleware, errorHandlerMiddleware } from './api/middleware.js';
import { createRouter } from './api/routes.js';

dotenv.config();

const port = process.env.PORT || 8080;
const dbPath = process.env.DB_PATH || './zoo.db';
const simulationInterval = parseInt(process.env.SIMULATION_INTERVAL_MS || '2000', 10);

async function main() {
  logger.info('Starting Bug Zoo Simulator Application');

  // 1. Initialize SQLite Database
  const db = new ZooDatabase(dbPath);
  await db.init();

  // 2. Start Simulation Engine
  startSimulator(db, simulationInterval);

  // 3. Initialize Express REST API
  const app = express();
  app.use(express.json());

  // Attach Tracing and Logging Middlewares
  app.use(tracingMiddleware);
  app.use(requestLoggingMiddleware);

  // Attach API Router
  app.use('/', createRouter(db));

  // Attach Custom Error Handling Middleware
  app.use(errorHandlerMiddleware);

  // Start HTTP Server
  const server = app.listen(port, () => {
    logger.info({ port }, `Bug Zoo REST API listening on port ${port}`);
  });

  // Graceful Shutdown Handler
  const shutdown = async (signal) => {
    logger.info({ signal }, `Received shutdown signal ${signal}. Cleaning up...`);
    
    stopSimulator();
    
    server.close(() => {
      logger.info('HTTP server closed');
    });

    try {
      await db.close();
    } catch (err) {
      logger.error({ err }, 'Error during database closing');
    }

    logger.info('Shutdown complete. Exiting.');
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error({ err }, 'Fatal error during application startup');
  process.exit(1);
});
