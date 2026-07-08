import { Link, Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useMyCircles } from '@/features/circles/api';
import { consumePendingInvite } from '@/features/circles/pending-invite';
import { useTheme } from '@/hooks/use-theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data: memberships, isPending } = useMyCircles();

  // Resume an invite the user opened before they had an account.
  useEffect(() => {
    consumePendingInvite().then((token) => {
      if (token) {
        router.push(`/invite/${token}`);
      }
    });
  }, [router]);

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
        {!isPending && memberships?.length === 0 && (
          <View style={styles.empty}>
            <ThemedText>{t('home.emptyState')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.emptyHint}>
              {t('home.emptyStateHint')}
            </ThemedText>
          </View>
        )}

        {!!memberships?.length && (
          <FlatList
            data={memberships}
            keyExtractor={(m) => m.circles.id}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <ThemedText type="smallBold" themeColor="textSecondary">
                {t('circles.yourCircles')}
              </ThemedText>
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => router.push(`/circles/${item.circles.id}`)}
                style={({ pressed }) => [
                  styles.circleRow,
                  { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
                ]}>
                <ThemedText type="default">{item.circles.recipient_name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t(`circles.role.${item.role}`)}
                </ThemedText>
              </Pressable>
            )}
          />
        )}

        <Button title={t('circles.createButton')} onPress={() => router.push('/circles/new')} />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 480),
    gap: Spacing.four,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  emptyHint: {
    textAlign: 'center',
  },
  list: {
    gap: Spacing.two,
  },
  circleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
  },
});
