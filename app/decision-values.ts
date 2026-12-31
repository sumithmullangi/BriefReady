const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];

// An omitted year may refer to a leap year. Never infer a client deadline.
export function invalidDecision(text:string) {
  if (/(?:^|\s)(?:0+|[-−]\d+)\s*(?:pages?|products?|items?|skus?|days?|weeks?|months?|din)\b/i.test(text)) return true;
  const date=/\b(?=(?:(\d{1,2})\s+([a-z]{3,9})|([a-z]{3,9})\s+(\d{1,2}))(?:,?\s+(\d{4}))?\b)/gi;
  for (const match of text.matchAll(date)) {
    const name=match[2]??match[3];
    if(!/^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|sep(t|tember)?|oct(ober)?|nov(ember)?|dec(ember)?)$/i.test(name))continue;
    const month=months.indexOf(name.toLowerCase().slice(0,3));
    if(month<0)continue;
    const day=Number(match[1]??match[4]);
    const max=new Date(Date.UTC(Number(match[5]??2000),month+1,0)).getUTCDate();
    if(day<1||day>max)return true;
  }
  return false;
}
