import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Linking, Alert, Modal, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { apiClient } from '../../../api/client';
import { theme } from '../../../theme/theme';
import { Ionicons } from '@expo/vector-icons';

export default function LeadDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [lead, setLead] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const [showValueModal, setShowValueModal] = useState(false);
  const [editValue, setEditValue] = useState('');

  // Delete lead state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const openDeleteModal = () => {
    setShowDeleteModal(true);
  };

  const handleRequestDeletion = async () => {
    try {
      setDeleting(true);
      const res = await apiClient.post(`/leads/${id}/delete-request`);
      Alert.alert('Request Submitted', res.data?.message || 'Deletion request submitted successfully.');
      setShowDeleteModal(false);
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit deletion request');
    } finally {
      setDeleting(false);
    }
  };

  const fetchLeadDetail = async () => {
    try {
      const response = await apiClient.get(`/leads/${id}`);
      setLead(response.data?.data || response.data);
    } catch (err) {
      console.log('Error fetching lead detail', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchLeadDetail();
  }, [id]);

  const handleEmailClient = () => {
    if (lead?.email) {
      Linking.openURL(`mailto:${lead.email}?subject=Epilytix Consultation Follow-up`);
    }
  };

  const handleCallClient = () => {
    if (lead?.phone) {
      Linking.openURL(`tel:${lead.phone}`);
    }
  };

  const handleUpdateStatus = async (newStatus: string) => {
    try {
      setUpdating(true);
      await apiClient.patch(`/leads/${id}`, { status: newStatus });
      await fetchLeadDetail();
    } catch (err) {
      Alert.alert('Error', 'Failed to update lead status');
    } finally {
      setUpdating(false);
    }
  };

  const openValueModal = () => {
    setEditValue(lead?.value?.toString() || '0');
    setShowValueModal(true);
  };

  const handleSaveValue = async () => {
    const numValue = parseFloat(editValue);
    if (isNaN(numValue) || numValue < 0) {
      Alert.alert('Error', 'Please enter a valid positive number for revenue');
      return;
    }
    try {
      setUpdating(true);
      await apiClient.patch(`/leads/${id}`, { value: numValue });
      setShowValueModal(false);
      await fetchLeadDetail();
    } catch (err) {
      Alert.alert('Error', 'Failed to update contract value');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!lead) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Lead not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backIcon}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Lead Details</Text>
        <TouchableOpacity onPress={openDeleteModal} style={styles.backIcon}>
          <Ionicons name="trash-outline" size={22} color={theme.colors.error} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.name}>{lead.name || `${lead.firstName} ${lead.lastName}`}</Text>
          {lead.company ? <Text style={styles.company}>{lead.company}</Text> : null}
          
          <View style={styles.datesRow}>
            <Text style={styles.dateLabel}>Created: {new Date(lead.createdAt).toLocaleString()}</Text>
            <Text style={styles.dateLabel}>Updated: {new Date(lead.updatedAt).toLocaleString()}</Text>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionButton} onPress={handleEmailClient}>
              <Ionicons name="mail" size={20} color={theme.colors.text.inverse} />
              <Text style={styles.actionButtonText}>Email Client</Text>
            </TouchableOpacity>

            {lead.phone ? (
              <TouchableOpacity style={[styles.actionButton, styles.actionButtonSecondary]} onPress={handleCallClient}>
                <Ionicons name="call" size={20} color={theme.colors.text.primary} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="mail-outline" size={20} color={theme.colors.text.secondary} />
            <Text style={styles.infoText}>{lead.email}</Text>
          </View>
          
          {lead.phone && (
            <View style={styles.infoRow}>
              <Ionicons name="call-outline" size={20} color={theme.colors.text.secondary} />
              <Text style={styles.infoText}>{lead.phone}</Text>
            </View>
          )}

          {/* Status / Source row */}
          <View style={styles.badgeContainer}>
            <View style={styles.badge}>
              <Text style={styles.badgeText} numberOfLines={1}>{lead.status?.replace(/_/g, ' ')}</Text>
            </View>
            <View style={styles.badgeOutline}>
              <Text style={styles.badgeTextOutline} numberOfLines={1}>{lead.source}</Text>
            </View>
          </View>

          {/* Revenue row — separate so it never gets squashed */}
          <TouchableOpacity 
            style={styles.revenueRow}
            onPress={openValueModal}
            activeOpacity={0.8}
          >
            <View style={styles.revenueLeft}>
              <Ionicons name="cash-outline" size={15} color={theme.colors.primary} />
              <Text style={styles.revenueLabel}>Contract / Revenue</Text>
            </View>
            <View style={styles.revenueRight}>
              <Text style={styles.revenueValue}>${(lead.value || 0).toLocaleString()}</Text>
              <Ionicons name="pencil" size={12} color={theme.colors.text.secondary} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Inquiry Details</Text>
          <View style={styles.card}>
            <Text style={styles.messageText}>{lead.message || 'No message provided.'}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Workflow Actions</Text>
          <View style={styles.workflowGrid}>
            {['NEW', 'CONTACTED', 'FOLLOW_UP', 'IN_PROGRESS', 'QUALIFIED', 'CONVERTED', 'LOST', 'CLOSED'].map((status) => {
              const isActive = lead.status === status;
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
                  <View style={styles.workflowButtonContent}>
                    <Ionicons 
                      name={isActive ? "checkmark-circle" : "ellipse-outline"} 
                      size={16} 
                      color={isActive ? theme.colors.text.inverse : theme.colors.text.secondary} 
                    />
                    <Text style={[
                      styles.workflowButtonText,
                      isActive && styles.workflowButtonTextActive
                    ]}>
                      {status.replace('_', ' ')}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {lead.history && lead.history.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Activity History</Text>
            {lead.history.slice().reverse().map((h: any, index: number) => (
              <View key={index} style={styles.historyCard}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyAction} numberOfLines={2}>{h.action.replace(/_/g, ' ')}</Text>
                  <Text style={styles.historyTime} numberOfLines={2}>
                    {new Date(h.timestamp).toLocaleString()}
                  </Text>
                </View>
                {h.from || h.to ? (
                  <Text style={styles.historyDetails}>
                    {h.from && `From: ${h.from}`} {h.from && h.to && '→'} {h.to && `To: ${h.to}`}
                  </Text>
                ) : null}
                {h.performedBy ? (
                  <Text style={styles.historyUser}>By: {h.performedBy.firstName} {h.performedBy.lastName}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          {lead.notes && lead.notes.length > 0 ? (
            lead.notes.map((note: any, index: number) => (
              <View key={index} style={styles.noteCard}>
                <Text style={styles.noteContent}>{note.content}</Text>
                <Text style={styles.noteAuthor}>
                  By {note.author?.firstName || 'System'} - {new Date(note.createdAt).toLocaleString()}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No notes available</Text>
          )}
        </View>
      </ScrollView>

      {/* Edit Revenue Modal */}
      <Modal visible={showValueModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Update Revenue</Text>
            <Text style={styles.inputLabel}>Contract / Revenue Value ($)</Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="numeric"
              placeholder="e.g. 5000"
              placeholderTextColor={theme.colors.text.secondary}
              value={editValue}
              onChangeText={setEditValue}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowValueModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveValue} style={styles.submitBtn} disabled={updating}>
                {updating ? (
                  <ActivityIndicator color={theme.colors.text.inverse} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Lead Verification Modal */}
      <Modal visible={showDeleteModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Request Lead Deletion</Text>
            <Text style={styles.deleteWarning}>
              You are requesting to delete lead:{'\n'}
              <Text style={{ fontWeight: 'bold', color: theme.colors.text.primary }}>{lead?.name || `${lead?.firstName || ''} ${lead?.lastName || ''}`.trim() || 'Unknown'}</Text>
              {'\n'}({lead?.email})
            </Text>
            <Text style={[styles.deleteWarning, { marginTop: theme.spacing.xs }]}>
              This action requires the majority approval (51%+) of the active founders. Other founders will receive a notification to review and vote on this deletion.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowDeleteModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={handleRequestDeletion} 
                style={[styles.submitBtn, { backgroundColor: theme.colors.error }]} 
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator color={theme.colors.surface} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Request Deletion</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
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
    ...theme.shadows.small,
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
  card: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.xl,
    borderRadius: theme.spacing.md,
    marginBottom: theme.spacing.xl,
    ...theme.shadows.small,
  },
  name: {
    ...theme.typography.h2,
    marginBottom: theme.spacing.xs,
  },
  company: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  infoText: {
    ...theme.typography.body,
    marginLeft: theme.spacing.sm,
  },
  badgeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  revenueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: theme.colors.surfaceHighlight,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  revenueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  revenueLabel: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    fontWeight: '600',
  },
  revenueRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  revenueValue: {
    ...theme.typography.body,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
  },
  badge: {
    backgroundColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.spacing.xl,
  },
  badgeText: {
    ...theme.typography.caption,
    fontWeight: 'bold',
  },
  section: {
    marginBottom: theme.spacing.xl,
  },
  sectionTitle: {
    ...theme.typography.h3,
    marginBottom: theme.spacing.md,
  },
  noteCard: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    ...theme.shadows.small,
  },
  noteContent: {
    ...theme.typography.body,
    marginBottom: theme.spacing.xs,
  },
  noteAuthor: {
    ...theme.typography.caption,
  },
  emptyText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    fontStyle: 'italic',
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
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  actionButtonSecondary: {
    flex: 0,
    backgroundColor: theme.colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  actionButtonText: {
    ...theme.typography.body,
    fontWeight: 'bold',
    color: theme.colors.text.inverse,
  },
  messageText: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    lineHeight: 24,
  },
  badgeOutline: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.spacing.xl,
  },
  badgeTextOutline: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
  },
  workflowGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  workflowButton: {
    width: '47%',
    height: 48,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
  },
  workflowButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  workflowButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  workflowButtonText: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    fontWeight: '600',
    fontSize: 12,
  },
  workflowButtonTextActive: {
    color: theme.colors.text.inverse,
    fontWeight: 'bold',
    fontSize: 12,
  },
  datesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingBottom: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  dateLabel: {
    ...theme.typography.caption,
    fontSize: 11,
    color: theme.colors.text.secondary,
  },
  historyCard: {
    backgroundColor: theme.colors.surfaceHighlight,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 4,
  },
  historyAction: {
    ...theme.typography.bodySmall,
    fontWeight: 'bold',
    color: theme.colors.text.primary,
    flex: 1,
  },
  historyTime: {
    ...theme.typography.caption,
    fontSize: 11,
    color: theme.colors.text.secondary,
    textAlign: 'right',
    flexShrink: 0,
    maxWidth: 130,
  },
  historyDetails: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  historyUser: {
    ...theme.typography.caption,
    fontSize: 10,
    color: theme.colors.text.secondary,
    marginTop: 4,
  },
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.6)', 
    justifyContent: 'center', 
    padding: theme.spacing.xl 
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
    marginBottom: theme.spacing.lg 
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
    marginTop: theme.spacing.sm 
  },
  cancelBtn: { 
    padding: theme.spacing.md 
  },
  cancelBtnText: { 
    ...theme.typography.body, 
    color: theme.colors.text.secondary 
  },
  submitBtn: { 
    backgroundColor: theme.colors.primary, 
    paddingHorizontal: theme.spacing.xl, 
    paddingVertical: theme.spacing.md, 
    borderRadius: theme.spacing.sm 
  },
  submitBtnText: { 
    ...theme.typography.body, 
    color: theme.colors.text.inverse, 
    fontWeight: 'bold' 
  },
  inputLabel: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginBottom: 6,
    marginLeft: 2,
    fontWeight: 'bold',
  },
  deleteWarning: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.md,
    lineHeight: 22,
  },
});
