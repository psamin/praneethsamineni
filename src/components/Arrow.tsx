// Link arrows drawn as thin strokes (Lucide arrow-up-right, arrow-right, arrow-left; ISC).
const PATHS = { out: "M7 7h10v10M7 17 17 7", next: "M5 12h14M12 5l7 7-7 7", back: "M19 12H5M12 19l-7-7 7-7" };

export default function Arrow({ kind }: { kind: keyof typeof PATHS }) {
  return (
    <svg className="arrow" viewBox="4 4 16 16" aria-hidden="true">
      <path d={PATHS[kind]} />
    </svg>
  );
}
