import { useEffect, useState } from "react";
import { apiSearch, apiStock } from "../api";

export default function StockCardWeb() {
  const [q, setQ] = useState("");
  const [suggest, setSuggest] = useState([]);
  const [symbol, setSymbol] = useState("");       // pick anything
  const [open, setOpen] = useState(true);
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // live search
  useEffect(() => {
    let live = true;
    if (!q) { setSuggest([]); return; }
    apiSearch(q).then(s => live && setSuggest(s)).catch(()=>{});
    return () => { live = false; };
  }, [q]);

  // fetch data on select
  useEffect(() => {
    let live = true;
    if (!symbol) { setD(null); return; }
    setLoading(true); setErr("");
    apiStock(symbol)
      .then(x => live && setD(x))
      .catch(e => live && setErr(e.message))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [symbol]);

  function select(sym){ setSymbol(sym); setQ(""); setSuggest([]); }
  function onKeyDown(e){
    if(e.key==="Enter"){
      if(suggest.length>0) select(suggest[0].symbol);
      else if(q.trim()) select(q.trim().toUpperCase());
    }
  }

  return (
    <div style={S.shell}>
      <div style={S.card}>
        {/* Header */}
        <div style={S.header}>
          <div style={{position:"relative"}}>
            <input
              style={S.input}
              placeholder="Search any stock (AAPL, RELIANCE.NS, TCS.NS)…"
              value={q} onChange={e=>setQ(e.target.value)} onKeyDown={onKeyDown}
            />
            {suggest.length>0 &&
              <div style={S.suggest}>
                {suggest.map(s=>(
                  <div key={s.symbol} style={S.sugItem} onClick={()=>select(s.symbol)}>
                    <div style={{fontWeight:600}}>{s.symbol}</div>
                    <div style={{fontSize:12, color:"#9fb1c1"}}>{s.shortname} · {s.exchange}</div>
                  </div>
                ))}
              </div>}
          </div>

          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            <div style={S.name}>{d?.longName || symbol || "Pick a stock"}</div>
            {d && (
              <div style={S.quoteRow}>
                <span style={S.price}>{d?.price ?? "—"}</span>
                <span style={S.ccy}>{d?.currency || ""}</span>
                <span style={{...S.chg, color: Number(d?.change||0)<0 ? "#f87171" : "#4ade80"}}>
                  {fmt(d?.change)} ({fmtPct(d?.changePct)})
                </span>
              </div>
            )}
          </div>

          <button style={S.toggle} onClick={()=>setOpen(v=>!v)}>{open?"Hide ▲":"Details ▼"}</button>
        </div>

        {err && <div style={S.err}>Error: {err}</div>}
        {loading && <div style={S.loading}>Loading…</div>}

        {/* Body */}
        {open && d && (
          <>
            <Section title="Performance">
              <Grid>
                <KV k="Today's Low" v={fmt(d.performance?.todaysLow)}/>
                <KV k="Today's High" v={fmt(d.performance?.todaysHigh)}/>
                <KV k="52W Low" v={fmt(d.performance?.week52Low)}/>
                <KV k="52W High" v={fmt(d.performance?.week52High)}/>
                <KV k="Open Price" v={fmt(d.performance?.openPrice)}/>
                <KV k="Prev Close" v={fmt(d.performance?.prevClose)}/>
                <KV k="Volume" v={fmt(d.performance?.volume)}/>
              </Grid>
            </Section>

            <Section title="Fundamentals">
              <Grid>
                <KV k="Market Cap" v={fmtNum(d.fundamentals?.marketCap)}/>
                <KV k="ROE" v={fmtPct(d.fundamentals?.roe)}/>
                <KV k="P/E Ratio (TTM)" v={fmt(d.fundamentals?.peTTM)}/>
                <KV k="EPS (TTM)" v={fmt(d.fundamentals?.epsTTM)}/>
                <KV k="P/B Ratio" v={fmt(d.fundamentals?.pbRatio)}/>
                <KV k="Dividend Yield" v={fmtPct(d.fundamentals?.divYield)}/>
                <KV k="Book Value" v={fmt(d.fundamentals?.bookValue)}/>
                <KV k="Debt to Equity" v={fmt(d.fundamentals?.debtToEquity)}/>
              </Grid>
            </Section>

            {/* NEW: All three charts in one box */}
            <Section title="Financials">
              <MultiCharts
                revenue={d.financials?.revenue || []}
                profit={d.financials?.profit || []}
                netWorth={d.financials?.netWorth || []}
              />
            </Section>
          </>
        )}
      </div>
    </div>
  );
}

/* ------- subcomponents ------- */
function Section({title, children}){return(<div style={{marginTop:24}}><div style={S.secTitle}>{title}</div>{children}</div>);}
function Grid({children}){return(<div style={S.grid}>{children}</div>);}
function KV({k,v}){return(<div style={S.kv}><div style={S.k}>{k}</div><div style={S.v}>{v??"—"}</div></div>);}

/* multi charts in one box */
function MultiCharts({ revenue, profit, netWorth }) {
  return (
    <div style={S.chartGrid}>
      <MiniChart title="Revenue" color="#21c55d" data={revenue} />
      <MiniChart title="Profit"  color="#0ea5e9" data={profit} />
      <MiniChart title="Net Worth" color="#f59e0b" data={netWorth} />
    </div>
  );
}
function MiniChart({ title, color, data = [] }) {
  if (!data.length) {
    return (
      <div style={S.miniBox}>
        <div style={S.miniTitle}>{title}</div>
        <div style={S.empty}>No data available</div>
      </div>
    );
  }
  const max = Math.max(...data.map(d => Number(d.value || 0)), 1);
  return (
    <div style={S.miniBox}>
      <div style={S.miniTitle}>{title}</div>
      <div style={S.barRow}>
        {data.slice().reverse().map((d, i) => {
          const v = Number(d.value || 0);
          const h = Math.max(4, 160 * (v / max));
          return (
            <div key={i} style={S.barCol}>
              <div style={S.barTop}>{(v / 1e7).toFixed(1)}</div>
              <div style={{ ...S.bar, height: h, background: color }} />
              <div style={S.barYear}>{d.year}</div>
            </div>
          );
        })}
      </div>
      <div style={S.axisNote}>* ₹ Cr</div>
    </div>
  );
}

/* ------- helpers ------- */
function fmt(x){
  if(x==null || x==="—" || Number.isNaN(Number(x))) return "—";
  const n = Number(x);
  return Number.isFinite(n)
    ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n)
    : String(x);
}
function fmtNum(x){
  const n = Number(x);
  if(!Number.isFinite(n)) return "—";
  if(n>=1e12) return (n/1e12).toFixed(2)+" T";
  if(n>=1e9)  return (n/1e9 ).toFixed(2)+" B";
  if(n>=1e7)  return (n/1e7 ).toFixed(2)+" Cr";
  if(n>=1e5)  return (n/1e5 ).toFixed(2)+" L";
  return new Intl.NumberFormat("en-IN").format(n);
}
function fmtPct(x){
  if(x==null || x==="—") return "—";
  const n = Number(x);
  if(!Number.isFinite(n)) return "—";
  const pct = n<=1 && n>=-1 ? n*100 : n; // handle 0.12 vs 12
  return pct.toFixed(2)+"%";
}

/* ------- styles ------- */
const S = {
  shell:{minHeight:"100vh", background:"#f5f7fb", padding:"32px 16px"},
  card:{maxWidth:1040, margin:"0 auto", background:"#0e141b", color:"#e6edf3",
        borderRadius:16, boxShadow:"0 10px 30px rgba(0,0,0,0.25)", padding:20, border:"1px solid #1f2937"},
  header:{display:"grid", gridTemplateColumns:"minmax(320px, 420px) 1fr auto", gap:16, alignItems:"center"},
  input:{width:"100%", padding:"12px 14px", borderRadius:10, border:"1px solid #334155",
         outline:"none", background:"#0b1117", color:"#e6edf3"},
  suggest:{position:"absolute", top:46, left:0, right:0, background:"#0b1117",
           border:"1px solid #334155", borderRadius:12, zIndex:20, overflow:"hidden",
           maxHeight:320, boxShadow:"0 8px 24px rgba(0,0,0,0.35)"},
  sugItem:{padding:"10px 12px", cursor:"pointer", borderBottom:"1px solid #1f2937", color:"#e6edf3"},
  name:{fontSize:18, fontWeight:700, color:"#e6edf3"},
  quoteRow:{display:"flex", gap:10, alignItems:"baseline"},
  price:{fontSize:22, fontWeight:800, color:"#ffffff"},
  ccy:{fontSize:12, color:"#9fb1c1"},
  chg:{fontSize:13, fontWeight:700},
  toggle:{justifySelf:"end", padding:"10px 14px", borderRadius:10, border:"1px solid #334155",
          background:"#0b1117", color:"#e6edf3", cursor:"pointer"},
  secTitle:{fontSize:16, fontWeight:800, color:"#ffffff", marginBottom:12},
  grid:{display:"grid", gridTemplateColumns:"repeat(4, minmax(160px, 1fr))", gap:18},
  kv:{display:"flex", flexDirection:"column", gap:4, padding:"10px 12px",
      border:"1px solid #1f2937", borderRadius:10, background:"#0b1117"},
  k:{fontSize:12, color:"#9fb1c1"},
  v:{fontSize:15, fontWeight:700, color:"#e6edf3"},

  // multi-charts box
  chartGrid:{display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:16},
  miniBox:{border:"1px solid #1f2937", borderRadius:12, padding:16, background:"#0b1117"},
  miniTitle:{fontSize:14, fontWeight:800, color:"#e6edf3", marginBottom:8},
  barRow:{display:"flex", gap:12, alignItems:"flex-end", height:200},
  barCol:{display:"flex", flexDirection:"column", alignItems:"center", gap:6, flex:"0 0 1"},
  barTop:{fontSize:12, color:"#9fb1c1"},
  bar:{width:18, borderRadius:6},
  barYear:{fontSize:12, color:"#9fb1c1"},
  axisNote:{fontSize:12, color:"#9fb1c1", marginTop:6, textAlign:"right"},
  empty:{color:"#9fb1c1", fontSize:13, padding:"8px 0"},

  err:{marginTop:10, color:"#fca5a5", fontWeight:600},
  loading:{marginTop:10, color:"#cbd5e1"},
};
