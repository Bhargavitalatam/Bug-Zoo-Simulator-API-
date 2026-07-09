import { AsyncLocalStorage } from 'node:async_hooks';
import pino from 'pino';
import dotenv from 'dotenv';

dotenv.config();

// AsyncLocalStorage to hold request context, specifically trace_id
export const asyncLocalStorage = new AsyncLocalStorage();

// Configure Pino
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  messageKey: 'message',
  // Customize the timestamp key to be 'timestamp' and formatted as ISO string
  timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
  // Limit base fields to just service, excluding pid and hostname
  base: { service: 'bug-zoo-simulator' },
  formatters: {
    level(label) {
      return { level: label.toLowerCase() };
    }
  },
  // Dynamically mix in trace_id if active request context is available
  mixin() {
    const store = asyncLocalStorage.getStore();
    if (store && store.traceId) {
      return { trace_id: store.traceId };
    }
    return {};
  }
});

export default logger;
