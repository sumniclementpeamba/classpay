import { Navigate, Route, Routes } from "react-router-dom";
import { useUser } from "../hooks/useUser";
import { AdminLayout } from "../layouts/AdminLayout";
import { RepLayout } from "../layouts/RepLayout";
import { StudentLayout } from "../layouts/StudentLayout";
import LoginPage from "../pages/auth/Login";
import AdminDashboard from "../pages/admin/Dashboard";
import StudentsPage from "../pages/admin/Students";
import ImportStudentsPage from "../pages/admin/ImportStudents";
import RepsPage from "../pages/admin/Reps";
import RepDashboardPage from "../pages/rep/Dashboard";
import RepCategoriesPage from "../pages/rep/Categories";
import RepPaidStudentsPage from "../pages/rep/PaidStudents";
import RepPaymentsPage from "../pages/rep/Payments";
import RepReceiptsPage from "../pages/rep/Receipts";
import StudentDashboard from "../pages/student/Dashboard";
import MakePaymentPage from "../pages/student/MakePayment";
import PaymentHistoryPage from "../pages/student/PaymentHistory";
import MyReceiptsPage from "../pages/student/Receipts";

function Guard({ role, children }: { role: Role; children: React.ReactNode }) {
  const { user, loading } = useUser();
  if (loading) return <p className="p-8">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) {
    const home = user.role === "admin" ? "/admin/dashboard" : user.role === "rep" ? "/rep/dashboard" : "/student/dashboard";
    return <Navigate to={home} replace />;
  }
  return <>{children}</>;
}

type Role = "admin" | "student" | "rep";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route path="/admin" element={<Guard role="admin"><AdminLayout /></Guard>}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="import" element={<ImportStudentsPage />} />
        <Route path="reps" element={<RepsPage />} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Route>

      <Route path="/rep" element={<Guard role="rep"><RepLayout /></Guard>}>
        <Route index element={<Navigate to="/rep/dashboard" replace />} />
        <Route path="dashboard" element={<RepDashboardPage />} />
        <Route path="categories" element={<RepCategoriesPage />} />
        <Route path="paid" element={<RepPaidStudentsPage />} />
        <Route path="payments" element={<RepPaymentsPage />} />
        <Route path="receipts" element={<RepReceiptsPage />} />
        <Route path="*" element={<Navigate to="/rep/dashboard" replace />} />
      </Route>

      <Route path="/student" element={<Guard role="student"><StudentLayout /></Guard>}>
        <Route index element={<Navigate to="/student/dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboard />} />
        <Route path="make-payment" element={<MakePaymentPage />} />
        <Route path="payments" element={<PaymentHistoryPage />} />
        <Route path="receipts" element={<MyReceiptsPage />} />
        <Route path="*" element={<Navigate to="/student/dashboard" replace />} />
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
} 