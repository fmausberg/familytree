"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clearMyPerson as clearLink, setMyPerson as setLink } from "@/lib/person-account-links";

export async function setMyPerson(familyTreeId: string, personId: string, _formData: FormData) {
  try {
    await setLink(familyTreeId, personId);
  } catch {
    redirect("/persons?error=self");
  }
  revalidatePath("/persons");
  redirect("/persons?success=selfSet");
}

export async function clearMyPerson(familyTreeId: string, _formData: FormData) {
  try {
    await clearLink(familyTreeId);
  } catch {
    redirect("/persons?error=self");
  }
  revalidatePath("/persons");
  redirect("/persons?success=selfCleared");
}
