import { jest, describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { generateEvent } from '../../src/engine/simulator.js';

describe('Event Simulation Engine - Unit Tests', () => {
  let randomSpy;

  beforeEach(() => {
    // Set up spy on Math.random
    randomSpy = jest.spyOn(Math, 'random');
  });

  afterEach(() => {
    // Restore spy after each test
    randomSpy.mockRestore();
  });

  test('should generate an ERROR event when Math.random returns > 0.90', () => {
    // 1st call (severity): 0.95 -> ERROR
    // 2nd call (animal): 0.0 -> First animal in ANIMALS array
    // 3rd call (message): 0.0 -> First message in ERROR ACTIONS array
    randomSpy.mockReturnValueOnce(0.95)
             .mockReturnValueOnce(0.0)
             .mockReturnValueOnce(0.0);

    const event = generateEvent();

    expect(event).toBeDefined();
    expect(event.severity).toBe('ERROR');
    expect(event.id).toMatch(/^[0-9a-fA-F-]{36}$/); // UUID pattern
    expect(event.timestamp).toBeTruthy();
    expect(typeof event.animal).toBe('string');
    expect(event.message).toBe('Breached containment enclosure!');
  });

  test('should generate a WARN event when Math.random returns between 0.70 and 0.90', () => {
    // 1st call (severity): 0.85 -> WARN
    // 2nd call (animal): 0.0
    // 3rd call (message): 0.0
    randomSpy.mockReturnValueOnce(0.85)
             .mockReturnValueOnce(0.0)
             .mockReturnValueOnce(0.0);

    const event = generateEvent();

    expect(event.severity).toBe('WARN');
    expect(event.message).toBe('Refusing to enter night quarters');
  });

  test('should generate an INFO event when Math.random returns <= 0.70', () => {
    // 1st call (severity): 0.50 -> INFO
    // 2nd call (animal): 0.0
    // 3rd call (message): 0.0
    randomSpy.mockReturnValueOnce(0.50)
             .mockReturnValueOnce(0.0)
             .mockReturnValueOnce(0.0);

    const event = generateEvent();

    expect(event.severity).toBe('INFO');
    expect(event.message).toBe('Taking an afternoon nap');
  });
});
