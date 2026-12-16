import { useContext } from 'react';
import { AuthContext } from '../features/auth/authContext.js';

export function useCurrentUser() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useCurrentUser must be used within AuthProvider');
  }
  return ctx;
}
