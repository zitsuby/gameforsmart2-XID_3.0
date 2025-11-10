import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';
import { friendsEvents } from '@/lib/friends-events';

export function useFollowsCount() {
  const { user } = useAuth();
  const [followsCount, setFollowsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchFriendsCount = async () => {
      if (!user?.id) {
        setFollowsCount(0);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Get user's XID from profiles table
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('auth_user_id', user.id)
          .single();

        if (profileError || !profileData) {
          console.error('Profile not found:', profileError);
          setFollowsCount(0);
          setLoading(false);
          return;
        }

        const userXid = profileData.id;

        // Count mutual follows (friends) - where user follows someone AND they follow back
        const { data: following, error: followingError } = await supabase
          .from('friendships')
          .select('addressee_id')
          .eq('requester_id', userXid)
          .eq('status', 'accepted');

        if (followingError) throw followingError;

        if (!following || following.length === 0) {
          setFollowsCount(0);
          setLoading(false);
          return;
        }

        const followingIds = following.map(f => f.addressee_id);

        const { count, error: mutualError } = await supabase
          .from('friendships')
          .select('*', { count: 'exact', head: true })
          .eq('addressee_id', userXid)
          .eq('status', 'accepted')
          .in('requester_id', followingIds);

        if (mutualError) {
          throw mutualError;
        }

        setFollowsCount(count || 0);
      } catch (err) {
        console.error('Error fetching friends count:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch friends count');
        setFollowsCount(0);
      } finally {
        setLoading(false);
      }
    };

    fetchFriendsCount();

    // Setup Realtime subscription for friendships table
    let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
    
    const setupRealtime = async () => {
      if (!user?.id) return;

      // Get user's XID for realtime filtering
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();

      if (!profileData) return;

      const userXid = profileData.id;

      // Subscribe to friendships changes
      realtimeChannel = supabase
        .channel('friendships-changes')
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
            schema: 'public',
            table: 'friendships',
            filter: `requester_id=eq.${userXid}`
          },
          (payload) => {
            console.log('Realtime: Friendship change detected (as requester)', payload);
            refetch();
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'friendships',
            filter: `addressee_id=eq.${userXid}`
          },
          (payload) => {
            console.log('Realtime: Friendship change detected (as addressee)', payload);
            refetch();
          }
        )
        .subscribe();
    };

    setupRealtime();

    // Listen for friends events for real-time updates (legacy support)
    if (user?.id) {
      const unsubscribeAdded = friendsEvents.on('friend_added', (event) => {
        if (event.userId === user.id || event.friendId === user.id) {
          refetch();
        }
      });

      const unsubscribeRemoved = friendsEvents.on('friend_removed', (event) => {
        if (event.userId === user.id || event.friendId === user.id) {
          refetch();
        }
      });

      const unsubscribeAccepted = friendsEvents.on('request_accepted', (event) => {
        if (event.userId === user.id || event.friendId === user.id) {
          refetch();
        }
      });

      const unsubscribeBlocked = friendsEvents.on('friend_blocked', (event) => {
        if (event.userId === user.id || event.friendId === user.id) {
          refetch();
        }
      });

      const unsubscribeUnblocked = friendsEvents.on('friend_unblocked', (event) => {
        if (event.userId === user.id || event.friendId === user.id) {
          refetch();
        }
      });

      return () => {
        // Cleanup realtime subscription
        if (realtimeChannel) {
          supabase.removeChannel(realtimeChannel);
        }
        
        // Cleanup event listeners
        unsubscribeAdded();
        unsubscribeRemoved();
        unsubscribeAccepted();
        unsubscribeBlocked();
        unsubscribeUnblocked();
      };
    }
  }, [user?.id]);

  const refetch = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      setError(null);

      // Get user's XID from profiles table
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();

      if (profileError || !profileData) {
        console.error('Profile not found:', profileError);
        setFollowsCount(0);
        return;
      }

      const userXid = profileData.id;

      // Count mutual follows (friends) - where user follows someone AND they follow back
      const { data: following, error: followingError } = await supabase
        .from('friendships')
        .select('addressee_id')
        .eq('requester_id', userXid)
        .eq('status', 'accepted');

      if (followingError) throw followingError;

      if (!following || following.length === 0) {
        setFollowsCount(0);
        return;
      }

      const followingIds = following.map(f => f.addressee_id);

      const { count, error: mutualError } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('addressee_id', userXid)
        .eq('status', 'accepted')
        .in('requester_id', followingIds);

      if (mutualError) {
        throw mutualError;
      }

      setFollowsCount(count || 0);
    } catch (err) {
      console.error('Error refetching friends count:', err);
      setError(err instanceof Error ? err.message : 'Failed to refetch friends count');
    } finally {
      setLoading(false);
    }
  };

  return {
    followsCount,
    loading,
    error,
    refetch
  };
}
