import React from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from '../../../app/providers';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { CollectionRepository, collectionQueryKeys } from '../../../core/repositories';
import { useCollectionVideoCount } from '../../../hooks/useCollectionVideoCount';
import { OverlayModal } from './OverlayModal';

const CLOSE_HIT_SLOP = 12;

export function AddToCollectionDialog({
  visible,
  onClose,
  videoId,
}: {
  visible: boolean;
  onClose: () => void;
  videoId: string;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const queryClient = useQueryClient();
  const { show, showError } = useSnackbar();
  const getVideoCount = useCollectionVideoCount();

  const { data: collections = [] } = useQuery({
    queryKey: collectionQueryKeys.all,
    queryFn: () => CollectionRepository.getCollections(),
    select: list => (Array.isArray(list) ? list : []),
    enabled: visible,
  });
  const { mutate, error, isPending } = useMutation({
    mutationFn: (collectionId: string) =>
      CollectionRepository.updateCollection(collectionId, { videoId, action: 'add' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collectionQueryKeys.all });
      onClose();
      show(t('player:addedToCollection'));
    },
    onError: (e: { message?: string }) => {
      showError(e.message ?? t('player:addToCollectionFailed'));
    },
  });

  return (
    <OverlayModal
      visible={visible}
      onClose={onClose}
      overlayStyle={styles.overlay}
      boxStyle={styles.box}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{t('modalAddToCollection')}</Text>
        <TouchableOpacity
          onPress={onClose}
          hitSlop={CLOSE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={t('player:close')}
        >
          <MaterialIcons name="close" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
      {error != null && <Text style={styles.error}>{error.message}</Text>}
      <FlatList
        data={collections}
        keyExtractor={c => c.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => mutate(item.id)}
            disabled={isPending}
          >
            <Text style={styles.rowText}>{item.name ?? item.title ?? item.id}</Text>
            <Text style={styles.rowMeta}>
              {t('collections:videoCount', { count: getVideoCount(item) })}
            </Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>{t('emptyCollections')}</Text>}
      />
    </OverlayModal>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'center',
      padding: 24,
    },
    box: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 16,
      maxHeight: '80%',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    title: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '600',
    },
    error: {
      color: colors.error,
      fontSize: 13,
      marginBottom: 8,
    },
    row: {
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    rowText: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '500',
    },
    rowMeta: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    empty: {
      color: colors.textSubtle,
      textAlign: 'center',
      padding: 24,
    },
  });
