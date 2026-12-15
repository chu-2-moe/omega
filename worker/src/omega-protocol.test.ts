import { describe, expect, it } from 'vitest';
import {
  OMEGA_COLORS,
  OMEGA_EMOTE_IDS,
  OMEGA_MAX_NAME_CODE_POINTS,
  OMEGA_MAX_PLAYERS,
  cleanOmegaAttachment,
  cleanOmegaChar,
  cleanOmegaEmoteId,
  cleanOmegaEvent,
  cleanOmegaName,
  cleanOmegaRide,
  cleanOmegaStats,
  defaultOmegaStarName,
  emptyOmegaStats,
  normalizeOmegaCode,
  omegaCodeFromObjectName,
  omegaRoomObjectName,
  uniqueOmegaName,
} from './omega-protocol.js';

describe('OMEGA 联机协议纯函数', () => {
  it('常量与初始 stats：8 色、8 人、6 个预设 emote，等级从 Lv.1 起', () => {
    expect(OMEGA_MAX_PLAYERS).toBe(8);
    expect(OMEGA_MAX_NAME_CODE_POINTS).toBe(12);
    expect([...OMEGA_COLORS]).toEqual([
      '#8fffe0', '#ffd58a', '#ff8b6b', '#b79bff',
      '#ff8fc4', '#7ad4ff', '#ffe9b0', '#d6c2ff',
    ]);
    expect(new Set(OMEGA_COLORS).size).toBe(8);
    expect([...OMEGA_EMOTE_IDS]).toEqual(['go', 'nice', 'wait', 'boost', 'love', 'help']);
    expect(emptyOmegaStats()).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });
  });

  it('房间号归一化与 DO 对象名互转', () => {
    expect(normalizeOmegaCode(' ab12cd ')).toBe('AB12CD');
    expect(normalizeOmegaCode('ABCD')).toBe('ABCD');
    expect(normalizeOmegaCode('A1B2C3D4')).toBe('A1B2C3D4');
    expect(normalizeOmegaCode('abc')).toBeNull();
    expect(normalizeOmegaCode('ABCD12345')).toBeNull();
    expect(normalizeOmegaCode('AB-CD')).toBeNull();
    expect(normalizeOmegaCode('AB CD')).toBeNull();
    expect(normalizeOmegaCode('')).toBeNull();

    expect(omegaRoomObjectName('ABCD')).toBe('omega:ABCD');
    expect(omegaCodeFromObjectName('omega:abcd')).toBe('ABCD');
    expect(omegaCodeFromObjectName('ABCD')).toBe('ABCD');
    expect(omegaCodeFromObjectName('omega:bad')).toBeNull();
    expect(omegaCodeFromObjectName('')).toBeNull();
    expect(omegaCodeFromObjectName(undefined)).toBeNull();
  });

  it('名字清洗：去控制字符/零宽、trim、≤12 code points，空名返回 null', () => {
    expect(cleanOmegaName('  小\u0000明\u0007  ')).toBe('小明');
    expect(cleanOmegaName('星\u200b旅\uFEFF')).toBe('星旅');
    expect(cleanOmegaName('\u202e ABC \u2060')).toBe('ABC');
    expect(cleanOmegaName('   ')).toBeNull();
    expect(cleanOmegaName('')).toBeNull();
    expect(cleanOmegaName('\u0000\u0007')).toBeNull();
    expect(cleanOmegaName(123)).toBeNull();
    expect(cleanOmegaName(null)).toBeNull();

    const twelve = '一二三四五六七八九十甲乙';
    expect(Array.from(twelve)).toHaveLength(12);
    expect(cleanOmegaName(twelve)).toBe(twelve);
    // 14 个 CJK → 截断为 12 个 code points
    expect(cleanOmegaName('一二三四五六七八九十甲乙丙丁')).toBe(twelve);
    // 13 个 emoji（每个 2 UTF-16 code units）→ 12 个 code points
    expect(Array.from(cleanOmegaName('😀'.repeat(13)) ?? '')).toHaveLength(12);
    // 截断后若尾部是空格，再 trim 一次
    expect(cleanOmegaName('abcdefghijk  mn')).toBe('abcdefghijk');
  });

  it('默认星名 `星旅-XX` 由随机 id 派生且 ≤12 code points', () => {
    expect(defaultOmegaStarName('00000000')).toBe('星旅-00');
    expect(defaultOmegaStarName('ffffffff')).toBe('星旅-KF');
    expect(defaultOmegaStarName('a1b2c3d4')).toMatch(/^星旅-[0-9A-Z]{2}$/);
    expect(Array.from(defaultOmegaStarName('a1b2c3d4'))).toHaveLength(5);
    expect(Array.from(defaultOmegaStarName('a1b2c3d4')).length).toBeLessThanOrEqual(12);
    expect(defaultOmegaStarName('not-hex')).toMatch(/^星旅-[0-9A-Z]{2}$/);
  });

  it('名字去重（大小写不敏感、追加 2/3…、总长 ≤12）', () => {
    expect(uniqueOmegaName('小明', [])).toBe('小明');
    expect(uniqueOmegaName('小明', ['小明'])).toBe('小明2');
    expect(uniqueOmegaName('小明', ['小明', '小明2'])).toBe('小明3');
    expect(uniqueOmegaName('小明', ['小明', '小明2', '小明3'])).toBe('小明4');
    expect(uniqueOmegaName('Alice', ['alice'])).toBe('Alice2');
    expect(uniqueOmegaName('alice', ['Alice', 'alice2'])).toBe('alice3');

    const twelve = '一二三四五六七八九十甲乙';
    const deduped = uniqueOmegaName(twelve, [twelve]);
    expect(Array.from(deduped)).toHaveLength(12);
    expect(deduped).toBe('一二三四五六七八九十甲2');

    const ten = 'abcdefghij';
    const taken = [ten, ...Array.from({ length: 8 }, (_, index) => `${ten}${index + 2}`)];
    expect(uniqueOmegaName(ten, taken)).toBe('abcdefghij10');
    expect(Array.from(uniqueOmegaName(ten, taken))).toHaveLength(12);
  });

  it('char 角色 id：清洗为 [a-z0-9-]{1,16}，缺失/非法回退 tihu', () => {
    expect(cleanOmegaChar('tihu')).toBe('tihu');
    expect(cleanOmegaChar('deepseek')).toBe('deepseek');
    expect(cleanOmegaChar('minimax-m4')).toBe('minimax-m4');
    expect(cleanOmegaChar(' DeepSeek ')).toBe('deepseek');
    expect(cleanOmegaChar('  Qwen  ')).toBe('qwen');
    expect(cleanOmegaChar('a'.repeat(16))).toBe('a'.repeat(16));
    expect(cleanOmegaChar('a'.repeat(17))).toBe('tihu');
    expect(cleanOmegaChar('bad char')).toBe('tihu');
    expect(cleanOmegaChar('bad_char')).toBe('tihu');
    expect(cleanOmegaChar('tihu!')).toBe('tihu');
    expect(cleanOmegaChar('中文')).toBe('tihu');
    expect(cleanOmegaChar('')).toBe('tihu');
    expect(cleanOmegaChar('   ')).toBe('tihu');
    expect(cleanOmegaChar(42)).toBe('tihu');
    expect(cleanOmegaChar(null)).toBe('tihu');
    expect(cleanOmegaChar(undefined)).toBe('tihu');
  });

  it('ride 白名单 + 全部字段夹取，未知字段丢弃', () => {
    const clamped = cleanOmegaRide({
      t: 'ride',
      s: 99_999,
      lat: -99,
      speed: 999,
      lean: 9,
      boosting: true,
      score: 1e12,
      combo: 99,
      lap: 9_999,
      sector: 9,
      id: 'spoof',
      name: 'evil',
      extra: { nested: true },
    });
    expect(clamped).toEqual({
      s: 3_200,
      lat: -4,
      speed: 60,
      lean: 0.5,
      boosting: true,
      score: 9_999_999,
      combo: 8,
      lap: 999,
      sector: 3,
    });
    expect(Object.keys(clamped!).sort()).toEqual(
      ['boosting', 'combo', 'lap', 'lat', 'lean', 's', 'score', 'sector', 'speed'],
    );

    expect(cleanOmegaRide({
      s: -1,
      lat: -1e9,
      speed: -1,
      lean: -1e9,
      boosting: false,
      score: -5,
      combo: 0,
      lap: 0,
      sector: -2,
    })).toEqual({
      s: 0,
      lat: -4,
      speed: 0,
      lean: -0.5,
      boosting: false,
      score: 0,
      combo: 1,
      lap: 1,
      sector: 0,
    });

    // 小数保留（位置/速度/倾角），计分/圈/区/连击取整
    expect(cleanOmegaRide({
      s: 12.5,
      lat: -1.25,
      speed: 3.5,
      lean: 0.25,
      boosting: false,
      score: 99.9,
      combo: 3.9,
      lap: 2.9,
      sector: 1.9,
    })).toEqual({
      s: 12.5,
      lat: -1.25,
      speed: 3.5,
      lean: 0.25,
      boosting: false,
      score: 99,
      combo: 3,
      lap: 2,
      sector: 1,
    });
  });

  it('ride 缺失/畸形字段：位置必需，其余回落默认值；boosting 仅严格 true', () => {
    expect(cleanOmegaRide({ s: 10, lat: 2 })).toEqual({
      s: 10, lat: 2, speed: 0, lean: 0, boosting: false, score: 0, combo: 1, lap: 1, sector: 0,
    });

    expect(cleanOmegaRide({
      s: 10,
      lat: 2,
      speed: 'fast',
      lean: null,
      boosting: 'yes',
      score: '9',
      combo: null,
      lap: '2',
      sector: 9,
    })).toEqual({
      s: 10, lat: 2, speed: 0, lean: 0, boosting: false, score: 0, combo: 1, lap: 1, sector: 3,
    });

    expect(cleanOmegaRide({ s: 1, lat: 1, boosting: 1 })?.boosting).toBe(false);
    expect(cleanOmegaRide({ s: 1, lat: 1, boosting: 'true' })?.boosting).toBe(false);
    expect(cleanOmegaRide({ s: 1, lat: 1, boosting: true })?.boosting).toBe(true);

    expect(cleanOmegaRide(null)).toBeNull();
    expect(cleanOmegaRide([])).toBeNull();
    expect(cleanOmegaRide('ride')).toBeNull();
    expect(cleanOmegaRide({})).toBeNull();
    expect(cleanOmegaRide({ t: 'ride' })).toBeNull();
    expect(cleanOmegaRide({ s: 1 })).toBeNull();
    expect(cleanOmegaRide({ lat: 1 })).toBeNull();
    expect(cleanOmegaRide({ s: '1', lat: 1 })).toBeNull();
    expect(cleanOmegaRide({ s: 1, lat: '2' })).toBeNull();
    expect(cleanOmegaRide({ s: Number.NaN, lat: 1 })).toBeNull();
    expect(cleanOmegaRide({ s: Number.POSITIVE_INFINITY, lat: 1 })).toBeNull();
    expect(cleanOmegaRide({ s: 1, lat: Number.NEGATIVE_INFINITY })).toBeNull();
  });

  it('event：gate q 只认 2/1（其余 0），orb q 恒 0，未知 kind 忽略', () => {
    expect(cleanOmegaEvent({ kind: 'gate', q: 2 })).toEqual({ kind: 'gate', q: 2 });
    expect(cleanOmegaEvent({ kind: 'gate', q: 1 })).toEqual({ kind: 'gate', q: 1 });
    expect(cleanOmegaEvent({ kind: 'gate', q: 0 })).toEqual({ kind: 'gate', q: 0 });
    expect(cleanOmegaEvent({ kind: 'gate' })).toEqual({ kind: 'gate', q: 0 });
    expect(cleanOmegaEvent({ kind: 'gate', q: '2' })).toEqual({ kind: 'gate', q: 0 });
    expect(cleanOmegaEvent({ kind: 'gate', q: 5 })).toEqual({ kind: 'gate', q: 0 });
    expect(cleanOmegaEvent({ kind: 'gate', q: true })).toEqual({ kind: 'gate', q: 0 });
    expect(cleanOmegaEvent({ kind: 'orb', q: 2 })).toEqual({ kind: 'orb', q: 0 });
    expect(cleanOmegaEvent({ kind: 'orb' })).toEqual({ kind: 'orb', q: 0 });
    expect(cleanOmegaEvent({ kind: 'kill' })).toBeNull();
    expect(cleanOmegaEvent({})).toBeNull();
    expect(cleanOmegaEvent(null)).toBeNull();
    expect(cleanOmegaEvent([])).toBeNull();
  });

  it('emote 白名单仅 6 个预设', () => {
    for (const id of OMEGA_EMOTE_IDS) expect(cleanOmegaEmoteId(id)).toBe(id);
    expect(cleanOmegaEmoteId('dance')).toBeNull();
    expect(cleanOmegaEmoteId('GO')).toBeNull();
    expect(cleanOmegaEmoteId('go ')).toBeNull();
    expect(cleanOmegaEmoteId('')).toBeNull();
    expect(cleanOmegaEmoteId(42)).toBeNull();
    expect(cleanOmegaEmoteId(null)).toBeNull();
    expect(cleanOmegaEmoteId(undefined)).toBeNull();
  });

  it('stats 清洗：等级至少 1，resonance 进位，非法值归零', () => {
    expect(cleanOmegaStats(undefined)).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });
    expect(cleanOmegaStats(null)).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });
    expect(cleanOmegaStats('stats')).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });
    expect(cleanOmegaStats([])).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });

    expect(cleanOmegaStats({ gates: -3, orbs: '5', resonance: -10, level: 0 })).toEqual({
      gates: 0, orbs: 0, resonance: 0, level: 1,
    });
    expect(cleanOmegaStats({ gates: 12.9, orbs: 3, resonance: 150, level: 2 })).toEqual({
      gates: 12, orbs: 3, resonance: 50, level: 3,
    });
    expect(cleanOmegaStats({ resonance: 250 })).toEqual({ gates: 0, orbs: 0, resonance: 50, level: 3 });
    expect(cleanOmegaStats({ level: 4, resonance: 99 })).toEqual({ gates: 0, orbs: 0, resonance: 99, level: 4 });
    expect(cleanOmegaStats({ gates: Number.POSITIVE_INFINITY, orbs: Number.NaN })).toEqual({
      gates: 0, orbs: 0, resonance: 0, level: 1,
    });
  });

  it('attachment 校验：轻量字段、char/color 兜底、损坏返回 null', () => {
    expect(cleanOmegaAttachment({
      id: 'a1b2c3d4',
      name: '',
      color: '#8fffe0',
      slot: 0,
      char: 'tihu',
      joined: false,
    })).toEqual({
      id: 'a1b2c3d4', name: '', color: '#8fffe0', slot: 0, char: 'tihu', joined: false,
    });

    expect(cleanOmegaAttachment({
      id: 'r-1',
      name: '小明',
      color: '#ffd58a',
      slot: 1,
      char: 'deepseek',
      joined: true,
    })).toEqual({
      id: 'r-1', name: '小明', color: '#ffd58a', slot: 1, char: 'deepseek', joined: true,
    });

    // color 非法回退 palette[slot]；char 非法回退 tihu
    expect(cleanOmegaAttachment({ id: 'abcd1234', name: '', slot: 2, color: 'red', char: 'BAD CHAR', joined: false }))
      .toEqual({ id: 'abcd1234', name: '', color: OMEGA_COLORS[2], slot: 2, char: 'tihu', joined: false });

    // 已 hello 但名字非法/缺失 → 视为损坏
    expect(cleanOmegaAttachment({ id: 'abcd1234', name: '', slot: 0, joined: true })).toBeNull();
    expect(cleanOmegaAttachment({ id: 'abcd1234', name: '\u0000', slot: 0, joined: true })).toBeNull();

    for (const bad of [
      null,
      undefined,
      'x',
      [],
      {},
      { id: '', slot: 0, joined: false },
      { id: 'bad id', slot: 0, joined: false },
      { id: 'x'.repeat(33), slot: 0, joined: false },
      { id: 'abcd1234', slot: -1, joined: false },
      { id: 'abcd1234', slot: 8, joined: false },
      { id: 'abcd1234', slot: 1.5, joined: false },
      { id: 'abcd1234', slot: '0', joined: false },
      { id: 'abcd1234', slot: 0 },
      { id: 'abcd1234', slot: 0, joined: 'yes' },
    ]) {
      expect(cleanOmegaAttachment(bad)).toBeNull();
    }

    // 最坏情况（12 个 astral 名字 + 16 位 char）仍远小于 2KB 上限
    const worst = cleanOmegaAttachment({
      id: 'a1b2c3d4',
      name: '😀'.repeat(12),
      color: '#d6c2ff',
      slot: 7,
      char: 'a'.repeat(16),
      joined: true,
    });
    expect(worst).not.toBeNull();
    expect(new TextEncoder().encode(JSON.stringify(worst)).byteLength).toBeLessThan(2_048);
  });
});
