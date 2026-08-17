import { redirect } from "next/navigation";

export default function Home() {
  // Middleware has already established there is a session by the time this
  // runs, so the list is always the right landing place.
  redirect("/list");
}
