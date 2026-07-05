import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../api/client';
import { theme } from '../../theme/theme';
import { useAppSelector } from '../../store/hooks';

interface DeletionRequest {
  _id: string;
  leadId: string;
  leadName: string;
  requestedBy: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  approvals: Array<{
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  }>;
  requiredVotes: number;
  status: string;
  createdAt: string;
}

export default function DeletionApprovalsScreen() {
  const router = useRouter();
  const { user } = useAppSelector((state) => state.auth);
  const [requests, setRequests] = useState<DeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState<string | null>(null);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/leads/delete-requests');
      setRequests(Array.isArray(res.data) ? res.data : (res.data?.data || []));
    } catch (err: any) {
      console.log('Error fetching delete requests', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApprove = async (requestId: string) => {
    try {
      setVotingId(requestId);
      const res = await apiClient.post(`/leads/delete-requests/${requestId}/approve`);
      Alert.alert('Success', res.data?.message || 'Vote registered successfully');
      fetchRequests();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit vote');
    } finally {
      setVotingId(null);
    }
  };

  const renderItem = ({ item }: { item: DeletionRequest }) => {
    const requesterName = item.requestedBy ? `${item.requestedBy.firstName} ${item.requestedBy.lastName}` : 'System';
    const hasVoted = item.approvals.some((voter) => voter._id === user?.id);
    const votesCount = item.approvals.length;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.leadName}>{item.leadName}</Text>
            <Text style={styles.cardSubtitle}>Requested by: {requesterName}</Text>
          </View>
          <View style={styles.votesBadge}>
            <Text style={styles.votesText}>
              {votesCount} / {item.requiredVotes} Votes
            </Text>
          </View>
        </View>

        <Text style={styles.votersListTitle}>Approvals received from:</Text>
        {item.approvals.length > 0 ? (
          <View style={styles.votersContainer}>
            {item.approvals.map((voter) => (
              <View key={voter._id} style={styles.voterChip}>
                <Ionicons name="checkmark-circle" size={14} color={theme.colors.success || '#4caf50'} />
                <Text style={styles.voterName}>
                  {voter.firstName} {voter.lastName}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.noVotesText}>No approvals yet.</Text>
        )}

        <View style={styles.actionsRow}>
          {hasVoted ? (
            <View style={styles.votedIndicator}>
              <Ionicons name="checkmark-done" size={16} color={theme.colors.text.secondary} />
              <Text style={styles.votedText}>You approved this request</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.approveBtn}
              onPress={() => handleApprove(item._id)}
              disabled={votingId === item._id}
            >
              {votingId === item._id ? (
                <ActivityIndicator color={theme.colors.text.inverse} size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={16} color={theme.colors.text.inverse} />
                  <Text style={styles.approveBtnText}>Approve Deletion</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backIcon}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Deletion Approvals</Text>
        <TouchableOpacity onPress={fetchRequests} style={styles.backIcon}>
          <Ionicons name="refresh-outline" size={22} color={theme.colors.text.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onRefresh={fetchRequests}
          refreshing={loading}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="shield-checkmark-outline" size={48} color={theme.colors.text.secondary} style={{ marginBottom: 10 }} />
              <Text style={styles.emptyText}>No pending deletion approvals</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    paddingTop: theme.spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backIcon: {
    padding: 4,
  },
  headerTitle: {
    ...theme.typography.h3,
    color: theme.colors.text.primary,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: theme.spacing.md,
  },
  card: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.small,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  leadName: {
    ...theme.typography.h3,
    color: theme.colors.text.primary,
  },
  cardSubtitle: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  votesBadge: {
    backgroundColor: theme.colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.spacing.xs,
  },
  votesText: {
    ...theme.typography.caption,
    fontWeight: 'bold',
    color: theme.colors.primary,
  },
  votersListTitle: {
    ...theme.typography.bodySmall,
    fontWeight: 'bold',
    color: theme.colors.text.secondary,
    marginBottom: 6,
  },
  votersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: theme.spacing.md,
  },
  voterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceHighlight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  voterName: {
    ...theme.typography.caption,
    color: theme.colors.text.primary,
  },
  noVotesText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    fontStyle: 'italic',
    marginBottom: theme.spacing.md,
  },
  actionsRow: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing.md,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  approveBtn: {
    backgroundColor: theme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: theme.spacing.xs,
  },
  approveBtnText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.inverse,
    fontWeight: 'bold',
  },
  votedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  votedText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
  },
  emptyContainer: {
    padding: theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  emptyText: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
});
