import Link from "next/link";
import {
  adminKnowledgeCards, adminKnowledgeCounts, adminUnansweredQuestions, inquiryForKnowledge, unansweredForKnowledge,
  knowledgeAliasLimit, knowledgeAnswerLimit, knowledgeCardLimit, knowledgeQuestionLimit,
  type ChatTestQuestion,
} from "../../../lib/chat-knowledge";
import { database } from "../../../lib/db.mjs";
import { changeChatTest, changeKnowledge, removeKnowledge, toggleKnowledge } from "./actions";
import { ActionForm } from "./forms";
import { RunChatTests } from "./knowledge-tests";

const base = "/admin?tab=knowledge";
const perPage = 30;
const lastAsked = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" });
const formatCount = new Intl.NumberFormat("ko-KR");
const sources = { direct: "직접", inquiry: "문의함", draft: "초안", unanswered: "못 답함" };

async function UnansweredQuestions({ page }: { page: number }) {
  const rows = await adminUnansweredQuestions(page, perPage);
  return <section className="card flush">
    <div className="card-head padded"><h2>못 답한 질문</h2></div>
    {rows.length ? <ul className="knowledge-missed">
      {rows.slice(0, perPage).map((entry) => <li key={entry.reference}>
        <div>
          <p>{entry.question || "개인정보를 뺀 뒤 남은 질문이 없어요."}</p>
          <span className="sub">{formatCount.format(BigInt(entry.occurrences))}회 · 최근 {lastAsked.format(entry.last_asked_at)}</span>
        </div>
        {entry.question && <Link className="btn btn-secondary btn-sm" href={`${base}&missed=${entry.reference}#card-editor`}>답 달기</Link>}
      </li>)}
    </ul> : <p className="knowledge-empty muted">이 페이지에 기록된 질문이 없어요.</p>}
    {(page > 1 || rows.length > perPage) && <nav className="knowledge-pages" aria-label="못 답한 질문 페이지">
      {page > 1 && <Link className="btn btn-secondary btn-sm" href={`${base}&view=unanswered&page=${page - 1}`}>이전</Link>}
      <span>{page} 페이지</span>
      {rows.length > perPage && <Link className="btn btn-secondary btn-sm" href={`${base}&view=unanswered&page=${page + 1}`}>다음</Link>}
    </nav>}
  </section>;
}

async function TestQuestions({ edit }: { edit?: string }) {
  const { rows }: { rows: (ChatTestQuestion & { tested_token: string | null })[] } = await database().query(
    "SELECT *, tested_at::text AS tested_token FROM chat_test_questions ORDER BY id",
  );
  const selected = rows.find(({ id }) => id === edit);
  const testUrl = `${base}&view=tests`;
  return <>
    <section className="card knowledge-editor" id="test-editor">
      <h2 className="card-title">{selected ? "시험 문제 수정" : "시험 문제 추가"}</h2>
      <ActionForm key={selected?.id ?? "new"} action={changeChatTest} label="시험 문제 저장" className="knowledge-form">
        {selected && <input type="hidden" name="id" value={selected.id} />}
        <label className="knowledge-field">질문<textarea name="question" required maxLength={500} rows={2} defaultValue={selected?.question} /></label>
        <label className="knowledge-field">기대하는 답의 요지<textarea name="expected" required maxLength={500} rows={2} defaultValue={selected?.expected} /></label>
        {selected && <Link className="btn btn-secondary" href={testUrl}>편집 닫기</Link>}
      </ActionForm>
    </section>
    <section className="card flush">
      <div className="card-head padded"><h2>시험 문제</h2><RunChatTests ids={rows.map(({ id }) => id)} /></div>
      {rows.length ? <ul className="knowledge-tests">{rows.map((test) => <li key={test.id}>
        <strong>{test.question}</strong>
        <dl>
          <dt>기대 답</dt><dd>{test.expected}</dd>
          <dt>챗봇 답</dt><dd>{test.last_answer ?? "아직 물어보지 않았어요."}</dd>
          {test.last_answer && <><dt>쓴 카드</dt><dd>{test.last_card ?? "사용한 카드 없음"}</dd></>}
        </dl>
        <div className="knowledge-controls">
          {test.tested_token && <>
            {(["yes", "no"] as const).map((grade) => <ActionForm key={`${test.tested_token}-${grade}`} action={changeChatTest} label={grade === "yes" ? "맞음" : "틀림"} variant={test.correct === (grade === "yes") ? "primary" : "secondary"} size="sm">
              <input type="hidden" name="operation" value="grade" />
              <input type="hidden" name="id" value={test.id} />
              <input type="hidden" name="testedAt" value={test.tested_token ?? ""} />
              <input type="hidden" name="correct" value={grade} />
            </ActionForm>)}
          </>}
          <Link className="btn btn-secondary btn-sm" href={`${testUrl}&edit=${test.id}#test-editor`}>수정</Link>
          <ActionForm action={changeChatTest} label="삭제" confirmation="이 시험 문제를 삭제할까요?" danger size="sm">
            <input type="hidden" name="operation" value="delete" /><input type="hidden" name="id" value={test.id} />
          </ActionForm>
        </div>
      </li>)}</ul> : <p className="knowledge-empty muted">저장한 시험 문제가 없어요.</p>}
    </section>
  </>;
}

export async function Knowledge({ view, page, saved, edit, teach, missed }: {
  view: string; page?: string; saved: boolean; edit?: string; teach?: string; missed?: string;
}) {
  const tab = view === "unanswered" || view === "tests" ? view : "cards";
  const pageNumber = page && /^[1-9]\d{0,7}$/.test(page) ? Number(page) : 1;
  const [counts, cards, inquiry, missedQuestion] = await Promise.all([
    adminKnowledgeCounts(),
    tab === "cards" ? adminKnowledgeCards() : [],
    tab === "cards" && teach ? inquiryForKnowledge(teach) : null,
    tab === "cards" && missed ? unansweredForKnowledge(missed) : "",
  ]);
  const card = cards.find(({ id }) => id === (inquiry?.card_id ?? edit));
  const fromInquiry = Boolean(inquiry && !card);
  const showEditor = Boolean(card || fromInquiry || missedQuestion || view === "new");
  const labels = [["enabled", "켜진 카드"], ["total", "전체 카드"], ["unanswered", "못 답한 질문"]] as const;
  return <>
    <div className="metric-row knowledge-metrics">{labels.map(([key, label]) => <div className="metric" key={key}>
      <span>{label}</span><strong>{formatCount.format(BigInt(counts[key]))}{key === "total" && <small>/ {knowledgeCardLimit}장</small>}</strong>
    </div>)}</div>
    <div className="toolbar bare"><nav className="segmented" aria-label="챗봇 지식 메뉴">
      <Link href={base} aria-current={tab === "cards" ? "true" : undefined}>지식 카드</Link>
      <Link href={`${base}&view=unanswered`} aria-current={tab === "unanswered" ? "true" : undefined}>못 답한 질문</Link>
      <Link href={`${base}&view=tests`} aria-current={tab === "tests" ? "true" : undefined}>시험 문제</Link>
    </nav></div>
    {tab === "unanswered" ? <UnansweredQuestions page={pageNumber} /> : tab === "tests" ? <TestQuestions edit={edit} /> : <>
      {saved && <p className="banner ok" role="status">지식 카드를 저장했습니다.</p>}
      {teach && !inquiry && <p className="banner warn" role="alert">문의함에서 답변을 저장한 문의를 선택해 주세요.</p>}
      {missed && !missedQuestion && <p className="banner warn" role="alert">기록된 질문을 찾을 수 없습니다.</p>}
      {edit && !card && <p className="banner warn" role="alert">수정할 카드를 찾을 수 없습니다.</p>}
      {showEditor && <section className="card knowledge-editor" id="card-editor">
        <h2 className="card-title">{card ? "지식 카드 수정" : fromInquiry ? "문의함에서 지식 카드 만들기" : "새 카드"}</h2>
        {(fromInquiry || missedQuestion) && <p className="muted">모든 손님에게 안내할 수 있게 다듬고, 이름·연락처·주소·주문 정보가 빠졌는지 확인해 주세요.</p>}
        {card?.source === "draft" && <p className="muted">검토한 뒤 켜면 직접 가르친 카드가 됩니다.</p>}
        {((card?.answer ?? inquiry?.answer)?.length ?? 0) > knowledgeAnswerLimit && <p className="banner warn">기존 답을 500자 이내로 줄여 주세요.</p>}
        <ActionForm key={card?.id ?? teach ?? missed ?? "new"} action={changeKnowledge} label="지식 카드 저장" className="knowledge-form">
          {card && <input type="hidden" name="id" value={card.id} />}
          {fromInquiry && <input type="hidden" name="inquiryId" value={teach} />}
          {missedQuestion && <input type="hidden" name="missedKey" value={missed} />}
          <label className="knowledge-field">질문<textarea name="question" maxLength={knowledgeQuestionLimit} rows={2} required defaultValue={card?.question ?? inquiry?.question ?? missedQuestion} /></label>
          <label className="knowledge-field">답<textarea name="answer" maxLength={knowledgeAnswerLimit} rows={4} required defaultValue={card?.answer ?? inquiry?.answer} /></label>
          <label className="knowledge-field">비슷한 말 <span className="muted">한 줄에 하나씩</span><textarea name="aliases" maxLength={knowledgeAliasLimit} rows={3} defaultValue={card?.aliases.join("\n")} /></label>
          <label className="check"><input type="checkbox" name="enabled" defaultChecked={card?.enabled ?? false} /> 챗봇 답변에 사용</label>
          <Link className="btn btn-secondary" href={base}>편집 닫기</Link>
        </ActionForm>
        {card && <div className="knowledge-delete"><ActionForm action={removeKnowledge} label="카드 삭제" confirmation="이 지식 카드를 삭제할까요?" danger size="sm">
          <input type="hidden" name="id" value={card.id} />
        </ActionForm></div>}
      </section>}
      <section className="card flush">
        <div className="card-head padded"><h2>지식 카드</h2>{cards.length < knowledgeCardLimit && <Link className="btn btn-primary btn-sm" href={`${base}&view=new#card-editor`}>새 카드</Link>}</div>
        {cards.length ? <ul className="knowledge-cards">{cards.map((entry) => <li key={entry.id}>
          <div>
            <Link className="text-link" href={`${base}&edit=${entry.id}#card-editor`}><strong>{entry.question}</strong></Link>
            <p>{entry.answer.length > 95 ? `${entry.answer.slice(0, 95)}…` : entry.answer}</p>
            <span className="pill pill-gray">{sources[entry.source]}</span>
          </div>
          <ActionForm action={toggleKnowledge} label={entry.enabled ? "켜짐" : "꺼짐"} switchChecked={entry.enabled} variant={entry.enabled ? "primary" : "secondary"} size="sm">
            <input type="hidden" name="id" value={entry.id} /><input type="hidden" name="enabled" value={entry.enabled ? "no" : "yes"} />
          </ActionForm>
        </li>)}</ul> : <p className="knowledge-empty muted">저장한 지식 카드가 없어요.</p>}
      </section>
    </>}
  </>;
}
