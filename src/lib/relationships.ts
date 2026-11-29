import { ParentChildKind, UnionEndReason, UnionType } from "@prisma/client";
import { withFamilyTree } from "@/lib/family-trees";

export async function listRelationships(familyTreeId: string) {
  return withFamilyTree(familyTreeId, async tx => {
    const [persons, parentChildLinks, unions] = await Promise.all([
      tx.person.findMany({
        where: { familyTreeId },
        select: { id: true, givenNames: true, surname: true },
        orderBy: [{ surname: "asc" }, { givenNames: "asc" }, { id: "asc" }],
      }),
      tx.parentChild.findMany({
        where: { familyTreeId },
        select: {
          id: true, kind: true,
          parent: { select: { id: true, givenNames: true, surname: true } },
          child: { select: { id: true, givenNames: true, surname: true } },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
      tx.union.findMany({
        where: { familyTreeId },
        select: {
          id: true, type: true, endReason: true,
          personA: { select: { id: true, givenNames: true, surname: true } },
          personB: { select: { id: true, givenNames: true, surname: true } },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
    ]);
    return { persons, parentChildLinks, unions };
  });
}

export async function createParentChildLink(familyTreeId: string, parentId: string, childId: string, kind: ParentChildKind) {
  if (parentId === childId) throw new Error("Eine Person kann nicht ihr eigener Elternteil sein.");
  return withFamilyTree(familyTreeId, async tx => {
    const count = await tx.person.count({ where: { familyTreeId, id: { in: [parentId, childId] } } });
    if (count !== 2) throw new Error("Beide Personen müssen zu diesem Stammbaum gehören.");
    return tx.parentChild.create({ data: { familyTreeId, parentId, childId, kind } });
  });
}

export async function createUnion(familyTreeId: string, personAId: string, personBId: string, type: UnionType, endReason: UnionEndReason | null) {
  if (personAId === personBId) throw new Error("Eine Beziehung benötigt zwei verschiedene Personen.");
  return withFamilyTree(familyTreeId, async tx => {
    const count = await tx.person.count({ where: { familyTreeId, id: { in: [personAId, personBId] } } });
    if (count !== 2) throw new Error("Beide Personen müssen zu diesem Stammbaum gehören.");
    return tx.union.create({ data: { familyTreeId, personAId, personBId, type, endReason } });
  });
}

export async function deleteParentChildLink(familyTreeId: string, id: string) {
  return withFamilyTree(familyTreeId, tx => tx.parentChild.deleteMany({ where: { familyTreeId, id } }));
}

export async function deleteUnion(familyTreeId: string, id: string) {
  return withFamilyTree(familyTreeId, tx => tx.union.deleteMany({ where: { familyTreeId, id } }));
}
