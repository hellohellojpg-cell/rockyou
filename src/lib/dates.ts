export function formatEventDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-');
  return `公元 ${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}
