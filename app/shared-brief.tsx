// Shared snapshots are plain text. Keep custom wording and older formats readable.
export function SharedBrief({body}:{body:string}) {
  const [title,...parts]=body.split(/\r?\n\r?\n/);
  return <div className="shared-copy">
    <h2>{title}</h2>
    {parts.map((part,i)=>{
      const lines=part.split(/\r?\n/);
      return <div key={i}>{lines.map((line,j)=>{
        const tag=line.match(/^\[(Client said|Client answered|To be confirmed|Excluded|You added)\] /);
        if(tag)return <div className="shared-point" key={j}>
          <span data-tag={tag[1]}>{tag[1]}</span><p>{line.slice(tag[0].length)}</p>
        </div>;
        if(["Project brief","Open decisions","Outside this quote until clarified"].includes(line))
          return <h3 key={j}>{line}</h3>;
        return <p className={/^\d+\. /.test(line)?"shared-question":undefined} key={j}>{line}</p>;
      })}</div>;
    })}
  </div>;
}
