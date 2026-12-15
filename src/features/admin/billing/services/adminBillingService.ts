import { apiClient } from '@/shared/services';
import type {
  AdminBillingOverview,
  AdminCouponRow,
  AdminOrderRow,
  AdminPaginated,
  AdminPlanRow,
  AdminSubscriptionRow,
  AdjustSubscriptionPayload,
  CreateCouponPayload,
  UpdateCouponPayload,
  UpdatePlanPayload,
} from '../types';

function unwrap<T>(envelope: { data: T }): T {
  return envelope.data;
}

/** F9 §07 admin billing endpoints (BIL-15..22, SCR-F9-05). */
export const adminBillingService = {
  /** BIL-22: billing KPIs. */
  async getOverview(): Promise<AdminBillingOverview> {
    const { data } = await apiClient.get<{ data: AdminBillingOverview }>('/billing/admin/overview');
    return unwrap(data);
  },

  /** BIL-15: paginated subscriptions with search and plan filter. */
  async getSubscriptions(params: {
    page: number;
    limit: number;
    search?: string;
    planType?: string;
  }): Promise<AdminPaginated<AdminSubscriptionRow>> {
    const { data } = await apiClient.get<{ data: AdminPaginated<AdminSubscriptionRow> }>(
      '/billing/admin/subscriptions',
      { params },
    );
    return unwrap(data);
  },

  /** BIL-16: adjust a subscription (plan, auto-renew, active state, end date). */
  async adjustSubscription(
    subscriptionId: number,
    payload: AdjustSubscriptionPayload,
  ): Promise<AdminSubscriptionRow> {
    const { data } = await apiClient.patch<{ data: AdminSubscriptionRow }>(
      `/billing/admin/subscriptions/${subscriptionId}`,
      payload,
    );
    return unwrap(data);
  },

  /** BIL-17: paginated orders with search and status filter. */
  async getOrders(params: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
  }): Promise<AdminPaginated<AdminOrderRow>> {
    const { data } = await apiClient.get<{ data: AdminPaginated<AdminOrderRow> }>(
      '/billing/admin/orders',
      {
        params,
      },
    );
    return unwrap(data);
  },

  /** BIL-19: paginated coupons. */
  async getCoupons(params: {
    page: number;
    limit: number;
    search?: string;
  }): Promise<AdminPaginated<AdminCouponRow>> {
    const { data } = await apiClient.get<{ data: AdminPaginated<AdminCouponRow> }>(
      '/billing/admin/coupons',
      {
        params,
      },
    );
    return unwrap(data);
  },

  /** BIL-20: create a coupon. */
  async createCoupon(payload: CreateCouponPayload): Promise<AdminCouponRow> {
    const { data } = await apiClient.post<{ data: AdminCouponRow }>(
      '/billing/admin/coupons',
      payload,
    );
    return unwrap(data);
  },

  /** BIL-21: edit a coupon (any subset of its fields). */
  async updateCoupon(couponId: number, payload: UpdateCouponPayload): Promise<AdminCouponRow> {
    const { data } = await apiClient.patch<{ data: AdminCouponRow }>(
      `/billing/admin/coupons/${couponId}`,
      payload,
    );
    return unwrap(data);
  },

  /** Delete a coupon that was never redeemed. */
  async deleteCoupon(couponId: number): Promise<void> {
    await apiClient.delete(`/billing/admin/coupons/${couponId}`);
  },

  /** BIL-21: toggle coupon active state. */
  async toggleCoupon(couponId: number, isActive: boolean): Promise<AdminCouponRow> {
    const { data } = await apiClient.patch<{ data: AdminCouponRow }>(
      `/billing/admin/coupons/${couponId}`,
      {
        isActive,
      },
    );
    return unwrap(data);
  },

  /** BIL-18: flag a paid order for refund. */
  async refundOrder(orderId: number): Promise<void> {
    await apiClient.patch(`/billing/admin/orders/${orderId}/refund`, {});
  },

  /** Plan catalog, every tier including hidden and switched-off ones. */
  async getPlans(): Promise<AdminPlanRow[]> {
    const { data } = await apiClient.get<{ data: AdminPlanRow[] }>('/billing/admin/plans');
    return unwrap(data);
  },

  /** Edits one tier. Only the fields sent change; the server validates the whole row. */
  async updatePlan(planType: string, payload: UpdatePlanPayload): Promise<AdminPlanRow> {
    const { data } = await apiClient.patch<{ data: AdminPlanRow }>(
      `/billing/admin/plans/${planType}`,
      payload,
    );
    return unwrap(data);
  },
};

export default adminBillingService;
