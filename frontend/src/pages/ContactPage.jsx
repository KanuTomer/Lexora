import { Mail } from "lucide-react";
import { Github } from "../components/BrandIcons.jsx";
import Breadcrumb from "../components/Breadcrumb.jsx";
import { PageHeader } from "../components/ui/States.jsx";

const contacts = [
  { label: "Creator", name: "Kanu Tomer", email: "kanutomer123@gmail.com" },
  { label: "Contributor", name: "Vaarunya Tomer", email: "vaarunyatomer@gmail.com" },
];

export default function ContactPage() {
  return (
    <div>
      <Breadcrumb items={[{ label: "Contact" }]} />
      <PageHeader title="Contact" description="Found a bug, wrong data or something that doesn’t work? Write to us." />

      <div className="grid gap-3 md:grid-cols-2">
        {contacts.map((contact) => (
          <section key={contact.email} className="rounded-xl border border-line bg-canvas p-4 shadow-card">
            <p className="text-xs font-semibold uppercase text-muted">{contact.label}</p>
            <h2 className="mt-2 text-lg font-semibold">{contact.name}</h2>
            <a className="mt-3 inline-flex items-center gap-2 text-sm text-brand-700 hover:underline" href={`mailto:${contact.email}`}>
              <Mail className="h-4 w-4" aria-hidden="true" />
              {contact.email}
            </a>
          </section>
        ))}
      </div>

      <section className="mt-4 rounded-xl border border-line bg-canvas p-4 shadow-card">
        <p className="text-xs font-semibold uppercase text-muted">Project repository</p>
        <a className="mt-3 inline-flex items-center gap-2 text-sm text-brand-700 hover:underline" href="https://github.com/KanuTomer/lexora" target="_blank" rel="noreferrer">
          <Github className="h-4 w-4" aria-hidden="true" />
          github.com/KanuTomer/lexora
        </a>
      </section>
    </div>
  );
}
