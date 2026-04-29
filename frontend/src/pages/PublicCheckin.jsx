import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CheckCircle, XCircle, Star } from "@phosphor-icons/react";

export default function PublicCheckin() {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [step, setStep] = useState("form"); // form, success, feedback, done
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: "", department: "", employee_id: "" });
  const [attendee, setAttendee] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  useEffect(() => {
    api
      .get(`/sessions/${sessionId}/public`)
      .then((r) => setSession(r.data))
      .catch(() => setError("Session not found"));
  }, [sessionId]);

  const submitCheckin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post("/attendance/checkin", {
        session_id: sessionId,
        name: form.name.trim(),
        department: form.department.trim(),
        employee_id: form.employee_id.trim() || "",
      });
      setAttendee({ ...data.attendee, _status: data.status });
      setStep("success");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not record attendance");
    } finally {
      setSubmitting(false);
    }
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/feedback", {
        session_id: sessionId,
        rating,
        comment,
        trainee_name: attendee?.name,
      });
      setStep("done");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to submit feedback");
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F9FAFB]">
        <Card className="rounded-sm border-gray-200 shadow-none p-12 max-w-md w-full text-center">
          {error ? (
            <>
              <XCircle size={48} className="mx-auto text-red-500 mb-4" />
              <h2 className="font-display font-bold text-xl text-gray-900 mb-2">
                Session Not Found
              </h2>
              <p className="text-sm text-gray-600">{error}</p>
            </>
          ) : (
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-gray-500">
              Loading…
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9FAFB] p-4 sm:p-8">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-gray-900 flex items-center justify-center rounded-sm">
            <span className="font-display font-black text-white text-sm">CBN</span>
          </div>
          <div>
            <div className="overline text-[10px]">Training · Kigali</div>
            <div className="font-display font-bold text-sm text-gray-900">
              Daily Attendance
            </div>
          </div>
        </div>

        {/* Session Banner */}
        <Card className="rounded-sm border-gray-200 shadow-none p-6 mb-6">
          <div className="flex items-start justify-between mb-3">
            <div className="overline">Today's Session</div>
            <Badge
              className={`rounded-sm font-mono text-[10px] uppercase tracking-wider ${
                session.is_active
                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {session.is_active ? "● Live" : "Closed"}
            </Badge>
          </div>
          <h1 className="font-display font-black text-2xl text-gray-900 mb-2 leading-tight">
            {session.title}
          </h1>
          <div className="text-sm text-gray-600">
            {session.trainer} · {session.location} · {session.session_date}
          </div>
        </Card>

        {/* Step 1: Name + Department */}
        {step === "form" && (
          <Card className="rounded-sm border-gray-200 shadow-none p-6">
            <div className="overline mb-2">Step 1 of 2</div>
            <h2 className="font-display font-black text-2xl text-gray-900 mb-6">
              Mark your attendance
            </h2>

            <form onSubmit={submitCheckin} className="space-y-4" data-testid="checkin-form">
              <div className="space-y-2">
                <Label className="overline">Full Name</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Aisha Bello"
                  className="rounded-sm h-11"
                  data-testid="checkin-name-input"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label className="overline">Department</Label>
                <Input
                  required
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="e.g. Risk Management"
                  className="rounded-sm h-11"
                  data-testid="checkin-dept-input"
                />
              </div>
              <div className="space-y-2">
                <Label className="overline">Employee ID (optional)</Label>
                <Input
                  value={form.employee_id}
                  onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                  placeholder="e.g. CBN-1234"
                  className="rounded-sm h-11 font-mono"
                  data-testid="checkin-empid-input"
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                data-testid="checkin-submit-button"
                className="w-full h-11 rounded-sm bg-gray-900 hover:bg-black"
              >
                {submitting ? "Recording…" : "Mark Attendance →"}
              </Button>
            </form>
          </Card>
        )}

        {/* Step 2: Success */}
        {step === "success" && attendee && (
          <Card
            className="rounded-sm border-gray-200 shadow-none p-8 text-center"
            data-testid="checkin-success"
          >
            <CheckCircle
              size={64}
              weight="fill"
              className="mx-auto text-emerald-500 mb-4"
            />
            <div className="overline mb-2">
              {attendee._status === "marked"
                ? "Attendance Recorded"
                : "Already Checked-in"}
            </div>
            <h2 className="font-display font-black text-3xl text-gray-900 mb-2">
              Welcome, {attendee.name}
            </h2>
            <div className="font-mono text-xs text-gray-500 mb-8">
              {attendee.department}
            </div>
            <Button
              onClick={() => setStep("feedback")}
              data-testid="continue-feedback-button"
              className="rounded-sm bg-gray-900 hover:bg-black"
            >
              Share Quick Feedback →
            </Button>
            <button
              onClick={() => setStep("done")}
              className="block mx-auto mt-4 text-xs text-gray-500 hover:text-gray-900 underline"
            >
              Skip feedback
            </button>
          </Card>
        )}

        {/* Step 3: Feedback */}
        {step === "feedback" && (
          <Card className="rounded-sm border-gray-200 shadow-none p-6">
            <div className="overline mb-2">Step 2 of 2</div>
            <h2 className="font-display font-black text-2xl text-gray-900 mb-6">
              How was today's session?
            </h2>

            <form onSubmit={submitFeedback} className="space-y-6">
              <div>
                <Label className="overline mb-3 block">Rating</Label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      data-testid={`rating-${n}`}
                      className="p-2 transition-transform hover:scale-110"
                    >
                      <Star
                        size={32}
                        weight={n <= rating ? "fill" : "regular"}
                        className={n <= rating ? "text-amber-500" : "text-gray-300"}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="overline">Comments (optional)</Label>
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={4}
                  className="rounded-sm border-gray-300"
                  placeholder="What worked? What could be improved?"
                  data-testid="feedback-comment"
                />
              </div>

              <Button
                type="submit"
                disabled={submitting}
                data-testid="submit-feedback-button"
                className="w-full h-11 rounded-sm bg-gray-900 hover:bg-black"
              >
                {submitting ? "Submitting…" : "Submit Feedback"}
              </Button>
            </form>
          </Card>
        )}

        {/* Step 4: Done */}
        {step === "done" && (
          <Card
            className="rounded-sm border-gray-200 shadow-none p-12 text-center"
            data-testid="all-done"
          >
            <CheckCircle
              size={64}
              weight="fill"
              className="mx-auto text-emerald-500 mb-4"
            />
            <h2 className="font-display font-black text-3xl text-gray-900 mb-3">
              Thank you!
            </h2>
            <p className="text-sm text-gray-600">
              Your attendance has been recorded. You may close this page.
            </p>
          </Card>
        )}

        <div className="text-center mt-8 text-[10px] font-mono uppercase tracking-[0.2em] text-gray-400">
          Central Bank of Nigeria · Training Programme · Kigali
        </div>
      </div>
    </div>
  );
}
