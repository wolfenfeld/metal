import Link from "next/link";
import { Gate } from "@/components/shell";

export default function NotFound() {
  return (
    <Gate heading="Nothing buried here">
      <Link href="/" className="button">Back to the library</Link>
    </Gate>
  );
}
