import {describe, expect, it} from 'vitest';

import {buildSheetValuesUrl, parseSheetValuesResponse} from './google-sheets';

describe('buildSheetValuesUrl', () => {
  it('encodes the spreadsheet id and A1 range', () => {
    expect(
      buildSheetValuesUrl('sheet/id', 'translations!A1:Z')
    ).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/sheet%2Fid/values/translations!A1%3AZ?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE'
    );
  });
});

describe('parseSheetValuesResponse', () => {
  it('normalizes scalar cell values to strings', () => {
    expect(
      parseSheetValuesResponse({
        values: [
          ['key', 'en'],
          ['Cart.count', 3]
        ]
      })
    ).toEqual([
      ['key', 'en'],
      ['Cart.count', '3']
    ]);
  });

  it('rejects a response without a values array', () => {
    expect(() => parseSheetValuesResponse({})).toThrow(
      'Google Sheets response does not contain a values array'
    );
  });
});
