export function Credits({ centred }: { centred?: boolean }) {
  return (
    <div className={`grid gap-0.5 ${centred ? 'justify-items-center text-sm' : 'justify-items-start'}`}>
      <p className="py-1 font-semibold">Developed by David Arsénio Martins</p>
      <a href="https://ividi.dev/" className="py-1 underline underline-offset-4">https://ividi.dev/</a>
      <a href="https://github.com/VidiPT89/" className="py-1 underline underline-offset-4">https://github.com/VidiPT89/</a>
    </div>
  )
}
