/* Optional Google sign-in: keeps the answers, notes, highlights and flags of the bank in the student's own account.
   Same Firebase project and same account as the study site (obgyn-guide/learn). The web config is public by design; the database rules let each account reach only its own data.
   Cloud: users/{uid}/bank/v1 {s: state as text, n: number of the save, u: time}. The state keeps its own shape (obgyn-bank-v1); obgb-cloud holds the last copy both sides agreed on, so changes AND deletions of two devices can be joined. */
(function(){'use strict';
const FB={apiKey:'AIzaSyCqIIGQLwMe50xNCxt5YaoRNwuE5hZz14c',authDomain:'obgyn-study.firebaseapp.com',projectId:'obgyn-study',storageBucket:'obgyn-study.firebasestorage.app',messagingSenderId:'492267534275',appId:'1:492267534275:web:58b8e464d95ad4b77e2f76'};
const CK='obgb-cloud',IN='obg-learn-in',WAIT=60000;
const j=JSON.stringify,has=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k),obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
/* ---- joining: b = last agreed copy, m = this device, r = the account ---- */
function keys(b,m,r,pick){const o={};for(const k of new Set([...Object.keys(m),...Object.keys(r)])){const v=pick(k,has(b,k)?b[k]:undefined,has(m,k)?m[k]:undefined,has(r,k)?r[k]:undefined);if(v!==undefined)o[k]=v;}return o;}
const three=both=>(k,b,m,r)=>{const B=j(b),M=j(m),R=j(r);if(M===R)return m;if(M===B)return r;if(R===B)return m;if(m===undefined)return r;if(r===undefined)return m;return both(m,r,k);};
const newer=(m,r)=>((r&&r[1])||0)>((m&&m[1])||0)?r:m,mine=m=>m;
const notes=(m,r)=>m.includes(r)?m:r.includes(m)?r:m+'\n\n'+r;
const marks=(m,r)=>{const o=m.slice();for(const h of r)if(!o.some(x=>x.f===h.f&&x.s<h.e&&x.e>h.s))o.push(h);return o;};
function join(b,m,r){b=obj(b);const o={...m,v:1};
  o.last=keys(obj(b.last),obj(m.last),obj(r.last),three(newer));
  const A=obj(b.a),Ma=obj(m.a),Ra=obj(r.a);o.a={};
  for(const c of new Set([...Object.keys(Ma),...Object.keys(Ra)])){const x=keys(obj(A[c]),obj(Ma[c]),obj(Ra[c]),three((p,q,id)=>newer(obj(m.last)[id],obj(r.last)[id])===obj(r.last)[id]&&has(obj(r.last),id)?q:p));if(Object.keys(x).length||has(Ma,c)&&has(Ra,c))o.a[c]=x;}
  o.nt=keys(obj(b.nt),obj(m.nt),obj(r.nt),three(notes));o.hl=keys(obj(b.hl),obj(m.hl),obj(r.hl),three(marks));
  o.fl=keys(obj(b.fl),obj(m.fl),obj(r.fl),three(mine));o.sk=keys(obj(b.sk),obj(m.sk),obj(r.sk),three(mine));
  o.rs=keys(obj(b.rs),obj(m.rs),obj(r.rs),three((p,q)=>Math.max(p,q)));
  for(const k of['snap','xp','fsel'])o[k]=keys(obj(b[k]),obj(m[k]),obj(r[k]),three(mine));
  for(const k of new Set([...Object.keys(m),...Object.keys(r)]))if(!['v','last','a','nt','hl','fl','sk','rs','snap','xp','fsel'].includes(k)){const v=three(mine)(k,b[k],m[k],r[k]);if(v===undefined)delete o[k];else o[k]=v;}
  return o;}
const flat=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(flat):Object.keys(x).sort().reduce((o,k)=>{const v=flat(x[k]);if(!(v&&typeof v==='object'&&!Array.isArray(v)&&!Object.keys(v).length))o[k]=v;return o;},{})):x;
const same=(a,b)=>j(flat(a))===j(flat(b));
if(typeof module!=='undefined'){module.exports={join,same};return;}
const parse=t=>{try{const x=JSON.parse(t);return x&&x.v===1?x:null;}catch(e){return null;}},LG=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
let auth,db,user=null,un=null,tm=null,busy=false,ready=null,msg='';
const js=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.appendChild(s);});
const boot=()=>ready=ready||(async()=>{const b='https://www.gstatic.com/firebasejs/10.12.2/firebase-';await js(b+'app-compat.js');await Promise.all([js(b+'auth-compat.js'),js(b+'firestore-compat.js')]);firebase.initializeApp(FB);auth=firebase.auth();db=firebase.firestore();auth.onAuthStateChanged(state);})().catch(e=>{ready=null;throw e;});
const doc=()=>db.collection('users').doc(user.uid).collection('bank').doc('v1');
const kept=()=>{try{const x=JSON.parse(LG(CK)||'{}');return x.uid===user.uid?x:{};}catch(e){return{};}},base=()=>kept().s||{},agree=(s,n)=>{try{localStorage.setItem(CK,j({uid:user.uid,s,n}));}catch(e){}};
/* take a joined state without changing the list that is open on the screen */
function take(b,r){const m=QB.S,o=join(b,m,r),v=QB.view();if(v.name==='quiz'&&has(obj(m.snap),v.c))o.snap[v.c]=m.snap[v.c];if(!same(o,m)){QB.take(o);return true;}return false;}
const copy=x=>JSON.parse(j(x));
async function push(){clearTimeout(tm);tm=null;if(!user)return;if(busy){later(3000);return;}busy=true;const me=user;try{
  if(!same(QB.S,base())){let sent,n;await db.runTransaction(async t=>{const d=doc(),s=await t.get(d),r=s.exists&&parse(s.data().s);sent=r?join(base(),copy(QB.S),r):copy(QB.S);n=(s.exists&&s.data().n||0)+1;t.set(d,{s:j(sent),n,u:Date.now()});});
   if(me===user){const b=base();take(b,sent);agree(sent,n);}}
  if(me===user){msg='Saved to your account at '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+'.';show();}}
 catch(e){msg='Could not reach your account just now. Everything is safe on this device and will be sent later.';show();if(me===user)later(WAIT);}busy=false;}
const later=ms=>{if(!tm)tm=setTimeout(push,ms);};
addEventListener('obgb-save',()=>{if(user)later(WAIT);});addEventListener('online',()=>user&&push());
document.addEventListener('visibilitychange',()=>{if(!user)return;if(document.hidden){if(tm)push();}});addEventListener('pagehide',()=>{if(user&&tm)push();});
function got(s){if(!user||!s.exists||s.metadata.hasPendingWrites)return;if(busy){setTimeout(()=>got(s),1200);return;}const r=parse(s.data().s),n=s.data().n||0,k=kept();if(!r||k.s&&n<=(k.n||0))return;/* an older save that arrives late must not undo a newer one */take(k.s||{},r);agree(r,n);if(!same(QB.S,r))later(WAIT);}
function state(u){const first=u&&!user;user=u;if(un){un();un=null;}if(!u){clearTimeout(tm);tm=null;}
 try{u?localStorage.setItem(IN,'1'):localStorage.removeItem(IN);}catch(e){}
 if(first){const me=u;push().then(()=>{if(user===me&&!un)un=doc().onSnapshot(got,()=>{});});}label();show();}
const name=()=>(user.displayName||user.email||'Account').split(' ')[0].slice(0,12);
function label(){document.querySelectorAll('[data-acct]').forEach(b=>{b.textContent=user?(b.id==='acct'?name():'Your account'):(b.id==='acct'?'Sign in':'Sign in with Google');b.classList.toggle('in',!!user);});const w=document.getElementById('acctmsg');if(w)w.textContent=user?'Signed in as '+(user.email||name())+'. Your answers are saved in your account.':'';}
const inapp=/FBAN|FBAV|Instagram|WhatsApp|Telegram|Line\/|; wv\)/i.test(navigator.userAgent),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function show(){const m=document.getElementById('am');if(!m)return;const x=m.querySelector('.box');
 x.innerHTML=user?`<h3>Your account</h3><p>Signed in as ${esc(user.email||name())}</p><p class="why">${esc(msg||'Your answers, notes, highlights and flags are kept in your account.')}</p><div class="row"><button class="btn small" data-o>Sign out</button><button class="go" data-c>Close</button></div>`
 :`<h3>Keep your progress on every device</h3><p>Sign in with Google and your answers, notes, highlights and flags follow you to your phone, tablet and laptop. What you already solved on this device is added to your account.</p><p class="why">It is the same account as the OB/GYN Study site. Without an account everything stays on this device only.</p>${inapp?'<p><b>Google does not allow sign-in inside WhatsApp or Telegram. Open this page in Chrome or Safari first.</b></p>':''}<p id="ae" class="msg bad" role="alert"></p><div class="row"><button class="go" data-g>Continue with Google</button><button class="btn small" data-c>Not now</button></div>`;
 const q=s=>x.querySelector(s),err=t=>{const e=document.getElementById('ae');if(e)e.textContent=t;};q('[data-c]').onclick=()=>m.remove();
 if(user)q('[data-o]').onclick=async e=>{e.target.disabled=true;if(!same(QB.S,base()))await push();await auth.signOut();m.remove();QB.toast('Signed out. Your progress is still on this device.');};
 else{boot().catch(()=>err('Sign-in could not load. Check your connection.'));q('[data-g]').onclick=()=>{if(!auth){err('One moment, still loading. Try again.');return;}const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});auth.signInWithPopup(p).then(()=>{m.remove();QB.toast('Signed in. Your progress is saved in your account.');}).catch(e=>err({'auth/popup-closed-by-user':'The Google window was closed.','auth/cancelled-popup-request':'The Google window was closed.','auth/popup-blocked':'The browser blocked the Google window. Allow pop-ups for this site, then try again.','auth/network-request-failed':'No connection.'}[e.code]||'Sign-in did not work. Try again in Chrome or Safari.'));};}}
document.addEventListener('click',e=>{if(!e.target.closest('[data-acct]'))return;document.getElementById('am')?.remove();const m=document.createElement('div');m.className='dlg';m.id='am';m.innerHTML='<div class="box" role="dialog" aria-modal="true" aria-label="Account"></div>';m.addEventListener('click',x=>{if(x.target===m)m.remove();});document.body.appendChild(m);show();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('am')?.remove();});
/* the home page is drawn again and again: keep the button's words right */
new MutationObserver(label).observe(document.getElementById('app'),{childList:true});label();
/* signed in on the study site, in this browser: the bank follows */
if(LG(IN))boot().catch(()=>{});addEventListener('storage',e=>{if(e.key===IN&&e.newValue)boot().catch(()=>{});});
window.QBcloud={push,get user(){return user;}};
})();
