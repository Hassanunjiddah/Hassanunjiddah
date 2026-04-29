import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import api from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Download } from "@phosphor-icons/react";

export default function Attendance() {
  const [sessions, setSessions] = useState([]);
  const [filter, setFilter] = useState("all");
  const [records, setRecords] = useState([]);

  useEffect(() => {
    api.get("/sessions").then((r) => setSessions(r.data));
  }, []);

  useEffect(() => {
    const params = filter && filter !== "all" ? { session_id: filter } : {};
    api.get("/attendance", { params }).then((r) => setRecords(r.data));
  }, [filter]);

  const exportCSV = () => {
    const header = ["Name", "Employee ID", "Department", "Method", "Marked At", "Session ID"];
    const rows = records.map((r) => [
      r.trainee_name,
      r.employee_id,
      r.department,
      r.method,
      r.marked_at,
      r.session_id,
    ]);
    const csv =
      [header, ...rows]
        .map((row) =>
          row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")
        )
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout
      title="Attendance Records"
      subtitle="Audit Log"
      action={
        <Button
          onClick={exportCSV}
          data-testid="export-csv-button"
          className="rounded-sm bg-gray-900 hover:bg-black"
          disabled={records.length === 0}
        >
          <Download size={16} className="mr-2" />
          Export CSV
        </Button>
      }
    >
      <Card className="rounded-sm border-gray-200 shadow-none p-4 mb-6">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="overline">Filter</div>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger
              className="w-72 rounded-sm border-gray-300"
              data-testid="attendance-session-filter"
            >
              <SelectValue placeholder="Session" />
            </SelectTrigger>
            <SelectContent className="rounded-sm">
              <SelectItem value="all">All Sessions</SelectItem>
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title} · {s.session_date}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="font-mono text-xs text-gray-500 ml-auto">
            {records.length} records
          </span>
        </div>
      </Card>

      <Card className="rounded-sm border-gray-200 shadow-none overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50 border-y border-gray-200">
              <TableHead className="overline text-gray-900">Trainee</TableHead>
              <TableHead className="overline text-gray-900">Employee ID</TableHead>
              <TableHead className="overline text-gray-900">Department</TableHead>
              <TableHead className="overline text-gray-900">Method</TableHead>
              <TableHead className="overline text-gray-900">Marked At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-gray-500">
                  No attendance records yet.
                </TableCell>
              </TableRow>
            ) : (
              records.map((r) => (
                <TableRow
                  key={r.id}
                  className="border-b border-gray-200 hover:bg-gray-50"
                  data-testid={`attendance-row-${r.id}`}
                >
                  <TableCell className="font-medium text-gray-900">
                    {r.trainee_name}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.employee_id}</TableCell>
                  <TableCell>{r.department}</TableCell>
                  <TableCell>
                    <Badge
                      className={`rounded-sm font-mono text-[10px] uppercase tracking-wider ${
                        r.method === "qr"
                          ? "bg-blue-100 text-blue-800 hover:bg-blue-100"
                          : r.method === "self"
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      {r.method}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-gray-600">
                    {new Date(r.marked_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </Layout>
  );
}
