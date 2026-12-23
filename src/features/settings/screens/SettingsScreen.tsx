/**
 * Settings and about: SettingsRepository + React Query, logout.
 * Only admins can edit settings; visitors see them read-only.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
  TextInput,
  Modal,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SettingsRepository, settingsQueryKeys } from '../../../core/repositories';
import { useAuth } from '../../../core/auth/AuthContext';
import { canMutate } from '../../../core/utils/roleGate';
import { useSnackbar, useLanguage } from '../../../app/providers';
import {
  SUPPORTED_LOCALE_CODES,
  LOCALE_LABEL_KEYS,
  normalizeLocaleCode,
  type SupportedLocaleCode,
} from '../../../app/providers/LanguageProvider';
import { i18n } from '../../../app/i18n';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import type { Settings } from '../../../types';

type ThemeValue = 'light' | 'dark' | 'system';

const THEME_LABEL_KEYS = {
  light: 'settings:themeLight',
  dark: 'settings:themeDark',
  system: 'settings:themeSystem',
} as const satisfies Record<ThemeValue, string>;

function isThemeValue(theme: string): theme is ThemeValue {
  return Object.hasOwn(THEME_LABEL_KEYS, theme);
}

const ROLE_LABEL_KEYS = {
  admin: 'settings:roleAdmin',
  visitor: 'settings:roleVisitor',
} as const;

/** `releaseUrl` comes from the server: never let it launch another scheme. */
function isHttpUrl(url: unknown): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

interface SettingsScreenProps {
  onLogout: () => void;
  onChangeBackendUrl?: () => void;
}

export function SettingsScreen({ onLogout, onChangeBackendUrl }: SettingsScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const { language, setLanguage } = useLanguage();
  const { role, loginRequired, logout } = useAuth();
  const queryClient = useQueryClient();
  const { show, showError } = useSnackbar();
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;
  const canEdit = canMutate(role, loginRequired);

  const [editWebsiteName, setEditWebsiteName] = useState('');
  const [editAutoPlayVideo, setEditAutoPlayVideo] = useState(false);
  const [editTheme, setEditTheme] = useState<ThemeValue>('system');
  const [editCloudflaredTunnelEnabled, setEditCloudflaredTunnelEnabled] = useState(false);
  const [editCloudflaredToken, setEditCloudflaredToken] = useState('');
  const [editLanguage, setEditLanguage] = useState<SupportedLocaleCode>(
    normalizeLocaleCode(language)
  );
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const selectedLanguageCode = canEdit
    ? editLanguage
    : normalizeLocaleCode(language);
  const currentLocaleLabel = t(LOCALE_LABEL_KEYS[selectedLanguageCode]);

  const handleLanguageSelect = useCallback(
    (localeCode: SupportedLocaleCode) => {
      setEditLanguage(localeCode);
      setLanguagePickerVisible(false);
    },
    []
  );

  const settingsQuery = useQuery({
    queryKey: settingsQueryKeys.settings,
    queryFn: () => SettingsRepository.getSettings(),
  });

  const versionQuery = useQuery({
    queryKey: settingsQueryKeys.systemVersion,
    queryFn: () => SettingsRepository.getSystemVersion(),
  });

  const settings = settingsQuery.data ?? null;
  const version = versionQuery.data ?? null;
  const loading = settingsQuery.isLoading && versionQuery.isLoading;
  const error =
    settingsQuery.error ?? versionQuery.error
      ? (settingsQuery.error as { message?: string })?.message ??
        (versionQuery.error as { message?: string })?.message ??
        t('settings:loadFailed')
      : null;

  useEffect(() => {
    if (settings != null) {
      setEditWebsiteName(settings.websiteName ?? '');
      setEditAutoPlayVideo(Boolean(settings.defaultAutoPlay));
      const nextTheme = settings.theme ?? 'system';
      setEditTheme(
        nextTheme === 'light' || nextTheme === 'dark' || nextTheme === 'system'
          ? nextTheme
          : 'system'
      );
      setEditCloudflaredTunnelEnabled(Boolean(settings.cloudflaredTunnelEnabled));
      setEditCloudflaredToken(
        typeof settings.cloudflaredToken === 'string' ? settings.cloudflaredToken : ''
      );
      setEditLanguage(normalizeLocaleCode(settings.language, normalizeLocaleCode(language)));
    }
  }, [settings, language]);

  const changedPayload = useMemo(() => {
    const payload: Partial<Settings> = {};
    if (settings == null || !canEdit) return payload;

    const websiteName = editWebsiteName.trim().slice(0, 15);
    if (websiteName !== (settings.websiteName ?? '')) {
      payload.websiteName = websiteName;
    }

    const currentAutoPlay = Boolean(settings.defaultAutoPlay);
    if (editAutoPlayVideo !== currentAutoPlay) {
      payload.defaultAutoPlay = editAutoPlayVideo;
    }

    const currentTheme = (
      settings.theme === 'light' || settings.theme === 'dark' || settings.theme === 'system'
        ? settings.theme
        : 'system'
    ) as ThemeValue;
    if (editTheme !== currentTheme) {
      payload.theme = editTheme;
    }

    const currentLanguage = normalizeLocaleCode(
      settings.language,
      normalizeLocaleCode(language)
    );
    if (editLanguage !== currentLanguage) {
      payload.language = editLanguage;
    }

    if (editCloudflaredTunnelEnabled !== Boolean(settings.cloudflaredTunnelEnabled)) {
      payload.cloudflaredTunnelEnabled = editCloudflaredTunnelEnabled;
    }

    const currentCloudflaredToken =
      typeof settings.cloudflaredToken === 'string' ? settings.cloudflaredToken : '';
    if (editCloudflaredToken !== currentCloudflaredToken) {
      payload.cloudflaredToken = editCloudflaredToken;
    }

    return payload;
  }, [
    settings,
    canEdit,
    editWebsiteName,
    editAutoPlayVideo,
    editTheme,
    editLanguage,
    language,
    editCloudflaredTunnelEnabled,
    editCloudflaredToken,
  ]);

  const hasChanges = Object.keys(changedPayload).length > 0;

  const updateMutation = useMutation({
    mutationFn: (payload: Partial<Settings>) =>
      SettingsRepository.updateSettings(payload),
    onSuccess: (response, payload) => {
      // LanguageProvider follows the cached settings, so the cache must hold the
      // new language before the UI switches. The PATCH response omits some GET
      // fields; keep those from the cache.
      queryClient.setQueryData<Settings>(settingsQueryKeys.settings, previous =>
        previous && { ...previous, ...payload, ...response.settings }
      );
      if (typeof payload.language === 'string') {
        setLanguage(payload.language);
      }
      queryClient.invalidateQueries({ queryKey: settingsQueryKeys.settings });
      // The language may just have changed, and this closure's `t` is still the old one.
      show(i18n.t('settings:saved'));
    },
    onError: (err: { message?: string }) => {
      showError(err.message ?? t('settings:saveFailed'));
    },
  });

  const refetch = useCallback(() => {
    settingsQuery.refetch();
    versionQuery.refetch();
  }, [settingsQuery, versionQuery]);

  const handleLogout = useCallback(async () => {
    // Takes until the request times out when the backend is unreachable: the session
    // cookie is needed for the request, so it can only be cleared after that.
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    onLogout();
  }, [logout, onLogout]);

  const handleChangeBackendUrl = useCallback(() => {
    Alert.alert(
      t('settings:changeBackendTitle'),
      t('settings:changeBackendMessage'),
      [
        { text: t('actionCancel'), style: 'cancel' },
        { text: t('settings:changeBackendConfirm'), style: 'destructive', onPress: onChangeBackendUrl },
      ]
    );
  }, [onChangeBackendUrl, t]);

  const handleOpenRelease = useCallback(
    (url: string) => {
      Linking.openURL(url).catch(() => showError(t('settings:openReleaseFailed')));
    },
    [showError, t]
  );

  const handleSave = useCallback(() => {
    if (!hasChanges) return;
    updateMutation.mutate(changedPayload);
  }, [hasChanges, changedPayload, updateMutation]);

  const canSave = hasChanges && !updateMutation.isPending;

  if (loading && !settings && !version) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>{t('loading')}</Text>
      </View>
    );
  }

  const halfCard = isTablet && styles.sectionHalf;
  const fullCard = isTablet && styles.sectionFull;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, isTablet && styles.contentTablet]}
    >
      <View style={[styles.inner, isTablet && styles.innerTablet]}>
        {error != null && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={refetch}>
              <Text style={styles.retryLink}>{t('actionRetry')}</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.sectionsGrid, isTablet && styles.sectionsGridTablet]}>
          <View style={[styles.section, halfCard]}>
            <Text style={styles.sectionTitle}>{t('account')}</Text>
            <Text style={styles.role}>
              {t('settings:role', { role: role != null ? t(ROLE_LABEL_KEYS[role]) : '—' })}
            </Text>
            <TouchableOpacity
              style={styles.button}
              onPress={handleLogout}
              disabled={loggingOut}
              accessibilityRole="button"
              accessibilityLabel={t('logOut')}
              accessibilityState={{ disabled: loggingOut, busy: loggingOut }}
            >
              {loggingOut ? (
                <ActivityIndicator size="small" color={colors.text} />
              ) : (
                <Text style={styles.buttonText}>{t('logOut')}</Text>
              )}
            </TouchableOpacity>
            {onChangeBackendUrl != null && (
              <TouchableOpacity
                style={[styles.button, styles.buttonDanger]}
                onPress={handleChangeBackendUrl}
              >
                <Text style={styles.buttonText}>{t('changeBackendUrl')}</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={[styles.section, halfCard]}>
            <Text style={styles.sectionTitle}>{t('language')}</Text>
            {canEdit ? (
              <TouchableOpacity
                style={styles.languageRow}
                onPress={() => setLanguagePickerVisible(true)}
                accessibilityLabel={t('language')}
                accessibilityRole="button"
              >
                <Text style={styles.languageValue}>{currentLocaleLabel}</Text>
                <Text style={styles.rowHint}>{t('settings:languageHint')}</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.languageRow}>
                <Text style={styles.languageValue}>{currentLocaleLabel}</Text>
              </View>
            )}
          </View>

          {settings != null && (
            <View style={[styles.section, fullCard]}>
              <Text style={styles.sectionTitle}>{t('settings')}</Text>
              {canEdit ? (
                <>
                  <Text style={styles.label}>{t('settings:websiteName')}</Text>
                  <TextInput
                    style={styles.input}
                    value={editWebsiteName}
                    onChangeText={setEditWebsiteName}
                    maxLength={15}
                    placeholder={t('settings:websiteName')}
                    placeholderTextColor={colors.textMuted}
                  />
                  <View style={styles.toggleRow}>
                    <Text style={styles.toggleLabel}>{t('settings:autoPlay')}</Text>
                    <TouchableOpacity
                      style={[styles.toggleButton, editAutoPlayVideo && styles.toggleButtonActive]}
                      onPress={() => setEditAutoPlayVideo(v => !v)}
                      accessibilityLabel={t('settings:autoPlayToggle')}
                    >
                      <Text
                        style={[
                          styles.toggleButtonText,
                          editAutoPlayVideo && styles.toggleButtonTextActive,
                        ]}
                      >
                        {editAutoPlayVideo ? t('settings:on') : t('settings:off')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.label}>{t('settings:theme')}</Text>
                  <View style={styles.themeRow}>
                    {(['light', 'dark', 'system'] as const).map(theme => (
                      <TouchableOpacity
                        key={theme}
                        style={[
                          styles.themeOption,
                          editTheme === theme && styles.themeOptionActive,
                        ]}
                        onPress={() => setEditTheme(theme)}
                      >
                        <Text
                          style={[
                            styles.themeOptionText,
                            editTheme === theme && styles.themeOptionTextActive,
                          ]}
                        >
                          {t(THEME_LABEL_KEYS[theme])}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  {settings.websiteName != null && (
                    <Text style={styles.row}>{settings.websiteName}</Text>
                  )}
                  {settings.theme != null && (
                    <Text style={styles.row}>
                      {t('settings:themeValue', {
                        theme: isThemeValue(settings.theme)
                          ? t(THEME_LABEL_KEYS[settings.theme])
                          : settings.theme,
                      })}
                    </Text>
                  )}
                </>
              )}

              {canEdit && (
                <>
                  <Text style={styles.subsectionTitle}>{t('settings:tunnelTitle')}</Text>
                  <View style={styles.toggleRow}>
                    <Text style={styles.toggleLabel}>{t('settings:tunnelEnabled')}</Text>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        editCloudflaredTunnelEnabled && styles.toggleButtonActive,
                      ]}
                      onPress={() => setEditCloudflaredTunnelEnabled(v => !v)}
                      accessibilityLabel={t('settings:tunnelToggle')}
                    >
                      <Text
                        style={[
                          styles.toggleButtonText,
                          editCloudflaredTunnelEnabled && styles.toggleButtonTextActive,
                        ]}
                      >
                        {editCloudflaredTunnelEnabled ? t('settings:enabled') : t('settings:disabled')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.label}>{t('settings:tunnelToken')}</Text>
                  <TextInput
                    style={styles.input}
                    value={editCloudflaredToken}
                    onChangeText={setEditCloudflaredToken}
                    placeholder={t('settings:tunnelToken')}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </>
              )}

              {canEdit && (
                <>
                  {updateMutation.isError && (
                    <Text style={styles.inlineError}>
                      {(updateMutation.error as { message?: string }).message}
                    </Text>
                  )}
                  <TouchableOpacity
                    style={[
                      styles.saveButton,
                      isTablet && styles.saveButtonTablet,
                      !canSave && styles.saveButtonDisabled,
                    ]}
                    onPress={handleSave}
                    disabled={!canSave}
                    accessibilityLabel={t('settings:saveLabel')}
                  >
                    <Text style={styles.saveButtonText}>
                      {updateMutation.isPending ? t('settings:saving') : t('actionSave')}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {version != null && (
            <View style={[styles.section, halfCard]}>
              <Text style={styles.sectionTitle}>{t('about')}</Text>
              <Text style={styles.row}>
                {t('settings:currentVersion', { version: version.currentVersion })}
              </Text>
              <Text style={styles.row}>
                {t('settings:latestVersion', { version: version.latestVersion })}
              </Text>
              {version.hasUpdate && isHttpUrl(version.releaseUrl) && (
                <TouchableOpacity
                  style={styles.linkButton}
                  onPress={() => handleOpenRelease(version.releaseUrl)}
                >
                  <Text style={styles.linkText}>{t('settings:openRelease')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>

      <Modal
        visible={languagePickerVisible && canEdit}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguagePickerVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setLanguagePickerVisible(false)}
        >
          <Pressable style={styles.modalContent} onPress={() => {}}>
            <Text style={styles.modalTitle}>{t('language')}</Text>
            {SUPPORTED_LOCALE_CODES.map(code => (
              <TouchableOpacity
                key={code}
                style={[
                  styles.modalOption,
                  editLanguage === code && styles.modalOptionActive,
                ]}
                onPress={() => handleLanguageSelect(code)}
              >
                <Text
                  style={[
                    styles.modalOptionText,
                    editLanguage === code && styles.modalOptionTextActive,
                  ]}
                >
                  {t(LOCALE_LABEL_KEYS[code])}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setLanguagePickerVisible(false)}
            >
              <Text style={styles.modalCancelText}>{t('actionCancel')}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const TABLET_MAX_WIDTH = 960;
const TABLET_GAP = 16;

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 16,
      paddingBottom: 32,
    },
    contentTablet: {
      padding: 24,
      paddingBottom: 40,
      alignItems: 'center',
    },
    inner: {
      width: '100%',
    },
    innerTablet: {
      maxWidth: TABLET_MAX_WIDTH,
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
    errorBanner: {
      backgroundColor: colors.errorSurface,
      padding: 12,
      borderRadius: 8,
      marginBottom: 16,
    },
    errorText: {
      color: colors.error,
      marginBottom: 8,
    },
    retryLink: {
      color: colors.accent,
      fontWeight: '600',
    },
    sectionsGrid: {
      // phone: stacked, default vertical layout
    },
    sectionsGridTablet: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: TABLET_GAP,
    },
    section: {
      backgroundColor: colors.surfacePanel,
      borderRadius: 12,
      padding: 16,
      marginBottom: 16,
    },
    sectionHalf: {
      flexBasis: 0,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 280,
      marginBottom: 0,
    },
    sectionFull: {
      flexBasis: '100%',
      marginBottom: 0,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '600',
      marginBottom: 12,
    },
    row: {
      color: colors.textBody,
      fontSize: 14,
      marginBottom: 4,
    },
    rowHint: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    languageRow: {
      marginBottom: 4,
    },
    languageValue: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '500',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 20,
      width: '100%',
      maxWidth: 320,
    },
    modalTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '600',
      marginBottom: 16,
      textAlign: 'center',
    },
    modalOption: {
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 8,
      marginBottom: 8,
      backgroundColor: colors.control,
    },
    modalOptionActive: {
      backgroundColor: colors.primary,
    },
    modalOptionText: {
      color: colors.textBody,
      fontSize: 16,
    },
    modalOptionTextActive: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
    modalCancel: {
      marginTop: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },
    modalCancelText: {
      color: colors.textMuted,
      fontSize: 16,
    },
    label: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 6,
    },
    subsectionTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '600',
      marginBottom: 8,
      marginTop: 12,
    },
    input: {
      backgroundColor: colors.surface,
      borderRadius: 8,
      padding: 12,
      color: colors.text,
      fontSize: 16,
      marginBottom: 16,
    },
    themeRow: {
      flexDirection: 'row',
      marginBottom: 16,
      gap: 8,
    },
    themeOption: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: colors.control,
      borderRadius: 8,
      alignItems: 'center',
    },
    themeOptionActive: {
      backgroundColor: colors.primary,
    },
    themeOptionText: {
      color: colors.textBody,
      fontSize: 14,
    },
    themeOptionTextActive: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    toggleLabel: {
      color: colors.textBody,
      fontSize: 14,
      marginRight: 12,
      flex: 1,
    },
    toggleButton: {
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: 8,
      backgroundColor: colors.control,
      minWidth: 90,
      alignItems: 'center',
    },
    toggleButtonActive: {
      backgroundColor: colors.primary,
    },
    toggleButtonText: {
      color: colors.textBody,
      fontSize: 13,
      fontWeight: '600',
    },
    toggleButtonTextActive: {
      color: colors.onPrimary,
    },
    inlineError: {
      color: colors.error,
      fontSize: 13,
      marginBottom: 12,
    },
    saveButton: {
      backgroundColor: colors.primary,
      paddingVertical: 14,
      paddingHorizontal: 24,
      borderRadius: 8,
      alignItems: 'center',
      marginTop: 8,
    },
    saveButtonTablet: {
      alignSelf: 'flex-start',
      minWidth: 160,
    },
    saveButtonDisabled: {
      backgroundColor: colors.controlDisabled,
      opacity: 0.7,
    },
    saveButtonText: {
      color: colors.onPrimary,
      fontWeight: '600',
      fontSize: 15,
    },
    role: {
      color: colors.textSecondary,
      marginBottom: 12,
    },
    button: {
      backgroundColor: colors.control,
      paddingVertical: 14,
      paddingHorizontal: 20,
      borderRadius: 8,
      alignItems: 'center',
      marginTop: 8,
    },
    buttonDanger: {
      backgroundColor: colors.dangerControl,
    },
    buttonText: {
      color: colors.text,
      fontWeight: '600',
    },
    linkButton: {
      marginTop: 8,
    },
    linkText: {
      color: colors.accent,
      fontWeight: '600',
    },
  });
