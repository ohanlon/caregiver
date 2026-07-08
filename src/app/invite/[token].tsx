import { Link, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-provider';
import { useAcceptInvite, useInvitePreview } from '@/features/circles/api';
import { setPendingInvite } from '@/features/circles/pending-invite';

export default function InviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { session, isLoading } = useAuth();
  const { data: invite, isPending: previewLoading } = useInvitePreview(token);
  const acceptInvite = useAcceptInvite();
  const [error, setError] = useState<string | null>(null);

  // Signed-out users go through auth first; stash the token so the home
  // screen can bring them straight back here afterwards.
  useEffect(() => {
    if (!isLoading && !session && token) {
      setPendingInvite(token);
    }
  }, [isLoading, session, token]);

  async function handleJoin() {
    try {
      const circleId = await acceptInvite.mutateAsync(token);
      router.replace(`/circles/${circleId}`);
    } catch {
      setError(t('invite.invalid'));
    }
  }

  if (isLoading || previewLoading) {
    return null;
  }

  const invalid = !invite || !invite.is_valid;

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ headerShown: true, title: t('invite.title') }} />
      <View style={styles.container}>
        <View style={styles.content}>
          {invalid || error ? (
            <ThemedText style={styles.center}>{error ?? t('invite.invalid')}</ThemedText>
          ) : (
            <>
              <ThemedText type="subtitle" style={styles.center}>
                {t('invite.title')}
              </ThemedText>
              <ThemedText style={styles.center}>
                {t('invite.body', {
                  name: invite.recipient_name,
                  role: t(`circles.role.${invite.role}`),
                })}
              </ThemedText>

              {session ? (
                <Button
                  title={t('invite.join')}
                  onPress={handleJoin}
                  loading={acceptInvite.isPending}
                />
              ) : (
                <>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                    {t('invite.signUpPrompt')}
                  </ThemedText>
                  <Link href="/sign-up" asChild>
                    <Button title={t('invite.goToSignUp')} />
                  </Link>
                  <Link href="/sign-in" asChild>
                    <Button title={t('invite.goToSignIn')} variant="secondary" />
                  </Link>
                </>
              )}
            </>
          )}
        </View>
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
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 420),
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});
