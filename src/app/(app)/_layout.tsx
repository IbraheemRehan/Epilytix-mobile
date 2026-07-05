import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Tabs, Redirect } from 'expo-router';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { theme } from '../../theme/theme';
import { Ionicons } from '@expo/vector-icons';
import { hydrateNotifications } from '../../store/slices/notificationsSlice';

const HeaderLogo = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12 }}>
    <Image 
      source={require('../../../assets/logo.png')} 
      style={{ width: 28, height: 28 }} 
      contentFit="contain"
    />
    <View style={{ width: 1, height: 16, backgroundColor: 'rgba(255,255,255,0.2)' }} />
    <Image 
      source={require('../../../assets/EPX_transparent.png')} 
      style={{ width: 68, height: 20 }} 
      contentFit="contain"
    />
  </View>
);

export default function AppLayout() {
  const { isAuthenticated, requires2FA } = useAppSelector(state => state.auth);
  const { unseenTabs } = useAppSelector(state => state.notifications);
  const dispatch = useAppDispatch();

  // Hydrate notification badge state from AsyncStorage on mount
  useEffect(() => {
    dispatch(hydrateNotifications());
  }, []);

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }
  
  if (requires2FA) {
    return <Redirect href="/(auth)/verify-2fa" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: theme.colors.surface,
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
        },
        headerTitle: () => <HeaderLogo />,
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          height: 76,
          paddingBottom: 14,
          paddingTop: 10,
        },
        tabBarActiveTintColor: theme.colors.text.primary,
        tabBarInactiveTintColor: theme.colors.text.secondary,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Overview',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart" size={size} color={color} />
          ),
          tabBarBadge: unseenTabs.dashboard ? '' : undefined,
          tabBarBadgeStyle: unseenTabs.dashboard
            ? {
                backgroundColor: '#FF3B30',
                minWidth: 10,
                height: 10,
                borderRadius: 5,
                fontSize: 1,
                lineHeight: 10,
                paddingHorizontal: 0,
                top: 2,
              }
            : undefined,
        }}
      />
      <Tabs.Screen
        name="leads"
        options={{
          title: 'Clients',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people" size={size} color={color} />
          ),
          tabBarBadge: unseenTabs.leads ? '' : undefined,
          tabBarBadgeStyle: unseenTabs.leads
            ? {
                backgroundColor: '#FF3B30',
                minWidth: 10,
                height: 10,
                borderRadius: 5,
                fontSize: 1,
                lineHeight: 10,
                paddingHorizontal: 0,
                top: 2,
              }
            : undefined,
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkbox-outline" size={size} color={color} />
          ),
          tabBarBadge: unseenTabs.tasks ? '' : undefined,
          tabBarBadgeStyle: unseenTabs.tasks
            ? {
                backgroundColor: '#FF3B30',
                minWidth: 10,
                height: 10,
                borderRadius: 5,
                fontSize: 1,
                lineHeight: 10,
                paddingHorizontal: 0,
                top: 2,
              }
            : undefined,
        }}
      />
      <Tabs.Screen
        name="announcements"
        options={{
          title: 'Updates',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="megaphone-outline" size={size} color={color} />
          ),
          tabBarBadge: unseenTabs.announcements ? '' : undefined,
          tabBarBadgeStyle: unseenTabs.announcements
            ? {
                backgroundColor: '#FF3B30',
                minWidth: 10,
                height: 10,
                borderRadius: 5,
                fontSize: 1,
                lineHeight: 10,
                paddingHorizontal: 0,
                top: 2,
              }
            : undefined,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size} color={color} />
          ),
        }}
      />
      {/* Hidden from tab bar — accessed via Settings navigation */}
      <Tabs.Screen
        name="founders"
        options={{
          title: 'Founders',
          href: null,
        }}
      />
      <Tabs.Screen
        name="content"
        options={{
          title: 'Content',
          href: null,
        }}
      />
      <Tabs.Screen
        name="security"
        options={{
          title: 'Security',
          href: null,
        }}
      />
      <Tabs.Screen
        name="newsletter"
        options={{
          title: 'Newsletter',
          href: null,
        }}
      />
      <Tabs.Screen
        name="deletion-approvals"
        options={{
          title: 'Deletion Approvals',
          href: null, // Hidden from tab bar
        }}
      />
    </Tabs>
  );
}
