import { v4 as uuidv4 } from 'uuid';
import logger from '../observability/logger.js';
import { eventsGeneratedTotal } from '../observability/metrics.js';

const ANIMALS = ['Lion', 'Zebra', 'Tarantula', 'Elephant', 'Monkey', 'Panda', 'Python', 'Parrot'];

const ACTIONS = {
  INFO: [
    'Taking an afternoon nap',
    'Feeding on fresh food',
    'Grooming a companion',
    'Bathing in the enclosure pool',
    'Roaming around the habitat',
    'Interacting with enrichment toys'
  ],
  WARN: [
    'Refusing to enter night quarters',
    'Showing signs of mild agitation',
    'Stealing items from visitors',
    'Skipping scheduled feeding time',
    'Making loud vocalizations continuously'
  ],
  ERROR: [
    'Breached containment enclosure!',
    'Glass enclosure cracked!',
    'Injured during physical activity!',
    'Damaged habitat infrastructure!',
    'Lost track of location by keepers!'
  ]
};

// Generates an event object using Math.random() for deterministic mocking in tests
export function generateEvent() {
  const rand = Math.random();
  let severity = 'INFO';
  
  if (rand > 0.90) {
    severity = 'ERROR';
  } else if (rand > 0.70) {
    severity = 'WARN';
  }
  
  // Select random animal
  const animalRand = Math.random();
  const animal = ANIMALS[Math.floor(animalRand * ANIMALS.length)];
  
  // Select random action based on severity
  const actionsList = ACTIONS[severity];
  const actionRand = Math.random();
  const message = actionsList[Math.floor(actionRand * actionsList.length)];
  
  return {
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    animal,
    message,
    severity
  };
}

let intervalId = null;

// Starts the simulator loop
export function startSimulator(db, intervalMs = 2000) {
  if (intervalId) {
    logger.warn('Simulator is already running');
    return;
  }
  
  logger.info({ intervalMs }, 'Starting event simulation engine');
  
  intervalId = setInterval(async () => {
    try {
      const event = generateEvent();
      
      // Persist to database
      await db.insertEvent(event);
      
      // Increment Prometheus counter with labels
      eventsGeneratedTotal.labels(event.animal, event.severity).inc();
      
      logger.info(
        { eventId: event.id, animal: event.animal, severity: event.severity, eventMessage: event.message },
        `Simulated event: ${event.animal} - ${event.message} [${event.severity}]`
      );
    } catch (err) {
      logger.error({ err }, 'Error occurred inside simulation engine loop');
    }
  }, intervalMs);
}

// Stops the simulator loop
export function stopSimulator() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    logger.info('Stopped event simulation engine');
  }
}
