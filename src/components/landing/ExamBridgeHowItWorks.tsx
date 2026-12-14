import Link from "next/link";
import type { ReactNode } from "react";
import "./ExamBridgeHowItWorks.css";

/**
 * ExamBridge "How It Works" landing-page section.
 * Visual-only animations: no fake checkout, payment, or account submission.
 * Update the three href values to match the routes in your ExamBridge app.
 */
const steps = [
  {
    number: "01",
    title: "Register",
    description: "Create a free student account in minutes.",
    href: "/register",
    kind: "register",
    label: "GET STARTED",
  },
  {
    number: "02",
    title: "Subscribe",
    description: "Activate access with a simple bank transfer.",
    href: "/subscribe",
    kind: "subscribe",
    label: "UNLOCK YOUR ACCESS",
  },
  {
    number: "03",
    title: "Learn & Practise",
    description: "Read notes, practise CBT, and watch videos as we release them.",
    href: "/dashboard",
    kind: "learn",
    label: "YOUR SUCCESS STARTS HERE",
  },
];

function RegisterIllustration() {
  return (
    <div className="eb-how-art eb-register-art" aria-hidden="true">
      <div className="eb-register-glow" />
      <div className="eb-student-avatar"><span>EB</span></div>
      <div className="eb-mini-form">
        <div className="eb-mini-form-head"><span className="eb-cap">◆</span> ExamBridge</div>
        <div className="eb-mini-form-body">
          <b>Create Account</b>
          <div className="eb-input-line"><span>●</span><i>Student name</i><em /></div>
          <div className="eb-input-line"><span>✉</span><i>Email address</i></div>
          <div className="eb-input-line"><span>▣</span><i>Password</i></div>
          <div className="eb-register-button">Register <span>↗</span></div>
        </div>
      </div>
      <div className="eb-success-stamp">✓</div>
      <span className="eb-art-spark eb-reg-spark">✦</span>
    </div>
  );
}

function SubscribeIllustration() {
  return (
    <div className="eb-how-art eb-subscribe-art" aria-hidden="true">
      <div className="eb-subscribe-glow" />
      <div className="eb-plan-visual">
        <div className="eb-plan-head"><span>◆</span> ExamBridge</div>
        <div className="eb-plan-body">
          <b>Choose a Plan</b>
          <div className="eb-plan-option"><span className="eb-crown">♛</span><span><strong>Student Plan</strong><small>Lessons, PDFs, videos & CBT</small></span><i>✓</i></div>
          <div className="eb-plan-action">Subscribe Now <span>↗</span></div>
        </div>
      </div>
      <div className="eb-transfer-slip">
        <span className="eb-bank-icon">▤</span>
        <b>Bank Transfer</b>
        <i>✓</i>
        <small>Payment confirmed</small>
      </div>
      <span className="eb-art-spark eb-sub-spark">✦</span>
    </div>
  );
}

function LearnIllustration() {
  return (
    <div className="eb-how-art eb-learn-art" aria-hidden="true">
      <div className="eb-learn-glow" />
      <div className="eb-lesson-screen">
        <div className="eb-screen-head"><span>◆</span> ExamBridge</div>
        <div className="eb-screen-content">
          <div className="eb-video-panel"><span className="eb-play">▶</span><small>LESSON VIDEO</small></div>
          <div className="eb-progress-list"><i>✓</i><i>✓</i><i>✓</i></div>
        </div>
        <div className="eb-video-progress"><i /></div>
      </div>
      <div className="eb-open-book"><span /><span /></div>
      <div className="eb-cbt-panel">
        <b>CBT Practice</b>
        <i /><i /><div><span>A</span><span>B</span><strong>C</strong><span>D</span></div>
      </div>
      <span className="eb-art-spark eb-learn-spark">✦</span>
    </div>
  );
}

const illustrations: Record<string, ReactNode> = {
  register: <RegisterIllustration />,
  subscribe: <SubscribeIllustration />,
  learn: <LearnIllustration />,
};

export default function ExamBridgeHowItWorks() {
  return (
    <section className="eb-how-section" aria-labelledby="eb-how-title">
      <header className="eb-how-heading">
        <span className="eb-how-eyebrow">GET STARTED IN THREE STEPS</span>
        <h2 id="eb-how-title">How It Works</h2>
        <span className="eb-how-underline" />
      </header>

      <div className="eb-how-grid">
        {steps.map((step) => (
          <article className={`eb-how-card eb-how-${step.kind}`} key={step.kind}>
            <div className="eb-how-card-top">
              <span className="eb-how-number">{step.number}</span>
              <span className="eb-how-label">{step.label}</span>
            </div>
            {illustrations[step.kind]}
            <div className="eb-how-copy">
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <Link href={step.href} className="eb-how-link">
                {step.kind === "register" ? "Create account" : step.kind === "subscribe" ? "View subscription" : "Start learning"}
                <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
