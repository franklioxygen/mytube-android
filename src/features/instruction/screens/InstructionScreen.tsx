/**
 * Instruction / Help: static content. Phase 5.
 */

import React from 'react';
import { Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SettingsRepository, settingsQueryKeys } from '../../../core/repositories';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';

export function InstructionScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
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
        <ActivityIndicator size="small" color={colors.textMuted} style={styles.versionLoader} />
      ) : version != null ? (
        <Text style={styles.versionText}>
          {t('instruction:serverVersion', { version: version.currentVersion ?? '—' })}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 24,
      paddingBottom: 48,
    },
    title: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '600',
      marginBottom: 16,
    },
    subtitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '600',
      marginTop: 16,
      marginBottom: 8,
    },
    paragraph: {
      color: colors.textBody,
      fontSize: 14,
      lineHeight: 22,
      marginBottom: 8,
    },
    versionLoader: {
      marginTop: 16,
    },
    versionText: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 16,
    },
  });
