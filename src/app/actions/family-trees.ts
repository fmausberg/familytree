"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { createFamilyTree } from "@/lib/family-trees";

export type FamilyTreeFormState = { error?: string; name?: string };

export async function addFamilyTree(_state: FamilyTreeFormState, form: FormData): Promise<FamilyTreeFormState> {
  await requireUser();
  const name = form.get("name");
  if (typeof name !== "string" || !name.trim() || name.trim().length > 200) return { error: "Bitte gib einen Namen für deinen Arbeitsbereich mit 1 bis 200 Zeichen ein.", name: typeof name === "string" ? name : "" };
  try {
    await createFamilyTree(name);
  } catch {
    return { error: "Der Arbeitsbereich konnte nicht angelegt werden. Bitte versuche es erneut.", name };
  }
  revalidatePath("/persons", "layout");
  redirect("/persons");
}
