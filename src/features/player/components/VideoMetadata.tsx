import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSnackbar } from '../../../app/providers';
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
          label="Original Link"
          onPress={() => open(sourceUrl, 'Could not open source URL.')}
        />
      )}
      {isHttpUrl(authorChannelUrl) && (
        <MetaLink
          icon="person"
          label="Author Channel"
          onPress={() => open(authorChannelUrl, 'Could not open author channel URL.')}
        />
      )}
      {downloadUrl != null && (
        <MetaLink
          icon="download"
          label="Download"
          onPress={() => open(downloadUrl, 'Could not open download URL.')}
        />
      )}
      {video.source != null && (
        <MetaFact icon="video-library" text={getSourceLabel(video.source)} />
      )}
      {addedDate != null && <MetaFact icon="calendar-today" text={addedDate} />}
      {resolution != null && <MetaFact icon="high-quality" text={resolution} />}
    </View>
  );
}

function getSourceLabel(source: string): string {
  if (!source) return 'Unknown';
  return source.charAt(0).toUpperCase() + source.slice(1);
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
  return (
    <TouchableOpacity style={styles.item} onPress={onPress}>
      <MaterialIcons name={icon} size={14} color="#0a7ea4" />
      <Text style={styles.linkText}>{label}</Text>
    </TouchableOpacity>
  );
}

function MetaFact({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.item}>
      <MaterialIcons name={icon} size={14} color="#888" />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    columnGap: 16,
    rowGap: 8,
    backgroundColor: '#222',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkText: {
    color: '#0a7ea4',
    fontSize: 13,
    fontWeight: '600',
  },
  factText: {
    color: '#aaa',
    fontSize: 13,
  },
});
