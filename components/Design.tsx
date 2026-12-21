import { DesignGuide, CompareRates, Picture } from "./DesignGuide";
import { type Goal } from "../domain/design";
import { riseAt } from "../domain/walls";
import { area, openings, exterior, hindiLevel } from "../domain/plan";
import CustomerAccess from "./CustomerAccess";
import { useState, useEffect, useRef } from "react";
import {
  Box,
  DraftingCompass,
  Save,
  ChevronRight,
  Check,
  Send,
  ClipboardList,
  Paintbrush,
  House,
  Wallet,
  Copy,
} from "lucide-react";
import { useApp } from "./ui";
import {
  buildingSchema,
  type Building,
  roomName,
  fmt,
  review,
} from "../domain/plan";
import { type Project, of, line, today, rupees as rs } from "../domain/model";
import { themes, takeoff, roomKey, designValue } from "../domain/scope";
import { Facade, Interior } from "./Facades";
import { ReleaseStatus } from "./SiteReview";
export default function Design({
  letter,
  p,
  model,
  restore,
  selected,
  onSave,
}: {
  onSave: (id: string) => void;
  selected?: string;
  letter: string;
  p: Project;
  model: Building;
  restore: (m: Building, id: string) => boolean;
}) {
  const { l, hi, v, state, go, save, busy, day } = useApp();
  const canonical = JSON.stringify(buildingSchema.parse(model));
  const versions = of(p, "design"),
    same =
      versions.find(
        (d) => JSON.stringify(d.model) === canonical && d.id === selected,
      ) ?? versions.find((d) => canonical === JSON.stringify(d.model));
  const [tab, set] = useState(0),
    [side, face] = useState(0),
    [index, pick] = useState(()=>Math.max(0,model.floors.flat().findIndex(x=>x.type==="Living")));
  const [goal,choose]=useState<Goal>("budget"), [quote,setQuote]=useState("floor");
  const [restoreStyle,restoreLook]=useState<{finish:number;rooms:Record<string,number>}>();
  const drawing=useRef<HTMLDivElement>(null);
  const roomDrawing=useRef<HTMLDivElement>(null);
  const [finish, paint] = useState(same?.finish ?? 0),
    [rooms, decorate] = useState<Record<string, number>>(same?.rooms ?? {});
  const list = model.floors.flatMap((rows, f) =>
    rows.map((r) => ({ f, r, key: roomKey(f, r.id) })),
  );
  const { r, f, key } = list[index] ?? list[0],
    chosen = rooms[key] ?? finish;
  const items = takeoff(model);
  const [prices, edit] = useState(
    same?.prices ??
      items.map(({ code, quantity, rate }) => ({
        code,
        quantity,
        rate:
          versions[0]?.prices.find((e) => e.code === code)?.rate ??
          of(p, "boq").find((b) =>
            items.some(
              (i) =>
                i.code === code &&
                [i.hi, i.en].includes(b.name) &&
                i.unit === b.unit,
            ),
          )?.rate ??
          rate,
      })),
  );
  const [initialPrices]=useState(prices);
  const [name, rename] = useState(
    same?.name ?? p.name.slice(0, 120) + " · " + letter,
  );
  const [accepted, accept] = useState(false),
    [include, includeMoney] = useState(false),
    [link, show] = useState(""),
    [copied, copy] = useState(false);
  const invalid =
    !name.trim() ||
    prices.some(
      (x) =>
        !Number.isFinite(x.rate + x.quantity) ||
        x.rate <= 0 ||
        x.rate > 1e6 ||
        x.quantity <= 0 ||
        x.quantity > 1e6 ||
        Math.abs(x.quantity * 1000 - Math.round(x.quantity * 1000)) > 1e-5 ||
        Math.abs(x.rate * 100 - Math.round(x.rate * 100)) > 1e-5,
    );
  const total = invalid ? 0 : designValue({ prices });
  const elevations=model.floors.map((_,i)=>riseAt(model,i));
  const inside=fmt(model.floors.reduce((n,rooms)=>n+area(rooms),0));
  const ranked=items.map((item,i)=>({item,value:invalid?0:line(prices[i])})).sort((a,b)=>b.value-a.value);
  const access=openings(model.brief,model.floors[f],f).result.get(r.id);
  const floorRate=prices.find(x=>x.code==="floor");
  const floorQty=items.find(x=>x.code==="floor")?.quantity;
  function rateSource(i:number){
    const item=items[i],price=prices[i];
    if(same?.prices[i]?.rate===price.rate)return l("Saved design","सेव किया रेट");
    if(initialPrices[i]?.rate!==price.rate)return l("Your rate","आपका रेट");
    if(versions[0]?.prices.some(x=>x.code===item.code&&x.rate===price.rate))return l("Last design","पिछला डिज़ाइन");
    if(of(p,"boq").some(x=>[item.hi,item.en].includes(x.name)&&x.unit===item.unit&&x.rate===price.rate))return l("Site estimate","साइट की सूची");
    return l("Example rate","उदाहरण रेट");
  }
  function compare(code:string){
    setQuote(code);set(2);
    requestAnimationFrame(()=>document.getElementById("quote-check")?.scrollIntoView({block:"center"}));
  }
  const existing = of(p, "boq").some((r) => r.designId);
  const active = versions.find(
    (d) =>
      canonical === JSON.stringify(d.model) &&
      d.finish === finish &&
      JSON.stringify(d.rooms) === JSON.stringify(rooms) &&
      d.prices.length === prices.length &&
      d.prices.every(
        (x, i) =>
          x.code === prices[i].code &&
          x.rate === prices[i].rate &&
          x.quantity === prices[i].quantity,
      ) &&
      d.name === name.trim(),
  );
  useEffect(() => {
    show("");
    accept(false);
    includeMoney(false);
  }, [active?.id]);
  const submit = async () => {
    if (invalid || busy) return;
    const id = await save({
      action: "save",
      kind: "design",
      projectId: p.id,
      data: { name, date: today(), model, rooms, finish, prices },
    });
    if (id) {
      show("");
      accept(false);
      restoreLook(undefined);
      set(3);
      onSave(id);
    }
  };
  async function invite() {
    if (
      !active ||
      !confirm(
        l(
          "Create a seven-day link? Anyone with it can review this version and submit one decision.",
          "7 दिन का लिंक बनाएँ? जिसके पास लिंक होगा वह इस डिज़ाइन पर एक बार फैसला भेज सकेगा।",
        ),
      )
    )
      return;
    const token = await save({
      action: "invite",
      projectId: p.id,
      id: active.id,
      data: { includeMoney: include },
    });
    if (token) {
      show(location.origin + "/review#" + token);
      copy(false);
    }
  }
  const nav = [
    l("Elevation", "बाहरी डिज़ाइन"),
    l("Interiors", "अंदर की सजावट"),
    l("Cost", "लागत"),
    l("Review", "मंज़ूरी"),
  ];
  const palette = (value: number, fn: (i: number) => void) => (
    <div className="buildChoices">
      {themes.map((t, i) => (
        <button key={i} aria-pressed={value === i} onClick={() => fn(i)}>
          <i
            style={{
              background:
                "linear-gradient(120deg," +
                t.wall +
                " 50%," +
                t.accent +
                " 50% 80%," +
                t.dark +
                " 80%)",
            }}
          />
          {hi ? t.hi : t.en}
        </button>
      ))}
    </div>
  );
  return (
    <div className="delivery">
      <ReleaseStatus
        p={p}
        hi={hi}
        revision={
          same &&
          same.finish === finish &&
          JSON.stringify(same.rooms) === JSON.stringify(rooms) &&
          JSON.stringify(same.prices) === JSON.stringify(prices) &&
          same.name === name
            ? same.id
            : undefined
        }
      />
      <div className="buildHead">
        <div>
          <h1>{l("Design & cost", "डिज़ाइन व लागत")}</h1>
          <select
            value={p.id}
            aria-label={l("Project", "प्रोजेक्ट")}
            onChange={(e) => go("design", e.target.value)}
          >
            {state.projects
              .filter((t) => !t.archived)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => go("plan", p.id)}>
            <DraftingCompass size={17} />
            2D
          </button>
          <button className="btn" onClick={() => go("3d", p.id)}>
            <Box size={17} />
            3D
          </button>
          <button
            className="btn primary"
            onClick={submit}
            disabled={busy || invalid || !!active}
          >
            <Save size={17} />
            {active
              ? l("Saved", "सेव है") + " v" + active.revision
              : l("Save design", "डिज़ाइन सेव करें")}
          </button>
        </div>
      </div>
      <div className="buildNav">
        {nav.map((n, i) => {
          const I = [House, Paintbrush, Wallet, Send][i];
          return (
            <button key={n} aria-pressed={i === tab} onClick={() => set(i)}>
              <I size={17} />
              {n}
            </button>
          );
        })}
      </div>
      {tab!==3&&<DesignGuide key={JSON.stringify([p.id,p.budget,goal,prices,index,finish,chosen,side,hi])}
        p={p} model={model} goal={goal} choose={choose} prices={prices} invalid={invalid} index={index}
        finish={finish} roomFinish={chosen} side={side} showPrice={compare} goTab={set}
        apply={a=>{restoreLook({finish,rooms});paint(a.finish);decorate({...rooms,[key]:a.roomFinish});set(tab===1?1:0)}} />}
      {restoreStyle&&tab!==3&&<div className="sdUndo">
        {l("Finish preview applied. Estimate unchanged.","सजावट बदलकर दिखाई है। रेट वही हैं।")}
        <button className="textlink" onClick={()=>{paint(restoreStyle.finish);decorate(restoreStyle.rooms);restoreLook(undefined)}}>{l("Undo","वापस करें")}</button>
      </div>}
      <div className="buildLayout">
        <div className="buildStack">
          {tab === 0 && (
            <section className="panel buildCard">
              <div className="buildRow">
                <h2>{nav[0]}</h2>
                <div className="buildMini">
                  {[
                    l("Front", "सामने"),
                    l("Left", "बायाँ"),
                    l("Right", "दायाँ"),
                  ].map((n, i) => (
                    <button
                      key={n}
                      aria-pressed={side === i}
                      onClick={() => face(i)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <Picture key={p.id+canonical+goal+side+":"+finish} target={drawing} projectId={p.id} model={model} goal={goal} finish={finish} side={side}>
              <div className="bigFacade" ref={drawing}>
                <Facade model={model} style={finish} side={side} />
              </div>
              </Picture>
              <div className="buildGallery">
                {themes.map((t, i) => (
                  <button
                    key={i}
                    aria-label={hi ? t.hi : t.en}
                    aria-pressed={i === finish}
                    onClick={() => {restoreLook(undefined);paint(i)}}
                  >
                    <Facade model={model} style={i} side={side} />
                    <span>
                      {hi ? t.hi : t.en}
                      {finish === i && <Check size={15} />}
                    </span>
                  </button>
                ))}
              </div>
              <div className="sdMeasure">
                {model.floors.map((rows,n)=><div key={n}>
                  <b>{hi?hindiLevel(n):n?"Floor "+n:"Ground"}</b>
                  <span>{area(rows)} {l("ft²","वर्ग फुट")} · {l("Height","ऊँचाई")} {elevations[n]} {l("ft","फुट")}</span>
                </div>)}
              </div>
              <p>
                {l(
                  "Concept from the current floor plan. Confirm wall heights, openings and site limits with your architect.",
                  "मौजूदा नक्शे से प्रस्ताव। ऊँचाई, खिड़की और साइट की सीमा आर्किटेक्ट से जाँचें।",
                )}
              </p>
            </section>
          )}
          {tab === 1 && (
            <section className="panel buildCard">
              <h2>{l("Room finishes", "कमरे की सजावट")}</h2>
              <select
                aria-label={l("Room", "कमरा")}
                value={index}
                onChange={(e) => pick(Number(e.target.value))}
              >
                {list.map(({ r, f, key }, i) => (
                  <option key={key} value={i}>
                    {hi?hindiLevel(f):f ? "F" + f : "G"} · {roomName(r, hi)} · {r.w} × {r.h} ft
                  </option>
                ))}
              </select>
              <Picture key={p.id+canonical+goal+key+":"+chosen} target={roomDrawing} projectId={p.id} model={model} goal={goal} room={r} finish={chosen} side={side}>
              <div className="buildInterior" ref={roomDrawing}>
                <Interior r={r} style={chosen} />
                <div>
                  <h2>{roomName(r, hi)}</h2>
                  <p>
                    {r.w} × {r.h} ft · {fmt(r.w * r.h)} ft²
                  </p>
                  <p>{themes[chosen].detail[hi ? 1 : 0]}</p>
                  {!exterior(r.type)&&<p>{access?.window ? l("Window","खिड़की")+" · "+access.window.size+l(" ft wide"," फुट चौड़ी") : l("No window drawn here. Check ventilation.","इसमें खिड़की नहीं दिखी। हवा का रास्ता जाँचें।")}</p>}
                  {!invalid&&floorRate&&floorQty===floorRate.quantity&&!exterior(r.type)&&r.type!=="Stairs"&&
                    <p><strong>{l("Flooring","फ़र्श")} · {rs(line({quantity:fmt(r.w*r.h),rate:floorRate.rate}))}</strong> {l("included in total","कुल में शामिल")}</p>}
                </div>
              </div>
              </Picture>
              {palette(chosen, (i) => {restoreLook(undefined);decorate({ ...rooms, [key]: i })})}
              <button
                className="textlink"
                onClick={() => {restoreLook(undefined); decorate(Object.fromEntries(list.map((o) => [o.key, chosen])))}}
              >
                {l("Apply finish to all rooms", "सभी कमरों में यही सजावट रखें")}
              </button>
            </section>
          )}
          {tab === 2 && (
            <section className="panel buildCard">
              {!invalid && <CompareRates key={quote} model={model} code={quote} setCode={setQuote} prices={prices} apply={next=>{edit(next);accept(false)}}/>}
              <h2>{l("Measured quantities", "नक्शे से माप")}</h2>
              <p className="buildNotice">
                {l(
                  "Check unit rates locally. Wall areas use each level’s height. Excludes tax, site-specific work, furniture and contingency.",
                  "स्थानीय रेट जाँचें। पुताई का हिसाब हर मंज़िल की ऊँचाई से है। टैक्स, साइट के विशेष काम, फ़र्नीचर और अतिरिक्त खर्च शामिल नहीं हैं।",
                )}
              </p>
              <div>
                {items.map((it, i) => {
                  const price = prices[i];
                  return (
                    <div key={it.code} className="priceLine">
                      <div>
                        <strong>{hi ? it.hi : it.en}</strong> <span className="sdSource">{rateSource(i)}</span>
                        <small>
                          {hi
                            ? ((
                                {
                                  floor: "सीढ़ियाँ छोड़कर फ़र्श",
                                  paint:
                                    "दीवार की लंबाई × मंज़िल की ऊँचाई, खुली जगह घटाकर",
                                  door: "गेट और खुले रास्ते छोड़कर दरवाज़े",
                                  window: "खिड़कियों की कुल चौड़ाई × 5.23 फुट",
                                  bath: "बाथरूम की गिनती",
                                } as Record<string, string>
                              )[it.code] ?? "बंद कमरों का कुल फ़र्श")
                            : it.formula}{" "}
                          · {it.quantity} {v(it.unit)}
                        </small>
                      </div>
                      {(["quantity", "rate"] as const).map((k) => (
                        <label key={k}>
                          {k === "quantity"
                            ? l("Qty", "मात्रा") + " " + v(it.unit)
                            : l("Rate ₹", "दर ₹")}
                          <input
                            type="number"
                            min={0}
                            step={k === "rate" ? 0.01 : 0.001}
                            value={Number.isFinite(price[k]) ? price[k] : ""}
                            onChange={(e) => {
                              edit(
                                prices.map((x, j) =>
                                  i === j
                                    ? { ...x, [k]: e.target.valueAsNumber }
                                    : x,
                                ),
                              );
                              accept(false);
                            }}
                          />
                        </label>
                      ))}
                      <b>{invalid ? "—" : rs(line(price))}</b>
                    </div>
                  );
                })}
              </div>
              {invalid ? (
                <p className="warn">
                  {l(
                    "Check name, quantities and rates.",
                    "नाम, गिनती और रेट जाँचें।",
                  )}
                </p>
              ) : existing ? (
                <p>
                  {l(
                    "This BOQ already includes a design. Edit its lines there. Re-import is blocked to avoid duplication.",
                    "इस डिज़ाइन का खर्च पहले ही जुड़ा है। रेट या गिनती बदलने के लिए खर्च की सूची खोलें।",
                  )}
                </p>
              ) : active ? (
                <>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={accepted}
                      onChange={(e) => accept(e.target.checked)}
                    />
                    {l(
                      "I checked quantities, rates and existing BOQ for overlaps.",
                      "मैंने गिनती, रेट और पहले से जुड़े काम जाँच लिए हैं।",
                    )}
                  </label>
                  <button
                    className="btn primary"
                    disabled={!accepted || busy}
                    onClick={async () => {
                      if (
                        await save({
                          action: "priceDesign",
                          projectId: p.id,
                          id: active.id,
                        })
                      )
                        go("estimate", p.id);
                    }}
                  >
                    {l("Add to BOQ", "खर्च की सूची में जोड़ें")}
                  </button>
                </>
              ) : (
                <button className="btn" onClick={submit}>
                  {l("Save design before importing", "पहले डिज़ाइन सेव करें")}
                </button>
              )}
            </section>
          )}
          {tab === 3 && (
            <>
              <section className="panel buildCard">
                <h2>{l("Client review", "ग्राहक की मंज़ूरी")}</h2>
                <CustomerAccess key={p.id} p={p} />
                {active ? (
                  <>
                    <p>
                      {active.name} · v{active.revision} ·{" "}
                      {l(
                        "Includes plans, finishes, project name and progress. Private links require access to this host.",
                        "नक्शा, सजावट, प्रोजेक्ट नाम और प्रगति दिखेंगे। निजी प्रीव्यू का लिंक खोलने के लिए इस होस्ट का एक्सेस चाहिए।",
                      )}
                    </p>
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={include}
                        onChange={(e) => includeMoney(e.target.checked)}
                      />
                      {l(
                        "Include preliminary design cost and payments received",
                        "डिज़ाइन का शुरुआती अनुमान और मिली पेमेंट भी दिखाएँ",
                      )}
                    </label>
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={invite}
                    >
                      {l("Create review link", "मंज़ूरी लिंक बनाएँ")}
                    </button>
                    {link && (
                      <div className="buildStack">
                        <input
                          readOnly
                          value={link}
                          onFocus={(e) => e.target.select()}
                        />
                        <button
                          className="btn"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(link);
                              copy(true);
                            } catch {
                              alert(
                                l(
                                  "Select and copy the link above.",
                                  "ऊपर लिंक चुनकर कॉपी करें।",
                                ),
                              );
                            }
                          }}
                        >
                          <Copy size={16} />
                          {copied
                            ? l("Copied", "कॉपी हो गया")
                            : l("Copy link", "लिंक कॉपी करें")}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <p>
                    {l(
                      "Save the design to request feedback.",
                      "ग्राहक की राय के लिए पहले डिज़ाइन सेव करें।",
                    )}
                  </p>
                )}
                {of(p, "decision").map((a) => (
                  <div className="buildLine" key={a.id}>
                    <div>
                      <strong>
                        v{versions.find((d) => d.id === a.designId)?.revision} ·{" "}
                        {!a.active
                          ? l("Revoked", "रद्द")
                          : a.status === "Approved"
                            ? l("Approved", "मंज़ूर")
                            : a.status === "Changes"
                              ? l("Changes requested", "बदलाव चाहिए")
                              : a.expires < Date.now()
                                ? l("Expired", "समाप्त")
                                : l("Waiting", "जवाब बाकी")}
                      </strong>
                      <small>
                        {a.signed} {a.notes} · {day(a.date)}
                      </small>
                    </div>
                    {a.active && (
                      <button
                        className="textlink"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await save({
                              action: "revoke",
                              projectId: p.id,
                              id: a.id,
                            })
                          )
                            show("");
                        }}
                      >
                        {l("Revoke", "रद्द करें")}
                      </button>
                    )}
                  </div>
                ))}
                <button
                  className="textlink"
                  onClick={() => window.location.reload()}
                >
                  {l("Refresh decisions", "नए जवाब देखें")}
                </button>
              </section>
              <section className="panel buildCard">
                <h2>{l("Version comparison", "वर्ज़न की तुलना")}</h2>
                {versions.map((d, i) => (
                  <div className="buildLine" key={d.id}>
                    <div>
                      <strong>
                        v{d.revision} · {d.name}
                      </strong>
                      <small>
                        {day(d.date)} · {d.model.brief.width} ×{" "}
                        {d.model.brief.depth} ft ·{" "}
                        {themes[d.finish][hi ? "hi" : "en"]}
                      </small>
                    </div>
                    <button
                      className="textlink"
                      onClick={() => {
                        if (!restore(d.model, d.id)) return;
                        restoreLook(undefined);
                        paint(d.finish);
                        decorate(d.rooms);
                        rename(d.name);
                        edit(d.prices);
                        set(0);
                        accept(false);
                        show("");
                      }}
                    >
                      {l("Open", "खोलें")}
                    </button>
                    <div>
                      <b>{rs(designValue(d))}</b>
                      {versions[i + 1] && (
                        <small>
                          Δ {rs(designValue(d) - designValue(versions[i + 1]))}
                        </small>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            </>
          )}
        </div>
        <div className="buildStack">
          <section className="panel buildCard">
            <label className="field">
              {l("Design name", "डिज़ाइन का नाम")}
              <input
                value={name}
                maxLength={180}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <small>
              {letter} · {model.brief.width} × {model.brief.depth} ft ·{" "}
              {model.floors.length === 1
                ? "G"
                : "G+" + (model.floors.length - 1)}
            </small>
            <div className="buildMoney">
              <small>{l("Preliminary cost", "शुरुआती अनुमान")}</small>
              <strong>{invalid ? "—" : rs(total)}</strong>
              <small>{!invalid&&inside>0&&rs(Math.round(total/inside))+l(" / enclosed ft² · "," / वर्ग फुट अंदर · ")}{l("Before taxes", "टैक्स से पहले")}</small>
            </div>
            <div className="buildRow">
              {l("Budget", "बजट")}
              <b>{rs(p.budget)}</b>
            </div>
            {!!p.budget && !invalid && (
              <div className="buildRow">
                {total > p.budget
                  ? l("Over budget", "बजट से ऊपर")
                  : l("Remaining budget", "बचा बजट")}
                <b>{rs(Math.abs(total - p.budget))}</b>
              </div>
            )}
            <div className="buildRow">
              {l("Actual spend", "वास्तविक खर्च")}
              <b>{rs(p.totals.spent)}</b>
            </div>
            {!invalid&&total>0&&<div className="sdBreakdown">
              <strong>{l("Largest costs","सबसे ज़्यादा खर्च")}</strong>
              {ranked.slice(0,3).map(({item,value})=><button type="button" key={item.code} onClick={()=>compare(item.code)}>
                <span>{hi?item.hi:item.en}<b>{rs(value)}</b></span>
                <i><i style={{width:(value/total)*100+"%"}}/></i>
              </button>)}
              <small>{l("Tap a cost to compare rates.","दूसरा रेट मिलाने के लिए काम चुनें।")}</small>
            </div>}
            {review(model).length > 0 && (
              <p className="warn">
                {l("Review 2D warnings first", "2D नक्शे की चेतावनियाँ जाँचें")}
              </p>
            )}
            {tab !== 2 ? (
              <button className="btn" onClick={() => set(2)}>
                <ClipboardList size={16} />
                {l("Review rates", "दरें जाँचें")}
                <ChevronRight size={16} />
              </button>
            ) : (
              <button className="btn" onClick={() => go("estimate", p.id)}>
                {l("Current BOQ", "अभी की खर्च सूची")}
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
