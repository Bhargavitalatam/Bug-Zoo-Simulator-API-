import { v4 as uuidv4 } from 'uuid';
import logger, { asyncLocalStorage } from '../observability/logger.js';
import { httpRequestsTotal } from '../observability/metrics.js';

/**
 * Tracing middleware generates a trace ID for each incoming HTTP request,
 * binds it to AsyncLocalStorage context, and sets X-Trace-Id response header.
 */
export const tracingMiddleware = (req, res, next) => {
  const traceId = req.headers['x-trace-id'] || uuidv4();
  res.setHeader('X-Trace-Id', traceId);

  // Run downstream handlers inside AsyncLocalStorage context
  asyncLocalStorage.run({ traceId }, () => {
    next();
  });
};

/**
 * Request logging middleware logs incoming HTTP requests and their completed responses,
 * including tracking the response time and incrementing the HTTP requests Prometheus counter.
 */
export const requestLoggingMiddleware = (req, res, next) => {
  const startTime = process.hrtime();

  // Log incoming request
  logger.info({
    method: req.method,
    path: req.path,
  }, `Incoming HTTP request: ${req.method} ${req.path}`);

  // Hook into response finish event to record completion
  res.on('finish', () => {
    const diff = process.hrtime(startTime);
    const durationMs = (diff[0] * 1e3 + diff[1] * 1e-6).toFixed(2);
    const statusCode = res.statusCode;

    // Increment Prometheus counter
    httpRequestsTotal.labels(req.method, String(statusCode)).inc();

    // Log request completion details
    logger.info({
      method: req.method,
      path: req.path,
      status: statusCode,
      duration_ms: parseFloat(durationMs)
    }, `HTTP request completed: ${req.method} ${req.path} -> Status ${statusCode} (${durationMs}ms)`);
  });

  next();
};

/**
 * Custom error handler middleware intercepts exceptions, logs them with tracing,
 * and formats the response as a clean JSON message instead of standard HTML traces.
 */
export const errorHandlerMiddleware = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  
  // Log error using structured JSON
  logger.error({
    err: {
      message: err.message,
      stack: err.stack,
    },
    method: req.method,
    path: req.path,
    status
  }, `Unhandled error processing request: ${err.message}`);

  res.status(status).json({
    error: err.message || 'Internal Server Error'
  });
};
