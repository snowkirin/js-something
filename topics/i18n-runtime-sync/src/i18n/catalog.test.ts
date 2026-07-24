import {describe, expect, it} from 'vitest';

import {
  serializeCatalog,
  validateCatalogMap,
  validateCatalogSchema
} from './catalog';

const validCatalogs = {
  en: {
    Home: {
      title: 'Hello',
      items: '{count, plural, =0 {No items} one {# item} other {# items}}'
    }
  },
  ko: {
    Home: {
      title: '안녕하세요',
      items: '{count}개 항목'
    }
  }
};

describe('validateCatalogMap', () => {
  it('accepts complete catalogs with matching keys and valid ICU messages', () => {
    expect(() => validateCatalogMap(validCatalogs)).not.toThrow();
  });

  it('rejects catalogs that omit a configured locale', () => {
    expect(() => validateCatalogMap({en: validCatalogs.en})).toThrow(
      'Missing catalog for locale "ko"'
    );
  });

  it('rejects a locale whose message keys differ from the default locale', () => {
    expect(() =>
      validateCatalogMap({
        ...validCatalogs,
        ko: {Home: {title: '안녕하세요'}}
      })
    ).toThrow('Catalog "ko" is missing key "Home.items"');
  });

  it('rejects non-string message leaves', () => {
    expect(() =>
      validateCatalogMap({
        ...validCatalogs,
        ko: {Home: {title: 42, items: '{count}개 항목'}}
      })
    ).toThrow('Catalog "ko" key "Home.title" must be a string');
  });

  it('rejects invalid ICU messages', () => {
    expect(() =>
      validateCatalogMap({
        ...validCatalogs,
        ko: {Home: {title: '{name', items: '{count}개 항목'}}
      })
    ).toThrow('Catalog "ko" key "Home.title" has invalid ICU syntax');
  });
});

describe('serializeCatalog', () => {
  it('uses deterministic two-space JSON with a trailing newline', () => {
    expect(serializeCatalog({Home: {title: 'Hello'}})).toBe(
      '{\n  "Home": {\n    "title": "Hello"\n  }\n}\n'
    );
  });
});

describe('validateCatalogSchema', () => {
  it('accepts translation changes when the application key set is unchanged', () => {
    expect(() =>
      validateCatalogSchema(
        {
          en: {Home: {title: 'Updated', items: '{count} updated items'}},
          ko: {Home: {title: '변경됨', items: '{count}개 변경 항목'}}
        },
        validCatalogs
      )
    ).not.toThrow();
  });

  it('rejects generated catalogs that omit an application message key', () => {
    expect(() =>
      validateCatalogSchema(
        {
          en: {Home: {title: 'Hello'}},
          ko: {Home: {title: '안녕하세요'}}
        },
        validCatalogs
      )
    ).toThrow('Generated catalogs are missing required key "Home.items"');
  });

  it('rejects generated catalogs that add an unreviewed message key', () => {
    expect(() =>
      validateCatalogSchema(
        {
          en: {...validCatalogs.en, Extra: {title: 'Extra'}},
          ko: {...validCatalogs.ko, Extra: {title: '추가'}}
        },
        validCatalogs
      )
    ).toThrow('Generated catalogs contain unexpected key "Extra.title"');
  });
});
