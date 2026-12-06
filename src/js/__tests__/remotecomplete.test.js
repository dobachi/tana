import { describe, it, expect } from 'vitest';
import {
  splitTyped,
  pathSuggestions,
  commonPrefix,
  splitForDisplay,
  MAX_SUGGESTIONS,
} from '../core/remotecomplete.js';

describe('splitTyped', () => {
  it.each([
    ['', { dir: '', prefix: '' }],
    ['no', { dir: '', prefix: 'no' }],
    ['~', { dir: '~/', prefix: '' }],
    ['~/no', { dir: '~/', prefix: 'no' }],
    ['/etc/', { dir: '/etc/', prefix: '' }],
    ['/a/b/c', { dir: '/a/b/', prefix: 'c' }],
    [undefined, { dir: '', prefix: '' }],
  ])('%s', (typed, want) => {
    expect(splitTyped(typed)).toEqual(want);
  });
});

describe('pathSuggestions', () => {
  const entries = [
    { name: 'b', is_dir: false },
    { name: 'a', is_dir: true },
    { name: '.hid', is_dir: true },
    { name: 'ab', isDir: true },
  ];

  it('以前の場所 → フォルダ（/ 付き, 名前順）→ ファイルの順', () => {
    expect(pathSuggestions('~/', entries, ['~/zz', '/other'])).toEqual([
      '~/zz',
      '~/a/',
      '~/ab/',
      '~/b',
    ]);
  });

  it('書きかけで絞り、隠しファイルは . で始めたときだけ', () => {
    expect(pathSuggestions('a', entries)).toEqual(['a/', 'ab/']);
    expect(pathSuggestions('/x/.', entries)).toEqual(['/x/.hid/']);
  });

  it('入力そのものと重複は出さず、壊れた値は無視', () => {
    expect(pathSuggestions('a/', [{ name: '' }], ['a/', 'a/'])).toEqual([]);
    expect(pathSuggestions('x', null, [null, 'xy'])).toEqual(['xy']);
    expect(pathSuggestions('', [null, { name: 3 }])).toEqual([]);
  });

  it('多すぎれば切る', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ name: `f${i}`, is_dir: false }));
    expect(pathSuggestions('', many)).toHaveLength(MAX_SUGGESTIONS);
  });
});

describe('commonPrefix', () => {
  it('揃う所まで', () => {
    expect(commonPrefix(['~/notes/', '~/nodes.txt'])).toBe('~/no');
    expect(commonPrefix(['abc'])).toBe('abc');
    expect(commonPrefix(['x', 'y'])).toBe('');
    expect(commonPrefix([])).toBe('');
    expect(commonPrefix(null)).toBe('');
  });
});

describe('splitForDisplay', () => {
  it('フォルダ部分と最後の名前（フォルダは / 付き）', () => {
    expect(splitForDisplay('~/a/b/')).toEqual({ dir: '~/a/', name: 'b/' });
    expect(splitForDisplay('~/a/c.md')).toEqual({ dir: '~/a/', name: 'c.md' });
    expect(splitForDisplay('work/')).toEqual({ dir: '', name: 'work/' });
    expect(splitForDisplay('')).toEqual({ dir: '', name: '' });
  });
});
