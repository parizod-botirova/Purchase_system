import {
  ERROR_MESSAGES,
  LOCALES,
  resolveLocale,
  translateError,
} from '@shared/i18n/messages.js';

describe('error messages', () => {
  it('has uz, ru and en for every code', () => {
    for (const messages of Object.values(ERROR_MESSAGES)) {
      for (const locale of LOCALES) expect(messages[locale]).toBeTruthy();
    }
  });

  it('picks the first supported language from Accept-Language', () => {
    expect(resolveLocale('ru-RU,ru;q=0.9,en;q=0.8')).toBe('ru');
    expect(resolveLocale('de-DE,en;q=0.5')).toBe('en');
    expect(resolveLocale('fr')).toBe('uz');
    expect(resolveLocale(undefined, 'en')).toBe('en');
  });

  it('translates a code', () => {
    expect(translateError('NOT_FOUND', 'en')).toBe('Not found');
  });
});
