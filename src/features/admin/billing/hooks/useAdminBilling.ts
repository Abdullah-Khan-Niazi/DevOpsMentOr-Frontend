import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticPaged } from '../../hooks/useOptimisticPaged';
import { adminBillingService } from '../services/adminBillingService';
import type {
  AdjustSubscriptionPayload,
  AdminCouponRow,
  UpdatePlanPayload,
  AdminPaginated,
  CreateCouponPayload,
  UpdateCouponPayload,
} from '../types';

function subscriptionsKey(params: {
  page: number;
  limit: number;
  search?: string;
  planType?: string;
}): string {
  return JSON.stringify(params);
}

function ordersKey(params: {
  page: number;
  limit: number;
  search?: string;
  status?: string;
}): string {
  return JSON.stringify(params);
}

function couponsKey(params: { page: number; limit: number; search?: string }): string {
  return JSON.stringify(params);
}

export function useAdminBillingOverview() {
  return useQuery({
    queryKey: QUERY_KEYS.adminBilling.overview,
    queryFn: () => adminBillingService.getOverview(),
  });
}

export function useAdminSubscriptions(
  params: {
    page: number;
    limit: number;
    search?: string;
    planType?: string;
  },
  enabled = true,
) {
  return useQuery({
    queryKey: QUERY_KEYS.adminBilling.subscriptions(subscriptionsKey(params)),
    queryFn: () => adminBillingService.getSubscriptions(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminOrders(
  params: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
  },
  enabled = true,
) {
  return useQuery({
    queryKey: QUERY_KEYS.adminBilling.orders(ordersKey(params)),
    queryFn: () => adminBillingService.getOrders(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminCoupons(
  params: { page: number; limit: number; search?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: QUERY_KEYS.adminBilling.coupons(couponsKey(params)),
    queryFn: () => adminBillingService.getCoupons(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdjustSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { subscriptionId: number; payload: AdjustSubscriptionPayload }) =>
      adminBillingService.adjustSubscription(vars.subscriptionId, vars.payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'subscriptions'] });
    },
  });
}

export function useCreateCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCouponPayload) => adminBillingService.createCoupon(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'coupons'] });
    },
  });
}

export function useUpdateCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ couponId, payload }: { couponId: number; payload: UpdateCouponPayload }) =>
      adminBillingService.updateCoupon(couponId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'coupons'] });
    },
  });
}

export function useDeleteCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (couponId: number) => adminBillingService.deleteCoupon(couponId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'coupons'] });
    },
  });
}

/** Coupon on/off: the row flips at once in every cached page; deactivating offers Undo. */
export function useToggleCoupon() {
  return useOptimisticPaged<
    { couponId: number; isActive: boolean },
    unknown,
    AdminPaginated<AdminCouponRow>
  >({
    mutationFn: ({ couponId, isActive }) => adminBillingService.toggleCoupon(couponId, isActive),
    queryKey: ['admin', 'billing', 'coupons'],
    apply: (old, { couponId, isActive }) => ({
      ...old,
      items: old.items.map((row) => (row.couponId === couponId ? { ...row, isActive } : row)),
    }),
    undoable: ({ couponId, isActive }) =>
      isActive
        ? null
        : {
            message: 'Coupon deactivated',
            undo: () => adminBillingService.toggleCoupon(couponId, true),
          },
  });
}

export function useRefundOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: number) => adminBillingService.refundOrder(orderId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'orders'] });
    },
  });
}

export function useAdminPlans() {
  return useQuery({
    queryKey: ['admin', 'billing', 'plans'],
    queryFn: () => adminBillingService.getPlans(),
  });
}

export function useUpdatePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planType, payload }: { planType: string; payload: UpdatePlanPayload }) =>
      adminBillingService.updatePlan(planType, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'billing'] });
      // The public pricing page and the learner billing screens read the same catalog.
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing.plans });
    },
  });
}
