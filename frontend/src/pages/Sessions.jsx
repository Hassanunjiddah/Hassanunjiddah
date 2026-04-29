import { useEffect, useState } from "react";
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
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Trash, CheckCircle, Calendar, MapPin, User } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

export default function Sessions() {
  const [sessions, setSessions] = useState([]);
  const [open, setOpen] = useState(false);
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

  const onDelete = async (id) => {
    if (!window.confirm("Delete this session and all related attendance/feedback?")) return;
    await api.delete(`/sessions/${id}`);
    toast.success("Session deleted");
    load();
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
                <Link to={`/checkin/${s.id}`} className={s.is_active ? "flex-1" : ""}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-sm border-gray-300 w-full"
                  >
                    Public Link
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onDelete(s.id)}
                  data-testid={`delete-session-${s.id}`}
                  className="rounded-sm border-gray-300 text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </Layout>
  );
}
