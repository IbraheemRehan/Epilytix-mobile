import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppDispatch } from '../index';

// Tabs that can have a "new content" dot
export type BadgeTab = 'announcements' | 'leads' | 'tasks' | 'dashboard';

interface NotificationsState {
  unseenTabs: Record<BadgeTab, boolean>;
  lastAnnouncementId: string | null;
}

const initialState: NotificationsState = {
  unseenTabs: {
    announcements: false,
    leads: false,
    tasks: false,
    dashboard: false,
  },
  lastAnnouncementId: null,
};

const STORAGE_KEY = 'epilytix_unseen_tabs';
const LAST_ANNOUNCEMENT_KEY = 'epilytix_last_announcement_id';

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    setTabUnseen(state, action: PayloadAction<BadgeTab>) {
      state.unseenTabs[action.payload] = true;
    },
    markTabSeen(state, action: PayloadAction<BadgeTab>) {
      state.unseenTabs[action.payload] = false;
    },
    setLastAnnouncementId(state, action: PayloadAction<string | null>) {
      state.lastAnnouncementId = action.payload;
    },
    hydrateFromStorage(state, action: PayloadAction<Partial<NotificationsState>>) {
      if (action.payload.unseenTabs) {
        state.unseenTabs = { ...state.unseenTabs, ...action.payload.unseenTabs };
      }
      if (action.payload.lastAnnouncementId !== undefined) {
        state.lastAnnouncementId = action.payload.lastAnnouncementId;
      }
    },
  },
});

export const { setTabUnseen, markTabSeen, setLastAnnouncementId, hydrateFromStorage } =
  notificationsSlice.actions;

// Thunk: persist seen state
export const persistMarkTabSeen = (tab: BadgeTab) => async (dispatch: AppDispatch) => {
  dispatch(markTabSeen(tab));
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const stored: Record<string, boolean> = raw ? JSON.parse(raw) : {};
    stored[tab] = false;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {}
};

// Thunk: persist new unseen tab
export const persistSetTabUnseen = (tab: BadgeTab) => async (dispatch: AppDispatch) => {
  dispatch(setTabUnseen(tab));
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const stored: Record<string, boolean> = raw ? JSON.parse(raw) : {};
    stored[tab] = true;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {}
};

// Thunk: check if there's a new announcement the user hasn't seen
export const checkNewAnnouncement =
  (latestAnnouncementId: string | null) => async (dispatch: AppDispatch) => {
    try {
      const stored = await AsyncStorage.getItem(LAST_ANNOUNCEMENT_KEY);
      if (latestAnnouncementId && stored !== latestAnnouncementId) {
        dispatch(persistSetTabUnseen('announcements'));
      }
    } catch {}
  };

// Thunk: mark announcement as seen & persist its ID
export const acknowledgeAnnouncement =
  (latestId: string | null) => async (dispatch: AppDispatch) => {
    dispatch(persistMarkTabSeen('announcements'));
    if (latestId) {
      try {
        await AsyncStorage.setItem(LAST_ANNOUNCEMENT_KEY, latestId);
      } catch {}
    }
  };

// Thunk: hydrate state from AsyncStorage on app start
export const hydrateNotifications = () => async (dispatch: AppDispatch) => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const unseenTabs = raw ? JSON.parse(raw) : {};
    const lastAnnouncementId = await AsyncStorage.getItem(LAST_ANNOUNCEMENT_KEY);
    dispatch(hydrateFromStorage({ unseenTabs, lastAnnouncementId }));
  } catch {}
};

export default notificationsSlice.reducer;
