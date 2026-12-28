import { redirect } from "next/navigation";

// The phone menu is now the button in the header; keep old bookmarks and installed shortcuts working.
export default function More() {
  redirect("/gym/app");
}
