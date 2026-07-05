import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '../store';
import { setAuthTokens, logout } from '../store/slices/authSlice';
import Constants from 'expo-constants';

// ─── URL CONFIG ───────────────────────────────────────────────────────────────
// Deployed Render backend — always used on physical devices & production builds
const PROD_URL = 'https://epilytixbackend.onrender.com/api/v1';

// Set to true  → always hit Render (physical device testing with deployed backend)
// Set to false → hit your local machine (emulator / laptop dev)
const USE_DEPLOYED_BACKEND = true;

const BASE_URL = USE_DEPLOYED_BACKEND
  ? PROD_URL
  : (() => {
      const debuggerHost = Constants.expoConfig?.hostUri;
      const HOST_IP = debuggerHost ? debuggerHost.split(':')[0] : 'localhost';
      return `http://${HOST_IP}:4000/api/v1`;
    })();
// ─────────────────────────────────────────────────────────────────────────────

console.log('[API] Using BASE_URL:', BASE_URL);

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 30000, // 30s — Render free tier cold starts can take 20–50s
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
    const isAuthRequest =
      originalRequest.url?.includes('/auth/login') ||
      originalRequest.url?.includes('/auth/register');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRequest) {
      if (isRefreshing) {
        return new Promise(function (resolve, reject) {
          failedQueue.push({ resolve, reject });
        })
          .then(token => {
            originalRequest.headers['Authorization'] = 'Bearer ' + token;
            return apiClient(originalRequest);
          })
          .catch(err => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = store.getState().auth.refreshToken;
        if (!refreshToken) throw new Error('No refresh token');

        const res = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });

        const newTokens = res.data?.data || res.data;
        if (!newTokens || !newTokens.accessToken) {
          throw new Error('Invalid refresh response from server');
        }

        store.dispatch(setAuthTokens({
          token: newTokens.accessToken,
          refreshToken: newTokens.refreshToken,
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