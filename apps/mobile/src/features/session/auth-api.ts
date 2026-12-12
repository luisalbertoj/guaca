import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type {
  AuthResponse,
  DevicePlatform,
  DevicesResponse,
  LoginRequest,
  MeResponse,
  RegisterRequest,
  ServerId,
} from '@/features/sync/contract';
import { requestJson } from '@/features/sync/http';

/** Auth endpoints of the contract. Errors are `ApiError` / `SinSenalError`; see `errores.ts` for the copy. */

export function devicePlatform(os: string = Platform.OS): DevicePlatform {
  if (os === 'ios' || os === 'android') return os;
  return 'web';
}

export function deviceName(platform: DevicePlatform = devicePlatform()): string {
  if (platform === 'web') return 'Navegador web';
  return Constants.deviceName?.trim() || (platform === 'ios' ? 'iPhone' : 'Android');
}

export function register(input: Omit<RegisterRequest, 'device_name' | 'platform'>): Promise<AuthResponse> {
  const platform = devicePlatform();
  return requestJson<AuthResponse>('auth/register', {
    method: 'POST',
    body: { ...input, device_name: deviceName(platform), platform },
  });
}

export function login(input: Omit<LoginRequest, 'device_name' | 'platform'>): Promise<AuthResponse> {
  const platform = devicePlatform();
  return requestJson<AuthResponse>('auth/login', {
    method: 'POST',
    body: { ...input, device_name: deviceName(platform), platform },
  });
}

export function logout(token: string): Promise<void> {
  return requestJson<void>('auth/logout', { method: 'POST', token });
}

export function me(token: string): Promise<MeResponse> {
  return requestJson<MeResponse>('auth/me', { token });
}

export function listDevices(token: string): Promise<DevicesResponse> {
  return requestJson<DevicesResponse>('auth/devices', { token });
}

export function revokeDevice(token: string, id: ServerId): Promise<void> {
  return requestJson<void>(`auth/devices/${encodeURIComponent(String(id))}`, { method: 'DELETE', token });
}
