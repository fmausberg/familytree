import Link from "next/link";
import { listPendingAccountLinks } from "@/lib/person-account-links";
import { respondToAccountLink } from "@/app/actions/person-account-links";

export const instant = false;
export const metadata = { title: "Kontoverknüpfungen | Familytree" };

export default async function AccountLinksPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const links = await listPendingAccountLinks();
  const { error, success } = await searchParams;
  return <main className="management-main">
    <Link href="/persons" className="back-link">Zurück zu deinem Arbeitsbereich</Link>
    <header className="page-heading"><div><h1>Kontoverknüpfungen</h1><p>Bestätige, ob du dich dem Personeneintrag des Absenders zuordnest. Die Zuordnung gewährt keinen Zugriff auf dessen privaten Arbeitsbereich.</p></div></header>
    {error && <p role="alert">Die Zuordnung konnte nicht gespeichert werden.</p>}
    {success && <p role="status">Deine Entscheidung wurde gespeichert.</p>}
    {links.length === 0 && <p>Keine offenen Kontoverknüpfungen.</p>}
    {links.map(link => <section className="person-form-card" key={link.id}>
      <h2>Zuordnung von {link.proposedBy.email ?? "einem Nutzer"}</h2>
      <p>Dieser Nutzer möchte einen Personeneintrag in seinem privaten Arbeitsbereich mit deinem Konto verknüpfen.</p>
      <form action={respondToAccountLink.bind(null, link.id)} className="person-form-actions">
        <button className="button primary" name="decision" value="accept">Zuordnung bestätigen</button>
        <button className="button secondary" name="decision" value="reject">Ablehnen</button>
      </form>
    </section>)}
  </main>;
}
