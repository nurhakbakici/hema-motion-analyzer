import { NavLink, Outlet } from "react-router-dom";
import { Sword, Upload, BarChart2 } from "lucide-react";

const navLinks = [
  { to: "/", label: "Techniques", icon: Sword },
  { to: "/train", label: "Train", icon: Upload },
  { to: "/analyze", label: "Analyze", icon: BarChart2 },
];

export function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-brand-700 bg-brand-800/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sword size={22} className="text-accent-400" />
            <span className="font-display font-semibold text-lg tracking-wide">
              HEMA Motion Analyzer
            </span>
          </div>
          <nav className="flex items-center gap-1">
            {navLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-brand-700 text-white"
                      : "text-brand-400 hover:text-white hover:bg-brand-700/50"
                  }`
                }
              >
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
