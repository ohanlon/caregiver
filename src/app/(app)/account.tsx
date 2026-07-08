import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

export default function AccountScreen() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [deleting, setDeleting] = useState(false);

  function confirmDelete() {
    if (Platform.OS === 'web') {
      // Alert.alert is a no-op on web
      if (window.confirm(`${t('account.deleteConfirmTitle')}\n\n${t('account.deleteConfirmBody')}`)) {
        deleteAccount();
      }
      return;
    }
    Alert.alert(t('account.deleteConfirmTitle'), t('account.deleteConfirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('account.deleteConfirmAction'), style: 'destructive', onPress: deleteAccount },
    ]);
  }

  async function deleteAccount() {
    setDeleting(true);
    const { error } = await supabase.rpc('delete_account');
    if (error) {
      setDeleting(false);
      const message = t('common.error');
      if (Platform.OS === 'web') {
        window.alert(message);
      } else {
        Alert.alert(message);
      }
      return;
    }
    await supabase.auth.signOut();
  }

  return (
    <ThemedView style={styles.container}>
      <View style={styles.content}>
        <ThemedText themeColor="textSecondary">{session?.user.email}</ThemedText>

        <Button
          title={t('auth.signOut')}
          variant="secondary"
          onPress={() => supabase.auth.signOut()}
        />
        <Button
          title={t('account.deleteAccount')}
          variant="destructive"
          onPress={confirmDelete}
          loading={deleting}
        />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.four,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 420),
    gap: Spacing.three,
  },
});
