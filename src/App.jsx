import { useState, useMemo } from 'react';

const uid = () => Math.random().toString(36).slice(2,8);
const fmt = (n) => n.toFixed(2);
const CURRENCIES = ['$','£','€','₦','¥','₹','kr'];
const AVATARS = ['🧑','👩','👨','🧒','👧','👦','🧔'];

function settle(balances) {
  const debtors = Object.entries(balances).filter(([,v])=>v<-0.01).map(([n,a])=>({name:n,amt:a})).sort((a,b)=>a.amt-b.amt);
  const creditors = Object.entries(balances).filter(([,v])=>v>0.01).map(([n,a])=>({name:n,amt:a})).sort((a,b)=>b.amt-a.amt);
  const txns=[]; let i=0,j=0;
  while(i<debtors.length&&j<creditors.length){
    const amount=Math.min(-debtors[i].amt,creditors[j].amt);
    txns.push({from:debtors[i].name,to:creditors[j].name,amount});
    debtors[i].amt+=amount; creditors[j].amt-=amount;
    if(Math.abs(debtors[i].amt)<0.01)i++;
    if(Math.abs(creditors[j].amt)<0.01)j++;
  }
  return txns;
}

export default function BillSplitter() {
  const [currency,setCurrency]=useState('$');
  const [people,setPeople]=useState([
    {id:uid(),name:'Alex',avatar:'🧑'},
    {id:uid(),name:'Sam',avatar:'👩'},
    {id:uid(),name:'Jordan',avatar:'👨'},
  ]);
  const [items,setItems]=useState([
    {id:uid(),name:'Pasta',price:'24.00',assignees:[]},
    {id:uid(),name:'Pizza',price:'18.50',assignees:[]},
    {id:uid(),name:'Drinks',price:'32.00',assignees:[]},
  ]);
  const [tipPct,setTipPct]=useState(15);
  const [customTip,setCustomTip]=useState('');
  const [taxPct,setTaxPct]=useState(0);
  const [newPerson,setNewPerson]=useState('');
  const [newItem,setNewItem]=useState({name:'',price:''});
  const [payer,setPayer]=useState(null);
  const [copied,setCopied]=useState(false);
  const [tab,setTab]=useState('items');

  const subtotal=useMemo(()=>items.reduce((s,i)=>s+(parseFloat(i.price)||0),0),[items]);
  const effectiveTip=customTip!==''?parseFloat(customTip)||0:tipPct;
  const tipAmount=subtotal*(effectiveTip/100);
  const taxAmount=subtotal*(taxPct/100);
  const total=subtotal+tipAmount+taxAmount;
  const perPerson=people.length>0?total/people.length:0;

  const breakdown=useMemo(()=>{
    const r={};
    people.forEach(p=>{r[p.id]={name:p.name,avatar:p.avatar,items:[],subtotal:0,tip:0,tax:0,total:0};});
    items.forEach(item=>{
      const price=parseFloat(item.price)||0;
      const splits=item.assignees.length>0?item.assignees:people.map(p=>p.id);
      const share=price/splits.length;
      splits.forEach(pid=>{if(r[pid]){r[pid].items.push({name:item.name,share});r[pid].subtotal+=share;}});
    });
    const totalSub=Object.values(r).reduce((s,p)=>s+p.subtotal,0);
    Object.values(r).forEach(p=>{
      const ratio=totalSub>0?p.subtotal/totalSub:1/people.length;
      p.tip=tipAmount*ratio; p.tax=taxAmount*ratio; p.total=p.subtotal+p.tip+p.tax;
    });
    return r;
  },[items,people,tipAmount,taxAmount]);

  const settlements=useMemo(()=>{
    if(!payer)return[];
    const b={};
    people.forEach(p=>{b[p.name]=p.id===payer?total-(breakdown[p.id]?.total||0):-(breakdown[p.id]?.total||0);});
    return settle(b);
  },[payer,people,breakdown,total]);

  const addPerson=()=>{if(!newPerson.trim())return;setPeople(p=>[...p,{id:uid(),name:newPerson.trim(),avatar:AVATARS[people.length%AVATARS.length]}]);setNewPerson('');};
  const removePerson=(id)=>{setPeople(p=>p.filter(pp=>pp.id!==id));setItems(items=>items.map(i=>({...i,assignees:i.assignees.filter(a=>a!==id)})));if(payer===id)setPayer(null);};
  const addItem=()=>{if(!newItem.name.trim()||!newItem.price)return;setItems(i=>[...i,{id:uid(),name:newItem.name.trim(),price:newItem.price,assignees:[]}]);setNewItem({name:'',price:''});};
  const removeItem=(id)=>setItems(i=>i.filter(ii=>ii.id!==id));
  const updateItem=(id,field,val)=>setItems(i=>i.map(ii=>ii.id===id?{...ii,[field]:val}:ii));
  const toggleAssignee=(itemId,personId)=>{setItems(items=>items.map(item=>{if(item.id!==itemId)return item;const has=item.assignees.includes(personId);return{...item,assignees:has?item.assignees.filter(a=>a!==personId):[...item.assignees,personId]};}));};
  const copySummary=()=>{
    const ls=['Bill Split Summary'];
    ls.push('Subtotal: '+currency+fmt(subtotal),'Tip ('+effectiveTip+'%): '+currency+fmt(tipAmount));
    if(taxAmount>0)ls.push('Tax ('+taxPct+'%): '+currency+fmt(taxAmount));
    ls.push('Total: '+currency+fmt(total),'','Each person owes:');
    Object.values(breakdown).forEach(p=>ls.push('  '+p.avatar+' '+p.name+': '+currency+fmt(p.total)));
    if(settlements.length>0){ls.push('','Settlements:');settlements.forEach(s=>ls.push('  '+s.from+' pays '+s.to+': '+currency+fmt(s.amount)));}
    navigator.clipboard.writeText(ls.join('\n'));
    setCopied(true);setTimeout(()=>setCopied(false),2000);
  };
  const inp={padding:'8px 12px',borderRadius:10,border:'1.5px solid #fde8c8',background:'#fffbf5',color:'#1c0a00',fontSize:13,outline:'none',fontFamily:'inherit'};
  const or='#f97316';
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&family=Playfair+Display:wght@700;800&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        body{margin:0;background:#fffbf5}
        button,input,select{font-family:inherit;cursor:pointer}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-thumb{background:#fde8c8;border-radius:2px}
        input::placeholder{color:#fcd9a8}
        select option{background:#fff7ed;color:#1c0a00}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        .fade-up{animation:fadeUp 0.25s ease forwards}
      `}</style>
      <div style={{minHeight:'100vh',background:'#fffbf5',fontFamily:"'Nunito',sans-serif",paddingBottom:60}}>
        <nav style={{background:'#fff',borderBottom:'1.5px solid #fde8c8',padding:'0 28px',height:56,display:'flex',alignItems:'center',justifyContent:'space-between',position:'sticky',top:0,zIndex:100}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            <div style={{width:32,height:32,borderRadius:10,background:'linear-gradient(135deg,#c2410c,#f97316)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:17}}>🍽️</div>
            <div>
              <div style={{fontSize:16,fontWeight:900,color:'#1c0a00',letterSpacing:'-0.5px',fontFamily:"'Playfair Display',serif"}}>SplitEase</div>
              <div style={{fontSize:9,color:or,letterSpacing:'2.5px',textTransform:'uppercase',marginTop:-2}}>Bill Splitter</div>
            </div>
            <span style={{fontSize:10,color:or,background:'#f9731612',border:'1px solid #f9731625',padding:'2px 8px',borderRadius:20,fontWeight:700}}>DAY 22</span>
          </div>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <select value={currency} onChange={e=>setCurrency(e.target.value)} style={{...inp,padding:'5px 10px',fontWeight:800,fontSize:14,color:or,background:'#fff7ed',borderColor:'#fed7aa'}}>
              {CURRENCIES.map(c=><option key={c} value={c}>{c}</option>)}
            </select>
            <button onClick={copySummary} style={{padding:'6px 16px',borderRadius:10,border:'none',background:copied?'#16a34a':or,color:'#fff',fontSize:12,fontWeight:800,transition:'all 0.2s'}}>{copied?'✓ Copied!':'↗ Share'}</button>
          </div>
        </nav>

        <div style={{background:'linear-gradient(135deg,#c2410c,#f97316)',padding:'16px 28px',display:'flex',alignItems:'center',justifyContent:'space-around',flexWrap:'wrap',gap:12}}>
          {[{l:'Subtotal',v:fmt(subtotal)},{l:'Tip '+effectiveTip+'%',v:fmt(tipAmount)},{l:'Tax '+taxPct+'%',v:fmt(taxAmount)},{l:'Total',v:fmt(total),big:true},{l:'Per Person',v:fmt(perPerson),big:true}].map(({l,v,big})=>(
            <div key={l} style={{textAlign:'center'}}>
              <div style={{fontSize:big?22:17,fontWeight:900,color:'#fff',fontFamily:"'Playfair Display',serif"}}>{currency}{v}</div>
              <div style={{fontSize:10,color:'#fed7aa',fontWeight:700,letterSpacing:'1px',textTransform:'uppercase'}}>{l}</div>
            </div>
          ))}
        </div>

        <div style={{background:'#fff7ed',borderBottom:'1px solid #fde8c8',padding:'10px 28px',display:'flex',gap:16,alignItems:'center',flexWrap:'wrap'}}>
          <div style={{display:'flex',alignItems:'center',gap:6}}>
            <span style={{fontSize:11,fontWeight:800,color:'#92400e',textTransform:'uppercase',letterSpacing:'1px'}}>Tip:</span>
            {[0,10,15,18,20,25].map(t=>(
              <button key={t} onClick={()=>{setTipPct(t);setCustomTip('');}} style={{padding:'3px 9px',borderRadius:8,fontSize:12,fontWeight:700,border:'1.5px solid '+(tipPct===t&&customTip===''?or:'#fde8c8'),background:tipPct===t&&customTip===''?or:'#fff',color:tipPct===t&&customTip===''?'#fff':'#92400e',transition:'all 0.12s'}}>{t}%</button>
            ))}
            <input value={customTip} onChange={e=>setCustomTip(e.target.value)} placeholder="Custom%" style={{...inp,width:80,padding:'3px 8px',fontSize:12}} />
          </div>
          <div style={{display:'flex',alignItems:'center',gap:6}}>
            <span style={{fontSize:11,fontWeight:800,color:'#92400e',textTransform:'uppercase',letterSpacing:'1px'}}>Tax:</span>
            {[0,5,8,10].map(t=>(
              <button key={t} onClick={()=>setTaxPct(t)} style={{padding:'3px 9px',borderRadius:8,fontSize:12,fontWeight:700,border:'1.5px solid '+(taxPct===t?or:'#fde8c8'),background:taxPct===t?or:'#fff',color:taxPct===t?'#fff':'#92400e',transition:'all 0.12s'}}>{t}%</button>
            ))}
          </div>
        </div>

        <div style={{background:'#fff',borderBottom:'1.5px solid #fde8c8',padding:'0 28px',display:'flex'}}>
          {[['items','🧾 Items'],['people','👥 People'],['summary','💰 Summary']].map(([t,label])=>(
            <button key={t} onClick={()=>setTab(t)} style={{padding:'12px 20px',border:'none',background:'transparent',borderBottom:'2.5px solid '+(tab===t?or:'transparent'),color:tab===t?or:'#9ca3af',fontSize:13,fontWeight:800,cursor:'pointer',transition:'all 0.15s'}}>{label}</button>
          ))}
        </div>

        <div style={{maxWidth:900,margin:'0 auto',padding:'24px 24px 0'}}>

          {tab==='items'&&(
            <div className="fade-up">
              <div style={{background:'#fff',borderRadius:18,border:'1.5px solid #fde8c8',padding:'18px 20px',marginBottom:16,boxShadow:'0 2px 12px rgba(249,115,22,0.06)'}}>
                <div style={{fontSize:10,fontWeight:800,color:or,letterSpacing:'2px',textTransform:'uppercase',marginBottom:12}}>Add Item</div>
                <div style={{display:'flex',gap:8}}>
                  <input value={newItem.name} onChange={e=>setNewItem(i=>({...i,name:e.target.value}))} placeholder="Item name" onKeyDown={e=>e.key==='Enter'&&addItem()} style={{...inp,flex:2}} onFocus={e=>e.target.style.borderColor='#f9731650'} onBlur={e=>e.target.style.borderColor='#fde8c8'} />
                  <div style={{position:'relative',flex:1}}>
                    <span style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:or,fontWeight:800,fontSize:13}}>{currency}</span>
                    <input value={newItem.price} onChange={e=>setNewItem(i=>({...i,price:e.target.value}))} placeholder="0.00" type="number" min="0" onKeyDown={e=>e.key==='Enter'&&addItem()} style={{...inp,width:'100%',paddingLeft:24}} onFocus={e=>e.target.style.borderColor='#f9731650'} onBlur={e=>e.target.style.borderColor='#fde8c8'} />
                  </div>
                  <button onClick={addItem} style={{padding:'8px 18px',borderRadius:10,border:'none',background:or,color:'#fff',fontSize:13,fontWeight:800}}>+ Add</button>
                </div>
              </div>
              <div style={{display:'flex',flexDirection:'column',gap:10}}>
                {items.map((item,idx)=>(
                  <div key={item.id} className="fade-up" style={{animationDelay:idx*0.04+'s',background:'#fff',borderRadius:16,border:'1.5px solid #fde8c8',padding:'14px 18px'}}>
                    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                      <input value={item.name} onChange={e=>updateItem(item.id,'name',e.target.value)} style={{flex:1,fontWeight:700,fontSize:14,border:'none',background:'transparent',outline:'none',color:'#1c0a00',fontFamily:'inherit'}} />
                      <div style={{position:'relative'}}>
                        <span style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:or,fontWeight:800,fontSize:13}}>{currency}</span>
                        <input value={item.price} onChange={e=>updateItem(item.id,'price',e.target.value)} type="number" min="0" style={{...inp,width:90,paddingLeft:24,fontWeight:800,textAlign:'right'}} onFocus={e=>e.target.style.borderColor='#f9731650'} onBlur={e=>e.target.style.borderColor='#fde8c8'} />
                      </div>
                      <button onClick={()=>removeItem(item.id)} style={{width:28,height:28,borderRadius:8,border:'1px solid #fde8c8',background:'transparent',color:'#fcd9a8',cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',justifyContent:'center'}} onMouseEnter={e=>{e.currentTarget.style.color='#ef4444';e.currentTarget.style.borderColor='#fecaca';}} onMouseLeave={e=>{e.currentTarget.style.color='#fcd9a8';e.currentTarget.style.borderColor='#fde8c8';}}>✕</button>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                      <span style={{fontSize:10,color:'#d97706',fontWeight:700}}>Split between:</span>
                      {people.map(p=>{
                        const assigned=item.assignees.includes(p.id);
                        const isAll=item.assignees.length===0;
                        return(<button key={p.id} onClick={()=>toggleAssignee(item.id,p.id)} style={{padding:'3px 9px',borderRadius:20,fontSize:11,fontWeight:700,border:'1.5px solid '+(assigned?'#f9731650':'#fde8c8'),background:assigned?'#f9731615':isAll?'#fff7ed':'transparent',color:assigned?or:isAll?'#d97706':'#9ca3af',display:'flex',alignItems:'center',gap:4,transition:'all 0.12s'}}><span>{p.avatar}</span>{p.name}</button>);
                      })}
                      {item.assignees.length===0&&<span style={{fontSize:10,color:'#d97706',background:'#fef9c3',padding:'2px 7px',borderRadius:20,fontWeight:600}}>everyone equally</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab==='people'&&(
            <div className="fade-up">
              <div style={{background:'#fff',borderRadius:18,border:'1.5px solid #fde8c8',padding:'18px 20px',marginBottom:16}}>
                <div style={{fontSize:10,fontWeight:800,color:or,letterSpacing:'2px',textTransform:'uppercase',marginBottom:12}}>Add Person</div>
                <div style={{display:'flex',gap:8}}>
                  <input value={newPerson} onChange={e=>setNewPerson(e.target.value)} placeholder="Person's name" onKeyDown={e=>e.key==='Enter'&&addPerson()} style={{...inp,flex:1}} onFocus={e=>e.target.style.borderColor='#f9731650'} onBlur={e=>e.target.style.borderColor='#fde8c8'} />
                  <button onClick={addPerson} style={{padding:'8px 18px',borderRadius:10,border:'none',background:or,color:'#fff',fontSize:13,fontWeight:800}}>+ Add</button>
                </div>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:12}}>
                {people.map(p=>{
                  const share=breakdown[p.id];
                  return(
                    <div key={p.id} style={{background:'#fff',borderRadius:18,border:'1.5px solid '+(payer===p.id?'#f9731650':'#fde8c8'),padding:'18px',textAlign:'center',boxShadow:payer===p.id?'0 4px 16px rgba(249,115,22,0.12)':'0 2px 8px rgba(249,115,22,0.04)',transition:'all 0.2s'}}>
                      <div style={{fontSize:36,marginBottom:8}}>{p.avatar}</div>
                      <div style={{fontSize:15,fontWeight:800,color:'#1c0a00',marginBottom:4}}>{p.name}</div>
                      <div style={{fontSize:22,fontWeight:900,color:or,fontFamily:"'Playfair Display',serif",marginBottom:12}}>{currency}{fmt(share?.total||0)}</div>
                      {share?.items.length>0&&(
                        <div style={{fontSize:11,color:'#92400e',marginBottom:12,lineHeight:1.7}}>
                          {share.items.map((item,j)=><div key={j}>{item.name}: {currency}{fmt(item.share)}</div>)}
                          <div style={{borderTop:'1px dashed #fde8c8',marginTop:4,paddingTop:4,color:'#d97706'}}>+tip {currency}{fmt(share.tip)}{taxAmount>0?' +tax '+currency+fmt(share.tax):''}</div>
                        </div>
                      )}
                      <div style={{display:'flex',gap:6}}>
                        <button onClick={()=>setPayer(payer===p.id?null:p.id)} style={{flex:1,padding:'5px 8px',borderRadius:8,fontSize:11,fontWeight:700,border:'1.5px solid '+(payer===p.id?or:'#fde8c8'),background:payer===p.id?or:'transparent',color:payer===p.id?'#fff':'#d97706',transition:'all 0.15s'}}>{payer===p.id?'✓ Paid':'Paid bill'}</button>
                        <button onClick={()=>removePerson(p.id)} style={{width:30,height:30,borderRadius:8,border:'1px solid #fde8c8',background:'transparent',color:'#fcd9a8',cursor:'pointer',fontSize:13,display:'flex',alignItems:'center',justifyContent:'center'}} onMouseEnter={e=>{e.currentTarget.style.color='#ef4444';e.currentTarget.style.borderColor='#fecaca';}} onMouseLeave={e=>{e.currentTarget.style.color='#fcd9a8';e.currentTarget.style.borderColor='#fde8c8';}}>✕</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab==='summary'&&(
            <div className="fade-up" style={{display:'flex',flexDirection:'column',gap:14}}>
              <div style={{background:'#fff',borderRadius:18,border:'1.5px solid #fde8c8',overflow:'hidden'}}>
                <div style={{padding:'14px 20px',borderBottom:'1px solid #fde8c8',background:'#fff7ed'}}>
                  <div style={{fontSize:12,fontWeight:800,color:or,letterSpacing:'1px',textTransform:'uppercase'}}>Everyone Owes</div>
                </div>
                {Object.values(breakdown).map((p,i,arr)=>(
                  <div key={p.name} style={{padding:'14px 20px',borderBottom:i<arr.length-1?'1px solid #fef3c7':'none',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                    <div style={{display:'flex',alignItems:'center',gap:10}}>
                      <span style={{fontSize:24}}>{p.avatar}</span>
                      <div>
                        <div style={{fontSize:14,fontWeight:800,color:'#1c0a00'}}>{p.name}</div>
                        <div style={{fontSize:11,color:'#92400e'}}>food {currency}{fmt(p.subtotal)} + tip {currency}{fmt(p.tip)}{taxAmount>0?' + tax '+currency+fmt(p.tax):''}</div>
                      </div>
                    </div>
                    <div style={{fontSize:22,fontWeight:900,color:or,fontFamily:"'Playfair Display',serif"}}>{currency}{fmt(p.total)}</div>
                  </div>
                ))}
                <div style={{padding:'14px 20px',background:'#fff7ed',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{fontSize:14,fontWeight:800,color:'#92400e'}}>Total</span>
                  <span style={{fontSize:22,fontWeight:900,color:'#c2410c',fontFamily:"'Playfair Display',serif"}}>{currency}{fmt(total)}</span>
                </div>
              </div>
              {payer?(
                <div style={{background:'#fff',borderRadius:18,border:'1.5px solid #fde8c8',overflow:'hidden'}}>
                  <div style={{padding:'14px 20px',background:'#fff7ed',borderBottom:'1px solid #fde8c8'}}>
                    <div style={{fontSize:12,fontWeight:800,color:or,letterSpacing:'1px',textTransform:'uppercase'}}>Who Pays Who</div>
                    <div style={{fontSize:11,color:'#92400e',marginTop:3}}>{people.find(p=>p.id===payer)?.name} paid the bill</div>
                  </div>
                  {settlements.length>0?settlements.map((s,i)=>(
                    <div key={i} style={{padding:'14px 20px',borderBottom:i<settlements.length-1?'1px solid #fef3c7':'none',display:'flex',alignItems:'center',gap:12}}>
                      <span style={{fontSize:13,fontWeight:700,color:'#1c0a00'}}>{s.from}</span>
                      <div style={{flex:1,textAlign:'center',fontSize:18,color:or}}>→</div>
                      <span style={{fontSize:13,fontWeight:700,color:'#1c0a00'}}>{s.to}</span>
                      <span style={{fontSize:18,fontWeight:900,color:or,fontFamily:"'Playfair Display',serif",minWidth:80,textAlign:'right'}}>{currency}{fmt(s.amount)}</span>
                    </div>
                  )):(
                    <div style={{padding:'20px',textAlign:'center',color:'#d97706',fontSize:13}}>Everyone paid equally — no settlements needed!</div>
                  )}
                </div>
              ):(
                <div style={{background:'#fff7ed',borderRadius:16,border:'1.5px dashed #fde8c8',padding:'20px',textAlign:'center'}}>
                  <div style={{fontSize:13,color:'#d97706',fontWeight:600}}>Go to People tab and tap "Paid bill" to see who owes who</div>
                </div>
              )}
            </div>
          )}
        </div>
        <div style={{textAlign:'center',marginTop:50,fontSize:10,color:'#fde8c8',letterSpacing:'2px',textTransform:'uppercase'}}>SplitEase · Day 22 of 30 · #VibeCoding</div>
      </div>
    </>
  );
}