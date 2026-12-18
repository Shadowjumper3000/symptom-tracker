"use server";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getOrder, moveId, orderTiles, setOrder } from "@/lib/checkin";
import { currentUser } from "@/lib/session";
import { TILES } from "./tiles";

export async function moveTile(id: string, dir: "up" | "down") {
  const user = await currentUser();
  if (!user) redirect("/login");
  const db = await getDb();
  const ids = orderTiles(TILES, await getOrder(db, user.id)).map((t) => t.id);
  await setOrder(db, user.id, moveId(ids, id, dir === "up" ? "up" : "down"));
  redirect("/?edit=1");
}
export async function resetOrder() {
  const user = await currentUser();
  if (!user) redirect("/login");
  await setOrder(await getDb(), user.id, null);
  redirect("/?edit=1");
}
