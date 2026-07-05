import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, Modal, FlatList } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { apiClient } from '../../../api/client';
import { theme } from '../../../theme/theme';
import { Ionicons } from '@expo/vector-icons';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [founders, setFounders] = useState<any[]>([]);
  const [showAssigneeModal, setShowAssigneeModal] = useState(false);
  const [showPriorityModal, setShowPriorityModal] = useState(false);

  const fetchTaskDetail = async () => {
    try {
      const response = await apiClient.get(`/tasks/${id}`);
      setTask(response.data?.data || response.data);
    } catch (err) {
      console.log('Error fetching task detail', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFounders = async () => {
    try {
      const response = await apiClient.get('/users/founders');
      const data = response.data?.data || response.data || [];
      setFounders(data);
    } catch (err) {
      console.log('Error fetching founders:', err);
    }
  };

  useEffect(() => {
    if (id) {
      fetchTaskDetail();
      fetchFounders();
    }
  }, [id]);

  const handleUpdateStatus = async (newStatus: string) => {
    try {
      setUpdating(true);
      await apiClient.patch(`/tasks/${id}`, { status: newStatus });
      await fetchTaskDetail();
    } catch (err) {
      Alert.alert('Error', 'Failed to update task status');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdatePriority = async (newPriority: string) => {
    try {
      setUpdating(true);
      await apiClient.patch(`/tasks/${id}`, { priority: newPriority });
      setShowPriorityModal(false);
      await fetchTaskDetail();
    } catch (err) {
      Alert.alert('Error', 'Failed to update task priority');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateAssignee = async (newAssigneeId: string) => {
    try {
      setUpdating(true);
      await apiClient.patch(`/tasks/${id}`, { assignee: newAssigneeId });
      setShowAssigneeModal(false);
      await fetchTaskDetail();
    } catch (err) {
      Alert.alert('Error', 'Failed to reassign task');
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    Alert.alert('Confirm Delete', 'Are you sure you want to delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Delete', 
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/tasks/${id}`);
            router.back();
          } catch (err) {
            Alert.alert('Error', 'Failed to delete task');
          }
        }
      }
    ]);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!task) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Task not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isCompleted = task.status === 'COMPLETED';

  // Assignment text
  const creatorName = task.createdBy ? `${task.createdBy.firstName} ${task.createdBy.lastName}` : 'System';
  const assigneeName = task.assignee ? `${task.assignee.firstName} ${task.assignee.lastName}` : 'Unassigned';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backIcon}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Task Details</Text>
        <TouchableOpacity onPress={handleDelete} style={styles.backIcon}>
          <Ionicons name="trash-outline" size={22} color={theme.colors.error} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Assignment Info Banner */}
        <View style={styles.assignmentBanner}>
          <Ionicons name="git-pull-request-outline" size={16} color={theme.colors.primary} />
          <Text style={styles.assignmentText}>
            Assigned by <Text style={styles.boldText}>{creatorName}</Text> to <Text style={styles.boldText}>{assigneeName}</Text>
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, isCompleted && styles.textCompleted]}>{task.title}</Text>
          </View>
          
          <Text style={styles.description}>{task.description || 'No description provided.'}</Text>
          
          <View style={styles.metaContainer}>
            {/* Clickable Priority */}
            <TouchableOpacity 
              style={styles.metaItemClickable} 
              onPress={() => setShowPriorityModal(true)}
              activeOpacity={0.8}
            >
              <View style={styles.metaItemLeft}>
                <Ionicons name="flag-outline" size={18} color={theme.colors.text.secondary} />
                <Text style={styles.metaLabel}>Priority</Text>
              </View>
              <View style={styles.metaItemRight}>
                <Text style={[styles.metaValue, { color: getPriorityColor(task.priority) }]}>
                  {task.priority}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={theme.colors.text.secondary} />
              </View>
            </TouchableOpacity>

            {/* Read-only Assignee */}
            <View style={styles.metaItemStatic}>
              <View style={styles.metaItemLeft}>
                <Ionicons name="person-outline" size={18} color={theme.colors.text.secondary} />
                <Text style={styles.metaLabel}>Assignee</Text>
              </View>
              <View style={styles.metaItemRight}>
                <Text style={styles.metaValue}>{assigneeName}</Text>
              </View>
            </View>

            {task.dueDate && (
              <View style={styles.metaItemStatic}>
                <View style={styles.metaItemLeft}>
                  <Ionicons name="calendar-outline" size={18} color={theme.colors.text.secondary} />
                  <Text style={styles.metaLabel}>Due Date</Text>
                </View>
                <View style={styles.metaItemRight}>
                  <Text style={styles.metaValue}>{new Date(task.dueDate).toLocaleDateString()}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Task Workflow</Text>
          <View style={styles.workflowGrid}>
            {['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((status) => {
              const isActive = task.status === status;
              return (
                <TouchableOpacity
                  key={status}
                  style={[
                    styles.workflowButton,
                    isActive && styles.workflowButtonActive
                  ]}
                  onPress={() => handleUpdateStatus(status)}
                  disabled={updating || isActive}
                >
                  <Text style={[
                    styles.workflowButtonText,
                    isActive && styles.workflowButtonTextActive
                  ]}>
                    {status.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Priority Selection Modal */}
      <Modal visible={showPriorityModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Priority</Text>
            {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((prio) => (
              <TouchableOpacity
                key={prio}
                style={[
                  styles.optionButton,
                  task.priority === prio && styles.optionButtonActive
                ]}
                onPress={() => handleUpdatePriority(prio)}
              >
                <Text style={[
                  styles.optionText,
                  { color: getPriorityColor(prio) },
                  task.priority === prio && styles.optionTextActive
                ]}>
                  {prio}
                </Text>
                {task.priority === prio && (
                  <Ionicons name="checkmark" size={18} color={theme.colors.text.inverse} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setShowPriorityModal(false)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Assignee Selection Modal */}
      <Modal visible={showAssigneeModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reassign Task</Text>
            <FlatList
              data={founders}
              keyExtractor={(item) => item._id}
              style={{ maxHeight: 300 }}
              renderItem={({ item }) => {
                const isAssigned = task.assignee?._id === item._id;
                return (
                  <TouchableOpacity
                    style={[
                      styles.optionButton,
                      isAssigned && styles.optionButtonActive
                    ]}
                    onPress={() => handleUpdateAssignee(item._id)}
                  >
                    <Text style={[
                      styles.optionText,
                      isAssigned && styles.optionTextActive
                    ]}>
                      {item.firstName} {item.lastName} ({item.companyRole || 'Founder'})
                    </Text>
                    {isAssigned && (
                      <Ionicons name="checkmark" size={18} color={theme.colors.text.inverse} />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
            <TouchableOpacity onPress={() => setShowAssigneeModal(false)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const getPriorityColor = (priority: string) => {
  return theme.colors.text.primary;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },
  backIcon: {
    padding: theme.spacing.xs,
  },
  headerTitle: {
    ...theme.typography.h3,
  },
  content: {
    padding: theme.spacing.md,
  },
  assignmentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.surfaceHighlight,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.md,
  },
  assignmentText: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    flex: 1,
  },
  boldText: {
    fontWeight: 'bold',
    color: theme.colors.text.primary,
  },
  card: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.xl,
    borderRadius: theme.spacing.md,
    marginBottom: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.small,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  title: {
    ...theme.typography.h2,
    flex: 1,
  },
  textCompleted: {
    textDecorationLine: 'line-through',
    color: theme.colors.text.secondary,
  },
  description: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.xl,
    lineHeight: 24,
  },
  metaContainer: {
    backgroundColor: theme.colors.surfaceHighlight,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  metaItemClickable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },
  metaItemStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
  },
  metaItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaLabel: {
    ...theme.typography.bodySmall,
    fontWeight: '600',
    color: theme.colors.text.secondary,
  },
  metaItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaValue: {
    ...theme.typography.bodySmall,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
  },
  section: {
    marginBottom: theme.spacing.xl,
  },
  sectionTitle: {
    ...theme.typography.h3,
    marginBottom: theme.spacing.md,
  },
  workflowGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  workflowButton: {
    flex: 1,
    height: 48,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  workflowButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  workflowButtonText: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    fontWeight: 'bold',
  },
  workflowButtonTextActive: {
    color: theme.colors.text.inverse,
  },
  errorText: {
    ...theme.typography.h3,
    color: theme.colors.error,
    marginBottom: theme.spacing.md,
  },
  backButton: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.spacing.sm,
  },
  backButtonText: {
    ...theme.typography.body,
    color: theme.colors.text.inverse,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: theme.spacing.xl,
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
    textAlign: 'center',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceHighlight,
    marginBottom: theme.spacing.sm,
  },
  optionButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  optionText: {
    ...theme.typography.bodySmall,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  optionTextActive: {
    color: theme.colors.text.inverse,
  },
  closeBtn: {
    marginTop: theme.spacing.sm,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  closeBtnText: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
});
