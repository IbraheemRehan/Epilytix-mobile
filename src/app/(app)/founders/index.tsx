import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
  ScrollView,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../../../api/client';
import { theme } from '../../../theme/theme';
import { useAppSelector } from '../../../store/hooks';
import { useFocusEffect } from 'expo-router';

interface Founder {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  isActive: boolean;
  permissions: Record<string, boolean>;
}

const PERMISSION_KEYS = [
  'canManageLeads',
  'canManageChat',
  'canManageContent',
  'canViewAnalytics',
  'canManageFounders',
];

export default function FoundersScreen() {
  const { user } = useAppSelector((state) => state.auth);
  const [founders, setFounders] = useState<Founder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPermModal, setShowPermModal] = useState(false);
  const [selectedFounder, setSelectedFounder] = useState<Founder | null>(null);
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});

  // New founder form state
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  
  // Edit founder form state
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const isCEO = user?.role === 'CEO';
  const showAddButton = isCEO || (!user?.firstName || user?.firstName === 'Pending' || user?.firstName === '');

  const fetchFounders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/users/founders');
      setFounders(res.data?.data || res.data);
    } catch (err) {
      console.log('Error fetching founders', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchFounders();
    }, [fetchFounders])
  );

  const handleAddFounder = async () => {
    const emailToUse = isCEO ? newEmail : user?.email;
    if (!newFirstName || !newLastName || !emailToUse || !newPassword) {
      Alert.alert('Error', 'All fields are required');
      return;
    }
    try {
      setSubmitting(true);
      await apiClient.post('/users/founders', {
        firstName: newFirstName,
        lastName: newLastName,
        email: emailToUse,
        password: newPassword,
      });
      setShowAddModal(false);
      setNewFirstName('');
      setNewLastName('');
      setNewEmail('');
      setNewPassword('');
      fetchFounders();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to add founder');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditFounder = (founder: Founder) => {
    setSelectedFounder(founder);
    setEditFirstName(founder.firstName);
    setEditLastName(founder.lastName);
    setEditEmail(founder.email);
    setEditPhone((founder as any).phone || '');
    setShowEditModal(true);
  };

  const handleEditFounder = async () => {
    if (!selectedFounder) return;
    if (!isCEO && selectedFounder._id !== user?._id && selectedFounder.email?.toLowerCase() !== user?.email?.toLowerCase()) {
      Alert.alert('Error', 'You can only edit your own information');
      return;
    }
    if (!editFirstName || !editLastName || !editEmail) {
      Alert.alert('Error', 'First Name, Last Name, and Email are required');
      return;
    }
    try {
      setSubmitting(true);
      await apiClient.patch(`/users/founders/${selectedFounder._id}`, {
        firstName: editFirstName,
        lastName: editLastName,
        email: editEmail,
        phone: editPhone || undefined,
      });
      setShowEditModal(false);
      fetchFounders();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update founder');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (founder: Founder) => {
    if (!isCEO) {
      Alert.alert('Error', 'Only the CEO can activate or deactivate co-founders');
      return;
    }
    try {
      await apiClient.patch(`/users/founders/${founder._id}`, {
        isActive: !founder.isActive,
      });
      fetchFounders();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update founder');
    }
  };

  const handleDeleteFounder = (founder: Founder) => {
    const isSelf = founder._id === user?._id || founder.email?.toLowerCase() === user?.email?.toLowerCase();
    if (!isCEO && !isSelf) {
      Alert.alert('Error', 'You can only delete your own profile');
      return;
    }
    Alert.alert('Delete Founder', `Are you sure you want to remove ${founder.firstName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/users/founders/${founder._id}`);
            fetchFounders();
          } catch (err: any) {
            const status = err?.response?.status;
            const serverMsg = err?.response?.data?.message || err?.response?.data?.error;
            const msg = serverMsg || err?.message || 'Failed to delete founder';
            console.error('Delete founder error:', status, serverMsg, err?.message);
            Alert.alert('Error', status ? `[${status}] ${msg}` : msg);
          }
        },
      },
    ]);
  };

  const openPermissions = (founder: Founder) => {
    setSelectedFounder(founder);
    setPermissions(founder.permissions || {});
    setShowPermModal(true);
  };

  const savePermissions = async () => {
    if (!selectedFounder) return;
    try {
      await apiClient.patch(`/users/founders/${selectedFounder._id}/permissions`, {
        permissions,
      });
      setShowPermModal(false);
      fetchFounders();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update permissions');
    }
  };

  const renderItem = ({ item }: { item: Founder }) => {
    const isSelf = item._id === user?._id || (item.email && user?.email && item.email.toLowerCase() === user.email.toLowerCase());
    const canManage = isCEO || isSelf;

    return (
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <View style={styles.cardInfo}>
            <Text style={styles.founderName}>{item.firstName} {item.lastName}</Text>
            <Text style={styles.founderEmail}>{item.email}</Text>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: item.isActive ? theme.colors.success : theme.colors.error }]}>
                <Text style={styles.badgeText}>{item.isActive ? 'Active' : 'Inactive'}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: theme.colors.accent }]}>
                <Text style={styles.badgeText}>{item.role}</Text>
              </View>
            </View>
          </View>
          <View style={styles.cardActions}>
            {isCEO && (
              <TouchableOpacity onPress={() => handleToggleActive(item)} style={styles.actionBtn}>
                <Ionicons
                  name={item.isActive ? 'pause-circle-outline' : 'play-circle-outline'}
                  size={20}
                  color={item.isActive ? theme.colors.warning : theme.colors.success}
                />
              </TouchableOpacity>
            )}
            {canManage && (
              <TouchableOpacity onPress={() => openEditFounder(item)} style={styles.actionBtn}>
                <Ionicons name="pencil-outline" size={20} color={theme.colors.primary} />
              </TouchableOpacity>
            )}
            {canManage && (
              <TouchableOpacity onPress={() => handleDeleteFounder(item)} style={styles.actionBtn}>
                <Ionicons name="trash-outline" size={20} color={theme.colors.error} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Founders</Text>
        {showAddButton && (
          <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
            <Ionicons name="add" size={24} color={theme.colors.surface} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={founders}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onRefresh={fetchFounders}
          refreshing={loading}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>No founders found. Add one above.</Text>
            </View>
          }
        />
      )}

      {/* Add Founder Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add New Founder</Text>
            <TextInput style={styles.modalInput} placeholder="First Name" placeholderTextColor={theme.colors.text.secondary} value={newFirstName} onChangeText={setNewFirstName} />
            <TextInput style={styles.modalInput} placeholder="Last Name" placeholderTextColor={theme.colors.text.secondary} value={newLastName} onChangeText={setNewLastName} />
            <TextInput
              style={[styles.modalInput, !isCEO && { backgroundColor: theme.colors.border, color: theme.colors.text.secondary }]}
              placeholder="Email"
              placeholderTextColor={theme.colors.text.secondary}
              value={isCEO ? newEmail : user?.email || ''}
              onChangeText={setNewEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={isCEO}
            />
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Temporary Password"
                placeholderTextColor={theme.colors.text.secondary}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNewPassword}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowNewPassword(!showNewPassword)}
              >
                <Ionicons
                  name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={theme.colors.text.secondary}
                />
              </TouchableOpacity>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAddFounder} style={styles.submitBtn} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator color={theme.colors.surface} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Add</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Founder Modal */}
      <Modal visible={showEditModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Founder Details</Text>
            <TextInput style={styles.modalInput} placeholder="First Name" placeholderTextColor={theme.colors.text.secondary} value={editFirstName} onChangeText={setEditFirstName} />
            <TextInput style={styles.modalInput} placeholder="Last Name" placeholderTextColor={theme.colors.text.secondary} value={editLastName} onChangeText={setEditLastName} />
            <TextInput
              style={[styles.modalInput, !isCEO && { backgroundColor: theme.colors.border, color: theme.colors.text.secondary }]}
              placeholder="Email"
              placeholderTextColor={theme.colors.text.secondary}
              value={editEmail}
              onChangeText={setEditEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={isCEO}
            />
            <TextInput style={styles.modalInput} placeholder="Phone" placeholderTextColor={theme.colors.text.secondary} value={editPhone} onChangeText={setEditPhone} keyboardType="phone-pad" />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowEditModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleEditFounder} style={styles.submitBtn} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator color={theme.colors.surface} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Permissions Modal */}
      <Modal visible={showPermModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Permissions: {selectedFounder?.firstName}
            </Text>
            <ScrollView style={styles.permList}>
              {PERMISSION_KEYS.map((key) => (
                <View key={key} style={styles.permRow}>
                  <Text style={styles.permLabel}>{key.replace('can', '').replace(/([A-Z])/g, ' $1').trim()}</Text>
                  <Switch
                    value={permissions[key] || false}
                    onValueChange={(val) => setPermissions((prev) => ({ ...prev, [key]: val }))}
                    trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
                    thumbColor={theme.colors.surface}
                  />
                </View>
              ))}
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowPermModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={savePermissions} style={styles.submitBtn}>
                <Text style={styles.submitBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: theme.spacing.xxl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: theme.spacing.md },
  title: { ...theme.typography.h2 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.primary, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.xl },
  card: { backgroundColor: theme.colors.surface, padding: theme.spacing.md, borderRadius: theme.spacing.sm, marginBottom: theme.spacing.md, ...theme.shadows.small },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between' },
  cardInfo: { flex: 1 },
  founderName: { ...theme.typography.h3, marginBottom: theme.spacing.xs },
  founderEmail: { ...theme.typography.bodySmall, marginBottom: theme.spacing.sm },
  badgeRow: { flexDirection: 'row', gap: theme.spacing.sm },
  badge: { paddingHorizontal: theme.spacing.sm, paddingVertical: theme.spacing.xs, borderRadius: theme.spacing.md },
  badgeText: { ...theme.typography.caption, color: theme.colors.surface, fontWeight: 'bold' },
  cardActions: { flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' },
  actionBtn: { padding: theme.spacing.xs },
  lockedTitle: { ...theme.typography.h3, marginTop: theme.spacing.md },
  lockedSubtitle: { ...theme.typography.bodySmall, color: theme.colors.text.secondary, marginTop: theme.spacing.xs },
  emptyText: { ...theme.typography.body, color: theme.colors.text.secondary },

  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: theme.spacing.xl },
  modalCard: { backgroundColor: theme.colors.surface, borderRadius: theme.spacing.md, padding: theme.spacing.xl },
  modalTitle: { ...theme.typography.h3, marginBottom: theme.spacing.lg },
  modalInput: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.spacing.sm, padding: theme.spacing.md, ...theme.typography.body, marginBottom: theme.spacing.md, color: theme.colors.text.primary },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.md, marginTop: theme.spacing.md },
  cancelBtn: { padding: theme.spacing.md },
  cancelBtnText: { ...theme.typography.body, color: theme.colors.text.secondary },
  submitBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.md, borderRadius: theme.spacing.sm },
  submitBtnText: { ...theme.typography.body, color: theme.colors.surface, fontWeight: 'bold' },
  permList: { maxHeight: 300 },
  permRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: theme.spacing.sm, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  permLabel: { ...theme.typography.body },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  passwordInput: {
    flex: 1,
    padding: theme.spacing.md,
    ...theme.typography.body,
    color: theme.colors.text.primary,
  },
  eyeButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
});
