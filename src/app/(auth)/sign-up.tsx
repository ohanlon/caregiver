import { getLocales } from 'expo-localization';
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

export default function SignUpScreen() {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSignUp() {
    if (!displayName.trim() || !email.trim() || !password) {
      setError(t('auth.errors.missingFields'));
      return;
    }
    if (password.length < 8) {
      setError(t('auth.errors.weakPassword'));
      return;
    }
    setError(null);
    setSubmitting(true);
    const { error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          display_name: displayName.trim(),
          locale: getLocales()[0]?.languageCode ?? 'en',
        },
      },
    });
    setSubmitting(false);
    if (signUpError) {
      setError(
        signUpError.code === 'user_already_exists'
          ? t('auth.errors.emailTaken')
          : signUpError.code === 'weak_password'
            ? t('auth.errors.weakPassword')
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
          <ThemedText type="subtitle">{t('auth.signUp.title')}</ThemedText>
          <ThemedText themeColor="textSecondary">{t('auth.signUp.subtitle')}</ThemedText>

          <TextField
            label={t('auth.fields.displayName')}
            placeholder={t('auth.fields.displayNamePlaceholder')}
            value={displayName}
            onChangeText={setDisplayName}
            autoComplete="name"
          />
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
            autoComplete="new-password"
            onSubmitEditing={handleSignUp}
          />

          {error && <ThemedText style={styles.error}>{error}</ThemedText>}

          <Button title={t('auth.signUp.submit')} onPress={handleSignUp} loading={submitting} />

          <ThemedText type="small" themeColor="textSecondary" style={styles.legal}>
            {t('auth.signUp.legalNotice')}
          </ThemedText>

          <View style={styles.switchRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('auth.signUp.hasAccount')}
            </ThemedText>
            <Link href="/sign-in">
              <ThemedText type="linkPrimary">{t('auth.signUp.goToSignIn')}</ThemedText>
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
  legal: {
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
