import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { listRemove, listUpdate, useOptimisticMutation } from '@/shared/hooks';
import { billingService } from '../services/billingService';
import type {
  AddPaymentMethodPayload,
  CreateSubscriptionPayload,
  PaymentMethodDto,
} from '../types';

export function usePlans() {
  return useQuery({
    queryKey: QUERY_KEYS.billing.plans,
    queryFn: () => billingService.getPlans(),
    staleTime: 5 * 60 * 1000,
  });
}

/** Pass `enabled: false` for roles that must not call an endpoint. */
interface QueryToggle {
  enabled?: boolean;
}

const orgOverviewKey = QUERY_KEYS.billing.orgOverview;

export function useCurrentSubscription({ enabled = true }: QueryToggle = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.billing.current,
    queryFn: () => billingService.getCurrentSubscription(),
    enabled,
  });
}

export function usePaymentMethods({ enabled = true }: QueryToggle = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.billing.paymentMethods,
    queryFn: () => billingService.getPaymentMethods(),
    enabled,
  });
}

export function useOrders(page = 1, limit = 20, { enabled = true }: QueryToggle = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.billing.orders(page),
    queryFn: () => billingService.getOrders(page, limit),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useOrgBillingOverview(
  page = 1,
  pageSize = 10,
  { enabled = true }: QueryToggle = {},
) {
  return useQuery({
    queryKey: orgOverviewKey(page, pageSize),
    queryFn: () => billingService.getOrgOverview(page, pageSize),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useInvoices(page = 1, limit = 20) {
  return useQuery({
    queryKey: QUERY_KEYS.billing.invoices(page),
    queryFn: () => billingService.getInvoices(page, limit),
  });
}

export function useCreateSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSubscriptionPayload) => billingService.createSubscription(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing.current });
    },
  });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (subscriptionId: number) => billingService.cancelSubscription(subscriptionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing.current });
    },
  });
}

export function useAddPaymentMethod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddPaymentMethodPayload) => billingService.addPaymentMethod(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing.paymentMethods });
    },
  });
}

/** Optimistic: the default marker moves at once; a failure puts it back. */
export function useSetDefaultPaymentMethod() {
  return useOptimisticMutation<number, unknown, PaymentMethodDto[]>({
    mutationFn: (paymentMethodId) => billingService.setDefaultPaymentMethod(paymentMethodId),
    queryKey: QUERY_KEYS.billing.paymentMethods,
    apply: (old, paymentMethodId) =>
      old &&
      listUpdate(
        old,
        () => true,
        (method) => ({ ...method, isDefault: method.paymentMethodId === paymentMethodId }),
      ),
    errorMessage: false,
  });
}

/** Optimistic: the card leaves the list at once. A removed card cannot be restored, so there is no Undo. */
export function useRemovePaymentMethod() {
  return useOptimisticMutation<number, unknown, PaymentMethodDto[]>({
    mutationFn: (paymentMethodId) => billingService.removePaymentMethod(paymentMethodId),
    queryKey: QUERY_KEYS.billing.paymentMethods,
    apply: (old, paymentMethodId) =>
      old && listRemove(old, (method) => method.paymentMethodId === paymentMethodId),
    errorMessage: false,
  });
}

export function usePortalSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => billingService.createPortalSession(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing.current });
    },
  });
}

export function useInvoiceDownload() {
  return useMutation({
    mutationFn: (invoiceId: number) => billingService.getInvoiceDownloadUrl(invoiceId),
  });
}

export function useOrgInvoiceDownload() {
  return useMutation({
    mutationFn: (invoiceId: number) => billingService.getOrgInvoiceDownloadUrl(invoiceId),
  });
}
