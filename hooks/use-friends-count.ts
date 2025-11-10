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

        // Count mutual follows (friends) - where user follows someone AND they follow back
        const { data: following, error: followingError } = await supabase
          .from('friendships')
          .select('addressee_id')
          .eq('requester_id', user.id)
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
          .eq('addressee_id', user.id)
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

    // Listen for friends events for real-time updates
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

      // Count mutual follows (friends) - where user follows someone AND they follow back
      const { data: following, error: followingError } = await supabase
        .from('friendships')
        .select('addressee_id')
        .eq('requester_id', user.id)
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
        .eq('addressee_id', user.id)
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
