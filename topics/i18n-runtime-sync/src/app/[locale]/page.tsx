import {getTranslations, setRequestLocale} from 'next-intl/server';

type HomePageProps = {
  params: Promise<{locale: string}>;
};

export default async function HomePage({params}: HomePageProps) {
  const {locale} = await params;
  setRequestLocale(locale);

  const t = await getTranslations('Home');

  return (
    <main>
      <p className="eyebrow">next-intl runtime sync</p>
      <h1>{t('title')}</h1>
      <p>{t('description')}</p>
    </main>
  );
}
