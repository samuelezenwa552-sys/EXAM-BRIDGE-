export const dynamic = "force-dynamic";

export default function AgentCertificationPage() {
  return <section className="mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-5 sm:p-7">
    <h1 className="text-2xl font-bold text-text-primary">Agent Certification</h1>
    <p className="mt-2 text-sm leading-6 text-text-secondary">Your ExamBridge agent certification and programme documents will appear here when issued by the administrator.</p>
    <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No certificate has been issued to this account yet.</div>
  </section>;
}
