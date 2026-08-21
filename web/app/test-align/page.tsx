export default function TestAlign() {
  return (
    <div className="bg-neutral-100 min-h-screen">
      {/* Simulate Header */}
      <header className="w-full pl-[240px] bg-white border-b">
        <div className="flex w-full items-center justify-between px-8 mx-auto max-w-6xl bg-red-100 h-16">
          <div className="flex-1 bg-red-200">Navbar Title</div>
        </div>
      </header>
      
      {/* Simulate DashboardShell */}
      <div className="pl-[240px]">
        {/* Simulate PageContainer */}
        <div className="mx-auto w-full max-w-6xl px-8 py-8 bg-blue-100">
          <div className="bg-blue-200 p-8">Card</div>
        </div>
      </div>
    </div>
  )
}
