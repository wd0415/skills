#!/usr/bin/env node
import { argv, exit, stderr, stdout } from 'node:process';
import { mkdir, writeFile, rm, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const TEMPLATES = {};

// ──────────────────────────────────────────────────────────────────────────
// Helpers for embedding template-literal-bearing TSX
// ──────────────────────────────────────────────────────────────────────────
const $$ = '${';  // sentinel for embedding ${...} inside template literals

// ──────────────────────────────────────────────────────────────────────────
// Configs + index.ts + global.css + .gitignore + nativewind-env.d.ts
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['index.ts'] = `import 'expo-router/entry';\n`;

TEMPLATES['src/global.css'] = `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`;

TEMPLATES['nativewind-env.d.ts'] = `/// <reference types="nativewind/types" />\n`;

TEMPLATES['babel.config.js'] = `module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
  };
};
`;

TEMPLATES['metro.config.js'] = `const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
module.exports = withNativeWind(config, { input: './src/global.css' });
`;

TEMPLATES['tailwind.config.js'] = "const { tokens } = require('./src/shared/theme/tokens');\n\n"
  + "module.exports = {\n"
  + "  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],\n"
  + "  presets: [require('nativewind/preset')],\n"
  + "  theme: {\n"
  + "    extend: {\n"
  + "      colors: {\n"
  + "        brand: tokens.color.brand,\n"
  + "        ink: tokens.color.ink,\n"
  + "        bg: tokens.color.bg,\n"
  + "        success: tokens.color.success,\n"
  + "        warning: tokens.color.warning,\n"
  + "        danger: tokens.color.danger,\n"
  + "      },\n"
  + "      borderRadius: {\n"
  + "        sm: `${tokens.radius.sm}px`,\n"
  + "        md: `${tokens.radius.md}px`,\n"
  + "        lg: `${tokens.radius.lg}px`,\n"
  + "        xl: `${tokens.radius.xl}px`,\n"
  + "        full: `${tokens.radius.pill}px`,\n"
  + "      },\n"
  + "      fontSize: {\n"
  + "        xs: [`${tokens.font.size.xs}px`, { lineHeight: '16px' }],\n"
  + "        sm: [`${tokens.font.size.sm}px`, { lineHeight: '18px' }],\n"
  + "        base: [`${tokens.font.size.base}px`, { lineHeight: '22px' }],\n"
  + "        md: [`${tokens.font.size.md}px`, { lineHeight: '24px' }],\n"
  + "        lg: [`${tokens.font.size.lg}px`, { lineHeight: '26px' }],\n"
  + "        xl: [`${tokens.font.size.xl}px`, { lineHeight: '30px' }],\n"
  + "        '2xl': [`${tokens.font.size['2xl']}px`, { lineHeight: '36px' }],\n"
  + "      },\n"
  + "    },\n"
  + "  },\n"
  + "  plugins: [],\n"
  + "};\n";

TEMPLATES['tsconfig.json'] = JSON.stringify({
  extends: "expo/tsconfig.base",
  compilerOptions: {
    strict: true,
    paths: { "@/*": ["./src/*"] },
  },
  include: ["**/*.ts", "**/*.tsx", "nativewind-env.d.ts"],
}, null, 2) + '\n';

TEMPLATES['.gitignore'] = `# dependencies
node_modules/

# Expo
.expo/
dist/
web-build/
expo-env.d.ts

# Native
.kotlin/
*.orig.*
*.jks
*.p8
*.p12
*.key
*.mobileprovision

# Metro
.metro-health-check*

# debug
npm-debug.*
yarn-debug.*
yarn-error.*

# macOS
.DS_Store
*.pem

# local env files
.env*.local

# typescript
*.tsbuildinfo

# generated native folders
/ios
/android
`;

TEMPLATES['package.json'] = (opts) => {
  const deps = {
    "@expo/vector-icons": "^15.0.3",
    "@react-native-async-storage/async-storage": "2.2.0",
    "expo": "~54.0.33",
    "expo-constants": "~18.0.13",
    "expo-linking": "~8.0.11",
    "expo-router": "~6.0.23",
    "expo-secure-store": "~15.0.8",
    "expo-status-bar": "~3.0.9",
    "nativewind": "^4.2.3",
    "react": "19.1.0",
    "react-native": "0.81.5",
    "react-native-gesture-handler": "~2.28.0",
    "react-native-reanimated": "4.3.0",
    "react-native-safe-area-context": "~5.6.0",
    "react-native-screens": "~4.16.0",
    "react-native-worklets": "0.8.0",
    "zustand": "^5.0.12",
  };
  if (opts.mode === 'local-first') deps['expo-sqlite'] = "~16.0.10";
  if (opts.mode === 'backend-api') deps['react-native-url-polyfill'] = "^3.0.0";
  const pkg = {
    name: opts.name,
    version: "1.0.0",
    main: "expo-router/entry",
    scripts: {
      start: "expo start",
      android: "expo run:android",
      ios: "expo run:ios",
      web: "expo start --web",
    },
    dependencies: deps,
    devDependencies: {
      "@types/react": "~19.1.0",
      "babel-preset-expo": "^55.0.18",
      "prettier-plugin-tailwindcss": "^0.6.14",
      "tailwindcss": "^3.4.19",
      "typescript": "~5.9.2",
    },
    private: true,
  };
  return JSON.stringify(pkg, null, 2) + '\n';
};

TEMPLATES['app.json'] = (opts) => {
  const pkgId = `com.example.${opts.name.replace(/-/g, '')}`;
  return JSON.stringify({
    expo: {
      name: opts.name,
      slug: opts.name,
      scheme: opts.name,
      version: "1.0.0",
      orientation: "portrait",
      icon: "./assets/icon.png",
      userInterfaceStyle: "light",
      newArchEnabled: true,
      splash: { image: "./assets/splash-icon.png", resizeMode: "contain", backgroundColor: "#ffffff" },
      ios: { supportsTablet: true, bundleIdentifier: pkgId },
      android: {
        adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#ffffff" },
        edgeToEdgeEnabled: true,
        predictiveBackGestureEnabled: false,
        package: pkgId,
      },
      web: { favicon: "./assets/favicon.png" },
      plugins: ["expo-router", "expo-secure-store"],
    },
  }, null, 2) + '\n';
};

// ──────────────────────────────────────────────────────────────────────────
// Theme tokens
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/shared/theme/tokens.ts'] = `export const tokens = {
  color: {
    brand: { 50: '#EEF2FF', 100: '#DDE6FF', 200: '#BCCCFF', 400: '#6E8BFF', 500: '#4D6BFE', 600: '#3D5BE8', 700: '#2F47BE' },
    ink:   { 900: '#0F172A', 700: '#1F2937', 500: '#475569', 400: '#94A3B8', 300: '#CBD5E1', 200: '#E2E8F0', 100: '#F1F5F9', 50: '#F8FAFC' },
    bg:    { base: '#FFFFFF', subtle: '#F7F8FA', elevated: '#FFFFFF' },
    success: '#10B981', warning: '#F59E0B', danger: '#EF4444',
  },
  radius: { sm: 6, md: 10, lg: 14, xl: 20, pill: 9999 },
  font: {
    size:   { xs: 11, sm: 13, base: 15, md: 16, lg: 18, xl: 22, '2xl': 28 },
  },
} as const;
`;

// ──────────────────────────────────────────────────────────────────────────
// UI components
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/shared/ui/PressableEffect.tsx'] = `import { forwardRef } from 'react';
import { Platform, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

const DEFAULT_RIPPLE_COLOR = 'rgba(15, 23, 42, 0.08)';
const PRESSED_OPACITY = 0.6;
const PRESSED_SCALE = 0.97;

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  rippleColor?: string;
};

export const PressableEffect = forwardRef<View, Props>(function PressableEffect(
  { style, rippleColor, android_ripple, disabled, ...rest },
  ref,
) {
  const ripple = disabled
    ? undefined
    : (android_ripple ?? { color: rippleColor ?? DEFAULT_RIPPLE_COLOR, borderless: false });

  return (
    <Pressable
      ref={ref}
      {...rest}
      disabled={disabled}
      android_ripple={ripple}
      style={(state) => {
        const userStyle = typeof style === 'function' ? style(state) : style;
        if (disabled || Platform.OS !== 'ios') return userStyle;
        return [userStyle, state.pressed && { opacity: PRESSED_OPACITY, transform: [{ scale: PRESSED_SCALE }] }];
      }}
    />
  );
});
`;

TEMPLATES['src/shared/ui/Button.tsx'] = "import { ActivityIndicator, View, Text } from 'react-native';\n"
  + "import { ReactNode } from 'react';\n"
  + "import { PressableEffect } from './PressableEffect';\n"
  + "\n"
  + "type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';\n"
  + "type Size = 'sm' | 'md' | 'lg';\n"
  + "\n"
  + "type Props = {\n"
  + "  children: ReactNode;\n"
  + "  onPress?: () => void;\n"
  + "  variant?: Variant;\n"
  + "  size?: Size;\n"
  + "  disabled?: boolean;\n"
  + "  loading?: boolean;\n"
  + "  className?: string;\n"
  + "};\n"
  + "\n"
  + "const variantCls: Record<Variant, string> = {\n"
  + "  primary: 'bg-brand-500 active:bg-brand-600',\n"
  + "  secondary: 'bg-brand-50 active:bg-brand-100',\n"
  + "  ghost: 'bg-transparent active:bg-ink-100',\n"
  + "  danger: 'bg-danger active:opacity-90',\n"
  + "};\n"
  + "const variantTextCls: Record<Variant, string> = {\n"
  + "  primary: 'text-white',\n"
  + "  secondary: 'text-brand-600',\n"
  + "  ghost: 'text-ink-700',\n"
  + "  danger: 'text-white',\n"
  + "};\n"
  + "const sizeCls: Record<Size, string> = {\n"
  + "  sm: 'px-3 h-8 rounded-full',\n"
  + "  md: 'px-4 h-11 rounded-full',\n"
  + "  lg: 'px-5 h-12 rounded-full',\n"
  + "};\n"
  + "const sizeTextCls: Record<Size, string> = {\n"
  + "  sm: 'text-sm font-medium',\n"
  + "  md: 'text-base font-semibold',\n"
  + "  lg: 'text-md font-semibold',\n"
  + "};\n"
  + "\n"
  + "export function Button({\n"
  + "  children, onPress, variant = 'primary', size = 'md',\n"
  + "  disabled, loading, className = '',\n"
  + "}: Props) {\n"
  + "  const isDisabled = disabled || loading;\n"
  + "  return (\n"
  + "    <PressableEffect\n"
  + "      onPress={isDisabled ? undefined : onPress}\n"
  + "      disabled={isDisabled}\n"
  + "      className={`" + "${variantCls[variant]} ${sizeCls[size]} ${isDisabled ? 'opacity-50' : ''} flex-row items-center justify-center ${className}" + "`}\n"
  + "    >\n"
  + "      {loading ? (\n"
  + "        <View className=\"mr-2\">\n"
  + "          <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? '#fff' : '#4D6BFE'} size=\"small\" />\n"
  + "        </View>\n"
  + "      ) : null}\n"
  + "      <Text className={`" + "${variantTextCls[variant]} ${sizeTextCls[size]}" + "`}>{children}</Text>\n"
  + "    </PressableEffect>\n"
  + "  );\n"
  + "}\n";

TEMPLATES['src/shared/ui/TextField.tsx'] = "import { forwardRef } from 'react';\n"
  + "import { View, Text, TextInput, TextInputProps } from 'react-native';\n"
  + "\n"
  + "type Props = TextInputProps & {\n"
  + "  label?: string;\n"
  + "  error?: string;\n"
  + "  containerClassName?: string;\n"
  + "};\n"
  + "\n"
  + "export const TextField = forwardRef<TextInput, Props>(function TextField(\n"
  + "  { label, error, containerClassName = '', ...rest },\n"
  + "  ref,\n"
  + ") {\n"
  + "  return (\n"
  + "    <View className={containerClassName}>\n"
  + "      {label ? <Text className=\"text-sm font-medium text-ink-700 mb-1.5\">{label}</Text> : null}\n"
  + "      <TextInput\n"
  + "        ref={ref}\n"
  + "        placeholderTextColor=\"#94A3B8\"\n"
  + "        className={`border border-ink-200 rounded-lg h-11 px-3 text-base text-ink-900 bg-bg-base " + "${error ? 'border-danger' : 'focus:border-brand-500'}" + "`}\n"
  + "        {...rest}\n"
  + "      />\n"
  + "      {error ? <Text className=\"text-sm text-danger mt-1\">{error}</Text> : null}\n"
  + "    </View>\n"
  + "  );\n"
  + "});\n";

TEMPLATES['src/shared/ui/ConfirmModal.tsx'] = `import { Modal, View, Text, Pressable } from 'react-native';
import { Button } from './Button';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
};

export function ConfirmModal({
  visible, title, message,
  confirmText = '确定', cancelText = '取消',
  onConfirm, onCancel,
}: Props) {
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel ?? onConfirm}>
      <Pressable className="flex-1 bg-ink-900/40 items-center justify-center px-8" onPress={onCancel}>
        <View className="w-full bg-bg-base rounded-xl p-5">
          <Text className="text-lg font-semibold text-ink-900 mb-2">{title}</Text>
          {message ? <Text className="text-base text-ink-500 mb-4">{message}</Text> : null}
          <View className="flex-row gap-3 mt-2">
            {onCancel ? (
              <View className="flex-1">
                <Button variant="ghost" onPress={onCancel}>{cancelText}</Button>
              </View>
            ) : null}
            <View className="flex-1">
              <Button onPress={onConfirm}>{confirmText}</Button>
            </View>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}
`;

// ──────────────────────────────────────────────────────────────────────────
// Utils
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/shared/utils/text.ts'] = `const THINK_BLOCK = /<think>[\\s\\S]*?<\\/think>/gi;
const UNCLOSED_THINK = /<think>[\\s\\S]*$/i;

export function stripThinkBlocks(content: string): string {
  if (!content) return content;
  const closedRemoved = content.replace(THINK_BLOCK, '');
  const trailingRemoved = closedRemoved.replace(UNCLOSED_THINK, '');
  return trailingRemoved.replace(/^\\s+/, '');
}
`;

TEMPLATES['src/shared/utils/time.ts'] = "export function formatRelativeTime(iso: string): string {\n"
  + "  const d = new Date(iso);\n"
  + "  const now = new Date();\n"
  + "  const sameDay = d.toDateString() === now.toDateString();\n"
  + "  if (sameDay) {\n"
  + "    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });\n"
  + "  }\n"
  + "  const yesterday = new Date(now);\n"
  + "  yesterday.setDate(now.getDate() - 1);\n"
  + "  if (d.toDateString() === yesterday.toDateString()) return '昨天';\n"
  + "  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);\n"
  + "  if (diffDays < 7) return `" + "${diffDays} 天前" + "`;\n"
  + "  return `" + "${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}" + "`;\n"
  + "}\n";

// ──────────────────────────────────────────────────────────────────────────
// .gitkeep placeholders
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/shared/stores/.gitkeep'] = '';
TEMPLATES['src/shared/types/.gitkeep'] = '';

// ──────────────────────────────────────────────────────────────────────────
// Auth: store, bus, sessionStorage (mode-agnostic)
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/shared/auth/authStore.ts'] = `import { create } from 'zustand';

export type PublicUser = {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
};

type Status = 'loading' | 'authed' | 'anon';

type AuthState = {
  status: Status;
  user: PublicUser | null;
  setUser: (user: PublicUser) => void;
  clear: () => void;
  setStatus: (status: Status) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,
  setUser: (user) => set({ user, status: 'authed' }),
  clear: () => set({ user: null, status: 'anon' }),
  setStatus: (status) => set({ status }),
}));
`;

TEMPLATES['src/shared/auth/authBus.ts'] = `type Listener = () => void;

class AuthBus {
  private listeners = new Set<Listener>();
  onSessionExpired(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }
  emitSessionExpired() {
    for (const fn of this.listeners) fn();
  }
}

export const authBus = new AuthBus();
`;

TEMPLATES['src/shared/auth/sessionStorage.ts'] = (opts) => `import * as SecureStore from 'expo-secure-store';

const KEY = '${opts.name}.sessionId';

export const sessionStorage = {
  async get(): Promise<string | null> {
    return (await SecureStore.getItemAsync(KEY)) ?? null;
  },
  async set(value: string): Promise<void> {
    await SecureStore.setItemAsync(KEY, value);
  },
  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(KEY);
  },
};
`;

// AuthGate is mode-aware: local-first opens the DB; backend-api reads sessionId.
const AUTH_GATE_LOCAL = `import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useAuthStore } from './authStore';
import { getCurrentUser } from '@/shared/local-services/localAuthService';
import { openDatabase } from '@/shared/db';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const setStatus = useAuthStore((s) => s.setStatus);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try { await openDatabase(); }
      catch { if (!cancelled) setStatus('anon'); return; }
      if (cancelled) return;
      const user = await getCurrentUser();
      if (cancelled) return;
      if (user) useAuthStore.setState({ user, status: 'authed' });
      else setStatus('anon');
    })();
    return () => { cancelled = true; };
  }, [setStatus]);

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-bg-base">
        <ActivityIndicator color="#4D6BFE" />
      </View>
    );
  }
  return <>{children}</>;
}
`;

const AUTH_GATE_API = `import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useAuthStore } from './authStore';
import { sessionStorage } from './sessionStorage';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const setStatus = useAuthStore((s) => s.setStatus);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sid = await sessionStorage.get();
      if (cancelled) return;
      if (sid) useAuthStore.setState({ status: 'authed' });
      else setStatus('anon');
    })();
    return () => { cancelled = true; };
  }, [setStatus]);

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-bg-base">
        <ActivityIndicator color="#4D6BFE" />
      </View>
    );
  }
  return <>{children}</>;
}
`;

TEMPLATES['src/shared/auth/AuthGate.tsx'] = (opts) =>
  opts.mode === 'local-first' ? AUTH_GATE_LOCAL : AUTH_GATE_API;

TEMPLATES['src/shared/auth/SessionExpiredModalHost.tsx'] = `import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useAuthStore } from './authStore';
import { authBus } from './authBus';
import { ConfirmModal } from '../ui/ConfirmModal';

export function SessionExpiredModalHost() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    return authBus.onSessionExpired(() => setVisible(true));
  }, []);

  const handleGo = async () => {
    setVisible(false);
    useAuthStore.getState().clear();
    router.replace('/login');
  };

  return (
    <ConfirmModal
      visible={visible}
      title="会话已过期"
      message="请重新登录以继续使用。"
      confirmText="去登录"
      onConfirm={handleGo}
    />
  );
}
`;

// auth/api.ts: local-first re-exports from localAuthService; backend-api calls apiFetch.
const AUTH_API_LOCAL = `import * as localAuthService from '@/shared/local-services/localAuthService';
import type { PublicUser } from './authStore';

export type LoginResponse = { user: PublicUser; userId: string };

export function login(body: { email: string; password: string }) {
  return localAuthService.login(body);
}
export function register(body: { email: string; password: string; displayName?: string }) {
  return localAuthService.register(body);
}
export function logout() {
  return localAuthService.logout();
}
`;

const AUTH_API_REMOTE = `import { apiFetch } from '@/shared/api/client';
import { sessionStorage } from './sessionStorage';
import type { PublicUser } from './authStore';

export type LoginResponse = { user: PublicUser; sessionId: string };

export async function login(body: { email: string; password: string }): Promise<LoginResponse> {
  const res = await apiFetch<LoginResponse>('/user/login', {
    method: 'POST', body, skipAuthInterceptor: true,
  });
  await sessionStorage.set(res.sessionId);
  return res;
}

export async function register(body: { email: string; password: string; displayName?: string }): Promise<LoginResponse> {
  const res = await apiFetch<LoginResponse>('/user/register', {
    method: 'POST', body, skipAuthInterceptor: true,
  });
  await sessionStorage.set(res.sessionId);
  return res;
}

export async function logout(): Promise<void> {
  await sessionStorage.clear();
}
`;

TEMPLATES['src/shared/auth/api.ts'] = (opts) =>
  opts.mode === 'local-first' ? AUTH_API_LOCAL : AUTH_API_REMOTE;

// ──────────────────────────────────────────────────────────────────────────
// app/ routes
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['app/_layout.tsx'] = `import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import '../src/global.css';
import { AuthGate } from '../src/shared/auth/AuthGate';
import { SessionExpiredModalHost } from '../src/shared/auth/SessionExpiredModalHost';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthGate>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: '#fff' },
            headerTintColor: '#0F172A',
            headerBackTitle: '返回',
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ title: '注册账号' }} />
        </Stack>
        <StatusBar style="dark" />
        <SessionExpiredModalHost />
      </AuthGate>
    </GestureHandlerRootView>
  );
}
`;

TEMPLATES['app/index.tsx'] = `import { Redirect } from 'expo-router';
import { useAuthStore } from '@/shared/auth/authStore';

export default function Index() {
  const status = useAuthStore((s) => s.status);
  if (status === 'authed') return <Redirect href="/(tabs)/home" />;
  return <Redirect href="/login" />;
}
`;

TEMPLATES['app/login.tsx'] = `export { LoginScreen as default } from '@/pages/login';\n`;
TEMPLATES['app/register.tsx'] = `export { RegisterScreen as default } from '@/pages/register';\n`;
TEMPLATES['app/(tabs)/home.tsx'] = `export { HomeScreen as default } from '@/pages/home';\n`;

TEMPLATES['app/(tabs)/_layout.tsx'] = `import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#4D6BFE',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: { borderTopColor: '#E2E8F0' },
        headerStyle: { backgroundColor: '#fff' },
        headerTintColor: '#0F172A',
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: '首页',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
`;

// ──────────────────────────────────────────────────────────────────────────
// Pages
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/pages/login/index.tsx'] = (opts) => {
  const initial = opts.name.charAt(0).toUpperCase();
  return "import { useState, useRef } from 'react';\n"
    + "import { View, Text, KeyboardAvoidingView, Platform, ScrollView, Alert, Pressable } from 'react-native';\n"
    + "import type { TextInput } from 'react-native';\n"
    + "import { router } from 'expo-router';\n"
    + "import { SafeAreaView } from 'react-native-safe-area-context';\n"
    + "import { TextField } from '@/shared/ui/TextField';\n"
    + "import { Button } from '@/shared/ui/Button';\n"
    + "import { useAuthStore } from '@/shared/auth/authStore';\n"
    + "import { login } from '@/shared/auth/api';\n"
    + "\n"
    + "const EMAIL_RE = /^\\S+@\\S+\\.\\S+$/;\n"
    + "\n"
    + "export function LoginScreen() {\n"
    + "  const setUser = useAuthStore((s) => s.setUser);\n"
    + "  const [email, setEmail] = useState('');\n"
    + "  const [password, setPassword] = useState('');\n"
    + "  const [emailErr, setEmailErr] = useState('');\n"
    + "  const [pwdErr, setPwdErr] = useState('');\n"
    + "  const [loading, setLoading] = useState(false);\n"
    + "  const passwordRef = useRef<TextInput>(null);\n"
    + "\n"
    + "  const handleSubmit = async () => {\n"
    + "    let valid = true;\n"
    + "    if (!EMAIL_RE.test(email.trim())) { setEmailErr('邮箱格式不正确'); valid = false; } else setEmailErr('');\n"
    + "    if (password.length < 6) { setPwdErr('密码至少 6 位'); valid = false; } else setPwdErr('');\n"
    + "    if (!valid) return;\n"
    + "    setLoading(true);\n"
    + "    try {\n"
    + "      const res = await login({ email: email.trim().toLowerCase(), password });\n"
    + "      setUser(res.user);\n"
    + "      router.replace('/(tabs)/home');\n"
    + "    } catch (e) {\n"
    + "      const msg = e instanceof Error ? e.message : '登录失败，请重试';\n"
    + "      Alert.alert('登录失败', msg);\n"
    + "    } finally { setLoading(false); }\n"
    + "  };\n"
    + "\n"
    + "  return (\n"
    + "    <SafeAreaView className=\"flex-1 bg-bg-subtle\" edges={['top', 'bottom']}>\n"
    + "      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className=\"flex-1\">\n"
    + "        <ScrollView className=\"flex-1\" contentContainerClassName=\"grow justify-center px-5\" keyboardShouldPersistTaps=\"handled\">\n"
    + "          <View className=\"items-center mb-8\">\n"
    + "            <View className=\"w-16 h-16 rounded-xl bg-brand-500 items-center justify-center mb-3\">\n"
    + "              <Text className=\"text-white text-2xl font-bold\">" + initial + "</Text>\n"
    + "            </View>\n"
    + "            <Text className=\"text-xl font-bold text-ink-900\">" + opts.name + "</Text>\n"
    + "          </View>\n"
    + "          <View className=\"w-full bg-bg-base rounded-xl p-6\">\n"
    + "            <Text className=\"text-2xl font-bold text-ink-900 mb-1\">欢迎回来</Text>\n"
    + "            <Text className=\"text-base text-ink-500 mb-6\">使用邮箱和密码登录</Text>\n"
    + "            <View className=\"gap-4\">\n"
    + "              <TextField label=\"邮箱\" value={email} onChangeText={setEmail}\n"
    + "                placeholder=\"you@example.com\" keyboardType=\"email-address\"\n"
    + "                autoCapitalize=\"none\" autoCorrect={false} error={emailErr}\n"
    + "                autoComplete=\"email\" textContentType=\"emailAddress\"\n"
    + "                returnKeyType=\"next\" onSubmitEditing={() => passwordRef.current?.focus()}\n"
    + "              />\n"
    + "              <TextField ref={passwordRef}\n"
    + "                label=\"密码\" value={password} onChangeText={setPassword}\n"
    + "                placeholder=\"至少 6 位\" error={pwdErr} secureTextEntry\n"
    + "                autoCapitalize=\"none\" autoCorrect={false}\n"
    + "                autoComplete=\"off\" textContentType=\"none\"\n"
    + "                returnKeyType=\"done\" onSubmitEditing={handleSubmit}\n"
    + "              />\n"
    + "              <View className=\"mt-2\">\n"
    + "                <Button onPress={handleSubmit} loading={loading}>登录</Button>\n"
    + "              </View>\n"
    + "            </View>\n"
    + "          </View>\n"
    + "          <Pressable onPress={() => router.push('/register')} className=\"flex-row justify-center mt-4\">\n"
    + "            <Text className=\"text-base text-ink-500\">还没有账号？</Text>\n"
    + "            <Text className=\"text-base text-brand-500 font-semibold ml-1\">立即注册</Text>\n"
    + "          </Pressable>\n"
    + "        </ScrollView>\n"
    + "      </KeyboardAvoidingView>\n"
    + "    </SafeAreaView>\n"
    + "  );\n"
    + "}\n"
    + "\n"
    + "export default LoginScreen;\n";
};

TEMPLATES['src/pages/register/index.tsx'] = "import { useState, useRef } from 'react';\n"
  + "import { View, Text, KeyboardAvoidingView, Platform, ScrollView, Alert, Pressable } from 'react-native';\n"
  + "import type { TextInput } from 'react-native';\n"
  + "import { router } from 'expo-router';\n"
  + "import { SafeAreaView } from 'react-native-safe-area-context';\n"
  + "import { TextField } from '@/shared/ui/TextField';\n"
  + "import { Button } from '@/shared/ui/Button';\n"
  + "import { useAuthStore } from '@/shared/auth/authStore';\n"
  + "import { register } from '@/shared/auth/api';\n"
  + "\n"
  + "const EMAIL_RE = /^\\S+@\\S+\\.\\S+$/;\n"
  + "\n"
  + "export function RegisterScreen() {\n"
  + "  const setUser = useAuthStore((s) => s.setUser);\n"
  + "  const [email, setEmail] = useState('');\n"
  + "  const [password, setPassword] = useState('');\n"
  + "  const [emailErr, setEmailErr] = useState('');\n"
  + "  const [pwdErr, setPwdErr] = useState('');\n"
  + "  const [loading, setLoading] = useState(false);\n"
  + "  const passwordRef = useRef<TextInput>(null);\n"
  + "\n"
  + "  const handleSubmit = async () => {\n"
  + "    let valid = true;\n"
  + "    if (!EMAIL_RE.test(email.trim())) { setEmailErr('邮箱格式不正确'); valid = false; } else setEmailErr('');\n"
  + "    if (password.length < 6) { setPwdErr('密码至少 6 位'); valid = false; } else setPwdErr('');\n"
  + "    if (!valid) return;\n"
  + "    setLoading(true);\n"
  + "    try {\n"
  + "      const res = await register({ email: email.trim().toLowerCase(), password });\n"
  + "      setUser(res.user);\n"
  + "      router.replace('/(tabs)/home');\n"
  + "    } catch (e) {\n"
  + "      const msg = e instanceof Error ? e.message : '注册失败，请重试';\n"
  + "      Alert.alert('注册失败', msg);\n"
  + "    } finally { setLoading(false); }\n"
  + "  };\n"
  + "\n"
  + "  return (\n"
  + "    <SafeAreaView className=\"flex-1 bg-bg-subtle\" edges={['top', 'bottom']}>\n"
  + "      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className=\"flex-1\">\n"
  + "        <ScrollView className=\"flex-1\" contentContainerClassName=\"grow justify-center px-5\" keyboardShouldPersistTaps=\"handled\">\n"
  + "          <View className=\"w-full bg-bg-base rounded-xl p-6\">\n"
  + "            <Text className=\"text-2xl font-bold text-ink-900 mb-1\">创建账号</Text>\n"
  + "            <Text className=\"text-base text-ink-500 mb-6\">使用邮箱和密码注册</Text>\n"
  + "            <View className=\"gap-4\">\n"
  + "              <TextField label=\"邮箱\" value={email} onChangeText={setEmail}\n"
  + "                placeholder=\"you@example.com\" keyboardType=\"email-address\"\n"
  + "                autoCapitalize=\"none\" autoCorrect={false} error={emailErr}\n"
  + "                autoComplete=\"email\" textContentType=\"emailAddress\"\n"
  + "                returnKeyType=\"next\" onSubmitEditing={() => passwordRef.current?.focus()}\n"
  + "              />\n"
  + "              <TextField ref={passwordRef}\n"
  + "                label=\"密码\" value={password} onChangeText={setPassword}\n"
  + "                placeholder=\"至少 6 位\" error={pwdErr} secureTextEntry\n"
  + "                autoCapitalize=\"none\" autoCorrect={false}\n"
  + "                autoComplete=\"off\" textContentType=\"none\"\n"
  + "                returnKeyType=\"done\" onSubmitEditing={handleSubmit}\n"
  + "              />\n"
  + "              <View className=\"mt-2\">\n"
  + "                <Button onPress={handleSubmit} loading={loading}>注册</Button>\n"
  + "              </View>\n"
  + "            </View>\n"
  + "          </View>\n"
  + "          <Pressable onPress={() => router.back()} className=\"flex-row justify-center mt-4\">\n"
  + "            <Text className=\"text-base text-ink-500\">已有账号？</Text>\n"
  + "            <Text className=\"text-base text-brand-500 font-semibold ml-1\">去登录</Text>\n"
  + "          </Pressable>\n"
  + "        </ScrollView>\n"
  + "      </KeyboardAvoidingView>\n"
  + "    </SafeAreaView>\n"
  + "  );\n"
  + "}\n"
  + "\n"
  + "export default RegisterScreen;\n";

TEMPLATES['src/pages/home/index.tsx'] = (opts) => {
  const logoutImport = opts.mode === 'local-first'
    ? "import { logout } from '@/shared/auth/api';"
    : "import { logout } from '@/shared/auth/api';";
  return "import { View, Text } from 'react-native';\n"
    + "import { SafeAreaView } from 'react-native-safe-area-context';\n"
    + "import { router } from 'expo-router';\n"
    + "import { Button } from '@/shared/ui/Button';\n"
    + "import { useAuthStore } from '@/shared/auth/authStore';\n"
    + logoutImport + "\n"
    + "\n"
    + "export function HomeScreen() {\n"
    + "  const user = useAuthStore((s) => s.user);\n"
    + "  const clear = useAuthStore((s) => s.clear);\n"
    + "\n"
    + "  const handleLogout = async () => {\n"
    + "    await logout();\n"
    + "    clear();\n"
    + "    router.replace('/login');\n"
    + "  };\n"
    + "\n"
    + "  return (\n"
    + "    <SafeAreaView className=\"flex-1 bg-bg-subtle items-center justify-center px-5\">\n"
    + "      <Text className=\"text-2xl font-bold text-ink-900 mb-4\">\n"
    + "        欢迎{user ? `，" + "${user.displayName}" + "` : ''}\n"
    + "      </Text>\n"
    + "      <Text className=\"text-base text-ink-500 mb-8\">这是 " + opts.name + " 的首页脚手架。</Text>\n"
    + "      <View className=\"w-40\">\n"
    + "        <Button variant=\"ghost\" onPress={handleLogout}>退出登录</Button>\n"
    + "      </View>\n"
    + "    </SafeAreaView>\n"
    + "  );\n"
    + "}\n"
    + "\n"
    + "export default HomeScreen;\n";
};

// ──────────────────────────────────────────────────────────────────────────
// Mode-specific: local-first data layer (only generated when mode='local-first')
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/shared/db/ids.ts'] = `export function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
`;

TEMPLATES['src/shared/db/index.ts'] = (opts) => `import * as SQLite from 'expo-sqlite';
import { MIGRATIONS, runMigrations } from './migrations';

let db: SQLite.SQLiteDatabase | null = null;

export async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('${opts.name}.db');
  await db.execAsync('PRAGMA foreign_keys = ON');
  await db.execAsync('PRAGMA journal_mode = WAL');
  await runMigrations(db, MIGRATIONS);
  return db;
}

export function getDb(): SQLite.SQLiteDatabase {
  if (!db) throw new Error('Database not initialized. Call openDatabase() first.');
  return db;
}

export async function closeDatabase(): Promise<void> {
  if (db) { await db.closeAsync(); db = null; }
}
`;

TEMPLATES['src/shared/db/transaction.ts'] = `import { getDb } from './index';
import type * as SQLite from 'expo-sqlite';

export async function withTransaction<T>(
  fn: (db: SQLite.SQLiteDatabase) => Promise<T>,
): Promise<T> {
  const db = getDb();
  let result: T | undefined;
  await db.withTransactionAsync(async () => { result = await fn(db); });
  return result as T;
}

export async function withExclusiveTransaction<T>(
  fn: (tx: SQLite.SQLiteDatabase) => Promise<T>,
): Promise<T> {
  const db = getDb();
  let result: T | undefined;
  await db.withExclusiveTransactionAsync(async (tx: SQLite.SQLiteDatabase) => {
    result = await fn(tx);
  });
  return result as T;
}
`;

TEMPLATES['src/shared/db/migrations.ts'] = `import type * as SQLite from 'expo-sqlite';

export type Migration = { version: number; name: string; up: string };

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: \`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    \`,
  },
];

export async function runMigrations(
  db: SQLite.SQLiteDatabase,
  migrations: Migration[],
): Promise<void> {
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.execAsync(
      "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)",
    );
    const rows = await tx.getAllAsync<{ version: number }>(
      'SELECT version FROM schema_migrations',
    );
    const applied = new Set(rows.map((r) => r.version));
    for (const m of migrations) {
      if (applied.has(m.version)) continue;
      await tx.execAsync(m.up);
      await tx.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        [m.version, m.name, new Date().toISOString()],
      );
    }
  });
}
`;

TEMPLATES['src/shared/db/repositories/userRepository.ts'] = `import { getDb } from '../index';
import type { PublicUser } from '@/shared/auth/authStore';

type UserRow = {
  id: string;
  email: string;
  display_name: string;
  password_hash: string | null;
  created_at: string;
  updated_at: string;
};

function rowToPublic(r: UserRow): PublicUser {
  return { id: r.id, email: r.email, displayName: r.display_name, createdAt: r.created_at };
}

export async function createUser(args: {
  id: string; email: string; displayName: string; passwordHash: string;
}): Promise<PublicUser> {
  const db = getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [args.id, args.email, args.displayName, args.passwordHash, now, now],
  );
  return { id: args.id, email: args.email, displayName: args.displayName, createdAt: now };
}

export async function findUserByEmail(email: string) {
  const db = getDb();
  const row = await db.getFirstAsync<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
  if (!row) return null;
  return { ...rowToPublic(row), passwordHash: row.password_hash };
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  const db = getDb();
  const row = await db.getFirstAsync<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
  return row ? rowToPublic(row) : null;
}

export async function updateUserProfile(id: string, displayName: string): Promise<PublicUser | null> {
  const db = getDb();
  await db.runAsync(
    'UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?',
    [displayName, new Date().toISOString(), id],
  );
  return findUserById(id);
}

export async function updateUserPassword(id: string, passwordHash: string): Promise<void> {
  const db = getDb();
  await db.runAsync(
    'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
    [passwordHash, new Date().toISOString(), id],
  );
}
`;

TEMPLATES['src/shared/local-services/localAuthService.ts'] = `import { generateId } from '@/shared/db/ids';
import * as userRepository from '@/shared/db/repositories/userRepository';
import { getDb } from '@/shared/db';
import type { PublicUser } from '@/shared/auth/authStore';

const CURRENT_USER_KEY = 'current_user_id';

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return 'h_' + Math.abs(hash).toString(36) + '_' + str.length.toString(36);
}

async function setCurrentUserId(id: string | null): Promise<void> {
  const db = getDb();
  const now = new Date().toISOString();
  if (id === null) {
    await db.runAsync('DELETE FROM app_settings WHERE key = ?', [CURRENT_USER_KEY]);
  } else {
    await db.runAsync(
      'INSERT OR REPLACE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)',
      [CURRENT_USER_KEY, id, now],
    );
  }
}

async function getCurrentUserId(): Promise<string | null> {
  const db = getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?', [CURRENT_USER_KEY],
  );
  return row?.value ?? null;
}

export async function register(args: {
  email: string; password: string; displayName?: string;
}): Promise<{ user: PublicUser; userId: string }> {
  const existing = await userRepository.findUserByEmail(args.email);
  if (existing) throw new Error('该邮箱已注册');
  const id = generateId();
  const displayName = args.displayName || args.email.split('@')[0];
  const user = await userRepository.createUser({
    id, email: args.email, displayName, passwordHash: simpleHash(args.password),
  });
  await setCurrentUserId(id);
  return { user, userId: id };
}

export async function login(args: {
  email: string; password: string;
}): Promise<{ user: PublicUser; userId: string }> {
  const found = await userRepository.findUserByEmail(args.email);
  if (!found || found.passwordHash !== simpleHash(args.password)) {
    throw new Error('邮箱或密码错误');
  }
  await setCurrentUserId(found.id);
  return {
    user: { id: found.id, email: found.email, displayName: found.displayName, createdAt: found.createdAt },
    userId: found.id,
  };
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  return userRepository.findUserById(userId);
}

export async function logout(): Promise<void> {
  await setCurrentUserId(null);
}
`;

// ──────────────────────────────────────────────────────────────────────────
// Mode-specific: backend-api data layer (only generated when mode='backend-api')
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['src/shared/api/config.ts'] = `import 'react-native-url-polyfill/auto';

export const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE ?? 'http://localhost:3001';
`;

TEMPLATES['src/shared/api/errors.ts'] = `export type ApiErrorShape = {
  status: number;
  code: string;
  message: string;
};

export class ApiError extends Error implements ApiErrorShape {
  status: number;
  code: string;
  constructor(shape: ApiErrorShape) {
    super(shape.message);
    this.name = 'ApiError';
    this.status = shape.status;
    this.code = shape.code;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;
`;

TEMPLATES['src/shared/api/client.ts'] = "import { API_BASE } from './config';\n"
  + "import { ApiError } from './errors';\n"
  + "import { authBus } from '../auth/authBus';\n"
  + "\n"
  + "export type ApiFetchOptions = {\n"
  + "  method?: 'GET' | 'POST';\n"
  + "  body?: unknown;\n"
  + "  query?: Record<string, string | number | boolean | undefined>;\n"
  + "  sessionId?: string | null;\n"
  + "  /** 登录/注册场景下跳过 401 全局拦截 */\n"
  + "  skipAuthInterceptor?: boolean;\n"
  + "  /** 超时 ms，默认 12000 */\n"
  + "  timeoutMs?: number;\n"
  + "};\n"
  + "\n"
  + "function buildUrl(path: string, query?: ApiFetchOptions['query']) {\n"
  + "  const url = new URL(path.startsWith('/') ? path : `/" + "${path}" + "`, API_BASE);\n"
  + "  if (query) {\n"
  + "    for (const [k, v] of Object.entries(query)) {\n"
  + "      if (v === undefined) continue;\n"
  + "      url.searchParams.set(k, String(v));\n"
  + "    }\n"
  + "  }\n"
  + "  return url.toString();\n"
  + "}\n"
  + "\n"
  + "export async function apiFetch<T = unknown>(\n"
  + "  path: string,\n"
  + "  opts: ApiFetchOptions = {},\n"
  + "): Promise<T> {\n"
  + "  const { method = 'GET', body, query, sessionId, skipAuthInterceptor, timeoutMs = 12000 } = opts;\n"
  + "  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;\n"
  + "  const headers: Record<string, string> = { Accept: 'application/json' };\n"
  + "  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';\n"
  + "  if (sessionId) headers['x-session-id'] = sessionId;\n"
  + "\n"
  + "  const ctrl = new AbortController();\n"
  + "  let timedOut = false;\n"
  + "  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);\n"
  + "\n"
  + "  let res: Response;\n"
  + "  try {\n"
  + "    res = await fetch(buildUrl(path, query), {\n"
  + "      method, headers,\n"
  + "      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),\n"
  + "      signal: ctrl.signal,\n"
  + "    });\n"
  + "  } catch (e) {\n"
  + "    clearTimeout(timer);\n"
  + "    const message = timedOut ? '请求超时，请重试' : '网络异常，请重试';\n"
  + "    const code = timedOut ? 'TIMEOUT' : 'NETWORK';\n"
  + "    throw new ApiError({ status: 0, code, message });\n"
  + "  }\n"
  + "  clearTimeout(timer);\n"
  + "\n"
  + "  const text = await res.text();\n"
  + "  const data = text ? safeJson(text) : undefined;\n"
  + "\n"
  + "  if (!res.ok) {\n"
  + "    if (res.status === 401 && !skipAuthInterceptor) {\n"
  + "      authBus.emitSessionExpired();\n"
  + "    }\n"
  + "    const msg = (data as { message?: string | string[] } | undefined)?.message ?? `请求失败 (" + "${res.status}" + ")`;\n"
  + "    const message = Array.isArray(msg) ? msg.join('；') : msg;\n"
  + "    throw new ApiError({ status: res.status, code: String(res.status), message });\n"
  + "  }\n"
  + "  return data as T;\n"
  + "}\n"
  + "\n"
  + "function safeJson(text: string): unknown {\n"
  + "  try { return JSON.parse(text); } catch { return text; }\n"
  + "}\n";

// ──────────────────────────────────────────────────────────────────────────
// Generated CLAUDE.md (mode-aware) + README.md
// ──────────────────────────────────────────────────────────────────────────

TEMPLATES['CLAUDE.md'] = (opts) => {
  const dataRule = opts.mode === 'local-first'
    ? `### 数据访问
- **禁止直接 \`fetch\` 项目后端。** 所有数据读写走 \`src/shared/db/repositories/*\`。
- 在线模型调用（若有）单独封装在 \`src/pages/<page>/services/*\`，禁止与 repositories 混用。
- 消息/会话/绑定等业务表请在 \`src/shared/db/migrations.ts\` 添加新的 migration 版本，不要修改已发布版本。`
    : `### 接口与鉴权
- 所有 HTTP 请求走 \`src/shared/api/client.ts::apiFetch\`，**禁止直接 \`fetch\`**；自动注入 \`x-session-id\`、统一错误形状 \`ApiError\`。
- 401 由 \`apiFetch\` 全局拦截 + \`SessionExpiredModalHost\` 弹窗处理；**页面不得自己判断并处理 401**。
- 登录/注册：调用 \`apiFetch\` 时传 \`skipAuthInterceptor: true\`，业务错误由页面自行展示。`;

  return `# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**${opts.name}** — Expo + React Native + TypeScript 应用。
数据层：\`${opts.mode}\`。

## Commands

\`\`\`bash
npm start            # Expo Metro
npm run android      # Android
npm run ios          # iOS
npm run web          # Web
\`\`\`

## 编码规范（强约束）

### 目录结构
- 每个页面放在独立文件夹：\`src/pages/<page-name>/\`，包含：
  - \`index.tsx\`：默认导出 Screen，路由层仅做 \`export { X as default } from '@/pages/<page>'\`
  - \`api.ts\`（如需）：仅此页用到的接口封装
  - \`hooks/\`、\`components/\`、\`services/\`
- \`app/\` 下的文件仅做路由声明和页面转发，**不得写业务逻辑**。
- 跨页复用必须放到 \`src/shared/*\`；**页面目录之间禁止互相 import**。
- 页面内部使用相对路径（\`./components/X\`），跨层引用一律用 \`@/\` 绝对路径别名。

### 样式
- 使用 NativeWind v4 \`className\`；**禁止** 业务代码使用 \`StyleSheet.create\`（阴影等原生动画属性除外）。
- 所有颜色/圆角/字号/字重必须走 \`tailwind.config.js\` 的 token，禁止硬编码十六进制色值到 className 或 style。
- 新增 token：先改 \`src/shared/theme/tokens.ts\`，再映射到 \`tailwind.config.js\`。

${dataRule}

### 状态管理
- 跨页共享状态放 \`src/shared/stores/*\`；页面私有状态放 \`src/pages/<name>/services/*\`。
- 一个功能一个 Zustand store，不建根 store。

### 禁止事项
- 业务代码保留 \`console.log\`（用 \`__DEV__\` 守卫或及时删除）。
- 跨页 import 非 shared 的文件。
- 除页面 \`index.tsx\` 和 \`app/**\` 中 expo-router 要求默认导出的文件外，禁止使用 default export。
`;
};

TEMPLATES['README.md'] = (opts) => `# ${opts.name}

Expo + React Native + TypeScript + NativeWind 应用。数据层：\`${opts.mode}\`。

## 快速开始

\`\`\`bash
npm install
npm start             # Expo Metro
npm run android       # Android 模拟器
npm run ios           # iOS 模拟器
npm run web           # Web
\`\`\`

## 项目结构

\`\`\`
${opts.name}/
├── app/              # expo-router 文件路由（仅做路由 + re-export）
├── src/
│   ├── pages/        # 业务页面
│   └── shared/       # 跨页共享模块
├── tailwind.config.js
└── ...
\`\`\`

详见 [CLAUDE.md](./CLAUDE.md)。
`;



async function pathExists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function writeProject(targetAbs, opts) {
  const plan = planFiles(opts.mode);
  const missing = [];
  for (const rel of plan) {
    const tpl = TEMPLATES[rel];
    if (tpl === undefined) { missing.push(rel); continue; }
    const body = typeof tpl === 'function' ? tpl(opts) : tpl;
    const dest = join(targetAbs, rel);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, body, 'utf8');
  }
  if (missing.length) {
    throw new Error('Missing templates for:\n  ' + missing.join('\n  '));
  }
}

const HELP = `Usage: node scaffold.mjs --name <app-name> --mode <local-first|backend-api>
                          [--target <dir>] [--dry-run] [--force] [-h|--help]

Scaffolds a new Expo + React Native + TypeScript project with NativeWind,
Zustand, expo-router and the lingxi-chat layered architecture.

Required:
  --name <name>        App name. Must match ^[a-z][a-z0-9-]*$. Used for expo.name,
                       slug, package.json name, and the default --target dir.
  --mode <mode>        One of: local-first | backend-api.
                         local-first: expo-sqlite + repository pattern.
                         backend-api: apiFetch + sessionId.

Optional:
  --target <dir>       Output directory. Defaults to ./<name>.
  --dry-run            Print the planned file list (one path per line, sorted)
                       and exit 0 without running create-expo-app or writing files.
  --force              Overwrite existing target directory contents.
  -h, --help           Show this message and exit 0.

Examples:
  node scaffold.mjs --name todo-local --mode local-first
  node scaffold.mjs --name notes --mode backend-api --target ./apps/notes
`;

function parseArgs(args) {
  const out = { dryRun: false, force: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-h' || a === '--help') return { help: true };
    if (a === '--dry-run') { out.dryRun = true; continue; }
    if (a === '--force') { out.force = true; continue; }
    if (a === '--name') { out.name = args[++i]; continue; }
    if (a === '--mode') { out.mode = args[++i]; continue; }
    if (a === '--target') { out.target = args[++i]; continue; }
    return { error: `Unknown argument: ${a}` };
  }
  return out;
}

function validate(opts) {
  const errs = [];
  if (!opts.name) {
    errs.push('Missing required --name');
  } else if (!/^[a-z][a-z0-9-]*$/.test(opts.name)) {
    errs.push(`Invalid --name "${opts.name}" (must match ^[a-z][a-z0-9-]*$)`);
  }
  if (!opts.mode) {
    errs.push('Missing required --mode');
  } else if (opts.mode !== 'local-first' && opts.mode !== 'backend-api') {
    errs.push(`Invalid --mode "${opts.mode}" (must be local-first or backend-api)`);
  }
  return errs;
}

function planFiles(mode) {
  const common = [
    '.gitignore',
    'CLAUDE.md',
    'README.md',
    'app.json',
    'app/(tabs)/_layout.tsx',
    'app/(tabs)/home.tsx',
    'app/_layout.tsx',
    'app/index.tsx',
    'app/login.tsx',
    'app/register.tsx',
    'babel.config.js',
    'index.ts',
    'metro.config.js',
    'nativewind-env.d.ts',
    'package.json',
    'src/global.css',
    'src/pages/home/index.tsx',
    'src/pages/login/index.tsx',
    'src/pages/register/index.tsx',
    'src/shared/auth/AuthGate.tsx',
    'src/shared/auth/SessionExpiredModalHost.tsx',
    'src/shared/auth/api.ts',
    'src/shared/auth/authBus.ts',
    'src/shared/auth/authStore.ts',
    'src/shared/auth/sessionStorage.ts',
    'src/shared/stores/.gitkeep',
    'src/shared/theme/tokens.ts',
    'src/shared/types/.gitkeep',
    'src/shared/ui/Button.tsx',
    'src/shared/ui/ConfirmModal.tsx',
    'src/shared/ui/PressableEffect.tsx',
    'src/shared/ui/TextField.tsx',
    'src/shared/utils/text.ts',
    'src/shared/utils/time.ts',
    'tailwind.config.js',
    'tsconfig.json',
  ];
  const localFirst = [
    'src/shared/db/ids.ts',
    'src/shared/db/index.ts',
    'src/shared/db/migrations.ts',
    'src/shared/db/repositories/userRepository.ts',
    'src/shared/db/transaction.ts',
    'src/shared/local-services/localAuthService.ts',
  ];
  const backendApi = [
    'src/shared/api/client.ts',
    'src/shared/api/config.ts',
    'src/shared/api/errors.ts',
  ];
  const extra = mode === 'local-first' ? localFirst : backendApi;
  return [...common, ...extra].sort();
}

async function main() {
  const args = argv.slice(2);
  const parsed = parseArgs(args);
  if (parsed.help) { stdout.write(HELP); exit(0); }
  if (parsed.error) { stderr.write(parsed.error + '\n\n' + HELP); exit(1); }
  const errs = validate(parsed);
  if (errs.length) { stderr.write(errs.join('\n') + '\n\n' + HELP); exit(1); }

  const plan = planFiles(parsed.mode);

  if (parsed.dryRun) {
    stdout.write(plan.join('\n') + '\n');
    exit(0);
  }

  const targetAbs = resolve(parsed.target || `./${parsed.name}`);
  if (await pathExists(targetAbs) && !parsed.force) {
    stderr.write(`Target ${targetAbs} already exists. Use --force to overwrite.\n`);
    exit(2);
  }

  // 1. create-expo-app to lay down the Expo baseline.
  const cea = spawnSync('npx', [
    'create-expo-app@latest', targetAbs,
    '--template', 'blank-typescript',
    '--no-install',
  ], { stdio: 'inherit' });
  if (cea.status !== 0) {
    stderr.write('create-expo-app failed\n');
    exit(3);
  }

  // 2. Remove the stock files we're going to replace.
  for (const stale of ['App.tsx', 'tsconfig.json', 'app.json', 'index.ts']) {
    await rm(join(targetAbs, stale), { force: true });
  }

  // 3. Overlay the architecture.
  await writeProject(targetAbs, parsed);

  stdout.write(`\nDone. Next:\n  cd ${parsed.target || parsed.name}\n  npm install\n  npm start\n`);
  exit(0);
}

main().catch((e) => { stderr.write(String(e) + '\n'); exit(1); });
