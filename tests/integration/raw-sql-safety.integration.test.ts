/**
 * Escaping of identifiers and values, and validation of field names, in raw SQL operations
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import BaseEntity from '../../src/core/base-entity';
import BaseEntityHelpers from '../../src/core/base-entity-helpers';
import SearchResolver from '../../src/core/search-resolver';
import ModelUtils from '../../src/core/model-utils';
import { buildSQLServerUpsert, getUpsertMetadata, clearUpsertMetadataCache, type UpsertMetadata } from '../../src/core/upsert-utils';
import { clearDatabaseProviderCache, getDatabaseProvider, quoteIdentifier } from '../../src/core/utils/database-utils';
import { configurePrisma, resetPrismaConfiguration } from '../../src/core/config';
import { createTestDb, type TestDbInstance } from '../helpers/test-db';

let db: TestDbInstance;

class User extends BaseEntity<any> {
  static override readonly model: any;
}

class Job extends BaseEntity<any> {
  static override readonly model: any;
}

const clientOf = (provider: string, models: Record<string, unknown> = {}): any => ({
  _engineConfig: { datasources: [{ activeProvider: provider }] },
  _runtimeDataModel: { models },
});

const useProvider = (provider: string): any => {
  const client = clientOf(provider);
  resetPrismaConfiguration();
  ModelUtils.clearAllCaches();
  configurePrisma(client);
  clearDatabaseProviderCache();
  return client;
};

describe('Raw SQL escaping', () => {
  it('doubles the quote character inside identifiers', () => {
    expect(quoteIdentifier('a"b', useProvider('postgresql'))).toBe('"a""b"');
    expect(quoteIdentifier('a`b', useProvider('mysql'))).toBe('`a``b`');
    expect(quoteIdentifier('a"b', useProvider('sqlite'))).toBe('"a""b"');
  });

  it('escapes closing brackets in SQL Server identifiers', () => {
    const prisma = useProvider('sqlserver');
    const column = { prismaName: 'a', dbName: 'a]b', type: 'String', isId: false, hasDefault: false, isUpdatedAt: false, isRequired: true };
    const meta: UpsertMetadata = {
      tableName: 't]u',
      allColumns: [column],
      uniqueConflictColumns: [column],
      updatableColumns: [],
      comparableColumns: [],
      jsonFields: new Set(),
    };

    const sql = buildSQLServerUpsert(meta, [{ a: 'x' }], prisma);

    expect(sql).toContain('[t]]u]');
    expect(sql).toContain('[a]]b]');
    expect(sql).not.toContain('[a]b]');
  });

  it('doubles backslashes only in MySQL', () => {
    for (const provider of ['postgresql', 'sqlite', 'sqlserver']) {
      const prisma = useProvider(provider);
      const prefix = provider === 'sqlserver' ? 'N' : '';
      expect(BaseEntityHelpers.escapeValue("a\\'b", prisma)).toBe(`${prefix}'a\\''b'`);
      expect(BaseEntityHelpers.escapeValue({ k: 'a\\b' }, prisma, true)).toBe(`${prefix}'{"k":"a\\\\b"}'`);
    }

    const mysql = useProvider('mysql');
    expect(BaseEntityHelpers.escapeValue("a\\'b", mysql)).toBe("'a\\\\''b'");
  });

  it('escapes array elements that are not strings', () => {
    const element = { toString: () => "x'); DROP TABLE t; --" };

    expect(BaseEntityHelpers.escapeValue([element], useProvider('postgresql'))).toBe("ARRAY['{}']");
    expect(BaseEntityHelpers.escapeValue([element], useProvider('sqlite'))).toBe("'{}'");
    expect(BaseEntityHelpers.escapeValue([{ k: "o'k" }], useProvider('mysql'))).toBe(`'{"k":"o''k"}'`);
  });

  it('never emits a non-finite number as a name', () => {
    const prisma = useProvider('postgresql');
    expect(BaseEntityHelpers.escapeValue(Infinity, prisma)).toBe('NULL');
    expect(BaseEntityHelpers.escapeValue(-Infinity, prisma)).toBe('NULL');
    expect(BaseEntityHelpers.escapeValue([Infinity], prisma)).toBe('ARRAY[NULL]');
  });

  it('quotes MySQL JSON path segments that are not plain names', () => {
    useProvider('mysql');
    const model = { fields: [{ name: 'meta', kind: 'scalar', type: 'Json' }] };

    expect(SearchResolver.resolve({ field: 'meta.a*.b"c.0', equals: 1 }, model)).toEqual({
      meta: { path: '$."a*"."b\\"c"[0]', equals: 1 },
    });
  });

  it('rejects a unique constraint naming a field the model does not have', () => {
    resetPrismaConfiguration();
    ModelUtils.clearAllCaches();
    clearUpsertMetadataCache();
    const model = {
      name: 'Broken',
      fields: [{ name: 'id', kind: 'scalar', type: 'Int', isId: true }],
      uniqueIndexes: [{ fields: ['ghost'] }],
    };
    configurePrisma(clientOf('sqlite', { Broken: model }));

    expect(() => getUpsertMetadata('Broken', model as any)).toThrow(/ghost.*Broken|Broken.*ghost/);
    ModelUtils.clearAllCaches();
    clearUpsertMetadataCache();
  });

  it('reads the provider from the client itself', () => {
    const url = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(getDatabaseProvider({ _activeProvider: 'postgresql' } as any)).toBe('postgresql');
      expect(getDatabaseProvider({ _engineConfig: { activeProvider: 'mysql' } } as any)).toBe('mysql');
    } finally {
      process.env.DATABASE_URL = url;
    }
  });
});

describe('Raw batch operations', () => {
  const tricky = 'C:\\new\\ \'quoted\' "double" `tick` \\';
  const skip = () => db.provider === 'mongodb';

  beforeAll(async () => {
    db = await createTestDb(false);
  });

  afterAll(async () => {
    await db.cleanup();
  });

  beforeEach(async () => {
    resetPrismaConfiguration();
    ModelUtils.clearAllCaches();
    clearUpsertMetadataCache();
    clearDatabaseProviderCache();
    configurePrisma(db.client);
    Object.defineProperty(User, 'model', { value: db.client.user, writable: true, configurable: true });
    Object.defineProperty(Job, 'model', { value: db.client.job, writable: true, configurable: true });
    await db.clear();
  });

  it('round-trips quotes and backslashes through updateManyById and upsertMany', async () => {
    if (skip()) return;
    const user = await db.client.user.create({ data: { name: 'a', email: 'a@example.com' } });

    await User.updateManyById([{ id: user.id, name: tricky }]);
    await User.upsertMany([{ email: 'b@example.com', name: tricky }]);

    const names = (await db.client.user.findMany()).map((row: any) => row.name);
    expect(names).toEqual([tricky, tricky]);
  });

  it('rejects unknown fields in updateManyById before writing anything', async () => {
    if (skip()) return;
    const user = await db.client.user.create({ data: { name: 'a', email: 'a@example.com' } });

    await expect(
      User.updateManyById([{ id: user.id, name: 'changed' }, { id: user.id, 'age" = 1, "name': 'x' }])
    ).rejects.toThrow(/Unknown field .*User/);

    expect((await db.client.user.findUnique({ where: { id: user.id } })).name).toBe('a');
  });

  it('keeps ignoring relations in updateManyById', async () => {
    if (skip()) return;
    const user = await db.client.user.create({ data: { name: 'a', email: 'a@example.com' } });

    await expect(
      User.updateManyById([{ id: user.id, name: 'b', posts: [{ title: 'no id' }], _count: { posts: 0 } }])
    ).resolves.toBe(1);
  });

  it('rejects unknown fields in buildUpdateQuery', () => {
    if (skip()) return;
    const modelInfo = ModelUtils.getModelInformationCached('User');

    expect(() => BaseEntityHelpers.buildUpdateQuery([{ id: 1, nope: 1 }], 'User', modelInfo)).toThrow(/nope.*User/);
  });

  it('rejects unknown fields in upsertMany before writing anything', async () => {
    if (skip()) return;

    await expect(
      User.upsertMany([
        { email: 'a@example.com', name: 'a' },
        { email: 'b@example.com', name: 'b', nope: 'x' },
      ])
    ).rejects.toThrow(/nope.*User/);

    expect(await db.client.user.count()).toBe(0);
  });

  it('keeps ignoring relations in upsertMany', async () => {
    if (skip()) return;

    const result = await User.upsertMany(
      [{ email: 'a@example.com', name: 'a', posts: [{ id: 999 }] }],
      { handleRelations: false }
    );

    expect(result.counts.created).toBe(1);
  });
});
