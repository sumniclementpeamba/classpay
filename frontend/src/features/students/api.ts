import { api } from "../../api/client";
import type { Student } from "../../types";

export async function listStudents() {
  const res = await api.get<{ results: Student[] } | Student[]>("/students/");
  return Array.isArray(res.data) ? res.data : res.data.results;
}

export async function getMyProfile(): Promise<Student> {
  const res = await api.get<Student>("/students/me/");
  return res.data;
} 