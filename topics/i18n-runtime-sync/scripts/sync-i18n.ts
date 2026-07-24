import {mkdir, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {GoogleAuth} from 'google-auth-library';

import bundledEnglish from '../messages/en.json';
import bundledKorean from '../messages/ko.json';
import {
  type CatalogMap,
  serializeCatalog,
  validateCatalogSchema
} from '../src/i18n/catalog';
import {locales} from '../src/i18n/config';
import {
  buildSheetValuesUrl,
  parseSheetValuesResponse
} from '../src/i18n/google-sheets';
import {convertSheetValues} from '../src/i18n/sheet-values';

const committedCatalogs: CatalogMap = {
  en: bundledEnglish,
  ko: bundledKorean
};

function requiredEnvironment(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
}

async function fetchSheetValues(): Promise<string[][]> {
  const spreadsheetId = requiredEnvironment('GOOGLE_SHEET_ID');
  const range = process.env.GOOGLE_SHEET_RANGE || 'translations!A1:Z';
  const credentials = JSON.parse(
    requiredEnvironment('GOOGLE_SERVICE_ACCOUNT_JSON')
  );
  const auth = new GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
  });
  const client = await auth.getClient();
  const accessToken = await client.getAccessToken();

  if (!accessToken.token) {
    throw new Error('Google authentication did not return an access token');
  }

  const response = await fetch(buildSheetValuesUrl(spreadsheetId, range), {
    headers: {
      Authorization: `Bearer ${accessToken.token}`
    }
  });

  if (!response.ok) {
    throw new Error(
      `Google Sheets request failed with ${response.status}: ${await response.text()}`
    );
  }

  return parseSheetValuesResponse(await response.json());
}

async function writeCatalogs(): Promise<void> {
  const catalogs = convertSheetValues(await fetchSheetValues());
  validateCatalogSchema(catalogs, committedCatalogs);
  const messagesDirectory = path.resolve(process.cwd(), 'messages');
  await mkdir(messagesDirectory, {recursive: true});

  const pendingFiles = await Promise.all(
    locales.map(async (locale) => {
      const destination = path.join(messagesDirectory, `${locale}.json`);
      const temporary = `${destination}.tmp`;
      await writeFile(temporary, serializeCatalog(catalogs[locale]), 'utf8');
      return {destination, temporary};
    })
  );

  for (const file of pendingFiles) {
    await rename(file.temporary, file.destination);
  }

  console.log(`Synchronized ${locales.length} locale catalogs from Google Sheets.`);
}

await writeCatalogs();
