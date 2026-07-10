import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Animated,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '../../api/client';

// Password strength helper
function getPasswordStrength(pwd: string): { score: number; label: string; color: string } {
  if (!pwd) return { score: 0, label: '', color: 'transparent' };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { score, label: 'Weak', color: '#FF453A' };
  if (score <= 2) return { score, label: 'Fair', color: '#FF9F0A' };
  if (score <= 3) return { score, label: 'Good', color: '#30D158' };
  return { score, label: 'Strong', color: '#32D74B' };
}

// Device/browser parser
function parseDevice(userAgent: string, currentDeviceId?: string | null): { device: string; browser: string; isCurrent: boolean } {
  if (!userAgent || userAgent === 'Unknown device') return { device: 'Unknown Device', browser: '', isCurrent: false };
  
  // Try to match our custom format: EpilytixMobile/1.0 (deviceType; brand model; osName osVersion; ID:deviceId)
  const match = userAgent.match(/EpilytixMobile\/1\.0 \(([^;]+);\s*([^;]*);\s*([^;]*);\s*ID:([^)]+)\)/);
  if (match) {
    const [, deviceType, deviceName, osInfo, deviceId] = match;
    const cleanDeviceName = deviceName.trim();
    return {
      device: cleanDeviceName || `${deviceType === 'ios' ? 'iPhone' : 'Android'}`,
      browser: `App (${osInfo.trim()})`,
      isCurrent: !!currentDeviceId && deviceId === currentDeviceId,
    };
  }

  let device = 'Desktop';
  if (/iPhone/.test(userAgent)) device = 'iPhone';
  else if (/iPad/.test(userAgent)) device = 'iPad';
  else if (/Android/.test(userAgent)) device = 'Android';
  else if (/Mac/.test(userAgent)) device = 'Mac';
  else if (/Windows/.test(userAgent)) device = 'Windows PC';
  
  let browser = '';
  if (/Chrome/.test(userAgent) && !/Chromium/.test(userAgent)) browser = 'Chrome';
  else if (/Firefox/.test(userAgent)) browser = 'Firefox';
  else if (/Safari/.test(userAgent) && !/Chrome/.test(userAgent)) browser = 'Safari';
  else if (/Edge/.test(userAgent)) browser = 'Edge';
  else if (/Postman/.test(userAgent)) browser = 'Postman';
  
  return { device, browser, isCurrent: false };
}

function formatRelativeDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffH = Math.floor(diffMs / 3_600_000);
  const diffD = Math.floor(diffMs / 86_400_000);
  if (diffH < 1) return 'Just now';
  if (diffH < 24) return `${diffH}h ago`;
  if (diffD < 7) return `${diffD}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Strength bar component
function StrengthBar({ strength }: { strength: ReturnType<typeof getPasswordStrength> }) {
  if (!strength.label) return null;
  const bars = [1, 2, 3, 4, 5];
  return (
    <View style={sbStyles.container}>
      <View style={sbStyles.bars}>
        {bars.map((b) => (
          <View
            key={b}
            style={[sbStyles.bar, { backgroundColor: b <= strength.score ? strength.color : 'rgba(255,255,255,0.1)' }]}
          />
        ))}
      </View>
      <Text style={[sbStyles.label, { color: strength.color }]}>{strength.label}</Text>
    </View>
  );
}
const sbStyles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 10 },
  bars: { flexDirection: 'row', gap: 4, flex: 1 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  label: { fontSize: 12, fontWeight: '600', minWidth: 44, textAlign: 'right' },
});

// Login history card with staggered animation
function LoginCard({ log, index, currentDeviceId }: { log: any; index: number; currentDeviceId: string | null }) {
  const isSuccess = log.action === 'LOGIN_SUCCESS' || log.action === 'LOGIN_2FA_SUCCESS';
  const { device, browser, isCurrent } = parseDevice(log.userAgent || '', currentDeviceId);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, delay: index * 60, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 300, delay: index * 60, useNativeDriver: true }),
    ]).start();
  }, []);

  const displayName = log.userId && typeof log.userId === 'object'
    ? `${log.userId.firstName} ${log.userId.lastName}`
    : 'Unknown User';

  const displayRole = log.userId && typeof log.userId === 'object' && log.userId.role
    ? ` • ${log.userId.role}`
    : '';

  return (
    <Animated.View style={[lcStyles.card, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
      <View style={[lcStyles.statusStripe, { backgroundColor: isSuccess ? '#30D158' : '#FF453A' }]} />
      <View style={lcStyles.content}>
        <View style={lcStyles.top}>
          <View style={[lcStyles.iconWrap, { backgroundColor: isSuccess ? 'rgba(48,209,88,0.12)' : 'rgba(255,69,58,0.12)' }]}>
            <Ionicons name={isSuccess ? 'shield-checkmark' : 'shield-half'} size={18} color={isSuccess ? '#30D158' : '#FF453A'} />
          </View>
          <View style={lcStyles.meta}>
            <Text style={lcStyles.action}>
              {displayName}{displayRole}
            </Text>
            <Text style={lcStyles.subAction}>
              {log.action === 'LOGIN_SUCCESS' ? 'Successful login' : 
               log.action === 'LOGIN_2FA_SUCCESS' ? '2FA Login Verified' : 
               'Failed attempt'} • {formatRelativeDate(log.timestamp || log.createdAt)}
            </Text>
          </View>
          {isSuccess && (
            <View style={[
              lcStyles.badge,
              { backgroundColor: isCurrent ? 'rgba(48,209,88,0.12)' : 'rgba(255,159,10,0.12)' }
            ]}>
              <Text style={[
                lcStyles.badgeText,
                { color: isCurrent ? '#30D158' : '#FF9F0A' }
              ]}>
                {isCurrent ? 'Current' : 'Other'}
              </Text>
            </View>
          )}
        </View>
        <View style={lcStyles.details}>
          {device ? (
            <View style={lcStyles.detailRow}>
              <Ionicons name="phone-portrait-outline" size={13} color="rgba(255,255,255,0.4)" />
              <Text style={lcStyles.detailText}>{device}{browser ? ` • ${browser}` : ''}</Text>
            </View>
          ) : null}
          <View style={lcStyles.detailRow}>
            <Ionicons name="location-outline" size={13} color="rgba(255,255,255,0.4)" />
            <Text style={lcStyles.detailText}>{log.ipAddress || 'Unknown IP'}</Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const lcStyles = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: '#0F0F0F', borderRadius: 14, marginBottom: 10, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  statusStripe: { width: 3 },
  content: { flex: 1, padding: 14 },
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  meta: { flex: 1 },
  action: { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 2 },
  subAction: { fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 2 },
  details: { gap: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailText: { fontSize: 12, color: 'rgba(255,255,255,0.45)' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, alignSelf: 'center' },
  badgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
});

// Main Security Screen
export default function SecurityScreen() {
  const router = useRouter();
  const [logins, setLogins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [currentDeviceId, setCurrentDeviceId] = useState<string | null>(null);
  const headerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(headerAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    
    const initialize = async () => {
      try {
        const id = await AsyncStorage.getItem('device_id');
        setCurrentDeviceId(id);
      } catch (e) {
        console.error('Failed to load device ID', e);
      }
      await fetchLogins();
    };
    
    initialize();
  }, []);

  const fetchLogins = async () => {
    try {
      const response = await apiClient.get('/users/me/logins');
      const raw = response.data?.logins || response.data?.data?.items || response.data?.data || [];
      setLogins(Array.isArray(raw) ? raw : []);
    } catch (error) {
      console.error('Failed to fetch logins', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword) { Alert.alert('Required', 'Please fill in both password fields'); return; }
    if (newPassword.length < 8) { Alert.alert('Too short', 'New password must be at least 8 characters'); return; }
    try {
      setUpdating(true);
      await apiClient.patch('/users/me/password', { oldPassword, newPassword });
      Alert.alert('\u2713 Updated', 'Your password has been changed successfully');
      setOldPassword('');
      setNewPassword('');
    } catch (error: any) {
      Alert.alert('Failed', error.response?.data?.message || 'Could not update password');
    } finally {
      setUpdating(false);
    }
  };

  const strength = getPasswordStrength(newPassword);
  const successCount = logins.filter((l) => l.action === 'LOGIN_SUCCESS' || l.action === 'LOGIN_2FA_SUCCESS').length;
  const failCount = logins.filter((l) => l.action !== 'LOGIN_SUCCESS' && l.action !== 'LOGIN_2FA_SUCCESS').length;

  // Check if there are other successful device logins in the list
  const hasOtherDeviceLogin = logins.some((log) => {
    const isSuccess = log.action === 'LOGIN_SUCCESS' || log.action === 'LOGIN_2FA_SUCCESS';
    if (!isSuccess) return false;
    const { isCurrent } = parseDevice(log.userAgent || '', currentDeviceId);
    return !isCurrent;
  });

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.header, { opacity: headerAnim, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="chevron-back" size={22} color="rgba(255,255,255,0.8)" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.shieldWrap}>
            <Ionicons name="shield-checkmark" size={20} color="#fff" />
          </View>
          <Text style={styles.headerTitle}>Security</Text>
        </View>
        <View style={{ width: 38 }} />
      </Animated.View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!loading && logins.length > 0 && (
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: '#30D158' }]}>{successCount}</Text>
              <Text style={styles.statLabel}>Successful</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: '#FF453A' }]}>{failCount}</Text>
              <Text style={styles.statLabel}>Failed</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: '#fff' }]}>{logins.length}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="key" size={14} color="rgba(255,255,255,0.4)" />
            <Text style={styles.sectionTitle}>Change Password</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Current Password</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={16} color="rgba(255,255,255,0.3)" style={styles.inputIcon} />
              <TextInput style={styles.input} placeholder="Enter current password" placeholderTextColor="rgba(255,255,255,0.2)" secureTextEntry={!showOld} value={oldPassword} onChangeText={setOldPassword} autoCapitalize="none" />
              <TouchableOpacity onPress={() => setShowOld(!showOld)} style={styles.eyeBtn}>
                <Ionicons name={showOld ? 'eye-off-outline' : 'eye-outline'} size={18} color="rgba(255,255,255,0.35)" />
              </TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>New Password</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-open-outline" size={16} color="rgba(255,255,255,0.3)" style={styles.inputIcon} />
              <TextInput style={styles.input} placeholder="Enter new password" placeholderTextColor="rgba(255,255,255,0.2)" secureTextEntry={!showNew} value={newPassword} onChangeText={setNewPassword} autoCapitalize="none" />
              <TouchableOpacity onPress={() => setShowNew(!showNew)} style={styles.eyeBtn}>
                <Ionicons name={showNew ? 'eye-off-outline' : 'eye-outline'} size={18} color="rgba(255,255,255,0.35)" />
              </TouchableOpacity>
            </View>
            <StrengthBar strength={strength} />
            <TouchableOpacity style={[styles.updateBtn, (!oldPassword || !newPassword || updating) && styles.updateBtnDisabled]} onPress={handleChangePassword} disabled={!oldPassword || !newPassword || updating}>
              {updating ? (
                <ActivityIndicator color="#000" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={18} color="#000" />
                  <Text style={styles.updateBtnText}>Update Password</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="time" size={14} color="rgba(255,255,255,0.4)" />
            <Text style={styles.sectionTitle}>Recent Login Activity</Text>
          </View>
          
          {!loading && hasOtherDeviceLogin && (
            <View style={styles.alertBanner}>
              <Ionicons name="warning" size={20} color="#FF9F0A" style={styles.alertIcon} />
              <View style={styles.alertContent}>
                <Text style={styles.alertTitle}>Other Device Logins Detected</Text>
                <Text style={styles.alertText}>
                  Your account has been logged in on another device. If this was not you, please secure your account by changing your password immediately.
                </Text>
              </View>
            </View>
          )}

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={styles.loadingText}>Loading activity...</Text>
            </View>
          ) : logins.length === 0 ? (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <Ionicons name="shield-outline" size={32} color="rgba(255,255,255,0.2)" />
              </View>
              <Text style={styles.emptyTitle}>No activity yet</Text>
              <Text style={styles.emptySubtitle}>Login history will appear here</Text>
            </View>
          ) : (
            logins.map((log, idx) => (
              <LoginCard key={log._id || idx} log={log} index={idx} currentDeviceId={currentDeviceId} />
            ))
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Platform.OS === 'ios' ? 56 : 40, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#000', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.07)', justifyContent: 'center', alignItems: 'center' },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shieldWrap: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#fff', letterSpacing: -0.3 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 16 },
  statsRow: { flexDirection: 'row', backgroundColor: '#0F0F0F', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', marginBottom: 24, overflow: 'hidden' },
  statCard: { flex: 1, paddingVertical: 16, alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2, fontWeight: '500' },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.06)', marginVertical: 12 },
  section: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  sectionTitle: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: 0.8 },
  card: { backgroundColor: '#0F0F0F', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  fieldLabel: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.4)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', marginBottom: 16 },
  inputIcon: { marginLeft: 14 },
  input: { flex: 1, paddingVertical: 14, paddingHorizontal: 10, fontSize: 15, color: '#fff' },
  eyeBtn: { padding: 12, paddingLeft: 8 },
  updateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 12, paddingVertical: 14 },
  updateBtnDisabled: { opacity: 0.35 },
  updateBtnText: { fontSize: 15, fontWeight: '700', color: '#000' },
  loadingWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 20, backgroundColor: '#0F0F0F', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  loadingText: { color: 'rgba(255,255,255,0.4)', fontSize: 14 },
  emptyWrap: { alignItems: 'center', padding: 36, backgroundColor: '#0F0F0F', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  emptyIcon: { width: 60, height: 60, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: 'rgba(255, 255, 255, 0.5)', marginBottom: 4 },
  emptySubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.25)' },
  alertBanner: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 159, 10, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 159, 10, 0.2)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    gap: 12,
  },
  alertIcon: {
    marginTop: 2,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FF9F0A',
    marginBottom: 4,
  },
  alertText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    lineHeight: 18,
  },
});
