import { BrowserRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { ThemeProvider } from '../components/ui/ThemeProvider.jsx';
import { ToastProvider } from '../components/ui/ToastProvider.jsx';
import { AuthProvider } from '../features/auth/AuthProvider.jsx';
import { queryClient } from './queryClient.js';
import { AppRoutes } from './routes.jsx';

export function App() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation} strict>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <AuthProvider>
                <BrowserRouter>
                  <AppRoutes />
                </BrowserRouter>
              </AuthProvider>
            </ToastProvider>
          </QueryClientProvider>
        </LazyMotion>
      </MotionConfig>
    </ThemeProvider>
  );
}

export default App;
