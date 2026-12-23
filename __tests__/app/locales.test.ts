import { resources } from '../../src/app/i18n';

type Modules = Record<string, Record<string, string>>;

const english: Modules = resources.en;
const placeholders = (text: string) => (text.match(/{{.*?}}/g) ?? []).sort();

describe('translation modules', () => {
  test.each(['es', 'zh'] as const)('%s has the same modules and keys as en', language => {
    const translated: Modules = resources[language];
    expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());

    for (const [name, messages] of Object.entries(english)) {
      expect({ [name]: Object.keys(translated[name]).sort() }).toEqual({
        [name]: Object.keys(messages).sort(),
      });
    }
  });

  test.each(['es', 'zh'] as const)('%s keeps the placeholders of en', language => {
    const translated: Modules = resources[language];
    for (const [name, messages] of Object.entries(english)) {
      for (const [key, text] of Object.entries(messages)) {
        expect({ [`${name}:${key}`]: placeholders(translated[name][key]) }).toEqual({
          [`${name}:${key}`]: placeholders(text),
        });
      }
    }
  });

  test('plural keys come in _one/_other pairs', () => {
    for (const messages of Object.values(english)) {
      const stems = (suffix: string) =>
        Object.keys(messages)
          .filter(key => key.endsWith(suffix))
          .map(key => key.slice(0, -suffix.length))
          .sort();
      expect(stems('_one')).toEqual(stems('_other'));
    }
  });
});
