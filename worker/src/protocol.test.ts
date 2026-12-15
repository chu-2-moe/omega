import { describe, expect, it } from 'vitest';
import { cleanAiCommand, cleanPlayerAction, cleanPlayerState, normalizeRoomCode } from './protocol.js';

describe('联机协议', () => {
  it('规范化房间号并拒绝非法代码', () => {
    expect(normalizeRoomCode(' ab12cd ')).toBe('AB12CD');
    expect(normalizeRoomCode('bad')).toBeNull();
    expect(normalizeRoomCode('../room')).toBeNull();
  });

  it('清洗玩家状态与动作', () => {
    expect(cleanPlayerState({ p: [1, 2, 3], hp: 80, weapon: 'shotgun', anim: 'firing' })).toMatchObject({
      p: [1, 2, 3], hp: 80, weapon: 'shotgun', anim: 'firing',
    });
    expect(cleanPlayerAction({ kind: 'shoot', p: [0, 1, 0], d: [0, 0, -2] })?.d).toEqual([0, 0, -1]);
    expect(cleanPlayerAction({ kind: 'script' })).toBeNull();
  });

  it('允许自由命令，但限制长度与空内容', () => {
    expect(cleanAiCommand(' GOD on ')).toBe('GOD on');
    expect(cleanAiCommand('js player.health = 100')).toBe('js player.health = 100');
    expect(cleanAiCommand('')).toBeNull();
    expect(cleanAiCommand('x'.repeat(513))).toBeNull();
  });
});
