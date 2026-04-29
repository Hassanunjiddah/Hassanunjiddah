import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  House,
  Users,
  Calendar,
  ClipboardText,
  ChatCircleDots,
  Gear,
  SignOut,
} from "@phosphor-icons/react";

const links = [
  { to: "/", label: "Dashboard", icon: House, end: true, testid: "nav-dashboard" },
  { to: "/trainees", label: "Trainees", icon: Users, testid: "nav-trainees" },
  { to: "/sessions", label: "Sessions", icon: Calendar, testid: "nav-sessions" },
  { to: "/attendance", label: "Attendance", icon: ClipboardText, testid: "nav-attendance" },
  { to: "/feedback", label: "Feedback", icon: ChatCircleDots, testid: "nav-feedback" },
  { to: "/settings", label: "Settings", icon: Gear, testid: "nav-settings" },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
      <div className="px-6 py-6 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-900 flex items-center justify-center rounded-sm">
            <span className="font-display font-black text-white text-lg">CBN</span>
          </div>
          <div className="flex flex-col">
            <span className="font-display font-bold text-sm text-gray-900 leading-tight">
              Training
            </span>
            <span className="overline text-[10px] leading-tight">Kigali · Attendance</span>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-6 space-y-1">
        {links.map(({ to, label, icon: Icon, end, testid }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            data-testid={testid}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-medium transition-colors ${
                isActive
                  ? "bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
              }`
            }
          >
            <Icon size={18} weight="regular" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="px-3 py-4 border-t border-gray-200">
        <div className="px-3 py-2 mb-2">
          <div className="overline text-[10px]">Signed in</div>
          <div className="text-sm font-medium text-gray-900 truncate">
            {user?.email || "—"}
          </div>
        </div>
        <button
          data-testid="logout-button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
        >
          <SignOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
