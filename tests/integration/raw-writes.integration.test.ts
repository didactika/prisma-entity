/**
 * Values and keys that hand-written SQL has to carry exactly as Prisma does, on every provider
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import BaseEntity from '../../src/core/base-entity';
import ModelUtils from '../../src/core/model-utils';
import { configurePrisma, resetPrismaConfiguration } from '../../src/core/config';
import { clearDatabaseProviderCache } from '../../src/core/utils/database-utils';
import { clearUpsertMetadataCache } from '../../src/core/upsert-utils';
import { createTestDb, type TestDbInstance } from '../helpers/test-db';

let db: TestDbInstance;

class User extends BaseEntity<any> {
  static override readonly model: any;
}

class Token extends BaseEntity<any> {
  static override readonly model: any;
}

class Subject extends BaseEntity<any> {
  static override readonly model: any;
}

const text = 'Zoë 東京 Ω';

beforeAll(async () => {
  db = await createTestDb(false);
  resetPrismaConfiguration();
  ModelUtils.clearAllCaches();
  clearUpsertMetadataCache();
  clearDatabaseProviderCache();
  configurePrisma(db.client);
  (User as any).model = db.client.user;
  (Token as any).model = db.client.token;
  (Subject as any).model = db.client.subject;
}, 60000);

beforeEach(async () => {
  await db.clear();
  await db.client.token?.deleteMany({});
});

afterAll(async () => {
  await db.client.token?.deleteMany({});
  await db.cleanup();
  resetPrismaConfiguration();
});

describe('Raw writes', () => {
  it('keep characters outside the Latin alphabet', async () => {
    await User.upsertMany([{ email: 'a@example.com', name: text }]);
    const stored = await db.client.user.findFirst({ where: { email: 'a@example.com' } });
    expect(stored.name).toBe(text);

    await User.updateManyById([{ id: stored.id, name: `${text} 2` }]);
    expect((await db.client.user.findFirst({ where: { id: stored.id } })).name).toBe(`${text} 2`);
  });

  it('write timestamps on the same clock as Prisma', async () => {
    const before = Date.now() - 60_000;

    await User.upsertMany([{ email: 'clock@example.com', name: 'a' }]);
    await User.upsertMany([{ email: 'clock@example.com', name: 'b' }]);

    const stored = await db.client.user.findFirst({ where: { email: 'clock@example.com' } });
    for (const value of [stored.createdAt, stored.updatedAt]) {
      expect(value.getTime()).toBeGreaterThan(before);
      expect(value.getTime()).toBeLessThan(Date.now() + 60_000);
    }
  });

  it('write timestamps on the same clock when the items differ in shape', async () => {
    const before = Date.now() - 60_000;
    const items = [{ email: 'one@example.com', name: 'a' }, { email: 'two@example.com', name: 'a', age: 1 }];

    await User.upsertMany(items);
    await User.upsertMany(items.map(item => ({ ...item, name: 'b' })));

    for (const stored of await db.client.user.findMany()) {
      for (const value of [stored.createdAt, stored.updatedAt]) {
        expect(value.getTime()).toBeGreaterThan(before);
        expect(value.getTime()).toBeLessThan(Date.now() + 60_000);
      }
    }
  });

  it('keep the string id an item carries', async () => {
    if (!db.client.token) return;

    await Token.upsertMany([{ id: 'given', label: 'a' }]);
    await Token.upsertMany([{ id: 'given', label: 'b' }]);

    expect(await db.client.token.findMany()).toEqual([expect.objectContaining({ id: 'given', label: 'b' })]);
  });

  it('keep the instant of the dates they are given', async () => {
    if (!db.client.token) return;
    // Only the PostgreSQL schema has a column with a zone next to the one without it
    const columns = db.provider === 'postgresql' ? ['expiresAt', 'verifiedAt'] : ['expiresAt'];
    const dated = (date: Date): Record<string, Date> => Object.fromEntries(columns.map(column => [column, date]));
    const first = new Date('2026-01-15T10:20:30.123Z');
    const second = new Date('2026-07-15T22:45:00.456Z');
    const third = new Date('2026-03-29T01:30:00.000Z');
    const stored = (): Promise<any> => db.client.token.findUnique({ where: { id: 'dated' } });

    await Token.upsertMany([{ id: 'dated', label: 'a', ...dated(first) }]);
    expect(await stored()).toMatchObject(dated(first));

    await Token.upsertMany([{ id: 'dated', label: 'a', ...dated(second) }]);
    expect(await stored()).toMatchObject(dated(second));

    await Token.updateManyById([{ id: 'dated', ...dated(third) }]);
    expect(await stored()).toMatchObject(dated(third));
  });

  it('write a column that is null in every row', async () => {
    if (!db.client.job || db.provider === 'mongodb') return;

    await db.client.job.deleteMany({});
    const job = await db.client.job.create({ data: { type: 't', scheduledFor: new Date() } });

    class Job extends BaseEntity<any> {
      static override readonly model: any = db.client.job;
    }
    await Job.upsertMany([{ id: job.id, type: 't', scheduledFor: null }]);
    await Job.updateManyById([{ id: job.id, scheduledFor: null, completedAt: null }]);

    expect(await db.client.job.count({ where: { scheduledFor: { not: null } } })).toBe(0);
  });
});

describe('More values than a query takes parameters', () => {
  it('are read with an in list next to another filter', async () => {
    await db.client.user.create({ data: { name: 'kept', email: 'kept@example.com' } });
    const wanted = [...Array.from({ length: 2500 }, (_, index) => `absent-${index}`), 'kept'];

    const users = (await User.findByFilter({ isActive: true }, { search: { field: 'name', in: wanted } })) as any[];

    expect(users.map(user => user.name)).toEqual(['kept']);
  });

  it('are written by createMany and upsertMany', async () => {
    const items = Array.from({ length: 2500 }, (_, index) => ({ name: `n${index}`, email: `u${index}@example.com` }));

    expect(await User.createMany(items)).toBe(2500);
    const result = await User.upsertMany(items.map(item => ({ ...item, age: 1 })));

    expect(result.counts.updated + result.counts.created).toBe(2500);
    expect(await db.client.user.count({ where: { age: 1 } })).toBe(2500);
  }, 120000);

  it('do not lose the links of the records', async () => {
    if (!db.client.subject) return;
    const clearSubjects = async (): Promise<void> => {
      await db.client.areasOnSubjects.deleteMany({});
      await db.client.subject.deleteMany({});
      await db.client.area.deleteMany({});
    };
    await clearSubjects();
    const area = await db.client.area.create({ data: { name: 'area' } });
    const items = (prefix: string): any[] => Array.from({ length: 2500 }, (_, index) => ({
      name: `${prefix}${index}`,
      ...(index === 0 ? { areas: [{ id: area.id }] } : {}),
    }));

    await Subject.createMany(items('created'));
    expect(await db.client.areasOnSubjects.count()).toBe(1);

    await Subject.upsertMany(items('upserted'));
    expect(await db.client.areasOnSubjects.count()).toBe(2);
    await clearSubjects();
  }, 120000);
});
