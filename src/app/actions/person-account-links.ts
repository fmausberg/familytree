"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clearMyPerson as clearLink, resolveAccountLink, setMyPerson as setLink } from "@/lib/person-account-links";

export async function setMyPerson(familyTreeId: string, personId: string) {
  try {
    await setLink(familyTreeId, personId);
  } catch {
    redirect("/persons?error=self");
  }
  revalidatePath("/persons");
  redirect("/persons?success=selfSet");
}

export async function clearMyPerson(familyTreeId: string) {
  try {
    await clearLink(familyTreeId);
  } catch {
    redirect("/persons?error=self");
  }
  revalidatePath("/persons");
  redirect("/persons?success=selfCleared");
}

export async function respondToAccountLink(id: string, formData: FormData) {
  const decision = formData.get("decision");
  if (decision !== "accept" && decision !== "reject") redirect("/account-links?error=invalid");
  try {
    await resolveAccountLink(id, decision === "accept");
  } catch {
    redirect("/account-links?error=resolve");
  }
  revalidatePath("/persons");
  revalidatePath("/account-links");
  redirect("/account-links?success=resolved");
}
