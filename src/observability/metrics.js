import client from 'prom-client';

// Create a custom Prometheus registry
export const registry = new client.Registry();

// 1. Counter: http_requests_total (method, status_code)
export const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests processed',
  labelNames: ['method', 'status_code'],
});

// 2. Counter: events_generated_total (animal, severity)
export const eventsGeneratedTotal = new client.Counter({
  name: 'events_generated_total',
  help: 'Total events simulated by the engine',
  labelNames: ['animal', 'severity'],
});

// 3. Gauge: active_animals_gauge
export const activeAnimalsGauge = new client.Gauge({
  name: 'active_animals_gauge',
  help: 'Current number of unique animals',
});

// Register metrics in our custom registry
registry.registerMetric(httpRequestsTotal);
registry.registerMetric(eventsGeneratedTotal);
registry.registerMetric(activeAnimalsGauge);
