import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  register as authRegister,
  login as authLogin,
  logout as authLogout,
  restoreSession,
  isAppLockEnabled,
  verifyPin,
  getActiveStoryCount,
  RegisterParams,
  LoginParams,
  AuthResult,
} from '../../core/security/authService';
import { LocalSession, AuthState } from '../../shared/types';
import { secureStorage } from '../../core/security/secureStorage';

interface AuthContextValue extends AuthState {
  register: (params: RegisterParams) => Promise<AuthResult>;
  login: (params: LoginParams) => Promise<AuthResult>;
  logout: () => Promise<void>;
  unlockWithBiometric: () => Promise<boolean>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  storyCount: number;
  refreshStoryCount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isLoading: true,
    isAuthenticated: false,
    session: null,
    needsAppLock: false,
    isUnlocked: false,
  });
  const [storyCount, setStoryCount] = useState(0);

  const refreshStoryCount = useCallback(async () => {
    if (state.session?.userId) {
      const count = await getActiveStoryCount(state.session.userId);
      setStoryCount(count);
    } else {
      setStoryCount(0);
    }
  }, [state.session?.userId]);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const session = await restoreSession();
        if (!mounted) return;

        if (session) {
          const lockEnabled = await isAppLockEnabled(session.userId);
          const count = await getActiveStoryCount(session.userId);

          setState({
            isLoading: false,
            isAuthenticated: true,
            session,
            needsAppLock: lockEnabled,
            isUnlocked: !lockEnabled, // nếu không bật lock thì coi như đã unlock
          });
          setStoryCount(count);
        } else {
          setState({
            isLoading: false,
            isAuthenticated: false,
            session: null,
            needsAppLock: false,
            isUnlocked: false,
          });
        }
      } catch (e) {
        console.error('Auth init error', e);
        if (mounted) {
          setState({
            isLoading: false,
            isAuthenticated: false,
            session: null,
            needsAppLock: false,
            isUnlocked: false,
          });
        }
      }
    }

    init();
    return () => {
      mounted = false;
    };
  }, []);

  const register = useCallback(async (params: RegisterParams) => {
    const result = await authRegister(params);
    if (result.success && result.session) {
      setState({
        isLoading: false,
        isAuthenticated: true,
        session: result.session,
        needsAppLock: false,
        isUnlocked: true,
      });
      setStoryCount(0);
    }
    return result;
  }, []);

  const login = useCallback(async (params: LoginParams) => {
    const result = await authLogin(params);
    if (result.success && result.session) {
      const lockEnabled = await isAppLockEnabled(result.session.userId);
      const count = await getActiveStoryCount(result.session.userId);

      setState({
        isLoading: false,
        isAuthenticated: true,
        session: result.session,
        needsAppLock: lockEnabled,
        isUnlocked: !lockEnabled,
      });
      setStoryCount(count);
    }
    return result;
  }, []);

  const logout = useCallback(async () => {
    await authLogout();
    setState({
      isLoading: false,
      isAuthenticated: false,
      session: null,
      needsAppLock: false,
      isUnlocked: false,
    });
    setStoryCount(0);
  }, []);

  const unlockWithBiometric = useCallback(async (): Promise<boolean> => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        return false;
      }

      const biometricEnabled = await secureStorage.isBiometricEnabled();
      if (!biometricEnabled) return false;

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Xác thực để mở NovelVault',
        cancelLabel: 'Dùng mã PIN',
        disableDeviceFallback: false,
      });

      if (result.success) {
        setState((prev) => ({ ...prev, isUnlocked: true }));
        return true;
      }
      return false;
    } catch (e) {
      console.warn('Biometric error', e);
      return false;
    }
  }, []);

  const unlockWithPin = useCallback(async (pin: string): Promise<boolean> => {
    const ok = await verifyPin(pin);
    if (ok) {
      setState((prev) => ({ ...prev, isUnlocked: true }));
    }
    return ok;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        register,
        login,
        logout,
        unlockWithBiometric,
        unlockWithPin,
        storyCount,
        refreshStoryCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}