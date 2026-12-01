import { api } from "../../api/client";
import type {
  Category,
  CourseRep,
  PaidGroupedResponse,
  Payment,
  PlatformOverview,
  RepDashboard,
  SettlementType,
} from "../../types";

// Categories
export async function listCategories(): Promise<Category[]> {
  const res = await api.get<Category[]>("/payments/categories/");
  return res.data;
}
export async function createCategory(data: {
  name: string;
  amount: string;
  description?: string;
  assigned_rep?: string | null;
}): Promise<Category> {
  const res = await api.post<Category>("/payments/categories/", data);
  return res.data;
} 
export async function updateCategory(
  id: string,
  data: Partial<Category>
): Promise<Category> {
  const res = await api.patch<Category>(`/payments/categories/${id}/`, data);
  return res.data;
}
export async function deactivateCategory(id: string): Promise<void> {
  await api.delete(`/payments/categories/${id}/`);
}

// Reps
export interface CreateRepInput {
  username: string;
  full_name: string;
  display_name: string;
  email?: string;
  settlement_type: SettlementType;
  settlement_bank: string;
  account_number: string;
  account_name?: string;
}
export async function listReps(): Promise<CourseRep[]> {
  const res = await api.get<CourseRep[]>("/payments/reps/");
  return res.data;
}
export async function createRep(data: CreateRepInput) {
  const res = await api.post<{ rep: CourseRep; generated_password: string | null }>(
    "/payments/reps/",
    data
  );
  return res.data;
}
export async function updateRep(
  id: string,
  data: Partial<CourseRep>
): Promise<CourseRep> {
  const res = await api.patch<CourseRep>(`/payments/reps/${id}/`, data);
  return res.data;
}
export async function deactivateRep(id: string): Promise<void> {
  await api.delete(`/payments/reps/${id}/`);
}
export async function createRepSubaccount(id: string) {
  const res = await api.post<{ subaccount_code: string }>(
    `/payments/reps/${id}/create-subaccount/`
  );
  return res.data;
}

// Rep dashboard & grouped paid
export async function getRepDashboard(): Promise<RepDashboard> {
  const res = await api.get<RepDashboard>("/payments/rep/dashboard/");
  return res.data;
}
export async function getRepPaidGrouped(): Promise<PaidGroupedResponse> {
  const res = await api.get<PaidGroupedResponse>("/payments/rep/paid/");
  return res.data;
}
export async function getPlatformOverview(): Promise<PlatformOverview> {
  const res = await api.get<PlatformOverview>("/payments/platform-overview/");
  return res.data;
}

// Student payments
export async function listMyPayments(): Promise<Payment[]> {
  const res = await api.get<Payment[]>("/payments/my/");
  return res.data;
}
export async function initiatePayment(categoryId: string) {
  const res = await api.post<{
    payment: Payment;
    authorization_url: string | null;
    access_code: string | null;
    paystack_configured: boolean;
  }>("/payments/initiate/", { category_id: categoryId });
  return res.data;
}
export async function verifyPayment(paymentId: string) {
  const res = await api.post<{ status: string }>(
    `/payments/${paymentId}/verify/`
  );
  return res.data;
}
export async function simulatePaid(paymentId: string) {
  await api.post(`/payments/${paymentId}/simulate-paid/`);
} 