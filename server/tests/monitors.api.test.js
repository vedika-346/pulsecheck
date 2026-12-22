/**
 * API tests: run the real Express app against an in-memory MongoDB.
 * The website "ping" is replaced with a fake, so tests don't need the internet
 * and we can decide whether each check succeeds or fails.
 */
const { describe, test, before, after, afterEach } = require('node:test');
const { expect } = require('expect');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const Monitor = require('../src/models/Monitor');
const Check = require('../src/models/Check');

let mongo;
let app;
let nextPingOk = true;
const fakePing = async () =>
  nextPingOk
    ? { ok: true, statusCode: 200, responseTimeMs: 42, error: null }
    : { ok: false, statusCode: 503, responseTimeMs: 40, error: 'HTTP 503' };

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Monitor.init(); // make sure the unique index on url exists
  app = createApp();
  app.locals.ping = fakePing;
});

afterEach(async () => {
  await Monitor.deleteMany({});
  await Check.deleteMany({});
  nextPingOk = true;
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const createOne = (body = { name: 'Example', url: 'https://example.com' }) =>
  request(app).post('/api/monitors').send(body);

describe('POST /api/monitors', () => {
  test('creates a monitor with defaults', async () => {
    const res = await createOne();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Example', url: 'https://example.com/', intervalMinutes: 5, status: 'pending' });
    expect(await Monitor.countDocuments()).toBe(1);
  });

  test('returns 400 with field errors for bad input', async () => {
    const res = await createOne({ name: 'x', url: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.details).toHaveProperty('name');
    expect(res.body.details).toHaveProperty('url');
  });

  test('returns 409 for a duplicate url', async () => {
    await createOne();
    const res = await createOne({ name: 'Again', url: 'https://example.com' });
    expect(res.status).toBe(409);
  });

  test('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/monitors').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/monitors and /:id', () => {
  test('lists monitors', async () => {
    await createOne();
    const res = await request(app).get('/api/monitors');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  test('returns 400 for an invalid id and 404 for an unknown one', async () => {
    expect((await request(app).get('/api/monitors/abc')).status).toBe(400);
    expect((await request(app).get(`/api/monitors/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
  });

  test('details include recent checks and uptime percent', async () => {
    const { body: m } = await createOne();
    await request(app).post(`/api/monitors/${m._id}/check`);
    nextPingOk = false;
    await request(app).post(`/api/monitors/${m._id}/check`);

    const res = await request(app).get(`/api/monitors/${m._id}`);
    expect(res.status).toBe(200);
    expect(res.body.recentChecks).toHaveLength(2);
    expect(res.body.uptimePercent).toBe(50);
  });
});

describe('POST /api/monitors/:id/check (status rule)', () => {
  test('a successful check marks the monitor up and saves a Check', async () => {
    const { body: m } = await createOne();
    const res = await request(app).post(`/api/monitors/${m._id}/check`);
    expect(res.status).toBe(200);
    expect(res.body.monitor).toMatchObject({ status: 'up', lastStatusCode: 200, lastResponseTimeMs: 42 });
    expect(await Check.countDocuments({ monitor: m._id })).toBe(1);
  });

  test('only goes down after 3 failures in a row', async () => {
    const { body: m } = await createOne();
    await request(app).post(`/api/monitors/${m._id}/check`); // up
    nextPingOk = false;

    let res = await request(app).post(`/api/monitors/${m._id}/check`);
    expect(res.body.monitor.status).toBe('up');
    res = await request(app).post(`/api/monitors/${m._id}/check`);
    expect(res.body.monitor.status).toBe('up');
    res = await request(app).post(`/api/monitors/${m._id}/check`);
    expect(res.body.monitor).toMatchObject({ status: 'down', consecutiveFailures: 3 });
  });
});

describe('PUT /api/monitors/:id', () => {
  test('pauses a monitor', async () => {
    const { body: m } = await createOne();
    const res = await request(app).put(`/api/monitors/${m._id}`).send({ isPaused: true });
    expect(res.status).toBe(200);
    expect(res.body.isPaused).toBe(true);
  });

  test('changing the url resets status and history', async () => {
    const { body: m } = await createOne();
    await request(app).post(`/api/monitors/${m._id}/check`);
    const res = await request(app).put(`/api/monitors/${m._id}`).send({ url: 'https://example.org' });
    expect(res.body).toMatchObject({ status: 'pending', lastCheckedAt: null });
    expect(await Check.countDocuments({ monitor: m._id })).toBe(0);
  });

  test('rejects an invalid interval', async () => {
    const { body: m } = await createOne();
    const res = await request(app).put(`/api/monitors/${m._id}`).send({ intervalMinutes: 500 });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/monitors/:id', () => {
  test('deletes the monitor and its checks', async () => {
    const { body: m } = await createOne();
    await request(app).post(`/api/monitors/${m._id}/check`);
    const res = await request(app).delete(`/api/monitors/${m._id}`);
    expect(res.status).toBe(204);
    expect(await Monitor.countDocuments()).toBe(0);
    expect(await Check.countDocuments()).toBe(0);
  });
});

describe('GET /api/monitors/summary', () => {
  test('counts monitors by status', async () => {
    const { body: a } = await createOne();
    await createOne({ name: 'Paused', url: 'https://paused.com' }).then((r) =>
      request(app).put(`/api/monitors/${r.body._id}`).send({ isPaused: true })
    );
    await request(app).post(`/api/monitors/${a._id}/check`);

    const res = await request(app).get('/api/monitors/summary');
    expect(res.body).toMatchObject({ total: 2, up: 1, paused: 1, down: 0, avgResponseTimeMs: 42 });
  });
});

test('unknown API route returns 404 JSON', async () => {
  const res = await request(app).get('/api/nothing');
  expect(res.status).toBe(404);
  expect(res.body.error).toMatch(/Route not found/);
});
