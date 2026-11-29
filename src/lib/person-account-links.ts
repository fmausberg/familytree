import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { treeTransaction } from "@/lib/family-trees";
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

// The recipient can resolve an identity assertion without opening its workspace.
// Deliberately select no person, event or relationship data.
export async function listPendingAccountLinks() {
  const user = await requireUser();
  return prisma.personAccountLink.findMany({
    where: { userId: user.id, status: "PENDING" },
    select: { id: true, createdAt: true, proposedBy: { select: { email: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function resolveAccountLink(id: string, accept: boolean) {
  const user = await requireUser();
  if (typeof id !== "string" || !id || typeof accept !== "boolean") throw new Error("Ungültige Zuordnung.");
  return treeTransaction(async tx => {
    const link = await tx.personAccountLink.findFirst({
      where: { id, userId: user.id, status: "PENDING" },
      select: { id: true, familyTreeId: true },
    });
    if (!link) throw new Error("Die offene Zuordnung wurde nicht gefunden.");
    if (accept) {
      await tx.personAccountLink.updateMany({
        where: { familyTreeId: link.familyTreeId, userId: user.id, status: "ACCEPTED", NOT: { id } },
        data: { status: "REVOKED", revokedAt: new Date() },
      });
    }
    await tx.personAccountLink.updateMany({
      where: { id, userId: user.id, status: "PENDING" },
      data: { status: accept ? "ACCEPTED" : "REJECTED", acceptedAt: accept ? new Date() : null, revokedAt: null },
    });
  });
}
