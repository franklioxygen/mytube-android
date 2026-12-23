import React from 'react';
import { Image, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ShareContent } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from '../../../app/providers';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { getAuthorAvatarUrl } from '../../../core/utils/mediaUrl';
import type { Video } from '../../../types';
import { formatDate, getSourceUrl } from '../utils/playback';

const ACTION_HIT_SLOP = { top: 6, bottom: 6, left: 3, right: 3 };

async function share(content: ShareContent): Promise<void> {
  try {
    await Share.share(content);
  } catch {
    // user dismissed share sheet
  }
}

/** The author with the share, add to collection and delete buttons. */
export function AuthorActions({
  video,
  canWrite,
  onAuthorPress,
  onAddToCollection,
  onDelete,
}: {
  video: Video;
  canWrite: boolean;
  onAuthorPress: ((authorName: string) => void) | undefined;
  onAddToCollection: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { showError } = useSnackbar();
  const { author } = video;
  const avatarUrl = getAuthorAvatarUrl(video);
  const publishDate = formatDate(video.date);
  // Playback URLs are LAN-only or signed, so only the source URL is ever shared.
  const sourceUrl = getSourceUrl(video);

  const shareSourceUrl = () => {
    if (sourceUrl == null) {
      showError(t('player:noSourceUrl'));
    } else {
      share({ message: sourceUrl });
    }
  };

  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={styles.authorBlock}
        onPress={() => {
          if (author != null) onAuthorPress?.(author);
        }}
        activeOpacity={0.7}
        disabled={author == null || onAuthorPress == null}
        accessibilityRole="button"
      >
        <View style={styles.avatar}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarInitial}>
              {author ? author.charAt(0).toUpperCase() : 'A'}
            </Text>
          )}
        </View>
        <View style={styles.authorTextBlock}>
          <Text style={styles.authorName} numberOfLines={1}>
            {author ?? t('player:unknown')}
          </Text>
          {publishDate != null && <Text style={styles.authorDate}>{publishDate}</Text>}
        </View>
      </TouchableOpacity>

      <View style={styles.actions}>
        <ActionButton
          icon="link"
          label={t('player:shareSourceUrl')}
          onPress={shareSourceUrl}
        />
        <ActionButton
          icon="share"
          label={t('player:share')}
          onPress={() => share({ title: video.title, message: sourceUrl ?? video.title })}
        />
        {canWrite && (
          <ActionButton
            icon="add"
            label={t('modalAddToCollection')}
            onPress={onAddToCollection}
          />
        )}
        {canWrite && (
          <ActionButton
            icon="delete"
            label={t('actionDelete')}
            onPress={onDelete}
            danger
          />
        )}
      </View>
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  danger = false,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity
      style={[styles.actionButton, danger && styles.actionButtonDanger]}
      hitSlop={ACTION_HIT_SLOP}
      accessibilityRole="button"
      onPress={onPress}
      accessibilityLabel={label}
    >
      <MaterialIcons name={icon} size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
      gap: 12,
    },
    authorBlock: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minWidth: 0,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primary,
      overflow: 'hidden',
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarImage: {
      width: 40,
      height: 40,
    },
    avatarInitial: {
      color: colors.onPrimary,
      fontSize: 18,
      fontWeight: '700',
    },
    authorTextBlock: {
      flex: 1,
      minWidth: 0,
    },
    authorName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },
    authorDate: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 1,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    actionButton: {
      width: 34,
      height: 34,
      borderRadius: 6,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderStrong,
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
    },
    actionButtonDanger: {
      borderColor: colors.dangerBorder,
    },
  });
