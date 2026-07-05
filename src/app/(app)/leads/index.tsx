import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Modal, TextInput, Alert, ScrollView, Linking } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../../api/client';
import { theme } from '../../../theme/theme';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useAppDispatch } from '../../../store/hooks';
import { persistMarkTabSeen } from '../../../store/slices/notificationsSlice';

export default function LeadsScreen() {
  const { filter } = useLocalSearchParams<{ filter: string }>();
  const [leads, setLeads] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const dispatch = useAppDispatch();

  const [showAddModal, setShowAddModal] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newService, setNewService] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete lead state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleteStep, setDeleteStep] = useState<'request' | 'verify'>('request');
  const [deleteOtp, setDeleteOtp] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      dispatch(persistMarkTabSeen('leads'));
      
      let statusParam = undefined;
      if (filter === 'new') statusParam = 'NEW';
      if (filter === 'converted') statusParam = 'CONVERTED';
      if (filter === 'lost') statusParam = 'LOST';
      
      const response = await apiClient.get('/leads', {
        params: {
          search: searchQuery || undefined,
          status: statusParam,
        }
      });
      
      let resData = response.data;
      if (resData && resData.data) {
        resData = resData.data;
      }
      let data = Array.isArray(resData) ? resData : (resData.items || []);
      
      if (filter === 'active') {
        data = data.filter((l: any) => !['CONVERTED', 'LOST', 'CLOSED'].includes(l.status));
      }
      
      setLeads(data);
    } catch (err) {
      console.log('Error fetching leads', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [searchQuery, filter]);

  const handleAddLead = async () => {
    if (!newFirstName || !newLastName || !newEmail) {
      Alert.alert('Error', 'First name, last name, and email are required');
      return;
    }
    try {
      setSubmitting(true);
      
      await apiClient.post('/leads', {
        firstName: newFirstName,
        lastName: newLastName,
        email: newEmail,
        company: newCompany || undefined,
        phone: newPhone || undefined,
        message: newMessage || undefined,
        source: 'Mobile App',
        notes: newService 
          ? [{ content: `[Service: ${newService}]` }] 
          : undefined,
      });

      setShowAddModal(false);
      setNewFirstName('');
      setNewLastName('');
      setNewEmail('');
      setNewCompany('');
      setNewPhone('');
      setNewService('');
      setNewMessage('');
      fetchLeads();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to add lead');
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteModal = (lead: any) => {
    setDeleteTarget(lead);
    setShowDeleteModal(true);
  };

  const handleRequestDeletion = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await apiClient.post(`/leads/${deleteTarget._id}/delete-request`);
      Alert.alert('Request Submitted', res.data?.message || 'Deletion request submitted successfully.');
      setShowDeleteModal(false);
      setDeleteTarget(null);
      fetchLeads();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit deletion request');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadLeads = async () => {
    try {
      setDownloading(true);
      const response = await apiClient.get('/leads/export', { responseType: 'text' });
      const csv = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      const fileUri = FileSystem.documentDirectory + 'leads_export.csv';
      await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });
      
      const isSharingAvailable = await Sharing.isAvailableAsync();
      if (isSharingAvailable) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Export Leads' });
      } else {
        Alert.alert('Saved', `File saved to ${fileUri}`);
      }
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to export leads');
    } finally {
      setDownloading(false);
    }
  };

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity 
      style={styles.card} 
      onPress={() => router.push(`/(app)/leads/${item._id}` as any)}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.leadName}>
          {item.name || `${item.firstName || ''} ${item.lastName || ''}`.trim() || 'No Name'}
        </Text>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>{item.status}</Text>
        </View>
      </View>
      {item.company ? <Text style={styles.leadCompany}><Ionicons name="business" size={14} color={theme.colors.text.secondary}/> {item.company}</Text> : null}
      
      <View style={styles.contactRow}>
        <Text style={styles.leadEmail}><Ionicons name="mail" size={14} color={theme.colors.text.secondary}/> {item.email}</Text>
        {item.phone ? <Text style={styles.leadPhone}><Ionicons name="call" size={14} color={theme.colors.text.secondary}/> {item.phone}</Text> : null}
      </View>

      <Text style={styles.leadSource}>Source: {item.source}</Text>
      
      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickBtn} onPress={() => router.push(`/(app)/leads/${item._id}` as any)}>
          <Text style={styles.quickBtnText}>View Details</Text>
        </TouchableOpacity>

        <View style={styles.reachOutContainer}>
          <TouchableOpacity 
            style={styles.reachOutBtn} 
            onPress={() => {
              if (item.email) {
                Linking.openURL(`mailto:${item.email}?subject=Epilytix Consultation Follow-up`);
              }
            }}
          >
            <Ionicons name="mail" size={16} color={theme.colors.text.primary} />
          </TouchableOpacity>
          
          {item.phone ? (
            <TouchableOpacity 
              style={styles.reachOutBtn} 
              onPress={() => Linking.openURL(`tel:${item.phone}`)}
            >
              <Ionicons name="call" size={16} color={theme.colors.text.primary} />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity 
            style={[styles.reachOutBtn, { borderColor: theme.colors.error }]} 
            onPress={() => openDeleteModal(item)}
          >
            <Ionicons name="trash-outline" size={16} color={theme.colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Clients & Leads</Text>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <TouchableOpacity 
            style={[styles.addBtn, { backgroundColor: theme.colors.surfaceHighlight, borderWidth: 1, borderColor: theme.colors.border }]} 
            onPress={handleDownloadLeads}
            disabled={downloading}
          >
            {downloading ? (
              <ActivityIndicator size="small" color={theme.colors.text.primary} />
            ) : (
              <Ionicons name="download-outline" size={22} color={theme.colors.text.primary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
            <Ionicons name="add" size={24} color={theme.colors.text.inverse} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={theme.colors.text.secondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, email, or company..."
          placeholderTextColor={theme.colors.text.secondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={theme.colors.text.secondary} />
          </TouchableOpacity>
        )}
      </View>

      {filter && (
        <View style={styles.filterBanner}>
          <Text style={styles.filterBannerText}>Showing: {filter.toUpperCase()} leads</Text>
          <TouchableOpacity onPress={() => router.setParams({ filter: '' })}>
            <Text style={styles.filterClearText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={leads}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onRefresh={fetchLeads}
          refreshing={loading}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No leads found</Text>
            </View>
          }
        />
      )}

      {/* Add Lead Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add New Client</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 350 }} contentContainerStyle={{ paddingBottom: 10 }}>
              <TextInput style={styles.modalInput} placeholder="First Name *" placeholderTextColor={theme.colors.text.secondary} value={newFirstName} onChangeText={setNewFirstName} />
              <TextInput style={styles.modalInput} placeholder="Last Name *" placeholderTextColor={theme.colors.text.secondary} value={newLastName} onChangeText={setNewLastName} />
              <TextInput style={styles.modalInput} placeholder="Email *" placeholderTextColor={theme.colors.text.secondary} value={newEmail} onChangeText={setNewEmail} autoCapitalize="none" keyboardType="email-address" />
              <TextInput style={styles.modalInput} placeholder="Phone (Optional)" placeholderTextColor={theme.colors.text.secondary} value={newPhone} onChangeText={setNewPhone} keyboardType="phone-pad" />
              <TextInput style={styles.modalInput} placeholder="Company (Optional)" placeholderTextColor={theme.colors.text.secondary} value={newCompany} onChangeText={setNewCompany} />
              <TextInput style={styles.modalInput} placeholder="Service (e.g. Web Development)" placeholderTextColor={theme.colors.text.secondary} value={newService} onChangeText={setNewService} />
              <TextInput 
                style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]} 
                placeholder="Inquiry Message (Optional)" 
                placeholderTextColor={theme.colors.text.secondary} 
                value={newMessage} 
                onChangeText={setNewMessage} 
                multiline 
                numberOfLines={3} 
              />
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAddLead} style={styles.submitBtn} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator color={theme.colors.surface} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Add Client</Text>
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
              <Text style={{ fontWeight: 'bold', color: theme.colors.text.primary }}>{deleteTarget?.name || `${deleteTarget?.firstName || ''} ${deleteTarget?.lastName || ''}`.trim() || 'Unknown'}</Text>
              {'\n'}({deleteTarget?.email})
            </Text>
            <Text style={[styles.deleteWarning, { marginTop: theme.spacing.xs }]}>
              This action requires the majority approval (51%+) of the active founders. Other founders will receive a notification to review and vote on this deletion.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => { setShowDeleteModal(false); setDeleteTarget(null); }} style={styles.cancelBtn}>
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: theme.spacing.md, paddingTop: theme.spacing.xl },
  title: { ...theme.typography.h2 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceHighlight,
    marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchIcon: { marginRight: theme.spacing.sm },
  searchInput: {
    flex: 1,
    paddingVertical: theme.spacing.md,
    ...theme.typography.body,
  },
  filterBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    marginHorizontal: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  filterBannerText: {
    ...theme.typography.caption,
    color: theme.colors.text.inverse,
    fontWeight: 'bold',
  },
  filterClearText: {
    ...theme.typography.caption,
    color: theme.colors.text.inverse,
    textDecorationLine: 'underline',
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: {
    padding: theme.spacing.md,
  },
  card: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    ...theme.shadows.small,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  leadName: {
    ...theme.typography.h3,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  statusText: {
    ...theme.typography.caption,
    color: theme.colors.text.primary,
    fontWeight: 'bold',
  },
  leadCompany: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.sm,
  },
  contactRow: {
    gap: 4,
    marginBottom: theme.spacing.sm,
  },
  leadEmail: {
    ...theme.typography.bodySmall,
  },
  leadPhone: {
    ...theme.typography.bodySmall,
  },
  leadSource: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.md,
  },
  quickActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing.md,
  },
  quickBtn: {
    backgroundColor: theme.colors.surfaceHighlight,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: theme.spacing.xs,
  },
  quickBtnText: {
    ...theme.typography.bodySmall,
    color: theme.colors.primary,
  },
  reachOutContainer: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginLeft: 'auto',
    alignItems: 'center',
  },
  reachOutBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  emptyContainer: {
    padding: theme.spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
  },
  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: theme.spacing.xl },
  modalCard: { backgroundColor: theme.colors.surface, borderRadius: theme.spacing.md, padding: theme.spacing.xl },
  modalTitle: { ...theme.typography.h3, marginBottom: theme.spacing.lg },
  modalInput: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.spacing.sm, padding: theme.spacing.md, ...theme.typography.body, marginBottom: theme.spacing.md, color: theme.colors.text.primary },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.md, marginTop: theme.spacing.md },
  cancelBtn: { padding: theme.spacing.md },
  cancelBtnText: { ...theme.typography.body, color: theme.colors.text.secondary },
  submitBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.md, borderRadius: theme.spacing.sm },
  submitBtnText: { ...theme.typography.body, color: theme.colors.text.inverse, fontWeight: 'bold' },
  deleteWarning: { ...theme.typography.body, color: theme.colors.text.secondary, marginBottom: theme.spacing.md, lineHeight: 22 },
});
