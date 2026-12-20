import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from './AuthContext';

export default function AppLockScreen() {
  const { unlockWithBiometric, unlockWithPin, session } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [biometricTried, setBiometricTried] = useState(false);

  useEffect(() => {
    // Tự động thử biometric khi vào màn hình
    if (!biometricTried) {
      setBiometricTried(true);
      unlockWithBiometric();
    }
  }, [biometricTried, unlockWithBiometric]);

  const handleUnlock = async () => {
    if (pin.length < 4) {
      setError('Mã PIN tối thiểu 4 số');
      return;
    }
    setLoading(true);
    setError('');
    const ok = await unlockWithPin(pin);
    if (!ok) {
      setError('Mã PIN không đúng');
      setPin('');
    }
    setLoading(false);
  };

  const handleBiometric = async () => {
    setLoading(true);
    const ok = await unlockWithBiometric();
    if (!ok) {
      setError('Xác thực sinh trắc học thất bại. Hãy dùng mã PIN.');
    }
    setLoading(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>NovelVault đã khóa</Text>
        <Text style={styles.subtitle}>
          Xin chào, {session?.displayName || 'Tác giả'}
        </Text>

        <TextInput
          style={styles.pinInput}
          placeholder="Nhập mã PIN"
          placeholderTextColor="#64748b"
          value={pin}
          onChangeText={(t) => {
            setPin(t.replace(/[^0-9]/g, ''));
            setError('');
          }}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          onSubmitEditing={handleUnlock}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleUnlock}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Mở khóa</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.biometricBtn} onPress={handleBiometric}>
          <Text style={styles.biometricText}>Sử dụng Vân tay / Face ID</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  content: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#94a3b8',
    marginBottom: 32,
  },
  pinInput: {
    width: '100%',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 20,
    color: '#f1f5f9',
    textAlign: 'center',
    letterSpacing: 8,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  error: {
    color: '#f87171',
    fontSize: 14,
    marginBottom: 12,
  },
  button: {
    width: '100%',
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  biometricBtn: {
    marginTop: 24,
    padding: 12,
  },
  biometricText: {
    color: '#60a5fa',
    fontSize: 15,
    fontWeight: '600',
  },
});