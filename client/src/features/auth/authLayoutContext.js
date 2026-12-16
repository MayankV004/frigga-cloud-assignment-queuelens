import { createContext, useContext } from 'react';

export const AuthLayoutContext = createContext(false);

export function useInsideAuthLayout() {
  return useContext(AuthLayoutContext);
}
