import { withFamilyTree } from "@/lib/family-trees";

export async function getMyPersonId(familyTreeId: string, userId: string) {
  return withFamilyTree(familyTreeId, async tx => {
    const link = await tx.personAccountLink.findFirst({
      where: { familyTreeId, userId, status: "ACCEPTED" },
      select: { personId: true },
    });
    return link?.personId ?? null;
  });
}

export async function setMyPerson(familyTreeId: string, personId: string) {
  return withFamilyTree(familyTreeId, async (tx, context) => {
    const person = await tx.person.findFirst({ where: { id: personId, familyTreeId }, select: { id: true } });
    if (!person) throw new Error("Die Person gehört nicht zu diesem Stammbaum.");

    await tx.personAccountLink.updateMany({
      where: { familyTreeId, userId: context.userId, status: "ACCEPTED", NOT: { personId } },
      data: { status: "REVOKED", revokedAt: new Date() },
    });

    const existing = await tx.personAccountLink.findUnique({
      where: { familyTreeId_personId_userId: { familyTreeId, personId, userId: context.userId } },
      select: { id: true },
    });
    if (existing) {
      await tx.personAccountLink.update({
        where: { id: existing.id },
        data: { status: "ACCEPTED", proposedById: context.userId, acceptedAt: new Date(), revokedAt: null },
      });
    } else {
      await tx.personAccountLink.create({
        data: { familyTreeId, personId, userId: context.userId, proposedById: context.userId, status: "ACCEPTED", acceptedAt: new Date() },
      });
    }
  });
}

export async function clearMyPerson(familyTreeId: string) {
  return withFamilyTree(familyTreeId, (tx, context) => tx.personAccountLink.updateMany({
    where: { familyTreeId, userId: context.userId, status: "ACCEPTED" },
    data: { status: "REVOKED", revokedAt: new Date() },
  }));
}
