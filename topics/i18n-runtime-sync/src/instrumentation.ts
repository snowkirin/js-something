export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const {initializeCatalogs} = await import('./i18n/runtime/catalog-store');
    await initializeCatalogs();
  }
}
