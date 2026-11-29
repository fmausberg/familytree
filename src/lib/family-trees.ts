import { Prisma } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export class FamilyTreeAccessError extends Error {
  constructor(message = "Du hast keinen Zugriff auf diesen privaten Arbeitsbereich.") { super(message); }
}

// Serialize authorization checks and data mutations.
// Retry serialization conflicts without ever retrying a partially committed write.
export async function treeTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(work, { isolationLevel: "Serializable" });
    } catch (error) {
      if (attempt < 2 && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") continue;
      throw error;
    }
  }
}

export async function getFamilyTreeContext(userId: string, familyTreeId?: string, db: Prisma.TransactionClient = prisma) {
  const familyTree = await db.familyTree.findFirst({
    where: { ownerId: userId, ...(familyTreeId !== undefined ? { id: familyTreeId } : {}) },
    select: { id: true, name: true, ownerId: true },
  });
  return familyTree ? { userId, familyTreeId: familyTree.id, familyTree } : null;
}

export async function requireFamilyTree(familyTreeId?: string) {
  const user = await requireUser();
  if (familyTreeId !== undefined && (typeof familyTreeId !== "string" || !familyTreeId)) notFound();
  const context = await getFamilyTreeContext(user.id, familyTreeId);
  if (!context) {
    if (familyTreeId !== undefined) notFound();
    redirect("/family-tree/new");
  }
  return { ...context, user };
}

// Authentication is repeated at the operation boundary. A browser-supplied ID
// never constitutes authority. Ownership is re-read inside the transaction.
export async function withFamilyTree<T>(familyTreeId: string, work: (tx: Prisma.TransactionClient, context: NonNullable<Awaited<ReturnType<typeof getFamilyTreeContext>>>) => Promise<T>) {
  const user = await requireUser();
  if (typeof familyTreeId !== "string" || !familyTreeId) throw new FamilyTreeAccessError();
  return treeTransaction(async tx => {
    const context = await getFamilyTreeContext(user.id, familyTreeId, tx);
    if (!context) throw new FamilyTreeAccessError();
    return work(tx, context);
  });
}

export async function createFamilyTree(name: string) {
  const user = await requireUser();
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 200) throw new Error("Bitte gib einen Stammbaumnamen mit höchstens 200 Zeichen ein.");
  // Unique ownerId also protects concurrent creation requests.
  try {
    return await prisma.familyTree.upsert({
      where: { ownerId: user.id },
      update: {},
      create: { name: trimmed, ownerId: user.id },
      select: { id: true },
    });
  } catch (error) {
    // Prisma may emulate an empty-update upsert. Resolve a concurrent insert
    // through the same unique owner key instead of creating another workspace.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return prisma.familyTree.findUniqueOrThrow({ where: { ownerId: user.id }, select: { id: true } });
    }
    throw error;
  }
}
