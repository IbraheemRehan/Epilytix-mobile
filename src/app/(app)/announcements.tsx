import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator, Modal, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { apiClient } from '../../api/client';
import { theme } from '../../theme/theme';
import { useAppSelector } from '../../store/hooks';
import { useAppDispatch } from '../../store/hooks';
import { acknowledgeAnnouncement } from '../../store/slices/notificationsSlice';

interface Announcement {
  _id: string;
  title: string;
  content: string;
  createdBy: {
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
    companyRole?: string;
    role?: string;
  };
  acknowledgedBy: Array<{
    _id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
    companyRole?: string;
  }>;
  createdAt: string;
}

export default function AnnouncementsScreen() {
  const { user } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/users/announcements');
      const data: Announcement[] = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      setAnnouncements(data);
      const latestId = data.length > 0 ? data[0]._id : null;
      // User is looking at the screen — mark as seen with the latest ID persisted
      dispatch(acknowledgeAnnouncement(latestId));
    } catch (err: any) {
      console.log('Error fetching announcements', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const handleCreateAnnouncement = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      Alert.alert('Error', 'Title and content are required');
      return;
    }
    try {
      setSubmitting(true);
      await apiClient.post('/users/announcements', {
        title: newTitle,
        content: newContent,
      });
      Alert.alert('Success', 'Announcement posted successfully and notifications sent.');
      setShowAddModal(false);
      setNewTitle('');
      setNewContent('');
      fetchAnnouncements();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to post announcement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcknowledge = async (id: string) => {
    try {
      const res = await apiClient.post(`/users/announcements/${id}/acknowledge`);
      const data: Announcement[] = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      setAnnouncements(data);
    } catch (err: any) {
      console.log('Error acknowledging announcement', err);
    }
  };

  const showAcknowledgedUsers = (item: Announcement) => {
    if (!item.acknowledgedBy || item.acknowledgedBy.length === 0) return;
    const names = item.acknowledgedBy.map(
      (ackUser) => `${ackUser.firstName} ${ackUser.lastName} (${ackUser.companyRole || 'Founder'})`
    ).join('\n');
    Alert.alert('Acknowledged By', names);
  };

  const renderItem = ({ item }: { item: Announcement }) => {
    const displayRole = item.createdBy?.companyRole || (item.createdBy?.role === 'CEO' ? 'CEO' : 'Founder');
    const hasAcknowledged = item.acknowledgedBy?.some((u) => (u._id || u) === user?._id);
    const ackCount = item.acknowledgedBy?.length || 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardTime}>
            {new Date(item.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
        <Text style={styles.cardContent}>{item.content}</Text>
        <View style={styles.authorRow}>
          <View style={styles.authorMetaLeft}>
            {item.createdBy?.avatar ? (
              <Image
                source={{ uri: item.createdBy.avatar }}
                style={styles.authorAvatar}
                contentFit="cover"
              />
            ) : (
              <Ionicons name="person-circle-outline" size={26} color={theme.colors.text.secondary} />
            )}
            <View style={styles.authorMeta}>
              <Text style={styles.authorName}>{displayRole}</Text>
            </View>
          </View>

          <TouchableOpacity 
            style={[styles.ackButton, hasAcknowledged && styles.ackButtonActive]} 
            onPress={() => handleAcknowledge(item._id)}
          >
            <Ionicons 
              name={hasAcknowledged ? "checkmark-done-circle" : "checkmark-circle-outline"} 
              size={18} 
              color={hasAcknowledged ? theme.colors.primary : theme.colors.text.secondary} 
            />
            <Text style={[styles.ackText, hasAcknowledged && styles.ackTextActive]}>
              {hasAcknowledged ? 'Acknowledged' : 'Acknowledge'}
            </Text>
          </TouchableOpacity>
        </View>

        {item.acknowledgedBy?.length > 0 && (
          <TouchableOpacity 
            style={styles.acknowledgmentsSection}
            onPress={() => showAcknowledgedUsers(item)}
            activeOpacity={0.7}
          >
            <View style={styles.avatarStack}>
              {item.acknowledgedBy.slice(0, 3).map((ackUser, idx) => (
                <View key={ackUser._id || idx} style={[styles.stackAvatarContainer, { marginLeft: idx > 0 ? -8 : 0 }]}>
                  {ackUser.avatar ? (
                    <Image source={{ uri: ackUser.avatar }} style={styles.stackAvatar} />
                  ) : (
                    <View style={[styles.stackAvatar, styles.stackAvatarFallback]}>
                      <Text style={styles.stackAvatarText}>
                        {((ackUser.firstName?.[0] || '') + (ackUser.lastName?.[0] || '')).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
            <Text style={styles.moreAcksText}>
              {item.acknowledgedBy.length === 1 
                ? 'Acknowledged by 1 founder' 
                : `Acknowledged by ${item.acknowledgedBy.length} founders`} • View list
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Announcements</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
          <Ionicons name="add" size={22} color={theme.colors.text.inverse} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={announcements}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onRefresh={fetchAnnouncements}
          refreshing={loading}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="megaphone-outline" size={48} color={theme.colors.text.secondary} style={{ marginBottom: 10 }} />
              <Text style={styles.emptyText}>No announcements found</Text>
            </View>
          }
        />
      )}

      {/* Add Announcement Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Publish Announcement</Text>
              
              <Text style={styles.inputLabel}>Title</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. System Maintenance Schedule"
                placeholderTextColor={theme.colors.text.secondary}
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <Text style={styles.inputLabel}>Content</Text>
              <TextInput
                style={[styles.modalInput, { height: 120, textAlignVertical: 'top' }]}
                placeholder="Write announcement details..."
                placeholderTextColor={theme.colors.text.secondary}
                value={newContent}
                onChangeText={setNewContent}
                multiline
                numberOfLines={5}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleCreateAnnouncement} style={styles.submitBtn} disabled={submitting}>
                  {submitting ? (
                    <ActivityIndicator color={theme.colors.text.inverse} size="small" />
                  ) : (
                    <Text style={styles.submitBtnText}>Publish</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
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
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTitle: {
    ...theme.typography.h3,
    color: theme.colors.text.primary,
    flex: 1,
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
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
    marginBottom: theme.spacing.xs,
  },
  cardTitle: {
    ...theme.typography.h3,
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  cardTime: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
  },
  cardContent: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    lineHeight: 22,
    marginBottom: theme.spacing.md,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing.sm,
  },
  authorMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  authorAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  authorMeta: {
    justifyContent: 'center',
  },
  authorName: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  ackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  ackButtonActive: {
    backgroundColor: theme.colors.primary + '15',
    borderColor: theme.colors.primary,
  },
  ackText: {
    ...theme.typography.caption,
    fontSize: 11,
    color: theme.colors.text.secondary,
  },
  ackTextActive: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
  acknowledgmentsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: theme.spacing.sm,
    backgroundColor: theme.colors.background + '80',
    padding: 8,
    borderRadius: 8,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatarContainer: {
    borderWidth: 1.5,
    borderColor: theme.colors.surface,
    borderRadius: 9,
    overflow: 'hidden',
  },
  stackAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  stackAvatarFallback: {
    backgroundColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackAvatarText: {
    fontSize: 7,
    fontWeight: 'bold',
    color: theme.colors.text.secondary,
  },
  moreAcksText: {
    ...theme.typography.caption,
    fontSize: 11,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  keyboardView: {
    width: '100%',
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.spacing.md,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  modalTitle: {
    ...theme.typography.h3,
    marginBottom: theme.spacing.lg,
  },
  inputLabel: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginBottom: 6,
    fontWeight: 'bold',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.spacing.sm,
    padding: theme.spacing.md,
    ...theme.typography.body,
    marginBottom: theme.spacing.md,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.surfaceHighlight,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  cancelBtn: {
    padding: theme.spacing.md,
  },
  cancelBtnText: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  submitBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.spacing.sm,
  },
  submitBtnText: {
    ...theme.typography.body,
    color: theme.colors.text.inverse,
    fontWeight: 'bold',
  },
});
