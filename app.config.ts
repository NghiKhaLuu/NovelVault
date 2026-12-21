import { ExpoConfig, ConfigContext } from 'expo/config';

const easProjectId =
  process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
  '79b9d35e-42e1-4c92-8aa8-0072060229b2';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'NovelVault',
  slug: 'novel-vault',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/adaptive-icon.png',
  scheme: 'novelvault',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.khanghi.novelvault',
    infoPlist: {
      NSFaceIDUsageDescription: 'Sử dụng Face ID để mở khóa ứng dụng an toàn.',
      NSPhotoLibraryUsageDescription: 'Cho phép chọn ảnh bìa từ thư viện.',
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
      backgroundColor: '#0f172a',
    },
    package: 'com.khanghi.novelvault',
    permissions: [
      'USE_BIOMETRIC',
      'USE_FINGERPRINT',
      'READ_EXTERNAL_STORAGE',
      'WRITE_EXTERNAL_STORAGE',
    ],
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        resizeMode: 'contain',
        backgroundColor: '#0f172a',
      },
    ],
    'expo-secure-store',
    [
      'expo-local-authentication',
      {
        faceIDPermission: 'Cho phép sử dụng Face ID để mở khóa NovelVault.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Cho phép truy cập thư viện ảnh để chọn ảnh bìa truyện.',
      },
    ],
    'expo-sqlite',
    ...(easProjectId ? ['expo-updates' as const] : []),
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    router: {
      origin: false,
    },
    eas: easProjectId ? { projectId: easProjectId } : undefined,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  },
  ...(easProjectId
    ? {
        updates: {
          url: `https://u.expo.dev/${easProjectId}`,
          fallbackToCacheTimeout: 0,
        },
        runtimeVersion: {
          policy: 'appVersion' as const,
        },
      }
    : {}),
});