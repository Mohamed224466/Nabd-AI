import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';

function describeError(error) {
  if (!error) return 'Unknown error';
  return error?.stack || error?.message || String(error);
}

function ErrorFallback({ error, componentStack, onRetry }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const detail = describeError(error);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
      >
        <View style={styles.inner}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={Layout.iconXl}
            color={theme.error}
          />
          <Text style={[styles.title, { color: theme.onSurface }]}>{t('error.title')}</Text>
          <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>{t('error.body')}</Text>
          <View style={[styles.detailBox, { backgroundColor: theme.surfaceVariant, borderColor: theme.border }]}>
            <Text selectable style={[styles.detail, { color: theme.onSurface }]}>
              {detail}
            </Text>
            {componentStack ? (
              <Text selectable style={[styles.detail, styles.componentStack, { color: theme.onSurfaceVariant }]}>
                {componentStack}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel={t('error.retry')}
            style={({ pressed }) => [
              styles.retry,
              { backgroundColor: theme.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={[styles.retryText, { color: theme.onPrimary }]}>{t('error.retry')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * ErrorBoundary — contains a render-time exception to one subtree instead of
 * letting it unmount the whole app.
 *
 * Mount it *inside* ThemeProvider/I18nProvider: the fallback needs their hooks,
 * and a boundary outside them could not render its own recovery UI. The hooks
 * live in ErrorFallback because this component is a class.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, componentStack: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    this.setState({ componentStack: info?.componentStack || null });
    console.error('[ErrorBoundary] caught render error', error, info && info.componentStack);
  }

  handleRetry = () => {
    this.setState({ error: null, componentStack: null });
  };

  render() {
    const { error, componentStack } = this.state;
    if (!error) return this.props.children;
    return <ErrorFallback error={error} componentStack={componentStack} onRetry={this.handleRetry} />;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  inner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Layout.xl,
  },
  title: {
    fontSize: Layout.fontLg,
    fontWeight: '700',
    marginTop: Layout.md,
    textAlign: 'center',
  },
  body: {
    fontSize: Layout.fontSm,
    lineHeight: Layout.fontSm * 1.6,
    marginTop: Layout.xs,
    textAlign: 'center',
  },
  detailBox: {
    alignSelf: 'stretch',
    marginTop: Layout.md,
    padding: Layout.sm,
    borderRadius: Layout.radiusMd,
    borderWidth: 1,
  },
  detail: {
    fontSize: Layout.fontXxs,
    lineHeight: Layout.fontXxs * 1.5,
    fontFamily: 'monospace',
  },
  componentStack: {
    marginTop: Layout.sm,
  },
  retry: {
    marginTop: Layout.lg,
    paddingHorizontal: Layout.xl,
    paddingVertical: Layout.sm,
    borderRadius: Layout.radiusMd,
  },
  retryText: {
    fontSize: Layout.fontMd,
    fontWeight: '600',
  },
});
