import { SignJWT } from 'jose';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
import { User } from '../../src/models/User.js';
import {
  clearTestCollections,
  createTestEnv,
  setupTestDatabase,
  teardownTestDatabase,
} from '../setup/database.js';
import { buildUserInput } from '../setup/fixtures.js';

describe('Authentication and middleware integration', () => {
  const env = createTestEnv();
  const app = createApp({ env });

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('IT-AUTH-01: registers a valid user, hashes password, issues HttpOnly cookie, and returns safe DTO', async () => {
    const input = buildUserInput({ email: '  Demo@Example.TEST  ' });
    const res = await request(app).post('/api/auth/register').send(input);

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('demo@example.test');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.authVersion).toBeUndefined();

    const setCookie = res.headers['set-cookie']?.[0] || '';
    expect(setCookie).toContain('ql_session=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).not.toContain('Secure');

    const stored = await User.findOne({ email: 'demo@example.test' }).select(
      '+passwordHash'
    );
    expect(stored).toBeTruthy();
    expect(stored.passwordHash).not.toBe(input.password);
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
  });

  it('sets Secure cookie attribute when COOKIE_SECURE=true', async () => {
    const secureApp = createApp({
      env: createTestEnv({ COOKIE_SECURE: 'true' }),
    });
    const res = await request(secureApp)
      .post('/api/auth/register')
      .send(buildUserInput({ email: 'secure@example.test' }));

    expect(res.status).toBe(201);
    expect(res.headers['set-cookie']?.[0]).toContain('Secure');
  });

  it('IT-AUTH-02: rejects duplicate email registration with 409 EMAIL_ALREADY_EXISTS', async () => {
    const input = buildUserInput();
    await request(app).post('/api/auth/register').send(input);

    const dup = await request(app)
      .post('/api/auth/register')
      .send(buildUserInput({ email: 'DEMO@example.test' }));

    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    expect(await User.countDocuments()).toBe(1);
  });

  it('IT-AUTH-03: rejects invalid credentials without issuing a cookie', async () => {
    await request(app).post('/api/auth/register').send(buildUserInput());

    const wrongPass = await request(app).post('/api/auth/login').send({
      email: 'demo@example.test',
      password: 'WrongPassword!123',
    });

    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPass.headers['set-cookie']).toBeUndefined();

    const unknownUser = await request(app).post('/api/auth/login').send({
      email: 'missing@example.test',
      password: 'DemoPass!234',
    });

    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('IT-AUTH-04: rejects unauthenticated or invalid JWT requests to /api/auth/me', async () => {
    const noCookie = await request(app).get('/api/auth/me');
    expect(noCookie.status).toBe(401);
    expect(noCookie.body.error.code).toBe('UNAUTHENTICATED');

    const badJwt = await request(app)
      .get('/api/auth/me')
      .set('Cookie', ['ql_session=not.a.valid.jwt']);
    expect(badJwt.status).toBe(401);
    expect(badJwt.body.error.code).toBe('UNAUTHENTICATED');

    const reg = await request(app)
      .post('/api/auth/register')
      .send(buildUserInput({ email: 'expired@example.test' }));
    const expiredToken = await new SignJWT({ authVersion: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(reg.body.data.user.id)
      .setIssuedAt()
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(env.JWT_SECRET));
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`ql_session=${expiredToken}`]);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('IT-AUTH-05: revokes copied JWT after logout via authVersion increment', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send(buildUserInput());
    const cookie = reg.headers['set-cookie'][0].split(';')[0];

    const meBefore = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [cookie]);
    expect(meBefore.status).toBe(200);
    expect(meBefore.body.data.user.email).toBe('demo@example.test');

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [cookie]);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data).toEqual({ loggedOut: true });

    const meAfter = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [cookie]);
    expect(meAfter.status).toBe(401);
    expect(meAfter.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects untrusted Origin on unsafe methods with 403 FORBIDDEN', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: 'demo@example.test', password: 'DemoPass!234' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects untrusted or malformed Referer when Origin is absent on unsafe methods', async () => {
    const evilRef = await request(app)
      .post('/api/auth/login')
      .set('Referer', 'https://evil.example/phish.html')
      .send({ email: 'demo@example.test', password: 'DemoPass!234' });

    expect(evilRef.status).toBe(403);
    expect(evilRef.body.error.code).toBe('FORBIDDEN');

    const badRef = await request(app)
      .post('/api/auth/login')
      .set('Referer', 'not-a-valid-url')
      .send({ email: 'demo@example.test', password: 'DemoPass!234' });

    expect(badRef.status).toBe(403);
    expect(badRef.body.error.code).toBe('FORBIDDEN');

    const trustedRef = await request(app)
      .post('/api/auth/login')
      .set('Referer', `${env.APP_ORIGIN}/login`)
      .send({ email: 'missing@example.test', password: 'DemoPass!234' });

    expect(trustedRef.status).toBe(401);
    expect(trustedRef.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects signed JWT with non-ObjectId sub cleanly as 401 UNAUTHENTICATED', async () => {
    const malformedSubToken = await new SignJWT({ authVersion: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('not-a-mongo-objectid')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(env.JWT_SECRET));

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`ql_session=${malformedSubToken}`]);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('sets Helmet security headers and protects all job and dashboard routes with 401', async () => {
    const healthRes = await request(app).get('/api/health/live');
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers['content-security-policy']).toContain("default-src 'self'");

    const endpoints = [
      ['get', '/api/jobs'],
      ['post', '/api/jobs'],
      ['get', `/api/jobs/${new mongoose.Types.ObjectId()}`],
      ['get', `/api/jobs/${new mongoose.Types.ObjectId()}/events`],
      ['post', `/api/jobs/${new mongoose.Types.ObjectId()}/retry`],
      ['get', '/api/dashboard/stats'],
      ['post', '/api/auth/logout'],
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('maps oversized JSON bodies to 413 PAYLOAD_TOO_LARGE envelope', async () => {
    const huge = 'x'.repeat(70 * 1024);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'demo@example.test', password: huge });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('returns 429 RATE_LIMITED JSON envelope when rate limiting is enabled', async () => {
    const limitedApp = createApp({
      env: createTestEnv({ RATE_LIMIT_ENABLED: 'true' }),
    });

    for (let i = 0; i < 20; i += 1) {
      await request(limitedApp).post('/api/auth/login').send({
        email: 'demo@example.test',
        password: 'DemoPass!234',
      });
    }

    const blocked = await request(limitedApp).post('/api/auth/login').send({
      email: 'demo@example.test',
      password: 'DemoPass!234',
    });

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(blocked.body.error.requestId).toBeTruthy();
  });

  it('initializes all required indexes and commits multi-document transactions on rs0', async () => {
    const [userIndexes, jobIndexes, eventIndexes] = await Promise.all([
      User.collection.indexes(),
      Job.collection.indexes(),
      JobEvent.collection.indexes(),
    ]);

    expect(userIndexes.some((idx) => idx.unique && idx.key.email === 1)).toBe(
      true
    );
    expect(
      jobIndexes.some((idx) => idx.unique && idx.key.idempotencyKey === 1)
    ).toBe(true);
    expect(
      eventIndexes.some(
        (idx) => idx.key.jobId === 1 && idx.key.createdAt === 1 && idx.key._id === 1
      )
    ).toBe(true);

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const [user] = await User.create(
          [
            {
              name: 'Tx User',
              email: 'tx@example.test',
              passwordHash: '$2b$10$examplehashvalue',
            },
          ],
          { session }
        );
        const [job] = await Job.create(
          [
            {
              createdBy: user._id,
              name: 'Tx Probe Job',
              type: 'GENERATE_REPORT',
              payload: { reportName: 'Probe' },
            },
          ],
          { session }
        );
        await JobEvent.create(
          [
            {
              jobId: job._id,
              userId: user._id,
              eventType: 'JOB_CREATED',
              message: 'Created inside transaction',
            },
          ],
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    expect(await Job.countDocuments()).toBe(1);
    expect(await JobEvent.countDocuments()).toBe(1);
  });
});
