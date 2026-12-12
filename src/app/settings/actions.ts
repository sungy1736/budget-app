"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export async function signOut() {
  const user = await getSessionUser();
  await getAuth().api.signOut({ headers: await headers() });
  // 데모 임시 계정은 다시 들어올 방법이 없으므로 데이터와 함께 바로 지운다.
  if (user?.isDemo) {
    await getDb().query(`DELETE FROM "user" WHERE id = $1 AND "isAnonymous"`, [user.id]);
  }
  redirect("/login");
}
