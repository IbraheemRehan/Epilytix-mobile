import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Modal, FlatList, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { theme } from '../../theme/theme';
import { apiClient } from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { persistMarkTabSeen } from '../../store/slices/notificationsSlice';

export default function DashboardScreen() {
  const { user } = useAppSelector(state => state.auth);
  const router = useRouter();
  const dispatch = useAppDispatch();
  
  const [stats, setStats] = useState<any>(null);
  const [taskStats, setTaskStats] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  
  // Notification states
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotificationsModal, setShowNotificationsModal] = useState<boolean>(false);
  const [loadingNotifications, setLoadingNotifications] = useState<boolean>(false);

  const fetchStats = useCallback(async () => {
    setConnectionError(false);
    try {
      const [leadsRes, tasksRes] = await Promise.all([
        apiClient.get('/leads/stats'),
        apiClient.get('/tasks/stats').catch(() => ({ data: null }))
      ]);
      const leadsData = leadsRes.data?.data ?? leadsRes.data;
      const tasksData = tasksRes.data?.data ?? tasksRes.data;
      setStats(leadsData || {});
      setTaskStats(tasksData || {});
    } catch (err: any) {
      console.log('Error fetching stats:', err?.message || err);
      setConnectionError(true);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoadingNotifications(true);
      const res = await apiClient.get('/notifications?limit=20');
      const data = res.data?.data || res.data;
      setNotifications(data.items || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      console.log('Error fetching notifications:', err);
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    fetchNotifications();
  }, [fetchStats, fetchNotifications]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchStats(), fetchNotifications()]);
    setRefreshing(false);
  };

  const handleOpenNotifications = () => {
    setShowNotificationsModal(true);
    dispatch(persistMarkTabSeen('dashboard'));
  };

  const handleMarkAllAsRead = async () => {
    try {
      await apiClient.patch('/notifications/read-all');
      fetchNotifications();
    } catch (err) {
      console.log('Error marking all as read:', err);
    }
  };

  const handleMarkAsRead = async (id: string, resourceType?: string, resourceId?: string) => {
    try {
      await apiClient.patch(`/notifications/${id}/read`);
      fetchNotifications();
      setShowNotificationsModal(false);
      
      if (resourceType === 'Lead' && resourceId) {
        router.push(`/(app)/leads/${resourceId}` as any);
      } else if (resourceType === 'Task' && resourceId) {
        router.push(`/(app)/tasks/${resourceId}` as any);
      } else if (resourceType === 'Announcement') {
        router.push(`/(app)/announcements` as any);
      }
    } catch (err) {
      console.log('Error marking notification as read:', err);
    }
  };

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
    >
      {connectionError && (
        <TouchableOpacity style={styles.errorBanner} onPress={fetchStats} activeOpacity={0.8}>
          <Ionicons name="wifi-outline" size={16} color={theme.colors.background} />
          <Text style={styles.errorBannerText}>Could not reach server. Tap to retry.</Text>
          <Ionicons name="refresh-outline" size={16} color={theme.colors.background} />
        </TouchableOpacity>
      )}
      <View style={styles.header}>
        <View>
          <Text style={styles.welcomeText}>Overview</Text>
          <Text style={styles.nameText}>Hello, {user?.firstName || 'Founder'} </Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.bellButton} onPress={handleOpenNotifications} activeOpacity={0.8}>
            <Ionicons name="notifications-outline" size={24} color={theme.colors.text.primary} />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          <View style={styles.avatarPlaceholder}>
            {user?.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarLetter}>{(user?.firstName?.[0] || 'E').toUpperCase()}</Text>
            )}
          </View>
        </View>
      </View>

      <Text style={styles.sectionHeading}>Performance</Text>
      
      <View style={styles.statsGrid}>
        <TouchableOpacity 
          style={styles.statCardPrimary}
          onPress={() => router.push('/(app)/leads')}
          activeOpacity={0.8}
        >
          <View style={styles.statIconWrapperPrimary}>
            <Ionicons name="people" size={20} color={theme.colors.accent} />
          </View>
          <Text style={styles.statValuePrimary}>{stats?.totalLeads || 0}</Text>
          <Text style={styles.statLabelPrimary}>Total Leads</Text>
        </TouchableOpacity>

        <View style={styles.statCardGrid}>
          <TouchableOpacity 
            style={styles.statCardSmall}
            onPress={() => router.push('/(app)/leads?filter=new')}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="flash" size={16} color={theme.colors.warning} />
            </View>
            <View>
              <Text style={styles.statValue}>{stats?.newThisWeek || 0}</Text>
              <Text style={styles.statLabel}>New This Week</Text>
            </View>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.statCardSmall}
            onPress={() => router.push('/(app)/leads?filter=active')}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="pulse" size={16} color={theme.colors.accent} />
            </View>
            <View>
              <Text style={styles.statValue}>{stats?.activeLeads || 0}</Text>
              <Text style={styles.statLabel}>Active Leads</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.statCardGrid}>
          <TouchableOpacity 
            style={styles.statCardSmall}
            onPress={() => router.push('/(app)/leads?filter=converted')}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="trophy" size={16} color={theme.colors.success} />
            </View>
            <View>
              <Text style={styles.statValue}>{stats?.convertedLeads || 0}</Text>
              <Text style={styles.statLabel}>Converted</Text>
            </View>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.statCardSmall}
            onPress={() => router.push('/(app)/leads')}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="cash" size={16} color={theme.colors.success} />
            </View>
            <View>
              <Text style={styles.statValue}>${stats?.revenueGenerated?.toLocaleString() || 0}</Text>
              <Text style={styles.statLabel}>Revenue</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.statCardGrid}>
          <TouchableOpacity 
            style={styles.statCardSmall}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="pie-chart" size={16} color={theme.colors.secondary} />
            </View>
            <View>
              <Text style={styles.statValue}>{stats?.conversionRate || '0%'}</Text>
              <Text style={styles.statLabel}>Conversion Rate</Text>
            </View>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.statCardSmall}
            onPress={() => router.push('/(app)/leads?filter=lost')}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="close-circle" size={16} color={theme.colors.error} />
            </View>
            <View>
              <Text style={styles.statValue}>{stats?.lostLeads || 0}</Text>
              <Text style={styles.statLabel}>Lost Leads</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Tasks Stats Row */}
        <View style={styles.statCardGrid}>
          <TouchableOpacity 
            style={styles.statCardSmall}
            onPress={() => router.push('/(app)/tasks' as any)}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="checkbox-outline" size={16} color={theme.colors.accent} />
            </View>
            <View>
              <Text style={styles.statValue}>{taskStats?.pending || 0}</Text>
              <Text style={styles.statLabel}>Pending Tasks</Text>
            </View>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.statCardSmall}
            onPress={() => router.push('/(app)/tasks' as any)}
            activeOpacity={0.8}
          >
            <View style={styles.statIconWrapperSecondary}>
              <Ionicons name="alert-circle-outline" size={16} color={theme.colors.warning} />
            </View>
            <View>
              <Text style={styles.statValue}>{taskStats?.dueToday || 0}</Text>
              <Text style={styles.statLabel}>Due Today</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
      
      <Modal
        visible={showNotificationsModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowNotificationsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notifications</Text>
              <View style={styles.modalActions}>
                {unreadCount > 0 && (
                  <TouchableOpacity onPress={handleMarkAllAsRead} style={styles.markAllButton}>
                    <Text style={styles.markAllText}>Mark all read</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setShowNotificationsModal(false)} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color={theme.colors.text.primary} />
                </TouchableOpacity>
              </View>
            </View>

            {loadingNotifications && notifications.length === 0 ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
            ) : (
              <FlatList
                data={notifications}
                keyExtractor={(item) => item._id || item.id}
                contentContainerStyle={styles.notificationList}
                ListEmptyComponent={
                  <View style={styles.emptyNotifications}>
                    <Ionicons name="notifications-off-outline" size={48} color={theme.colors.text.secondary} />
                    <Text style={styles.emptyNotificationsTitle}>All caught up!</Text>
                    <Text style={styles.emptyNotificationsText}>No notifications at this time.</Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const isRead = item.isRead;
                  let iconName = 'notifications-outline';
                  let iconColor = theme.colors.text.secondary;

                  if (item.type === 'NEW_LEAD' || item.type === 'LEAD_ASSIGNED') {
                    iconName = 'people-outline';
                    iconColor = theme.colors.accent;
                  } else if (item.type === 'LEAD_STATUS_CHANGED') {
                    iconName = 'trending-up-outline';
                    iconColor = theme.colors.success;
                  } else if (item.type === 'TASK_ASSIGNED') {
                    iconName = 'checkbox-outline';
                    iconColor = theme.colors.warning;
                  } else if (item.type === 'ANNOUNCEMENT') {
                    iconName = 'megaphone-outline';
                    iconColor = theme.colors.primary;
                  }

                  return (
                    <TouchableOpacity
                      style={[styles.notificationItem, !isRead && styles.unreadNotificationItem]}
                      onPress={() => handleMarkAsRead(item._id || item.id, item.resourceType, item.resourceId)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.notificationIconContainer, { backgroundColor: isRead ? 'rgba(255,255,255,0.05)' : 'rgba(250, 3, 149, 0.1)' }]}>
                        <Ionicons name={iconName as any} size={20} color={isRead ? iconColor : '#fa0395'} />
                      </View>
                      <View style={styles.notificationContent}>
                        <Text style={[styles.notificationTitle, !isRead && styles.unreadNotificationTitle]}>
                          {item.title}
                        </Text>
                        <Text style={styles.notificationBody} numberOfLines={2}>
                          {item.body}
                        </Text>
                        <Text style={styles.notificationTime}>
                          {new Date(item.createdAt).toLocaleDateString()} at {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                      {!isRead && <View style={styles.unreadDot} />}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  bellButton: {
    padding: 8,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#FF3B30',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.lg,
    borderTopRightRadius: theme.borderRadius.lg,
    height: '80%',
    paddingTop: theme.spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalTitle: {
    ...theme.typography.h2,
  },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  markAllButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  markAllText: {
    ...theme.typography.caption,
    color: '#fa0395',
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 4,
  },
  modalLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationList: {
    paddingBottom: theme.spacing.xxl,
  },
  emptyNotifications: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xxl,
    marginTop: 40,
  },
  emptyNotificationsTitle: {
    ...theme.typography.h3,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  emptyNotificationsText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    textAlign: 'center',
  },
  notificationItem: {
    flexDirection: 'row',
    padding: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    alignItems: 'center',
  },
  unreadNotificationItem: {
    backgroundColor: 'rgba(250, 3, 149, 0.02)',
  },
  notificationIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.md,
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitle: {
    ...theme.typography.body,
    fontWeight: '600',
    color: theme.colors.text.secondary,
  },
  unreadNotificationTitle: {
    color: theme.colors.text.primary,
    fontWeight: 'bold',
  },
  notificationBody: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  notificationTime: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginTop: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fa0395',
    marginLeft: theme.spacing.sm,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    marginHorizontal: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  errorBannerText: {
    ...theme.typography.caption,
    color: theme.colors.background,
    fontWeight: '700',
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  contentContainer: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
    marginTop: theme.spacing.sm,
  },
  welcomeText: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    textTransform: 'uppercase',
    fontWeight: '700',
    marginBottom: 4,
  },
  nameText: {
    ...theme.typography.h2,
    color: theme.colors.text.primary,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.small,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: theme.borderRadius.full,
  },
  avatarLetter: {
    ...theme.typography.h3,
    color: theme.colors.text.primary,
  },
  sectionHeading: {
    ...theme.typography.h3,
    marginBottom: theme.spacing.md,
  },
  statsGrid: {
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xxl,
  },
  statCardPrimary: {
    backgroundColor: theme.colors.accentLight,
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  statIconWrapperPrimary: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  statValuePrimary: {
    ...theme.typography.h1,
    color: theme.colors.accent,
    fontSize: 48,
  },
  statLabelPrimary: {
    ...theme.typography.body,
    fontWeight: '600',
    color: theme.colors.text.secondary,
  },
  statCardGrid: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  statCardSmall: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    flexDirection: 'column',
    justifyContent: 'space-between',
    ...theme.shadows.small,
  },
  statIconWrapperSecondary: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  statLabel: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    fontWeight: '600',
    marginTop: 4,
  },
  statValue: {
    ...theme.typography.h2,
    color: theme.colors.text.primary,
  },
  section: {
    marginBottom: theme.spacing.xl,
  },
  emptyState: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.xl,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    ...theme.shadows.small,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  emptyStateTitle: {
    ...theme.typography.h3,
    marginBottom: theme.spacing.xs,
  },
  emptyStateText: {
    ...theme.typography.bodySmall,
    textAlign: 'center',
    maxWidth: '80%',
  },
  activityList: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.small,
    overflow: 'hidden',
  },
  activityItem: {
    flexDirection: 'row',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    alignItems: 'center',
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.md,
  },
  activityContent: {
    flex: 1,
  },
  activityAction: {
    ...theme.typography.body,
    fontWeight: 'bold',
    textTransform: 'capitalize',
  },
  activityDetails: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    marginTop: 2,
  },
  activityTime: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginTop: 4,
  },
});
