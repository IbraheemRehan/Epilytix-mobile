import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { theme } from '../../theme/theme';
import { apiClient } from '../../api/client';
import { setAuthTokens, setUser, setRequire2FA } from '../../store/slices/authSlice';

export default function Verify2FAScreen() {
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector(state => state.auth);
  
  // Read tempToken passed from login screen
  const params = useLocalSearchParams();
  const tempToken = params.tempToken as string;

  const handleVerify = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await apiClient.post('/auth/2fa/verify', {
        tempToken,
        otp: token,
      });

      // Handle TransformInterceptor wrapping
      const result = response.data?.data || response.data;

      dispatch(setAuthTokens({
        token: result.accessToken,
        refreshToken: result.refreshToken,
      }));
      dispatch(setUser(result.user));
      dispatch(setRequire2FA(false)); // Clear 2FA requirement
      // Root layout will handle redirecting away from auth group
    } catch (err: any) {
      console.log('[Verify 2FA] Error:', err.message);
      const msg = err.response?.data?.message 
        || err.response?.data?.data?.message 
        || 'Verification failed. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Two-Factor Authentication</Text>
        <Text style={styles.subtitle}>Enter the code sent to your email or authenticator app.</Text>
        
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Authentication Code</Text>
          <TextInput
            style={styles.input}
            placeholder="000000"
            placeholderTextColor={theme.colors.text.secondary}
            keyboardType="number-pad"
            maxLength={6}
            value={token}
            onChangeText={setToken}
          />
        </View>

        <TouchableOpacity 
          style={[styles.button, loading && styles.buttonDisabled]} 
          onPress={handleVerify}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={theme.colors.surface} />
          ) : (
            <Text style={styles.buttonText}>Verify</Text>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  card: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.xl,
    borderRadius: theme.spacing.md,
    ...theme.shadows.medium,
  },
  title: {
    ...theme.typography.h2,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    ...theme.typography.bodySmall,
    marginBottom: theme.spacing.xl,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: theme.spacing.md,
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
    textAlign: 'center',
    letterSpacing: 8,
    fontSize: 24,
  },
  button: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.md,
    borderRadius: theme.spacing.sm,
    alignItems: 'center',
    marginTop: theme.spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    ...theme.typography.h3,
    color: theme.colors.text.inverse,
  },
  backButton: {
    padding: theme.spacing.md,
    alignItems: 'center',
    marginTop: theme.spacing.xs,
  },
  backButtonText: {
    ...theme.typography.bodySmall,
    color: theme.colors.accent, // Use magenta accent instead of primary purple for better visibility on dark
  },
  errorText: {
    ...theme.typography.bodySmall,
    color: theme.colors.error,
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
});
