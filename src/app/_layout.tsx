import { Slot, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { store } from '../store';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setAuthTokens, setLoading, setUser } from '../store/slices/authSlice';
import { hydrateNotifications, persistSetTabUnseen } from '../store/slices/notificationsSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, ActivityIndicator, LogBox, Text, Image, Animated, TouchableOpacity, AppState, AppStateStatus } from 'react-native';
import { theme } from '../theme/theme';
import { getSocket, connectSocket, disconnectSocket } from '../services/socket';
import { Ionicons } from '@expo/vector-icons';
import {
  registerForPushNotificationsAsync,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
} from '../services/pushNotifications';

function CustomSplashScreen() {
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.96));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000000' }}>
      <Animated.View style={{ opacity: fadeAnim, transform: [{ scale: scaleAnim }], alignItems: 'center' }}>
        <Image
          source={require('../../assets/Epilytix.jpeg')}
          style={{ width: 230, height: 65, marginBottom: 8 }}
          resizeMode="contain"
        />
        <Text style={{
          fontSize: 13,
          fontStyle: 'italic',
          color: '#A1A1AA',
          letterSpacing: 1.5,
          textTransform: 'lowercase',
        }}>
          where chaos becomes clarity
        </Text>
      </Animated.View>
    </View>
  );
}

LogBox.ignoreLogs([
  "Codegen didn't run for RNCSafeAreaProvider",
  "Codegen didn't run for RNCSafeAreaView",
]);

function AuthHandler() {
  const { isAuthenticated, isLoading, requires2FA, user } = useAppSelector(state => state.auth);
  const segments = useSegments();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isReady, setIsReady] = useState(false);

  const [toast, setToast] = useState<{ title: string; body: string; type: string } | null>(null);
  const slideAnim = useState(new Animated.Value(-120))[0];

  const showToast = (title: string, body: string, type: string) => {
    setToast({ title, body, type });
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 40,
      friction: 7,
    }).start();

    // Auto-hide toast after 4.5 seconds
    setTimeout(() => {
      Animated.timing(slideAnim, {
        toValue: -120,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        setToast(null);
      });
    }, 4500);
  };

  const handleToastPress = () => {
    if (!toast) return;
    Animated.timing(slideAnim, {
      toValue: -120,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setToast(null);
    });

    if (toast.type === 'ANNOUNCEMENT') {
      router.push('/(app)/announcements' as any);
    } else if (['NEW_LEAD', 'LEAD_STATUS_CHANGED', 'LEAD_ASSIGNED'].includes(toast.type)) {
      router.push('/(app)/leads' as any);
    } else if (toast.type === 'TASK_ASSIGNED') {
      router.push('/(app)/tasks' as any);
    }
  };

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
    const handleGeneralNotification = (noti: any) => {
      dispatch(persistSetTabUnseen('dashboard'));
      if (noti && noti.title && noti.body) {
        showToast(noti.title, noti.body, noti.type);
      }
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

  // Keep-Alive / Wake Render Server Ping
  useEffect(() => {
    const pingServer = async () => {
      try {
        const { apiClient } = require('../api/client');
        console.log('[Wakeup] Pinging server to awake/keep alive...');
        if (isAuthenticated) {
          await apiClient.get('/users/me/unseen-counts');
        } else {
          const axios = require('axios');
          await axios.get(apiClient.defaults.baseURL + '/auth/login');
        }
        console.log('[Wakeup] Ping sent successfully');
      } catch (err) {
        console.log('[Wakeup] Ping sent (booting up or auth rejected):', err);
      }
    };

    pingServer();

    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        pingServer();
      }
    });

    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        pingServer();
      }
    }, 5 * 60 * 1000);

    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, [isAuthenticated]);

  // Push Notifications Setup
  useEffect(() => {
    if (!isAuthenticated) return;
    
    registerForPushNotificationsAsync();

    // Foreground notification listener
    const notificationListener = addNotificationReceivedListener(notification => {
      const type = notification.request.content.data?.type;
      const title = notification.request.content.title;
      const body = notification.request.content.body;
      if (type === 'NEW_LEAD' || type === 'LEAD_STATUS_CHANGED' || type === 'LEAD_ASSIGNED') {
        dispatch(persistSetTabUnseen('leads'));
      } else if (type === 'TASK_ASSIGNED') {
        dispatch(persistSetTabUnseen('tasks'));
      } else if (type === 'ANNOUNCEMENT') {
        dispatch(persistSetTabUnseen('announcements'));
      }
      dispatch(persistSetTabUnseen('dashboard'));
      if (title && body) {
        showToast(title, body, type || 'INFO');
      }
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

  return (
    <View style={{ flex: 1 }}>
      <Slot />
      {toast && (
        <Animated.View
          style={{
            position: 'absolute',
            top: 50,
            left: 16,
            right: 16,
            transform: [{ translateY: slideAnim }],
            zIndex: 9999,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleToastPress}
            style={{
              flexDirection: 'row',
              backgroundColor: '#12121e',
              borderRadius: 12,
              padding: 16,
              borderWidth: 1,
              borderColor: 'rgba(250, 3, 149, 0.3)',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 5,
              alignItems: 'center',
            }}
          >
            <View
              style={{
                width: 4,
                height: 36,
                backgroundColor:
                  toast.type === 'ANNOUNCEMENT'
                    ? '#fa0395'
                    : ['NEW_LEAD', 'LEAD_STATUS_CHANGED', 'LEAD_ASSIGNED'].includes(toast.type)
                    ? '#10b981'
                    : '#3b82f6',
                borderRadius: 2,
                marginRight: 12,
              }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: 'bold', marginBottom: 2 }}>
                {toast.title}
              </Text>
              <Text style={{ color: '#a1a1aa', fontSize: 12 }} numberOfLines={2}>
                {toast.body}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                Animated.timing(slideAnim, {
                  toValue: -120,
                  duration: 200,
                  useNativeDriver: true,
                }).start(() => setToast(null));
              }}
              style={{ marginLeft: 8, padding: 4 }}
            >
              <Ionicons name="close" size={20} color="#a1a1aa" />
            </TouchableOpacity>
          </TouchableOpacity>
        </Animated.View>
      )}
    </View>
  );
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

