import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import type { ApiError } from '@/shared/types';
import { authService } from '../services';
import type { SessionLoginResponse } from '../services/authService';
import { useAuthStore } from '../stores/authStore';
import { useOnboardingStore } from '../stores/onboardingStore';
import type { OAuthCompleteCredentials } from '../types';
import { getDefaultRouteForUser } from '../utils/rbac';

/** Finishes a provider sign-up: POST /auth/oauth/complete with the ticket and profile choices. */
export function useOAuthComplete(redirect?: string | null) {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const resetOnboarding = useOnboardingStore((state) => state.reset);

  return useMutation<SessionLoginResponse, ApiError, OAuthCompleteCredentials>({
    mutationFn: (credentials) => authService.oauthComplete(credentials),
    onSuccess: (data) => {
      setSession(data);
      resetOnboarding();
      void navigate(redirect || getDefaultRouteForUser(data.data.user) || ROUTES.DASHBOARD, {
        replace: true,
      });
    },
  });
}
