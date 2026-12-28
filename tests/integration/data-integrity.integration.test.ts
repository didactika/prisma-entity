/**
 * Batch, filter and relation operations must neither lose data nor touch more rows than asked
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import BaseEntity from '../../src/core/base-entity';
import ModelUtils from '../../src/core/model-utils';
import { clearUpsertMetadataCache } from '../../src/core/upsert-utils';
import { clearDatabaseProviderCache } from '../../src/core/utils/database-utils';
import { runTransaction } from '../../src/core/transaction-context';
import { configurePrisma, resetPrismaConfiguration } from '../../src/core/config';
import { createTestDb, type TestDbInstance } from '../helpers/test-db';

let db: TestDbInstance;

class User extends BaseEntity<any> {
  static override readonly model: any;
}

class Job extends BaseEntity<any> {
  static override readonly model: any;
}

class Token extends BaseEntity<any> {
  static override readonly model: any;
}

class Subject extends BaseEntity<any> {
  static override readonly model: any;
}

const bind = (entity: unknown, model: unknown): void => {
  Object.defineProperty(entity, 'model', { value: model, writable: true, configurable: true });
};

describe('Data integrity', () => {
  const skip = () => db.provider === 'mongodb';
  const date = new Date('2024-03-04T05:06:07.089Z');

  const clearAll = async (): Promise<void> => {
    await db.clear();
    if (skip()) return;
    await db.client.areasOnSubjects.deleteMany({});
    await db.client.area.deleteMany({});
    await db.client.subject.deleteMany({});
    await db.client.token.deleteMany({});
  };

  const seedUsers = async (names: string[]): Promise<void> => {
    for (const name of names) {
      await db.client.user.create({ data: { name, email: `${name}@example.com` } });
    }
  };

  const names = async (): Promise<string[]> =>
    (await db.client.user.findMany({ orderBy: { id: 'asc' } })).map((row: any) => row.name);

  beforeAll(async () => {
    db = await createTestDb(false);
  });

  afterAll(async () => {
    await clearAll();
    await db.cleanup();
  });

  beforeEach(async () => {
    resetPrismaConfiguration();
    ModelUtils.clearAllCaches();
    clearUpsertMetadataCache();
    clearDatabaseProviderCache();
    configurePrisma(db.client);
    bind(User, db.client.user);
    bind(Job, db.client.job);
    bind(Token, db.client.token);
    bind(Subject, db.client.subject);
    await clearAll();
  });

  it('writes Date values with updateManyById so that Prisma filters find them', async () => {
    if (skip()) return;
    const job = await db.client.job.create({ data: { type: 't' } });

    expect(await Job.updateManyById([{ id: job.id, scheduledFor: date }])).toBe(1);

    expect(await db.client.job.count({ where: { scheduledFor: date } })).toBe(1);
  });

  it('updates rows with string ids', async () => {
    if (skip()) return;
    const id = "0b9c1f6e-7d1a-4c55-9d0e-2f6d9a1b3c4d";
    const other = "it's";
    await db.client.token.createMany({ data: [{ id, label: 'a' }, { id: other, label: 'b' }] });

    expect(await Token.updateManyById([{ id, label: 'c' }, { id: other, label: 'd' }])).toBe(2);

    expect((await db.client.token.findUnique({ where: { id } })).label).toBe('c');
    expect((await db.client.token.findUnique({ where: { id: other } })).label).toBe('d');
  });

  it('writes upsertMany dates and timestamps as Prisma does', async () => {
    if (skip()) return;
    const started = new Date(Date.now() - 1000);

    await Token.upsertMany([{ id: 'x', label: 'a', expiresAt: date }]);
    expect(await db.client.token.count({ where: { expiresAt: date } })).toBe(1);

    await User.upsertMany([{ email: 'a@example.com', name: 'a' }]);
    await User.upsertMany([{ email: 'a@example.com', name: 'b' }]);
    if (db.provider === 'sqlite') {
      expect(await db.client.user.count({ where: { createdAt: { gte: started }, updatedAt: { gte: started } } })).toBe(1);
    }
  });

  it('filters by an empty string, 0 and false instead of dropping them', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b']);

    expect(await User.deleteByFilter({ name: '' })).toBe(0);
    expect(await User.deleteByFilter({ age: 0 })).toBe(0);
    expect(await User.deleteByFilter({ isActive: false })).toBe(0);
    expect(await names()).toEqual(['a', 'b']);
  });

  it('throws when a filter value is undefined or would be dropped', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b']);

    for (const filter of [{ name: undefined }, { name: 'a', age: undefined }, { posts: {} }, { posts: { title: undefined } }]) {
      await expect(User.deleteByFilter(filter)).rejects.toThrow(/filter/i);
    }

    expect(await names()).toEqual(['a', 'b']);
  });

  it('keeps matching every row with an empty filter', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b']);

    expect(await User.deleteByFilter({})).toBe(2);
  });

  it('links explicit many-to-many relations inside the active transaction', async () => {
    if (skip()) return;
    const area = await db.client.area.create({ data: { name: 'area' } });

    await expect(
      runTransaction(async () => {
        await Subject.createMany([{ name: 'first', areas: [{ id: area.id }] }]);
        expect(await (await import('../../src/core/transaction-context')).getActiveTransaction()!.areasOnSubjects.count()).toBe(1);
        await Subject.upsertMany([{ name: 'second', areas: [{ id: area.id }] }]);
        throw new Error('rollback');
      })
    ).rejects.toThrow('rollback');

    expect(await db.client.subject.count()).toBe(0);
  });

  it('runs raw writes and links on an explicit tx', async () => {
    if (skip()) return;
    const area = await db.client.area.create({ data: { name: 'area' } });
    const user = await db.client.user.create({ data: { name: 'a', email: 'a@example.com' } });
    let linked = 0;

    await expect(
      db.client.$transaction(async (tx: any) => {
        await Subject.upsertMany([{ name: 's', areas: [{ id: area.id }] }], { tx });
        await User.updateManyById([{ id: user.id, name: 'changed' }], { tx });
        linked = await tx.areasOnSubjects.count();
        throw new Error('rollback');
      })
    ).rejects.toThrow('rollback');

    expect(linked).toBe(1);
    expect(await db.client.subject.count()).toBe(0);
    expect(await names()).toEqual(['a']);
  });

  it('rethrows a failed createMany inside a transaction', async () => {
    if (skip()) return;
    await seedUsers(['a']);

    await expect(
      runTransaction(async () => {
        await User.createMany([{ name: 'b', email: 'b@example.com' }]);
        await User.createMany([{ email: 'c@example.com' }]);
      })
    ).rejects.toThrow();
    await expect(
      db.client.$transaction(async (tx: any) => {
        await User.createMany([{ email: 'd@example.com' }], { tx });
      })
    ).rejects.toThrow();

    expect(await names()).toEqual(['a']);
  });

  it('keeps the valid rows of a createMany batch with a collision', async () => {
    if (skip()) return;
    await seedUsers(['a']);
    const items = [
      { name: 'b', email: 'b@example.com' },
      { name: 'duplicate', email: 'a@example.com' },
      { name: 'c', email: 'c@example.com' },
    ];

    expect(await User.createMany(items)).toBe(2);
    expect(await names()).toEqual(['a', 'b', 'c']);
  });

  it('creates rows without a unique value when not using raw queries', async () => {
    if (skip()) return;

    const result = await Job.upsertMany([{ type: 'a' }, { type: 'b' }], { useRawQuery: false });

    expect(result.counts).toEqual({ created: 2, updated: 0, unchanged: 0, total: 2 });
    expect(await db.client.job.count()).toBe(2);
  });

  it('only treats real join models as explicit many-to-many', () => {
    if (skip()) return;

    expect(ModelUtils.detectRelationType('User', 'comments')).toBe('implicit');
    expect(ModelUtils.detectRelationType('Subject', 'areas')).toBe('explicit');
    expect(ModelUtils.detectRelationType('Area', 'subjects')).toBe('explicit');
  });
  it('rethrows a failed updateManyById batch inside a transaction', async () => {
    if (skip()) return;
    await seedUsers(['a']);
    const [user] = await db.client.user.findMany();

    await expect(
      runTransaction(async () => {
        await User.createMany([{ name: 'b', email: 'b@example.com' }]);
        await User.updateManyById([{ id: user.id, name: null }]);
      })
    ).rejects.toThrow();
    expect(await names()).toEqual(['a']);

    await expect(User.updateManyById([{ id: user.id, name: null }])).resolves.toBe(0);
  });

  it('rethrows a partially failed raw upsertMany inside a transaction', async () => {
    if (skip()) return;
    const items = [
      { email: 'x@example.com', name: 'x' },
      { email: 'y@example.com', name: 'y', isActive: null },
    ];

    await expect(
      db.client.$transaction(async (tx: any) => {
        await User.upsertMany(items, { tx });
      })
    ).rejects.toThrow();
    expect(await names()).toEqual([]);

    await User.upsertMany(items);
    expect(await names()).toEqual(['x']);
  });

  it('rethrows failed many-to-many links inside a transaction', async () => {
    if (skip()) return;
    const missing = 999999;

    for (const write of [
      () => Subject.createMany([{ name: 's', areas: [{ id: missing }] }]),
      () => Subject.upsertMany([{ name: 's', areas: [{ id: missing }] }]),
      () => User.createMany([{ name: 'a', email: 'a@example.com', posts: [{ id: missing }] }]),
    ]) {
      await expect(runTransaction(async () => { await write(); })).rejects.toThrow();
    }
    expect(await db.client.subject.count()).toBe(0);
    expect(await names()).toEqual([]);

    await expect(Subject.createMany([{ name: 's', areas: [{ id: missing }] }])).resolves.toBe(1);
  });

  it('keeps already linked rows when linking again inside a transaction', async () => {
    if (skip()) return;
    const area = await (db.client as any).area.create({ data: { name: 'x' } });
    const write = () => Subject.upsertMany([{ name: 's', areas: [{ id: area.id }, { id: area.id }] }]);

    await runTransaction(async () => { await write(); });
    await runTransaction(async () => { await write(); });

    expect(await (db.client as any).areasOnSubjects.count()).toBe(1);
  });

  const remove = (search: unknown, filter: Record<string, unknown> = {}) =>
    User.deleteByFilter(filter, { search } as any);

  it('applies empty string, 0 and false search values when deleting', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b']);

    for (const search of [
      { stringSearch: [{ keys: ['name'], value: '' }] },
      { stringSearch: [{ keys: ['posts.title'], value: '' }] },
      { rangeSearch: [{ keys: ['age'], min: 0, max: 0 }] },
      { listSearch: [{ keys: ['name'], values: [''] }] },
      { listSearch: [{ keys: ['isActive'], values: [false] }] },
    ]) {
      expect(await remove(search)).toBe(0);
    }

    expect(await names()).toEqual(['a', 'b']);
  });

  it('never replaces one condition with another when deleting', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b']);
    const named = (value: string, grouping?: 'or') => ({ keys: ['name'], value, grouping });

    expect(await remove({ stringSearch: [named('b')] }, { name: 'a' })).toBe(0);
    expect(await remove({ stringSearch: [named('b', 'or')] }, { name: 'a' })).toBe(0);
    expect(await remove({ stringSearch: [named('a'), named('b')] })).toBe(0);
    expect(await remove({ stringSearch: [named('a'), named('b', 'or')] })).toBe(0);
    expect(await names()).toEqual(['a', 'b']);

    expect(await remove({ stringSearch: [named('a', 'or'), named('b', 'or')] })).toBe(2);
  });

  it('throws when a search condition would be dropped from a delete', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b']);

    for (const search of [
      null,
      {},
      { grouping: 'and' },
      { stringSearch: [] },
      { listSearch: undefined },
      { listSerach: [{ keys: ['name'], values: ['a'] }] },
      { stringSearch: [{ value: 'a' }] },
      { stringSearch: [{ keys: [], value: 'a' }] },
      { stringSearch: [{ keys: ['name'], value: undefined }] },
      { stringSearch: [{ keys: ['name'], value: null }] },
      { stringSearch: [{ keys: ['posts.title'], value: undefined }] },
      { rangeSearch: [{ keys: ['age'] }] },
      { rangeSearch: [{ keys: ['age'], min: 0, max: undefined }] },
      { listSearch: [{ keys: ['name'], values: [] }] },
      { listSearch: [{ keys: ['name'], values: ['a', undefined] }] },
      { stringSearch: [{ keys: ['name'], value: 'a' }], listSearch: [{ keys: ['name'], values: [] }] },
    ]) {
      await expect(remove(search)).rejects.toThrow(/search/i);
    }

    expect(await names()).toEqual(['a', 'b']);
  });

  it('keeps pruning search conditions when reading', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b']);

    expect(await User.findByFilter({}, { search: { stringSearch: [{ keys: ['name'], value: '' }] } })).toHaveLength(2);
    expect(await remove({ stringSearch: [{ keys: ['name'], value: 'a' }] })).toBe(1);
  });

  const many = (size: number, prefix: string): string[] => Array.from({ length: size }, (_, i) => `${prefix}${i}`);

  it('combines oversized NOT_IN chunks and paginates the result', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b', 'c', 'd', 'e']);
    const excluded = [...many(10000, 'x'), 'b', ...many(10000, 'y'), 'd'];
    const search = { listSearch: [{ keys: ['name'], values: excluded, mode: 'NOT_IN' as const }] };

    const all = (await User.findByFilter({}, { search, orderBy: { name: 'asc' } })) as any[];
    expect(all.map(row => row.name)).toEqual(['a', 'c', 'e']);

    const page = (await User.findByFilter(
      {},
      { search, orderBy: { name: 'desc' }, pagination: { page: 2, pageSize: 2, skip: 2, take: 2 } }
    )) as any;
    expect(page.total).toBe(3);
    expect(page.data.map((row: any) => row.name)).toEqual(['a']);
  });

  it('paginates oversized IN chunks', async () => {
    if (skip()) return;
    await seedUsers(['a', 'b', 'c']);
    const wanted = ['c', ...many(10000, 'x'), 'a', ...many(10000, 'y'), 'b'];

    const page = (await User.findByFilter(
      {},
      {
        search: { listSearch: [{ keys: ['name'], values: wanted }] },
        orderBy: { name: 'asc' },
        pagination: { page: 1, pageSize: 2, skip: 0, take: 2 },
      }
    )) as any;

    expect(page.total).toBe(3);
    expect(page.data.map((row: any) => row.name)).toEqual(['a', 'b']);
  });

  it('rejects an oversized NOT_IN that cannot be split', async () => {
    if (skip()) return;
    const values = many(10001, 'x');

    for (const list of [
      { keys: ['name', 'email'], values, mode: 'NOT_IN' as const, grouping: 'or' as const },
      { keys: ['posts.title'], values, mode: 'NOT_IN' as const },
    ]) {
      await expect(User.findByFilter({}, { search: { listSearch: [list] } })).rejects.toThrow(/10000/);
    }
  });

});
