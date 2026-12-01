export type Role = "admin" | "student" | "rep";
export type Gender = "male" | "female" | "other" | "";

export interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: Role;
  must_change_password: boolean;
}

export interface Student {
  id: string;
  index_number: string;
  full_name: string;
  gender: Gender;
  email: string;
  phone: string;
  is_active: boolean;
  created_at: string;
}


export interface StudentProfile {
  id: string;
  index_number: string;
  full_name: string;
  gender: Gender;
}

export type SettlementType = "momo" | "bank";

export interface CourseRep {
  id: string;
  username: string;
  email: string;
  display_name: string;
  paystack_subaccount_code: string | null;
  settlement_type: SettlementType;
  settlement_bank: string;
  account_number: string;
  account_name: string;
  is_active: boolean;
  categories_count: number;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  amount: string;
  description: string;
  is_active: boolean;
  display_order: number;
  assigned_rep: string | null;
  assigned_rep_name: string | null;
}

export type PaymentStatus = "pending" | "paid" | "failed" | "unpaid";

export interface Payment {
  id: string;
  student: string;
  student_index: string;
  student_name: string;
  category: string;
  category_name: string;
  amount: string;
  status: Exclude<PaymentStatus, "unpaid">;
  paystack_reference: string | null;
  paid_at: string | null;
  created_at: string;
  rep: string | null;
  rep_name: string | null;
  platform_fee: string;
  rep_share: string;
}

export interface Receipt {
  id: string;
  receipt_number: string;
  student_index: string;
  student_name: string;
  category_name: string;
  amount: string;
  paid_at: string;
  rep_name: string;
  payment_reference: string | null;
  created_at: string;
}

export interface GroupedPaidPayment {
  id: string;
  index_number: string;
  full_name: string;
  gender: Gender;
  received: string;
  paid_at: string | null;
  receipt_number: string;
}

export interface PaidGroup {
  category: { id: string; name: string; amount: string };
  payments: GroupedPaidPayment[];
  count: number;
  total_received: string;
}

export interface PaidGroupedResponse {
  groups: PaidGroup[];
}

export interface RepDashboard {
  total_received: string;
  payment_count: number;
  categories: {
    id: string;
    name: string;
    amount_due: string;
    count: number;
    received: string;
  }[];
} 

export interface PlatformOverview {
  total_students: number;
  total_reps: number;
  gross_collected: string;
  platform_fee: string;
  rep_share: string;
  payment_count: number;
}

export interface CreatedCredential {
  index_number: string;
  full_name: string;
} 

export interface ImportRow {
  row_num: number;
  full_name: string;
  gender: Gender;
  email: string;
  phone: string;
  index_number: string;
  error: string;
}

export interface ImportBatch {
  id: string;
  filename: string;
  status: "pending" | "confirmed" | "failed";
  parsed_rows: ImportRow[];
  created_count: number;
  created_at: string;
}