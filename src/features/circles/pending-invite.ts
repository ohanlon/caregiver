import AsyncStorage from '@react-native-async-storage/async-storage';

// When a signed-out user opens an invite link, the token is stashed here so
// the home screen can resume the invite flow right after sign-up/sign-in.

const KEY = 'pendingInviteToken';

export function setPendingInvite(token: string) {
  return AsyncStorage.setItem(KEY, token);
}

export async function consumePendingInvite(): Promise<string | null> {
  const token = await AsyncStorage.getItem(KEY);
  if (token) {
    await AsyncStorage.removeItem(KEY);
  }
  return token;
}
