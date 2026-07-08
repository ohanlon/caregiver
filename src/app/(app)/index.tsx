import { Link, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

export default function HomeScreen() {
  const { t } = useTranslation();

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/account">
              <ThemedText type="linkPrimary">{t('account.title')}</ThemedText>
            </Link>
          ),
        }}
      />
      <View style={styles.content}>
        <ThemedText type="default">{t('home.emptyState')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
          {t('home.emptyStateHint')}
        </ThemedText>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    maxWidth: Math.min(MaxContentWidth, 420),
    alignItems: 'center',
    gap: Spacing.two,
  },
  hint: {
    textAlign: 'center',
  },
});
