import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Camera,
  CheckCircle,
  XCircle,
  Star,
  Keyboard,
  QrCode as QrCodeIcon,
} from "@phosphor-icons/react";
import { Html5Qrcode } from "html5-qrcode";

export default function PublicCheckin() {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [step, setStep] = useState("scan"); // scan, success, feedback, done
  const [trainee, setTrainee] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [mode, setMode] = useState("qr"); // qr or manual
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const html5Ref = useRef(null);

  useEffect(() => {
    api
      .get(`/sessions/${sessionId}/public`)
      .then((r) => setSession(r.data))
      .catch(() => setError("Session not found"));
    return () => stopScan();
    // eslint-disable-next-line
  }, [sessionId]);

  const startScan = async () => {
    setError("");
    setScanning(true);
    setTimeout(async () => {
      try {
        const html5 = new Html5Qrcode("public-qr-reader");
        html5Ref.current = html5;
        await html5.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (text) => onDecoded(text),
          () => {}
        );
      } catch (err) {
        setError(err?.message || "Unable to access camera. Try the manual option.");
        setScanning(false);
      }
    }, 100);
  };

  const stopScan = async () => {
    try {
      if (html5Ref.current) {
        await html5Ref.current.stop();
        await html5Ref.current.clear();
        html5Ref.current = null;
      }
    } catch (_) {}
    setScanning(false);
  };

  const onDecoded = async (token) => {
    await stopScan();
    await checkin(token);
  };

  const checkin = async (qrToken) => {
    try {
      const { data } = await api.post("/attendance/checkin", {
        session_id: sessionId,
        qr_token: qrToken,
      });
      setTrainee({ ...data.trainee, _qr: qrToken, _status: data.status });
      setStep("success");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Check-in failed");
    }
  };

  const submitManual = async (e) => {
    e.preventDefault();
    // Look up trainee QR via a lightweight approach: ask backend for attendance using employee id?
    // We don't expose trainee list publicly. Let user submit empId — backend matches employee_id via custom flow.
    // Simpler: fall back via /attendance/checkin requires qr_token.
    // We'll add a public lookup endpoint: /api/trainees/lookup?employee_id=...
    try {
      const { data } = await api.get(
        `/trainees-public/lookup?employee_id=${encodeURIComponent(employeeId.trim())}`
      );
      await checkin(data.qr_token);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Employee ID not found");
    }
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    try {
      await api.post("/feedback", {
        session_id: sessionId,
        trainee_qr: trainee?._qr,
        rating,
        comment,
        trainee_name: trainee?.name,
      });
      setStep("done");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to submit feedback");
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

        {/* Steps */}
        {step === "scan" && (
          <Card className="rounded-sm border-gray-200 shadow-none p-6">
            <div className="flex gap-2 mb-6">
              <Button
                variant={mode === "qr" ? "default" : "outline"}
                onClick={() => {
                  setMode("qr");
                  stopScan();
                }}
                className={`flex-1 rounded-sm ${
                  mode === "qr"
                    ? "bg-gray-900 hover:bg-black"
                    : "border-gray-300"
                }`}
                data-testid="public-mode-qr"
              >
                <QrCodeIcon size={16} className="mr-2" />
                Scan QR
              </Button>
              <Button
                variant={mode === "manual" ? "default" : "outline"}
                onClick={() => {
                  setMode("manual");
                  stopScan();
                }}
                className={`flex-1 rounded-sm ${
                  mode === "manual"
                    ? "bg-gray-900 hover:bg-black"
                    : "border-gray-300"
                }`}
                data-testid="public-mode-manual"
              >
                <Keyboard size={16} className="mr-2" />
                Employee ID
              </Button>
            </div>

            {mode === "qr" ? (
              <>
                <div className="scan-frame bg-gray-900 aspect-square relative">
                  <div id="public-qr-reader" className="w-full h-full" />
                  {!scanning && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-8 text-center">
                      <Camera size={48} weight="thin" className="mb-4 opacity-70" />
                      <p className="text-sm text-white/80 mb-6">
                        Point camera at your personal QR code
                      </p>
                      <Button
                        onClick={startScan}
                        data-testid="public-start-scan"
                        className="rounded-sm bg-white text-gray-900 hover:bg-gray-100"
                      >
                        Start Camera
                      </Button>
                    </div>
                  )}
                </div>
                {scanning && (
                  <div className="flex justify-center mt-4">
                    <Button
                      onClick={stopScan}
                      variant="outline"
                      className="rounded-sm border-gray-300"
                    >
                      Cancel
                    </Button>
                  </div>
                )}
                {error && (
                  <div className="mt-4 p-3 rounded-sm border border-red-200 bg-red-50 text-sm text-red-700">
                    {error}
                  </div>
                )}
              </>
            ) : (
              <form onSubmit={submitManual} className="space-y-4">
                <div className="space-y-2">
                  <Label className="overline">Your Employee ID</Label>
                  <Input
                    required
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="e.g. CBN-1234"
                    className="rounded-sm h-11 font-mono"
                    data-testid="public-empid-input"
                  />
                </div>
                <Button
                  type="submit"
                  data-testid="public-empid-submit"
                  className="w-full h-11 rounded-sm bg-gray-900 hover:bg-black"
                >
                  Mark Attendance
                </Button>
              </form>
            )}
          </Card>
        )}

        {step === "success" && trainee && (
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
              {trainee._status === "marked" ? "Attendance Recorded" : "Already Checked-in"}
            </div>
            <h2 className="font-display font-black text-3xl text-gray-900 mb-2">
              Welcome, {trainee.name}
            </h2>
            <div className="font-mono text-xs text-gray-500 mb-8">
              {trainee.employee_id} · {trainee.department}
            </div>
            <Button
              onClick={() => setStep("feedback")}
              data-testid="continue-feedback-button"
              className="rounded-sm bg-gray-900 hover:bg-black"
            >
              Share Quick Feedback
            </Button>
            <button
              onClick={() => setStep("done")}
              className="block mx-auto mt-4 text-xs text-gray-500 hover:text-gray-900 underline"
            >
              Skip feedback
            </button>
          </Card>
        )}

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
                data-testid="submit-feedback-button"
                className="w-full h-11 rounded-sm bg-gray-900 hover:bg-black"
              >
                Submit Feedback
              </Button>
            </form>
          </Card>
        )}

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
