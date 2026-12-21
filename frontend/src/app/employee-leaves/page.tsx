import { redirect } from "next/navigation";

export default function EmployeeLeavesPage() {
  redirect("/employees?tab=leaves");
}
