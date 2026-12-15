import { describe, expect, it } from 'vitest';
import { cleanEntitySpawn, cleanEntityState } from './entities.js';

describe('共享创造物协议', () => {
  it('生成受限且归属于玩家的坦克', () => {
    const entity = cleanEntitySpawn({ id: 'abc123-tank-1', kind: 'tank', p: [1, 0, 2], hp: 600 }, 'abc123');
    expect(entity).toMatchObject({ owner: 'abc123', kind: 'tank', hp: 600, maxHp: 600 });
  });

  it('拒绝伪造其他玩家的物体', () => {
    expect(cleanEntitySpawn({ id: 'other-tank-1', kind: 'tank' }, 'abc123')).toBeNull();
    expect(cleanEntityState({ id: 'other-tank-1', p: [0, 0, 0] }, 'abc123')).toBeNull();
  });

  it('限制自定义物体尺寸和伤害', () => {
    const entity = cleanEntitySpawn({ id: 'abc123-custom-1', kind: 'custom', size: [999, 1, 1], damage: 1e9 }, 'abc123');
    expect(entity?.size).toEqual([20, 1, 1]);
    expect(entity?.damage).toBe(9999);
  });
});
