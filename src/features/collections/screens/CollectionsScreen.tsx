/**
 * Collections list. Create, rename, delete for admin. Phase 7.
 */

import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  Pressable,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CollectionRepository,
  collectionQueryKeys,
} from '../../../core/repositories';
import { useCollectionVideoCount } from '../../../hooks/useCollectionVideoCount';
import { useAuth } from '../../../core/auth/AuthContext';
import { canMutate } from '../../../core/utils/roleGate';
import type { AppError } from '../../../core/api/client';
import { useSnackbar } from '../../../app/providers';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import type { Collection } from '../../../types';

interface CollectionsScreenProps {
  onCollectionPress?: (collectionId: string) => void;
}

export function CollectionsScreen({ onCollectionPress }: CollectionsScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const { role, loginRequired } = useAuth();
  const queryClient = useQueryClient();
  const { show, showError } = useSnackbar();

  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [createName, setCreateName] = useState('');
  const [editCollection, setEditCollection] = useState<Collection | null>(null);
  const [renameName, setRenameName] = useState('');
  const [deletingCollectionId, setDeletingCollectionId] = useState<string | null>(null);

  const {
    data: collections = [],
    isPending: loading,
    isRefetching: refreshing,
    isLoadingError,
    error,
    refetch,
  } = useQuery({
    queryKey: collectionQueryKeys.all,
    queryFn: () => CollectionRepository.getCollections(),
    select: list => (Array.isArray(list) ? list : []),
  });

  const getVideoCount = useCollectionVideoCount();

  const createMutation = useMutation({
    mutationFn: (name: string) => CollectionRepository.createCollection(name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collectionQueryKeys.all });
      setCreateModalVisible(false);
      setCreateName('');
      show(t('collections:created'));
    },
    onError: (err: { message?: string }) => {
      showError(err.message ?? t('collections:createFailed'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      CollectionRepository.updateCollection(id, { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collectionQueryKeys.all });
      setEditCollection(null);
      setRenameName('');
      show(t('collections:renamed'));
    },
    onError: (err: { message?: string }) => {
      showError(err.message ?? t('collections:renameFailed'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => CollectionRepository.deleteCollection(id, false),
    onMutate: id => {
      setDeletingCollectionId(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collectionQueryKeys.all });
      show(t('collections:deleted'));
    },
    onError: (err: AppError) => {
      // Delete is terminal for UI; backend may respond NOT_FOUND on repeats.
      if (err.code === 'NOT_FOUND') {
        queryClient.invalidateQueries({ queryKey: collectionQueryKeys.all });
        show(t('collections:deleted'));
        return;
      }
      showError(err.message ?? t('collections:deleteFailed'));
    },
    onSettled: () => {
      setDeletingCollectionId(null);
    },
  });

  const errorMessage =
    error != null
      ? (error as { message?: string }).message ?? t('collections:loadFailed')
      : null;

  const canEdit = canMutate(role, loginRequired);
  const renamingCollectionId = updateMutation.isPending ? updateMutation.variables.id : null;
  const hasMutationInFlight =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  // Clears the error left by the previous attempt.
  const resetCreate = createMutation.reset;
  const resetUpdate = updateMutation.reset;

  const openCreateModal = useCallback(() => {
    if (hasMutationInFlight) return;
    resetCreate();
    setCreateName('');
    setCreateModalVisible(true);
  }, [hasMutationInFlight, resetCreate]);

  const closeCreateModal = useCallback(() => {
    setCreateModalVisible(false);
    setCreateName('');
  }, []);

  const submitCreate = useCallback(() => {
    if (hasMutationInFlight) return;
    const name = createName.trim();
    if (!name) return;
    createMutation.mutate(name);
  }, [createName, createMutation, hasMutationInFlight]);

  const openRenameModal = useCallback((c: Collection) => {
    if (hasMutationInFlight) return;
    resetUpdate();
    setEditCollection(c);
    setRenameName(c.name ?? c.title ?? '');
  }, [hasMutationInFlight, resetUpdate]);

  const closeRenameModal = useCallback(() => {
    setEditCollection(null);
    setRenameName('');
  }, []);

  const submitRename = useCallback(() => {
    if (hasMutationInFlight) return;
    if (!editCollection) return;
    const name = renameName.trim();
    if (!name) return;
    updateMutation.mutate({ id: editCollection.id, name });
  }, [editCollection, renameName, updateMutation, hasMutationInFlight]);

  const confirmDelete = useCallback(
    (c: Collection) => {
      if (hasMutationInFlight) return;
      Alert.alert(
        t('collections:delete'),
        t('collections:deleteMessage'),
        [
          { text: t('actionCancel'), style: 'cancel' },
          {
            text: t('actionDelete'),
            style: 'destructive',
            onPress: () => deleteMutation.mutate(c.id),
          },
        ]
      );
    },
    [deleteMutation, hasMutationInFlight, t]
  );

  const renderItem = useCallback(
    ({ item }: { item: Collection }) => (
      <View style={styles.cardWrap}>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.cardMain}
            onPress={() => onCollectionPress?.(item.id)}
            disabled={!onCollectionPress}
            activeOpacity={0.7}
          >
            <Text style={styles.name}>{item.name ?? item.title}</Text>
            <Text style={styles.meta}>
              {t('collections:videoCount', { count: getVideoCount(item) })}
            </Text>
          </TouchableOpacity>
          {canEdit && (
            <View style={styles.cardActions}>
              <TouchableOpacity
                style={[styles.actionBtn, hasMutationInFlight && styles.actionBtnDisabled]}
                onPress={() => openRenameModal(item)}
                disabled={hasMutationInFlight}
                accessibilityLabel={t('collections:rename')}
              >
                <Text style={styles.actionBtnText}>
                  {renamingCollectionId === item.id ? t('collections:saving') : t('collections:edit')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  styles.actionBtnDanger,
                  hasMutationInFlight && styles.actionBtnDisabled,
                ]}
                onPress={() => confirmDelete(item)}
                disabled={hasMutationInFlight}
                accessibilityLabel={t('collections:delete')}
              >
                <Text style={styles.actionBtnText}>
                  {deleteMutation.isPending && deletingCollectionId === item.id
                    ? t('collections:deleting')
                    : t('actionDelete')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    ),
    [
      canEdit,
      onCollectionPress,
      openRenameModal,
      confirmDelete,
      hasMutationInFlight,
      getVideoCount,
      renamingCollectionId,
      deleteMutation.isPending,
      deletingCollectionId,
      styles,
      t,
    ]
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>{t('collections:loading')}</Text>
      </View>
    );
  }

  if (isLoadingError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{errorMessage}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
          <Text style={styles.retryButtonText}>{t('actionRetry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {canEdit && (
        <View style={styles.banner}>
          <TouchableOpacity
            style={[styles.addButton, hasMutationInFlight && styles.actionBtnDisabled]}
            onPress={openCreateModal}
            disabled={hasMutationInFlight}
            accessibilityLabel={t('collections:addLabel')}
          >
            <Text style={styles.addButtonText}>{t('collections:add')}</Text>
          </TouchableOpacity>
        </View>
      )}
      <FlatList
        data={collections}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={() => refetch()}
        renderItem={renderItem}
        ListHeaderComponent={
          errorMessage != null ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorBoxText}>{t('refreshFailed', { message: errorMessage })}</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <Text style={styles.empty}>{t('emptyCollections')}</Text>
        }
      />

      <Modal
        visible={createModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeCreateModal}
      >
        <Pressable style={styles.modalOverlay} onPress={closeCreateModal}>
          <Pressable style={styles.modalBox} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>{t('collections:newTitle')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('collections:namePlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={createName}
              onChangeText={setCreateName}
              autoCapitalize="words"
            />
            {createMutation.isError && (
              <Text style={styles.inlineError}>
                {(createMutation.error as { message?: string }).message}
              </Text>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSpacer]}
                onPress={closeCreateModal}
                disabled={hasMutationInFlight}
              >
                <Text style={styles.modalButtonText}>{t('actionCancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonPrimary]}
                onPress={submitCreate}
                disabled={!createName.trim() || hasMutationInFlight}
              >
                <Text style={styles.modalButtonPrimaryText}>
                  {createMutation.isPending ? t('collections:creating') : t('collections:create')}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={editCollection != null}
        transparent
        animationType="fade"
        onRequestClose={closeRenameModal}
      >
        <Pressable style={styles.modalOverlay} onPress={closeRenameModal}>
          <Pressable style={styles.modalBox} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>{t('collections:rename')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('collections:namePlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={renameName}
              onChangeText={setRenameName}
              autoCapitalize="words"
            />
            {updateMutation.isError && (
              <Text style={styles.inlineError}>
                {(updateMutation.error as { message?: string }).message}
              </Text>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSpacer]}
                onPress={closeRenameModal}
                disabled={hasMutationInFlight}
              >
                <Text style={styles.modalButtonText}>{t('actionCancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonPrimary]}
                onPress={submitRename}
                disabled={!renameName.trim() || hasMutationInFlight}
              >
                <Text style={styles.modalButtonPrimaryText}>
                  {updateMutation.isPending ? t('collections:saving') : t('actionSave')}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    loadingText: {
      color: colors.textSecondary,
      marginTop: 12,
    },
    errorText: {
      color: colors.error,
      textAlign: 'center',
      marginBottom: 16,
    },
    errorBox: {
      backgroundColor: colors.errorSurface,
      borderRadius: 8,
      padding: 12,
      marginBottom: 12,
    },
    errorBoxText: {
      color: colors.onErrorSurface,
      fontSize: 13,
    },
    retryButton: {
      paddingHorizontal: 24,
      paddingVertical: 12,
      backgroundColor: colors.primary,
      borderRadius: 8,
    },
    retryButtonText: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
    banner: {
      padding: 12,
      backgroundColor: colors.surface,
    },
    addButton: {
      paddingVertical: 10,
      paddingHorizontal: 16,
      backgroundColor: colors.primary,
      borderRadius: 8,
      alignSelf: 'flex-start',
    },
    addButtonText: {
      color: colors.onPrimary,
      fontSize: 14,
      fontWeight: '600',
    },
    list: {
      padding: 16,
      paddingBottom: 32,
    },
    cardWrap: {
      marginBottom: 12,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 16,
    },
    cardMain: {
      flex: 1,
    },
    name: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '600',
      marginBottom: 4,
    },
    meta: {
      color: colors.textMuted,
      fontSize: 14,
    },
    cardActions: {
      flexDirection: 'row',
      marginLeft: 12,
    },
    actionBtn: {
      paddingVertical: 6,
      paddingHorizontal: 12,
      backgroundColor: colors.control,
      borderRadius: 8,
    },
    actionBtnDisabled: {
      opacity: 0.6,
    },
    actionBtnDanger: {
      marginLeft: 8,
      backgroundColor: colors.dangerControlAlt,
    },
    actionBtnText: {
      color: colors.text,
      fontSize: 13,
    },
    empty: {
      color: colors.textSubtle,
      textAlign: 'center',
      marginTop: 24,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'center',
      padding: 24,
    },
    modalBox: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 20,
    },
    modalTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '600',
      marginBottom: 16,
    },
    input: {
      backgroundColor: colors.background,
      borderRadius: 8,
      padding: 12,
      color: colors.text,
      fontSize: 16,
      marginBottom: 16,
    },
    inlineError: {
      color: colors.error,
      fontSize: 13,
      marginBottom: 12,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
    },
    modalButton: {
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 8,
      backgroundColor: colors.control,
    },
    modalButtonSpacer: {
      marginRight: 12,
    },
    modalButtonPrimary: {
      backgroundColor: colors.primary,
    },
    modalButtonText: {
      color: colors.text,
      fontWeight: '600',
    },
    modalButtonPrimaryText: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
  });
