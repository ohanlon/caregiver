import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function AppLayout() {
  const { t } = useTranslation();

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('home.title') }} />
      <Stack.Screen name="account" options={{ title: t('account.title') }} />
      <Stack.Screen name="circles/new" options={{ title: t('circles.createTitle') }} />
      <Stack.Screen name="circles/[id]" options={{ title: '' }} />
    </Stack>
  );
}
