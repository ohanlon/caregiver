import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useCreateCircle } from '@/features/circles/api';

export default function NewCircleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const createCircle = useCreateCircle();
  const [recipientName, setRecipientName] = useState('');
  const [consented, setConsented] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    if (!recipientName.trim()) {
      setError(t('auth.errors.missingFields'));
      return;
    }
    if (!consented) {
      setError(t('circles.consentRequired'));
      return;
    }
    setError(null);
    try {
      const circleId = await createCircle.mutateAsync(recipientName.trim());
      router.dismissTo('/');
      router.push(`/circles/${circleId}`);
    } catch {
      setError(t('common.error'));
    }
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.form}>
          <ThemedText themeColor="textSecondary">{t('circles.createSubtitle')}</ThemedText>

          <TextField
            label={t('circles.recipientNameLabel')}
            placeholder={t('circles.recipientNamePlaceholder')}
            value={recipientName}
            onChangeText={setRecipientName}
          />

          <Checkbox checked={consented} onChange={setConsented} label={t('circles.consentLabel')} />

          {error && <ThemedText style={styles.error}>{error}</ThemedText>}

          <Button
            title={t('circles.createSubmit')}
            onPress={handleCreate}
            loading={createCircle.isPending}
          />
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  form: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 420),
    gap: Spacing.three,
  },
  error: {
    color: '#d93f3f',
  },
});
