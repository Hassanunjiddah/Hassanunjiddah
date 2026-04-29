import { useState } from "react";
import Layout from "@/components/Layout";
import api from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { ShieldCheck, EnvelopeSimple, Key, User } from "@phosphor-icons/react";

function formatErr(detail) {
  if (!detail) return "Update failed";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => e?.msg || JSON.stringify(e)).join(" ");
  return JSON.stringify(detail);
}

export default function Settings() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({
    email: "",
    name: "",
    current_password: "",
  });
  const [pwd, setPwd] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  // Initialize fields from user when ready
  if (user && profile.email === "" && profile.name === "") {
    setProfile((p) => ({ ...p, email: user.email, name: user.name }));
  }

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!profile.current_password) {
      toast.error("Enter your current password to confirm");
      return;
    }
    setSavingProfile(true);
    try {
      const { data } = await api.put("/auth/profile", {
        current_password: profile.current_password,
        email: profile.email,
        name: profile.name,
      });
      if (data.access_token) localStorage.setItem("cbn_token", data.access_token);
      toast.success("Profile updated");
      setProfile({ ...profile, current_password: "" });
      if (refreshUser) await refreshUser();
    } catch (err) {
      toast.error(formatErr(err.response?.data?.detail));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pwd.new_password !== pwd.confirm_password) {
      toast.error("New passwords do not match");
      return;
    }
    if (pwd.new_password.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    setSavingPwd(true);
    try {
      const { data } = await api.put("/auth/profile", {
        current_password: pwd.current_password,
        new_password: pwd.new_password,
      });
      if (data.access_token) localStorage.setItem("cbn_token", data.access_token);
      toast.success("Password updated");
      setPwd({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      toast.error(formatErr(err.response?.data?.detail));
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <Layout title="Settings" subtitle="Admin Account">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Side info */}
        <Card className="rounded-sm border-gray-200 shadow-none p-6 lg:col-span-1 h-fit">
          <div className="overline mb-4">Signed in as</div>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gray-900 flex items-center justify-center rounded-sm">
              <ShieldCheck size={18} weight="fill" className="text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-medium text-gray-900 truncate">
                {user?.name || "—"}
              </div>
              <div className="font-mono text-xs text-gray-500 truncate">
                {user?.email || "—"}
              </div>
            </div>
          </div>
          <Separator className="my-4" />
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Role</span>
              <span className="font-medium text-gray-900 uppercase font-mono text-xs tracking-wider">
                {user?.role || "—"}
              </span>
            </div>
          </div>
          <div className="mt-6 p-3 rounded-sm border border-amber-200 bg-amber-50 text-xs text-amber-900 leading-relaxed">
            <strong className="block font-medium mb-1">Heads up</strong>
            Updating your email will require you to use the new address on next login.
            Choose a strong password.
          </div>
        </Card>

        {/* Profile */}
        <Card className="rounded-sm border-gray-200 shadow-none p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-1">
            <User size={18} className="text-gray-700" />
            <h3 className="font-display font-bold text-lg text-gray-900">
              Profile
            </h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Update your display name and login email.
          </p>

          <form
            onSubmit={saveProfile}
            className="space-y-4"
            data-testid="profile-form"
          >
            <div className="space-y-2">
              <Label className="overline">Display Name</Label>
              <Input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="rounded-sm h-11"
                data-testid="profile-name-input"
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="overline">Email</Label>
              <div className="relative">
                <EnvelopeSimple
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <Input
                  type="email"
                  value={profile.email}
                  onChange={(e) =>
                    setProfile({ ...profile, email: e.target.value })
                  }
                  className="rounded-sm h-11 pl-9"
                  data-testid="profile-email-input"
                  required
                />
              </div>
            </div>
            <div className="space-y-2 pt-2">
              <Label className="overline">Confirm with current password</Label>
              <Input
                type="password"
                value={profile.current_password}
                onChange={(e) =>
                  setProfile({ ...profile, current_password: e.target.value })
                }
                placeholder="••••••••"
                className="rounded-sm h-11"
                data-testid="profile-current-password"
                required
              />
            </div>

            <Button
              type="submit"
              disabled={savingProfile}
              data-testid="save-profile-button"
              className="rounded-sm bg-gray-900 hover:bg-black h-11 px-6"
            >
              {savingProfile ? "Saving…" : "Save Profile"}
            </Button>
          </form>
        </Card>

        {/* Password */}
        <Card className="rounded-sm border-gray-200 shadow-none p-6 lg:col-span-3">
          <div className="flex items-center gap-2 mb-1">
            <Key size={18} className="text-gray-700" />
            <h3 className="font-display font-bold text-lg text-gray-900">
              Change Password
            </h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">
            Use a strong password (minimum 6 characters).
          </p>

          <form
            onSubmit={savePassword}
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
            data-testid="password-form"
          >
            <div className="space-y-2">
              <Label className="overline">Current Password</Label>
              <Input
                type="password"
                value={pwd.current_password}
                onChange={(e) =>
                  setPwd({ ...pwd, current_password: e.target.value })
                }
                className="rounded-sm h-11"
                data-testid="password-current-input"
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="overline">New Password</Label>
              <Input
                type="password"
                value={pwd.new_password}
                onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })}
                className="rounded-sm h-11"
                data-testid="password-new-input"
                minLength={6}
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="overline">Confirm New Password</Label>
              <Input
                type="password"
                value={pwd.confirm_password}
                onChange={(e) =>
                  setPwd({ ...pwd, confirm_password: e.target.value })
                }
                className="rounded-sm h-11"
                data-testid="password-confirm-input"
                minLength={6}
                required
              />
            </div>
            <div className="md:col-span-3">
              <Button
                type="submit"
                disabled={savingPwd}
                data-testid="save-password-button"
                className="rounded-sm bg-gray-900 hover:bg-black h-11 px-6"
              >
                {savingPwd ? "Updating…" : "Update Password"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </Layout>
  );
}
