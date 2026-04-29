import Sidebar from "./Sidebar";

export default function Layout({ children, title, subtitle, action }) {
  return (
    <div className="flex min-h-screen bg-[#F9FAFB]">
      <Sidebar />
      <main className="flex-1">
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex items-center justify-between">
            <div>
              {subtitle && <div className="overline mb-1">{subtitle}</div>}
              <h1 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-gray-900">
                {title}
              </h1>
            </div>
            {action}
          </div>
        </header>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 fade-in">
          {children}
        </div>
      </main>
    </div>
  );
}
