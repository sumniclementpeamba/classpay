import { useEffect, useState } from "react";
import { Card } from "../../../components/ui/Card";
import { listStudents } from "../../../features/students/api";
import type { Student } from "../../../types";

const genderLabel: Record<string, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
};

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listStudents().then(setStudents).finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-900">
          Students
        </h1>
        <p className="mt-1 text-neutral-500">{students.length} registered</p>
      </div>
      <Card className="p-0">
        {loading ? (
          <p className="p-6 text-neutral-500">Loading…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th className="table-cell text-left font-semibold text-neutral-600">Index</th>
                  <th className="table-cell text-left font-semibold text-neutral-600">Name</th>
                  <th className="table-cell text-left font-semibold text-neutral-600">Gender</th>
                  <th className="table-cell text-left font-semibold text-neutral-600">Email</th>
                  <th className="table-cell text-left font-semibold text-neutral-600">Phone</th>
                  <th className="table-cell text-left font-semibold text-neutral-600">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {students.map((s) => (
                  <tr key={s.id} className="table-row">
                    <td className="table-cell font-mono text-neutral-700">{s.index_number}</td>
                    <td className="table-cell font-medium text-neutral-900">{s.full_name}</td>
                    <td className="table-cell text-neutral-600">
                      {s.gender ? genderLabel[s.gender] ?? s.gender : "—"}
                    </td>
                    <td className="table-cell text-neutral-600">{s.email || "—"}</td>
                    <td className="table-cell text-neutral-600">{s.phone || "—"}</td>
                    <td className="table-cell">
                      <span className={s.is_active ? "text-success" : "text-neutral-400"}>
                        {s.is_active ? "Yes" : "No"}
                      </span>
                    </td>
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-neutral-500">
                      No students yet. Import some from the Import page.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
} 