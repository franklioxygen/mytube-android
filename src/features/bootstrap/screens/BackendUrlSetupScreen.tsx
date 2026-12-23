import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PasswordEnabledSchema } from '../../../core/api/schemas';
import { unwrap } from '../../../core/api/unwrap';
import {
  isBlockedCleartextUrl,
  normalizeApiBaseUrl,
} from '../../../core/utils/env';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';

const TEST_TIMEOUT_MS = 8000;

type TestState = 'idle' | 'testing' | 'ok' | 'fail';

/** Any site can answer 200; only MyTube answers with this shape. */
async function isMyTubeResponse(res: Response): Promise<boolean> {
  const body = await res.text();
  try {
    return PasswordEnabledSchema.safeParse(unwrap(JSON.parse(body))).success;
  } catch {
    return false;
  }
}

interface BackendUrlSetupScreenProps {
  suggestedUrl: string;
  onSave: (url: string) => void;
}

export function BackendUrlSetupScreen({
  suggestedUrl,
  onSave,
}: BackendUrlSetupScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [inputValue, setInputValue] = useState(suggestedUrl);
  const [touched, setTouched] = useState(false);
  const [testState, setTestState] = useState<TestState>('idle');
  const [testMessage, setTestMessage] = useState('');
  const normalized = useMemo(() => normalizeApiBaseUrl(inputValue), [inputValue]);
  const isCleartextBlocked = isBlockedCleartextUrl(normalized);
  const isValid = normalized.length > 0 && !isCleartextBlocked;
  const hasError = touched && !isValid;
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  const activeTest = useRef<AbortController | null>(null);
  const cancelActiveTest = () => {
    const controller = activeTest.current;
    activeTest.current = null;
    controller?.abort();
  };
  useEffect(() => cancelActiveTest, []);

  const handleInputChange = (value: string) => {
    cancelActiveTest();
    setInputValue(value);
    setTestState('idle');
    setTestMessage('');
  };

  const handleTest = async () => {
    setTouched(true);
    if (!isValid) return;
    activeTest.current?.abort();
    const controller = new AbortController();
    activeTest.current = controller;
    setTestState('testing');
    setTestMessage('');

    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TEST_TIMEOUT_MS);
    let result: { state: TestState; message: string };
    try {
      // Not the shared client: that one always targets the saved backend.
      const res = await fetch(normalized + '/settings/password-enabled', {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) {
        result = { state: 'fail', message: t('bootstrap:testHttpError', { status: res.status }) };
      } else if (await isMyTubeResponse(res)) {
        result = { state: 'ok', message: t('bootstrap:testOk') };
      } else {
        result = { state: 'fail', message: t('bootstrap:testNotMyTube') };
      }
    } catch (e: unknown) {
      const reason = e instanceof Error ? e.message : String(e);
      result = { state: 'fail', message: t('bootstrap:testUnreachable', { reason }) };
    } finally {
      clearTimeout(timeout);
    }

    // The address was edited or the screen closed: the result is stale.
    if (activeTest.current !== controller) return;
    activeTest.current = null;
    if (timedOut) {
      result = { state: 'fail', message: t('bootstrap:testTimedOut') };
    }
    setTestState(result.state);
    setTestMessage(result.message);
  };

  const handleSave = () => {
    setTouched(true);
    if (!isValid) return;
    if (!normalized.startsWith('http://')) {
      onSave(normalized);
      return;
    }
    Alert.alert(
      t('bootstrap:unencryptedTitle'),
      t('bootstrap:unencryptedMessage'),
      [
        { text: t('actionCancel'), style: 'cancel' },
        { text: t('bootstrap:saveAnyway'), onPress: () => onSave(normalized) },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, isTablet && styles.scrollTablet]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.inner, isTablet && styles.innerTablet]}>

          {/* Logo + app name */}
          <View style={styles.logoRow}>
            <Image
              source={require('../../../assets/logo.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
            <Text style={styles.appName}>MyTube</Text>
          </View>

          {/* Heading */}
          <View style={styles.headingRow}>
            <Text style={styles.headingIcon}>⚙</Text>
            <Text style={styles.headingText}>{t('bootstrap:title')}</Text>
          </View>

          <Text style={styles.subtitle}>{t('bootstrap:subtitle')}</Text>

          {/* URL input */}
          <View style={[styles.inputWrapper, hasError && styles.inputWrapperError]}>
            <TextInput
              style={styles.input}
              value={inputValue}
              onChangeText={handleInputChange}
              placeholder="https://example.com/api"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </View>

          {hasError && (
            <Text style={styles.errorText}>
              {isCleartextBlocked
                ? t('bootstrap:errorCleartext')
                : t('bootstrap:errorInvalidUrl')}
            </Text>
          )}

          {/* Test result */}
          {testState !== 'idle' && (
            <View style={[
              styles.testResult,
              testState === 'ok' && styles.testResultOk,
              testState === 'fail' && styles.testResultFail,
            ]}>
              {testState === 'testing' ? (
                <ActivityIndicator size="small" color={colors.brandText} />
              ) : (
                <Text style={[
                  styles.testResultText,
                  testState === 'ok' && styles.testResultTextOk,
                  testState === 'fail' && styles.testResultTextFail,
                ]}>
                  {testState === 'ok' ? '✓ ' : '✗ '}{testMessage}
                </Text>
              )}
            </View>
          )}

          {/* Button row */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.testButton, !inputValue.trim() && styles.testButtonDisabled]}
              onPress={handleTest}
              activeOpacity={0.8}
              disabled={testState === 'testing'}
            >
              {testState === 'testing' ? (
                <ActivityIndicator size="small" color={colors.brandText} />
              ) : (
                <Text style={styles.testButtonText}>{t('bootstrap:test')}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveButton, !inputValue.trim() && styles.saveButtonDisabled]}
              onPress={handleSave}
              activeOpacity={0.8}
            >
              <Text style={styles.saveButtonText}>{t('bootstrap:saveAndContinue')}</Text>
            </TouchableOpacity>
          </View>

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

    // Logo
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
      marginBottom: 12,
      gap: 10,
    },
    headingIcon: {
      fontSize: 24,
    },
    headingText: {
      fontSize: 28,
      fontWeight: '600',
      color: colors.text,
    },

    subtitle: {
      color: colors.textFaint,
      fontSize: 14,
      textAlign: 'center',
      marginBottom: 28,
    },

    // Input
    inputWrapper: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      backgroundColor: colors.authInput,
      marginBottom: 8,
    },
    inputWrapperError: {
      borderColor: colors.error,
    },
    input: {
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 15,
      color: colors.text,
    },
    errorText: {
      color: colors.error,
      fontSize: 12,
      marginBottom: 8,
    },

    // Test result
    testResult: {
      borderRadius: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      marginBottom: 12,
      alignItems: 'center',
      backgroundColor: colors.authPanel,
    },
    testResultOk: {
      backgroundColor: colors.successResult,
    },
    testResultFail: {
      backgroundColor: colors.errorResult,
    },
    testResultText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    testResultTextOk: {
      color: colors.success,
    },
    testResultTextFail: {
      color: colors.error,
    },

    // Button row
    buttonRow: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 16,
    },

    // Test button
    testButton: {
      borderWidth: 1.5,
      borderColor: colors.brandText,
      borderRadius: 50,
      paddingVertical: 18,
      paddingHorizontal: 28,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 80,
    },
    testButtonDisabled: {
      opacity: 0.4,
    },
    testButtonText: {
      color: colors.brandText,
      fontSize: 17,
      fontWeight: '700',
    },

    // Save button
    saveButton: {
      flex: 1,
      backgroundColor: colors.brand,
      borderRadius: 50,
      paddingVertical: 18,
      alignItems: 'center',
    },
    saveButtonDisabled: {
      opacity: 0.5,
    },
    saveButtonText: {
      color: colors.onBrand,
      fontSize: 17,
      fontWeight: '700',
      letterSpacing: 0.3,
    },
  });
