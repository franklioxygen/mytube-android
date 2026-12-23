import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from '../../../app/providers';
import { VideoRepository, videoQueryKeys } from '../../../core/repositories';
import type { Video } from '../../../types';
import { OverlayModal } from './OverlayModal';

export function DeleteVideoDialog({
  visible,
  onClose,
  video,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  video: Video;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { showError } = useSnackbar();
  const { mutate, isPending } = useMutation({
    mutationFn: () => VideoRepository.deleteVideo(video.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
      onClose();
      onDeleted();
    },
    onError: (e: { message?: string }) => {
      showError(e.message ?? t('player:deleteFailed'));
    },
  });

  return (
    <OverlayModal
      visible={visible}
      onClose={onClose}
      overlayStyle={styles.overlay}
      boxStyle={styles.box}
    >
      <Text style={styles.title}>{t('modalDeleteVideoTitle')}</Text>
      <Text style={styles.body}>
        {t('player:deleteMessage', { title: video.title })}
      </Text>
      <View style={styles.buttons}>
        <TouchableOpacity style={styles.cancel} onPress={onClose}>
          <Text style={styles.cancelText}>{t('actionCancel')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.confirm, isPending && styles.confirmDisabled]}
          onPress={() => mutate()}
          disabled={isPending}
        >
          <Text style={styles.confirmText}>
            {isPending ? t('player:deleting') : t('actionDelete')}
          </Text>
        </TouchableOpacity>
      </View>
    </OverlayModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  box: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    padding: 20,
    width: '100%',
    maxWidth: 400,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
  body: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancel: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#333',
    borderRadius: 8,
  },
  cancelText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  confirm: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#c0392b',
    borderRadius: 8,
  },
  confirmDisabled: {
    opacity: 0.5,
  },
  confirmText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
