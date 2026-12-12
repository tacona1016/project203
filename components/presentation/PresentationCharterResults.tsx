import { Slide } from "./Slide";
import { PresentationSource } from "./theme/PresentationCallout";
import { getCharterSurvey } from "@/lib/presentation/charter-survey-data";
import { CHARTER_GROUPS } from "@/lib/presentation/charter-survey";

export async function PresentationCharterResults() {
  const state = await getCharterSurvey();
  return <div className="presentation-charter-results">
    {CHARTER_GROUPS.map(group => <Slide key={group.id} id={group.id} number={group.number} label={`2026 Q4 · ${group.title}`}>
      <header className="charter-heading"><h2>{group.title}</h2><p>정관 관련 설문 · Q{group.ids[0] - 14}–Q{group.ids.at(-1)! - 14}{state.status === "ready" && state.data.adminPreview ? " · 관리자 미리보기" : ""}</p></header>
      {state.status !== "ready" ? <p role="status">{state.status === "withheld" ? "마감 후 공개 · 대상 설문의 결과 공개 조건이 충족되면 결과와 분석을 표시합니다." : "설문 결과를 불러오지 못했습니다. 잠시 후 새로고침해주세요."}</p> : <>
        <div className={`charter-grid${group.ids.length === 5 ? " charter-grid-five" : ""}`}>
          {state.data.polls.filter(poll => (group.ids as readonly number[]).includes(poll.id)).map(poll => <article className="charter-card" key={poll.id} data-charter-poll={poll.id}>
            <p className="charter-card-meta"><strong>Q{poll.id - 14}</strong><span>응답 {poll.respondents}명 / 전체 대상 {state.data.activeMembers}명</span></p>
            <h3>{poll.question}</h3>
            <ol className="charter-options" aria-label={`Q${poll.id - 14} 보기별 선택 수 · 막대 기준 응답 ${poll.respondents}명`}>
              {poll.options.map(option => <li key={option.id} data-leading={option.leading || undefined}>
                <div className="charter-option-label"><span>{option.label}</span><strong>{option.count}명</strong></div>
                <div className="charter-option-track" aria-hidden="true"><span style={{ width: `${option.percentage}%` }} /></div>
              </li>)}
            </ol>
            <p className="charter-analysis">{poll.analysis}</p>
          </article>)}
        </div>
        <PresentationSource time={state.data.snapshotKst}><span>2026 Q4 정관 관련 설문 · {state.data.polls.some(poll => (group.ids as readonly number[]).includes(poll.id) && poll.ongoing) ? "중간 집계 · " : ""}의견 수렴 결과이며 정식 의결과 구분</span><span>막대 기준: 문항별 응답 인원 · 전체 대상: 활성 회원 · 보라색: 최다 선택(동률 모두 포함)</span></PresentationSource>
      </>}
    </Slide>)}
  </div>;
}
