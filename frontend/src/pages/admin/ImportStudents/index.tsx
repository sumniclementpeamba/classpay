import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { uploadFile, confirmImport } from "../../../features/imports/api";
import type {
  CreatedCredential,
  ImportBatch,
  ImportRow,
} from "../../../types";

const CSV_TEMPLATE = `name,gender,email,phone,index_number
Ama Owusu,female,ama@example.com,+233244000001,09001
Kofi Mensah,male,kofi@example.com,+233244000002,09002
`;

function downloadTemplate() {
  const blob = new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "classpay_students_template.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const genderLabel: Record<string, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
};

export default function ImportStudentsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [batch, setBatch] = useState<ImportBatch | null>(null);
  const [created, setCreated] = useState<CreatedCredential[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function upload() {
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const b = await uploadFile(file);
      setBatch(b);
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? "Upload failed.");
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    if (!batch) return;
    setLoading(true);
    try {
      const res = await confirmImport(batch.id);
      setCreated(res.created);
      setBatch(res.batch);
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? "Confirm failed.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setFile(null);
    setBatch(null);
    setCreated(null);
    setError(null);
  }

  const validCount =
    batch?.parsed_rows.filter((r: ImportRow) => !r.error).length ?? 0;
  const errorCount =
    batch?.parsed_rows.filter((r: ImportRow) => r.error).length ?? 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">Import Students</h1>
          <p className="page-subtitle">
            Upload a CSV or Excel file. Index numbers come from the file — the
            system adds the <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs">UEB</code>{" "}
            prefix and <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs">26</code>{" "}
            year suffix automatically.
          </p>
        </div>
        <Button variant="secondary" onClick={downloadTemplate}>
          <Download size={16} />
          <span className="hidden sm:inline">Download template</span>
          <span className="sm:hidden">Template</span>
        </Button>
      </div>

      <Card>
        <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
          <FileSpreadsheet size={18} className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium">Accepted columns</p>
            <p className="mt-0.5 break-words text-brand-700/80">
              <strong>Required:</strong> name, gender, index_number.{" "}
              <strong>Optional:</strong> email, phone.
            </p>
            <p className="mt-2 text-brand-700/80">
              In the <code className="rounded bg-white/60 px-1 py-0.5 font-mono text-xs">index_number</code>{" "}
              column, type just the unique part — <code className="rounded bg-white/60 px-1 py-0.5 font-mono text-xs">09001</code> —
              and it becomes{" "}
              <code className="rounded bg-white/60 px-1 py-0.5 font-mono text-xs">UEB0900126</code>.
              Pasting the full form{" "}
              <code className="rounded bg-white/60 px-1 py-0.5 font-mono text-xs">UEB0900126</code>{" "}
              also works — it&apos;s used as-is.
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setBatch(null);
              setCreated(null);
              setError(null);
            }}
            className="block w-full max-w-full cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100 sm:max-w-md"
          />
          <div className="flex gap-2">
            <Button
              onClick={upload}
              disabled={!file || loading}
              className="flex-1 sm:flex-none"
            >
              {loading && !batch ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <Upload size={16} />
                  Upload
                </>
              )}
            </Button>
            {(batch || created) && (
              <Button variant="ghost" onClick={reset}>
                Reset
              </Button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-danger/20 bg-danger/5 px-3.5 py-3 text-sm text-danger">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </Card>

      {batch && !created && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-neutral-900">
                Preview · {batch.parsed_rows.length} rows
              </h2>
              <p className="text-xs text-neutral-500">
                <span className="text-success">{validCount} ready</span>
                {errorCount > 0 && (
                  <>
                    {" · "}
                    <span className="text-danger">{errorCount} with errors</span>
                  </>
                )}
              </p>
            </div>
            <Button onClick={confirm} disabled={loading || validCount === 0}>
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Importing…
                </>
              ) : (
                <>Confirm import ({validCount})</>
              )}
            </Button>
          </div>
          <div className="max-h-[500px] overflow-auto">
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-neutral-50">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      #
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      Final index
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      Name
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      Gender
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      Email
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      Error
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {batch.parsed_rows.map((r: ImportRow) => (
                    <tr key={r.row_num} className={r.error ? "bg-danger/5" : ""}>
                      <td className="whitespace-nowrap px-3 py-2 text-neutral-500 sm:px-4">
                        {r.row_num}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs sm:px-4">
                        {r.index_number ? (
                          r.index_number
                        ) : (
                          <span className="text-danger">missing</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium sm:px-4">
                        {r.full_name}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 sm:px-4">
                        {r.gender ? genderLabel[r.gender] ?? r.gender : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-neutral-600 sm:px-4">
                        {r.email || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-danger sm:px-4">
                        {r.error}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}

      {created && (
        <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
              <CheckCircle2 size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-success">
                Imported {created.length} student
                {created.length !== 1 ? "s" : ""}
              </h2>
              <p className="mt-1 text-sm text-neutral-500">
                Each student signs in with their full index number — no password
                required. Distribute the list below.
              </p>
            </div>
          </div>

          <div className="mt-4 max-h-[500px] overflow-auto rounded-lg border border-neutral-200">
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-neutral-50">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      Index number
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-neutral-600 sm:px-4">
                      Name
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {created.map((c: CreatedCredential) => (
                    <tr key={c.index_number}>
                      <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold text-brand-700 sm:px-4">
                        {c.index_number}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 sm:px-4">
                        {c.full_name}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button variant="secondary" onClick={reset}>
              Import more
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
} 
