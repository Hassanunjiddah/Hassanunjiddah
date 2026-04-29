import { useEffect, useRef, useState } from "react";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { QRCodeCanvas } from "qrcode.react";
import {
  Plus,
  Trash,
  CheckCircle,
  Calendar,
  MapPin,
  User,
  QrCode,
  Download,
  Printer,
  Copy,
} from "@phosphor-icons/react";

export default function Sessions() {
  const [sessions, setSessions] = useState([]);
  const [open, setOpen] = useState(false);
  const [qrSession, setQrSession] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const qrRef = useRef(null);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    title: "",
    trainer: "",
    location: "CBN Kigali",
    session_date: today,
  });

  const load = () => api.get("/sessions").then((r) => setSessions(r.data));

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post("/sessions", form);
      toast.success("Session created and activated");
      setOpen(false);
      setForm({ title: "", trainer: "", location: "CBN Kigali", session_date: today });
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create session");
    }
  };

  const onActivate = async (id) => {
    await api.post(`/sessions/${id}/activate`);
    toast.success("Session activated");
    load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/sessions/${deleteTarget.id}`);
      toast.success("Session deleted");
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to delete session");
    }
  };

  return (
    <Layout
      title="Training Sessions"
      subtitle="Programme Schedule"
      action={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              data-testid="add-session-button"
              className="rounded-sm bg-gray-900 hover:bg-black text-white"
            >
              <Plus size={16} weight="bold" className="mr-2" />
              New Session
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-sm">
            <DialogHeader>
              <DialogTitle className="font-display tracking-tight">
                Create Training Session
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={onCreate} className="space-y-4" data-testid="add-session-form">
              <div className="space-y-2">
                <Label className="overline">Session Title</Label>
                <Input
                  required
                  data-testid="session-title-input"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="rounded-sm"
                  placeholder="e.g. Risk Management Workshop"
                />
              </div>
              <div className="space-y-2">
                <Label className="overline">Trainer / Facilitator</Label>
                <Input
                  required
                  data-testid="session-trainer-input"
                  value={form.trainer}
                  onChange={(e) => setForm({ ...form, trainer: e.target.value })}
                  className="rounded-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="overline">Date</Label>
                  <Input
                    required
                    type="date"
                    data-testid="session-date-input"
                    value={form.session_date}
                    onChange={(e) => setForm({ ...form, session_date: e.target.value })}
                    className="rounded-sm font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="overline">Location</Label>
                  <Input
                    required
                    data-testid="session-location-input"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="rounded-sm"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="submit"
                  data-testid="session-submit-button"
                  className="rounded-sm bg-gray-900 hover:bg-black"
                >
                  Create & Activate
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      }
    >
      {sessions.length === 0 ? (
        <Card className="rounded-sm border-gray-200 shadow-none p-12 text-center">
          <Calendar size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="font-display font-bold text-xl text-gray-900 mb-2">
            No sessions yet
          </h3>
          <p className="text-sm text-gray-500">
            Create your first training session to start collecting attendance.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sessions.map((s) => (
            <Card
              key={s.id}
              className="rounded-sm border-gray-200 shadow-none p-6 hover:-translate-y-0.5 hover:shadow-sm transition-all"
              data-testid={`session-card-${s.id}`}
            >
              <div className="flex items-start justify-between mb-4">
                <Badge
                  className={`rounded-sm font-mono text-[10px] uppercase tracking-wider ${
                    s.is_active
                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {s.is_active ? "● Live" : "Inactive"}
                </Badge>
                <span className="font-mono text-xs text-gray-500">
                  {s.session_date}
                </span>
              </div>
              <h3 className="font-display font-bold text-lg text-gray-900 mb-3 leading-tight">
                {s.title}
              </h3>
              <div className="space-y-2 text-sm text-gray-600 mb-5">
                <div className="flex items-center gap-2">
                  <User size={14} />
                  <span>{s.trainer}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin size={14} />
                  <span>{s.location}</span>
                </div>
              </div>
              <div className="flex gap-2 pt-4 border-t border-gray-200">
                {!s.is_active && (
                  <Button
                    size="sm"
                    onClick={() => onActivate(s.id)}
                    data-testid={`activate-session-${s.id}`}
                    className="rounded-sm bg-gray-900 hover:bg-black flex-1"
                  >
                    <CheckCircle size={14} className="mr-1.5" />
                    Activate
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => setQrSession(s)}
                  data-testid={`show-qr-${s.id}`}
                  className={`rounded-sm ${
                    s.is_active
                      ? "bg-gray-900 hover:bg-black flex-1"
                      : "bg-white text-gray-900 border border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <QrCode size={14} className="mr-1.5" />
                  Show QR
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDeleteTarget(s)}
                  data-testid={`delete-session-${s.id}`}
                  className="rounded-sm border-gray-300 text-red-600 hover:text-red-700 hover:bg-red-50 hover:border-red-300"
                >
                  <Trash size={14} className="mr-1.5" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent className="rounded-sm" data-testid="delete-session-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display tracking-tight">
              Delete this session?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && (
                <span className="block">
                  <span className="font-medium text-gray-900">
                    "{deleteTarget.title}"
                  </span>{" "}
                  on{" "}
                  <span className="font-mono text-xs">
                    {deleteTarget.session_date}
                  </span>{" "}
                  will be permanently removed, along with all attendance records and
                  feedback collected for this session. This cannot be undone.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="rounded-sm"
              data-testid="cancel-delete-session"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="rounded-sm bg-red-600 hover:bg-red-700 text-white"
              data-testid="confirm-delete-session"
            >
              Yes, delete session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Session QR Poster Modal */}
      <Dialog open={!!qrSession} onOpenChange={(o) => !o && setQrSession(null)}>
        <DialogContent className="rounded-sm max-w-lg p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-2 print:hidden">
            <DialogTitle className="font-display tracking-tight">
              Session QR · Attendees Scan to Check-in
            </DialogTitle>
          </DialogHeader>
          {qrSession && (
            <SessionQRPoster
              session={qrSession}
              qrRef={qrRef}
              onClose={() => setQrSession(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function SessionQRPoster({ session, qrRef, onClose }) {
  const checkinUrl = `${window.location.origin}/checkin/${session.id}`;

  const downloadQR = () => {
    if (!qrRef.current) return;
    const canvas = qrRef.current.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `session-${session.id.slice(0, 8)}-qr.png`;
    a.click();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(checkinUrl);
      toast.success("Link copied");
    } catch (_) {
      toast.error("Could not copy");
    }
  };

  return (
    <div>
      {/* Printable Poster */}
      <div
        ref={qrRef}
        id="session-qr-poster"
        className="bg-white p-8 print:p-12"
        data-testid="session-qr-poster"
      >
        <div className="border-2 border-gray-900 rounded-sm p-6 print:p-10">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-300">
            <div className="w-10 h-10 bg-gray-900 flex items-center justify-center rounded-sm">
              <span className="font-display font-black text-white text-sm">CBN</span>
            </div>
            <div>
              <div className="overline text-[10px]">Training · Kigali</div>
              <div className="font-display font-bold text-sm text-gray-900">
                Daily Attendance & Feedback
              </div>
            </div>
          </div>

          <div className="overline mb-2">Today's Session</div>
          <h2 className="font-display font-black text-2xl text-gray-900 leading-tight mb-1">
            {session.title}
          </h2>
          <div className="text-sm text-gray-600 mb-6">
            {session.trainer} · {session.session_date}
          </div>

          <div className="flex flex-col items-center bg-gray-50 border border-dashed border-gray-300 rounded-sm py-6 mb-6">
            <QRCodeCanvas
              value={checkinUrl}
              size={240}
              level="H"
              includeMargin
            />
            <div className="overline mt-4 text-[10px]">Scan with phone camera</div>
          </div>

          <div className="text-center">
            <div className="overline mb-1">Or open this link</div>
            <div className="font-mono text-[11px] text-gray-700 break-all px-2">
              {checkinUrl}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-300 grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="font-display font-black text-lg text-gray-900">1</div>
              <div className="overline text-[9px] mt-1">Scan</div>
            </div>
            <div>
              <div className="font-display font-black text-lg text-gray-900">2</div>
              <div className="overline text-[9px] mt-1">Check-in</div>
            </div>
            <div>
              <div className="font-display font-black text-lg text-gray-900">3</div>
              <div className="overline text-[9px] mt-1">Feedback</div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex gap-2 print:hidden">
        <Button
          onClick={downloadQR}
          data-testid="download-session-qr"
          className="flex-1 rounded-sm bg-gray-900 hover:bg-black"
        >
          <Download size={16} className="mr-2" />
          Download
        </Button>
        <Button
          onClick={() => window.print()}
          variant="outline"
          className="rounded-sm border-gray-300"
          data-testid="print-session-qr"
        >
          <Printer size={16} className="mr-2" />
          Print
        </Button>
        <Button
          onClick={copyLink}
          variant="outline"
          className="rounded-sm border-gray-300"
          data-testid="copy-session-link"
        >
          <Copy size={16} className="mr-2" />
          Copy Link
        </Button>
      </div>
    </div>
  );
}
