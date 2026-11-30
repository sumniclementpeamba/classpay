import { api } from "../../api/client";
import type { StudentProfile, User } from "../../types";

export interface LoginResponse {
  access: string;
  refresh: string;
  user: User;
  student?: StudentProfile;
}

export async function loginStaff(
  username: string,
  password: string
): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>("/auth/login/", {
    username,
    password,
  });
  return res.data;
}

export async function loginStudent(
  index_number: string
): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>("/auth/student-login/", {
    index_number,
  });
  return res.data;
}

export async function changePassword(
  current_password: string,
  new_password: string
): Promise<void> {
  await api.post("/auth/change-password/", {
    current_password,
    new_password,
  });
} 