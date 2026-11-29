import Link from "next/link";
import { ParentChildKind, UnionEndReason, UnionType } from "@prisma/client";
import { addParentChild, addUnion, removeParentChild, removeUnion } from "@/app/actions/relationships";
import { listRelationships } from "@/lib/relationships";
import { personName } from "@/lib/person-fields";
import { requireFamilyTree } from "@/lib/family-trees";

export const metadata = { title: "Beziehungen | Familytree" };

const parentChildLabels: Record<ParentChildKind, string> = {
  BIOLOGICAL: "Biologisch",
  ADOPTIVE: "Adoptiv",
  LEGAL: "Rechtlich",
  FOSTER: "Pflege",
  UNKNOWN: "Unbekannt",
};
const unionLabels: Record<UnionType, string> = {
  MARRIAGE: "Verheiratet",
  PARTNERSHIP: "Partnerschaft",
  OTHER: "Andere Verbindung",
};
const endReasonOptions: Record<UnionEndReason, string> = {
  DIVORCE: "geschieden",
  ANNULMENT: "annulliert",
  DEATH: "durch Todesfall beendet",
  SEPARATION: "getrennt",
  OTHER: "beendet",
};

export default async function RelationshipsPage({ searchParams }: { searchParams: Promise<{ success?: string; error?: string }> }) {
  const { familyTreeId } = await requireFamilyTree();
  const { persons, parentChildLinks, unions } = await listRelationships(familyTreeId);
  const { success, error } = await searchParams;

  return <>
    <Link href="/persons" className="back-link">← Zur Personenübersicht</Link>
    <header className="page-heading"><div><p className="eyebrow">DEINE FAMILIENGESCHICHTE</p><h1>Beziehungen</h1><p>Verknüpfe Personen als Eltern, Kinder oder Partner.</p></div></header>
    {success === "parentChild" && <p className="success-message" role="status">Die Eltern-Kind-Beziehung wurde hinzugefügt.</p>}
    {success === "union" && <p className="success-message" role="status">Die Partnerschaft wurde hinzugefügt.</p>}
    {success === "removed" && <p className="success-message" role="status">Die Beziehung wurde entfernt.</p>}
    {error && <p className="form-error" role="alert">Die Beziehung konnte nicht gespeichert werden. Bitte prüfe die Auswahl und versuche es erneut.</p>}

    {persons.length < 2 ? <section className="person-form-card"><h2>Lege zuerst Personen an</h2><p>Für eine Beziehung brauchst du mindestens zwei Personen.</p><Link href="/persons/new" className="button primary">Person hinzufügen</Link></section> : <>
      <section className="person-form-card" style={{ marginBottom: 24 }}>
        <h2>Eltern-Kind-Beziehung</h2>
        <form action={addParentChild.bind(null, familyTreeId)} className="person-form">
          <fieldset>
            <div className="person-field"><label htmlFor="parentId">Elternteil</label><select id="parentId" name="parentId" required defaultValue=""><option value="" disabled>Person auswählen</option>{persons.map(person => <option key={person.id} value={person.id}>{personName(person)}</option>)}</select></div>
            <div className="person-field"><label htmlFor="childId">Kind</label><select id="childId" name="childId" required defaultValue=""><option value="" disabled>Person auswählen</option>{persons.map(person => <option key={person.id} value={person.id}>{personName(person)}</option>)}</select></div>
            <div className="person-field"><label htmlFor="kind">Art der Elternschaft</label><select id="kind" name="kind" defaultValue="BIOLOGICAL">{Object.entries(parentChildLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>
          </fieldset>
          <div className="person-form-actions"><button type="submit" className="button primary">Beziehung hinzufügen</button></div>
        </form>
      </section>

      <section className="person-form-card" style={{ marginBottom: 32 }}>
        <h2>Partnerschaft</h2>
        <form action={addUnion.bind(null, familyTreeId)} className="person-form">
          <fieldset>
            <div className="person-field"><label htmlFor="personAId">Person 1</label><select id="personAId" name="personAId" required defaultValue=""><option value="" disabled>Person auswählen</option>{persons.map(person => <option key={person.id} value={person.id}>{personName(person)}</option>)}</select></div>
            <div className="person-field"><label htmlFor="personBId">Person 2</label><select id="personBId" name="personBId" required defaultValue=""><option value="" disabled>Person auswählen</option>{persons.map(person => <option key={person.id} value={person.id}>{personName(person)}</option>)}</select></div>
            <div className="person-field"><label htmlFor="type">Art der Verbindung</label><select id="type" name="type" defaultValue="MARRIAGE">{Object.entries(unionLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>
            <div className="person-field"><label htmlFor="endReason">Ende (optional)</label><select id="endReason" name="endReason" defaultValue=""><option value="">Besteht aktuell</option>{Object.entries(endReasonOptions).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>
          </fieldset>
          <div className="person-form-actions"><button type="submit" className="button primary">Partnerschaft hinzufügen</button></div>
        </form>
      </section>
    </>}

    <section className="persons-table-card" style={{ marginBottom: 24 }}>
      <div className="table-caption">Eltern-Kind-Beziehungen · {parentChildLinks.length}</div>
      {parentChildLinks.length === 0 ? <p style={{ padding: "8px 24px 20px", color: "#738075" }}>Noch keine Eltern-Kind-Beziehungen eingetragen.</p> : <div className="table-scroll"><table className="persons-table"><thead><tr><th>Elternteil</th><th>Kind</th><th>Art</th><th>Aktion</th></tr></thead><tbody>{parentChildLinks.map(link => <tr key={link.id}><td>{personName(link.parent)}</td><td>{personName(link.child)}</td><td>{parentChildLabels[link.kind]}</td><td><form action={removeParentChild.bind(null, familyTreeId, link.id)}><input type="hidden" name="confirm" value="yes" /><button className="button secondary" style={{ padding: "7px 10px", fontSize: 12 }} type="submit">Entfernen</button></form></td></tr>)}</tbody></table></div>}
    </section>

    <section className="persons-table-card">
      <div className="table-caption">Partnerschaften · {unions.length}</div>
      {unions.length === 0 ? <p style={{ padding: "8px 24px 20px", color: "#738075" }}>Noch keine Partnerschaften eingetragen.</p> : <div className="table-scroll"><table className="persons-table"><thead><tr><th>Person 1</th><th>Person 2</th><th>Art</th><th>Ende</th><th>Aktion</th></tr></thead><tbody>{unions.map(union => <tr key={union.id}><td>{personName(union.personA)}</td><td>{personName(union.personB)}</td><td>{unionLabels[union.type]}</td><td>{union.endReason ? endReasonOptions[union.endReason] : "Aktuell"}</td><td><form action={removeUnion.bind(null, familyTreeId, union.id)}><input type="hidden" name="confirm" value="yes" /><button className="button secondary" style={{ padding: "7px 10px", fontSize: 12 }} type="submit">Entfernen</button></form></td></tr>)}</tbody></table></div>}
    </section>
  </>;
}
