import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { logout, setUser } from '../../store/slices/authSlice';
import { disconnectSocket } from '../../services/socket';
import { apiClient } from '../../api/client';
import { theme } from '../../theme/theme';

export default function SettingsScreen() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const router = useRouter();
  const [pushNotifications, setPushNotifications] = useState(true);

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editFirstName, setEditFirstName] = useState(user?.firstName || '');
  const [editLastName, setEditLastName] = useState(user?.lastName || '');
  const [editCompanyRole, setEditCompanyRole] = useState(user?.companyRole || '');
  const [savingProfile, setSavingProfile] = useState(false);
  
  const [tempAvatarUri, setTempAvatarUri] = useState<string | null>(null);
  const [showAvatarPreview, setShowAvatarPreview] = useState(false);
  const [tempPreviewUri, setTempPreviewUri] = useState<string | null>(null);

  React.useEffect(() => {
    if (showEditProfile) {
      setEditFirstName(user?.firstName || '');
      setEditLastName(user?.lastName || '');
      setEditCompanyRole(user?.companyRole || '');
      setTempAvatarUri(null);
    }
  }, [showEditProfile, user]);

  React.useEffect(() => {
    if (showAvatarPreview) {
      setTempPreviewUri(null);
    }
  }, [showAvatarPreview]);

  const handleSelectAvatar = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'We need access to your photos to upload an avatar.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setTempAvatarUri(result.assets[0].uri);
      }
    } catch (err: any) {
      console.log('Error selecting image:', err);
      Alert.alert('Error', 'An error occurred while picking the image');
    }
  };

  const handleSelectAvatarFromPreview = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'We need access to your photos to upload an avatar.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setTempPreviewUri(result.assets[0].uri);
      }
    } catch (err: any) {
      console.log('Error selecting image:', err);
    }
  };

  const handleSavePreviewAvatar = async () => {
    if (!tempPreviewUri) {
      setShowAvatarPreview(false);
      return;
    }
    try {
      setSavingProfile(true);
      const formData = new FormData();
      const filename = tempPreviewUri.split('/').pop() || 'avatar.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : `image`;
      
      formData.append('file', {
        uri: tempPreviewUri,
        name: filename,
        type,
      } as any);

      const uploadRes = await apiClient.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const uploadData = uploadRes.data?.data || uploadRes.data;
      const avatarUrl = uploadData.url;

      const res = await apiClient.patch('/users/me', {
        avatar: avatarUrl,
      });

      const updatedUser = res.data?.data || res.data;
      dispatch(setUser(updatedUser));
      
      const existingUserStr = await AsyncStorage.getItem('authUser');
      if (existingUserStr) {
        const existingUser = JSON.parse(existingUserStr);
        await AsyncStorage.setItem('authUser', JSON.stringify({ ...existingUser, ...updatedUser }));
      }

      setTempPreviewUri(null);
      setShowAvatarPreview(false);
      Alert.alert('Success', 'Profile picture updated successfully!');
    } catch (err: any) {
      Alert.alert('Error', 'Failed to save profile picture');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateProfile = async () => {
    try {
      setSavingProfile(true);
      let avatarUrl = user?.avatar;

      if (tempAvatarUri) {
        const formData = new FormData();
        const filename = tempAvatarUri.split('/').pop() || 'avatar.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image`;
        
        formData.append('file', {
          uri: tempAvatarUri,
          name: filename,
          type,
        } as any);

        const uploadRes = await apiClient.post('/upload', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        const uploadData = uploadRes.data?.data || uploadRes.data;
        avatarUrl = uploadData.url;
      }

      const res = await apiClient.patch('/users/me', {
        firstName: editFirstName,
        lastName: editLastName,
        companyRole: editCompanyRole,
        avatar: avatarUrl,
      });
      
      const updatedUser = res.data?.data || res.data;
      dispatch(setUser(updatedUser));
      
      // Update persistent storage
      const existingUserStr = await AsyncStorage.getItem('authUser');
      if (existingUserStr) {
        const existingUser = JSON.parse(existingUserStr);
        await AsyncStorage.setItem('authUser', JSON.stringify({ ...existingUser, ...updatedUser }));
      }
      
      setTempAvatarUri(null);
      setShowEditProfile(false);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          disconnectSocket();
          dispatch(logout());
          await AsyncStorage.removeItem('authTokens');
          await AsyncStorage.removeItem('authUser');
        },
      },
    ]);
  };

  type SectionItem = {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    subtitle?: string;
    onPress?: () => void;
    toggle?: boolean;
    value?: boolean;
    onToggle?: (value: boolean) => void;
  };

  type Section = {
    title: string;
    items: SectionItem[];
  };

  const sections: Section[] = [
    {
      title: 'Account',
      items: [
        {
          icon: 'person-outline',
          label: 'Profile',
          subtitle: `${user?.firstName || ''} ${user?.lastName || ''}`,
          onPress: () => setShowEditProfile(true),
        },
        {
          icon: 'shield-checkmark-outline',
          label: 'Security & Logins',
          subtitle: 'Change password & view active sessions',
          onPress: () => router.push('/(app)/security'),
        },
      ],
    },
    {
      title: 'Management',
      items: [
        {
          icon: 'people-outline',
          label: 'Founder Management',
          subtitle: 'CEO only: manage team access',
          onPress: () => router.push('/(app)/founders'),
        },
        {
          icon: 'megaphone-outline',
          label: 'Announcements',
          subtitle: 'Share news & updates with founders',
          onPress: () => router.push('/(app)/announcements' as any),
        },
        {
          icon: 'trash-bin-outline',
          label: 'Deletion Approvals',
          subtitle: 'Vote on pending lead deletions',
          onPress: () => router.push('/(app)/deletion-approvals' as any),
        },
        {
          icon: 'globe-outline',
          label: 'Website Content',
          subtitle: 'Toggle & edit website sections',
          onPress: () => router.push('/(app)/content' as any),
        },
        {
          icon: 'mail-open-outline',
          label: 'Newsletter Subscribers',
          subtitle: 'View email subscribers',
          onPress: () => router.push('/(app)/newsletter' as any),
        },
      ],
    },
    {
      title: 'Preferences',
      items: [
        {
          icon: 'notifications-outline',
          label: 'Push Notifications',
          subtitle: 'Receive alerts for new leads & messages',
          toggle: true,
          value: pushNotifications,
          onToggle: setPushNotifications,
        },
      ],
    },
    {
      title: 'About',
      items: [
        {
          icon: 'information-circle-outline',
          label: 'App Version',
          subtitle: '1.0.0',
        },
      ],
    },
  ];

  return (
    <ScrollView style={styles.container}>
      <View style={styles.profileHeader}>
        <TouchableOpacity style={styles.avatarCircle} onPress={() => setShowAvatarPreview(true)} activeOpacity={0.8}>
          {user?.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarText}>
              {(user?.firstName?.[0] || 'E').toUpperCase()}
            </Text>
          )}
        </TouchableOpacity>
        <Text style={styles.profileName}>{user?.firstName} {user?.lastName}</Text>
        <Text style={styles.profileRole}>{user?.companyRole || user?.role || 'Founder'}</Text>
      </View>

      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          {section.items.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={styles.row}
              onPress={item.onPress}
              disabled={!item.onPress && !(item as any).toggle}
            >
              <View style={styles.rowLeft}>
                <Ionicons name={item.icon} size={22} color={theme.colors.text.primary} />
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>{item.label}</Text>
                  {item.subtitle && <Text style={styles.rowSubtitle}>{item.subtitle}</Text>}
                </View>
              </View>
              {(item as any).toggle ? (
                <Switch
                  value={(item as any).value}
                  onValueChange={(item as any).onToggle}
                  trackColor={{ false: theme.colors.border, true: theme.colors.text.primary }}
                  thumbColor={theme.colors.surface}
                />
              ) : (
                item.onPress && <Ionicons name="chevron-forward" size={18} color={theme.colors.text.secondary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      ))}

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={22} color={theme.colors.error} />
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>

      <View style={{ height: theme.spacing.xxl }} />

      {/* Edit Profile Modal */}
      <Modal visible={showEditProfile} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            
            <View style={{ alignItems: 'center', marginBottom: theme.spacing.lg }}>
              <TouchableOpacity style={styles.avatarCircle} onPress={handleSelectAvatar} activeOpacity={0.8}>
                {tempAvatarUri ? (
                  <Image source={{ uri: tempAvatarUri }} style={styles.avatarImage} />
                ) : user?.avatar ? (
                  <Image source={{ uri: user.avatar }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarText}>
                    {(user?.firstName?.[0] || 'E').toUpperCase()}
                  </Text>
                )}
              </TouchableOpacity>
              <Text style={{ ...theme.typography.caption, color: theme.colors.text.secondary, marginTop: 4 }}>Tap circle to pick image</Text>
            </View>

            <Text style={styles.inputLabel}>First Name</Text>
            <TextInput 
              style={styles.modalInput} 
              placeholder="First Name" 
              placeholderTextColor={theme.colors.text.secondary} 
              value={editFirstName} 
              onChangeText={setEditFirstName} 
            />

            <Text style={styles.inputLabel}>Last Name</Text>
            <TextInput 
              style={styles.modalInput} 
              placeholder="Last Name" 
              placeholderTextColor={theme.colors.text.secondary} 
              value={editLastName} 
              onChangeText={setEditLastName} 
            />

            <Text style={styles.inputLabel}>Company Role</Text>
            <TextInput 
              style={styles.modalInput} 
              placeholder="Company Role (e.g. CEO, BDO, Developer)" 
              placeholderTextColor={theme.colors.text.secondary} 
              value={editCompanyRole} 
              onChangeText={setEditCompanyRole} 
            />

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowEditProfile(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleUpdateProfile} style={styles.submitBtn} disabled={savingProfile}>
                {savingProfile ? (
                  <ActivityIndicator color={theme.colors.text.inverse} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Fullscreen Avatar Preview Modal */}
      <Modal visible={showAvatarPreview} animationType="fade" transparent>
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' }]}>
          <View style={{ width: '100%', alignItems: 'center', padding: theme.spacing.xl }}>
            <Text style={[styles.modalTitle, { color: '#FFFFFF', alignSelf: 'center', marginBottom: theme.spacing.xxl }]}>
              Profile Picture
            </Text>
            
            <View style={{
              width: 260,
              height: 260,
              borderRadius: 130,
              backgroundColor: '#1A1A1A',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.15)',
              justifyContent: 'center',
              alignItems: 'center',
              overflow: 'hidden',
              marginBottom: theme.spacing.xxl,
            }}>
              {tempPreviewUri ? (
                <Image source={{ uri: tempPreviewUri }} style={{ width: '100%', height: '100%' }} />
              ) : user?.avatar ? (
                <Image source={{ uri: user.avatar }} style={{ width: '100%', height: '100%' }} />
              ) : (
                <Text style={[styles.avatarText, { fontSize: 80, color: '#FFFFFF' }]}>
                  {(user?.firstName?.[0] || 'E').toUpperCase()}
                </Text>
              )}
            </View>

            {tempPreviewUri ? (
              <View style={{ flexDirection: 'row', gap: theme.spacing.md, width: '100%', justifyContent: 'center' }}>
                <TouchableOpacity 
                  onPress={() => setTempPreviewUri(null)} 
                  style={{
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.3)',
                    paddingHorizontal: theme.spacing.xl,
                    paddingVertical: theme.spacing.md,
                    borderRadius: theme.spacing.sm,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: 'bold' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={handleSavePreviewAvatar} 
                  style={{
                    backgroundColor: '#FFFFFF',
                    paddingHorizontal: theme.spacing.xl,
                    paddingVertical: theme.spacing.md,
                    borderRadius: theme.spacing.sm,
                  }}
                  disabled={savingProfile}
                >
                  {savingProfile ? (
                    <ActivityIndicator color="#000000" size="small" />
                  ) : (
                    <Text style={{ color: '#000000', fontWeight: 'bold' }}>Done</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: theme.spacing.md, width: '100%', justifyContent: 'center' }}>
                <TouchableOpacity 
                  onPress={handleSelectAvatarFromPreview} 
                  style={{
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.3)',
                    paddingHorizontal: theme.spacing.xl,
                    paddingVertical: theme.spacing.md,
                    borderRadius: theme.spacing.sm,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: 'bold' }}>Change Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => setShowAvatarPreview(false)} 
                  style={{
                    backgroundColor: '#FFFFFF',
                    paddingHorizontal: theme.spacing.xl,
                    paddingVertical: theme.spacing.md,
                    borderRadius: theme.spacing.sm,
                  }}
                >
                  <Text style={{ color: '#000000', fontWeight: 'bold' }}>Done</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    ...theme.shadows.small,
    marginBottom: theme.spacing.md,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 36,
  },
  avatarText: {
    ...theme.typography.h1,
    color: theme.colors.text.primary,
  },
  profileName: {
    ...theme.typography.h3,
  },
  profileRole: {
    ...theme.typography.caption,
    color: theme.colors.accent,
    marginTop: theme.spacing.xs,
  },
  section: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    ...theme.typography.caption,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rowText: {
    marginLeft: theme.spacing.md,
    flex: 1,
  },
  rowLabel: {
    ...theme.typography.body,
  },
  rowSubtitle: {
    ...theme.typography.caption,
    marginTop: 2,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    marginHorizontal: theme.spacing.md,
    marginTop: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.error,
  },
  logoutText: {
    ...theme.typography.body,
    color: theme.colors.error,
    fontWeight: 'bold',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: theme.spacing.xl },
  modalCard: { backgroundColor: theme.colors.surface, borderRadius: theme.spacing.md, padding: theme.spacing.xl },
  modalTitle: { ...theme.typography.h3, marginBottom: theme.spacing.lg },
  inputLabel: { ...theme.typography.caption, color: theme.colors.text.secondary, marginBottom: theme.spacing.xs, marginLeft: 2 },
  modalInput: { 
    borderWidth: 1, 
    borderColor: theme.colors.border, 
    borderRadius: theme.spacing.sm, 
    padding: theme.spacing.md, 
    ...theme.typography.body, 
    marginBottom: theme.spacing.md,
    color: theme.colors.text.primary,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.md, marginTop: theme.spacing.sm },
  cancelBtn: { padding: theme.spacing.md },
  cancelBtnText: { ...theme.typography.body, color: theme.colors.text.secondary },
  submitBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.md, borderRadius: theme.spacing.sm },
  submitBtnText: { ...theme.typography.body, color: theme.colors.text.inverse, fontWeight: 'bold' },
});
