const { describe, test } = require('node:test');
const { expect } = require('expect');
const { nextStatus, FAILURE_THRESHOLD } = require('../src/services/statusLogic');

describe('nextStatus (the 3-failures-in-a-row rule)', () => {
  test('a success marks the monitor up and resets failures', () => {
    expect(nextStatus({ status: 'down', consecutiveFailures: 5 }, true)).toEqual({
      status: 'up',
      consecutiveFailures: 0,
    });
  });

  test('one or two failures keep the previous status', () => {
    let state = { status: 'up', consecutiveFailures: 0 };
    state = nextStatus(state, false);
    expect(state).toEqual({ status: 'up', consecutiveFailures: 1 });
    state = nextStatus(state, false);
    expect(state).toEqual({ status: 'up', consecutiveFailures: 2 });
  });

  test(`the ${FAILURE_THRESHOLD}rd failure in a row marks it down`, () => {
    let state = { status: 'up', consecutiveFailures: 0 };
    for (let i = 0; i < FAILURE_THRESHOLD; i++) state = nextStatus(state, false);
    expect(state.status).toBe('down');
  });

  test('a success in between restarts the count', () => {
    let state = { status: 'up', consecutiveFailures: 0 };
    state = nextStatus(state, false);
    state = nextStatus(state, false);
    state = nextStatus(state, true);
    state = nextStatus(state, false);
    expect(state).toEqual({ status: 'up', consecutiveFailures: 1 });
  });

  test('a new monitor stays pending until it has a result', () => {
    expect(nextStatus({ status: 'pending', consecutiveFailures: 0 }, false).status).toBe('pending');
  });
});
