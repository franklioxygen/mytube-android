/**
 * Root error boundary. Catches render-time exceptions so the whole tree
 * does not unmount to a white screen on a single broken screen.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { i18n } from '../i18n';
import { useThemedStyles, type AppColors } from '../theme';

interface AppErrorBoundaryState {
  error: Error | null;
}

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

function ErrorFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{i18n.t('shell:errorTitle')}</Text>
      <Text style={styles.message}>{error.message ?? String(error)}</Text>
      <TouchableOpacity
        style={styles.button}
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel={i18n.t('actionRetry')}
      >
        <Text style={styles.buttonText}>{i18n.t('actionRetry')}</Text>
      </TouchableOpacity>
    </View>
  );
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (error == null) return this.props.children;
    return <ErrorFallback error={error} onRetry={this.handleReset} />;
  }
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
      backgroundColor: colors.background,
    },
    title: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '700',
      marginBottom: 12,
      textAlign: 'center',
    },
    message: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 20,
      textAlign: 'center',
    },
    button: {
      backgroundColor: colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 8,
    },
    buttonText: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
  });
