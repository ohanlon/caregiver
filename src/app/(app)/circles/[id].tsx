import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-provider';
import {
  useCircleInvites,
  useCircleMembers,
  useCreateInvite,
  useDeleteCircle,
  useMyCircles,
  useRemoveMember,
  useRevokeInvite,
  type CircleRole,
} from '@/features/circles/api';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/hooks/use-theme';

function inviteUrl(inviteId: string) {
  if (Platform.OS === 'web') {
    return `${window.location.origin}/invite/${inviteId}`;
  }
  return Linking.createURL(`/invite/${inviteId}`);
}

export default function CircleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { session } = useAuth();

  const { data: memberships } = useMyCircles();
  const circle = memberships?.find((m) => m.circles.id === id)?.circles;
  const myRole = memberships?.find((m) => m.circles.id === id)?.role;
  const canInvite = myRole === 'owner' || myRole === 'editor';

  const { data: members } = useCircleMembers(id);
  const { data: invites } = useCircleInvites(id, canInvite);
  const createInvite = useCreateInvite(id);
  const revokeInvite = useRevokeInvite(id);
  const removeMember = useRemoveMember(id);
  const deleteCircle = useDeleteCircle();

  const [inviteRole, setInviteRole] = useState<Exclude<CircleRole, 'owner'>>('editor');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyLink(inviteId: string) {
    await Clipboard.setStringAsync(inviteUrl(inviteId));
    setCopiedId(inviteId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleRemove(userId: string, name: string) {
    const isSelf = userId === session?.user.id;
    confirmAction({
      title: isSelf ? t('circles.leaveConfirmTitle') : t('circles.removeMemberConfirmTitle', { name }),
      body: isSelf ? t('circles.leaveConfirmBody') : t('circles.removeMemberConfirmBody'),
      actionLabel: isSelf ? t('circles.leaveCircle') : t('circles.removeMember'),
      cancelLabel: t('common.cancel'),
      onConfirm: async () => {
        await removeMember.mutateAsync(userId);
        if (isSelf) {
          router.dismissTo('/');
        }
      },
    });
  }

  function handleDeleteCircle() {
    confirmAction({
      title: t('circles.deleteConfirmTitle'),
      body: t('circles.deleteConfirmBody'),
      actionLabel: t('circles.deleteCircle'),
      cancelLabel: t('common.cancel'),
      onConfirm: async () => {
        await deleteCircle.mutateAsync(id);
        router.dismissTo('/');
      },
    });
  }

  const dateFormat = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: circle?.recipient_name ?? '' }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          {/* Members */}
          <ThemedText type="smallBold" themeColor="textSecondary">
            {t('circles.members')}
          </ThemedText>
          <View style={styles.card}>
            {members?.map((member) => {
              const isSelf = member.user_id === session?.user.id;
              const name = member.profiles.display_name;
              const canRemove =
                (myRole === 'owner' && !isSelf) || (isSelf && member.role !== 'owner');
              return (
                <View
                  key={member.user_id}
                  style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.rowText}>
                    <ThemedText>
                      {name}
                      {isSelf ? ` (${t('circles.you')})` : ''}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t(`circles.role.${member.role}`)}
                    </ThemedText>
                  </View>
                  {canRemove && (
                    <Button
                      title={isSelf ? t('circles.leaveCircle') : t('circles.removeMember')}
                      variant="secondary"
                      onPress={() => handleRemove(member.user_id, name)}
                    />
                  )}
                </View>
              );
            })}
          </View>

          {/* Invites (owners and editors only) */}
          {canInvite && (
            <>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {t('circles.invites')}
              </ThemedText>
              <View style={styles.card}>
                <View style={styles.roleToggle}>
                  {(['editor', 'viewer'] as const).map((role) => (
                    <Button
                      key={role}
                      title={t(role === 'editor' ? 'circles.inviteRoleEditor' : 'circles.inviteRoleViewer')}
                      variant={inviteRole === role ? 'primary' : 'secondary'}
                      onPress={() => setInviteRole(role)}
                    />
                  ))}
                </View>
                <Button
                  title={t('circles.createInvite')}
                  onPress={() => createInvite.mutate(inviteRole)}
                  loading={createInvite.isPending}
                />

                {!!invites?.length && (
                  <>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('circles.pendingInvites')}
                    </ThemedText>
                    {invites.map((invite) => (
                      <View
                        key={invite.id}
                        style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                        <View style={styles.rowText}>
                          <ThemedText type="small">{t(`circles.role.${invite.role}`)}</ThemedText>
                          <ThemedText type="small" themeColor="textSecondary">
                            {t('circles.inviteExpires', {
                              date: dateFormat.format(new Date(invite.expires_at)),
                            })}
                          </ThemedText>
                        </View>
                        <Button
                          title={copiedId === invite.id ? t('circles.copied') : t('circles.copyLink')}
                          variant="secondary"
                          onPress={() => copyLink(invite.id)}
                        />
                        <Button
                          title={t('circles.revokeInvite')}
                          variant="secondary"
                          onPress={() => revokeInvite.mutate(invite.id)}
                        />
                      </View>
                    ))}
                  </>
                )}
              </View>
            </>
          )}

          {myRole === 'owner' && (
            <Button
              title={t('circles.deleteCircle')}
              variant="destructive"
              onPress={handleDeleteCircle}
              loading={deleteCircle.isPending}
            />
          )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    alignItems: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 480),
    gap: Spacing.three,
  },
  card: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  rowText: {
    flex: 1,
  },
  roleToggle: {
    gap: Spacing.two,
  },
});
