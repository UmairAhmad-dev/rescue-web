export function Panel({title,action,children}) {
  return <section><div className="panelHead"><h2>{title}</h2>{action}</div>{children}</section>
}
export function Table({headers,children}) {
  return <div className={'tableWrap '+(headers.includes('Occupancy')?'occupancy':headers.includes('Estimated arrival')?'arrivals':'')}><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{children}</tbody></table></div>
}
export function Empty({children}){return <div className="empty">{children}</div>}
