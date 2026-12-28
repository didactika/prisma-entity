import { describe, it, expect, jest } from '@jest/globals';
import BaseEntity from '../src/core/base-entity';
import { Property } from '../src/core/decorators/property.decorator';

class Declared extends BaseEntity<any> {
  static override readonly model: any;

  @Property() declare name: string;
}

class Shadowed extends BaseEntity<any> {
  static override readonly model: any;

  @Property() declare name: string;

  constructor(data?: any) {
    super(data);
    Object.defineProperty(this, 'name', { value: undefined, writable: true, enumerable: true, configurable: true });
  }
}

describe('Class fields that hide @Property()', () => {
  it('warns once for the class', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    new Declared({ name: 'a' }).toObject();
    expect(warn).not.toHaveBeenCalled();

    new Shadowed({ name: 'a' }).toObject();
    new Shadowed({ name: 'b' }).toJson();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Class "Shadowed"'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('declare'));
    warn.mockRestore();
  });
});
