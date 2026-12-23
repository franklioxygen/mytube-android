/**
 * Instruction / Help: static content. Phase 5.
 */

import React from 'react';
import { Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SettingsRepository, settingsQueryKeys } from '../../../core/repositories';

export function InstructionScreen() {
  const { t } = useTranslation();
  const { data: version, isLoading: versionLoading } = useQuery({
    queryKey: settingsQueryKeys.systemVersion,
    queryFn: () => SettingsRepository.getSystemVersion(),
    retry: false,
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>{t('instruction:title')}</Text>
      <Text style={styles.paragraph}>{t('instruction:intro')}</Text>
      <Text style={styles.subtitle}>{t('instruction:homeHeading')}</Text>
      <Text style={styles.paragraph}>{t('instruction:homeBody')}</Text>
      <Text style={styles.subtitle}>{t('menu')}</Text>
      <Text style={styles.paragraph}>{t('instruction:menuBody')}</Text>
      <Text style={styles.subtitle}>{t('instruction:versionHeading')}</Text>
      <Text style={styles.paragraph}>{t('instruction:versionBody')}</Text>
      {versionLoading ? (
        <ActivityIndicator size="small" color="#888" style={styles.versionLoader} />
      ) : version != null ? (
        <Text style={styles.versionText}>
          {t('instruction:serverVersion', { version: version.currentVersion ?? '—' })}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  content: {
    padding: 24,
    paddingBottom: 48,
  },
  title: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 16,
  },
  subtitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  paragraph: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 8,
  },
  versionLoader: {
    marginTop: 16,
  },
  versionText: {
    color: '#888',
    fontSize: 12,
    marginTop: 16,
  },
});
