import { Slot, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { store } from '../store';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setAuthTokens, setLoading, setUser } from '../store/slices/authSlice';
import { hydrateNotifications, persistSetTabUnseen } from '../store/slices/notificationsSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, ActivityIndicator, LogBox } from 'react-native';
import { theme } from '../theme/theme';
import { getSocket, connectSocket, disconnectSocket } from '../services/socket';
import {
  registerForPushNotificationsAsync,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
} from '../services/pushNotifications';

LogBox.ignoreLogs([
  "Codegen didn't run for RNCSafeAreaProvider",
  "Codegen didn't run for RNCSafeAreaView",
]);

function AuthHandler() {
  const { isAuthenticated, isLoading, requires2FA } = useAppSelector(state => state.auth);
  const segments = useSegments();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const loadAuth = async () => {
      try {
        const tokens = await AsyncStorage.getItem('authTokens');
        const userStr = await AsyncStorage.getItem('authUser');
        if (tokens) {
          const parsed = JSON.parse(tokens);
          dispatch(setAuthTokens(parsed));
          if (userStr) {
            dispatch(setUser(JSON.parse(userStr)));
          }
        }
      } catch (e) {
        // Ignored
      } finally {
        dispatch(setLoading(false));
        // Hydrate notification badge dots from storage
        dispatch(hydrateNotifications());
        setIsReady(true);
      }
    };
    loadAuth();
  }, []);

  // Real-time badge dot: listen for new announcements via socket
  useEffect(() => {
    if (!isAuthenticated) return;
    connectSocket();
    const socket = getSocket();
    const handleNewAnnouncement = () => {
      dispatch(persistSetTabUnseen('announcements'));
      dispatch(persistSetTabUnseen('dashboard'));
    };
    const handleNewLead = () => {
      dispatch(persistSetTabUnseen('leads'));
      dispatch(persistSetTabUnseen('dashboard'));
    };
    const handleNewTask = () => {
      dispatch(persistSetTabUnseen('tasks'));
      dispatch(persistSetTabUnseen('dashboard'));
    };
    const handleGeneralNotification = () => {
      dispatch(persistSetTabUnseen('dashboard'));
    };

    socket.on('announcement:new', handleNewAnnouncement);
    socket.on('lead:new', handleNewLead);
    socket.on('lead:converted', handleNewLead);
    socket.on('lead:status', handleNewLead);
    socket.on('task:new', handleNewTask);
    socket.on('task:assigned', handleNewTask);
    socket.on('task:completed', handleNewTask);
    socket.on('task:updated', handleNewTask);
    socket.on('notification:new', handleGeneralNotification);
    
    return () => {
      socket.off('announcement:new', handleNewAnnouncement);
      socket.off('lead:new', handleNewLead);
      socket.off('lead:converted', handleNewLead);
      socket.off('lead:status', handleNewLead);
      socket.off('task:new', handleNewTask);
      socket.off('task:assigned', handleNewTask);
      socket.off('task:completed', handleNewTask);
      socket.off('task:updated', handleNewTask);
      socket.off('notification:new', handleGeneralNotification);
    };
  }, [isAuthenticated]);

  // On login: fetch server-side unseen counts to restore badge dots
  useEffect(() => {
    if (!isAuthenticated) return;
    const syncUnseenFromServer = async () => {
      try {
        const { apiClient } = require('../api/client');
        const res = await apiClient.get('/users/me/unseen-counts');
        const { leads, tasks, announcements } = res.data?.data || res.data as { leads: boolean; tasks: boolean; announcements: boolean };
        if (leads) dispatch(persistSetTabUnseen('leads'));
        if (tasks) dispatch(persistSetTabUnseen('tasks'));
        if (announcements) dispatch(persistSetTabUnseen('announcements'));
        
        // If there's any unseen item, or if there are unread notifications, light up dashboard
        const notificationsRes = await apiClient.get('/notifications?limit=1');
        const unreadCount = notificationsRes.data?.data?.unreadCount || notificationsRes.data?.unreadCount || 0;
        if (leads || tasks || announcements || unreadCount > 0) {
          dispatch(persistSetTabUnseen('dashboard'));
        }
      } catch {
        // Non-critical — local AsyncStorage badges are still shown
      }
    };
    syncUnseenFromServer();
  }, [isAuthenticated]);

  // Push Notifications Setup
  useEffect(() => {
    if (!isAuthenticated) return;
    
    registerForPushNotificationsAsync();

    // Foreground notification listener
    const notificationListener = addNotificationReceivedListener(notification => {
      const type = notification.request.content.data?.type;
      if (type === 'NEW_LEAD' || type === 'LEAD_STATUS_CHANGED' || type === 'LEAD_ASSIGNED') {
        dispatch(persistSetTabUnseen('leads'));
      } else if (type === 'TASK_ASSIGNED') {
        dispatch(persistSetTabUnseen('tasks'));
      } else if (type === 'ANNOUNCEMENT') {
        dispatch(persistSetTabUnseen('announcements'));
      }
      dispatch(persistSetTabUnseen('dashboard'));
    });

    // Tap/Click response listener (Closed/Background state)
    const responseListener = addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      if (data?.resourceType === 'Lead') {
        router.push(`/(app)/leads/${data.resourceId}` as any);
      } else if (data?.resourceType === 'Task') {
        router.push(`/(app)/tasks/${data.resourceId}` as any);
      } else if (data?.resourceType === 'Announcement') {
        router.push(`/(app)/announcements` as any);
      }
    });

    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isReady || isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      // Redirect to the sign-in page.
      router.replace('/(auth)/login');
    } else if (isAuthenticated) {
      if (requires2FA && segments[1] !== 'verify-2fa') {
        router.replace('/(auth)/verify-2fa');
      } else if (!requires2FA && inAuthGroup) {
        // Redirect away from the sign-in page.
        router.replace('/(app)/dashboard');
      }
    }
  }, [isAuthenticated, isReady, isLoading, segments, requires2FA]);

  if (!isReady || isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return <Slot />;
}

import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <Provider store={store}>
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <StatusBar style="light" />
        <AuthHandler />
      </View>
    </Provider>
  );
}

