import { useEffect, useState, useRef } from "react";
import Layout from "@/components/Layout";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { QRCodeCanvas } from "qrcode.react";
import { Plus, Trash, QrCode, Download, Printer } from "@phosphor-icons/react";

export default function Trainees() {
  const [trainees, setTrainees] = useState([]);
  const [open, setOpen] = useState(false);
  const [qrTrainee, setQrTrainee] = useState(null);
  const [form, setForm] = useState({ name: "", employee_id: "", department: "", email: "" });
  const qrRef = useRef(null);

  const load = () => api.get("/trainees").then((r) => setTrainees(r.data));

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post("/trainees", { ...form, email: form.email || null });
      toast.success("Trainee added");
      setOpen(false);
      setForm({ name: "", employee_id: "", department: "", email: "" });
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to add trainee");
    }
  };

  const onDelete = async (id) => {
    if (!window.confirm("Delete this trainee?")) return;
    await api.delete(`/trainees/${id}`);
    toast.success("Trainee removed");
    load();
  };

  const downloadQR = () => {
    if (!qrRef.current) return;
    const canvas = qrRef.current.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${qrTrainee.employee_id}-qr.png`;
    a.click();
  };

  return (
    <Layout
      title="Trainees"
      subtitle="Personnel Registry"
      action={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              data-testid="add-trainee-button"
              className="rounded-sm bg-gray-900 hover:bg-black text-white"
            >
              <Plus size={16} weight="bold" className="mr-2" />
              Add Trainee
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-sm">
            <DialogHeader>
              <DialogTitle className="font-display tracking-tight">
                Register New Trainee
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={onCreate} className="space-y-4" data-testid="add-trainee-form">
              <div className="space-y-2">
                <Label className="overline">Full Name</Label>
                <Input
                  required
                  data-testid="trainee-name-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="rounded-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="overline">Employee ID</Label>
                  <Input
                    required
                    data-testid="trainee-empid-input"
                    value={form.employee_id}
                    onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                    className="rounded-sm font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="overline">Department</Label>
                  <Input
                    required
                    data-testid="trainee-dept-input"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="rounded-sm"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="overline">Email (optional)</Label>
                <Input
                  type="email"
                  data-testid="trainee-email-input"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="rounded-sm"
                />
              </div>
              <DialogFooter>
                <Button
                  type="submit"
                  data-testid="trainee-submit-button"
                  className="rounded-sm bg-gray-900 hover:bg-black"
                >
                  Add & Generate QR
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      }
    >
      <Card className="rounded-sm border-gray-200 shadow-none overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50 border-y border-gray-200">
              <TableHead className="overline text-gray-900">Name</TableHead>
              <TableHead className="overline text-gray-900">Employee ID</TableHead>
              <TableHead className="overline text-gray-900">Department</TableHead>
              <TableHead className="overline text-gray-900">Email</TableHead>
              <TableHead className="overline text-gray-900 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trainees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-gray-500">
                  No trainees yet. Click "Add Trainee" to get started.
                </TableCell>
              </TableRow>
            ) : (
              trainees.map((t) => (
                <TableRow
                  key={t.id}
                  className="border-b border-gray-200 hover:bg-gray-50"
                  data-testid={`trainee-row-${t.employee_id}`}
                >
                  <TableCell className="font-medium text-gray-900">{t.name}</TableCell>
                  <TableCell className="font-mono text-xs">{t.employee_id}</TableCell>
                  <TableCell>{t.department}</TableCell>
                  <TableCell className="text-gray-600">{t.email || "—"}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid={`view-qr-${t.employee_id}`}
                      onClick={() => setQrTrainee(t)}
                      className="rounded-sm border-gray-300 mr-2"
                    >
                      <QrCode size={14} className="mr-1.5" />
                      QR
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid={`delete-trainee-${t.employee_id}`}
                      onClick={() => onDelete(t.id)}
                      className="rounded-sm border-gray-300 text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash size={14} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* QR Modal */}
      <Dialog open={!!qrTrainee} onOpenChange={(o) => !o && setQrTrainee(null)}>
        <DialogContent className="rounded-sm max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display tracking-tight">
              QR Code · {qrTrainee?.name}
            </DialogTitle>
          </DialogHeader>
          {qrTrainee && (
            <div className="space-y-4">
              <div
                ref={qrRef}
                className="p-8 bg-white border-2 border-dashed border-gray-200 rounded-sm flex flex-col items-center"
              >
                <QRCodeCanvas
                  value={qrTrainee.qr_token}
                  size={220}
                  level="H"
                  includeMargin
                />
                <div className="mt-4 text-center">
                  <div className="font-display font-bold text-gray-900">
                    {qrTrainee.name}
                  </div>
                  <div className="font-mono text-xs text-gray-500 mt-1">
                    {qrTrainee.employee_id} · {qrTrainee.department}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={downloadQR}
                  data-testid="download-qr-button"
                  className="flex-1 rounded-sm bg-gray-900 hover:bg-black"
                >
                  <Download size={16} className="mr-2" />
                  Download PNG
                </Button>
                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-sm border-gray-300"
                >
                  <Printer size={16} />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
