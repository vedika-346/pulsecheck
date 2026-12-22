const { describe, test } = require('node:test');
const { expect } = require('expect');
const validateMonitor = require('../src/utils/validateMonitor');

describe('validateMonitor', () => {
  test('accepts a valid monitor and trims values', () => {
    const { errors, data } = validateMonitor({ name: '  My site ', url: ' https://example.com ', intervalMinutes: '5' });
    expect(errors).toEqual({});
    expect(data).toEqual({ name: 'My site', url: 'https://example.com/', intervalMinutes: 5 });
  });

  test('requires name and url on create', () => {
    const { errors } = validateMonitor({});
    expect(errors.name).toBeDefined();
    expect(errors.url).toBeDefined();
  });

  for (const url of ['example.com', 'ftp://example.com', 'https://', 'http://nodot', 'not a url']) {
    test(`rejects bad url "${url}"`, () => {
      expect(validateMonitor({ name: 'Site', url }).errors.url).toBeDefined();
    });
  }

  for (const intervalMinutes of [0, 61, 2.5, 'abc']) {
    test(`rejects interval ${intervalMinutes}`, () => {
      const { errors } = validateMonitor({ name: 'Site', url: 'https://a.com', intervalMinutes });
      expect(errors.intervalMinutes).toBeDefined();
    });
  }

  test('ignores fields users must not set, like status', () => {
    const { data } = validateMonitor({ name: 'Site', url: 'https://a.com', status: 'up' });
    expect(data.status).toBeUndefined();
  });

  test('partial update allows a single field', () => {
    expect(validateMonitor({ isPaused: true }, true)).toEqual({ errors: {}, data: { isPaused: true } });
  });

  test('partial update with nothing valid to change is an error', () => {
    expect(validateMonitor({ status: 'up' }, true).errors.body).toBeDefined();
  });
});
