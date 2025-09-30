import React, { useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";

const currency = (n) => `£${Number(n || 0).toFixed(2)}`;
const uid = () => Math.random().toString(36).slice(2, 8).toUpperCase();

const PRESETS = [
  { description: "Replace consumer unit (RCD/RCBO)", qty: 1, price: 550 },
  { description: "EICR inspection (domestic)", qty: 1, price: 180 },
  { description: "Install EV charger (labour only)", qty: 1, price: 350 },
  { description: "Downlights supply & fit (per unit)", qty: 10, price: 22 },
  { description: "Labour (per hour)", qty: 1, price: 45 },
  { description: "Additional socket (supply & fit)", qty: 1, price: 65 },
  { description: "Replace light fitting (labour)", qty: 1, price: 35 },
];

export default function App() {
  const [docType, setDocType] = useState("Quote");
  const [profile, setProfile] = useState({
    company: "TheWestQuotes",
    address: "",
    email: "",
    phone: "",
    hourlyRate: 45,
    vatRate: 20,
    materialsMarkup: 0,
    terms:
      "All work to BS 7671 where applicable. Quote valid for 14 days. Materials remain property of the contractor until paid in full.",
  });

  const [client, setClient] = useState({ name: "", address: "", email: "", phone: "" });
  const [job, setJob] = useState({ siteAddress: "", notes: "" });
  const [items, setItems] = useState([]);
  const [item, setItem] = useState({ description: "", qty: 1, price: 0, type: "general" });
  const [discountPct, setDiscountPct] = useState(0);
  const [paymentLink, setPaymentLink] = useState("");
  const [docId, setDocId] = useState(() => `${docType.slice(0,1)}-${uid()}`);
  const [status, setStatus] = useState("Draft");

  useEffect(() => {
    const saved = localStorage.getItem("twq-profile");
    if (saved) setProfile(JSON.parse(saved));
  }, []);
  useEffect(() => {
    localStorage.setItem("twq-profile", JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    setDocId(`${docType.slice(0,1)}-${uid()}`);
  }, [docType]);

  const addItem = () => {
    if (!item.description || item.qty <= 0) return;
    const adjustedPrice =
      item.type === "materials"
        ? Number(item.price) * (1 + Number(profile.materialsMarkup) / 100)
        : Number(item.price);
    setItems((prev) => [...prev, { ...item, price: adjustedPrice }]);
    setItem({ description: "", qty: 1, price: profile.hourlyRate, type: "general" });
  };
  const addPreset = (p) => setItems((prev) => [...prev, { ...p, type: "general" }]);
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const subtotal = useMemo(() => items.reduce((s, i) => s + i.qty * i.price, 0), [items]);
  const discount = useMemo(() => subtotal * (Number(discountPct) / 100), [subtotal, discountPct]);
  const taxable = subtotal - discount;
  const vat = useMemo(() => taxable * (Number(profile.vatRate) / 100), [taxable, profile.vatRate]);
  const total = taxable + vat;

  const generatePDF = () => {
    const doc = new jsPDF();
    let y = 16;
    doc.setFontSize(18);
    doc.text(`${profile.company} — ${docType}`, 14, y);
    y += 8;
    doc.setFontSize(11);
    doc.text(`Doc ID: ${docId}    Status: ${status}`, 14, y); y += 8;

    doc.text("FROM:", 14, y); doc.text("TO:", 110, y); y += 6;
    doc.setFontSize(10);
    doc.text(`${profile.company}\n${profile.address}\n${profile.email}  ${profile.phone}`, 14, y);
    doc.text(`${client.name}\n${client.address}\n${client.email}  ${client.phone}`, 110, y);
    y += 24;

    if (job.siteAddress || job.notes) {
      doc.setFontSize(11); doc.text("Job Details", 14, y); y += 6; doc.setFontSize(10);
      if (job.siteAddress) { doc.text(`Site: ${job.siteAddress}`, 14, y); y += 5; }
      if (job.notes) { doc.text(doc.splitTextToSize(`Notes: ${job.notes}`, 180), 14, y); y += 8; }
    }

    doc.setFontSize(11); doc.text("Line Items", 14, y); y += 6; doc.setFontSize(10);
    let rowY = y;
    items.forEach((i, idx) => {
      const line = `${idx + 1}. ${i.description}  x${i.qty}  @ ${currency(i.price)}  =  ${currency(i.qty * i.price)}`;
      doc.text(doc.splitTextToSize(line, 180), 14, rowY);
      rowY += 6;
    });
    y = rowY + 4;

    doc.setFontSize(11);
    doc.text(`Subtotal: ${currency(subtotal)}`, 140, y); y += 6;
    doc.text(`Discount (${discountPct}%): -${currency(discount)}`, 140, y); y += 6;
    doc.text(`VAT (${profile.vatRate}%): ${currency(vat)}`, 140, y); y += 6;
    doc.setFontSize(12);
    doc.text(`TOTAL: ${currency(total)}`, 140, y); y += 10;

    if (paymentLink) { doc.setFontSize(10); doc.text(`Pay online: ${paymentLink}`, 14, y); y += 6; }

    if (profile.terms) {
      doc.setFontSize(10);
      doc.text("Terms:", 14, y); y += 5;
      const terms = doc.splitTextToSize(profile.terms, 180);
      doc.text(terms, 14, y);
    }

    doc.save(`${docType}_${docId}_${client.name || "client"}.pdf`);
  };

  const shareWhatsApp = () => {
    const text = encodeURIComponent(
      `${profile.company} ${docType} ${docId}%0A` +
      `Client: ${client.name}%0A` +
      `Total: ${currency(total)}%0A` +
      (paymentLink ? `Pay online: ${paymentLink}%0A` : "") +
      `Thank you.`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  return (
    <div className="container">
      <div className="grid grid-3">
        <div className="card">
          <h2 className="h2">Company Profile</h2>
          <input className="input" placeholder="Company name" value={profile.company} onChange={(e)=>setProfile({...profile, company:e.target.value})} />
          <input className="input" placeholder="Address" value={profile.address} onChange={(e)=>setProfile({...profile, address:e.target.value})} />
          <input className="input" placeholder="Email" value={profile.email} onChange={(e)=>setProfile({...profile, email:e.target.value})} />
          <input className="input" placeholder="Phone" value={profile.phone} onChange={(e)=>setProfile({...profile, phone:e.target.value})} />
          <div className="row">
            <input className="input" style={{flex:1}} type="number" placeholder="Hourly rate (£)" value={profile.hourlyRate} onChange={(e)=>setProfile({...profile, hourlyRate:Number(e.target.value)})} />
            <input className="input" style={{flex:1}} type="number" placeholder="VAT %" value={profile.vatRate} onChange={(e)=>setProfile({...profile, vatRate:Number(e.target.value)})} />
          </div>
          <div className="row">
            <input className="input" style={{flex:1}} type="number" placeholder="Materials markup %" value={profile.materialsMarkup} onChange={(e)=>setProfile({...profile, materialsMarkup:Number(e.target.value)})} />
          </div>
          <textarea className="textarea" rows={4} placeholder="Terms (appear on PDF)"
            value={profile.terms} onChange={(e)=>setProfile({...profile, terms:e.target.value})} />
          <h2 className="h2">Quick add items</h2>
          <div className="row">
            {PRESETS.map((p, i) => (
              <button key={i} onClick={()=>addPreset(p)} className="btn btn-secondary">{p.description} — {currency(p.price)}</button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="row" style={{justifyContent:'space-between', alignItems:'center'}}>
            <h1 className="h1">⚡ {profile.company}</h1>
            <div className="row">
              <button onClick={()=>setDocType("Quote")} className={`btn ${docType==="Quote"?"btn-primary":"btn-secondary"}`}>Quote</button>
              <button onClick={()=>setDocType("Invoice")} className={`btn ${docType==="Invoice"?"btn-primary":"btn-secondary"}`}>Invoice</button>
            </div>
          </div>

          <div className="grid" style={{gridTemplateColumns:'1fr 1fr'}}>
            <div>
              <div className="small">Client</div>
              <input className="input" placeholder="Name" value={client.name} onChange={(e)=>setClient({...client, name:e.target.value})} />
              <input className="input" placeholder="Address" value={client.address} onChange={(e)=>setClient({...client, address:e.target.value})} />
              <input className="input" placeholder="Email" value={client.email} onChange={(e)=>setClient({...client, email:e.target.value})} />
              <input className="input" placeholder="Phone" value={client.phone} onChange={(e)=>setClient({...client, phone:e.target.value})} />
            </div>
            <div>
              <div className="small">Job details</div>
              <input className="input" placeholder="Site address (optional)" value={job.siteAddress}
                onChange={(e)=>setJob({...job, siteAddress:e.target.value})} />
              <textarea className="textarea" rows={3} placeholder="Notes (scope, materials, access)"
                value={job.notes} onChange={(e)=>setJob({...job, notes:e.target.value})} />
              <div className="row">
                <input className="input" style={{flex:1}} placeholder="Payment link (Stripe/Revolut)"
                  value={paymentLink} onChange={(e)=>setPaymentLink(e.target.value)} />
                <select className="select" style={{flex:1}} value={status} onChange={(e)=>setStatus(e.target.value)}>
                  <option>Draft</option><option>Sent</option><option>Accepted</option><option>Paid</option>
                </select>
              </div>
              <div className="small">Doc ID: <span className="mono">{docId}</span> • Status: {status}</div>
            </div>
          </div>

          <div style={{marginTop:12}}>
            <h2 className="h2">Line items</h2>
            <div className="row">
              <input className="input" style={{flex:2}} placeholder="Description" value={item.description} onChange={(e)=>setItem({...item, description:e.target.value})} />
              <input className="input" style={{width:90}} type="number" placeholder="Qty" value={item.qty} onChange={(e)=>setItem({...item, qty:Number(e.target.value)})} />
              <input className="input" style={{width:140}} type="number" placeholder="Price (£)" value={item.price} onChange={(e)=>setItem({...item, price:Number(e.target.value)})} />
              <select className="select" style={{width:140}} value={item.type} onChange={(e)=>setItem({...item, type:e.target.value})}>
                <option value="general">General</option>
                <option value="materials">Materials (apply markup)</option>
                <option value="labour">Labour</option>
              </select>
              <button onClick={addItem} className="btn btn-success">Add</button>
            </div>
            <ul className="list">
              {items.map((i, idx) => (
                <li key={idx}>
                  <div>
                    <div><strong>{i.description}</strong></div>
                    <div className="small">{i.qty} × {currency(i.price)}</div>
                  </div>
                  <div className="row" style={{alignItems:'center'}}>
                    <div><strong>{currency(i.qty * i.price)}</strong></div>
                    <button className="btn btn-secondary" onClick={()=>removeItem(idx)}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="grid" style={{gridTemplateColumns:'1fr 1fr', marginTop:12}}>
              <div className="total">
                <div className="row" style={{justifyContent:'space-between'}}><span>Subtotal</span><span>{currency(subtotal)}</span></div>
                <div className="row" style={{justifyContent:'space-between'}}>
                  <label className="row" style={{alignItems:'center'}}>
                    Discount %
                    <input className="input" style={{width:80, marginLeft:8}} type="number" value={discountPct} onChange={(e)=>setDiscountPct(Number(e.target.value))} />
                  </label>
                  <span>-{currency(discount)}</span>
                </div>
                <div className="row" style={{justifyContent:'space-between'}}><span>VAT ({profile.vatRate}%)</span><span>{currency(vat)}</span></div>
                <div className="row" style={{justifyContent:'space-between', fontWeight:800}}><span>Total</span><span>{currency(total)}</span></div>
              </div>
              <div className="grid">
                <button onClick={generatePDF} className="btn btn-primary">Generate {docType} PDF</button>
                <button onClick={shareWhatsApp} className="btn btn-success">Share via WhatsApp</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
