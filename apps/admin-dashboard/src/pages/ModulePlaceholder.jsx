import { Construction } from "lucide-react";

export default function ModulePlaceholder({ title }) {
  return (
    <section className="placeholder-page">
      <div className="placeholder-icon">
        <Construction size={28} />
      </div>
      <span className="eyebrow">MODULE IMPLEMENTATION</span>
      <h2>{title}</h2>
      <p>
        This screen is part of the admin portal structure. Its backend
        integration and working features will be implemented in the next
        development stage.
      </p>
      <span className="placeholder-note">
        No sample records or fabricated statistics are displayed.
      </span>
    </section>
  );
}
