import { Link } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSignIn() {
    if (!email.trim() || !password) {
      setError(t('auth.errors.missingFields'));
      return;
    }
    setError(null);
    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);
    if (signInError) {
      setError(
        signInError.code === 'invalid_credentials'
          ? t('auth.errors.invalidCredentials')
          : t('common.error'),
      );
    }
    // On success the auth listener flips the protected route — no navigation needed.
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.form}>
          <ThemedText type="subtitle">{t('auth.signIn.title')}</ThemedText>
          <ThemedText themeColor="textSecondary">{t('auth.signIn.subtitle')}</ThemedText>

          <TextField
            label={t('auth.fields.email')}
            placeholder={t('auth.fields.emailPlaceholder')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
          <TextField
            label={t('auth.fields.password')}
            placeholder={t('auth.fields.passwordPlaceholder')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            onSubmitEditing={handleSignIn}
          />

          {error && <ThemedText style={styles.error}>{error}</ThemedText>}

          <Button title={t('auth.signIn.submit')} onPress={handleSignIn} loading={submitting} />

          <View style={styles.switchRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('auth.signIn.noAccount')}
            </ThemedText>
            <Link href="/sign-up">
              <ThemedText type="linkPrimary">{t('auth.signIn.goToSignUp')}</ThemedText>
            </Link>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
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
  switchRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
