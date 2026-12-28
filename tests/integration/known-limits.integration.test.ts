/**
 * Behaviour on large negated lists, skipped duplicates, empty patterns and `update`
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, jest } from '@jest/globals';
import BaseEntity from '../../src/core/base-entity';
import ModelUtils from '../../src/core/model-utils';
import { Property } from '../../src/core/decorators/property.decorator';
import { configurePrisma, resetPrismaConfiguration } from '../../src/core/config';
import { clearDatabaseProviderCache } from '../../src/core/utils/database-utils';
import { runTransaction } from '../../src/core/transaction-context';
import { createTestDb, type TestDbInstance } from '../helpers/test-db';

let db: TestDbInstance;

class User extends BaseEntity<any> {
  static override readonly model: any;

  @Property() declare name: string;
  @Property() declare email: string;
  @Property() declare updatedAt: Date;
  @Property() declare posts: Array<{ id: number | string }>;
}

class Post extends BaseEntity<any> {
  static override readonly model: any;
}

class Subject extends BaseEntity<any> {
  static override readonly model: any;
}

const missingId = (): number | string => (db.provider === 'mongodb' ? '0123456789abcdef01234567' : 999999);

const createUser = async (name: string): Promise<any> =>
  db.client.user.create({ data: { name, email: `${name}@example.com` } });

const pause = async (): Promise<void> => new Promise(resolve => setTimeout(resolve, 20));

beforeAll(async () => {
  db = await createTestDb(false);
  resetPrismaConfiguration();
  ModelUtils.clearAllCaches();
  clearDatabaseProviderCache();
  configurePrisma(db.client);
  (User as any).model = db.client.user;
  (Post as any).model = db.client.post;
  (Subject as any).model = db.client.subject;
}, 60000);

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await db.clear();
  if (db.client.subject) {
    await db.client.areasOnSubjects.deleteMany({});
    await db.client.subject.deleteMany({});
    await db.client.area.deleteMany({});
  }
});

afterAll(async () => {
  await db.cleanup();
  resetPrismaConfiguration();
});

describe('createMany with colliding records', () => {
  it('leaves them out inside a transaction', async () => {
    await createUser('stored');

    const created = await runTransaction(tx => User.createMany(
      [{ name: 'stored', email: 'stored@example.com' }, { name: 'new', email: 'new@example.com' }],
      { skipDuplicates: true, tx }
    ));

    expect(created).toBe(1);
    expect(await db.client.user.count()).toBe(2);
  });

  it('does not hide a missing foreign key inside a transaction', async () => {
    if (db.provider === 'mongodb') return;
    const author = await createUser('author');

    await expect(runTransaction(tx => Post.createMany(
      [{ title: 'orphan', authorId: missingId() }, { title: 'kept', authorId: author.id }],
      { skipDuplicates: true, tx }
    ))).rejects.toThrow();

    expect(await db.client.post.count()).toBe(0);
  });

  it('reports a missing foreign key outside a transaction', async () => {
    if (db.provider === 'mongodb') return;
    const author = await createUser('author');

    await Post.createMany(
      [{ title: 'orphan', authorId: missingId() }, { title: 'kept', authorId: author.id }],
      { skipDuplicates: true }
    );

    expect(console.error).toHaveBeenCalled();
  });
});

describe('Links of a join model', () => {
  it('loses no valid link to the stored ones', async () => {
    if (!db.client.subject) return;
    const area = await db.client.area.create({ data: { name: 'area' } });

    await Subject.createMany([{ name: 'subject', areas: [{ id: missingId() }, { id: area.id }] }]);
    expect(await db.client.areasOnSubjects.count()).toBe(db.provider === 'postgresql' ? 0 : 1);
    expect(console.error).toHaveBeenCalled();

    const other = await db.client.area.create({ data: { name: 'other' } });
    const subject = await db.client.subject.findFirst();
    await new Subject({ id: subject.id, areas: [{ id: area.id }, { id: other.id }] }).update({ handleRelations: true });
    expect(await db.client.areasOnSubjects.count()).toBe(2);
  });
});

describe('Long negated lists', () => {
  it('reads them beyond the parameter limit of the database', async () => {
    await createUser('kept');
    await createUser('left-out');
    const notIn = [...Array.from({ length: 1500 }, (_, index) => `absent-${index}`), 'left-out'];

    const plain = (await User.findByFilter({}, { search: { field: 'name', notIn } })) as any[];
    const negated = (await User.findByFilter({}, { search: { not: { field: 'name', notIn } } })) as any[];

    expect(plain.map(user => user.name)).toEqual(['kept']);
    expect(negated.map(user => user.name)).toEqual(['left-out']);
  });
});

describe('Empty text patterns', () => {
  it.each(['like', 'startsWith', 'endsWith'])('are rejected in writes with %s', async operator => {
    await createUser('kept');
    const options = { search: { field: 'name', [operator]: '' } as any };

    await expect(User.deleteByFilter({}, options)).rejects.toThrow(`an empty "${operator}" matches every value`);
    await expect(User.updateByFilter({}, { name: 'changed' }, options)).rejects.toThrow('matches every value');
    expect(await db.client.user.count({ where: { name: 'kept' } })).toBe(1);
  });

  it('are still ignored in reads', async () => {
    await createUser('kept');

    expect(await User.findByFilter({}, { search: { field: 'name', like: '' } })).toHaveLength(1);
  });
});

describe('@updatedAt', () => {
  it('moves when an instance carries the stored value', async () => {
    const stored = await createUser('stale');
    await pause();

    const user = new User({ ...stored, name: 'changed' });
    const first = await user.update();
    expect(first.updatedAt.getTime()).toBeGreaterThan(stored.updatedAt.getTime());

    await pause();
    user.name = 'again';
    const second = await user.update();
    expect(second.updatedAt.getTime()).toBeGreaterThan(first.updatedAt.getTime());
  });

  it('keeps a value that differs from the stored one', async () => {
    const stored = await createUser('explicit');
    const updatedAt = new Date('2020-01-02T03:04:05.000Z');

    const record = await new User({ id: stored.id, updatedAt }).update();

    expect(record.updatedAt).toEqual(updatedAt);
  });

  it('is set by updateManyById', async () => {
    const stored = await createUser('batch');
    await pause();

    await User.updateManyById([{ id: stored.id, name: 'changed' }]);

    const record = await db.client.user.findFirst({ where: { id: stored.id } });
    expect(record.updatedAt.getTime()).toBeGreaterThan(stored.updatedAt.getTime());
  });
});

describe('List relations', () => {
  const createPost = async (): Promise<{ post: any; user: any }> => {
    const author = await createUser('author');
    const user = await createUser('reader');
    const post = await db.client.post.create({ data: { title: 'post', authorId: author.id } });
    return { post, user };
  };

  const authorOf = async (id: number | string): Promise<unknown> =>
    (await db.client.post.findFirst({ where: { id } })).authorId;

  it('are ignored by update unless asked for', async () => {
    const { post, user } = await createPost();

    await new User({ id: user.id, posts: [{ id: post.id }] }).update();

    expect(await authorOf(post.id)).not.toBe(user.id);
  });

  it('are linked by update with handleRelations', async () => {
    const { post, user } = await createPost();

    await new User({ id: user.id, posts: [{ id: post.id }] }).update({ handleRelations: true });

    expect(await authorOf(post.id)).toBe(user.id);
  });

  it('are linked by update inside a transaction', async () => {
    const { post, user } = await createPost();

    await runTransaction(tx => new User({ id: user.id, posts: [{ id: post.id }] })
      .update({ handleRelations: true, tx }));

    expect(await authorOf(post.id)).toBe(user.id);
  });

  it('are linked by upsertMany', async () => {
    const { post, user } = await createPost();

    await User.upsertMany([{ email: user.email, name: 'renamed', posts: [{ id: post.id }] }]);

    expect(await authorOf(post.id)).toBe(user.id);
  });
});
