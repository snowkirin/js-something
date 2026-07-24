export function buildSheetValuesUrl(
  spreadsheetId: string,
  range: string
): string {
  const path = [
    'https://sheets.googleapis.com/v4/spreadsheets',
    encodeURIComponent(spreadsheetId),
    'values',
    encodeURIComponent(range)
  ].join('/');

  return `${path}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`;
}

export function parseSheetValuesResponse(value: unknown): string[][] {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('values' in value) ||
    !Array.isArray(value.values)
  ) {
    throw new Error('Google Sheets response does not contain a values array');
  }

  return value.values.map((row, rowIndex) => {
    if (!Array.isArray(row)) {
      throw new Error(`Google Sheets response row ${rowIndex + 1} is not an array`);
    }

    return row.map((cell) => String(cell ?? ''));
  });
}
