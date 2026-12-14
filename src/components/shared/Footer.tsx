import Logo from "@/components/brand/Logo";

export default function Footer() {
  return (
    <footer className="footer-curve">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-4 pb-8 pt-12 text-center">
        <Logo size={68} />
        <p className="mt-3 font-heading text-xl font-extrabold tracking-tight text-white">Exam Bridge</p>
        <p className="mt-4 text-sm font-semibold text-white/80">© 2026</p>
      </div>
    </footer>
  );
}
