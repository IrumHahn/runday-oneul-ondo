import Link from "next/link";
import { PageTitle } from "../../components/store";

export default function NotFound() {
  return <section className="wrap page"><PageTitle>페이지를 찾을 수 없습니다</PageTitle>
    <Link href="/" className="button primary">첫 화면으로</Link>
  </section>;
}
