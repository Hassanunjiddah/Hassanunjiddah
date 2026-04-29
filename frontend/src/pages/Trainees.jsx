import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import api from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Users, MagnifyingGlass } from "@phosphor-icons/react";

export default function Trainees() {
  const [attendees, setAttendees] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/attendees")
      .then((r) => setAttendees(r.data))
      .finally(() => setLoading(false));
  }, []);

  const filtered = attendees.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      a.department.toLowerCase().includes(q) ||
      (a.employee_id || "").toLowerCase().includes(q)
    );
  });

  return (
    <Layout title="Trainees" subtitle="Auto-populated from QR check-ins">
      <Card className="rounded-sm border-gray-200 shadow-none p-4 mb-6">
        <div className="flex items-center gap-3">
          <MagnifyingGlass size={18} className="text-gray-400" />
          <Input
            placeholder="Search by name, department, employee ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="trainees-search"
            className="border-0 shadow-none focus-visible:ring-0 px-0"
          />
          <span className="font-mono text-xs text-gray-500 whitespace-nowrap">
            {filtered.length} / {attendees.length}
          </span>
        </div>
      </Card>

      {loading ? (
        <Card className="rounded-sm border-gray-200 shadow-none p-12 text-center">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-gray-500">
            Loading…
          </div>
        </Card>
      ) : attendees.length === 0 ? (
        <Card className="rounded-sm border-gray-200 shadow-none p-12 text-center">
          <Users size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="font-display font-bold text-xl text-gray-900 mb-2">
            No trainees yet
          </h3>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            Trainees appear here automatically once they scan the session QR code and
            check in. Activate a session and share the QR poster.
          </p>
        </Card>
      ) : (
        <Card className="rounded-sm border-gray-200 shadow-none overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50 border-y border-gray-200">
                <TableHead className="overline text-gray-900">Name</TableHead>
                <TableHead className="overline text-gray-900">Department</TableHead>
                <TableHead className="overline text-gray-900">Employee ID</TableHead>
                <TableHead className="overline text-gray-900 text-center">
                  Sessions
                </TableHead>
                <TableHead className="overline text-gray-900">Last Seen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-gray-500">
                    No matches for "{search}".
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((a, i) => (
                  <TableRow
                    key={`${a.name}-${a.department}-${i}`}
                    className="border-b border-gray-200 hover:bg-gray-50"
                    data-testid={`trainee-row-${i}`}
                  >
                    <TableCell className="font-medium text-gray-900">
                      {a.name}
                    </TableCell>
                    <TableCell>{a.department}</TableCell>
                    <TableCell className="font-mono text-xs text-gray-600">
                      {a.employee_id || "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge className="rounded-sm font-mono text-[10px] uppercase tracking-wider bg-gray-900 text-white hover:bg-gray-900">
                        {a.sessions_count}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-gray-600">
                      {new Date(a.last_seen).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}
    </Layout>
  );
}
