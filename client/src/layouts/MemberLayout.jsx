import AppNavigation from '../components/AppNavigation';

export default function MemberLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-lightBg dark:bg-darkBg transition-colors duration-200 overflow-x-hidden">
      <AppNavigation />
      <div className="lg:pl-[250px] flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
