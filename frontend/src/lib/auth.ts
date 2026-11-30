import type { StudentProfile } from "../types";

const ACCESS = "classpay_access";
const REFRESH = "classpay_refresh";
const USER = "classpay_user";
const STUDENT = "classpay_student";

export function getToken(): string | null {
  return localStorage.getItem(ACCESS);
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS, access);
  localStorage.setItem(REFRESH, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
  localStorage.removeItem(USER);
  localStorage.removeItem(STUDENT);
}

export function setStoredUser(user: unknown) {
  localStorage.setItem(USER, JSON.stringify(user));
}

export function getStoredUser<T>(): T | null {
  const raw = localStorage.getItem(USER);
  return raw ? (JSON.parse(raw) as T) : null;
}

export function setStoredStudent(student: StudentProfile | null) {
  if (student) {
    localStorage.setItem(STUDENT, JSON.stringify(student));
  } else {
    localStorage.removeItem(STUDENT);
  }
}

export function getStoredStudent(): StudentProfile | null {
  const raw = localStorage.getItem(STUDENT);
  return raw ? (JSON.parse(raw) as StudentProfile) : null;
} 