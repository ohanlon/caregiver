import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type CircleRole = Database['public']['Enums']['circle_role'];

export function useMyCircles() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['circles'],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('circle_members')
        .select('role, circles(*)')
        .eq('user_id', session!.user.id)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useCircleMembers(circleId: string) {
  return useQuery({
    queryKey: ['members', circleId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('circle_members')
        .select('user_id, role, created_at, profiles(display_name)')
        .eq('circle_id', circleId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useCircleInvites(circleId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['invites', circleId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('circle_invites')
        .select('id, role, expires_at, created_at')
        .eq('circle_id', circleId)
        .is('accepted_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateCircle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (recipientName: string) => {
      const { data, error } = await supabase.rpc('create_circle', {
        p_recipient_name: recipientName,
      });
      if (error) throw error;
      return data; // circle id
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['circles'] }),
  });
}

export function useDeleteCircle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (circleId: string) => {
      const { error } = await supabase.from('circles').delete().eq('id', circleId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['circles'] }),
  });
}

export function useRemoveMember(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from('circle_members')
        .delete()
        .eq('circle_id', circleId)
        .eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', circleId] });
      queryClient.invalidateQueries({ queryKey: ['circles'] });
    },
  });
}

export function useCreateInvite(circleId: string) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (role: Exclude<CircleRole, 'owner'>) => {
      const { data, error } = await supabase
        .from('circle_invites')
        .insert({ circle_id: circleId, role, invited_by: session!.user.id })
        .select('id')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invites', circleId] }),
  });
}

export function useRevokeInvite(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase.from('circle_invites').delete().eq('id', inviteId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invites', circleId] }),
  });
}

export function useInvitePreview(token: string | undefined) {
  return useQuery({
    queryKey: ['invite-preview', token],
    enabled: !!token,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_invite', { p_invite_id: token! });
      if (error) throw error;
      return data[0] ?? null;
    },
  });
}

export function useAcceptInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (token: string) => {
      const { data, error } = await supabase.rpc('accept_invite', { p_invite_id: token });
      if (error) throw error;
      return data; // circle id
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['circles'] }),
  });
}
