import Sidebar from './Sidebar';
export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:h-screen md:grid-cols-[16rem_minmax(0,1fr)] md:overflow-hidden">
      <Sidebar />
      <main className="min-w-0 p-5 md:h-screen md:overflow-y-auto md:p-8">
        {children}
      </main>
    </div>
  );
}
