# 📱 Epilytix Mobile App

A cross-platform mobile application built with **React Native (v0.86)**, **Expo SDK (v57)**, **TypeScript**, and **Redux Toolkit**. Designed for company executives, CEOs, and founders to manage real-time CRM pipelines, lead actions, task priorities, internal announcements, 2FA security, and OTP deletion approvals on the go.

---

## 📑 Table of Contents

- [Features](#-features)
- [Tech Stack & Architecture](#-tech-stack--architecture)
- [Project Directory Layout](#-project-directory-layout)
- [Design System & Aesthetics](#-design-system--aesthetics)
- [Getting Started](#-getting-started)
- [Security & Environment Secrets](#-security--environment-secrets)
- [Building & Deployment (EAS)](#-building--deployment-eas)

---

## ✨ Features

- **📊 Executive Command Center**:
  - Live CRM metrics: total leads, open task priority counts, conversion performance, and unread notifications.
  - Quick action shortcuts for lead management, team tasks, and announcements.
- **💼 CRM Lead Pipeline Management**:
  - Filter leads by status (`NEW`, `CONTACTED`, `IN_PROGRESS`, `CLOSED_WON`, `CLOSED_LOST`) and lead source.
  - View detailed lead history timelines and record internal activity notes.
  - Assign lead owners and trigger secure OTP deletion requests.
- **🔐 Deletion Request Approvals**:
  - Exclusive workflow for CEOs & Founders to approve or reject OTP-protected lead deletion requests.
- **📋 Tasks & Priority Matrix**:
  - Create and manage team tasks with priorities (`HIGH`, `MEDIUM`, `LOW`) and privacy scopes (`isPrivate`).
  - Direct association with CRM leads and real-time push notifications on task assignment.
- **🔐 Security & Device Governance**:
  - Two-Factor Authentication (2FA/TOTP) setup with QR code scanner and token validator.
  - View registered active device bindings, device model/OS info, and manage active sessions.
- **📡 Real-Time WebSockets & Push Notifications**:
  - Integrated `socket.io-client` for instant live updates.
  - Native mobile push notification alerts powered by `expo-notifications` and FCM.
- **🔄 Offline Delta Synchronization**:
  - Automatic synchronization engine pulling changes updated since last sync and pushing offline actions with version conflict resolution.

---

## 🛠️ Tech Stack & Architecture

| Layer | Technology |
| :--- | :--- |
| **Framework** | React Native 0.86 + Expo SDK 57 |
| **Navigation** | `expo-router` v57 (File-based typed routing) |
| **State Management** | Redux Toolkit (`@reduxjs/toolkit`) + `react-redux` |
| **Form Handling** | `react-hook-form` + `zod` validation |
| **HTTP Client** | Axios + JWT Auto-Refresh Queue + Device Fingerprint Interceptor |
| **Real-Time Engine** | `socket.io-client` v4.8 |
| **Push Notifications** | `expo-notifications` + `expo-device` |
| **Animations & Glass Effect** | `react-native-reanimated` v4.5 + `expo-glass-effect` |
| **Storage** | `@react-native-async-storage/async-storage` |

---

## 📂 Project Directory Layout

```
Epilytix-mobile/
├── src/
│   ├── api/             # Axios instance, baseURL resolution, request/response interceptors
│   ├── app/             # Expo Router file-based screens
│   │   ├── (auth)/      # Login, 2FA Verification, Forgot & Reset Password
│   │   ├── (app)/       # Dashboard, Leads, Tasks, Announcements, Deletion Approvals, Settings, Security
│   │   ├── onboarding.tsx
│   │   └── _layout.tsx  # Root navigation provider, Redux setup, Socket listener
│   ├── components/      # Reusable UI components (Buttons, Inputs, Cards, Modals)
│   ├── services/        # Socket.IO connection manager & Push Notification handler
│   ├── store/           # Redux store configuration & slices (authSlice, notificationsSlice)
│   ├── theme/           # Design system tokens (Colors, Typography, Spacing, Shadows)
│   └── types/           # TypeScript interfaces & API payload schemas
├── assets/              # App icons, splash screens, and images
├── app.json             # Expo project configuration
├── eas.json             # EAS Build & Deployment profiles
├── google-services.json.example # Template for Google Firebase services
└── tsconfig.json        # TypeScript configuration
```

---

## 🎨 Design System & Aesthetics

The application adheres to a modern, luxury monochrome theme defined in `src/theme/theme.ts`:
- **Background**: Deep black (`#000000`) paired with subtle surface containers (`#0A0A0A`).
- **Borders & Highlights**: Subtle translucent white borders (`rgba(255, 255, 255, 0.15)`).
- **Typography**: High-contrast typography with bold header weights and legible body sizes.
- **Glassmorphism**: Glass-blur cards and backdrop filters using `expo-glass-effect`.

---

## 🚦 Getting Started

### Prerequisites
- Node.js >= 20.x
- npm >= 10.x
- Expo Go app on a physical device, or an Android Emulator / iOS Simulator.

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Setup Google Services file (Local Development)
cp google-services.json.example google-services.json
# Fill in your Firebase current_key and project credentials in google-services.json
```

### Running the App

```bash
# Start Expo dev server
npm start

# Run on Android Emulator
npm run android

# Run on iOS Simulator (macOS only)
npm run ios

# Run in Web browser
npm run web
```

---

## 🔒 Security & Environment Secrets

- **`google-services.json` Exclusion**:
  `google-services.json` is excluded in `.gitignore` to prevent API keys from being committed to public version control.
- **Local vs. Deployed Backend Configuration**:
  Toggle `USE_DEPLOYED_BACKEND` in `src/api/client.ts`:
  ```typescript
  // Set to true  → hits deployed Render production backend
  // Set to false → hits local Expo host machine (http://<HOST_IP>:4000/api/v1)
  const USE_DEPLOYED_BACKEND = true;
  ```

---

## 📦 Building & Deployment (EAS)

This project is pre-configured for **Expo Application Services (EAS)**:

```bash
# 1. Install EAS CLI
npm install -g eas-cli

# 2. Login to Expo account
eas login

# 3. Create Android APK / AAB build
eas build --platform android --profile preview

# 4. Create Production Android build
eas build --platform android --profile production
```
