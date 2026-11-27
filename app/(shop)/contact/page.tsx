import { mainPageMetadata } from "../../../lib/seo";
import { databaseConfigured } from "../../../lib/db.mjs";
import { connection } from "next/server";
import { PageTitle } from "../../../components/store";
import { InquiryForm } from "../../../components/support-forms";

export const metadata = mainPageMetadata("/contact");

export default async function ContactPage() {
  await connection();
  return <section className="wrap page narrow"><PageTitle>문의 남기기</PageTitle><InquiryForm connected={databaseConfigured()} /></section>;
}
