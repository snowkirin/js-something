import {hasLocale} from 'next-intl';
import {getRequestConfig} from 'next-intl/server';

import {routing} from './routing';
import {getCatalog, initializeCatalogs} from './runtime/catalog-store';

export default getRequestConfig(async ({requestLocale}) => {
  const requestedLocale = await requestLocale;
  const locale = hasLocale(routing.locales, requestedLocale)
    ? requestedLocale
    : routing.defaultLocale;

  await initializeCatalogs();

  return {
    locale,
    messages: getCatalog(locale)
  };
});
