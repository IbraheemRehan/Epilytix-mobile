import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '../store';
import { setAuthTokens, logout } from '../store/slices/authSlice';

import { Platform } from 'react-native';

/**
 * API URL Resolution:
 * - Android Emulator: 10.0.2.2 maps to the host machine's localhost
 * - iOS Simulator: localhost works directly  
 */
import Constants from 'expo-constants';

const isProd = !__DEV__;
const BASE_URL = isProd
  ? 'https://epilytixbackend.onrender.com/api/v1'
  : (() => {
      const debuggerHost = Constants.expoConfig?.hostUri;
      const HOST_IP = debuggerHost ? debuggerHost.split(':')[0] : 'localhost';
      return `http://${HOST_IP}:4000/api/v1`;
    })();


export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,  // 15s — faster failure detection
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    const token = store.getState().auth.token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthRequest = originalRequest.url?.includes('/auth/login') || originalRequest.url?.includes('/auth/register');
    
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRequest) {
      if (isRefreshing) {
        return new Promise(function(resolve, reject) {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers['Authorization'] = 'Bearer ' + token;
          return apiClient(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = store.getState().auth.refreshToken;
        if (!refreshToken) throw new Error('No refresh token');

        // Request a new token
        const res = await axios.post(`${BASE_URL}/auth/refresh`, {
          refreshToken,
        });

        const newTokens = res.data?.data || res.data;
        if (!newTokens || !newTokens.accessToken) {
          throw new Error('Invalid refresh response from server');
        }

        store.dispatch(setAuthTokens({
          token: newTokens.accessToken,
          refreshToken: newTokens.refreshToken
        }));
        
        await AsyncStorage.setItem('authTokens', JSON.stringify(newTokens));

        apiClient.defaults.headers.common['Authorization'] = `Bearer ${newTokens.accessToken}`;
        originalRequest.headers['Authorization'] = `Bearer ${newTokens.accessToken}`;
        
        processQueue(null, newTokens.accessToken);
        return apiClient(originalRequest);

      } catch (err) {
        processQueue(err, null);
        store.dispatch(logout());
        await AsyncStorage.removeItem('authTokens');
        await AsyncStorage.removeItem('authUser');
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
