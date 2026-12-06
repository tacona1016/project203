export function formatKoreanDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value));
}

export function toSeoulInput(value: string | null) {
  if (!value) return "";
  return new Date(new Date(value).getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function fromSeoulInput(value: unknown): string | null {
  if (value === "" || value === null || value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("날짜와 시간을 확인해주세요.");
  const date = new Date(value + ":00+09:00");
  if (!Number.isFinite(date.getTime()) || toSeoulInput(date.toISOString()) !== value) throw new Error("올바른 날짜와 시간을 입력해주세요.");
  return date.toISOString();
}
