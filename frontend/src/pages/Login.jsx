import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ShieldCheck } from "@phosphor-icons/react";

const HERO_BG =
  "https://images.unsplash.com/photo-1687986261123-b17f08f2796c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NjZ8MHwxfHNlYXJjaHwxfHxLaWdhbGklMjBSd2FuZGF8ZW58MHx8fHwxNzc3NDU0MTQ3fDA&ixlib=rb-4.1.0&q=85";

function formatErr(detail) {
  if (!detail) return "Login failed";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => e?.msg || JSON.stringify(e)).join(" ");
  return JSON.stringify(detail);
}

export default function Login() {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@cbn.gov.ng");
  const [password, setPassword] = useState("admin123");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success("Welcome back");
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(formatErr(err.response?.data?.detail) || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      {/* Left: Form */}
      <div className="flex items-center justify-center p-8 sm:p-12 bg-white">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-11 h-11 bg-gray-900 flex items-center justify-center rounded-sm">
              <span className="font-display font-black text-white text-base">CBN</span>
            </div>
            <div>
              <div className="font-display font-bold text-sm text-gray-900">
                Central Bank of Nigeria
              </div>
              <div className="overline text-[10px]">Training · Kigali</div>
            </div>
          </div>

          <div className="overline mb-3">Admin Console</div>
          <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter text-gray-900 mb-3">
            Daily Training Attendance.
          </h1>
          <p className="text-base text-gray-600 mb-10 leading-relaxed">
            Sign in to manage trainees, generate attendance QR codes and review feedback collected during the Kigali training programme.
          </p>

          <form onSubmit={onSubmit} className="space-y-5" data-testid="login-form">
            <div className="space-y-2">
              <Label htmlFor="email" className="overline">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="rounded-sm h-11 border-gray-300 focus-visible:ring-gray-900"
                data-testid="login-email-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="overline">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="rounded-sm h-11 border-gray-300 focus-visible:ring-gray-900"
                data-testid="login-password-input"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              data-testid="login-submit-button"
              className="w-full h-11 rounded-sm bg-gray-900 hover:bg-black text-white font-medium tracking-wide"
            >
              {submitting ? "Signing in…" : "Sign in to Console"}
            </Button>
          </form>

          <div className="flex items-center gap-2 mt-8 text-xs text-gray-500">
            <ShieldCheck size={14} weight="fill" />
            <span className="font-mono">Restricted · Authorized personnel only</span>
          </div>
        </div>
      </div>

      {/* Right: Hero image */}
      <div className="relative hidden lg:block">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${HERO_BG})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-gray-900/85 via-gray-900/60 to-transparent" />
        <div className="auth-grain absolute inset-0 opacity-40" />
        <div className="relative z-10 h-full flex flex-col justify-end p-12 text-white">
          <div className="overline text-white/70 mb-4">Programme Location</div>
          <h2 className="font-display font-black text-5xl tracking-tighter mb-4">
            Kigali, Rwanda.
          </h2>
          <p className="text-lg text-white/80 max-w-md leading-relaxed">
            A high-fidelity attendance and feedback system for CBN personnel attending the regional training programme.
          </p>
          <div className="mt-12 grid grid-cols-3 gap-6 max-w-sm">
            <div>
              <div className="font-display font-black text-3xl">QR</div>
              <div className="overline text-white/60 text-[10px]">Check-in</div>
            </div>
            <div>
              <div className="font-display font-black text-3xl">5★</div>
              <div className="overline text-white/60 text-[10px]">Feedback</div>
            </div>
            <div>
              <div className="font-display font-black text-3xl">24/7</div>
              <div className="overline text-white/60 text-[10px]">Reports</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
