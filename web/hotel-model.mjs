export const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export function reference(book,city,iso) {
  const [year,m] = iso.split('-')
  const band = book[year]?.[city] || {}
  for (let i = Number(m); i; i--) {
    const rows = band[i]
    if (!rows) continue
    const start = year+'-'+String(i).padStart(2,'0')+'-01'
    // PSPC confirmed this pair on 29 December 2026. Keep both original CSV rows.
    if (city==='Saint Paul, AB' && (start==='2020-01-01' || start==='2021-01-01')
        && rows.length===2 && rows.some(([n])=>n===140) && rows.some(([n])=>n===137)) {
      return {start,rows,amount:140,clarification:'PSPC confirmed on December 29, 2026 that the $140 limit applies in Saint Paul, Alberta. The CSV also lists $137 for the same date. PSPC carried the 2020 rates into 2021.'}
    }
    return {start,rows,amount:rows.length===1?rows[0][0]:null}
  }
  return {amount:null,rows:[]}
}
export function stay(book,city,iso,nights) {
  const date = new Date(iso+'T00:00Z')
  if (!Number.isInteger(nights) || nights<1 || nights>31 || !Number.isFinite(+date) || date.toISOString().slice(0,10)!==iso) return null
  const bands = []
  let total = 0
  for(let i=0;i<nights;i++){
    const day = date.toISOString().slice(0,10)
    const rate = reference(book,city,day)
    if (!i || bands.at(-1).start!==rate.start) bands.push({...rate,first:day,count:0})
    bands.at(-1).count++
    total = total===null || rate.amount===null ? null : total+rate.amount
    date.setUTCDate(date.getUTCDate()+1)
  }
  return {bands,total}
}
