import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { Layout } from '../constants/Layout';

/**
 * Screen — base layout wrapper for all app screens.
 * Provides safe area, background color, optional title and a scrollable body.
 *
 * @param {Object} props
 * @param {string} [props.title]        - screen title (rendered at top)
 * @param {React.ReactNode} props.children
 * @param {boolean} [props.scroll]      - wrap children in ScrollView (default true)
 * @param {import('react-native').ViewStyle} [props.style] - body style override
 */
export default function Screen({ title, children, scroll = true, style, edges = ['top'] }) {
  const { theme } = useTheme();
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={edges}>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        {title ? <Text style={[styles.title, { color: theme.onBackground }]}>{title}</Text> : null}
        {scroll ? (
          <ScrollView
            style={styles.body}
            contentContainerStyle={[styles.bodyContent, style]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.body, styles.bodyContent, style]}>{children}</View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  title: {
    fontSize: Layout.fontXl,
    fontWeight: '700',
    paddingHorizontal: Layout.md,
    paddingTop: Layout.md,
    paddingBottom: Layout.xs,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: Layout.md,
    paddingBottom: Layout.xxl,
    flexGrow: 1,
  },
});