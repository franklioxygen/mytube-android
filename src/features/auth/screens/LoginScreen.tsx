/**
 * Login screen: password (admin/visitor) and passkey (when runtime supports it).
 * Per 02-auth-session.md, 04-error-handling.md (waitTime countdown). Phase 10 i18n.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  useWindowDimensions,
  Image,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../core/auth/AuthContext';
import {
  createPasskeyAssertion,
  isPasskeyClientError,
  isPasskeySupported,
} from '../../../core/auth/passkey';
import { AuthRepository } from '../../../core/repositories';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';

type LoginMode = 'admin' | 'visitor';

interface LoginScreenProps {
  onLoginSuccess: () => void;
  onChangeBackendUrl?: () => void;
}

export function LoginScreen({ onLoginSuccess, onChangeBackendUrl }: LoginScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  const {
    role,
    passwordEnabled,
    loading: authConfigLoading,
    error,
    waitTimeMs,
    loginAsAdmin,
    loginAsVisitor,
    startPasskeyAuth,
    loginWithPasskey,
    clearError,
  } = useAuth();

  const [mode, setMode] = useState<LoginMode>('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [waitUntil, setWaitUntil] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [hasPasskeys, setHasPasskeys] = useState<boolean>(false);
  const [passkeyStatusLoaded, setPasskeyStatusLoaded] = useState(false);
  const passkeySupported = isPasskeySupported();

  useEffect(() => {
    if (role) onLoginSuccess();
  }, [role, onLoginSuccess]);

  useEffect(() => {
    if (waitTimeMs == null || waitTimeMs <= 0) return;
    const next = Date.now() + waitTimeMs;
    setWaitUntil(prev => Math.max(prev, next));
  }, [waitTimeMs]);

  useEffect(() => {
    // Timers pause in the background, so count against the clock.
    const secondsLeft = () =>
      Math.max(0, Math.ceil((waitUntil - Date.now()) / 1000));
    setCountdown(secondsLeft());
    if (secondsLeft() === 0) return;
    const timerId = setInterval(() => {
      const next = secondsLeft();
      setCountdown(next);
      if (next === 0) clearInterval(timerId);
    }, 1000);
    return () => clearInterval(timerId);
  }, [waitUntil]);

  useEffect(() => {
    let isCancelled = false;

    const loadPasskeysStatus = async () => {
      try {
        const res = await AuthRepository.getPasskeysExists();
        if (!isCancelled) {
          setHasPasskeys(!!res.exists);
        }
      } catch {
        if (!isCancelled) {
          setHasPasskeys(false);
        }
      } finally {
        if (!isCancelled) {
          setPasskeyStatusLoaded(true);
        }
      }
    };

    loadPasskeysStatus();
    return () => {
      isCancelled = true;
    };
  }, []);

  const handlePasskeyPress = useCallback(async () => {
    if (!passkeySupported) {
      Alert.alert(t('auth:passkeyTitle'), t('auth:passkeyNotSupported'));
      return;
    }
    setPasskeyLoading(true);
    clearError();
    try {
      const begin = await startPasskeyAuth();
      const assertion = await createPasskeyAssertion(begin.options);
      const ok = await loginWithPasskey(assertion, begin.challenge);
      if (ok) {
        onLoginSuccess();
      } else {
        Alert.alert(t('auth:passkeyFailedTitle'), t('auth:passkeyFailedMessage'));
      }
    } catch (e) {
      if (isPasskeyClientError(e)) {
        const message =
          e.code === 'PASSKEY_CANCELLED'
            ? t('auth:passkeyCancelled')
            : e.code === 'PASSKEY_NOT_SUPPORTED'
            ? t('auth:passkeyNotSupported')
            : e.message;
        Alert.alert(t('auth:passkeyTitle'), message);
      } else {
        const err = e as { message?: string };
        Alert.alert(t('auth:passkeyErrorTitle'), err.message ?? t('auth:passkeyErrorFallback'));
      }
    } finally {
      setPasskeyLoading(false);
    }
  }, [startPasskeyAuth, loginWithPasskey, onLoginSuccess, clearError, passkeySupported, t]);

  const handleModeChange = (nextMode: LoginMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setPassword('');
    clearError();
  };

  const handleChangeBackendUrl = () => {
    Alert.alert(
      t('auth:changeBackendTitle'),
      t('auth:changeBackendMessage'),
      [
        { text: t('actionCancel'), style: 'cancel' },
        {
          text: t('auth:changeBackendConfirm'),
          style: 'destructive',
          onPress: onChangeBackendUrl,
        },
      ]
    );
  };

  const handleSubmit = async () => {
    if (!password.trim() || countdown > 0 || submitting) return;
    setSubmitting(true);
    clearError();
    const ok =
      mode === 'admin'
        ? await loginAsAdmin(password)
        : await loginAsVisitor(password);
    setSubmitting(false);
    if (ok) onLoginSuccess();
  };

  const visitorEnabled =
    passwordEnabled?.visitorUserEnabled ?? passwordEnabled?.isVisitorPasswordSet ?? false;
  const passwordAllowed =
    passwordEnabled?.passwordLoginAllowed ?? passwordEnabled?.enabled ?? true;
  const websiteName = passwordEnabled?.websiteName?.trim() || 'MyTube';

  const showPasskeyButton =
    passkeyStatusLoaded && hasPasskeys && passkeySupported;
  const showPasskeyUnsupported =
    passwordAllowed && passkeyStatusLoaded && hasPasskeys && !passkeySupported;
  const showSecondarySection =
    showPasskeyButton || showPasskeyUnsupported || onChangeBackendUrl != null;

  if (authConfigLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.brandText} />
        <Text style={styles.loadingText}>{t('loading')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isTablet && styles.scrollTablet,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.inner, isTablet && styles.innerTablet]}>

          {/* Logo + App name */}
          <View style={styles.logoRow}>
            <Image
              source={require('../../../assets/logo.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
            <Text style={styles.appName}>{websiteName}</Text>
          </View>

          {/* Sign in heading */}
          <View style={styles.headingRow}>
            <Text style={styles.lockIcon}>🔒</Text>
            <Text style={styles.headingText}>{t('auth:signIn')}</Text>
          </View>

          {/* Tabs */}
          {passwordAllowed && visitorEnabled && (
            <View style={styles.tabs}>
              <TouchableOpacity
                style={styles.tab}
                onPress={() => handleModeChange('admin')}
                disabled={submitting}
                activeOpacity={0.7}
              >
                <Text style={[styles.tabText, mode === 'admin' && styles.tabTextActive]}>
                  {t('auth:tabAdmin')}
                </Text>
                {mode === 'admin' && <View style={styles.tabUnderline} />}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.tab}
                onPress={() => handleModeChange('visitor')}
                disabled={submitting}
                activeOpacity={0.7}
              >
                <Text style={[styles.tabText, mode === 'visitor' && styles.tabTextActive]}>
                  {t('auth:tabVisitor')}
                </Text>
                {mode === 'visitor' && <View style={styles.tabUnderline} />}
              </TouchableOpacity>
            </View>
          )}

          {passwordAllowed ? (
            <>
              {/* Password input */}
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.input}
                  placeholder={t('auth:passwordPlaceholder')}
                  placeholderTextColor={colors.textFaint}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  editable={countdown === 0}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  returnKeyType="go"
                  onSubmitEditing={handleSubmit}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(v => !v)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? t('auth:hidePassword') : t('auth:showPassword')
                  }
                >
                  <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁'}</Text>
                </TouchableOpacity>
              </View>

              {error != null && (
                <Text style={styles.errorText}>{error.message}</Text>
              )}

              {countdown > 0 && (
                <Text style={styles.countdownText}>
                  {t('auth:retryIn', { seconds: countdown })}
                </Text>
              )}

              {/* Sign in button */}
              <TouchableOpacity
                style={[
                  styles.signInButton,
                  (countdown > 0 || submitting || !password.trim()) && styles.signInButtonDisabled,
                ]}
                onPress={handleSubmit}
                disabled={countdown > 0 || submitting || !password.trim()}
                activeOpacity={0.8}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.onBrand} />
                ) : (
                  <Text style={styles.signInButtonText}>{t('auth:signIn')}</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.notice}>
              {passkeySupported
                ? t('auth:passwordLoginDisabled')
                : t('auth:signInImpossible')}
            </Text>
          )}

          {/* Secondary actions */}
          {showSecondarySection && (
            <>
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>{t('auth:or')}</Text>
                <View style={styles.dividerLine} />
              </View>

              {showPasskeyButton && (
                <TouchableOpacity
                  style={[styles.outlinedButton, passkeyLoading && styles.outlinedButtonDisabled]}
                  onPress={handlePasskeyPress}
                  disabled={passkeyLoading}
                  activeOpacity={0.7}
                >
                  {passkeyLoading ? (
                    <ActivityIndicator color={colors.brandText} size="small" />
                  ) : (
                    <>
                      <Text style={styles.outlinedButtonIcon}>🖐</Text>
                      <Text style={styles.outlinedButtonText}>{t('auth:passkeyLogin')}</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}

              {showPasskeyUnsupported && (
                <Text style={styles.hint}>{t('auth:passkeysUnsupportedHint')}</Text>
              )}

              {onChangeBackendUrl != null && (
                <TouchableOpacity
                  style={styles.outlinedButton}
                  onPress={handleChangeBackendUrl}
                  activeOpacity={0.7}
                >
                  <Text style={styles.outlinedButtonIcon}>⚙</Text>
                  <Text style={styles.outlinedButtonText}>{t('changeBackendUrl')}</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.authBackground,
    },
    scroll: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: 24,
    },
    scrollTablet: {
      alignItems: 'center',
    },
    inner: {
      width: '100%',
    },
    innerTablet: {
      maxWidth: 480,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.authBackground,
    },
    loadingText: {
      color: colors.textSecondary,
      marginTop: 12,
    },

    // Logo + app name
    logoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 32,
      gap: 10,
    },
    logoImg: {
      width: 48,
      height: 48,
    },
    appName: {
      fontSize: 32,
      fontWeight: '700',
      color: colors.text,
    },

    // Heading
    headingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 28,
      gap: 10,
    },
    lockIcon: {
      fontSize: 24,
    },
    headingText: {
      fontSize: 28,
      fontWeight: '600',
      color: colors.text,
    },

    // Tabs
    tabs: {
      flexDirection: 'row',
      marginBottom: 24,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderFaint,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      paddingBottom: 12,
    },
    tabText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textFaint,
      letterSpacing: 0.5,
    },
    tabTextActive: {
      color: colors.brandText,
    },
    tabUnderline: {
      position: 'absolute',
      bottom: -1,
      left: 0,
      right: 0,
      height: 2,
      backgroundColor: colors.brandText,
      borderRadius: 1,
    },

    // Password input
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      marginBottom: 8,
      backgroundColor: colors.authInput,
    },
    input: {
      flex: 1,
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 16,
      color: colors.text,
    },
    eyeButton: {
      paddingHorizontal: 14,
      paddingVertical: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    eyeIcon: {
      fontSize: 18,
    },

    errorText: {
      color: colors.error,
      marginBottom: 8,
      fontSize: 14,
    },
    countdownText: {
      color: colors.warning,
      marginBottom: 8,
      fontSize: 14,
    },

    // Sign in button
    signInButton: {
      backgroundColor: colors.brand,
      borderRadius: 50,
      paddingVertical: 18,
      alignItems: 'center',
      marginTop: 16,
    },
    signInButtonDisabled: {
      opacity: 0.5,
    },
    signInButtonText: {
      color: colors.onBrand,
      fontSize: 17,
      fontWeight: '700',
      letterSpacing: 0.3,
    },

    // OR divider
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: 24,
      gap: 12,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.borderFaint,
    },
    dividerText: {
      color: colors.textFaint,
      fontSize: 13,
      fontWeight: '600',
      letterSpacing: 1,
    },

    // Outlined buttons (passkey, backend url)
    outlinedButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingVertical: 16,
      marginBottom: 12,
      gap: 10,
    },
    outlinedButtonDisabled: {
      opacity: 0.5,
    },
    outlinedButtonIcon: {
      fontSize: 18,
    },
    outlinedButtonText: {
      color: colors.brandText,
      fontSize: 15,
      fontWeight: '600',
    },

    notice: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
      textAlign: 'center',
    },
    hint: {
      color: colors.textFaint,
      fontSize: 12,
      textAlign: 'center',
      marginTop: 16,
    },
  });
