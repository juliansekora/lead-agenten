// Zeichnet den Brief wie mit der Hand geschrieben: Anschrift, Datum und Text kommen über die fertige Vorlage.
// Alle Maße in Millimetern. Die Buchstabenformen (handschrift.json) stammen aus der Schrift Caveat,
// Copyright 2014 The Caveat Project Authors, SIL Open Font License 1.1, https://openfontlicense.org
window.Brief = (() => {
  const BLAU = ["#1c3283","#203789","#1a2e78","#243b90"], PT = 72/25.4;
  let G = null, lade = null;
  const laden = () => lade ??= fetch("handschrift.json?v=1").then(r => { if(!r.ok) throw 0; return r.json(); }).then(j => { G = j; }).catch(() => { lade = null; throw new Error("Die Handschrift lädt gerade nicht"); });

  // Zufall mit festem Startwert: Vorschau und Druck sehen dadurch gleich aus
  function zufall(text){
    let a = 2166136261; for(const c of text) a = Math.imul(a ^ c.codePointAt(0), 16777619);
    const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a>>>15, 1|a); t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14)>>>0)/4294967296; };
    const R = { uni:(x,y) => x+(y-x)*r(), wahl:L => L[Math.floor(r()*L.length)] };
    R.gauss = (m,s) => m + s*Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());
    return R;
  }
  function rauschen(R, wellen, n=3){   // weiche Zufallsbewegung
    const t = Array.from({length:n}, () => [R.gauss(0,1)/Math.sqrt(n), R.uni(.6,1.5)/wellen, R.uni(.6,1.5)/wellen*R.wahl([-1,1]), R.uni(0,6.28)]);
    return (x,y=0) => { let s = 0; for(const [a,fx,fy,p] of t) s += a*Math.sin(2*Math.PI*(x*fx+y*fy)+p); return s; };
  }
  const breite = (t, mm) => { let s = 0; for(const c of t) s += (G[c]||G["?"])[0][0]*(c===" "?1.4:1.06); return s*mm/1000; };
  const N = { M:1, L:1, Q:2, Z:0 };

  function stift(R, aus){
    const letzte = {};
    function glyph(c){ let v = G[c]||G["?"]; if(v.length>1 && letzte[c]) v = v.filter(x=>x!==letzte[c]); return letzte[c] = R.wahl(v); }
    function zeile(t, x, y, mm){
      const k = mm/1000, x0 = x, steig = R.gauss(-.006,.007), welle = rauschen(R,55), groesse = rauschen(R,38), neig = rauschen(R,47);
      for(const wort of t.split(" ")){
        const w = /\d/.test(wort) ? .45 : 1, ws = 1+R.gauss(0,.035)*w, wy = R.gauss(0,16)*w, wn = R.gauss(0,.035)*w;
        for(const c of wort){
          const [adv, ops, p] = glyph(c), gross = /[\p{Lu}\d]/u.test(c);
          const sx = ws*(1+R.gauss(.02,.075)*w), sy = ws*(1+R.gauss(0,gross?.05:.085)*w)*(1+.05*w*groesse(x-x0));
          const a = R.gauss(0,2.9)*w*Math.PI/180, sl = -.05+wn+R.gauss(0,.055)*w+.05*w*neig(x-x0), by = wy+R.gauss(0,15)*w;
          const nx = rauschen(R,560), ny = rauschen(R,560), fx = rauschen(R,120,2), fy = rauschen(R,120,2), cx = adv/2, ca = Math.cos(a), sa = Math.sin(a), basis = y+steig*(x-x0)+.32*w*welle(x-x0);
          let d = "", i = 0;
          for(const o of ops){ d += o; for(let n=0; n<N[o]; n++, i+=2){
            const ax = p[i], ay = p[i+1], bx = ax+10*w*nx(ax,ay)+w*fx(ax,ay), b2 = ay+13*w*ny(ax,ay)+w*fy(ax,ay), px = (bx-cx)*sx+b2*sl, py = b2*sy;
            d += `${n?" ":""}${(x+(px*ca-py*sa+cx*sx)*k).toFixed(2)} ${(basis-(px*sa+py*ca+by)*k).toFixed(2)}`; } }
          (aus[R.wahl(BLAU)] ??= []).push(d);
          x += (adv*sx+R.gauss(6,15)*w)*k;
        }
        x += R.uni(255,370)*k;
      }
    }
    return zeile;
  }
  function umbruch(t, mm, max){ const z = []; for(const w of t.split(/\s+/).filter(Boolean)){ const l = z.length-1; if(l>=0 && breite(z[l]+" "+w, mm)<=max(l)) z[l] += " "+w; else z.push(w); } return z; }
  const datum = tag => "Harrislee, "+new Date(tag+"T12:00").toLocaleDateString("de-DE",{day:"numeric",month:"long",year:"numeric"});

  // Passt der Text nicht, wird die Schrift in kleinen Schritten etwas kleiner
  const platz = y => y>165 ? 134 : 152;   // rechts steht ab hier das Videobild
  const GROESSEN = [[6.7,7.8,4],[6.4,7.4,3.6],[6.1,7,3.2],[5.8,6.6,2.8]];
  function satz(b, code, tag){
    const R = zufall(code+b.adr+b.gruss+b.text), aus = {}, zeile = stift(R, aus), fehler = [];
    const adr = b.adr.split("\n").map(z=>z.trim()).filter(Boolean), n = adr.length;
    // Anschrift bleibt im Fenster eines Umschlags DIN lang: 25 bis 98 mm von links, 52 bis 87 mm von oben
    const gr = Math.min(n>5 ? 5.4 : 6.5, 6.5*71/Math.max(1,...adr.map(z=>breite(z,6.5)))), ab = n>5 ? 5.7 : n>4 ? 6.7 : 7.5;
    if(n<3) fehler.push(["adr","Bitte Firma, Straße und Ort angeben"]); else if(n>6) fehler.push(["adr","Höchstens 6 Zeilen, sonst passt es nicht ins Fenster"]); else if(gr<4.4) fehler.push(["adr","Eine Zeile ist zu lang. Teile sie in zwei Zeilen auf."]);
    adr.slice(0,6).forEach((z,i) => zeile(z, 25+R.uni(0,1), (n>4?58.2:58.8)+i*ab+R.uni(-.15,.15), gr));
    const dt = datum(tag); zeile(dt, 193-breite(dt,6.1), 81, 6.1);
    if(!b.gruss.trim()) fehler.push(["gruss","Die Anrede fehlt"]); else if(breite(b.gruss,6.7)>165) fehler.push(["gruss","Die Anrede ist zu lang"]);
    zeile(b.gruss.trim(), 25.5, 106, 6.7);
    const abs = b.text.trim().split(/\n\s*\n/).map(a=>a.split("\n").map(z=>z.trim()).filter(Boolean)).filter(a=>a.length);
    if(!abs.length) fehler.push(["text","Der Text fehlt"]);
    let g, Z, hoehe; for(g of GROESSEN){ hoehe = 117-g[2]; Z = abs.map(a=>{ hoehe += g[2]; return a.flatMap(z=>{ const ab = hoehe, u = umbruch(z,g[0],i=>platz(ab+i*g[1])); hoehe += u.length*g[1]; return u; }); }); if(hoehe<=204) break; }
    if(hoehe>204) fehler.push(["text","Der Text ist zu lang für eine Seite. Kürze ihn etwas."]);
    let y = 117; for(const a of Z){ for(const z of a){ if(y<250) zeile(z, 25+R.uni(-.5,1.5), y, g[0]*R.uni(.98,1.025)); y += g[1]*R.uni(.97,1.03); } y += g[2]; }
    for(const k of ["adr","gruss","text"]){ const f = [...new Set([...b[k]].filter(c=>!G[c] && !/\s/.test(c)))]; if(f.length) fehler.push([k,`Das kann die Handschrift nicht: ${f.join(" ")}`]); }
    return { farben:Object.entries(aus).map(([f,d])=>[f,d.join("")]), fehler };
  }
  // QR-Code: aus Strichen „h7“ werden gefüllte Kästchen, 23 mm breit
  function qrPfad(d){
    let x = 0, y = 0, o = ""; const m = 23/29;
    for(const [,b,r] of d.matchAll(/([Mmh])([^Mmh]+)/g)){ const z = r.trim().split(/[\s,]+/).map(Number);
      if(b==="M"){ x = z[0]; y = z[1]; } else if(b==="m"){ x += z[0]; y += z[1]; } else { const a = 25+x*m, t = 254+(y-.5)*m; o += `M${a.toFixed(3)} ${t.toFixed(3)}L${(a+z[0]*m).toFixed(3)} ${t.toFixed(3)}L${(a+z[0]*m).toFixed(3)} ${(t+m).toFixed(3)}L${a.toFixed(3)} ${(t+m).toFixed(3)}Z`; x += z[0]; } }
    return o;
  }
  const alles = (b, code, tag) => { const s = satz(b, code, tag); return { farben:[...s.farben, ["#000000", qrPfad(b.qr)]], fehler:s.fehler }; };
  function svg(b, code, tag){ const s = alles(b, code, tag); return { bild:`<svg viewBox="0 0 210 297" aria-hidden="true">${s.farben.map(([f,d])=>`<path fill="${f}" d="${d}"/>`).join("")}</svg>`, fehler:s.fehler }; }

  // Alle Briefe in eine PDF. Jede Vorlage steckt nur einmal darin, deshalb bleibt die Datei klein.
  async function pdf(vorlagen, L, tag, weiter){
    const P = window.PDFLib, aus = await P.PDFDocument.create(), V = {}; let i = 0;
    for(const [m,d] of Object.entries(vorlagen)) [V[m]] = await aus.embedPdf(d);
    aus.setTitle(L.length===1 ? "Brief "+L[0].name : `Briefe ${tag}`);
    for(const l of L){
      const s = alles(l.brief_daten, l.landing_code, tag); if(s.fehler.length) throw new Error(`${l.name}: ${s.fehler[0][1]}`);
      const p = aus.addPage([595.28,841.89]); p.drawPage(V[l.brief_daten.motiv||"film"],{x:0,y:0,width:595.28,height:841.89});
      for(const [f,d] of s.farben) p.drawSvgPath(d,{x:0,y:841.89,scale:PT,color:P.rgb(...[1,3,5].map(j=>parseInt(f.slice(j,j+2),16)/255)),borderWidth:0});
      weiter?.(++i); if(i%5===0) await new Promise(r=>setTimeout(r));
    }
    return new Blob([await aus.save()],{type:"application/pdf"});
  }
  return { laden, svg, pdf };
})();
