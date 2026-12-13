"use client";

import { adminFetch } from "./api-client";

export interface AiBillingConfigAdmin {
  enabled: boolean;
  headline: string;
  subheadline: string;
  qris_static: string;
  qris_merchant_name: string;
  nusa_qris_store_key: string;
  webhook_secret?: string;
  order_ttl_minutes: number;
  provider_base_url: string;
  provider_api_key?: string;
  provider_model: string;
  has_provider_key?: boolean;
  updated_at?: string;
}

export interface AiPlanAdmin {
  id: string;
  name: string;
  description: string;
  price_idr: number;
  duration_days: number;
  daily_limit: number;
  model_override: string;
  badge: string;
  is_active: number | boolean;
  sort_order: number;
}

export interface AiPaymentOrderAdmin {
  id: string;
  order_code: string;
  owner_uid: string;
  owner_email: string;
  plan_name: string;
  duration_days: number;
  base_amount: number;
  unique_code: number;
  total_amount: number;
  status: string;
  shopee_tx_id: string | null;
  payer_name: string;
  created_at: string;
  expires_at: string;
  paid_at: string | null;
}

export interface AiSubscriptionAdmin {
  owner_uid: string;
  owner_email: string;
  plan_name: string;
  tier: string;
  status: string;
  active_until: string;
  updated_at: string;
}

export interface AiBillingOverview {
  config: AiBillingConfigAdmin | null;
  plans: AiPlanAdmin[];
  orders: AiPaymentOrderAdmin[];
  subscriptions: AiSubscriptionAdmin[];
}

export async function fetchAiBillingAdmin(): Promise<AiBillingOverview> {
  return adminFetch<AiBillingOverview>("/api/ai-billing/admin_get", {});
}

export async function saveAiBillingConfig(cfg: Partial<AiBillingConfigAdmin>): Promise<void> {
  await adminFetch("/api/ai-billing/admin_save_config", cfg as Record<string, unknown>);
}

export async function saveAiPlan(plan: Partial<AiPlanAdmin>): Promise<void> {
  await adminFetch("/api/ai-billing/admin_save_plan", plan as Record<string, unknown>);
}

export async function deleteAiPlan(id: string): Promise<void> {
  await adminFetch("/api/ai-billing/admin_delete_plan", { id });
}

export async function grantAiSubscription(payload: {
  action: "grant" | "revoke" | "mark_paid";
  owner_uid?: string;
  owner_email?: string;
  duration_days?: number;
  plan_name?: string;
  order_id?: string;
}): Promise<void> {
  await adminFetch("/api/ai-billing/admin_grant", payload as Record<string, unknown>);
}
