import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from '../../../app/providers';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import type { Video } from '../../../types';
import { useAuthorChannelUrl } from '../hooks/useVideoDetail';
import { formatDate, getSourceUrl, isHttpUrl } from '../utils/playback';

/** Compact bar with external links and facts about the file. */
export function VideoMetadata({
  video,
  playbackUrl,
  resolution,
}: {
  video: Video;
  playbackUrl: string;
  resolution: string | null;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { showError } = useSnackbar();
  const authorChannelUrl = useAuthorChannelUrl(video.sourceUrl);
  const sourceUrl = getSourceUrl(video);
  const downloadUrl = playbackUrl || sourceUrl;
  const addedDate = formatDate(video.addedAt);

  const open = async (url: string, failure: string) => {
    try {
      if (!isHttpUrl(url)) throw new Error('Unsupported URL');
      await Linking.openURL(url);
    } catch {
      showError(failure);
    }
  };

  return (
    <View style={styles.bar}>
      {sourceUrl != null && (
        <MetaLink
          icon="link"
          label={t('player:originalLink')}
          onPress={() => open(sourceUrl, t('player:openSourceFailed'))}
        />
      )}
      {isHttpUrl(authorChannelUrl) && (
        <MetaLink
          icon="person"
          label={t('player:authorChannel')}
          onPress={() => open(authorChannelUrl, t('player:openChannelFailed'))}
        />
      )}
      {downloadUrl != null && (
        <MetaLink
          icon="download"
          label={t('player:download')}
          onPress={() => open(downloadUrl, t('player:openDownloadFailed'))}
        />
      )}
      {video.source != null && (
        <MetaFact icon="video-library" text={capitalize(video.source) || t('player:unknown')} />
      )}
      {addedDate != null && <MetaFact icon="calendar-today" text={addedDate} />}
      {resolution != null && <MetaFact icon="high-quality" text={resolution} />}
    </View>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function MetaLink({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity style={styles.item} onPress={onPress}>
      <MaterialIcons name={icon} size={14} color={colors.accent} />
      <Text style={styles.linkText}>{label}</Text>
    </TouchableOpacity>
  );
}

function MetaFact({ icon, text }: { icon: string; text: string }) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.item}>
      <MaterialIcons name={icon} size={14} color={colors.textMuted} />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      columnGap: 16,
      rowGap: 8,
      backgroundColor: colors.surfacePanel,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    linkText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: '600',
    },
    factText: {
      color: colors.textSecondary,
      fontSize: 13,
    },
  });
