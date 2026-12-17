/** "1 day", "3 days", "1 quiz", "2 quizzes": every count in emails and messages goes through this. */
export function plural(count, one, many = `${one}s`) {
  return `${count} ${Number(count) === 1 ? one : many}`;
}
