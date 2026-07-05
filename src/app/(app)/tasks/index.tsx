import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Modal, TextInput, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { apiClient } from '../../../api/client';
import { theme } from '../../../theme/theme';
import { useAppDispatch } from '../../../store/hooks';
import { persistMarkTabSeen } from '../../../store/slices/notificationsSlice';

export default function TasksScreen() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const dispatch = useAppDispatch();

  const [showAddModal, setShowAddModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [founders, setFounders] = useState<any[]>([]);
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showFounderPicker, setShowFounderPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      dispatch(persistMarkTabSeen('tasks'));
      const response = await apiClient.get('/tasks');
      let resData = response.data;
      if (resData && resData.data) {
        resData = resData.data;
      }
      const items = Array.isArray(resData) ? resData : (resData.items || []);
      setTasks(items);
    } catch (err) {
      console.log('Error fetching tasks', err);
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
    fetchTasks();
    fetchFounders();
  }, []);

  const handleAddTask = async () => {
    if (!newTaskTitle) {
      Alert.alert('Error', 'Task title is required');
      return;
    }
    try {
      setSubmitting(true);
      await apiClient.post('/tasks', {
        title: newTaskTitle,
        description: newTaskDesc,
        isPrivate,
        assignee: selectedAssignee || undefined,
        dueDate: dueDate ? dueDate.toISOString() : undefined,
      });
      setShowAddModal(false);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setIsPrivate(false);
      setSelectedAssignee('');
      setDueDate(null);
      fetchTasks();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to add task');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleTaskCompletion = async (taskId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
      await apiClient.patch(`/tasks/${taskId}`, { status: newStatus });
      fetchTasks();
    } catch (err) {
      Alert.alert('Error', 'Failed to update task');
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    const isCompleted = item.status === 'COMPLETED';
    const creatorName = item.createdBy ? `${item.createdBy.firstName} ${item.createdBy.lastName[0]}.` : 'System';
    const assigneeName = item.assignee ? `${item.assignee.firstName} ${item.assignee.lastName[0]}.` : 'Unassigned';

    return (
      <TouchableOpacity 
        style={[styles.card, isCompleted && styles.cardCompleted]} 
        onPress={() => router.push(`/(app)/tasks/${item._id}` as any)}
      >
        <TouchableOpacity style={styles.checkbox} onPress={() => toggleTaskCompletion(item._id, item.status)}>
          <Ionicons 
            name={isCompleted ? "checkmark-circle" : "ellipse-outline"} 
            size={22} 
            color={isCompleted ? theme.colors.text.primary : theme.colors.text.secondary} 
          />
        </TouchableOpacity>
        
        <View style={styles.cardContent}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            {item.isPrivate ? <Ionicons name="lock-closed" size={12} color={theme.colors.text.secondary} /> : null}
            <Text style={[styles.taskTitle, isCompleted && styles.textCompleted]}>
              {item.title}
            </Text>
          </View>
          {item.description ? (
            <Text style={[styles.taskDesc, isCompleted && styles.textCompleted]} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}

          {/* Assigner / Assignee mini description */}
          <Text style={styles.assignmentMiniText}>
            Assigned by <Text style={styles.boldText}>{creatorName}</Text> to <Text style={styles.boldText}>{assigneeName}</Text>
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.priority}</Text>
            </View>
            {item.dueDate && (
              <View style={styles.metaBadge}>
                <Ionicons name="calendar-outline" size={11} color={theme.colors.text.secondary} />
                <Text style={styles.metaBadgeText}>
                  {new Date(item.dueDate).toLocaleDateString()}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>My Tasks</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
          <Ionicons name="add" size={24} color={theme.colors.text.inverse} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onRefresh={fetchTasks}
          refreshing={loading}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="checkbox-outline" size={48} color={theme.colors.text.secondary} />
              <Text style={styles.emptyText}>No tasks found</Text>
            </View>
          }
        />
      )}

      {/* Add Task Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add New Task</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }} contentContainerStyle={{ paddingBottom: 10 }}>
              <Text style={styles.inputLabel}>Task Title *</Text>
              <TextInput 
                style={styles.modalInput} 
                placeholder="Task Title" 
                placeholderTextColor={theme.colors.text.secondary} 
                value={newTaskTitle} 
                onChangeText={setNewTaskTitle} 
              />
              
              <Text style={styles.inputLabel}>Description</Text>
              <TextInput 
                style={[styles.modalInput, { height: 70 }]} 
                placeholder="Description (Optional)" 
                placeholderTextColor={theme.colors.text.secondary} 
                value={newTaskDesc} 
                onChangeText={setNewTaskDesc} 
                multiline 
              />

              <Text style={styles.inputLabel}>Assign to (Co-founder / CEO)</Text>
              <TouchableOpacity 
                style={styles.pickerButton} 
                onPress={() => setShowFounderPicker(!showFounderPicker)}
              >
                <Text style={styles.pickerButtonText}>
                  {selectedAssignee 
                    ? founders.find(f => f._id === selectedAssignee)?.firstName + ' ' + founders.find(f => f._id === selectedAssignee)?.lastName
                    : 'Myself (Default)'}
                </Text>
                <Ionicons name={showFounderPicker ? "chevron-up" : "chevron-down"} size={16} color={theme.colors.text.secondary} />
              </TouchableOpacity>

              {showFounderPicker && (
                <View style={styles.founderList}>
                  <TouchableOpacity 
                    style={[styles.founderItem, !selectedAssignee && styles.founderItemActive]}
                    onPress={() => {
                      setSelectedAssignee('');
                      setShowFounderPicker(false);
                    }}
                  >
                    <Text style={[styles.founderItemText, !selectedAssignee && styles.founderItemTextActive]}>
                      Myself (Default)
                    </Text>
                  </TouchableOpacity>
                  {founders.map((f) => (
                    <TouchableOpacity 
                      key={f._id}
                      style={[styles.founderItem, selectedAssignee === f._id && styles.founderItemActive]}
                      onPress={() => {
                        setSelectedAssignee(f._id);
                        setShowFounderPicker(false);
                      }}
                    >
                      <Text style={[styles.founderItemText, selectedAssignee === f._id && styles.founderItemTextActive]}>
                        {f.firstName} {f.lastName} ({f.companyRole || f.role})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <Text style={styles.inputLabel}>Deadline / Due Date</Text>
              <TouchableOpacity 
                style={styles.pickerButton} 
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={styles.pickerButtonText}>
                  {dueDate ? dueDate.toLocaleDateString() : 'No Deadline'}
                </Text>
                <Ionicons name="calendar-outline" size={16} color={theme.colors.text.secondary} />
              </TouchableOpacity>

              {showDatePicker && (
                <DateTimePicker
                  value={dueDate || new Date()}
                  mode="date"
                  display="default"
                  minimumDate={new Date()}
                  onChange={(event, selectedDate) => {
                    setShowDatePicker(false);
                    if (selectedDate) {
                      setDueDate(selectedDate);
                    }
                  }}
                />
              )}

              <TouchableOpacity 
                style={[styles.privateToggle, { marginTop: 10 }]} 
                onPress={() => setIsPrivate(!isPrivate)}
                activeOpacity={0.8}
              >
                <Ionicons 
                  name={isPrivate ? "lock-closed" : "lock-open-outline"} 
                  size={20} 
                  color={isPrivate ? theme.colors.text.primary : theme.colors.text.secondary} 
                />
                <Text style={[styles.privateToggleText, isPrivate && { color: theme.colors.text.primary }]}>
                  {isPrivate ? "Private Task" : "Public Task"}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAddTask} style={styles.submitBtn} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator color={theme.colors.text.inverse} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Create Task</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// priority color logic removed in favor of strict monochrome

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  headerRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    padding: theme.spacing.md, 
    paddingTop: theme.spacing.xl 
  },
  title: { ...theme.typography.h2 },
  addBtn: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: theme.colors.primary, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: {
    padding: theme.spacing.md,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.small,
  },
  cardCompleted: {
    opacity: 0.7,
  },
  checkbox: {
    marginRight: theme.spacing.md,
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
  },
  taskTitle: {
    ...theme.typography.h3,
    marginBottom: 4,
  },
  taskDesc: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.sm,
  },
  textCompleted: {
    textDecorationLine: 'line-through',
    color: theme.colors.text.secondary,
  },
  metaRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  badge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  badgeText: {
    ...theme.typography.caption,
    color: theme.colors.text.primary,
    fontWeight: 'bold',
    fontSize: 10,
  },
  assignmentMiniText: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.xs,
    fontSize: 12,
  },
  boldText: {
    fontWeight: 'bold',
    color: theme.colors.text.primary,
  },
  emptyContainer: {
    padding: theme.spacing.xl,
    alignItems: 'center',
    marginTop: theme.spacing.xxl,
  },
  emptyText: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.md,
  },
  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: theme.spacing.xl },
  modalCard: { backgroundColor: theme.colors.surface, borderRadius: theme.spacing.md, padding: theme.spacing.xl },
  modalTitle: { ...theme.typography.h3, marginBottom: theme.spacing.lg },
  modalInput: { 
    borderWidth: 1, 
    borderColor: theme.colors.border, 
    borderRadius: theme.spacing.sm, 
    padding: theme.spacing.md, 
    ...theme.typography.body, 
    marginBottom: theme.spacing.md,
    color: theme.colors.text.primary,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.md, marginTop: theme.spacing.md },
  privateToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  privateToggleText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
  },
  cancelBtn: { padding: theme.spacing.md },
  cancelBtnText: { ...theme.typography.body, color: theme.colors.text.secondary },
  submitBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.md, borderRadius: theme.spacing.sm },
  submitBtnText: { ...theme.typography.body, color: theme.colors.text.inverse, fontWeight: 'bold' },
  inputLabel: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginBottom: 4,
    marginLeft: 2,
    fontWeight: 'bold',
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.spacing.sm,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surfaceHighlight,
    marginBottom: theme.spacing.md,
  },
  pickerButtonText: {
    ...theme.typography.body,
    color: theme.colors.text.primary,
  },
  founderList: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  founderItem: {
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  founderItemActive: {
    backgroundColor: theme.colors.surfaceHighlight,
  },
  founderItemText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
  },
  founderItemTextActive: {
    color: theme.colors.text.primary,
    fontWeight: 'bold',
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceHighlight,
  },
  metaBadgeText: {
    ...theme.typography.caption,
    fontSize: 10,
    color: theme.colors.text.secondary,
  },
});
