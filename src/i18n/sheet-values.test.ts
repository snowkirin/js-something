import {describe, expect, it} from 'vitest';

import {convertSheetValues} from './sheet-values';

describe('convertSheetValues', () => {
  it('converts dotted keys and falls back to the default locale', () => {
    const result = convertSheetValues([
      ['key', 'description', 'en', 'ko'],
      ['Home.title', 'heading', 'Hello', ''],
      ['Home.description', 'body', 'Welcome', '환영합니다']
    ]);

    expect(result).toEqual({
      en: {Home: {title: 'Hello', description: 'Welcome'}},
      ko: {Home: {title: 'Hello', description: '환영합니다'}}
    });
  });

  it('ignores fully empty rows', () => {
    const result = convertSheetValues([
      ['key', 'description', 'en', 'ko'],
      ['', '', '', ''],
      ['Home.title', '', 'Hello', '안녕하세요']
    ]);

    expect(result.en).toEqual({Home: {title: 'Hello'}});
  });

  it('rejects duplicate message keys', () => {
    expect(() =>
      convertSheetValues([
        ['key', 'description', 'en', 'ko'],
        ['Home.title', '', 'Hello', '안녕하세요'],
        ['Home.title', '', 'Welcome', '환영합니다']
      ])
    ).toThrow('Duplicate key "Home.title" at row 3');
  });

  it('rejects object and message path conflicts', () => {
    expect(() =>
      convertSheetValues([
        ['key', 'description', 'en', 'ko'],
        ['Home', '', 'Homepage', '홈페이지'],
        ['Home.title', '', 'Hello', '안녕하세요']
      ])
    ).toThrow('Key "Home.title" conflicts with message key "Home"');
  });

  it('rejects missing default-locale messages', () => {
    expect(() =>
      convertSheetValues([
        ['key', 'description', 'en', 'ko'],
        ['Home.title', '', '', '안녕하세요']
      ])
    ).toThrow('Missing default locale "en" value for key "Home.title" at row 2');
  });

  it('rejects headers that omit a configured locale', () => {
    expect(() =>
      convertSheetValues([
        ['key', 'description', 'en'],
        ['Home.title', '', 'Hello']
      ])
    ).toThrow('Missing locale column "ko"');
  });

  it('rejects unknown locale columns', () => {
    expect(() =>
      convertSheetValues([
        ['key', 'description', 'en', 'ko', 'fr'],
        ['Home.title', '', 'Hello', '안녕하세요', 'Bonjour']
      ])
    ).toThrow('Unexpected sheet column "fr" at column 5');
  });

  it('rejects duplicate header columns', () => {
    expect(() =>
      convertSheetValues([
        ['key', 'description', 'en', 'ko', 'en'],
        ['Home.title', '', 'Hello', '안녕하세요', 'Duplicate']
      ])
    ).toThrow('Duplicate sheet column "en" at column 5');
  });

  it('rejects unsafe object path segments', () => {
    expect(() =>
      convertSheetValues([
        ['key', 'description', 'en', 'ko'],
        ['Home.__proto__.title', '', 'Hello', '안녕하세요']
      ])
    ).toThrow('Key "Home.__proto__.title" contains unsafe segment "__proto__"');
  });
});
