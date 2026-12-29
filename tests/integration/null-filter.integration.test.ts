/**
 * Integration tests for null filter behavior in findByFilter, countByFilter and deleteByFilter
 *
 * Verifies that passing `null` as a filter value generates an IS NULL condition
 * instead of being silently ignored.
 *
 * Applies to all supported databases (SQLite, MySQL, PostgreSQL, MongoDB).
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import BaseEntity from '../../src/core/base-entity';
import { Property } from '../../src/core/decorators/property.decorator';
import { configurePrisma, resetPrismaConfiguration } from '../../src/core/config';
import { createTestDb } from '../helpers/test-db';
import type { PrismaClient } from '@prisma/client';

interface IUser {
    id?: number | string;
    name: string;
    email: string;
    age?: number | null;
    isActive?: boolean;
}

class User extends BaseEntity<IUser> implements IUser {
    static override readonly model: PrismaClient['user'];

    public declare readonly id?: IUser['id'];

    @Property() declare name: IUser['name'];
    @Property() declare email: IUser['email'];
    @Property() declare age: IUser['age'];
    @Property() declare isActive: IUser['isActive'];

    constructor(data?: Partial<IUser>) {
        super(data);
    }
}

describe('Null Filter - Integration Tests', () => {
    let db: Awaited<ReturnType<typeof createTestDb>>;
    let prisma: PrismaClient;

    beforeAll(async () => {
        db = await createTestDb();
        prisma = db.client;
        (User as any).model = prisma.user;
        configurePrisma(prisma);
        await db.clear();
    });

    afterAll(async () => {
        await db.cleanup();
        resetPrismaConfiguration();
    });

    beforeEach(async () => {
        await db.clear();

        // Seed: 2 users with age, 2 without age (null)
        await prisma.user.createMany({
            data: [
                { name: 'Alice', email: 'alice@null-filter.com', age: 30,   isActive: true  },
                { name: 'Bob',   email: 'bob@null-filter.com',   age: 25,   isActive: true  },
                { name: 'Carol', email: 'carol@null-filter.com', age: null, isActive: false },
                { name: 'Dave',  email: 'dave@null-filter.com',  age: null, isActive: false },
            ],
        });
    });

    // -------------------------------------------------------------------------
    // countByFilter
    // -------------------------------------------------------------------------
    describe('countByFilter with null', () => {
        it('should count records where age IS NULL', async () => {
            const count = await User.countByFilter({ age: null });

            expect(count).toBe(2);
        });

        it('should count records where age IS NOT NULL when filtering by a value', async () => {
            const count = await User.countByFilter({ age: 30 });

            expect(count).toBe(1);
        });

        it('should count all records when filter is empty', async () => {
            const count = await User.countByFilter({});

            expect(count).toBe(4);
        });

        it('should combine null filter with another field', async () => {
            // age IS NULL AND isActive = false → Carol + Dave
            const count = await User.countByFilter({ age: null, isActive: false });

            expect(count).toBe(2);
        });
    });

    // -------------------------------------------------------------------------
    // findByFilter
    // -------------------------------------------------------------------------
    describe('findByFilter with null', () => {
        it('should find records where age IS NULL', async () => {
            const users = await User.findByFilter({ age: null }) as IUser[];

            expect(users).toHaveLength(2);
            const names = users.map(u => u.name).sort();
            expect(names).toEqual(['Carol', 'Dave']);
        });

        it('should return empty array when null filter combined with non-matching condition', async () => {
            // age IS NULL AND isActive = true → no records (null-age users are all inactive)
            const users = await User.findByFilter({ age: null, isActive: true }) as IUser[];

            expect(users).toHaveLength(0);
        });

        it('should combine null filter with another field', async () => {
            // age IS NULL AND isActive = false → Carol + Dave
            const users = await User.findByFilter({ age: null, isActive: false }) as IUser[];

            expect(users).toHaveLength(2);
            expect(users.every(u => u.age === null)).toBe(true);
        });
    });

    // -------------------------------------------------------------------------
    // deleteByFilter
    // -------------------------------------------------------------------------
    describe('deleteByFilter with null', () => {
        it('should delete records where age IS NULL', async () => {
            const deleted = await User.deleteByFilter({ age: null });

            expect(deleted).toBe(2);

            const remaining = await prisma.user.count();
            expect(remaining).toBe(2);
        });

        it('should not delete anything when no records match combined null filter', async () => {
            // age IS NULL AND isActive = true → no records match (null-age users are all inactive)
            const deleted = await User.deleteByFilter({ age: null, isActive: true });

            expect(deleted).toBe(0);

            const remaining = await prisma.user.count();
            expect(remaining).toBe(4);
        });
    });
});

/**
 * A record created without a value for an optional field. SQL stores `NULL`; MongoDB leaves the
 * field out of the document.
 */
describe('Null Filter - records created without the field', () => {
    let db: Awaited<ReturnType<typeof createTestDb>>;

    const names = async (filter: Partial<IUser>, search?: any): Promise<string[]> =>
        ((await User.findByFilter(filter, search ? { search } : undefined)) as IUser[]).map(user => user.name).sort();

    beforeAll(async () => {
        db = await createTestDb(false);
        (User as any).model = db.client.user;
        configurePrisma(db.client, { mongodb: { nullMatchesMissing: true } });
    });

    afterAll(async () => {
        await db.cleanup();
        resetPrismaConfiguration();
    });

    beforeEach(async () => {
        await db.clear();
        await db.client.user.create({ data: { name: 'omitted', email: 'omitted@null-filter.com' } });
        await db.client.user.create({ data: { name: 'null', email: 'null@null-filter.com', age: null } });
        await db.client.user.create({ data: { name: 'value', email: 'value@null-filter.com', age: 30 } });
    });

    it('matches them in filters and counts', async () => {
        expect(await names({ age: null })).toEqual(['null', 'omitted']);
        expect(await User.countByFilter({ age: null })).toBe(2);
    });

    it('matches them with equals, isNull and orNull', async () => {
        expect(await names({}, { field: 'age', equals: null })).toEqual(['null', 'omitted']);
        expect(await names({}, { field: 'age', isNull: true })).toEqual(['null', 'omitted']);
        expect(await names({}, { field: 'age', gte: 18, orNull: true })).toEqual(['null', 'omitted', 'value']);
        expect(await names({}, { field: 'age', equals: 30, orNull: true })).toEqual(['null', 'omitted', 'value']);
    });

    it('splits the records between a null condition and its negation', async () => {
        expect(await names({}, { not: { field: 'age', isNull: true } })).toEqual(['value']);
    });

    it('updates them by filter', async () => {
        expect(await User.updateByFilter({ age: null }, { age: 1 })).toBe(2);
        expect(await names({ age: 1 })).toEqual(['null', 'omitted']);
    });

    it('updates them by search', async () => {
        expect(await User.updateByFilter({}, { age: 1 }, { search: { field: 'age', isNull: true } })).toBe(2);
    });

    it('deletes them by filter', async () => {
        expect(await User.deleteByFilter({ age: null })).toBe(2);
        expect(await names({})).toEqual(['value']);
    });

    it('matches them behind a relation in a search', async () => {
        const author = await db.client.user.create({ data: { name: 'author', email: 'author@null-filter.com' } });
        await db.client.post.create({ data: { title: 'untitled', authorId: author.id } });

        expect(await names({}, { field: 'posts.content', isNull: true })).toEqual(['author']);
    });
});

describe('Null Filter - without mongodb.nullMatchesMissing', () => {
    let db: Awaited<ReturnType<typeof createTestDb>>;
    let matched: string[];

    const names = async (filter: Partial<IUser>, search?: any): Promise<string[]> =>
        ((await User.findByFilter(filter, search ? { search } : undefined)) as IUser[]).map(user => user.name).sort();

    beforeAll(async () => {
        db = await createTestDb(false);
        (User as any).model = db.client.user;
        resetPrismaConfiguration();
        configurePrisma(db.client);
        matched = db.provider === 'mongodb' ? ['null'] : ['null', 'omitted'];
    });

    afterAll(async () => {
        await db.cleanup();
        resetPrismaConfiguration();
    });

    beforeEach(async () => {
        await db.clear();
        await db.client.user.create({ data: { name: 'omitted', email: 'omitted@null-filter.com' } });
        await db.client.user.create({ data: { name: 'null', email: 'null@null-filter.com', age: null } });
        await db.client.user.create({ data: { name: 'value', email: 'value@null-filter.com', age: 30 } });
    });

    it('matches only stored nulls on MongoDB when reading', async () => {
        expect(await names({ age: null })).toEqual(matched);
        expect(await names({}, { field: 'age', isNull: true })).toEqual(matched);
        expect(await User.countByFilter({ age: null })).toBe(matched.length);
    });

    it('matches only stored nulls on MongoDB when updating', async () => {
        expect(await User.updateByFilter({ age: null }, { age: 1 })).toBe(matched.length);
        expect(await names({ age: 1 })).toEqual(matched);
    });

    it('matches only stored nulls on MongoDB when deleting', async () => {
        expect(await User.deleteByFilter({ age: null })).toBe(matched.length);
        expect(await db.client.user.count()).toBe(3 - matched.length);
    });
});

describe('Null Filter - null inside a nested object', () => {
    let db: Awaited<ReturnType<typeof createTestDb>>;

    beforeAll(async () => {
        db = await createTestDb(false);
        (User as any).model = db.client.user;
        configurePrisma(db.client);
    });

    afterAll(async () => {
        await db.cleanup();
        resetPrismaConfiguration();
    });

    beforeEach(async () => {
        await db.clear();
        const empty = await db.client.user.create({ data: { name: 'empty', email: 'empty@null-filter.com' } });
        const full = await db.client.user.create({ data: { name: 'full', email: 'full@null-filter.com' } });
        await db.client.post.create({ data: { title: 'a', content: null, authorId: empty.id } });
        await db.client.post.create({ data: { title: 'b', content: 'text', authorId: full.id } });
    });

    it('is applied by reads and counts', async () => {
        const users = (await User.findByFilter({ posts: { content: null } } as any)) as IUser[];

        expect(users.map(user => user.name)).toEqual(['empty']);
        expect(await User.countByFilter({ posts: { content: null } } as any)).toBe(1);
    });
});
