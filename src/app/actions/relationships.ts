"use server";

import { ParentChildKind, UnionEndReason, UnionType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createParentChildLink,
  createUnion,
  deleteParentChildLink,
  deleteUnion,
} from "@/lib/relationships";

const relationshipPath = "/persons/relationships";

export async function addParentChild(familyTreeId: string, formData: FormData) {
  const parentId = formData.get("parentId");
  const childId = formData.get("childId");
  const kind = formData.get("kind");
  if (
    typeof parentId !== "string" || !parentId ||
    typeof childId !== "string" || !childId ||
    typeof kind !== "string" || !Object.values(ParentChildKind).includes(kind as ParentChildKind)
  ) redirect(`${relationshipPath}?error=parentChild`);

  try {
    await createParentChildLink(familyTreeId, parentId, childId, kind as ParentChildKind);
  } catch {
    redirect(`${relationshipPath}?error=parentChild`);
  }
  revalidatePath(relationshipPath);
  redirect(`${relationshipPath}?success=parentChild`);
}

export async function addUnion(familyTreeId: string, formData: FormData) {
  const personAId = formData.get("personAId");
  const personBId = formData.get("personBId");
  const type = formData.get("type");
  const endReason = formData.get("endReason");
  if (
    typeof personAId !== "string" || !personAId ||
    typeof personBId !== "string" || !personBId ||
    typeof type !== "string" || !Object.values(UnionType).includes(type as UnionType) ||
    (endReason !== "" && (typeof endReason !== "string" || !Object.values(UnionEndReason).includes(endReason as UnionEndReason)))
  ) redirect(`${relationshipPath}?error=union`);

  try {
    await createUnion(familyTreeId, personAId, personBId, type as UnionType, endReason ? endReason as UnionEndReason : null);
  } catch {
    redirect(`${relationshipPath}?error=union`);
  }
  revalidatePath(relationshipPath);
  redirect(`${relationshipPath}?success=union`);
}

export async function removeParentChild(familyTreeId: string, id: string, formData: FormData) {
  if (formData.get("confirm") !== "yes") redirect(`${relationshipPath}?error=parentChild`);
  try {
    await deleteParentChildLink(familyTreeId, id);
  } catch {
    redirect(`${relationshipPath}?error=parentChild`);
  }
  revalidatePath(relationshipPath);
  redirect(`${relationshipPath}?success=removed`);
}

export async function removeUnion(familyTreeId: string, id: string, formData: FormData) {
  if (formData.get("confirm") !== "yes") redirect(`${relationshipPath}?error=union`);
  try {
    await deleteUnion(familyTreeId, id);
  } catch {
    redirect(`${relationshipPath}?error=union`);
  }
  revalidatePath(relationshipPath);
  redirect(`${relationshipPath}?success=removed`);
}
