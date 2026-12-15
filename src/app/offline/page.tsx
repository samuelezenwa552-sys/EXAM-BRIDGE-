import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center bg-background">
      <h1 className="font-heading font-bold text-xl text-text-primary mb-2">
        Internet connection required
      </h1>
      <p className="text-sm text-text-secondary mb-6 max-w-sm">
        Exam Bridge learning materials are currently available online. Please reconnect and try again.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-[44px] items-center px-5 rounded-xl bg-primary text-white font-semibold text-sm"
      >
        Retry
      </Link>
    </div>
  );
}
