import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../theme/theme';
import { apiClient } from '../../api/client';

export default function SecurityScreen() {
  const router = useRouter();
  const [logins, setLogins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchLogins();
  }, []);

  const fetchLogins = async () => {
    try {
      const response = await apiClient.get('/users/me/logins');
      setLogins(response.data.data?.items || []);
    } catch (error) {
      console.error('Failed to fetch logins', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword) {
      Alert.alert('Error', 'Please fill in both password fields');
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert('Error', 'New password must be at least 8 characters');
      return;
    }

    try {
      setUpdating(true);
      await apiClient.patch('/users/me/password', {
        oldPassword,
        newPassword
      });
      Alert.alert('Success', 'Password updated successfully');
      setOldPassword('');
      setNewPassword('');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to update password');
    } finally {
      setUpdating(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.toLocaleDateString()} at ${d.toLocaleTimeString()}`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Security & Logins</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Change Password</Text>
          <View style={styles.card}>
            <Text style={styles.label}>Current Password</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={theme.colors.text.secondary}
              secureTextEntry
              value={oldPassword}
              onChangeText={setOldPassword}
            />
            
            <Text style={styles.label}>New Password</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={theme.colors.text.secondary}
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <TouchableOpacity 
              style={[styles.button, updating && styles.buttonDisabled]} 
              onPress={handleChangePassword}
              disabled={updating}
            >
              {updating ? (
                <ActivityIndicator color={theme.colors.surface} />
              ) : (
                <Text style={styles.buttonText}>Update Password</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Logins</Text>
          {loading ? (
            <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
          ) : logins.length === 0 ? (
            <Text style={styles.emptyText}>No recent logins found.</Text>
          ) : (
            logins.map((log, idx) => (
              <View key={log._id || idx} style={styles.logCard}>
                <View style={styles.logHeader}>
                  <Ionicons 
                    name={log.action === 'LOGIN_SUCCESS' ? "checkmark-circle" : "close-circle"} 
                    size={20} 
                    color={theme.colors.text.primary} 
                  />
                  <Text style={styles.logAction}>
                    {log.action === 'LOGIN_SUCCESS' ? 'Successful Login' : 'Failed Login'}
                  </Text>
                </View>
                <Text style={styles.logDetail}>IP: {log.ipAddress || 'Unknown'}</Text>
                <Text style={styles.logDetail}>Device: {log.userAgent || 'Unknown device'}</Text>
                <Text style={styles.logTime}>{formatDate(log.timestamp)}</Text>
              </View>
            ))
          )}
        </View>
        
        <View style={{ height: 40 }} />
      </ScrollView>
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
    paddingTop: 60,
    paddingBottom: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    ...theme.shadows.small,
  },
  backButton: {
    padding: theme.spacing.xs,
  },
  headerTitle: {
    ...theme.typography.h3,
  },
  content: {
    padding: theme.spacing.xl,
  },
  section: {
    marginBottom: theme.spacing.xxl,
  },
  sectionTitle: {
    ...theme.typography.h3,
    marginBottom: theme.spacing.md,
  },
  card: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.xl,
    borderRadius: theme.spacing.md,
    ...theme.shadows.medium,
  },
  label: {
    ...theme.typography.caption,
    fontWeight: 'bold',
    marginBottom: theme.spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.spacing.sm,
    padding: theme.spacing.md,
    ...theme.typography.body,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing.lg,
  },
  button: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    ...theme.typography.h3,
    color: theme.colors.text.inverse,
  },
  logCard: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
    ...theme.shadows.small,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  logAction: {
    ...theme.typography.body,
    fontWeight: 'bold',
    marginLeft: theme.spacing.xs,
  },
  logDetail: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    marginBottom: 2,
  },
  logTime: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing.xs,
  },
  emptyText: {
    ...theme.typography.body,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    marginTop: theme.spacing.xl,
  },
});
