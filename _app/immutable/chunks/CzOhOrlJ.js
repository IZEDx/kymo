import{$ as e,A as t,C as n,G as r,H as i,I as a,K as o,L as s,M as c,N as l,O as u,Q as d,S as f,T as p,U as m,V as h,W as g,Y as _,at as v,b as y,ct as b,dt as x,et as S,g as C,h as w,i as T,nt as E,ot as D,rt as O,t as k,tt as A,u as j}from"./U60DfQYC.js";import{a as M,d as N,f as P,i as F,l as ee,n as I,r as L,t as te,u as ne}from"./CGwvFFA9.js";import{o as re,s as ie,t as ae}from"./eCeyo7zw.js";var oe=[`a`,`b`,`c`,`d`,`468`,`none`],se=1024,ce=16384,le=2.5,ue=1e3,de={minHz:20,maxHz:2e4,bands:128,weighting:`a`,tiltDbPerOctave:0,floorDb:-80,ceilingDb:-10,smoothing:.5,peakGravity:3.8,scaling:1};function fe(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function pe(e,t,n){return Math.min(n,Math.max(t,e))}function me(e){if(e===`discrete`)return`discrete`;if(typeof e==`number`&&Number.isFinite(e))return Math.round(pe(e,1,512));if(e&&typeof e==`object`&&e.mode===`octaves`){let t=fe(e.perOctave,12);return{mode:`octaves`,perOctave:pe(Math.round(t),1,48)}}return de.bands}function he(e={}){let t=pe(fe(e.minHz,de.minHz),1,22e3),n=Math.max(t+1,pe(fe(e.maxHz,de.maxHz),t+1,24e3)),r=pe(fe(e.floorDb,de.floorDb),-160,-20),i=Math.max(r+1,pe(fe(e.ceilingDb,de.ceilingDb),r+1,20)),a=oe.includes(e.weighting)?e.weighting:de.weighting,o=de.smoothing;if(typeof e.smoothing==`number`&&Number.isFinite(e.smoothing))o=pe(e.smoothing,0,.95);else if(e.smoothing&&typeof e.smoothing==`object`){let t=fe(e.smoothing.tauSeconds,0);o=t<=0?0:pe(1-Math.exp(-1/(60*t)),0,.95)}return{minHz:t,maxHz:n,bands:me(e.bands),weighting:a,tiltDbPerOctave:pe(fe(e.tiltDbPerOctave,0),-24,24),floorDb:r,ceilingDb:i,smoothing:o,peakGravity:pe(fe(e.peakGravity,de.peakGravity),0,50),scaling:pe(fe(e.scaling,1),0,16)}}function ge(e=de){return{defaults:e,validate(t){let n=typeof t==`object`&&t&&!Array.isArray(t)?t:{};return he({...e,...n})}}}var _e={spectrum:e=>e};function ve(e){let t=he(e),n=typeof t.bands==`number`?`n:${t.bands}`:t.bands===`discrete`?`discrete`:`o:${t.bands.perOctave}`;return[t.minHz,t.maxHz,n,t.weighting,t.tiltDbPerOctave,t.floorDb,t.ceilingDb,t.smoothing,t.peakGravity,t.scaling].join(`|`)}var ye=e=>20*Math.log10(e),be=20.598997**2,R=107.65265**2,xe=737.86223**2,Se=12194.217**2,Ce=158.48932**2,z=e=>Se*e*e/((e+be)*Math.sqrt((e+R)*(e+xe))*(e+Se)),we=(e,t)=>Se*t*e/((t+be)*Math.sqrt(t+Ce)*(t+Se)),B=e=>Se*e/((e+be)*(e+Se)),V=1e3**2,Te=-ye(z(V)),Ee=-ye(we(1e3,V)),et=-ye(B(V)),tt=1037918.48,nt=1080768.16,rt=9837328,it=0xb2e400,at=79919.29,ot=1345600,st=68966888496476e-18;function ct(e,t){let n=((tt-t)**2+nt*t)/((rt-t)**2+it*t);return e/st*Math.sqrt(n/((t+at)*(t+ot)))}var lt=-ye(ct(1e3,V)),ut=-1.363894795463638e-7,dt=2043828333606125e-30,ft=-4737338981378384e-39,pt=.0005559488023498642,mt=-2118150887518656e-26,ht=1306612257412824e-34,gt=.0001246332637532143,_t=18.2;function vt(e,t){let n=1+t*(ut+t*(dt+t*ft)),r=e*(pt+t*(mt+t*ht));return gt*e/Math.hypot(n,r)}function yt(e,t){if(!(t>0)||!Number.isFinite(t)||e===`none`)return 0;let n=t*t;switch(e){case`a`:return Te+ye(z(n));case`b`:return Ee+ye(we(t,n));case`c`:return et+ye(B(n));case`d`:return lt+ye(ct(t,n));case`468`:return _t+ye(vt(t,n));default:return 0}}var bt=new Map;function xt(e,t,n){let r=he(e),i=Math.max(1,fe(t,48e3)),a=Math.max(32,Math.round(fe(n,ce))),o=Math.min(r.maxHz,i/2),s=`${ve(r)}|${i}|${a}`,c=bt.get(s),l;if(c)return c;if(r.bands===`discrete`){let e=i/a,t=a/2,n=Math.max(1,Math.ceil(r.minHz/e)),s=Math.min(t-1,Math.max(n,Math.floor(o/e))),c=Math.max(1,s-n+1);l=new Float32Array(c+1);for(let t=0;t<=c;t+=1)l[t]=(n+t)*e}else if(typeof r.bands==`number`){let e=r.bands;if(l=new Float32Array(e+1),e===1)l[0]=r.minHz,l[1]=o;else{let t=(o/r.minHz)**(1/e);for(let n=0;n<=e;n+=1)l[n]=r.minHz*t**+n}}else{let e=2**(1/r.bands.perOctave),t=[],n=r.minHz,i=0;for(;n<o&&t.length<1024&&i<2048;)t.push(n),n*=e,i+=1;t.push(o),l=Float32Array.from(t)}return bt.size>64&&bt.clear(),bt.set(s,l),l}var St=new Map;function Ct(e,t,n){let r=`${e}|${t}|${n}`,i=St.get(r);if(i)return i;let a=n/(t*2),o=new Float32Array(t);for(let n=0;n<t;n+=1)o[n]=yt(e,Math.max(1,n*a));return St.size>32&&St.clear(),St.set(r,o),o}var wt=new Map;function Tt(e,t){let n=Math.max(0,t.length-1),r=`${e}|${n}|${t[0]}|${t[n]}`,i=wt.get(r);if(i)return i;let a=new Float32Array(n);for(let r=0;r<n;r+=1){let n=Math.sqrt(t[r]*t[r+1]);a[r]=e*Math.log2(n/ue)}return wt.size>32&&wt.clear(),wt.set(r,a),a}function Et(e,t,n,r,i){let a=t/(e.length*2);if(!(a>0)||e.length===0)return-200;let o=t=>{if(t<0||t>=e.length)return-200;let n=e[t];return(Number.isFinite(n)?Math.max(-200,n):-200)+i[t]},s=Math.ceil(n/a),c=Math.min(e.length-1,Math.floor(r/a));if(c>s){let e=-200;for(let t=s;t<=c;t+=1)e=Math.max(e,o(t));return e}let l=Math.sqrt(n*r)/a,u=Math.floor(l);return o(u)+(o(u+1)-o(u))*(l-u)}function en(e,t,n=de,r){let i=he(n),a=xt(i,t,e.length>0?e.length*2:ce),o=Math.max(0,a.length-1),s=r&&r.length===o?r:new Float32Array(o);if(e.length===0||t<=0||o===0)return s.fill(0),s;let c=Ct(i.weighting,e.length,t),l=Tt(i.tiltDbPerOctave,a),u=i.ceilingDb-i.floorDb,d=i.scaling;for(let n=0;n<o;n+=1){let r=(Et(e,t,a[n],a[n+1],c)+l[n]-i.floorDb)/u;s[n]=Math.min(1,Math.max(0,(Number.isFinite(r)?r:0)*d))}return s}function tn(e){return Math.min(1,Math.max(0,typeof e==`number`&&Number.isFinite(e)?e:0))}function nn(e){let t=0;for(let n=0;n<e.length;n+=1){let r=tn(e[n]);t+=r*r}return e.length===0?0:Math.sqrt(t/e.length)}function rn(e){return!Number.isFinite(e)||e<=0?0:-1/(60*Math.log(Math.min(.95,e)))}function an(e,t=se,n){let r=n&&n.length===t?n:new Float32Array(t);if(e.length===0)return r.fill(0),r;let i=e.length/t;for(let n=0;n<t;n+=1){let t=e[Math.min(e.length-1,Math.floor(n*i))];r[n]=typeof t==`number`&&Number.isFinite(t)?Math.min(1,Math.max(-1,t)):0}return r}function on(e,t,n,r){let i=Number.isFinite(n)&&n>0?Math.min(n,.25):0;if(i===0)return;let a=r>0?1-Math.exp(-i/r):1,o=Math.min(e.length,t.length);for(let n=0;n<o;n+=1){let r=Number.isFinite(e[n])?e[n]:0,i=tn(t[n]);e[n]=r+(i-r)*a}for(let t=o;t<e.length;t+=1)Number.isFinite(e[t])||(e[t]=0)}var sn=.033;function cn(e,t,n,r){let i=Number.isFinite(r)&&r>0?Math.min(r,.25):0,a=(Number.isFinite(n)&&n>0?n:0)*sn*i,o=Math.min(e.length,t.length);for(let n=0;n<o;n+=1){let r=Number.isFinite(e[n])?e[n]:0,i=tn(t[n]);e[n]=Math.max(i,Math.max(0,r-a))}for(let t=o;t<e.length;t+=1)e[t]=0}function ln(e,t){let n=t.length;if(n===0)return;let r=Math.floor(e.length/n);if(r<=1)return;e.copyWithin(0,n);let i=(r-1)*n;for(let r=0;r<n;r+=1)e[i+r]=tn(t[r])}function un(e,t,n){let r=Math.max(1,Math.floor(t)),i=Math.floor(e.length/r),a=n&&n.length===8*r?n:new Float32Array(8*r);if(a.fill(0),i<2)return a;let o=(i-1)*r,s=(i-2)*r;for(let t=0;t<r;t+=1){let n=Number.isFinite(e[s+t])?e[s+t]:0,i=Number.isFinite(e[o+t])?e[o+t]:0,c=i-n;for(let e=0;e<8;e+=1){let n=.75**(e+1),o=i+c*(e+1)*n;a[e*r+t]=Math.min(1,Math.max(0,Number.isFinite(o)?o:0))}}return a}function dn(e){if(typeof e!=`number`||!Number.isFinite(e)||e<=0)return 0;let t=1/(4*e);return Number.isFinite(t)?t:0}function fn(e){let t=e.split(`/`),n=Number(t[0]),r=t.length===2?Number(t[1]):1;if(!Number.isFinite(n)||!Number.isFinite(r)||r<=0)return 1;let i=n/r;return Number.isFinite(i)&&i>0?i:1}var pn=Object.freeze([{rate:`32`,label:`1/128`},{rate:`16`,label:`1/64`},{rate:`8`,label:`1/32`},{rate:`4`,label:`1/16`},{rate:`2`,label:`1/8`},{rate:`1`,label:`1/4`},{rate:`1/2`,label:`1/2`},{rate:`1/4`,label:`1`},{rate:`1/8`,label:`2`},{rate:`1/16`,label:`4`},{rate:`1/32`,label:`8`}].map(({rate:e,label:t})=>{let n=fn(e);return Object.freeze({rate:e,label:t,cyclesPerBeat:n,noteLength:dn(n)})}));Object.freeze(pn.map(e=>e.rate)),Object.freeze(pn.map(e=>e.label));var mn=new Map(pn.map(e=>[e.rate,e]));function hn(e){return typeof e==`string`?mn.get(e):void 0}var gn=[`saw-up`,`saw-down`,`triangle`,`square`,`sine`,`random`],_n=`saw-up`;function vn(e){let t=Math.floor(Number.isFinite(e)?e:0),n=t|0,r=Math.floor(t/4294967296)|0,i=Math.imul(n^0x9e3779b9,0x85ebca6b)^Math.imul(r^0x7f4a7c15,0xc2b2ae35);return i=Math.imul(i^i>>>16,0x7feb352d),i=Math.imul(i^i>>>15,0x846ca68b),((i^=i>>>16)>>>0)/4294967296}function yn(e,t){let n=Number.isFinite(t)?t:0,r=Math.floor(n),i=n-r;switch(e){case`saw-down`:return 1-i;case`triangle`:return i<.5?i*2:2-i*2;case`square`:return+(i<.5);case`sine`:return .5-.5*Math.cos(2*Math.PI*i);case`random`:{let e=vn(r);return e+(vn(r+1)-e)*i}default:return i}}function bn(e,t){var n;let r=Number.isFinite(t.bpm)?t.bpm:0;if(r<=0)return 0;let i=Number.isFinite(t.playhead)?t.playhead:0,a=Number.isFinite(t.offset)?t.offset:0,{rate:o,shape:s}=(n=typeof e==`object`&&e&&!Array.isArray(e)?e:{},{rate:hn(n.rate)?.rate??`1`,shape:typeof n.shape==`string`&&gn.includes(n.shape)?n.shape:_n}),c=60/r,l=yn(s,(i-a)/c*function(e){return hn(e)?.cyclesPerBeat??1}(o));return Math.min(1,Math.max(0,Number.isFinite(l)?l:0))}var xn=[`energy`,`bpm`,`lfo`,`onset`,`beat`,`waveformPeak`,`stereoCorrelation`,`sideEnergy`,`width`,`balance`];function Sn(){return{envelope:0}}function Cn(e){if(typeof e!=`string`||e.length===0)return null;let t=e.split(`.`);return t.some(e=>e.length===0)||t.some(e=>e===`__proto__`||e===`constructor`||e===`prototype`)?null:t}function wn(e,t){let n=Cn(t);if(!n)return null;let r=e;for(let e of n){if(typeof r!=`object`||!r)return null;r=r[e]}return typeof r==`number`&&Number.isFinite(r)?r:null}function Tn(e,t,n){let r=Cn(t);if(!r||!Number.isFinite(n))return!1;let i=e;for(let e=0;e<r.length-1;e+=1){if(typeof i!=`object`||!i)return!1;let t=i[r[e]];if(typeof t!=`object`||!t)return!1;i=t}return typeof i!=`object`||!i?!1:(i[r[r.length-1]]=n,!0)}function En(e){if(typeof e==`object`&&e)return{kind:e.kind,property:e.property};let t=String(e),n=t.indexOf(`:`),r=n<0?t:t.slice(0,n),i=n<0?``:t.slice(n+1);return r===`transform`||r===`effects`||r===`paint`||r===`param`?{kind:r,property:i}:{kind:`param`,property:t}}function er(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function tr(e){return Math.min(1,Math.max(0,Number.isFinite(e)?e:0))}function nr(e,t,n){let r=Number.isFinite(e)?e:0,i=Number.isFinite(t)?t:0,a;switch(n){case`add`:a=r+i;break;case`multiply`:a=r*i;break;default:a=i}return a===0?0:a}function rr(e,t,n,r){let i=e,a=Number.isFinite(t)?t:0,o=Number.isFinite(n)&&n>0?Math.min(n,.25):0,s=i.input,c=s?er(s[0],0):0,l=(s?er(s[1],1):1)-c,u=tr(l===0?0:(a-c)/l);if(i.attack!==void 0||i.release!==void 0){let e=Math.max(0,er(i.attack,0)),t=Math.max(0,er(i.release,0));if(u>r.envelope){let t=e>0?1-Math.exp(-o/e):1;r.envelope+=(u-r.envelope)*(o>0?t:0)}else{let e=t>0?1-Math.exp(-o/t):1;r.envelope+=(u-r.envelope)*(o>0?e:0)}u=tr(r.envelope)}let d=re(i.curve??ae,u),f=i.output;if(f===void 0)return d;let p=er(f[0],0),m=p+d*(er(f[1],p)-p);return Number.isFinite(m)?m:0}function ir(e,t,n,r){let i=e.compose===`multiply`,a=+!!i,o=e.signals;for(let e=0;e<o.length;e+=1){let s=r[e];if(!s)continue;let c=t[e],l=rr(o[e],c===void 0?0:c,n,s),u=Number.isFinite(l)?l:0;a=i?a*u:a+u}return Number.isFinite(a)?a:+!!i}var ar=3;function or(e){return e===`left`?[[1,1]]:e===`right`?[[2,1]]:e===`mix`?[[0,1]]:e===`mid`?[[1,.5],[2,.5]]:[[1,.5],[2,-.5]]}var sr=class{sampleRate;capacity;#e;#t=0;#n=0;constructor(e,t){this.sampleRate=Math.max(1,Number.isFinite(e)?e:48e3);let n=Number.isFinite(t)?Math.max(.5,t):2.5;this.capacity=Math.max(2048,Math.ceil(this.sampleRate*n)),this.#e=Array.from({length:ar},()=>new Float32Array(this.capacity))}get filled(){return this.#n}get latestTime(){return this.#n/this.sampleRate}get historySeconds(){return this.capacity/this.sampleRate}append(e,t){let n=Math.max(0,Math.min(Math.floor(Number.isFinite(t)?t:0),this.capacity));if(n!==0){for(let t=0;t<ar;t+=1){let r=e[t],i=this.#e[t],a=Math.max(0,r.length-n);for(let e=0;e<n;e+=1){let t=r[a+e]??0;i[(this.#t+e)%this.capacity]=typeof t==`number`&&Number.isFinite(t)?Math.min(1,Math.max(-1,t)):0}}this.#t=(this.#t+n)%this.capacity,this.#n=Math.min(this.capacity,this.#n+n)}}reset(){for(let e of this.#e)e.fill(0);this.#t=0,this.#n=0}#r(e,t){return!(t>=0)||t>=this.#n?0:this.#e[e][(this.#t-1-t+this.capacity*4)%this.capacity]}readRaw(e,t,n){let r=Math.max(1,Math.round(Math.max(.001,Math.max(0,Number.isFinite(t)?t:.001))*this.sampleRate)),i=Math.min(this.capacity,r),a=n&&n.length===i?n:new Float32Array(i),o=or(e);for(let e=0;e<i;e+=1){let t=i-1-e,n=0;for(let[e,r]of o)n+=this.#r(e,t)*r;a[e]=Number.isFinite(n)?Math.min(1,Math.max(-1,n)):0}return a}read(e,t,n){let r=Math.max(2,Math.floor(Number.isFinite(n)?n:512)),i=new Float32Array(r),a=Math.max(1,Math.round(Math.max(.001,t)*this.sampleRate)),o=or(e);for(let e=0;e<r;e+=1){let t=e/Math.max(1,r-1)*(a-1),n=a-1-t,s=Math.floor(n),c=s+1,l=n-s,u=0;for(let[e,t]of o){let n=this.#r(e,s),r=this.#r(e,c);u+=(n+(r-n)*l)*t}i[e]=Number.isFinite(u)?Math.min(1,Math.max(-1,u)):0}return i}readRange(e,t={}){let n=Math.max(2,Math.floor(t.points!==void 0&&Number.isFinite(t.points)?t.points:1024)),r=t.out&&t.out.length===n?t.out:new Float32Array(n),i=or(e),a=(t.startAge!==void 0&&Number.isFinite(t.startAge)?t.startAge:0)*this.sampleRate,o=(t.endAge!==void 0&&Number.isFinite(t.endAge)?t.endAge:0)*this.sampleRate-a,s=Math.max(1,n-1);for(let e=0;e<n;e+=1){let t=a+e/s*o;if(!(t>=0)){r[e]=0;continue}let n=Math.floor(t),c=n+1,l=t-n,u=0;for(let[e,t]of i){let r=this.#r(e,n),i=this.#r(e,c);u+=(r+(i-r)*l)*t}r[e]=Number.isFinite(u)?Math.min(1,Math.max(-1,u)):0}return r}};function cr(e,t=0){return typeof e==`number`&&Number.isFinite(e)?e:t}function lr(e){return Math.min(1,Math.max(0,Number.isFinite(e)?e:0))}function ur(e){return typeof e==`number`&&Number.isFinite(e)?e:void 0}function dr(e){return typeof e==`string`?e:e.name}function fr(e){if(typeof e==`string`)return e;let t=e.params;if(typeof t!=`object`||!t)return e.name;let n=JSON.stringify(t);return!n||n===`{}`?e.name:`${e.name}:${n}`}var pr=new Set(xn);function mr(e){let t=new Float32Array(e);return{bands:t,mix:t,left:new Float32Array(e),right:new Float32Array(e),side:new Float32Array(e),peaks:new Float32Array(e),history:new Float32Array(32*e),lookahead:new Float32Array(8*e),bandCount:e,minHz:de.minHz,maxHz:de.maxHz,energy:0}}var hr=class{key;spec;refCount=1;#e;#t;#n;#r;#i;constructor(e,t){this.key=e,this.spec=t;let n=Math.max(1,gr(t));this.#e=mr(n),this.#t=new Float32Array(n),this.#n=new Float32Array(n),this.#r=new Float32Array(n),this.#i=new Float32Array(n)}get readings(){return this.#e}update(e,t,n,r,i,a){let o=Math.max(1,xt(this.spec,r,i).length-1);this.#e.bandCount!==o&&(this.#e=mr(o),this.#t=new Float32Array(o),this.#n=new Float32Array(o),this.#r=new Float32Array(o),this.#i=new Float32Array(o));let s=this.#e,c=en(e,r,this.spec,this.#t),l=en(t,r,this.spec,this.#n),u=en(n,r,this.spec,this.#r),d=nn(l),f=nn(u);if(d===0||f===0){let e=d>0?l:u;l.set(e),u.set(e)}let p=this.#i;for(let e=0;e<o;e+=1)p[e]=Math.abs(l[e]-u[e])/2;let m=rn(this.spec.smoothing);a>0?(on(s.bands,c,a,m),on(s.left,l,a,m),on(s.right,u,a,m),on(s.side,p,a,m)):s.energy===0&&(s.bands.set(c),s.left.set(l),s.right.set(u),s.side.set(p)),cn(s.peaks,s.bands,this.spec.peakGravity,a),s.energy=lr(nn(s.bands)),s.bandCount=o,s.minHz=this.spec.minHz,s.maxHz=Math.min(this.spec.maxHz,r/2),ln(s.history,s.bands),s.lookahead=un(s.history,o,s.lookahead)}};function gr(e){if(typeof e.bands==`number`)return e.bands;if(e.bands===`discrete`)return 128;let t=2**(1/e.bands.perOctave);return Math.min(1024,Math.max(1,Math.ceil(Math.log(22e3/Math.max(1,e.minHz))/Math.log(t))))}var _r=class{#e;#t=new Map;#n;#r=he(de);#i;#a;#o;#s=null;#c=null;#l=0;#u=!0;#d=0;#f=null;#p=!0;#m=null;#h=0;#g=0;#_=new Map;#v=new Map;#y=new Map;#b=new Map;#x=null;#S=new Map;#C=new Map;#w=!1;constructor(e,t={}){this.#e=e,this.#o=Math.max(32,Math.round(cr(t.fftSize,e.fftSize||16384))),this.#a=Math.max(.5,cr(t.waveformHistorySeconds,le)),this.#i=new sr(e.sampleRate,this.#a),this.#c=t.clock??null,this.#s=t.preAnalysis??null,this.#n=new hr(`signal`,this.#r)}get sampleRate(){return this.#e.sampleRate}get fftSize(){return this.#o}get waveformHistorySeconds(){return this.#a}get preAnalysis(){return this.#s}get playhead(){return this.#d}get playing(){return this.#p}get frameCount(){return this.#g}get signalReadings(){return this.#n.readings}setAnalysis(e){if(e.fftSize!==void 0){let t=Math.max(32,Math.round(cr(e.fftSize,this.#o)));t!==this.#o&&(this.#o=t,this.#e.setFftSize?.(t))}if(e.waveformHistorySeconds!==void 0){let t=Math.max(.5,cr(e.waveformHistorySeconds,this.#a));t!==this.#a&&(this.#a=t,this.#i=new sr(this.#e.sampleRate,t))}}setPreAnalysis(e){this.#s=e,this.#b.clear()}setPlayhead(e){let t=cr(e,0);Math.abs(t-this.#l)>.5&&this.#b.clear(),this.#l=Math.max(0,t)}setPlaying(e){this.#u=e}setPlaybackClock(e){this.#c=e,this.#b.clear()}view(e=de){let t=he(e),n=ve(t),r=this.#t.get(n);return r?r.refCount+=1:(r=new hr(n,t),this.#t.set(n,r)),r}releaseView(e){e&&(--e.refCount,e.refCount<=0&&this.#t.delete(e.key))}signal(e){let t=fr(e),n=this.#v.get(t);return n||(n={name:dr(e),ref:e,value:0},this.#v.set(t,n)),n.value=this.getSignal(e),n}getSignal(e){let t=fr(e),n=this.#_.get(t);if(n!==void 0)return n;let r=this.#E(e,t);this.#_.set(t,r);let i=this.#v.get(t);return i&&(i.value=r),r}registerSignal(e){if(!e||typeof e.name!=`string`||e.name.length===0)throw Error(`Signal definition needs a non-empty name`);if(typeof e.compute!=`function`)throw Error(`Signal ${e.name} needs a compute function`);if(pr.has(e.name)||this.#y.has(e.name))throw Error(`Signal "${e.name}" is already registered`);let t={...e,value:0};return this.#y.set(e.name,t),()=>{this.#y.get(e.name)===t&&(this.#y.delete(e.name),this.#v.delete(e.name),this.#_.delete(e.name))}}pull(e){if(this.#w)return;let t=cr(e,0);if(this.#m!==null&&Math.abs(t-this.#m)<5e-4)return;let n=this.#m===null?0:Math.min(.25,Math.max(0,t-this.#m));if(this.#m=t,this.#h=n,this.#c?(this.#d=Math.max(0,cr(this.#c.time(),this.#d)),this.#p=!!this.#c.playing()):(this.#d=this.#l,this.#p=this.#u),this.#f!==null){let e=this.#d-this.#f,t=Math.max(.5,n*4+.25);(e<-.001||e>t)&&this.#i.reset()}this.#f=this.#d;let r=this.#e.read();this.#x=r;let i=Math.max(1,cr(r.sampleRate,this.#e.sampleRate)),a=Math.max(32,Math.round(cr(r.fftSize,this.#o)));this.#o=a,this.#n.update(r.mixDb,r.leftDb,r.rightDb,i,a,n);for(let e of this.#t.values())e.update(r.mixDb,r.leftDb,r.rightDb,i,a,n);if(this.#p&&n>0){let e=Math.min(r.mixWave.length,Math.round(n*i));e>0&&this.#i.append([r.mixWave,r.leftWave,r.rightWave],e)}this.#_.clear(),this.#g+=1;for(let e of this.#y.values()){let t=this.#T(n),r;try{r=cr(e.compute(t),0)}catch{r=0}e.value=r,this.#_.set(e.name,r);let i=this.#v.get(e.name);i&&(i.value=r)}}#T(e){return{time:this.#m??0,dt:e,playhead:this.#d,playing:this.#p,readings:this.#n.readings,preAnalysis:this.#s,signal:e=>this.getSignal(e)}}#E(e,t){let n=dr(e),r=this.#s,i=r?.beat,a=cr(i?.bpm,0),o=cr(i?.offset,0),s=this.#d,c=this.#h;switch(n){case`energy`:{let t=typeof e==`string`?void 0:e.params,n=typeof t==`object`&&t?t:void 0,r=ur(n?.minHz),i=ur(n?.maxHz);return r===void 0&&i===void 0?lr(this.#n.readings.energy):this.#D(r??20,i??2e4)}case`bpm`:return Math.max(0,a);case`lfo`:return bn(typeof e==`string`?void 0:e.params,{playhead:s,offset:o,bpm:a});case`onset`:{let e=r?.onsets??[];return this.#O(t,e.map(e=>e.time),s,c)}case`beat`:{let e=i&&Array.isArray(i.beats)&&i.beats.length>0?i.beats:this.#k(s,c);return this.#O(t,e,s,c)}case`waveformPeak`:{let e=this.#x?.mixWave;if(!e)return 0;let t=0;for(let n=0;n<e.length;n+=1){let r=Math.abs(e[n]);r>t&&(t=r)}return lr(t)}case`stereoCorrelation`:return this.#A();case`sideEnergy`:return lr(nn(this.#n.readings.side));case`width`:{let e=nn(this.#n.readings.side),t=e+this.#n.readings.energy;return t>0?lr(e/t):0}case`balance`:return this.#j();default:{let e=this.#y.get(n);if(e)return cr(e.value,0);let r=this.#v.get(t);return r?cr(r.value,0):0}}}#D(e,t){let n=this.#n.readings,r=n.bandCount;if(r<=0)return 0;let i=Math.max(0,Math.min(e,t)),a=Math.max(i,Math.max(e,t)),o=this.#n.spec,s=Math.min(o.maxHz,this.#e.sampleRate/2),c=Math.log(Math.max(1.0001,s)/o.minHz),l=c>0?Math.log(Math.max(o.minHz,i)/o.minHz)/c:0,u=c>0?Math.log(Math.min(s,a)/o.minHz)/c:1,d=Math.max(0,Math.min(r-1,Math.floor(l*(r-1)))),f=Math.max(d,Math.min(r-1,Math.ceil(u*(r-1)))),p=0,m=0;for(let e=d;e<=f;e+=1){let t=n.bands[e];p+=t*t,m+=1}return m>0?lr(Math.sqrt(p/m)):0}#O(e,t,n,r){if(!this.#p)return this.#b.set(e,n),0;let i=this.#b.get(e);if(this.#b.set(e,n),i===void 0){let e=Math.max(r,.02);for(let r=0;r<t.length;r+=1){let i=t[r];if(i<=n&&i>=n-e)return 1}return 0}if(n<i-.001)return 0;let a=i,o=n;for(let e=0;e<t.length;e+=1){let n=t[e];if(n>a&&n<=o)return 1}return 0}#k(e,t){let n=cr(this.#s?.beat?.bpm,0);if(n<=0)return[];let r=60/n,i=cr(this.#s?.beat?.offset,0),a=Math.max(0,Math.floor((e-Math.max(t,.02)-i)/r)),o=Math.ceil((e-i)/r)+1,s=[];for(let e=a;e<=o;e+=1){let t=i+e*r;t>=0&&s.push(t)}return s}#A(){let e=this.#x;if(!e)return 0;let t=e.leftWave,n=e.rightWave,r=Math.min(t.length,n.length,4096);if(r===0)return 0;let i=0,a=0,o=0,s=t.length-r,c=n.length-r;for(let e=0;e<r;e+=1){let r=cr(t[s+e]),l=cr(n[c+e]);i+=r*l,a+=r*r,o+=l*l}if(a<=1e-12&&o<=1e-12)return 0;if(a<=1e-12||o<=1e-12)return 1;let l=Math.sqrt(a*o);return Math.max(-1,Math.min(1,i/l))}#j(){let e=this.#n.readings.left,t=this.#n.readings.right,n=nn(e),r=nn(t),i=n+r;return i>0?Math.max(-1,Math.min(1,(r-n)/i)):0}waveformSnapshot(e={}){let t=e.channel??`mix`,n=Math.max(2,Math.floor(cr(e.points,se))),r=`${t}:${n}`,i=this.#S.get(r);i&&i.length===n||(i=new Float32Array(n),this.#S.set(r,i));let a=this.#x,o=null;if(a&&(t===`mix`?o=a.mixWave:t===`left`?o=a.leftWave:t===`right`&&(o=a.rightWave)),o&&o.length>0)an(o,n,i);else if(a&&(t===`mid`||t===`side`)){let e=a.leftWave,r=a.rightWave,o=Math.max(e.length,r.length),s=o/n,c=t===`mid`?1:-1;for(let t=0;t<n;t+=1){let n=Math.min(Math.max(0,o-1),Math.floor(t*s)),a=((e[n]??0)+c*(r[n]??0))*.5;i[t]=Number.isFinite(a)?Math.min(1,Math.max(-1,a)):0}}else i.fill(0);return{samples:i,sampleRate:this.#e.sampleRate,channel:t,points:n}}waveformRaw(e={}){let t=e.channel??`mix`,n=Math.max(1,cr(this.#e.sampleRate,48e3)),r=Math.min(10,Math.max(.001,cr(e.seconds,.5))),i=Math.max(1,Math.round(r*n)),a=`${t}:${i}`,o=this.#C.get(a);if(o&&o.length===i||(o=new Float32Array(i),this.#C.set(a,o)),this.#i.filled>0){let e=this.#i.readRaw(t,r,this.#i.capacity>=i?o:void 0);if(e!==o){o.fill(0);let t=Math.min(o.length,e.length),n=o.length-t,r=e.length-t;for(let i=0;i<t;i+=1)o[n+i]=e[r+i]??0}}else{o.fill(0);let e=this.#x;if(e){let n=t===`mix`?Math.min(o.length,e.mixWave.length):t===`left`?Math.min(o.length,e.leftWave.length):t===`right`?Math.min(o.length,e.rightWave.length):Math.min(o.length,Math.min(e.leftWave.length,e.rightWave.length)),r=o.length-n;for(let i=0;i<n;i+=1){let a;if(t===`mix`)a=e.mixWave[e.mixWave.length-n+i]??0;else if(t===`left`)a=e.leftWave[e.leftWave.length-n+i]??0;else if(t===`right`)a=e.rightWave[e.rightWave.length-n+i]??0;else{let r=e.leftWave[e.leftWave.length-n+i]??0,o=e.rightWave[e.rightWave.length-n+i]??0;a=t===`mid`?(r+o)*.5:(r-o)*.5}o[r+i]=typeof a==`number`&&Number.isFinite(a)?Math.min(1,Math.max(-1,a)):0}}}return{samples:o,sampleRate:n,channel:t,seconds:o.length/n}}waveformWindow(e={}){let t=Math.max(2,Math.floor(cr(e.points,1024))),n=e.channel??`mix`,r=this.#i.historySeconds;if(e.startTime!==void 0&&e.endTime!==void 0){let i=cr(e.startTime,0),a=Math.max(i,cr(e.endTime,i)),o=a-i,s=this.#i.readRange(n,{startAge:this.#d-i,endAge:this.#d-a,points:t});if(i<0){if(o<=0)s.fill(0);else{let e=Math.max(1,t-1);for(let n=0;n<t;n+=1)i+n/e*o<0&&(s[n]=0)}}return{samples:s,sampleRate:this.#i.sampleRate,seconds:o,startTime:i,endTime:a,beatAligned:!1,playhead:this.#d,historySeconds:r}}let i=cr((e.preAnalysis===void 0?this.#s:e.preAnalysis)?.beat?.bpm,0),a=e.beats,o=a!==void 0&&a>0&&i>0,s=o?a*60/i:Math.max(.01,cr(e.seconds,.5)),c=this.#i.read(n,s,t),l=cr(e.phase,0)*s,u=this.#d-l;return{samples:c,sampleRate:this.#i.sampleRate,seconds:s,startTime:u-s,endTime:u,beatAligned:o,playhead:this.#d,historySeconds:r}}dispose(){this.#w||(this.#w=!0,this.#t.clear(),this.#e.dispose?.(),this.#i.reset(),this.#y.clear(),this.#v.clear(),this.#_.clear(),this.#b.clear(),this.#S.clear(),this.#C.clear())}};function vr(e,t=0){return typeof e==`number`&&Number.isFinite(e)?e:t}function yr(e,t,n=1e-6){return Math.abs(e-t)<=n*Math.max(1,Math.abs(e),Math.abs(t))}function br(e,t){let n=vr(t?.bpm,0),r=vr(t?.beats,1);if(!(n>0)||!(r>0))return null;let i=vr(t?.offset,0),a=60/n,o=r*a;if(!(o>0)||!Number.isFinite(o))return null;let s=vr(e,0),c=Math.floor((s-i)/o),l=i+c*o,u=s-l;u>=o-1e-12&&(c+=1,l=i+c*o,u=s-l),u=Math.min(o,Math.max(0,u));let d=u>=o?0:u/o;return{bpm:n,interval:a,offset:i,beats:r,cycleSeconds:o,cycleIndex:c,cycleStart:l,cycleEnd:l+o,elapsed:d===0&&u>=o?0:u,phase:d}}var xr=[`off`,`16ths`,`triplets`];function Sr(e){let t=vr(e.playhead,0),n=vr(e.bpm,0),r=vr(e.offset,0),i=vr(e.beats,1),a=vr(e.durationSeconds,0),o=Math.max(2,Math.floor(vr(e.points,1024))),s=!!e.playing,c=e.persist??!0,l=e.previous??null,u=e.historySeconds!==void 0&&Number.isFinite(e.historySeconds)?Math.max(0,e.historySeconds):void 0,d=br(t,{bpm:n,offset:r,beats:i}),f=null,p=d,m=`beat`,h;if(d?u!==void 0&&d.cycleSeconds>u+1e-6&&(f=`history`):f=`no-bpm`,f&&(m=`seconds`,p=null),m===`seconds`)h=!l||l.mode!==`seconds`;else if(!l||l.mode!==`beat`)h=!0;else{let o=e.toleranceSeconds!==void 0&&Number.isFinite(e.toleranceSeconds)?Math.max(0,e.toleranceSeconds):p.cycleSeconds;h=!yr(l.bpm,n)||!yr(l.offset,r)||!yr(l.beats,i)||!yr(l.durationSeconds,a)||t<l.playhead-1e-4||t-l.playhead>o+1e-4}let g=!s,_=m===`beat`&&p&&!g?function(e,t){let n=Math.max(2,Math.floor(vr(t,1024))),r=Math.min(1,Math.max(0,vr(e,0)));return r<=0?1:r>=1?n:Math.min(n,Math.floor(r*(n-1))+1)}(p.phase,o):0;return{mode:m,lock:p,fallback:f,reset:h,frozen:g,writeCount:_,clearFrom:!c&&!g&&m===`beat`?_:o,cursor:{playhead:t,mode:m,bpm:n,offset:r,beats:i,durationSeconds:a}}}var Cr=[`topLeft`,`topCenter`,`topRight`,`leftCenter`,`center`,`rightCenter`,`bottomLeft`,`bottomCenter`,`bottomRight`],wr={topLeft:{x:0,y:0},topCenter:{x:.5,y:0},topRight:{x:1,y:0},leftCenter:{x:0,y:.5},center:{x:.5,y:.5},rightCenter:{x:1,y:.5},bottomLeft:{x:0,y:1},bottomCenter:{x:.5,y:1},bottomRight:{x:1,y:1}};function Tr(e){return typeof e==`string`&&Cr.includes(e)?e:`center`}function Er(e){let t=wr[Tr(e)];return{x:t.x,y:t.y}}function ei(e){let t=Er(e);return{x:t.x===1?-1:1,y:t.y===1?-1:1}}var ti=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%|px)?$/;function ni(e){if(!Number.isFinite(e))return 0;let t=Math.round(e*1e3)/1e3;return Object.is(t,-0)?0:t}function ri(e){if(typeof e==`number`)return Number.isFinite(e)?{value:e,unit:`px`}:null;if(typeof e!=`string`)return null;let t=ti.exec(e.trim());if(!t)return null;let n=Number(t[1]);return Number.isFinite(n)?{value:n,unit:t[2]===`%`?`%`:`px`}:null}function ii(e,t=`px`){let n=ni(e);return t===`%`?`${n}%`:n}function ai(e,t=0){let n=ri(e);if(n)return ii(n.value,n.unit);let r=ri(t);return r?ii(r.value,r.unit):0}function oi(e,t=0){return(ri(e)??ri(t))?.unit??`px`}function si(e,t,n=0){let r=ri(e)??ri(n)??{value:0,unit:`px`},i=Number.isFinite(t)?t:0;if(r.unit===`%`){let e=r.value/100*i;return Number.isFinite(e)?e:0}return Number.isFinite(r.value)?r.value:0}var ci=[`normal`,`add`,`screen`,`multiply`];function li(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function ui(e,t,n){return Math.min(n,Math.max(t,e))}function di(e,t=!1){let n=e&&typeof e==`object`?e:{},r=Tr(n.anchor),i=ai(n.x,0),a=ai(n.y,0),o=li(n.rotation,0),s=typeof n.mirror==`boolean`?{x:n.mirror,y:n.mirror}:{x:!!n.mirror?.x,y:!!n.mirror?.y},c=ui(li(n.opacity,1),0,1),l=ci.includes(n.blend)?n.blend:`normal`;return t?{anchor:r,x:i,y:a,size:ai(n.size,`100%`),rotation:o,mirror:s,opacity:c,blend:l}:{anchor:r,x:i,y:a,width:ai(n.width,`100%`),height:ai(n.height,`100%`),rotation:o,mirror:s,opacity:c,blend:l}}function fi(e,t,n){let r=e&&typeof e==`object`?e:{};return{...di(r,typeof n==`boolean`?n:r.size!==void 0&&r.width===void 0&&r.height===void 0),anchor:Tr(t),x:0,y:0}}function pi(e,t,n){let r=n?.lockedDimensions===!0,i=di(e,r),a=Math.max(1,li(t.width,1)),o=Math.max(1,li(t.height,1)),s=Math.min(a,o),c=li(n?.scaleX,1),l=li(n?.scaleY,1),u,d;if(r){let e=si(i.size,s,`100%`);d=u=Math.max(1,e*c)}else{let e=si(i.width,a,`100%`),t=si(i.height,o,`100%`);u=Math.max(1,e*c),d=Math.max(1,t*l)}let f=i.anchor??`center`,p=Er(f),m=ei(f),h=si(i.x,a,0),g=si(i.y,o,0),_=p.x*a+m.x*h,v=p.y*o+m.y*g,y=p.x===0?_:p.x===.5?_-u/2:_-u,b=p.y===0?v:p.y===.5?v-d/2:v-d,x=i.mirror,S=typeof x==`boolean`?x:!!x?.x,C=typeof x==`boolean`?x:!!x?.y,w=ci.includes(i.blend)?i.blend:`normal`;return{anchor:f,x:y,y:b,width:u,height:d,centerX:y+u/2,centerY:b+d/2,rotation:li(i.rotation,0),mirrorX:S,mirrorY:C,opacity:ui(li(i.opacity,1),0,1),blend:w}}function mi(e){return Object.prototype.hasOwnProperty.call(e,`size`)}function hi(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function gi(e){return{width:Math.max(1,hi(e?.width,1)),height:Math.max(1,hi(e?.height,1))}}function _i(e){return!!e&&typeof e.x==`number`&&Number.isFinite(e.x)&&typeof e.y==`number`&&Number.isFinite(e.y)}function vi(e,t=!1){let n=di(e,t);return t?{anchor:Tr(n.anchor),x:ai(n.x,0),y:ai(n.y,0),size:ai(n.size,`100%`)}:{anchor:Tr(n.anchor),x:ai(n.x,0),y:ai(n.y,0),width:ai(n.width,`100%`),height:ai(n.height,`100%`)}}function yi(e,t){let n=typeof t==`boolean`?t:mi(e),r=Tr(e.anchor),i=ai(e.x,0),a=ai(e.y,0);if(n)return{anchor:r,x:i,y:a,size:ai(e.size,`100%`)};let o=e;return{anchor:r,x:i,y:a,width:ai(o.width,`100%`),height:ai(o.height,`100%`)}}function bi(e,t,n){let r=typeof n==`boolean`?n:mi(t),i=di(e,r),a=yi(t,r);if(r){let e=a;return{...i,anchor:e.anchor,x:e.x,y:e.y,size:e.size}}let o=a;return{...i,anchor:o.anchor,x:o.x,y:o.y,width:o.width,height:o.height}}function xi(e,t,n){let r=typeof n==`boolean`?n:mi(e);return pi(e,gi(t),{lockedDimensions:r})}function Si(e,t){return Math.hypot(e.x-t.x,e.y-t.y)}function Ci(e,t,n){let r=n.x-t.x,i=n.y-t.y,a=r*r+i*i;if(!(a>1e-12))return{distance:Si(e,t),t:0};let o=Math.min(1,Math.max(0,((e.x-t.x)*r+(e.y-t.y)*i)/a)),s=t.x+r*o,c=t.y+i*o;return{distance:Math.hypot(e.x-s,e.y-c),t:o}}function wi(e){if(!e||e.length<4)return null;let t=[];for(let n=0;n<4;n+=1){let r=e[n];if(!_i(r))return null;t.push({x:r.x,y:r.y})}return t}function Ti(e,t,n={}){if(n.enabled===!1||!_i(t))return`body`;let r=wi(e);if(!r)return`body`;let i=typeof n.edgeBand==`number`&&Number.isFinite(n.edgeBand)?Math.max(0,n.edgeBand):8,a=typeof n.cornerSize==`number`&&Number.isFinite(n.cornerSize)?Math.max(0,n.cornerSize):12,[o,s,c,l]=r,u=(Si(o,s)+Si(l,c))/2,d=(Si(o,l)+Si(s,c))/2,f=Math.abs((o.x*s.y-s.x*o.y+s.x*c.y-c.x*s.y+c.x*l.y-l.x*c.y+l.x*o.y-o.x*l.y)/2),p=Math.max(2,2*i);if(!Number.isFinite(u)||!Number.isFinite(d)||!Number.isFinite(f)||u<=p||d<=p||f<=1e-6)return`body`;if(a>0){let e=[`nw`,`ne`,`se`,`sw`],n=null,i=1/0;for(let o=0;o<4;o+=1){let s=Si(t,r[o]);s<=a&&s<i&&(i=s,n=e[o])}if(n)return n}if(i>0){let e=[{region:`n`,a:o,b:s},{region:`e`,a:s,b:c},{region:`s`,a:c,b:l},{region:`w`,a:l,b:o}],n=null,r=1/0;for(let a of e){let{distance:e}=Ci(t,a.a,a.b);e<=i&&e<r&&(r=e,n=a.region)}if(n)return n}return`body`}function Ei(e,t,n){if(!Number.isFinite(e)||!Number.isFinite(t)||Math.hypot(e,t)<=1e-9)return n;let r=Math.atan2(t,e)*180/Math.PI;return(r=(r%180+180)%180)<=22.5||r>157.5?`ew-resize`:r<=67.5?`nwse-resize`:r<=112.5?`ns-resize`:`nesw-resize`}var ea={n:`ns-resize`,s:`ns-resize`,e:`ew-resize`,w:`ew-resize`,nw:`nwse-resize`,se:`nwse-resize`,ne:`nesw-resize`,sw:`nesw-resize`};function ta(e,t){if(e===`body`)return null;let n=ea[e],r=wi(t);if(!r)return n;let[i,a,o,s]=r;return e===`n`?Ei(-(a.y-i.y),a.x-i.x,n):e===`e`?Ei(-(o.y-a.y),o.x-a.x,n):e===`s`?Ei(-(s.y-o.y),s.x-o.x,n):e===`w`?Ei(-(i.y-s.y),i.x-s.x,n):e===`nw`?Ei(i.x-o.x,i.y-o.y,n):e===`se`?Ei(o.x-i.x,o.y-i.y,n):e===`ne`?Ei(a.x-s.x,a.y-s.y,n):Ei(s.x-a.x,s.y-a.y,n)}function na(e,t,n,r){let i=hi(r,0)*Math.PI/180,a=Math.cos(i),o=Math.sin(i),s=hi(t,0),c=hi(n,0),l=wi(e),u={x:a,y:o},d={x:-o,y:a},f=s>1e-9&&c>1e-9&&l!==null;if(l&&f){let[e,t,,n]=l;u={x:(t.x-e.x)/s,y:(t.y-e.y)/s},d={x:(n.x-e.x)/c,y:(n.y-e.y)/c}}let p=u.x*d.y-d.x*u.y,m=Math.max(1,Math.hypot(u.x,u.y)*Math.hypot(d.x,d.y));(!Number.isFinite(p)||Math.abs(p)<=1e-9*m)&&(f&&=!1);let h={x:u.x*a-d.x*o,y:u.y*a-d.y*o},g={x:u.x*o+d.x*a,y:u.y*o+d.y*a};return{valid:f,rotationRadians:i,cos:a,sin:o,toLocal(e){if(!f)return null;let t=(d.y*e.x-d.x*e.y)/p,n=(-u.y*e.x+u.x*e.y)/p;return!Number.isFinite(t)||!Number.isFinite(n)?null:{x:t,y:n}},toScene(e){return function(e,t,n){return{x:e.x*t-e.y*n,y:e.x*n+e.y*t}}(e,a,o)},jWorldX:h,jWorldY:g}}function ra(e){if(!e.valid)return{x:1,y:1};let t=e.jWorldX.x*e.jWorldY.y-e.jWorldY.x*e.jWorldX.y,n=Math.hypot(e.jWorldX.x,e.jWorldX.y),r=Math.hypot(e.jWorldY.x,e.jWorldY.y);if(!Number.isFinite(t)||!Number.isFinite(n)||!Number.isFinite(r)||n<=1e-9||r<=1e-9||Math.abs(t)<=1e-9)return{x:1,y:1};let i=Math.abs(t)/r,a=Math.abs(t)/n;return{x:Number.isFinite(i)&&i>1e-6?i:1,y:Number.isFinite(a)&&a>1e-6?a:1}}function ia(e,t,n,r){let i=oi(n,r),a=Number.isFinite(e)?e:0;if(i===`%`){let e=Number.isFinite(t)&&t!==0?t:0;return ii(e===0?0:a/e*100,`%`)}return ii(a,`px`)}function aa(e,t,n,r,i){let a=Tr(e),o=Er(a),s=ei(a),c=Math.max(1,hi(t.width,1)),l=Math.max(1,hi(t.height,1)),u=hi(t.left,0),d=hi(t.top,0),f=u+o.x*c,p=d+o.y*l,m=o.x*n.width,h=o.y*n.height,g=s.x*(f-m),_=s.y*(p-h),v=i,y=i,b=ia(g,n.width,i.x,0),x=ia(_,n.height,i.y,0);return r?{anchor:a,x:b,y:x,size:ia(c,Math.min(n.width,n.height),y.size,`100%`)}:{anchor:a,x:b,y:x,width:ia(c,n.width,v.width,`100%`),height:ia(l,n.height,v.height,`100%`)}}function oa(e,t){let n=t===`x`?e.width:e.height;return[{target:`edgeStart`,position:0},{target:`center`,position:n/2},{target:`edgeEnd`,position:n}]}function sa(e,t,n){let r=null,i=1/0;for(let a of t){let t=Math.abs(e-a.position);t<=n&&t<i&&(r=a,i=t)}return r}function ca(e,t,n,r){let i=oa(n,e),a=i[0],o=i[1],s=i[2],c=[{source:`start`,target:`edgeStart`,position:a.position,line:t.start},{source:`end`,target:`edgeEnd`,position:s.position,line:t.end},{source:`start`,target:`center`,position:o.position,line:t.start},{source:`center`,target:`center`,position:o.position,line:t.center},{source:`end`,target:`center`,position:o.position,line:t.end}],l=null,u=1/0;for(let e of c){let t=e.line-e.position,n=Math.abs(t);n<=r&&n<u&&(l={source:e.source,target:e.target,position:e.position,delta:t,distance:n},u=n)}return l}function la(e){let t=e.locked??e.geometry?.locked??mi(e.box),n=yi(e.box,t),r=gi(e.geometry?.scene),i={box:n,guides:[]},a=typeof e.tolerance==`number`&&Number.isFinite(e.tolerance)?e.tolerance:8;if(!(a>0))return i;let o=hi(e.geometry?.width,0),s=hi(e.geometry?.height,0),c=hi(e.geometry?.rotation,0),l=ra(na(e.geometry?.corners,o,s,c)),u=a/l.x,d=a/l.y,f=xi(n,r,t),p=f.x,m=f.y,h=p+f.width,g=m+f.height,_=Er(n.anchor),v=e.kind??`move`,y=e.region??`body`;if(v===`move`){let e=ca(`x`,{start:p,center:f.centerX,end:h,size:r.width},r,u),a=ca(`y`,{start:m,center:f.centerY,end:g,size:r.height},r,d);if(!e&&!a)return i;let o=e?-e.delta:0,s=a?-a.delta:0,c=aa(n.anchor,{left:p+o,top:m+s,width:f.width,height:f.height},r,t,n),l=[];return e&&l.push({axis:`x`,position:e.position,target:e.target,source:e.source}),a&&l.push({axis:`y`,position:a.position,target:a.target,source:a.source}),{box:c,guides:l}}let b=ua(y),x=b.left,S=b.right,C=b.top,w=b.bottom,T=x||S,E=C||w;if(!T&&!E)return i;let D=oa(r,`x`),O=oa(r,`y`),k=T?sa(x?p:h,D,u):null,A=E?sa(C?m:g,O,d):null;if(!k&&!A)return i;let j=(e,t,n)=>({axis:e,position:t.position,target:t.target,source:n}),M=x?`start`:`end`,N=C?`start`:`end`;if(!t){let e=p,t=m,a=f.width,o=f.height,s=null,c=null;if(k&&T){let t,n;if(_.x===.5){let e=f.centerX,r=S?k.position-e:e-k.position;n=Math.max(1,2*r),t=e-n/2}else x?(n=Math.max(1,h-k.position),t=h-n):(n=Math.max(1,k.position-p),t=p);let r=x?t:t+n;Math.abs(r-k.position)<=1e-6&&(e=t,a=n,s=j(`x`,k,M))}if(A&&E){let e,n;if(_.y===.5){let t=f.centerY,r=w?A.position-t:t-A.position;n=Math.max(1,2*r),e=t-n/2}else C?(n=Math.max(1,g-A.position),e=g-n):(n=Math.max(1,A.position-m),e=m);let r=C?e:e+n;Math.abs(r-A.position)<=1e-6&&(t=e,o=n,c=j(`y`,A,N))}return!s&&!c?i:{box:aa(n.anchor,{left:e,top:t,width:a,height:o},r,!1,n),guides:[s,c].filter(e=>e!==null)}}let P=null;if(k&&T){if(_.x===.5){let e=f.centerX;P=S?2*(k.position-e):2*(e-k.position)}else P=x?h-k.position:k.position-p}let F=null;if(A&&E){if(_.y===.5){let e=f.centerY;F=w?2*(A.position-e):2*(e-A.position)}else F=C?g-A.position:A.position-m}let ee=[];if(P!==null&&ee.push(P),F!==null&&ee.push(F),ee.length===0)return i;let I=Math.max(1,...ee.map(e=>hi(e,1))),L,te;L=_.x===.5?f.centerX-I/2:x?h-I:S||_.x===0?p:h-I,te=_.y===.5?f.centerY-I/2:C?g-I:w||_.y===0?m:g-I;let ne=[];if(k&&P!==null){let e=x?L:L+I;Math.abs(e-k.position)<=1e-6&&ne.push(j(`x`,k,M))}if(A&&F!==null){let e=C?te:te+I;Math.abs(e-A.position)<=1e-6&&ne.push(j(`y`,A,N))}return ne.length===0?i:{box:aa(n.anchor,{left:L,top:te,width:I,height:I},r,!0,n),guides:ne}}function ua(e){return{left:e===`w`||e===`nw`||e===`sw`,right:e===`e`||e===`ne`||e===`se`,top:e===`n`||e===`nw`||e===`ne`,bottom:e===`s`||e===`sw`||e===`se`}}function da(e){let t=e.locked??e.geometry?.locked??mi(e.box),n=yi(e.box,t);if(!_i(e.from)||!_i(e.to))return{box:n,guides:[]};let r=gi(e.geometry?.scene),i=xi(n,r,t),a=na(e.geometry?.corners,hi(e.geometry?.width,i.width),hi(e.geometry?.height,i.height),hi(e.geometry?.rotation,i.rotation)),o={x:e.to.x-e.from.x,y:e.to.y-e.from.y},s=o,c=a.toLocal(o);c&&(s=a.toScene(c));let l=Er(n.anchor),u=ei(n.anchor),d=i.x+l.x*i.width,f=i.y+l.y*i.height,p=d+s.x,m=f+s.y,h=u.x*(p-l.x*r.width),g=u.y*(m-l.y*r.height),_=ia(h,r.width,n.x,0),v=ia(g,r.height,n.y,0),y;if(t){let e=n;y={anchor:n.anchor,x:_,y:v,size:e.size}}else{let e=n;y={anchor:n.anchor,x:_,y:v,width:e.width,height:e.height}}return e.snap===!1?{box:y,guides:[]}:la({box:y,geometry:{...e.geometry,scene:r,locked:t},kind:`move`,tolerance:e.snapTolerance,locked:t})}function fa(e){let t=e.locked??e.geometry?.locked??mi(e.box),n=yi(e.box,t),r=e.region;if(r===`body`||!_i(e.from)||!_i(e.to))return{box:n,guides:[]};let i=gi(e.geometry?.scene),a=xi(n,i,t),o=a.width,s=a.height,c=hi(e.geometry?.rotation,a.rotation),l=na(e.geometry?.corners,o,s,c),u=l.toLocal({x:e.to.x-e.from.x,y:e.to.y-e.from.y});if(!l.valid||!u)return{box:n,guides:[]};let d=u.x,f=u.y,p=ua(r),m=p.left||p.right,h=p.top||p.bottom,g=Er(n.anchor),_=g.x===.5,v=g.y===.5,y,b,x,S;if(t){let e=[];if(m){let t=p.left?-d:d;e.push(_?o+2*t:o+t)}if(h){let t=p.top?-f:f;e.push(v?s+2*t:s+t)}let t=e.length>0?Math.max(1,...e.map(e=>hi(e,1))):o;y=_?o/2-t/2:m?p.left?o-t:0:g.x===0?0:o-t,b=v?s/2-t/2:h?p.top?s-t:0:g.y===0?0:s-t,S=x=t}else{if(b=y=0,x=o,S=s,m){if(_){let e=p.left?-d:d;x=Math.max(1,o+2*e),y=o/2-x/2}else p.left?(x=Math.max(1,o-d),y=o-x):(x=Math.max(1,o+d),y=0)}if(h){if(v){let e=p.top?-f:f;S=Math.max(1,s+2*e),b=s/2-S/2}else p.top?(S=Math.max(1,s-f),b=s-S):(S=Math.max(1,s+f),b=0)}}let C={x:o/2,y:s/2},w={x:y+x/2,y:b+S/2},T={x:w.x-C.x,y:w.y-C.y},E=l.toScene(T),D=a.centerX+E.x,O=a.centerY+E.y,k=D-x/2,A=O-S/2,j=aa(n.anchor,{left:k,top:A,width:x,height:S},i,t,n);return e.snap===!1?{box:j,guides:[]}:la({box:j,geometry:{...e.geometry,scene:i,locked:t},kind:`resize`,region:r,tolerance:e.snapTolerance,locked:t})}var pa=[`solid`,`dotted`,`corners`],ma=`solid`,ha=`#f4f6ff`,ga=.4,_a=.5;function va(e){if(e===!1||e==null)return null;let t=e===!0||typeof e!=`object`?{}:e,n=pa.includes(t.style)?t.style:ma,r=typeof t.thickness==`number`&&Number.isFinite(t.thickness)?Math.min(16,Math.max(1,t.thickness)):2,i=P(t.color??`#f4f6ff`,ha),a=t.resizeCursor===!0;return{style:n,thickness:r,color:i,stroke:F(i,.5),resizeCursor:a}}function ya(e,t){let n=Number.isFinite(e)?Math.max(0,e):0,r=Number.isFinite(t)?Math.max(0,t):0;return[{x:0,y:0},{x:n,y:0},{x:n,y:r},{x:0,y:r}]}function ba(e){if(typeof e!=`string`)return e;let t=/^rgba?\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)(?:\s*,\s*([+-]?\d*\.?\d+))?\s*\)$/.exec(e.trim());if(!t)return e;let n=Math.min(255,Math.max(0,Number(t[1]))),r=Math.min(255,Math.max(0,Number(t[2]))),i=Math.min(255,Math.max(0,Number(t[3]))),a=t[4]===void 0?1:Math.min(1,Math.max(0,Number(t[4])));if(![n,r,i,a].every(Number.isFinite))return e;let o=.2126*n+.7152*r+.0722*i,s=e=>Math.round(e*.5+o*_a),c=Math.round(a*ga*1e3)/1e3;return`rgba(${s(n)}, ${s(r)}, ${s(i)}, ${c.toFixed(3)})`}function xa(e){if(!Number.isFinite(e))return 0;let t=Math.round(e*1e3)/1e3;return Object.is(t,-0)?0:t}function Sa(e){return String(xa(e))}function Ca(e){return[0,1,2,3].map(t=>{let n=e[t];return{x:xa(n?.x??0),y:xa(n?.y??0)}})}function wa(e,t,n,r,i){let a=Math.max(0,n)/2,o=Math.max(0,r)/2,s=i*Math.PI/180,c=Math.cos(s),l=Math.sin(s),u=(n,r)=>({x:xa(e+n*c-r*l),y:xa(t+n*l+r*c)});return[u(-a,-o),u(a,-o),u(a,o),u(-a,o)]}function Ta(e){let[t,n,r,i]=Ca(e);return`M ${Sa(t.x)} ${Sa(t.y)} L ${Sa(n.x)} ${Sa(n.y)} L ${Sa(r.x)} ${Sa(r.y)} L ${Sa(i.x)} ${Sa(i.y)} Z`}function Ea(e,t){let n=Ca(e),r=Math.max(8,Math.min(24,Math.max(0,xa(t))*4));return n.map((e,t)=>{let i=n[(t+3)%4],a=n[(t+1)%4],o=i.x-e.x,s=i.y-e.y,c=a.x-e.x,l=a.y-e.y,u=Math.hypot(o,s),d=Math.hypot(c,l),f=Math.min(r,u/2),p=Math.min(r,d/2);if(u<=1e-9&&d<=1e-9)return`M ${Sa(e.x)} ${Sa(e.y)}`;let m=u>1e-9?{x:e.x+o/u*f,y:e.y+s/u*f}:e,h=d>1e-9?{x:e.x+c/d*p,y:e.y+l/d*p}:e;return`M ${Sa(m.x)} ${Sa(m.y)} L ${Sa(e.x)} ${Sa(e.y)} L ${Sa(h.x)} ${Sa(h.y)}`}).join(` `)}function eo(e,t){if(e!==`dotted`)return null;let n=Math.max(1,xa(t)*.6),r=Math.max(2,xa(t)*1.8);return`${Sa(n)} ${Sa(r)}`}function to(e){let t=Math.max(1,xa(e.thickness)),n=Ca(Array.isArray(e.corners)&&e.corners.length===4?e.corners:wa(e.centerX,e.centerY,e.width,e.height,e.rotation)),r=e.style===`corners`?Ea(n,t):Ta(n),i=eo(e.style,t);return{scope:e.scope===`scene`?`scene`:`layer`,layerId:e.layerId,style:e.style,d:r,color:e.color,thickness:t,dashArray:i,lineCap:e.style===`dotted`?`round`:`butt`}}var no=.02,ro=.01;function io(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function ao(e){return typeof e==`number`&&Number.isFinite(e)?e:null}function oo(e,t,n){return Math.min(n,Math.max(t,e))}function so(e,t,n,r){let i=io(e,t);return Math.min(r,Math.max(n,Math.floor(i)))}function co(e,t){let n=Math.max(0,Math.floor(e.length)),r=io(t.level,0),i=Math.min(n,so(t.start,0,0,n)),a=Math.max(i,Math.min(n,so(t.end,n,0,n)));return{direction:t.direction===`falling`?`falling`:`rising`,level:r,hysteresis:Math.max(0,io(t.hysteresis,no)),noiseGate:Math.max(0,io(t.noiseGate,ro)),start:i,end:a,select:t.select===`last`?`last`:`first`,minPosition:-1/0,maxPosition:1/0}}function lo(e,t){let{start:n,end:r,level:i,hysteresis:a,noiseGate:o,direction:s}=t;if(r-n<2)return null;if(o>0){let t=0;for(let a=n;a<r;a+=1){let n=ao(e[a]);if(n===null)continue;let r=Math.abs(n-i);r>t&&(t=r)}if(t<o)return null}let c=!1,l=-1/0,u=null;for(let o=n;o<r-1;o+=1){let n=ao(e[o]),r=ao(e[o+1]);if(n===null||r===null)c=!1;else if(s===`rising`){if(n<=i-a&&(c=!0),c&&n<=i&&r>=i&&(n<i||r>i)){let e=oo((i-n)/(r-n),0,1),a=o+e;if(c=!1,a>l+1e-9&&a>=t.minPosition&&a<=t.maxPosition&&(l=a,u={direction:s,level:i,position:a,index:o,fraction:e},t.select===`first`))return u}}else if(n>=i+a&&(c=!0),c&&n>=i&&r<=i&&(n>i||r<i)){let e=oo((i-n)/(r-n),0,1),a=o+e;if(c=!1,a>l+1e-9&&a>=t.minPosition&&a<=t.maxPosition&&(l=a,u={direction:s,level:i,position:a,index:o,fraction:e},t.select===`first`))return u}}return u}function uo(e,t,n,r){let i=Math.max(0,Math.floor(e.length)),a=Math.max(1,Math.floor(io(n,Math.max(1,i)))),o=Math.max(1,Math.floor(io(r,a))),s=new Float32Array(o),c=io(t,0),l=Math.max(0,a-1),u=i-1;for(let t=0;t<o;t+=1){let n=c+(o===1?0:t/(o-1)*l);if(n<0||n>u)continue;let r=Math.floor(n),i=Math.min(r+1,u),a=n-r,d=ao(e[r])??0,f=d+((ao(e[i])??0)-d)*a;s[t]=Number.isFinite(f)?f:0}return s}function fo(e,t={}){let n=Math.max(0,Math.floor(e.length)),r=t.direction===`off`?`off`:t.direction===`falling`?`falling`:`rising`,i=Math.max(1,Math.floor(io(t.windowLength,n))),a=Math.max(1,Math.floor(io(t.points,i))),o=oo(io(t.position,0),0,1);if(r===`off`)return{found:!1,direction:`off`,crossing:null,triggerPosition:null,start:0,windowLength:i,points:a,samples:uo(e,0,i,a)};let s=Math.max(0,i-1),c=o*s,l=Math.max(c,n-1-(1-o)*s),u=co(e,{...t,direction:r});u.minPosition=c,u.maxPosition=l;let d=lo(e,u);if(d){let t=d.position-o*s;return{found:!0,direction:r,crossing:d,triggerPosition:d.position,start:t,windowLength:i,points:a,samples:uo(e,t,i,a)}}let f=t.fallback===`start`?0:(n-i)/2;return{found:!1,direction:r,crossing:null,triggerPosition:null,start:f,windowLength:i,points:a,samples:uo(e,f,i,a)}}function po(e){return e}function mo(e){if(typeof e!=`object`||!e||Array.isArray(e)||ArrayBuffer.isView(e))return!1;let t=Reflect.getPrototypeOf(e);return t===Object.prototype||t===null}function ho(e){if(Array.isArray(e))return e.map(e=>ho(e));if(ArrayBuffer.isView(e)||!mo(e))return e;let t={};for(let[n,r]of Object.entries(e))t[n]=ho(r);return t}function go(e,t){if(mo(e)&&mo(t)){let n={},r=new Set([...Object.keys(e),...Object.keys(t)]);for(let i of r){let r=Object.prototype.hasOwnProperty.call(t,i),a=Object.prototype.hasOwnProperty.call(e,i);r?n[i]=a?go(e[i],t[i]):ho(t[i]):a&&(n[i]=ho(e[i]))}return n}return ho(t)}function _o(e,t){let n=mo(e)?e:{},r={...n};if(t)try{let e=t(n);mo(e)&&(r={...r,...e})}catch{r={...n}}return r}function vo(e,t){let n=_o(t,e.validate);return go(e.defaults,n)}function yo(e,t){if(!e)return{};let n=_o(t,e.validate),r=go(e.defaults,n);return e.resolve?e.resolve(r):r}function bo(e,t){if(!e)return{};let n=_o(t,e.validate);return go(e.defaults,n)}function xo(e){return ho(e)}function So(){return{view:null,key:``}}function Co(e,t){if(!e?.spectrum)return null;try{return he(e.spectrum(t))}catch{return null}}function wo(e,t,n,r){let i=Co(n,r);if(!i){e.view&&t.releaseView(e.view),e.view=null,e.key=``;return}let a=ve(i);e.view&&e.key===a||(e.view&&t.releaseView(e.view),e.view=t.view(i),e.key=a)}var To=class{#e=new Map;register(e){if(!e||typeof e.type!=`string`||e.type.length===0)throw Error(`Layer definition needs a non-empty type`);if(typeof e.create!=`function`)throw Error(`Layer ${e.type} needs a create function`);if(this.#e.has(e.type))throw Error(`Layer type "${e.type}" is already registered`);return this.#e.set(e.type,e),this}get(e){return this.#e.get(e)}has(e){return this.#e.has(e)}types(){return[...this.#e.keys()]}list(){return[...this.#e.values()]}};function Eo(){return typeof performance<`u`&&typeof performance.now==`function`?performance.now()/1e3:Date.now()/1e3}var es=class{#e;#t;#n;#r;#i=!1;#a=!1;#o=1;#s=0;#c=0;#l=0;#u=0;constructor(e,t={}){this.#e=e,this.#t=t.now??Eo,this.#n=typeof t.seekThreshold==`number`&&Number.isFinite(t.seekThreshold)&&t.seekThreshold>0?t.seekThreshold:.35,this.#r=typeof t.correctionTau==`number`&&Number.isFinite(t.correctionTau)&&t.correctionTau>0?t.correctionTau:.75}playing(){return!!this.#e.playing()}time(){let e=this.#t(),t=Number.isFinite(e)?e:this.#u,n=this.playing(),r=this.#e.playbackRate?.()??1,i=Number.isFinite(r)&&r>=0?r:1,a=this.#e.time(),o=Number.isFinite(a)?Math.max(0,a):NaN;if(!this.#i){let e=Number.isFinite(o)?o:0;return this.#i=!0,this.#a=n,this.#o=i,this.#s=e,this.#c=t,this.#l=e,this.#u=t,e}if(!n){let e=Number.isFinite(o)?o:this.#d(t,this.#o);return this.#a=!1,this.#o=i,Number.isFinite(o)&&(this.#s=o),this.#l=e,this.#u=t,e}if(!Number.isFinite(o))return this.#a=!0,this.#l=this.#d(t,this.#o),this.#u=t,this.#l;if(!this.#a)return this.#a=!0,this.#o=i,this.#s=o,this.#c=t,this.#l=o,this.#u=t,o;let s=this.#d(t,this.#o);if(Math.abs(i-this.#o)>1e-9&&(this.#l=s,this.#u=t,this.#o=i,s=this.#l),Math.abs(o-this.#s)>1e-7){let e=o-s;if(o<this.#s-.01||Math.abs(e)>this.#n)return this.#l=o,this.#u=t,this.#s=o,this.#c=t,o;let n=Math.max(0,t-this.#c),r=1-Math.exp(-n/this.#r),i=Math.max(0,s+e*r);return this.#l=i,this.#u=t,this.#s=o,this.#c=t,i}return Math.max(0,s)}#d(e,t){let n=e-this.#u;return!Number.isFinite(n)||n<=0?this.#l:this.#l+n*t}};function ts(e,t={}){return new es(e,t)}function ns(e){if(!Number.isFinite(e))return ce;let t=2**Math.round(Math.log2(Math.max(32,Math.min(32768,e))));return Math.min(32768,Math.max(32,t))}var rs=class{#e;#t;#n;#r;#i;#a;#o;#s;#c;#l;#u;#d;#f;#p;#m;#h;#g=!1;constructor(e){this.#e=e.context,this.#t=e.source,this.#c=ns(e.fftSize??16384),this.#s=e.onDispose,this.#a=this.#e.createChannelSplitter(2),this.#n=this.#e.createAnalyser(),this.#r=this.#e.createAnalyser(),this.#i=this.#e.createAnalyser();for(let e of[this.#n,this.#r,this.#i])e.fftSize=this.#c,e.smoothingTimeConstant=0,e.minDecibels=-140,e.maxDecibels=0;e.destination?(this.#t.connect(e.destination),this.#o=e.destination):this.#o=null,this.#t.connect(this.#n),this.#t.connect(this.#a),this.#a.connect(this.#r,0),this.#a.connect(this.#i,1);let t=this.#c/2;this.#l=new Float32Array(t),this.#u=new Float32Array(t),this.#d=new Float32Array(t),this.#f=new Float32Array(this.#c),this.#p=new Float32Array(this.#c),this.#m=new Float32Array(this.#c),this.#h={sampleRate:this.#e.sampleRate,fftSize:this.#c,mixDb:this.#l,leftDb:this.#u,rightDb:this.#d,mixWave:this.#f,leftWave:this.#p,rightWave:this.#m}}get sampleRate(){return this.#e.sampleRate}get fftSize(){return this.#c}#_(){let e=this.#c/2;this.#l.length!==e&&(this.#l=new Float32Array(e),this.#u=new Float32Array(e),this.#d=new Float32Array(e)),this.#f.length!==this.#c&&(this.#f=new Float32Array(this.#c),this.#p=new Float32Array(this.#c),this.#m=new Float32Array(this.#c)),this.#h={sampleRate:this.#e.sampleRate,fftSize:this.#c,mixDb:this.#l,leftDb:this.#u,rightDb:this.#d,mixWave:this.#f,leftWave:this.#p,rightWave:this.#m}}setFftSize(e){let t=ns(e);if(t!==this.#c){this.#c=t;for(let e of[this.#n,this.#r,this.#i])e.fftSize=t;this.#_()}}read(){return this.#g||(this.#n.getFloatFrequencyData(this.#l),this.#r.getFloatFrequencyData(this.#u),this.#i.getFloatFrequencyData(this.#d),this.#n.getFloatTimeDomainData(this.#f),this.#r.getFloatTimeDomainData(this.#p),this.#i.getFloatTimeDomainData(this.#m)),this.#h}dispose(){if(!this.#g){this.#g=!0;try{this.#t.disconnect(this.#n),this.#t.disconnect(this.#a),this.#o&&this.#t.disconnect(this.#o)}catch{}this.#a.disconnect(),this.#n.disconnect(),this.#r.disconnect(),this.#i.disconnect(),this.#s?.()}}};function is(e,t={}){let n=t.context===void 0,r=t.context??new AudioContext({latencyHint:`interactive`}),i=!1,a=()=>{n&&!i&&(i=!0,r.state!==`closed`&&r.close().catch(()=>void 0))},o=null,s=null;try{s=new rs({context:r,source:r.createMediaElementSource(e),destination:r.destination,fftSize:t.fftSize??16384,onDispose:()=>{o&&e.removeEventListener(`play`,o),a()}});let n=ts({time:()=>e.currentTime,playing:()=>!e.paused&&!e.ended&&!e.seeking,playbackRate:()=>e.playbackRate}),i=new _r(s,{...t,clock:t.clock??n});return o=()=>{r.state!==`running`&&r.resume().catch(()=>void 0)},e.addEventListener(`play`,o),e.paused||o(),i}catch(t){if(o&&e.removeEventListener(`play`,o),s)try{s.dispose()}catch{}throw a(),t}}var as=.25,os=[`left`,`middle`,`right`],ss=[`shift`,`ctrl`,`alt`],cs=[`left`],ls=function(){let e={};for(let t of os){e[t]={button:t,shift:!1,ctrl:!1,alt:!1};for(let n of ss)e[`${n}_${t}`]={button:t,shift:n===`shift`,ctrl:n===`ctrl`,alt:n===`alt`}}return e}();function us(e){let t=Array.isArray(e)?e:e==null?[]:[e],n=[];for(let e of t)typeof e==`string`&&ls[e]&&n.push(e);return n.length>0?n:[...cs]}function ds(e,t){if(e.length!==t.length)return!1;for(let n=0;n<e.length;n+=1)if(e[n]!==t[n])return!1;return!0}function fs(e,t){let n=ls[e];if(!n)return!1;let r=os.indexOf(n.button);return t.button===r&&!!t.shiftKey===n.shift&&!!t.ctrlKey===n.ctrl&&!!t.altKey===n.alt}function ps(e,t){return us(e).some(e=>fs(e,t))}function ms(e,t){let n=!!t.shiftKey,r=!!t.ctrlKey,i=!!t.altKey;for(let t of e){let e=ls[t];if(e&&(e.shift||e.ctrl||e.alt)&&e.shift===n&&e.ctrl===r&&e.alt===i)return!0}return!1}function hs(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function gs(e){let t=((e+180)%360+360)%360-180,n=t===-180?180:t;return Object.is(n,-0)?0:n}function _s(e){return Math.min(85,Math.max(-85,e))}function vs(e){return Math.min(4,Math.max(as,e))}function ys(e,t=!1){let n=typeof t==`boolean`&&t,r=n,i={};e===!0?r=!0:e===!1?r=!1:e&&typeof e==`object`&&(i=e,r=typeof i.enabled==`boolean`?i.enabled:n);let a=i.angle&&typeof i.angle==`object`?i.angle:{},o=gs(hs(a.yaw,-20)),s=_s(hs(a.pitch,28)),c=vs(hs(i.zoom,1)),l=typeof i.rotate!=`boolean`||i.rotate,u=typeof i.zoomControl!=`boolean`||i.zoomControl,d=us(i.rotateButton);return{enabled:r,angle:{yaw:o,pitch:s},zoom:c,rotate:l,zoomControl:u,rotateButton:d}}function bs(e,t){let n=e*Math.PI/180,r=t*Math.PI/180,i=Math.cos(r);return{x:Math.sin(n)*i,y:Math.sin(r),z:Math.cos(n)*i}}function xs(e,t,n=1e-7){let r=t.length;if(r<3)return!1;let i=0,a=!1;for(let o=0;o<r;o+=1){let s=t[o],c=t[(o+1)%r],l=(c.x-s.x)*(e.y-s.y)-(c.y-s.y)*(e.x-s.x);if(Math.abs(l)<=n)continue;let u=l>0?1:-1;if(i===0)i=u,a=!0;else if(i!==u)return!1}return a}function Ss(e,t){let[n,r,,i]=t,a=r.x-n.x,o=r.y-n.y,s=i.x-n.x,c=i.y-n.y,l=a*c-o*s;if(!Number.isFinite(l)||Math.abs(l)<1e-9)return null;let u=e.x-n.x,d=e.y-n.y,f=(u*c-d*s)/l,p=(a*d-o*u)/l;return!Number.isFinite(f)||!Number.isFinite(p)?null:{u:f,v:p}}function Cs(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}var ws=1e3,Ts=1001,Es=1002,ec=1003,tc=1004,nc=1005,rc=1006,ic=1007,ac=1008,oc=1009,sc=1010,cc=1011,lc=1012,uc=1013,dc=1014,fc=1015,pc=1016,mc=1017,hc=1018,gc=1020,_c=35902,vc=35899,yc=1021,bc=1022,xc=1023,Sc=1026,Cc=1027,wc=1028,Tc=1029,Ec=1030,el=1031,tl=1033,nl=33776,rl=33777,il=33778,al=33779,ol=35840,sl=35841,cl=35842,ll=35843,ul=36196,dl=37492,fl=37496,pl=37488,ml=37489,hl=37490,gl=37491,_l=37808,vl=37809,yl=37810,bl=37811,xl=37812,Sl=37813,Cl=37814,wl=37815,Tl=37816,El=37817,eu=37818,tu=37819,nu=37820,ru=37821,iu=36492,au=36494,ou=36495,su=36283,cu=36284,lu=36285,uu=36286,du=2300,fu=2301,pu=2302,mu=2303,hu=2400,gu=2401,_u=2402,vu=3200,yu=`srgb`,bu=`srgb-linear`,xu=`linear`,Su=`srgb`,Cu=7680,wu=35044,Tu=2e3;function Eu(e){for(let t=e.length-1;t>=0;--t)if(e[t]>=65535)return!0;return!1}function ed(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function td(e){return document.createElementNS(`http://www.w3.org/1999/xhtml`,e)}function nd(){let e=td(`canvas`);return e.style.display=`block`,e}var rd={};function id(...e){let t=`THREE.`+e.shift();console.log(t,...e)}function ad(e){let t=e[0];if(typeof t==`string`&&t.startsWith(`TSL:`)){let t=e[1];t&&t.isStackTrace?e[0]+=` `+t.getLocation():e[1]=`Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.`}return e}function H(...e){e=ad(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.warn(n.getError(t)):console.warn(t,...e)}}function U(...e){e=ad(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.error(n.getError(t)):console.error(t,...e)}}function od(...e){let t=e.join(` `);t in rd||(rd[t]=!0,H(...e))}function sd(e,t,n){return new Promise(function(r,i){function a(){switch(e.clientWaitSync(t,e.SYNC_FLUSH_COMMANDS_BIT,0)){case e.WAIT_FAILED:i();break;case e.TIMEOUT_EXPIRED:setTimeout(a,n);break;default:r()}}setTimeout(a,n)})}var cd={0:0,2:6,4:4,3:5,1:1,6:2,7:7,5:3},ld=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n!==void 0&&n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let r=n[e];if(r!==void 0){let e=r.indexOf(t);e!==-1&&r.splice(e,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let t=n.slice(0);for(let n=0,r=t.length;n<r;n++)t[n].call(this,e);e.target=null}}},ud=`00.01.02.03.04.05.06.07.08.09.0a.0b.0c.0d.0e.0f.10.11.12.13.14.15.16.17.18.19.1a.1b.1c.1d.1e.1f.20.21.22.23.24.25.26.27.28.29.2a.2b.2c.2d.2e.2f.30.31.32.33.34.35.36.37.38.39.3a.3b.3c.3d.3e.3f.40.41.42.43.44.45.46.47.48.49.4a.4b.4c.4d.4e.4f.50.51.52.53.54.55.56.57.58.59.5a.5b.5c.5d.5e.5f.60.61.62.63.64.65.66.67.68.69.6a.6b.6c.6d.6e.6f.70.71.72.73.74.75.76.77.78.79.7a.7b.7c.7d.7e.7f.80.81.82.83.84.85.86.87.88.89.8a.8b.8c.8d.8e.8f.90.91.92.93.94.95.96.97.98.99.9a.9b.9c.9d.9e.9f.a0.a1.a2.a3.a4.a5.a6.a7.a8.a9.aa.ab.ac.ad.ae.af.b0.b1.b2.b3.b4.b5.b6.b7.b8.b9.ba.bb.bc.bd.be.bf.c0.c1.c2.c3.c4.c5.c6.c7.c8.c9.ca.cb.cc.cd.ce.cf.d0.d1.d2.d3.d4.d5.d6.d7.d8.d9.da.db.dc.dd.de.df.e0.e1.e2.e3.e4.e5.e6.e7.e8.e9.ea.eb.ec.ed.ee.ef.f0.f1.f2.f3.f4.f5.f6.f7.f8.f9.fa.fb.fc.fd.fe.ff`.split(`.`),dd=Math.PI/180,fd=180/Math.PI;function pd(){let e=Math.random()*0xffffffff|0,t=Math.random()*0xffffffff|0,n=Math.random()*0xffffffff|0,r=Math.random()*0xffffffff|0;return(ud[e&255]+ud[e>>8&255]+ud[e>>16&255]+ud[e>>24&255]+`-`+ud[t&255]+ud[t>>8&255]+`-`+ud[t>>16&15|64]+ud[t>>24&255]+`-`+ud[n&63|128]+ud[n>>8&255]+`-`+ud[n>>16&255]+ud[n>>24&255]+ud[r&255]+ud[r>>8&255]+ud[r>>16&255]+ud[r>>24&255]).toLowerCase()}function W(e,t,n){return Math.max(t,Math.min(n,e))}function md(e,t){return(e%t+t)%t}function hd(e,t,n){return(1-n)*e+n*t}function gd(e){return 2**Math.floor(Math.log(e)/Math.LN2)}function _d(e){switch(e.constructor){case Uint32Array:return 0xffffffff;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 0x7fffffff;case Int16Array:return 32767;case Int8Array:return 127}}function vd(e,t){if(t.constructor===Float32Array)return e;let n=_d(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.max(e/n,-1)}function yd(e,t){if(t.constructor===Float32Array)return e;let n=_d(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.round(e*n)}var G=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw Error(`THREE.Vector2: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw Error(`THREE.Vector2: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(W(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),i=this.x-e.x,a=this.y-e.y;return this.x=i*n-a*r+e.x,this.y=i*r+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},bd=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,i,a,o){let s=n[r+0],c=n[r+1],l=n[r+2],u=n[r+3],d=i[a+0],f=i[a+1],p=i[a+2],m=i[a+3];if(u!==m||s!==d||c!==f||l!==p){let e=s*d+c*f+l*p+u*m;e<0&&(d=-d,f=-f,p=-p,m=-m,e=-e);let t=1-o;if(e<.9995){let n=Math.acos(e),r=Math.sin(n);t=Math.sin(t*n)/r,o=Math.sin(o*n)/r,s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o}else{s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o;let e=1/Math.sqrt(s*s+c*c+l*l+u*u);s*=e,c*=e,l*=e,u*=e}}e[t]=s,e[t+1]=c,e[t+2]=l,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,r,i,a){let o=n[r],s=n[r+1],c=n[r+2],l=n[r+3],u=i[a],d=i[a+1],f=i[a+2],p=i[a+3];return e[t]=o*p+l*u+s*f-c*d,e[t+1]=s*p+l*d+c*u-o*f,e[t+2]=c*p+l*f+o*d-s*u,e[t+3]=l*p-o*u-s*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,i=e._z,a=e._order,o=Math.cos,s=Math.sin,c=o(n/2),l=o(r/2),u=o(i/2),d=s(n/2),f=s(r/2),p=s(i/2);switch(a){case`XYZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`YXZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`ZXY`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`ZYX`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`YZX`:this._x=d*l*u+c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u-d*f*p;break;case`XZY`:this._x=d*l*u-c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u+d*f*p;break;default:H(`Quaternion: .setFromEuler() encountered an unknown order: `+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],i=t[8],a=t[1],o=t[5],s=t[9],c=t[2],l=t[6],u=t[10],d=n+o+u;if(d>0){let e=.5/Math.sqrt(d+1);this._w=.25/e,this._x=(l-s)*e,this._y=(i-c)*e,this._z=(a-r)*e}else if(n>o&&n>u){let e=2*Math.sqrt(1+n-o-u);this._w=(l-s)/e,this._x=.25*e,this._y=(r+a)/e,this._z=(i+c)/e}else if(o>u){let e=2*Math.sqrt(1+o-n-u);this._w=(i-c)/e,this._x=(r+a)/e,this._y=.25*e,this._z=(s+l)/e}else{let e=2*Math.sqrt(1+u-n-o);this._w=(a-r)/e,this._x=(i+c)/e,this._y=(s+l)/e,this._z=.25*e}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(W(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x*=e,this._y*=e,this._z*=e,this._w*=e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=t._x,s=t._y,c=t._z,l=t._w;return this._x=n*l+a*o+r*c-i*s,this._y=r*l+a*s+i*o-n*c,this._z=i*l+a*c+n*s-r*o,this._w=a*l-n*o-r*s-i*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,r=-r,i=-i,a=-a,o=-o);let s=1-t;if(o<.9995){let e=Math.acos(o),c=Math.sin(e);s=Math.sin(s*e)/c,t=Math.sin(t*e)/c,this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this._onChangeCallback()}else this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),i=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),i*Math.sin(t),i*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},K=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw Error(`THREE.Vector3: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error(`THREE.Vector3: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Sd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Sd.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6]*r,this.y=i[1]*t+i[4]*n+i[7]*r,this.z=i[2]*t+i[5]*n+i[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=e.elements,a=1/(i[3]*t+i[7]*n+i[11]*r+i[15]);return this.x=(i[0]*t+i[4]*n+i[8]*r+i[12])*a,this.y=(i[1]*t+i[5]*n+i[9]*r+i[13])*a,this.z=(i[2]*t+i[6]*n+i[10]*r+i[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,i=e.x,a=e.y,o=e.z,s=e.w,c=2*(a*r-o*n),l=2*(o*t-i*r),u=2*(i*n-a*t);return this.x=t+s*c+a*u-o*l,this.y=n+s*l+o*c-i*u,this.z=r+s*u+i*l-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[4]*n+i[8]*r,this.y=i[1]*t+i[5]*n+i[9]*r,this.z=i[2]*t+i[6]*n+i[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this.z=W(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this.z=W(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,i=e.z,a=t.x,o=t.y,s=t.z;return this.x=r*s-i*o,this.y=i*a-n*s,this.z=n*o-r*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return xd.copy(this).projectOnVector(e),this.sub(xd)}reflect(e){return this.sub(xd.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(W(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},xd=new K,Sd=new bd,q=class{static{this.prototype.isMatrix3=!0}constructor(e,t,n,r,i,a,o,s,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c)}set(e,t,n,r,i,a,o,s,c){let l=this.elements;return l[0]=e,l[1]=r,l[2]=o,l[3]=t,l[4]=i,l[5]=s,l[6]=n,l[7]=a,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[3],s=n[6],c=n[1],l=n[4],u=n[7],d=n[2],f=n[5],p=n[8],m=r[0],h=r[3],g=r[6],_=r[1],v=r[4],y=r[7],b=r[2],x=r[5],S=r[8];return i[0]=a*m+o*_+s*b,i[3]=a*h+o*v+s*x,i[6]=a*g+o*y+s*S,i[1]=c*m+l*_+u*b,i[4]=c*h+l*v+u*x,i[7]=c*g+l*y+u*S,i[2]=d*m+f*_+p*b,i[5]=d*h+f*v+p*x,i[8]=d*g+f*y+p*S,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8];return t*a*l-t*o*c-n*i*l+n*o*s+r*i*c-r*a*s}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=l*a-o*c,d=o*s-l*i,f=c*i-a*s,p=t*u+n*d+r*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let m=1/p;return e[0]=u*m,e[1]=(r*c-l*n)*m,e[2]=(o*n-r*a)*m,e[3]=d*m,e[4]=(l*t-r*s)*m,e[5]=(r*i-o*t)*m,e[6]=f*m,e[7]=(n*s-c*t)*m,e[8]=(a*t-n*i)*m,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,i,a,o){let s=Math.cos(i),c=Math.sin(i);return this.set(n*s,n*c,-n*(s*a+c*o)+a+e,-r*c,r*s,-r*(-c*a+s*o)+o+t,0,0,1),this}scale(e,t){return od(`Matrix3: .scale() is deprecated. Use .makeScale() instead.`),this.premultiply(Cd.makeScale(e,t)),this}rotate(e){return od(`Matrix3: .rotate() is deprecated. Use .makeRotation() instead.`),this.premultiply(Cd.makeRotation(-e)),this}translate(e,t){return od(`Matrix3: .translate() is deprecated. Use .makeTranslation() instead.`),this.premultiply(Cd.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<9;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Cd=new q,wd=new q().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Td=new q().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715),J=function(){let e={enabled:!0,workingColorSpace:bu,spaces:{},convert:function(e,t,n){return this.enabled===!1||t===n||!t||!n||(this.spaces[t].transfer===`srgb`&&(e.r=Ed(e.r),e.g=Ed(e.g),e.b=Ed(e.b)),this.spaces[t].primaries!==this.spaces[n].primaries&&(e.applyMatrix3(this.spaces[t].toXYZ),e.applyMatrix3(this.spaces[n].fromXYZ)),this.spaces[n].transfer===`srgb`&&(e.r=ef(e.r),e.g=ef(e.g),e.b=ef(e.b))),e},workingToColorSpace:function(e,t){return this.convert(e,this.workingColorSpace,t)},colorSpaceToWorking:function(e,t){return this.convert(e,t,this.workingColorSpace)},getPrimaries:function(e){return this.spaces[e].primaries},getTransfer:function(e){return e===``?xu:this.spaces[e].transfer},getToneMappingMode:function(e){return this.spaces[e].outputColorSpaceConfig.toneMappingMode||`standard`},getLuminanceCoefficients:function(e,t=this.workingColorSpace){return e.fromArray(this.spaces[t].luminanceCoefficients)},define:function(e){Object.assign(this.spaces,e)},_getMatrix:function(e,t,n){return e.copy(this.spaces[n].fromXYZ).multiply(this.spaces[t].toXYZ)},_getDrawingBufferColorSpace:function(e){return this.spaces[e].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(e=this.workingColorSpace){return this.spaces[e].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],r=[.3127,.329];return e.define({[bu]:{primaries:t,whitePoint:r,transfer:xu,toXYZ:wd,fromXYZ:Td,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:yu},outputColorSpaceConfig:{drawingBufferColorSpace:yu}},[yu]:{primaries:t,whitePoint:r,transfer:Su,toXYZ:wd,fromXYZ:Td,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:yu}}}),e}();function Ed(e){return e<.04045?e*.0773993808:(e*.9478672986+.0521327014)**2.4}function ef(e){return e<.0031308?e*12.92:1.055*e**.41666-.055}var tf,nf=class{static getDataURL(e,t=`image/png`){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>`u`)return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{tf===void 0&&(tf=td(`canvas`)),tf.width=e.width,tf.height=e.height;let t=tf.getContext(`2d`);e instanceof ImageData?t.putImageData(e,0,0):t.drawImage(e,0,0,e.width,e.height),n=tf}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap){let t=td(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`);n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),i=r.data;for(let e=0;e<i.length;e++)i[e]=Ed(i[e]/255)*255;return n.putImageData(r,0,0),t}if(e.data){let t=e.data.slice(0);for(let e=0;e<t.length;e++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[e]=Math.floor(Ed(t[e]/255)*255):t[e]=Ed(t[e]);return{data:t,width:e.width,height:e.height}}return H(`ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.`),e}},rf=0,af=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:rf++}),this.uuid=pd(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<`u`&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<`u`&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t===null?e.set(0,0,0):e.set(t.width||0,t.height||0,t.depth||0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:``},r=this.data;if(r!==null){let e;if(Array.isArray(r)){e=[];for(let t=0,n=r.length;t<n;t++)r[t].isDataTexture?e.push(of(r[t].image)):e.push(of(r[t]))}else e=of(r);n.url=e}return t||(e.images[this.uuid]=n),n}};function of(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap?nf.getDataURL(e):e.data?{data:Array.from(e.data),width:e.width,height:e.height,type:e.data.constructor.name}:(H(`Texture: Unable to serialize Texture.`),{})}var sf=0,cf=new K,lf=class e extends ld{constructor(t=e.DEFAULT_IMAGE,n=e.DEFAULT_MAPPING,r=Ts,i=Ts,a=rc,o=ac,s=xc,c=oc,l=e.DEFAULT_ANISOTROPY,u=``){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:sf++}),this.uuid=pd(),this.name=``,this.source=new af(t),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=r,this.wrapT=i,this.magFilter=a,this.minFilter=o,this.anisotropy=l,this.format=s,this.internalFormat=null,this.type=c,this.offset=new G(0,0),this.repeat=new G(1,1),this.center=new G(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new q,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(cf).x}get height(){return this.source.getSize(cf).y}get depth(){return this.source.getSize(cf).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){H(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?H(`Texture.setValues(): property '${t}' does not exist.`):r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:`Texture`,generator:`Texture.toJSON`},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:`dispose`})}transformUv(e){if(this.mapping!==300)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case ws:e.x-=Math.floor(e.x);break;case Ts:e.x=e.x<0?0:1;break;case Es:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x-=Math.floor(e.x)}if(e.y<0||e.y>1)switch(this.wrapT){case ws:e.y-=Math.floor(e.y);break;case Ts:e.y=e.y<0?0:1;break;case Es:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y-=Math.floor(e.y)}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};lf.DEFAULT_IMAGE=null,lf.DEFAULT_MAPPING=300,lf.DEFAULT_ANISOTROPY=1;var uf=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,r=1){this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw Error(`THREE.Vector4: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error(`THREE.Vector4: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w===void 0?1:e.w,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*r+a[12]*i,this.y=a[1]*t+a[5]*n+a[9]*r+a[13]*i,this.z=a[2]*t+a[6]*n+a[10]*r+a[14]*i,this.w=a[3]*t+a[7]*n+a[11]*r+a[15]*i,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,r,i,a=.01,o=.1,s=e.elements,c=s[0],l=s[4],u=s[8],d=s[1],f=s[5],p=s[9],m=s[2],h=s[6],g=s[10];if(Math.abs(l-d)<a&&Math.abs(u-m)<a&&Math.abs(p-h)<a){if(Math.abs(l+d)<o&&Math.abs(u+m)<o&&Math.abs(p+h)<o&&Math.abs(c+f+g-3)<o)return this.set(1,0,0,0),this;t=Math.PI;let e=(c+1)/2,s=(f+1)/2,_=(g+1)/2,v=(l+d)/4,y=(u+m)/4,b=(p+h)/4;return e>s&&e>_?e<a?(n=0,i=r=.707106781):(n=Math.sqrt(e),r=v/n,i=y/n):s>_?s<a?(n=.707106781,r=0,i=.707106781):(r=Math.sqrt(s),n=v/r,i=b/r):_<a?(r=n=.707106781,i=0):(i=Math.sqrt(_),n=y/i,r=b/i),this.set(n,r,i,t),this}let _=Math.sqrt((h-p)*(h-p)+(u-m)*(u-m)+(d-l)*(d-l));return Math.abs(_)<.001&&(_=1),this.x=(h-p)/_,this.y=(u-m)/_,this.z=(d-l)/_,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this.z=W(this.z,e.z,t.z),this.w=W(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this.z=W(this.z,e,t),this.w=W(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},df=class extends ld{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:rc,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new uf(0,0,e,t),this.scissorTest=!1,this.viewport=new uf(0,0,e,t),this.textures=[];let r=n.count;for(let i=0;i<r;i++)this.textures[i]=new lf({width:e,height:t,depth:n.depth}),this.textures[i].isRenderTargetTexture=!0,this.textures[i].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:rc,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let e=0;e<this.textures.length;e++)this.textures[e].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,i=this.textures.length;r<i;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=n,this.textures[r].isData3DTexture!==!0&&(this.textures[r].isArrayTexture=this.textures[r].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let n=Object.assign({},e.textures[t].image);this.textures[t].source=new af(n)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null){if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture}else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:`dispose`})}},ff=class extends df{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},pf=class extends lf{constructor(e=null,t=1,n=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=ec,this.minFilter=ec,this.wrapR=Ts,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}},mf=class extends lf{constructor(e=null,t=1,n=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=ec,this.minFilter=ec,this.wrapR=Ts,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}},hf=class e{static{this.prototype.isMatrix4=!0}constructor(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h)}set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=r,g[1]=i,g[5]=a,g[9]=o,g[13]=s,g[2]=c,g[6]=l,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=m,g[15]=h,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new e().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,r=1/gf.setFromMatrixColumn(e,0).length(),i=1/gf.setFromMatrixColumn(e,1).length(),a=1/gf.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*i,t[5]=n[5]*i,t[6]=n[6]*i,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,i=e.z,a=Math.cos(n),o=Math.sin(n),s=Math.cos(r),c=Math.sin(r),l=Math.cos(i),u=Math.sin(i);if(e.order===`XYZ`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=-s*u,t[8]=c,t[1]=n+r*c,t[5]=e-i*c,t[9]=-o*s,t[2]=i-e*c,t[6]=r+n*c,t[10]=a*s}else if(e.order===`YXZ`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e+i*o,t[4]=r*o-n,t[8]=a*c,t[1]=a*u,t[5]=a*l,t[9]=-o,t[2]=n*o-r,t[6]=i+e*o,t[10]=a*s}else if(e.order===`ZXY`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e-i*o,t[4]=-a*u,t[8]=r+n*o,t[1]=n+r*o,t[5]=a*l,t[9]=i-e*o,t[2]=-a*c,t[6]=o,t[10]=a*s}else if(e.order===`ZYX`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=r*c-n,t[8]=e*c+i,t[1]=s*u,t[5]=i*c+e,t[9]=n*c-r,t[2]=-c,t[6]=o*s,t[10]=a*s}else if(e.order===`YZX`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=i-e*u,t[8]=r*u+n,t[1]=u,t[5]=a*l,t[9]=-o*l,t[2]=-c*l,t[6]=n*u+r,t[10]=e-i*u}else if(e.order===`XZY`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=-u,t[8]=c*l,t[1]=e*u+i,t[5]=a*l,t[9]=n*u-r,t[2]=r*u-n,t[6]=o*l,t[10]=i*u+e}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(vf,e,yf)}lookAt(e,t,n){let r=this.elements;return Sf.subVectors(e,t),Sf.lengthSq()===0&&(Sf.z=1),Sf.normalize(),bf.crossVectors(n,Sf),bf.lengthSq()===0&&(Math.abs(n.z)===1?Sf.x+=1e-4:Sf.z+=1e-4,Sf.normalize(),bf.crossVectors(n,Sf)),bf.normalize(),xf.crossVectors(Sf,bf),r[0]=bf.x,r[4]=xf.x,r[8]=Sf.x,r[1]=bf.y,r[5]=xf.y,r[9]=Sf.y,r[2]=bf.z,r[6]=xf.z,r[10]=Sf.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[4],s=n[8],c=n[12],l=n[1],u=n[5],d=n[9],f=n[13],p=n[2],m=n[6],h=n[10],g=n[14],_=n[3],v=n[7],y=n[11],b=n[15],x=r[0],S=r[4],C=r[8],w=r[12],T=r[1],E=r[5],D=r[9],O=r[13],k=r[2],A=r[6],j=r[10],M=r[14],N=r[3],P=r[7],F=r[11],ee=r[15];return i[0]=a*x+o*T+s*k+c*N,i[4]=a*S+o*E+s*A+c*P,i[8]=a*C+o*D+s*j+c*F,i[12]=a*w+o*O+s*M+c*ee,i[1]=l*x+u*T+d*k+f*N,i[5]=l*S+u*E+d*A+f*P,i[9]=l*C+u*D+d*j+f*F,i[13]=l*w+u*O+d*M+f*ee,i[2]=p*x+m*T+h*k+g*N,i[6]=p*S+m*E+h*A+g*P,i[10]=p*C+m*D+h*j+g*F,i[14]=p*w+m*O+h*M+g*ee,i[3]=_*x+v*T+y*k+b*N,i[7]=_*S+v*E+y*A+b*P,i[11]=_*C+v*D+y*j+b*F,i[15]=_*w+v*O+y*M+b*ee,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[12],a=e[1],o=e[5],s=e[9],c=e[13],l=e[2],u=e[6],d=e[10],f=e[14],p=e[3],m=e[7],h=e[11],g=e[15],_=s*f-c*d,v=o*f-c*u,y=o*d-s*u,b=a*f-c*l,x=a*d-s*l,S=a*u-o*l;return t*(m*_-h*v+g*y)-n*(p*_-h*b+g*x)+r*(p*v-m*b+g*S)-i*(p*y-m*x+h*S)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[1],a=e[5],o=e[9],s=e[2],c=e[6],l=e[10];return t*(a*l-o*c)-n*(i*l-o*s)+r*(i*c-a*s)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=e[9],d=e[10],f=e[11],p=e[12],m=e[13],h=e[14],g=e[15],_=t*o-n*a,v=t*s-r*a,y=t*c-i*a,b=n*s-r*o,x=n*c-i*o,S=r*c-i*s,C=l*m-u*p,w=l*h-d*p,T=l*g-f*p,E=u*h-d*m,D=u*g-f*m,O=d*g-f*h,k=_*O-v*D+y*E+b*T-x*w+S*C;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/k;return e[0]=(o*O-s*D+c*E)*A,e[1]=(r*D-n*O-i*E)*A,e[2]=(m*S-h*x+g*b)*A,e[3]=(d*x-u*S-f*b)*A,e[4]=(s*T-a*O-c*w)*A,e[5]=(t*O-r*T+i*w)*A,e[6]=(h*y-p*S-g*v)*A,e[7]=(l*S-d*y+f*v)*A,e[8]=(a*D-o*T+c*C)*A,e[9]=(n*T-t*D-i*C)*A,e[10]=(p*x-m*y+g*_)*A,e[11]=(u*y-l*x-f*_)*A,e[12]=(o*w-a*E-s*C)*A,e[13]=(t*E-n*w+r*C)*A,e[14]=(m*v-p*b-h*_)*A,e[15]=(l*b-u*v+d*_)*A,this}scale(e){let t=this.elements,n=e.x,r=e.y,i=e.z;return t[0]*=n,t[4]*=r,t[8]*=i,t[1]*=n,t[5]*=r,t[9]*=i,t[2]*=n,t[6]*=r,t[10]*=i,t[3]*=n,t[7]*=r,t[11]*=i,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),i=1-n,a=e.x,o=e.y,s=e.z,c=i*a,l=i*o;return this.set(c*a+n,c*o-r*s,c*s+r*o,0,c*o+r*s,l*o+n,l*s-r*a,0,c*s-r*o,l*s+r*a,i*s*s+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,i,a){return this.set(1,n,i,0,e,1,a,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,i=t._x,a=t._y,o=t._z,s=t._w,c=i+i,l=a+a,u=o+o,d=i*c,f=i*l,p=i*u,m=a*l,h=a*u,g=o*u,_=s*c,v=s*l,y=s*u,b=n.x,x=n.y,S=n.z;return r[0]=(1-(m+g))*b,r[1]=(f+y)*b,r[2]=(p-v)*b,r[3]=0,r[4]=(f-y)*x,r[5]=(1-(d+g))*x,r[6]=(h+_)*x,r[7]=0,r[8]=(p+v)*S,r[9]=(h-_)*S,r[10]=(1-(d+m))*S,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements;e.x=r[12],e.y=r[13],e.z=r[14];let i=this.determinantAffine();if(i===0)return n.set(1,1,1),t.identity(),this;let a=gf.set(r[0],r[1],r[2]).length(),o=gf.set(r[4],r[5],r[6]).length(),s=gf.set(r[8],r[9],r[10]).length();i<0&&(a=-a),_f.copy(this);let c=1/a,l=1/o,u=1/s;return _f.elements[0]*=c,_f.elements[1]*=c,_f.elements[2]*=c,_f.elements[4]*=l,_f.elements[5]*=l,_f.elements[6]*=l,_f.elements[8]*=u,_f.elements[9]*=u,_f.elements[10]*=u,t.setFromRotationMatrix(_f),n.x=a,n.y=o,n.z=s,this}makePerspective(e,t,n,r,i,a,o=Tu,s=!1){let c=this.elements,l=2*i/(t-e),u=2*i/(n-r),d=(t+e)/(t-e),f=(n+r)/(n-r),p,m;if(s)p=i/(a-i),m=a*i/(a-i);else if(o===2e3)p=-(a+i)/(a-i),m=-2*a*i/(a-i);else if(o===2001)p=-a/(a-i),m=-a*i/(a-i);else throw Error(`THREE.Matrix4.makePerspective(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,r,i,a,o=Tu,s=!1){let c=this.elements,l=2/(t-e),u=2/(n-r),d=-(t+e)/(t-e),f=-(n+r)/(n-r),p,m;if(s)p=1/(a-i),m=a/(a-i);else if(o===2e3)p=-2/(a-i),m=-(a+i)/(a-i);else if(o===2001)p=-1/(a-i),m=-i/(a-i);else throw Error(`THREE.Matrix4.makeOrthographic(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<16;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},gf=new K,_f=new hf,vf=new K(0,0,0),yf=new K(1,1,1),bf=new K,xf=new K,Sf=new K,Cf=new hf,wf=new bd,Tf=class e{constructor(t=0,n=0,r=0,i=e.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=n,this._z=r,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,i=r[0],a=r[4],o=r[8],s=r[1],c=r[5],l=r[9],u=r[2],d=r[6],f=r[10];switch(t){case`XYZ`:this._y=Math.asin(W(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,f),this._z=Math.atan2(-a,i)):(this._x=Math.atan2(d,c),this._z=0);break;case`YXZ`:this._x=Math.asin(-W(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(s,c)):(this._y=Math.atan2(-u,i),this._z=0);break;case`ZXY`:this._x=Math.asin(W(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(s,i));break;case`ZYX`:this._y=Math.asin(-W(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(s,i)):(this._x=0,this._z=Math.atan2(-a,c));break;case`YZX`:this._z=Math.asin(W(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-u,i)):(this._x=0,this._y=Math.atan2(o,f));break;case`XZY`:this._z=Math.asin(-W(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,i)):(this._x=Math.atan2(-l,f),this._y=0);break;default:H(`Euler: .setFromRotationMatrix() encountered an unknown order: `+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return Cf.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Cf,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return wf.setFromEuler(this),this.setFromQuaternion(wf,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Tf.DEFAULT_ORDER=`XYZ`;var Ef=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},ep=0,tp=new K,np=new bd,rp=new hf,ip=new K,ap=new K,op=new K,sp=new bd,cp=new K(1,0,0),lp=new K(0,1,0),up=new K(0,0,1),dp={type:`added`},fp={type:`removed`},pp={type:`childadded`,child:null},mp={type:`childremoved`,child:null},hp=class e extends ld{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:ep++}),this.uuid=pd(),this.name=``,this.type=`Object3D`,this.parent=null,this.children=[],this.up=e.DEFAULT_UP.clone();let t=new K,n=new Tf,r=new bd,i=new K(1,1,1);n._onChange(function(){r.setFromEuler(n,!1)}),r._onChange(function(){n.setFromQuaternion(r,void 0,!1)}),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:r},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new hf},normalMatrix:{value:new q}}),this.matrix=new hf,this.matrixWorld=new hf,this.matrixAutoUpdate=e.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=e.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Ef,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return np.setFromAxisAngle(e,t),this.quaternion.multiply(np),this}rotateOnWorldAxis(e,t){return np.setFromAxisAngle(e,t),this.quaternion.premultiply(np),this}rotateX(e){return this.rotateOnAxis(cp,e)}rotateY(e){return this.rotateOnAxis(lp,e)}rotateZ(e){return this.rotateOnAxis(up,e)}translateOnAxis(e,t){return tp.copy(e).applyQuaternion(this.quaternion),this.position.add(tp.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(cp,e)}translateY(e){return this.translateOnAxis(lp,e)}translateZ(e){return this.translateOnAxis(up,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(rp.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?ip.copy(e):ip.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),ap.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?rp.lookAt(ap,ip,this.up):rp.lookAt(ip,ap,this.up),this.quaternion.setFromRotationMatrix(rp),r&&(rp.extractRotation(r.matrixWorld),np.setFromRotationMatrix(rp),this.quaternion.premultiply(np.invert()))}add(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return e===this?(U(`Object3D.add: object can't be added as a child of itself.`,e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(dp),pp.child=e,this.dispatchEvent(pp),pp.child=null):U(`Object3D.add: object not an instance of THREE.Object3D.`,e),this)}remove(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.remove(arguments[e]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(fp),mp.child=e,this.dispatchEvent(mp),mp.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),rp.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),rp.multiply(e.parent.matrixWorld)),e.applyMatrix4(rp),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(dp),pp.child=e,this.dispatchEvent(pp),pp.child=null,this}getObjectById(e){return this.getObjectByProperty(`id`,e)}getObjectByName(e){return this.getObjectByProperty(`name`,e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let r=this.children[n].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let i=0,a=r.length;i<a;i++)r[i].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ap,e,op),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ap,sp,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,r=e.z,i=this.matrix.elements;i[12]+=t-i[0]*t-i[4]*n-i[8]*r,i[13]+=n-i[1]*t-i[5]*n-i[9]*r,i[14]+=r-i[2]*t-i[6]*n-i[10]*r}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let r=this.parent;if(e===!0&&r!==null&&r.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let e=this.children;for(let t=0,r=e.length;t<r;t++)e[t].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e==`string`,n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:`Object`,generator:`Object3D.toJSON`});let r={};r.uuid=this.uuid,r.type=this.type,r.name=this.name,r.castShadow=this.castShadow,r.receiveShadow=this.receiveShadow,r.visible=this.visible,r.frustumCulled=this.frustumCulled,r.renderOrder=this.renderOrder,r.static=this.static,r.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.pivot!==null&&(r.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(r.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(r.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(r.type=`InstancedMesh`,r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type=`BatchedMesh`,r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox?e.boundingBox.toJSON():void 0,boundingSphere:e.boundingSphere?e.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(e=>({...e})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON()));function i(t,n){return t[n.uuid]===void 0&&(t[n.uuid]=n.toJSON(e)),n.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=i(e.geometries,this.geometry);let t=this.geometry.parameters;if(t!==void 0&&t.shapes!==void 0){let n=t.shapes;if(Array.isArray(n))for(let t=0,r=n.length;t<r;t++){let r=n[t];i(e.shapes,r)}else i(e.shapes,n)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(i(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0){if(Array.isArray(this.material)){let t=[];for(let n=0,r=this.material.length;n<r;n++)t.push(i(e.materials,this.material[n]));r.material=t}else r.material=i(e.materials,this.material)}if(this.children.length>0){r.children=[];for(let t=0;t<this.children.length;t++)r.children.push(this.children[t].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let t=0;t<this.animations.length;t++){let n=this.animations[t];r.animations.push(i(e.animations,n))}}if(t){let t=a(e.geometries),r=a(e.materials),i=a(e.textures),o=a(e.images),s=a(e.shapes),c=a(e.skeletons),l=a(e.animations),u=a(e.nodes);t.length>0&&(n.geometries=t),r.length>0&&(n.materials=r),i.length>0&&(n.textures=i),o.length>0&&(n.images=o),s.length>0&&(n.shapes=s),c.length>0&&(n.skeletons=c),l.length>0&&(n.animations=l),u.length>0&&(n.nodes=u)}return n.object=r,n;function a(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot===null?null:e.pivot.clone(),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let t=0;t<e.children.length;t++){let n=e.children[t];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:`dispose`})}};hp.DEFAULT_UP=new K(0,1,0),hp.DEFAULT_MATRIX_AUTO_UPDATE=!0,hp.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var gp=class extends hp{constructor(){super(),this.isGroup=!0,this.type=`Group`}},_p={type:`move`},vp=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new gp,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new gp,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new K,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new K),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new gp,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new K,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new K,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:`connected`,data:e}),this}disconnect(e){return this.dispatchEvent({type:`disconnected`,data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,i=null,a=null,o=this._targetRay,s=this._grip,c=this._hand;if(e&&t.session.visibilityState!==`visible-blurred`){if(c&&e.hand){a=!0;for(let r of e.hand.values()){let e=t.getJointPose(r,n),i=this._getHandJoint(c,r);e!==null&&(i.matrix.fromArray(e.transform.matrix),i.matrix.decompose(i.position,i.quaternion,i.scale),i.matrixWorldNeedsUpdate=!0,i.jointRadius=e.radius),i.visible=e!==null}let r=c.joints[`index-finger-tip`],i=c.joints[`thumb-tip`],o=r.position.distanceTo(i.position);c.inputState.pinching&&o>.025?(c.inputState.pinching=!1,this.dispatchEvent({type:`pinchend`,handedness:e.handedness,target:this})):!c.inputState.pinching&&o<=.015&&(c.inputState.pinching=!0,this.dispatchEvent({type:`pinchstart`,handedness:e.handedness,target:this}))}else s!==null&&e.gripSpace&&(i=t.getPose(e.gripSpace,n))!==null&&(s.matrix.fromArray(i.transform.matrix),s.matrix.decompose(s.position,s.quaternion,s.scale),s.matrixWorldNeedsUpdate=!0,i.linearVelocity?(s.hasLinearVelocity=!0,s.linearVelocity.copy(i.linearVelocity)):s.hasLinearVelocity=!1,i.angularVelocity?(s.hasAngularVelocity=!0,s.angularVelocity.copy(i.angularVelocity)):s.hasAngularVelocity=!1,s.eventsEnabled&&s.dispatchEvent({type:`gripUpdated`,data:e,target:this}));o!==null&&((r=t.getPose(e.targetRaySpace,n))===null&&i!==null&&(r=i),r!==null&&(o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,r.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(r.linearVelocity)):o.hasLinearVelocity=!1,r.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(r.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(_p)))}return o!==null&&(o.visible=r!==null),s!==null&&(s.visible=i!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new gp;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},yp={aliceblue:0xf0f8ff,antiquewhite:0xfaebd7,aqua:65535,aquamarine:8388564,azure:0xf0ffff,beige:0xf5f5dc,bisque:0xffe4c4,black:0,blanchedalmond:0xffebcd,blue:255,blueviolet:9055202,brown:0xa52a2a,burlywood:0xdeb887,cadetblue:6266528,chartreuse:8388352,chocolate:0xd2691e,coral:0xff7f50,cornflowerblue:6591981,cornsilk:0xfff8dc,crimson:0xdc143c,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:0xb8860b,darkgray:0xa9a9a9,darkgreen:25600,darkgrey:0xa9a9a9,darkkhaki:0xbdb76b,darkmagenta:9109643,darkolivegreen:5597999,darkorange:0xff8c00,darkorchid:0x9932cc,darkred:9109504,darksalmon:0xe9967a,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:0xff1493,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:0xb22222,floralwhite:0xfffaf0,forestgreen:2263842,fuchsia:0xff00ff,gainsboro:0xdcdcdc,ghostwhite:0xf8f8ff,gold:0xffd700,goldenrod:0xdaa520,gray:8421504,green:32768,greenyellow:0xadff2f,grey:8421504,honeydew:0xf0fff0,hotpink:0xff69b4,indianred:0xcd5c5c,indigo:4915330,ivory:0xfffff0,khaki:0xf0e68c,lavender:0xe6e6fa,lavenderblush:0xfff0f5,lawngreen:8190976,lemonchiffon:0xfffacd,lightblue:0xadd8e6,lightcoral:0xf08080,lightcyan:0xe0ffff,lightgoldenrodyellow:0xfafad2,lightgray:0xd3d3d3,lightgreen:9498256,lightgrey:0xd3d3d3,lightpink:0xffb6c1,lightsalmon:0xffa07a,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:0xb0c4de,lightyellow:0xffffe0,lime:65280,limegreen:3329330,linen:0xfaf0e6,magenta:0xff00ff,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:0xba55d3,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:0xc71585,midnightblue:1644912,mintcream:0xf5fffa,mistyrose:0xffe4e1,moccasin:0xffe4b5,navajowhite:0xffdead,navy:128,oldlace:0xfdf5e6,olive:8421376,olivedrab:7048739,orange:0xffa500,orangered:0xff4500,orchid:0xda70d6,palegoldenrod:0xeee8aa,palegreen:0x98fb98,paleturquoise:0xafeeee,palevioletred:0xdb7093,papayawhip:0xffefd5,peachpuff:0xffdab9,peru:0xcd853f,pink:0xffc0cb,plum:0xdda0dd,powderblue:0xb0e0e6,purple:8388736,rebeccapurple:6697881,red:0xff0000,rosybrown:0xbc8f8f,royalblue:4286945,saddlebrown:9127187,salmon:0xfa8072,sandybrown:0xf4a460,seagreen:3050327,seashell:0xfff5ee,sienna:0xa0522d,silver:0xc0c0c0,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:0xfffafa,springgreen:65407,steelblue:4620980,tan:0xd2b48c,teal:32896,thistle:0xd8bfd8,tomato:0xff6347,turquoise:4251856,violet:0xee82ee,wheat:0xf5deb3,white:0xffffff,whitesmoke:0xf5f5f5,yellow:0xffff00,yellowgreen:0x9acd32},bp={h:0,s:0,l:0},xp={h:0,s:0,l:0};function Sp(e,t,n){return n<0&&(n+=1),n>1&&--n,n<1/6?e+(t-e)*6*n:n<.5?t:n<2/3?e+(t-e)*6*(2/3-n):e}var Cp=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let t=e;t&&t.isColor?this.copy(t):typeof t==`number`?this.setHex(t):typeof t==`string`&&this.setStyle(t)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=yu){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,J.colorSpaceToWorking(this,t),this}setRGB(e,t,n,r=J.workingColorSpace){return this.r=e,this.g=t,this.b=n,J.colorSpaceToWorking(this,r),this}setHSL(e,t,n,r=J.workingColorSpace){if(e=md(e,1),t=W(t,0,1),n=W(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,i=2*n-r;this.r=Sp(i,r,e+1/3),this.g=Sp(i,r,e),this.b=Sp(i,r,e-1/3)}return J.colorSpaceToWorking(this,r),this}setStyle(e,t=yu){function n(t){t!==void 0&&parseFloat(t)<1&&H(`Color: Alpha component of `+e+` will be ignored.`)}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let i,a=r[1],o=r[2];switch(a){case`rgb`:case`rgba`:if(i=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(255,parseInt(i[1],10))/255,Math.min(255,parseInt(i[2],10))/255,Math.min(255,parseInt(i[3],10))/255,t);if(i=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(100,parseFloat(i[1]))/100,Math.min(100,parseFloat(i[2]))/100,Math.min(100,parseFloat(i[3]))/100,t);break;case`hsl`:case`hsla`:if(i=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setHSL(parseFloat(i[1])/360,parseFloat(i[2])/100,parseFloat(i[3])/100,t);break;default:H(`Color: Unknown color model `+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let n=r[1],i=n.length;if(i===3)return this.setRGB(parseInt(n.charAt(0),16)/15,parseInt(n.charAt(1),16)/15,parseInt(n.charAt(2),16)/15,t);if(i===6)return this.setHex(parseInt(n,16),t);H(`Color: Invalid hex color `+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=yu){let n=yp[e.toLowerCase()];return n===void 0?H(`Color: Unknown color `+e):this.setHex(n,t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Ed(e.r),this.g=Ed(e.g),this.b=Ed(e.b),this}copyLinearToSRGB(e){return this.r=ef(e.r),this.g=ef(e.g),this.b=ef(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=yu){return J.workingToColorSpace(wp.copy(this),e),Math.round(W(wp.r*255,0,255))*65536+Math.round(W(wp.g*255,0,255))*256+Math.round(W(wp.b*255,0,255))}getHexString(e=yu){return(`000000`+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=J.workingColorSpace){J.workingToColorSpace(wp.copy(this),t);let n=wp.r,r=wp.g,i=wp.b,a=Math.max(n,r,i),o=Math.min(n,r,i),s,c,l=(o+a)/2;if(o===a)c=s=0;else{let e=a-o;switch(c=l<=.5?e/(a+o):e/(2-a-o),a){case n:s=(r-i)/e+(r<i?6:0);break;case r:s=(i-n)/e+2;break;case i:s=(n-r)/e+4}s/=6}return e.h=s,e.s=c,e.l=l,e}getRGB(e,t=J.workingColorSpace){return J.workingToColorSpace(wp.copy(this),t),e.r=wp.r,e.g=wp.g,e.b=wp.b,e}getStyle(e=yu){J.workingToColorSpace(wp.copy(this),e);let t=wp.r,n=wp.g,r=wp.b;return e===`srgb`?`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(r*255)})`:`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`}offsetHSL(e,t,n){return this.getHSL(bp),this.setHSL(bp.h+e,bp.s+t,bp.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(bp),e.getHSL(xp);let n=hd(bp.h,xp.h,t),r=hd(bp.s,xp.s,t),i=hd(bp.l,xp.l,t);return this.setHSL(n,r,i),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,i=e.elements;return this.r=i[0]*t+i[3]*n+i[6]*r,this.g=i[1]*t+i[4]*n+i[7]*r,this.b=i[2]*t+i[5]*n+i[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},wp=new Cp;Cp.NAMES=yp;var Tp=class extends hp{constructor(){super(),this.isScene=!0,this.type=`Scene`,this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Tf,this.environmentIntensity=1,this.environmentRotation=new Tf,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background===null?null:e.background.clone(),this.environment=e.environment===null?null:e.environment.clone(),this.fog=e.fog===null?null:e.fog.clone(),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial===null?null:e.overrideMaterial.clone(),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Ep=new K,em=new K,tm=new K,nm=new K,rm=new K,im=new K,am=new K,om=new K,sm=new K,cm=new K,lm=new uf,um=new uf,dm=new uf,fm=class e{constructor(e=new K,t=new K,n=new K){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),Ep.subVectors(e,t),r.cross(Ep);let i=r.lengthSq();return i>0?r.multiplyScalar(1/Math.sqrt(i)):r.set(0,0,0)}static getBarycoord(e,t,n,r,i){Ep.subVectors(r,t),em.subVectors(n,t),tm.subVectors(e,t);let a=Ep.dot(Ep),o=Ep.dot(em),s=Ep.dot(tm),c=em.dot(em),l=em.dot(tm),u=a*c-o*o;if(u===0)return i.set(0,0,0),null;let d=1/u,f=(c*s-o*l)*d,p=(a*l-o*s)*d;return i.set(1-f-p,p,f)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,nm)!==null&&nm.x>=0&&nm.y>=0&&nm.x+nm.y<=1}static getInterpolation(e,t,n,r,i,a,o,s){return this.getBarycoord(e,t,n,r,nm)===null?(s.x=0,s.y=0,`z`in s&&(s.z=0),`w`in s&&(s.w=0),null):(s.setScalar(0),s.addScaledVector(i,nm.x),s.addScaledVector(a,nm.y),s.addScaledVector(o,nm.z),s)}static getInterpolatedAttribute(e,t,n,r,i,a){return lm.setScalar(0),um.setScalar(0),dm.setScalar(0),lm.fromBufferAttribute(e,t),um.fromBufferAttribute(e,n),dm.fromBufferAttribute(e,r),a.setScalar(0),a.addScaledVector(lm,i.x),a.addScaledVector(um,i.y),a.addScaledVector(dm,i.z),a}static isFrontFacing(e,t,n,r){return Ep.subVectors(n,t),em.subVectors(e,t),Ep.cross(em).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Ep.subVectors(this.c,this.b),em.subVectors(this.a,this.b),Ep.cross(em).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return e.getNormal(this.a,this.b,this.c,t)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,n){return e.getBarycoord(t,this.a,this.b,this.c,n)}getInterpolation(t,n,r,i,a){return e.getInterpolation(t,this.a,this.b,this.c,n,r,i,a)}containsPoint(t){return e.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return e.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,i=this.c,a,o;rm.subVectors(r,n),im.subVectors(i,n),om.subVectors(e,n);let s=rm.dot(om),c=im.dot(om);if(s<=0&&c<=0)return t.copy(n);sm.subVectors(e,r);let l=rm.dot(sm),u=im.dot(sm);if(l>=0&&u<=l)return t.copy(r);let d=s*u-l*c;if(d<=0&&s>=0&&l<=0&&s-l>0)return a=s/(s-l),t.copy(n).addScaledVector(rm,a);cm.subVectors(e,i);let f=rm.dot(cm),p=im.dot(cm);if(p>=0&&f<=p)return t.copy(i);let m=f*c-s*p;if(m<=0&&c>=0&&p<=0)return o=c/(c-p),t.copy(n).addScaledVector(im,o);let h=l*p-f*u;if(h<=0&&u-l>=0&&f-p>=0)return am.subVectors(i,r),o=(u-l)/(u-l+(f-p)),t.copy(r).addScaledVector(am,o);let g=1/(h+m+d);return a=m*g,o=d*g,t.copy(n).addScaledVector(rm,a).addScaledVector(im,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},pm=class{constructor(e=new K(1/0,1/0,1/0),t=new K(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(hm.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(hm.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=hm.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute(`position`);if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let t=0,n=r.count;t<n;t++)e.isMesh===!0?e.getVertexPosition(t,hm):hm.fromBufferAttribute(r,t),hm.applyMatrix4(e.matrixWorld),this.expandByPoint(hm);else e.boundingBox===void 0?(n.boundingBox===null&&n.computeBoundingBox(),gm.copy(n.boundingBox)):(e.boundingBox===null&&e.computeBoundingBox(),gm.copy(e.boundingBox)),gm.applyMatrix4(e.matrixWorld),this.union(gm)}let r=e.children;for(let e=0,n=r.length;e<n;e++)this.expandByObject(r[e],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,hm),hm.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Cm),wm.subVectors(this.max,Cm),_m.subVectors(e.a,Cm),vm.subVectors(e.b,Cm),ym.subVectors(e.c,Cm),bm.subVectors(vm,_m),xm.subVectors(ym,vm),Sm.subVectors(_m,ym);let t=[0,-bm.z,bm.y,0,-xm.z,xm.y,0,-Sm.z,Sm.y,bm.z,0,-bm.x,xm.z,0,-xm.x,Sm.z,0,-Sm.x,-bm.y,bm.x,0,-xm.y,xm.x,0,-Sm.y,Sm.x,0];return!eh(t,_m,vm,ym,wm)||(t=[1,0,0,0,1,0,0,0,1],!eh(t,_m,vm,ym,wm))?!1:(Tm.crossVectors(bm,xm),t=[Tm.x,Tm.y,Tm.z],eh(t,_m,vm,ym,wm))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,hm).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(hm).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||(mm[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),mm[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),mm[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),mm[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),mm[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),mm[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),mm[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),mm[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(mm)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},mm=[new K,new K,new K,new K,new K,new K,new K,new K],hm=new K,gm=new pm,_m=new K,vm=new K,ym=new K,bm=new K,xm=new K,Sm=new K,Cm=new K,wm=new K,Tm=new K,Em=new K;function eh(e,t,n,r,i){for(let a=0,o=e.length-3;a<=o;a+=3){Em.fromArray(e,a);let o=i.x*Math.abs(Em.x)+i.y*Math.abs(Em.y)+i.z*Math.abs(Em.z),s=t.dot(Em),c=n.dot(Em),l=r.dot(Em);if(Math.max(-Math.max(s,c,l),Math.min(s,c,l))>o)return!1}return!0}var th=new K,nh=new G,rh=0,ih=class extends ld{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw TypeError(`THREE.BufferAttribute: array should be a Typed Array.`);this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:rh++}),this.name=``,this.array=e,this.itemSize=t,this.count=e===void 0?0:e.length/t,this.normalized=n,this.usage=wu,this.updateRanges=[],this.gpuType=fc,this.version=0,this._normalizationScale=e===void 0?void 0:_d(e)}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,i=this.itemSize;r<i;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)nh.fromBufferAttribute(this,t),nh.applyMatrix3(e),this.setXY(t,nh.x,nh.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)th.fromBufferAttribute(this,t),th.applyMatrix3(e),this.setXYZ(t,th.x,th.y,th.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)th.fromBufferAttribute(this,t),th.applyMatrix4(e),this.setXYZ(t,th.x,th.y,th.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)th.fromBufferAttribute(this,t),th.applyNormalMatrix(e),this.setXYZ(t,th.x,th.y,th.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)th.fromBufferAttribute(this,t),th.transformDirection(e),this.setXYZ(t,th.x,th.y,th.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=i,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:`dispose`})}_denormalize(e){let t=this._normalizationScale;return t===void 0?vd(e,this.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?yd(e,this.array):Math.round(e*t)}},ah=class extends ih{constructor(e,t,n){super(new Uint16Array(e),t,n)}},oh=class extends ih{constructor(e,t,n){super(new Uint32Array(e),t,n)}},sh=class extends ih{constructor(e,t,n){super(new Float32Array(e),t,n)}},ch=new pm,lh=new K,uh=new K,dh=class{constructor(e=new K,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t===void 0?ch.setFromPoints(e).getCenter(n):n.copy(t);let r=0;for(let t=0,i=e.length;t<i;t++)r=Math.max(r,n.distanceToSquared(e[t]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius*=e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;lh.subVectors(e,this.center);let t=lh.lengthSq();if(t>this.radius*this.radius){let e=Math.sqrt(t),n=(e-this.radius)*.5;this.center.addScaledVector(lh,n/e),this.radius+=n}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(uh.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(lh.copy(e.center).add(uh)),this.expandByPoint(lh.copy(e.center).sub(uh))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},fh=0,ph=new hf,mh=new hp,hh=new K,gh=new pm,_h=new pm,vh=new K,yh=class e extends ld{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:fh++}),this.uuid=pd(),this.name=``,this.type=`BufferGeometry`,this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return this.index=Array.isArray(e)?new(Eu(e)?oh:ah)(e,1):e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let t=new q().getNormalMatrix(e);n.applyNormalMatrix(t),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return ph.makeRotationFromQuaternion(e),this.applyMatrix4(ph),this}rotateX(e){return ph.makeRotationX(e),this.applyMatrix4(ph),this}rotateY(e){return ph.makeRotationY(e),this.applyMatrix4(ph),this}rotateZ(e){return ph.makeRotationZ(e),this.applyMatrix4(ph),this}translate(e,t,n){return ph.makeTranslation(e,t,n),this.applyMatrix4(ph),this}scale(e,t,n){return ph.makeScale(e,t,n),this.applyMatrix4(ph),this}lookAt(e){return mh.lookAt(e),mh.updateMatrix(),this.applyMatrix4(mh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(hh).negate(),this.translate(hh.x,hh.y,hh.z),this}setFromPoints(e){let t=this.getAttribute(`position`);if(t===void 0){let t=[];for(let n=0,r=e.length;n<r;n++){let r=e[n];t.push(r.x,r.y,r.z||0)}this.setAttribute(`position`,new sh(t,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let n=e[r];t.setXYZ(r,n.x,n.y,n.z||0)}e.length>t.count&&H(`BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.`),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new pm);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)U(`BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.`,this),this.boundingBox.set(new K(-1/0,-1/0,-1/0),new K(1/0,1/0,1/0));else{if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];gh.setFromBufferAttribute(n),this.morphTargetsRelative?(vh.addVectors(this.boundingBox.min,gh.min),this.boundingBox.expandByPoint(vh),vh.addVectors(this.boundingBox.max,gh.max),this.boundingBox.expandByPoint(vh)):(this.boundingBox.expandByPoint(gh.min),this.boundingBox.expandByPoint(gh.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&U(`BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.`,this)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new dh);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)U(`BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.`,this),this.boundingSphere.set(new K,1/0);else if(e){let n=this.boundingSphere.center;if(gh.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];_h.setFromBufferAttribute(n),this.morphTargetsRelative?(vh.addVectors(gh.min,_h.min),gh.expandByPoint(vh),vh.addVectors(gh.max,_h.max),gh.expandByPoint(vh)):(gh.expandByPoint(_h.min),gh.expandByPoint(_h.max))}gh.getCenter(n);let r=0;for(let t=0,i=e.count;t<i;t++)vh.fromBufferAttribute(e,t),r=Math.max(r,n.distanceToSquared(vh));if(t)for(let i=0,a=t.length;i<a;i++){let a=t[i],o=this.morphTargetsRelative;for(let t=0,i=a.count;t<i;t++)vh.fromBufferAttribute(a,t),o&&(hh.fromBufferAttribute(e,t),vh.add(hh)),r=Math.max(r,n.distanceToSquared(vh))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&U(`BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.`,this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){U(`BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)`);return}let n=t.position,r=t.normal,i=t.uv,a=this.getAttribute(`tangent`);(a===void 0||a.count!==n.count)&&(a=new ih(new Float32Array(4*n.count),4),this.setAttribute(`tangent`,a));let o=[],s=[],c=new Uint8Array(n.count);for(let e=0;e<n.count;e++)o[e]=new K,s[e]=new K;let l=new K,u=new K,d=new K,f=new G,p=new G,m=new G,h=new K,g=new K;function _(e,t,r){c[e]=c[t]=c[r]=1,l.fromBufferAttribute(n,e),u.fromBufferAttribute(n,t),d.fromBufferAttribute(n,r),f.fromBufferAttribute(i,e),p.fromBufferAttribute(i,t),m.fromBufferAttribute(i,r),u.sub(l),d.sub(l),p.sub(f),m.sub(f);let a=1/(p.x*m.y-m.x*p.y);isFinite(a)&&(h.copy(u).multiplyScalar(m.y).addScaledVector(d,-p.y).multiplyScalar(a),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-m.x).multiplyScalar(a),o[e].add(h),o[t].add(h),o[r].add(h),s[e].add(g),s[t].add(g),s[r].add(g))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let t=0,n=v.length;t<n;++t){let n=v[t],r=n.start,i=n.count;for(let t=r,n=r+i;t<n;t+=3)_(e.getX(t+0),e.getX(t+1),e.getX(t+2))}let y=new K,b=new K,x=new K,S=new K;function C(e){x.fromBufferAttribute(r,e),S.copy(x);let t=o[e];y.copy(t),y.sub(x.multiplyScalar(x.dot(t))).normalize(),b.crossVectors(S,t);let n=b.dot(s[e])<0?-1:1;a.setXYZW(e,y.x,y.y,y.z,n)}for(let e=0,t=n.count;e<t;++e)c[e]&&C(e);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute(`position`);if(t!==void 0){let n=this.getAttribute(`normal`);if(n===void 0||n.count!==t.count)n=new ih(new Float32Array(t.count*3),3),this.setAttribute(`normal`,n);else for(let e=0,t=n.count;e<t;e++)n.setXYZ(e,0,0,0);let r=new K,i=new K,a=new K,o=new K,s=new K,c=new K,l=new K,u=new K;if(e)for(let d=0,f=e.count;d<f;d+=3){let f=e.getX(d+0),p=e.getX(d+1),m=e.getX(d+2);r.fromBufferAttribute(t,f),i.fromBufferAttribute(t,p),a.fromBufferAttribute(t,m),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),o.fromBufferAttribute(n,f),s.fromBufferAttribute(n,p),c.fromBufferAttribute(n,m),o.add(l),s.add(l),c.add(l),n.setXYZ(f,o.x,o.y,o.z),n.setXYZ(p,s.x,s.y,s.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let e=0,o=t.count;e<o;e+=3)r.fromBufferAttribute(t,e+0),i.fromBufferAttribute(t,e+1),a.fromBufferAttribute(t,e+2),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),n.setXYZ(e+0,l.x,l.y,l.z),n.setXYZ(e+1,l.x,l.y,l.z),n.setXYZ(e+2,l.x,l.y,l.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)vh.fromBufferAttribute(e,t),vh.normalize(),e.setXYZ(t,vh.x,vh.y,vh.z)}toNonIndexed(){function t(e,t){let n=e.array,r=e.itemSize,i=e.normalized,a=new n.constructor(t.length*r),o=0,s=0;for(let i=0,c=t.length;i<c;i++){o=e.isInterleavedBufferAttribute?t[i]*e.data.stride+e.offset:t[i]*r;for(let e=0;e<r;e++)a[s++]=n[o++]}return new ih(a,r,i)}if(this.index===null)return H(`BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.`),this;let n=new e,r=this.index.array,i=this.attributes;for(let e in i){let a=t(i[e],r);n.setAttribute(e,a)}let a=this.morphAttributes;for(let e in a){let i=[],o=a[e];for(let e=0,n=o.length;e<n;e++){let n=t(o[e],r);i.push(n)}n.morphAttributes[e]=i}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let e=0,t=o.length;e<t;e++){let t=o[e];n.addGroup(t.start,t.count,t.materialIndex)}return n}toJSON(){let e={metadata:{version:4.7,type:`BufferGeometry`,generator:`BufferGeometry.toJSON`}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?`BufferGeometry`:this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let t=this.parameters;for(let n in t)t[n]!==void 0&&(e[n]=t[n]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let t in n){let r=n[t];e.data.attributes[t]=r.toJSON(e.data)}let r={},i=!1;for(let t in this.morphAttributes){let n=this.morphAttributes[t],a=[];for(let t=0,r=n.length;t<r;t++){let r=n[t];a.push(r.toJSON(e.data))}a.length>0&&(r[t]=a,i=!0)}i&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let r=e.attributes;for(let e in r){let n=r[e];this.setAttribute(e,n.clone(t))}let i=e.morphAttributes;for(let e in i){let n=[],r=i[e];for(let e=0,i=r.length;e<i;e++)n.push(r[e].clone(t));this.morphAttributes[e]=n}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let e=0,t=a.length;e<t;e++){let t=a[e];this.addGroup(t.start,t.count,t.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let s=e.boundingSphere;return s!==null&&(this.boundingSphere=s.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:`dispose`})}},bh=new K,xh=new K,Sh=new q,Ch=class{constructor(e=new K(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=bh.subVectors(n,t).cross(xh.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let r=e.delta(bh),i=this.normal.dot(r);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/i;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(r,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Sh.getNormalMatrix(e),r=this.coplanarPoint(bh).applyMatrix4(e),i=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(i),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},wh=0,Th=class extends ld{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:wh++}),this.uuid=pd(),this.name=``,this.type=`Material`,this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Cp(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Cu,this.stencilZFail=Cu,this.stencilZPass=Cu,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){H(`Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?H(`Material: '${t}' is not a property of THREE.${this.type}.`):r&&r.isColor?r.set(n):r&&r.isVector2&&n&&n.isVector2||r&&r.isEuler&&n&&n.isEuler||r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:`Material`,generator:`Material.toJSON`}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(e=>e.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}if(t){let t=r(e.textures),i=r(e.images);t.length>0&&(n.textures=t),i.length>0&&(n.images=i)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new Cp().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(e=>new Ch().fromJSON(e))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(this.vertexColors=typeof e.vertexColors==`number`?e.vertexColors>0:e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let t=e.normalScale;Array.isArray(t)===!1&&(t=[t,t]),this.normalScale=new G().fromArray(t)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new G().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let e=t.length;n=Array(e);for(let r=0;r!==e;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:`dispose`})}set needsUpdate(e){e===!0&&this.version++}},Eh=new K,eg=new K,tg=new K,ng=new K,rg=class{constructor(e=new K,t=new K(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Eh)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=Eh.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Eh.copy(this.origin).addScaledVector(this.direction,t),Eh.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){eg.copy(e).add(t).multiplyScalar(.5),tg.copy(t).sub(e).normalize(),ng.copy(this.origin).sub(eg);let i=e.distanceTo(t)*.5,a=-this.direction.dot(tg),o=ng.dot(this.direction),s=-ng.dot(tg),c=ng.lengthSq(),l=Math.abs(1-a*a),u,d,f,p;if(l>0){if(u=a*s-o,d=a*o-s,p=i*l,u>=0){if(d>=-p){if(d<=p){let e=1/l;u*=e,d*=e,f=u*(u+a*d+2*o)+d*(a*u+d+2*s)+c}else d=i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d=-i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d<=-p?(u=Math.max(0,-(-a*i+o)),d=u>0?-i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c):d<=p?(u=0,d=Math.min(Math.max(-i,-s),i),f=d*(d+2*s)+c):(u=Math.max(0,-(a*i+o)),d=u>0?i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c)}else d=a>0?-i:i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(eg).addScaledVector(tg,d),f}intersectSphere(e,t){if(e.radius<0)return null;Eh.subVectors(e.center,this.origin);let n=Eh.dot(this.direction),r=Eh.dot(Eh)-n*n,i=e.radius*e.radius;if(r>i)return null;let a=Math.sqrt(i-r),o=n-a,s=n+a;return s<0?null:o<0?this.at(s,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,i,a,o,s,c=1/this.direction.x,l=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,r=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,r=(e.min.x-d.x)*c),l>=0?(i=(e.min.y-d.y)*l,a=(e.max.y-d.y)*l):(i=(e.max.y-d.y)*l,a=(e.min.y-d.y)*l),n>a||i>r||((i>n||isNaN(n))&&(n=i),(a<r||isNaN(r))&&(r=a),u>=0?(o=(e.min.z-d.z)*u,s=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,s=(e.min.z-d.z)*u),n>s||o>r)||((o>n||n!==n)&&(n=o),(s<r||r!==r)&&(r=s),r<0)?null:this.at(n>=0?n:r,t)}intersectsBox(e){return this.intersectBox(e,Eh)!==null}intersectTriangle(e,t,n,r,i){let a=this.origin,o=this.direction,s=o.x,c=o.y,l=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,p=t.x-a.x,m=t.y-a.y,h=t.z-a.z,g=n.x-a.x,_=n.y-a.y,v=n.z-a.z,y=Math.abs(s),b=Math.abs(c),x=Math.abs(l),S,C,w,T,E,D,O,k,A,j,M,N;if(y>=b&&y>=x?(w=s,D=u,A=p,N=g,s>=0?(S=c,C=l,T=d,E=f,O=m,k=h,j=_,M=v):(S=l,C=c,T=f,E=d,O=h,k=m,j=v,M=_)):b>=x?(w=c,D=d,A=m,N=_,c>=0?(S=l,C=s,T=f,E=u,O=h,k=p,j=v,M=g):(S=s,C=l,T=u,E=f,O=p,k=h,j=g,M=v)):(w=l,D=f,A=h,N=v,l>=0?(S=s,C=c,T=u,E=d,O=p,k=m,j=g,M=_):(S=c,C=s,T=d,E=u,O=m,k=p,j=_,M=g)),w===0)return null;let P=S/w,F=C/w,ee=1/w,I=T-P*D,L=E-F*D,te=O-P*A,ne=k-F*A,re=j-P*N,ie=M-F*N,ae=re*ne-ie*te,oe=I*ie-L*re,se=te*L-ne*I;if(r){if(ae<0||oe<0||se<0)return null}else if((ae<0||oe<0||se<0)&&(ae>0||oe>0||se>0))return null;let ce=ae+oe+se;if(ce===0)return null;let le=ee*(ae*D+oe*A+se*N);return(ce>0?le<0:le>0)?null:this.at(le/ce,i)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},ig=class extends Th{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type=`MeshBasicMaterial`,this.color=new Cp(0xffffff),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Tf,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},ag=new hf,og=new rg,sg=new dh,cg=new K,lg=new K,ug=new K,dg=new K,fg=new K,pg=new K,mg=new K,hg=new K,gg=class extends hp{constructor(e=new yh,t=new ig){super(),this.isMesh=!0,this.type=`Mesh`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}getVertexPosition(e,t){let n=this.geometry,r=n.attributes.position,i=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(r,e);let o=this.morphTargetInfluences;if(i&&o){pg.set(0,0,0);for(let n=0,r=i.length;n<r;n++){let r=o[n],s=i[n];r!==0&&(fg.fromBufferAttribute(s,e),a?pg.addScaledVector(fg,r):pg.addScaledVector(fg.sub(t),r))}t.add(pg)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.material,i=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),sg.copy(n.boundingSphere),sg.applyMatrix4(i),og.copy(e.ray).recast(e.near),sg.containsPoint(og.origin)===!1&&(og.intersectSphere(sg,cg)===null||og.origin.distanceToSquared(cg)>(e.far-e.near)**2)||(ag.copy(i).invert(),og.copy(e.ray).applyMatrix4(ag),(n.boundingBox===null||og.intersectsBox(n.boundingBox)!==!1)&&this._computeIntersections(e,t,og)))}_computeIntersections(e,t,n){let r,i=this.geometry,a=this.material,o=i.index,s=i.attributes.position,c=i.attributes.uv,l=i.attributes.uv1,u=i.attributes.normal,d=i.groups,f=i.drawRange;if(o!==null){if(Array.isArray(a))for(let i=0,s=d.length;i<s;i++){let s=d[i],p=a[s.materialIndex],m=Math.max(s.start,f.start),h=Math.min(o.count,Math.min(s.start+s.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=o.getX(i),d=o.getX(i+1),f=o.getX(i+2);(r=vg(this,p,e,n,c,l,u,a,d,f))&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=s.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),s=Math.min(o.count,f.start+f.count);for(let d=i,f=s;d<f;d+=3){let i=o.getX(d),s=o.getX(d+1),f=o.getX(d+2);(r=vg(this,a,e,n,c,l,u,i,s,f))&&(r.faceIndex=Math.floor(d/3),t.push(r))}}}else if(s!==void 0){if(Array.isArray(a))for(let i=0,o=d.length;i<o;i++){let o=d[i],p=a[o.materialIndex],m=Math.max(o.start,f.start),h=Math.min(s.count,Math.min(o.start+o.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=i,s=i+1,d=i+2;(r=vg(this,p,e,n,c,l,u,a,s,d))&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=o.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),o=Math.min(s.count,f.start+f.count);for(let s=i,d=o;s<d;s+=3){let i=s,o=s+1,d=s+2;(r=vg(this,a,e,n,c,l,u,i,o,d))&&(r.faceIndex=Math.floor(s/3),t.push(r))}}}}};function _g(e,t,n,r,i,a,o,s){if((t.side===1?r.intersectTriangle(o,a,i,!0,s):r.intersectTriangle(i,a,o,t.side===0,s))===null)return null;hg.copy(s),hg.applyMatrix4(e.matrixWorld);let c=n.ray.origin.distanceTo(hg);return c<n.near||c>n.far?null:{distance:c,point:hg.clone(),object:e}}function vg(e,t,n,r,i,a,o,s,c,l){e.getVertexPosition(s,lg),e.getVertexPosition(c,ug),e.getVertexPosition(l,dg);let u=_g(e,t,n,r,lg,ug,dg,mg);if(u){let e=new K;fm.getBarycoord(mg,lg,ug,dg,e),i&&(u.uv=fm.getInterpolatedAttribute(i,s,c,l,e,new G)),a&&(u.uv1=fm.getInterpolatedAttribute(a,s,c,l,e,new G)),o&&(u.normal=fm.getInterpolatedAttribute(o,s,c,l,e,new K),u.normal.dot(r.direction)>0&&u.normal.multiplyScalar(-1));let t={a:s,b:c,c:l,normal:new K,materialIndex:0};fm.getNormal(lg,ug,dg,t.normal),u.face=t,u.barycoord=e}return u}var yg=class extends lf{constructor(e=null,t=1,n=1,r,i,a,o,s,c=ec,l=ec,u,d){super(null,a,o,s,c,l,r,i,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},bg=new dh,xg=new G(.5,.5),Sg=new K,Cg=class{constructor(e=new Ch,t=new Ch,n=new Ch,r=new Ch,i=new Ch,a=new Ch){this.planes=[e,t,n,r,i,a]}set(e,t,n,r,i,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(r),o[4].copy(i),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=Tu,n=!1){let r=this.planes,i=e.elements,a=i[0],o=i[1],s=i[2],c=i[3],l=i[4],u=i[5],d=i[6],f=i[7],p=i[8],m=i[9],h=i[10],g=i[11],_=i[12],v=i[13],y=i[14],b=i[15];if(r[0].setComponents(c-a,f-l,g-p,b-_).normalize(),r[1].setComponents(c+a,f+l,g+p,b+_).normalize(),r[2].setComponents(c+o,f+u,g+m,b+v).normalize(),r[3].setComponents(c-o,f-u,g-m,b-v).normalize(),n)r[4].setComponents(s,d,h,y).normalize(),r[5].setComponents(c-s,f-d,g-h,b-y).normalize();else if(r[4].setComponents(c-s,f-d,g-h,b-y).normalize(),t===2e3)r[5].setComponents(c+s,f+d,g+h,b+y).normalize();else if(t===2001)r[5].setComponents(s,d,h,y).normalize();else throw Error(`THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: `+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),bg.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),bg.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(bg)}intersectsSprite(e){return bg.center.set(0,0,0),bg.radius=.7071067811865476+xg.distanceTo(e.center),bg.applyMatrix4(e.matrixWorld),this.intersectsSphere(bg)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let e=0;e<6;e++)if(t[e].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(Sg.x=r.normal.x>0?e.max.x:e.min.x,Sg.y=r.normal.y>0?e.max.y:e.min.y,Sg.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(Sg)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},wg=new hf,Tg=class e{constructor(){this.coordinateSystem=Tu,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let e=0;e<t.length;e++){let r=t[e];wg.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[e]===void 0&&(n[e]=new Cg),n[e].setFromProjectionMatrix(wg,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let r=0;r<e._count;r++)t[r]===void 0&&(t[r]=new Cg),t[r].copy(n[r]);return this._count=e._count,this}clone(){return new e().copy(this)}},Eg=class extends Th{constructor(e){super(),this.isLineBasicMaterial=!0,this.type=`LineBasicMaterial`,this.color=new Cp(0xffffff),this.map=null,this.linewidth=1,this.linecap=`round`,this.linejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},e_=new K,t_=new K,n_=new hf,r_=new rg,i_=new dh,a_=new K,o_=new K,s_=class extends hp{constructor(e=new yh,t=new Eg){super(),this.isLine=!0,this.type=`Line`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let e=1,r=t.count;e<r;e++)e_.fromBufferAttribute(t,e-1),t_.fromBufferAttribute(t,e),n[e]=n[e-1],n[e]+=e_.distanceTo(t_);e.setAttribute(`lineDistance`,new sh(n,1))}else H(`Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.`);return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),i_.copy(n.boundingSphere),i_.applyMatrix4(r),i_.radius+=i,e.ray.intersectsSphere(i_)===!1)return;n_.copy(r).invert(),r_.copy(e.ray).applyMatrix4(n_);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=this.isLineSegments?2:1,l=n.index,u=n.attributes.position;if(l!==null){let n=Math.max(0,a.start),r=Math.min(l.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=l.getX(i),r=l.getX(i+1),a=c_(this,e,r_,s,n,r,i);a&&t.push(a)}if(this.isLineLoop){let i=l.getX(r-1),a=l.getX(n),o=c_(this,e,r_,s,i,a,r-1);o&&t.push(o)}}else{let n=Math.max(0,a.start),r=Math.min(u.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=c_(this,e,r_,s,i,i+1,i);n&&t.push(n)}if(this.isLineLoop){let i=c_(this,e,r_,s,r-1,n,r-1);i&&t.push(i)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function c_(e,t,n,r,i,a,o){let s=e.geometry.attributes.position;if(e_.fromBufferAttribute(s,i),t_.fromBufferAttribute(s,a),n.distanceSqToSegment(e_,t_,a_,o_)>r)return;a_.applyMatrix4(e.matrixWorld);let c=t.ray.origin.distanceTo(a_);if(!(c<t.near||c>t.far))return{distance:c,point:o_.clone().applyMatrix4(e.matrixWorld),index:o,face:null,faceIndex:null,barycoord:null,object:e}}var l_=class extends Th{constructor(e){super(),this.isPointsMaterial=!0,this.type=`PointsMaterial`,this.color=new Cp(0xffffff),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},u_=new hf,d_=new rg,f_=new dh,p_=new K,m_=class extends hp{constructor(e=new yh,t=new l_){super(),this.isPoints=!0,this.type=`Points`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),f_.copy(n.boundingSphere),f_.applyMatrix4(r),f_.radius+=i,e.ray.intersectsSphere(f_)===!1)return;u_.copy(r).invert(),d_.copy(e.ray).applyMatrix4(u_);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=n.index,l=n.attributes.position;if(c!==null){let n=Math.max(0,a.start),i=Math.min(c.count,a.start+a.count);for(let a=n,o=i;a<o;a++){let n=c.getX(a);p_.fromBufferAttribute(l,n),h_(p_,n,s,r,e,t,this)}}else{let n=Math.max(0,a.start),i=Math.min(l.count,a.start+a.count);for(let a=n,o=i;a<o;a++)p_.fromBufferAttribute(l,a),h_(p_,a,s,r,e,t,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function h_(e,t,n,r,i,a,o){let s=d_.distanceSqToPoint(e);if(s<n){let n=new K;d_.closestPointToPoint(e,n),n.applyMatrix4(r);let c=i.ray.origin.distanceTo(n);if(c<i.near||c>i.far)return;a.push({distance:c,distanceToRay:Math.sqrt(s),point:n,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}var g_=class extends lf{constructor(e,t,n,r,i=rc,a=rc,o,s,c){super(e,t,n,r,i,a,o,s,c),this.isVideoTexture=!0,this.generateMipmaps=!1,this._requestVideoFrameCallbackId=0;let l=this;function u(){l.needsUpdate=!0,l._requestVideoFrameCallbackId=e.requestVideoFrameCallback(u)}`requestVideoFrameCallback`in e&&(this._requestVideoFrameCallbackId=e.requestVideoFrameCallback(u))}clone(){return new this.constructor(this.image).copy(this)}update(){let e=this.image;!(`requestVideoFrameCallback`in e)&&e.readyState>=e.HAVE_CURRENT_DATA&&(this.needsUpdate=!0)}dispose(){this._requestVideoFrameCallbackId!==0&&(this.source.data.cancelVideoFrameCallback(this._requestVideoFrameCallbackId),this._requestVideoFrameCallbackId=0),super.dispose()}},__=class extends lf{constructor(e=[],t=301,n,r,i,a,o,s,c,l){super(e,t,n,r,i,a,o,s,c,l),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},v_=class extends lf{constructor(e,t,n,r,i,a,o,s,c){super(e,t,n,r,i,a,o,s,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},y_=class extends lf{constructor(e,t,n=dc,r,i,a,o=ec,s=ec,c,l=Sc,u=1){if(l!==1026&&l!==1027)throw Error(`THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat`);super({width:e,height:t,depth:u},r,i,a,o,s,l,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new af(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},b_=class extends y_{constructor(e,t=dc,n=301,r,i,a=ec,o=ec,s,c=Sc){let l={width:e,height:e,depth:1},u=[l,l,l,l,l,l];super(e,e,t,n,r,i,a,o,s,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},x_=class extends lf{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},S_=class e extends yh{constructor(e=1,t=1,n=1,r=1,i=1,a=1){super(),this.type=`BoxGeometry`,this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:i,depthSegments:a};let o=this;r=Math.floor(r),i=Math.floor(i),a=Math.floor(a);let s=[],c=[],l=[],u=[],d=0,f=0;p(`z`,`y`,`x`,-1,-1,n,t,e,a,i,0),p(`z`,`y`,`x`,1,-1,n,t,-e,a,i,1),p(`x`,`z`,`y`,1,1,e,n,t,r,a,2),p(`x`,`z`,`y`,1,-1,e,n,-t,r,a,3),p(`x`,`y`,`z`,1,-1,e,t,n,r,i,4),p(`x`,`y`,`z`,-1,-1,e,t,-n,r,i,5),this.setIndex(s),this.setAttribute(`position`,new sh(c,3)),this.setAttribute(`normal`,new sh(l,3)),this.setAttribute(`uv`,new sh(u,2));function p(e,t,n,r,i,a,p,m,h,g,_){let v=a/h,y=p/g,b=a/2,x=p/2,S=m/2,C=h+1,w=g+1,T=0,E=0,D=new K;for(let a=0;a<w;a++){let o=a*y-x;for(let s=0;s<C;s++)D[e]=(s*v-b)*r,D[t]=o*i,D[n]=S,c.push(D.x,D.y,D.z),D[e]=0,D[t]=0,D[n]=m>0?1:-1,l.push(D.x,D.y,D.z),u.push(s/h),u.push(1-a/g),T+=1}for(let e=0;e<g;e++)for(let t=0;t<h;t++){let n=d+t+C*e,r=d+t+C*(e+1),i=d+(t+1)+C*(e+1),a=d+(t+1)+C*e;s.push(n,r,a),s.push(r,i,a),E+=6}o.addGroup(f,E,_),f+=E,d+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},C_=class e extends yh{constructor(e=1,t=1,n=1,r=1){super(),this.type=`PlaneGeometry`,this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let i=e/2,a=t/2,o=Math.floor(n),s=Math.floor(r),c=o+1,l=s+1,u=e/o,d=t/s,f=[],p=[],m=[],h=[];for(let e=0;e<l;e++){let t=e*d-a;for(let n=0;n<c;n++){let r=n*u-i;p.push(r,-t,0),m.push(0,0,1),h.push(n/o),h.push(1-e/s)}}for(let e=0;e<s;e++)for(let t=0;t<o;t++){let n=t+c*e,r=t+c*(e+1),i=t+1+c*(e+1),a=t+1+c*e;f.push(n,r,a),f.push(r,i,a)}this.setIndex(f),this.setAttribute(`position`,new sh(p,3)),this.setAttribute(`normal`,new sh(m,3)),this.setAttribute(`uv`,new sh(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.widthSegments,t.heightSegments)}};function w_(e){let t={};for(let n in e){t[n]={};for(let r in e[n]){let i=e[n][r];if(E_(i))i.isRenderTargetTexture?(H(`UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().`),t[n][r]=null):t[n][r]=i.clone();else if(Array.isArray(i)){if(E_(i[0])){let e=[];for(let t=0,n=i.length;t<n;t++)e[t]=i[t].clone();t[n][r]=e}else t[n][r]=i.slice()}else t[n][r]=i}}return t}function T_(e){let t={};for(let n=0;n<e.length;n++){let r=w_(e[n]);for(let e in r)t[e]=r[e]}return t}function E_(e){return e&&(e.isColor||e.isMatrix3||e.isMatrix4||e.isVector2||e.isVector3||e.isVector4||e.isTexture||e.isQuaternion)}function e1(e){let t=[];for(let n=0;n<e.length;n++)t.push(e[n].clone());return t}function t1(e){let t=e.getRenderTarget();return t===null?e.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:J.workingColorSpace}var n1={clone:w_,merge:T_},r1=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,i1=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,a1=class extends Th{constructor(e){super(),this.isShaderMaterial=!0,this.type=`ShaderMaterial`,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=r1,this.fragmentShader=i1,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=w_(e.uniforms),this.uniformsGroups=e1(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let n in this.uniforms){let r=this.uniforms[n].value;r&&r.isTexture?t.uniforms[n]={type:`t`,value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[n]={type:`c`,value:r.getHex()}:r&&r.isVector2?t.uniforms[n]={type:`v2`,value:r.toArray()}:r&&r.isVector3?t.uniforms[n]={type:`v3`,value:r.toArray()}:r&&r.isVector4?t.uniforms[n]={type:`v4`,value:r.toArray()}:r&&r.isMatrix3?t.uniforms[n]={type:`m3`,value:r.toArray()}:r&&r.isMatrix4?t.uniforms[n]={type:`m4`,value:r.toArray()}:t.uniforms[n]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let e in this.extensions)this.extensions[e]===!0&&(n[e]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let r=e.uniforms[n];switch(this.uniforms[n]={},r.type){case`t`:this.uniforms[n].value=t[r.value]||null;break;case`c`:this.uniforms[n].value=new Cp().setHex(r.value);break;case`v2`:this.uniforms[n].value=new G().fromArray(r.value);break;case`v3`:this.uniforms[n].value=new K().fromArray(r.value);break;case`v4`:this.uniforms[n].value=new uf().fromArray(r.value);break;case`m3`:this.uniforms[n].value=new q().fromArray(r.value);break;case`m4`:this.uniforms[n].value=new hf().fromArray(r.value);break;default:this.uniforms[n].value=r.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let t in e.extensions)this.extensions[t]=e.extensions[t];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},o1=class extends a1{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type=`RawShaderMaterial`}},s1=class extends Th{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type=`MeshDepthMaterial`,this.depthPacking=vu,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},c1=class extends Th{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type=`MeshDistanceMaterial`,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function l1(e,t){return!e||e.constructor===t?e:typeof t.BYTES_PER_ELEMENT==`number`?new t(e):Array.prototype.slice.call(e)}function u1(e){return e!==void 0&&e.inTangents!==void 0&&e.outTangents!==void 0}var d1=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r===void 0?new t.constructor(n):r,this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],i=t[n-1];e:{t:{let a;n:{r:if(!(e<r)){for(let a=n+2;;){if(r===void 0){if(e<i)break r;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(i=r,r=t[++n],e<r)break t}a=t.length;break n}if(!(e>=i)){let o=t[1];e<o&&(n=2,i=o);for(let a=n-2;;){if(i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===a)break;if(r=i,i=t[--n-1],e>=i)break t}a=n,n=0;break n}break e}for(;n<a;){let r=n+a>>>1;e<t[r]?a=r:n=r+1}if(r=t[n],(i=t[n-1])===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,i,r)}return this.interpolate_(n,i,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r;for(let e=0;e!==r;++e)t[e]=n[i+e];return t}interpolate_(){throw Error(`THREE.Interpolant: Call to abstract method.`)}intervalChanged_(){}},f1=class extends d1{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:hu,endingEnd:hu}}intervalChanged_(e,t,n){let r=this.parameterPositions,i=e-2,a=e+1,o=r[i],s=r[a];if(o===void 0)switch(this.getSettings_().endingStart){case gu:i=e,o=2*t-n;break;case _u:i=r.length-2,o=t+r[i]-r[i+1];break;default:i=e,o=n}if(s===void 0)switch(this.getSettings_().endingEnd){case gu:a=e,s=2*n-t;break;case _u:a=1,s=n+r[1]-r[0];break;default:a=e-1,s=t}let c=(n-t)*.5,l=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(s-n),this._offsetPrev=i*l,this._offsetNext=a*l}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(n-t)/(r-t),m=p*p,h=m*p,g=-d*h+2*d*m-d*p,_=(1+d)*h+(-1.5-2*d)*m+(-.5+d)*p+1,v=(-1-f)*h+(1.5+f)*m+.5*p,y=f*h-f*m;for(let e=0;e!==o;++e)i[e]=g*a[l+e]+_*a[c+e]+v*a[s+e]+y*a[u+e];return i}},p1=class extends d1{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=(n-t)/(r-t),u=1-l;for(let e=0;e!==o;++e)i[e]=a[c+e]*u+a[s+e]*l;return i}},m1=class extends d1{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},h1=class extends d1{interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this.inTangents,u=this.outTangents;if(!l||!u){let e=(n-t)/(r-t),l=1-e;for(let t=0;t!==o;++t)i[t]=a[c+t]*l+a[s+t]*e;return i}let d=o*2,f=e-1;for(let p=0;p!==o;++p){let o=a[c+p],m=a[s+p],h=f*d+p*2,g=u[h],_=u[h+1],v=e*d+p*2,y=l[v],b=l[v+1],x=v1(n,t,g,y,r);i[p]=g1(x,o,_,b,m)}return i}};function g1(e,t,n,r,i){let a=1-e;return a*a*a*t+3*a*a*e*n+3*a*e*e*r+e*e*e*i}function _1(e,t,n,r,i){let a=1-e;return 3*a*a*(n-t)+6*a*e*(r-n)+3*e*e*(i-r)}function v1(e,t,n,r,i){let a=(e-t)/(i-t);for(let o=0;o<8;o++){let o=g1(a,t,n,r,i)-e;if(Math.abs(o)<1e-10)break;let s=_1(a,t,n,r,i);if(Math.abs(s)<1e-10)break;a=Math.max(0,Math.min(1,a-o/s))}return a}var y1=class{constructor(e,t,n,r){if(e===void 0)throw Error(`THREE.KeyframeTrack: track name is undefined`);if(t===void 0||t.length===0)throw Error(`THREE.KeyframeTrack: no keyframes in track named `+e);this.name=e,this.times=l1(t,this.TimeBufferType),this.values=l1(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:l1(e.times,Array),values:l1(e.values,Array)};let t=e.getInterpolation();t!==e.DefaultInterpolation&&(n.interpolation=t),u1(e.settings)&&(n.settings={inTangents:l1(e.settings.inTangents,Array),outTangents:l1(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new m1(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new p1(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new f1(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new h1(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case du:t=this.InterpolantFactoryMethodDiscrete;break;case fu:t=this.InterpolantFactoryMethodLinear;break;case pu:t=this.InterpolantFactoryMethodSmooth;break;case mu:t=this.InterpolantFactoryMethodBezier}if(t===void 0){let t=`unsupported interpolation for `+this.ValueTypeName+` keyframe track named `+this.name;if(this.createInterpolant===void 0){if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(t)}return H(`KeyframeTrack:`,t),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return du;case this.InterpolantFactoryMethodLinear:return fu;case this.InterpolantFactoryMethodSmooth:return pu;case this.InterpolantFactoryMethodBezier:return mu}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e;u1(this.settings)&&(b1(this.settings.inTangents,e),b1(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e;u1(this.settings)&&(x1(this.settings.inTangents,e),x1(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,r=n.length,i=0,a=r-1;for(;i!==r&&n[i]<e;)++i;for(;a!==-1&&n[a]>t;)--a;if(++a,i!==0||a!==r){i>=a&&(a=Math.max(a,1),i=a-1);let e=this.getValueSize();this.times=n.slice(i,a),this.values=this.values.slice(i*e,a*e)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(U(`KeyframeTrack: Invalid value size in track.`,this),e=!1);let n=this.times,r=this.values,i=n.length;i===0&&(U(`KeyframeTrack: Track is empty.`,this),e=!1);let a=null;for(let t=0;t!==i;t++){let r=n[t];if(typeof r==`number`&&isNaN(r)){U(`KeyframeTrack: Time is not a valid number.`,this,t,r),e=!1;break}if(a!==null&&a>r){U(`KeyframeTrack: Out of order keys.`,this,t,r,a),e=!1;break}a=r}if(r!==void 0&&ed(r))for(let t=0,n=r.length;t!==n;++t){let n=r[t];if(isNaN(n)){U(`KeyframeTrack: Value is not a valid number.`,this,t,n),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===pu,i=e.length-1,a=1;for(let o=1;o<i;++o){let i=!1,s=e[o];if(s!==e[o+1]&&(o!==1||s!==e[0])){if(r)i=!0;else{let e=o*n,r=e-n,a=e+n;for(let o=0;o!==n;++o){let n=t[e+o];if(n!==t[r+o]||n!==t[a+o]){i=!0;break}}}}if(i){if(o!==a){e[a]=e[o];let r=o*n,i=a*n;for(let e=0;e!==n;++e)t[i+e]=t[r+e]}++a}}if(i>0){e[a]=e[i];for(let e=i*n,r=a*n,o=0;o!==n;++o)t[r+o]=t[e+o];++a}return a===e.length?(this.times=e,this.values=t):(this.times=e.slice(0,a),this.values=t.slice(0,a*n)),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=new this.constructor(this.name,e,t);return n.createInterpolant=this.createInterpolant,u1(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function b1(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]+=t}function x1(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]*=t}y1.prototype.ValueTypeName=``,y1.prototype.TimeBufferType=Float32Array,y1.prototype.ValueBufferType=Float32Array,y1.prototype.DefaultInterpolation=fu;var S1=class extends y1{constructor(e,t,n){super(e,t,n)}};S1.prototype.ValueTypeName=`bool`,S1.prototype.ValueBufferType=Array,S1.prototype.DefaultInterpolation=du,S1.prototype.InterpolantFactoryMethodLinear=void 0,S1.prototype.InterpolantFactoryMethodSmooth=void 0;var C1=class extends y1{constructor(e,t,n,r){super(e,t,n,r)}};C1.prototype.ValueTypeName=`color`;var w1=class extends y1{constructor(e,t,n,r){super(e,t,n,r)}};w1.prototype.ValueTypeName=`number`;var T1=class extends d1{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=(n-t)/(r-t),c=e*o;for(let e=c+o;c!==e;c+=4)bd.slerpFlat(i,0,a,c-o,a,c,s);return i}},E1=class extends y1{constructor(e,t,n,r){super(e,t,n,r)}InterpolantFactoryMethodLinear(e){return new T1(this.times,this.values,this.getValueSize(),e)}};E1.prototype.ValueTypeName=`quaternion`,E1.prototype.InterpolantFactoryMethodSmooth=void 0;var e0=class extends y1{constructor(e,t,n){super(e,t,n)}};e0.prototype.ValueTypeName=`string`,e0.prototype.ValueBufferType=Array,e0.prototype.DefaultInterpolation=du,e0.prototype.InterpolantFactoryMethodLinear=void 0,e0.prototype.InterpolantFactoryMethodSmooth=void 0;var t0=class extends y1{constructor(e,t,n,r){super(e,t,n,r)}};t0.prototype.ValueTypeName=`vector`;var n0=new K,r0=new bd,i0=new K,a0=class extends hp{constructor(){super(),this.isCamera=!0,this.type=`Camera`,this.matrixWorldInverse=new hf,this.projectionMatrix=new hf,this.projectionMatrixInverse=new hf,this.coordinateSystem=Tu,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(n0,r0,i0),i0.x===1&&i0.y===1&&i0.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(n0,r0,i0.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(n0,r0,i0),i0.x===1&&i0.y===1&&i0.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(n0,r0,i0.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},o0=new K,s0=new G,c0=new G,l0=class extends a0{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type=`PerspectiveCamera`,this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=fd*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(dd*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return fd*2*Math.atan(Math.tan(dd*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){o0.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(o0.x,o0.y).multiplyScalar(-e/o0.z),o0.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(o0.x,o0.y).multiplyScalar(-e/o0.z)}getViewSize(e,t){return this.getViewBounds(e,s0,c0),t.subVectors(c0,s0)}setViewOffset(e,t,n,r,i,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(dd*.5*this.fov)/this.zoom,n=2*t,r=this.aspect*n,i=-.5*r,a=this.view;if(this.view!==null&&this.view.enabled){let e=a.fullWidth,o=a.fullHeight;i+=a.offsetX*r/e,t-=a.offsetY*n/o,r*=a.width/e,n*=a.height/o}let o=this.filmOffset;o!==0&&(i+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(i,i+r,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},u0=class extends a0{constructor(e=-1,t=1,n=1,r=-1,i=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type=`OrthographicCamera`,this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=i,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,i,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,i=n-e,a=n+e,o=r+t,s=r-t;if(this.view!==null&&this.view.enabled){let e=(this.right-this.left)/this.view.fullWidth/this.zoom,t=(this.top-this.bottom)/this.view.fullHeight/this.zoom;i+=e*this.view.offsetX,a=i+e*this.view.width,o-=t*this.view.offsetY,s=o-t*this.view.height}this.projectionMatrix.makeOrthographic(i,a,o,s,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},d0=-90,f0=1,p0=class extends hp{constructor(e,t,n){super(),this.type=`CubeCamera`,this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new l0(d0,f0,e,t);r.layers=this.layers,this.add(r);let i=new l0(d0,f0,e,t);i.layers=this.layers,this.add(i);let a=new l0(d0,f0,e,t);a.layers=this.layers,this.add(a);let o=new l0(d0,f0,e,t);o.layers=this.layers,this.add(o);let s=new l0(d0,f0,e,t);s.layers=this.layers,this.add(s);let c=new l0(d0,f0,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,i,a,o,s]=t;for(let e of t)this.remove(e);if(e===2e3)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),i.up.set(0,0,-1),i.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),s.up.set(0,1,0),s.lookAt(0,0,-1);else if(e===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),i.up.set(0,0,1),i.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),s.up.set(0,-1,0),s.lookAt(0,0,-1);else throw Error(`THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: `+e);for(let e of t)this.add(e),e.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[i,a,o,s,c,l]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let m=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let h=!1;h=e.isWebGLRenderer===!0?e.state.buffers.depth.getReversed():e.reversedDepthBuffer,e.setRenderTarget(n,0,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,i),e.setRenderTarget(n,1,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,s),e.setRenderTarget(n,4,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=m,e.setRenderTarget(n,5,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(u,d,f),e.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},m0=class extends l0{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}},h0=RegExp(`[\\[\\]\\.:\\/]`,`g`),g0=`[^\\[\\]\\.:\\/]`,_0=`((?:WC+[\\/:])*)`.replace(`WC`,g0),v0=`(?:\\.(WC+)(?:\\[(.+)\\])?)?`.replace(`WC`,g0),y0=`\\.(WC+)(?:\\[(.+)\\])?`.replace(`WC`,g0),b0=RegExp(`^`+_0+`([^\\[\\]:\\/]+)?`+v0+y0+`$`),x0=[`material`,`materials`,`bones`,`map`],S0=class{constructor(e,t,n){let r=n||C0.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,r)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,i=n.length;r!==i;++r)n[r].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},C0=class e{constructor(t,n,r){this.path=n,this.parsedPath=r||e.parseTrackName(n),this.node=e.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,n,r){return t&&t.isAnimationObjectGroup?new e.Composite(t,n,r):new e(t,n,r)}static sanitizeNodeName(e){return e.replace(/\s/g,`_`).replace(h0,``)}static parseTrackName(e){let t=b0.exec(e);if(t===null)throw Error(`THREE.PropertyBinding: Cannot parse trackName: `+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(`.`);if(r!==void 0&&r!==-1){let e=n.nodeName.substring(r+1);x0.indexOf(e)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=e)}if(n.propertyName===null||n.propertyName.length===0)throw Error(`THREE.PropertyBinding: can not parse propertyName from trackName: `+e);return n}static findNode(e,t){if(t===void 0||t===``||t===`.`||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(e){for(let r=0;r<e.length;r++){let i=e[r];if(i.name===t||i.uuid===t)return i;let a=n(i.children);if(a)return a}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let t=this.node,n=this.parsedPath,r=n.objectName,i=n.propertyName,a=n.propertyIndex;if(t||(t=e.findNode(this.rootNode,n.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){H(`PropertyBinding: No target node found for track: `+this.path+`.`);return}if(r){let e=n.objectIndex;switch(r){case`materials`:if(!t.material){U(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.materials){U(`PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.`,this);return}t=t.material.materials;break;case`bones`:if(!t.skeleton){U(`PropertyBinding: Can not bind to bones as node does not have a skeleton.`,this);return}t=t.skeleton.bones;for(let n=0;n<t.length;n++)if(t[n].name===e){e=n;break}break;case`map`:if(`map`in t){t=t.map;break}if(!t.material){U(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.map){U(`PropertyBinding: Can not bind to material.map as node.material does not have a map.`,this);return}t=t.material.map;break;default:if(t[r]===void 0){U(`PropertyBinding: Can not bind to objectName of node undefined.`,this);return}t=t[r]}if(e!==void 0){if(t[e]===void 0){U(`PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.`,this,t);return}t=t[e]}}let o=t[i];if(o===void 0){U(`PropertyBinding: Trying to update property for track: `+n.nodeName+`.`+i+` but it wasn't found.`,t);return}let s=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?s=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(s=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(a!==void 0){if(i===`morphTargetInfluences`){if(!t.geometry){U(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.`,this);return}if(!t.geometry.morphAttributes){U(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.`,this);return}t.morphTargetDictionary[a]!==void 0&&(a=t.morphTargetDictionary[a])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=a}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][s]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};C0.Composite=S0,C0.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},C0.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},C0.prototype.GetterByBindingType=[C0.prototype._getValue_direct,C0.prototype._getValue_array,C0.prototype._getValue_arrayElement,C0.prototype._getValue_toArray],C0.prototype.SetterByBindingTypeAndVersioning=[[C0.prototype._setValue_direct,C0.prototype._setValue_direct_setNeedsUpdate,C0.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[C0.prototype._setValue_array,C0.prototype._setValue_array_setNeedsUpdate,C0.prototype._setValue_array_setMatrixWorldNeedsUpdate],[C0.prototype._setValue_arrayElement,C0.prototype._setValue_arrayElement_setNeedsUpdate,C0.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[C0.prototype._setValue_fromArray,C0.prototype._setValue_fromArray_setNeedsUpdate,C0.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]],class{static{this.prototype.isMatrix2=!0}constructor(e,t,n,r){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,r)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,r){let i=this.elements;return i[0]=e,i[2]=t,i[1]=n,i[3]=r,this}};function w0(e,t,n,r){let i=T0(r);switch(n){case yc:return e*t;case wc:case Tc:return e*t/i.components*i.byteLength;case Ec:case el:return e*t*2/i.components*i.byteLength;case bc:return e*t*3/i.components*i.byteLength;case xc:case tl:return e*t*4/i.components*i.byteLength;case nl:case rl:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case il:case al:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case sl:case ll:return Math.max(e,16)*Math.max(t,8)/4;case ol:case cl:return Math.max(e,8)*Math.max(t,8)/2;case ul:case dl:case pl:case ml:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case fl:case hl:case gl:case _l:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case vl:return Math.floor((e+4)/5)*Math.floor((t+3)/4)*16;case yl:return Math.floor((e+4)/5)*Math.floor((t+4)/5)*16;case bl:return Math.floor((e+5)/6)*Math.floor((t+4)/5)*16;case xl:return Math.floor((e+5)/6)*Math.floor((t+5)/6)*16;case Sl:return Math.floor((e+7)/8)*Math.floor((t+4)/5)*16;case Cl:return Math.floor((e+7)/8)*Math.floor((t+5)/6)*16;case wl:return Math.floor((e+7)/8)*Math.floor((t+7)/8)*16;case Tl:return Math.floor((e+9)/10)*Math.floor((t+4)/5)*16;case El:return Math.floor((e+9)/10)*Math.floor((t+5)/6)*16;case eu:return Math.floor((e+9)/10)*Math.floor((t+7)/8)*16;case tu:return Math.floor((e+9)/10)*Math.floor((t+9)/10)*16;case nu:return Math.floor((e+11)/12)*Math.floor((t+9)/10)*16;case ru:return Math.floor((e+11)/12)*Math.floor((t+11)/12)*16;case iu:case au:case ou:return Math.ceil(e/4)*Math.ceil(t/4)*16;case su:case cu:return Math.ceil(e/4)*Math.ceil(t/4)*8;case lu:case uu:return Math.ceil(e/4)*Math.ceil(t/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}function T0(e){switch(e){case oc:case sc:return{byteLength:1,components:1};case lc:case cc:case pc:return{byteLength:2,components:1};case mc:case hc:return{byteLength:2,components:4};case dc:case uc:case fc:return{byteLength:4,components:1};case _c:case vc:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${e}.`)}typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`register`,{detail:{revision:`187`}})),typeof window<`u`&&(window.__THREE__?H(`WARNING: Multiple instances of Three.js being imported.`):window.__THREE__=`187`);function E0(){let e=null,t=!1,n=null,r=null;function i(t,a){r=e.requestAnimationFrame(i),n(t,a)}return{start:function(){t!==!0&&n!==null&&e!==null&&(r=e.requestAnimationFrame(i),t=!0)},stop:function(){e!==null&&e.cancelAnimationFrame(r),t=!1},setAnimationLoop:function(e){n=e},setContext:function(t){e=t}}}function ev(e){let t=new WeakMap;function n(t,n){let r=t.array,i=t.usage,a=r.byteLength,o=e.createBuffer(),s;if(e.bindBuffer(n,o),e.bufferData(n,r,i),t.onUploadCallback(),r instanceof Float32Array)s=e.FLOAT;else if(typeof Float16Array<`u`&&r instanceof Float16Array)s=e.HALF_FLOAT;else if(r instanceof Uint16Array)s=t.isFloat16BufferAttribute?e.HALF_FLOAT:e.UNSIGNED_SHORT;else if(r instanceof Int16Array)s=e.SHORT;else if(r instanceof Uint32Array)s=e.UNSIGNED_INT;else if(r instanceof Int32Array)s=e.INT;else if(r instanceof Int8Array)s=e.BYTE;else if(r instanceof Uint8Array)s=e.UNSIGNED_BYTE;else if(r instanceof Uint8ClampedArray)s=e.UNSIGNED_BYTE;else throw Error(`THREE.WebGLAttributes: Unsupported buffer data format: `+r);return{buffer:o,type:s,bytesPerElement:r.BYTES_PER_ELEMENT,version:t.version,size:a}}function r(t,n,r){let i=n.array,a=n.updateRanges;if(e.bindBuffer(r,t),a.length===0)e.bufferSubData(r,0,i);else{a.sort((e,t)=>e.start-t.start);let t=0;for(let e=1;e<a.length;e++){let n=a[t],r=a[e];r.start<=n.start+n.count+1?n.count=Math.max(n.count,r.start+r.count-n.start):(++t,a[t]=r)}a.length=t+1;for(let t=0,n=a.length;t<n;t++){let n=a[t];e.bufferSubData(r,n.start*i.BYTES_PER_ELEMENT,i,n.start,n.count)}n.clearUpdateRanges()}n.onUploadCallback()}return{get:function(e){return e.isInterleavedBufferAttribute&&(e=e.data),t.get(e)},remove:function(n){n.isInterleavedBufferAttribute&&(n=n.data);let r=t.get(n);r&&(e.deleteBuffer(r.buffer),t.delete(n))},update:function(e,i){if(e.isInterleavedBufferAttribute&&(e=e.data),e.isGLBufferAttribute){let n=t.get(e);(!n||n.version<e.version)&&t.set(e,{buffer:e.buffer,type:e.type,bytesPerElement:e.elementSize,version:e.version});return}let a=t.get(e);if(a===void 0)t.set(e,n(e,i));else if(a.version<e.version){if(a.size!==e.array.byteLength)throw Error(`THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.`);r(a.buffer,e,i),a.version=e.version}}}}var Y={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:`gl_FragColor = linearToOutputTexel( gl_FragColor );`,colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lightprobes_pars_fragment:`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distance_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distance_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},X={common:{diffuse:{value:new Cp(0xffffff)},opacity:{value:1},map:{value:null},mapTransform:{value:new q},alphaMap:{value:null},alphaMapTransform:{value:new q},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new q}},envmap:{envMap:{value:null},envMapRotation:{value:new q},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new q}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new q}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new q},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new q},normalScale:{value:new G(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new q},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new q}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new q}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new q}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Cp(0xffffff)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new Cp(0xffffff)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new q},alphaTest:{value:0},uvTransform:{value:new q}},sprite:{diffuse:{value:new Cp(0xffffff)},opacity:{value:1},center:{value:new G(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new q},alphaMap:{value:null},alphaMapTransform:{value:new q},alphaTest:{value:0}}},tv={basic:{uniforms:T_([X.common,X.specularmap,X.envmap,X.aomap,X.lightmap,X.fog]),vertexShader:Y.meshbasic_vert,fragmentShader:Y.meshbasic_frag},lambert:{uniforms:T_([X.common,X.specularmap,X.envmap,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.fog,X.lights,{emissive:{value:new Cp(0)},envMapIntensity:{value:1}}]),vertexShader:Y.meshlambert_vert,fragmentShader:Y.meshlambert_frag},phong:{uniforms:T_([X.common,X.specularmap,X.envmap,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.fog,X.lights,{emissive:{value:new Cp(0)},specular:{value:new Cp(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Y.meshphong_vert,fragmentShader:Y.meshphong_frag},standard:{uniforms:T_([X.common,X.envmap,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.roughnessmap,X.metalnessmap,X.fog,X.lights,{emissive:{value:new Cp(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Y.meshphysical_vert,fragmentShader:Y.meshphysical_frag},toon:{uniforms:T_([X.common,X.aomap,X.lightmap,X.emissivemap,X.bumpmap,X.normalmap,X.displacementmap,X.gradientmap,X.fog,X.lights,{emissive:{value:new Cp(0)}}]),vertexShader:Y.meshtoon_vert,fragmentShader:Y.meshtoon_frag},matcap:{uniforms:T_([X.common,X.bumpmap,X.normalmap,X.displacementmap,X.fog,{matcap:{value:null}}]),vertexShader:Y.meshmatcap_vert,fragmentShader:Y.meshmatcap_frag},points:{uniforms:T_([X.points,X.fog]),vertexShader:Y.points_vert,fragmentShader:Y.points_frag},dashed:{uniforms:T_([X.common,X.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Y.linedashed_vert,fragmentShader:Y.linedashed_frag},depth:{uniforms:T_([X.common,X.displacementmap]),vertexShader:Y.depth_vert,fragmentShader:Y.depth_frag},normal:{uniforms:T_([X.common,X.bumpmap,X.normalmap,X.displacementmap,{opacity:{value:1}}]),vertexShader:Y.meshnormal_vert,fragmentShader:Y.meshnormal_frag},sprite:{uniforms:T_([X.sprite,X.fog]),vertexShader:Y.sprite_vert,fragmentShader:Y.sprite_frag},background:{uniforms:{uvTransform:{value:new q},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Y.background_vert,fragmentShader:Y.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new q}},vertexShader:Y.backgroundCube_vert,fragmentShader:Y.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Y.cube_vert,fragmentShader:Y.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Y.equirect_vert,fragmentShader:Y.equirect_frag},distance:{uniforms:T_([X.common,X.displacementmap,{referencePosition:{value:new K},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Y.distance_vert,fragmentShader:Y.distance_frag},shadow:{uniforms:T_([X.lights,X.fog,{color:{value:new Cp(0)},opacity:{value:1}}]),vertexShader:Y.shadow_vert,fragmentShader:Y.shadow_frag}};tv.physical={uniforms:T_([tv.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new q},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new q},clearcoatNormalScale:{value:new G(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new q},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new q},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new q},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new q},sheen:{value:0},sheenColor:{value:new Cp(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new q},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new q},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new q},transmissionSamplerSize:{value:new G},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new q},attenuationDistance:{value:0},attenuationColor:{value:new Cp(0)},specularColor:{value:new Cp(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new q},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new q},anisotropyVector:{value:new G},anisotropyMap:{value:null},anisotropyMapTransform:{value:new q}}]),vertexShader:Y.meshphysical_vert,fragmentShader:Y.meshphysical_frag};var nv={r:0,b:0,g:0},rv=new hf,iv=new q;iv.set(-1,0,0,0,1,0,0,0,1);function av(e,t,n,r,i,a){let o=new Cp(0),s=i===!0?0:1,c,l,u=null,d=0,f=null;function p(e){let n=e.isScene===!0?e.background:null;if(n&&n.isTexture){let r=e.backgroundBlurriness>0;n=t.get(n,r)}return n}function m(t,r){t.getRGB(nv,t1(e)),n.buffers.color.setClear(nv.r,nv.g,nv.b,r,a)}return{getClearColor:function(){return o},setClearColor:function(e,t=1){o.set(e),s=t,m(o,s)},getClearAlpha:function(){return s},setClearAlpha:function(e){s=e,m(o,s)},render:function(t){let r=!1,i=p(t);i===null?m(o,s):i&&i.isColor&&(m(i,1),r=!0);let c=e.xr.getEnvironmentBlendMode();c===`additive`?n.buffers.color.setClear(0,0,0,1,a):c===`alpha-blend`&&n.buffers.color.setClear(0,0,0,0,a),(e.autoClear||r)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil))},addToRenderList:function(t,n){let i=p(n);i&&i.isCubeTexture?(l===void 0&&(l=new gg(new S_(1,1,1),new a1({name:`BackgroundCubeMaterial`,uniforms:w_(tv.backgroundCube.uniforms),vertexShader:tv.backgroundCube.vertexShader,fragmentShader:tv.backgroundCube.fragmentShader,side:1,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute(`normal`),l.geometry.deleteAttribute(`uv`),l.onBeforeRender=function(e,t,n){this.matrixWorld.copyPosition(n.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(l)),l.material.uniforms.envMap.value=i,l.material.uniforms.backgroundBlurriness.value=n.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(rv.makeRotationFromEuler(n.backgroundRotation)).transpose(),i.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(iv),l.material.toneMapped=J.getTransfer(i.colorSpace)!==Su,(u!==i||d!==i.version||f!==e.toneMapping)&&(l.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),l.layers.enableAll(),t.unshift(l,l.geometry,l.material,0,0,null)):i&&i.isTexture&&(c===void 0&&(c=new gg(new C_(2,2),new a1({name:`BackgroundMaterial`,uniforms:w_(tv.background.uniforms),vertexShader:tv.background.vertexShader,fragmentShader:tv.background.fragmentShader,side:0,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute(`normal`),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=i,c.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,c.material.toneMapped=J.getTransfer(i.colorSpace)!==Su,i.matrixAutoUpdate===!0&&i.updateMatrix(),c.material.uniforms.uvTransform.value.copy(i.matrix),(u!==i||d!==i.version||f!==e.toneMapping)&&(c.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),c.layers.enableAll(),t.unshift(c,c.geometry,c.material,0,0,null))},dispose:function(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}}}function ov(e,t){let n=e.getParameter(e.MAX_VERTEX_ATTRIBS),r={},i=u(null),a=i,o=!1;function s(t){return e.bindVertexArray(t)}function c(t){return e.deleteVertexArray(t)}function l(t,n,i,a){let o=a.wireframe===!0,s=r[n.id];s===void 0&&(s={},r[n.id]=s);let c=t.isInstancedMesh===!0?t.id:0,l=s[c];l===void 0&&(l={},s[c]=l);let d=l[i.id];d===void 0&&(d={},l[i.id]=d);let f=d[o];return f===void 0&&(f=u(e.createVertexArray()),d[o]=f),f}function u(e){let t=[],r=[],i=[];for(let e=0;e<n;e++)t[e]=0,r[e]=0,i[e]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:t,enabledAttributes:r,attributeDivisors:i,object:e,attributes:{},index:null}}function d(e,t,n,r){let i=a.attributes,o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=i[t],r=o[t];if(r===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(r=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(r=e.instanceColor)),n===void 0||n.attribute!==r||r&&n.data!==r.data)return!0;s++}return a.attributesNum!==s||a.index!==r}function f(e,t,n,r){let i={},o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=o[t];n===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(n=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(n=e.instanceColor));let r={};r.attribute=n,n&&n.data&&(r.data=n.data),i[t]=r,s++}a.attributes=i,a.attributesNum=s,a.index=r}function p(){let e=a.newAttributes;for(let t=0,n=e.length;t<n;t++)e[t]=0}function m(e){h(e,0)}function h(t,n){let r=a.newAttributes,i=a.enabledAttributes,o=a.attributeDivisors;r[t]=1,i[t]===0&&(e.enableVertexAttribArray(t),i[t]=1),o[t]!==n&&(e.vertexAttribDivisor(t,n),o[t]=n)}function g(){let t=a.newAttributes,n=a.enabledAttributes;for(let r=0,i=n.length;r<i;r++)n[r]!==t[r]&&(e.disableVertexAttribArray(r),n[r]=0)}function _(t,n,r,i,a,o,s){s===!0?e.vertexAttribIPointer(t,n,r,a,o):e.vertexAttribPointer(t,n,r,i,a,o)}function v(n,r,i,a){p();let o=a.attributes,s=i.getAttributes(),c=r.defaultAttributeValues;for(let r in s){let i=s[r];if(i.location>=0){let s=o[r];if(s===void 0&&(r===`instanceMatrix`&&n.instanceMatrix&&(s=n.instanceMatrix),r===`instanceColor`&&n.instanceColor&&(s=n.instanceColor)),s!==void 0){let r=s.normalized,o=s.itemSize,c=t.get(s);if(c===void 0)continue;let l=c.buffer,u=c.type,d=c.bytesPerElement,f=u===e.INT||u===e.UNSIGNED_INT||s.gpuType===1013;if(s.isInterleavedBufferAttribute){let t=s.data,c=t.isInterleavedBuffer===!0?t.stride:t.itemSize,p=s.offset;if(t.isInstancedInterleavedBuffer||t.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)h(i.location+e,t.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=t.meshPerAttribute*t.count)}else for(let e=0;e<i.locationSize;e++)m(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)_(i.location+e,o/i.locationSize,u,r,c*d,(p+o/i.locationSize*e)*d,f)}else{if(s.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)h(i.location+e,s.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=s.meshPerAttribute*s.count)}else for(let e=0;e<i.locationSize;e++)m(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)_(i.location+e,o/i.locationSize,u,r,o*d,o/i.locationSize*e*d,f)}}else if(c!==void 0){let t=c[r];if(t!==void 0)switch(t.length){case 2:e.vertexAttrib2fv(i.location,t);break;case 3:e.vertexAttrib3fv(i.location,t);break;case 4:e.vertexAttrib4fv(i.location,t);break;default:e.vertexAttrib1fv(i.location,t)}}}}g()}function y(){b(),o=!0,a!==i&&(a=i,s(a.object))}function b(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:function(n,r,i,c,u){let p=!1,m=l(n,c,i,r);a!==m&&(a=m,s(a.object)),(p=d(n,c,i,u))&&f(n,c,i,u),u!==null&&t.update(u,e.ELEMENT_ARRAY_BUFFER),(p||o)&&(o=!1,v(n,r,i,c),u!==null&&e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,t.get(u).buffer))},reset:y,resetDefaultState:b,dispose:function(){y();for(let e in r){let t=r[e];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)c(t[e].object),delete t[e];delete n[e]}}delete r[e]}},releaseStatesOfGeometry:function(e){if(r[e.id]===void 0)return;let t=r[e.id];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)c(t[e].object),delete t[e];delete n[e]}}delete r[e.id]},releaseStatesOfObject:function(e){for(let t in r){let n=r[t],i=e.isInstancedMesh===!0?e.id:0,a=n[i];if(a!==void 0){for(let e in a){let t=a[e];for(let e in t)c(t[e].object),delete t[e];delete a[e]}delete n[i],Object.keys(n).length===0&&delete r[t]}}},releaseStatesOfProgram:function(e){for(let t in r){let n=r[t];for(let t in n){let r=n[t];if(r[e.id]===void 0)continue;let i=r[e.id];for(let e in i)c(i[e].object),delete i[e];delete r[e.id]}}},initAttributes:p,enableAttribute:m,disableUnusedAttributes:g}}function sv(e,t,n){let r;this.setMode=function(e){r=e},this.render=function(t,i){e.drawArrays(r,t,i),n.update(i,r,1)},this.renderInstances=function(t,i,a){a!==0&&(e.drawArraysInstanced(r,t,i,a),n.update(i,r,a))},this.renderMultiDraw=function(e,i,a){if(a===0)return;t.get(`WEBGL_multi_draw`).multiDrawArraysWEBGL(r,e,0,i,0,a);let o=0;for(let e=0;e<a;e++)o+=i[e];n.update(o,r,1)}}function cv(e,t,n,r){let i;function a(t){if(t===`highp`){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.HIGH_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.HIGH_FLOAT).precision>0)return`highp`;t=`mediump`}return t===`mediump`&&e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.MEDIUM_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.MEDIUM_FLOAT).precision>0?`mediump`:`lowp`}let o=n.precision===void 0?`highp`:n.precision,s=a(o);s!==o&&(H(`WebGLRenderer:`,o,`not supported, using`,s,`instead.`),o=s);let c=n.reversedDepthBuffer===!0&&t.has(`EXT_clip_control`),l=n.logarithmicDepthBuffer===!0&&c===!1;n.reversedDepthBuffer===!0&&c===!1&&H(`WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.`),n.logarithmicDepthBuffer===!0&&c===!0&&H(`WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.`);let u=e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS),d=e.getParameter(e.MAX_VERTEX_TEXTURE_IMAGE_UNITS),f=e.getParameter(e.MAX_TEXTURE_SIZE),p=e.getParameter(e.MAX_CUBE_MAP_TEXTURE_SIZE),m=e.getParameter(e.MAX_VERTEX_ATTRIBS),h=e.getParameter(e.MAX_VERTEX_UNIFORM_VECTORS),g=e.getParameter(e.MAX_VARYING_VECTORS),_=e.getParameter(e.MAX_FRAGMENT_UNIFORM_VECTORS),v=e.getParameter(e.MAX_SAMPLES),y=e.getParameter(e.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:function(){if(i!==void 0)return i;if(t.has(`EXT_texture_filter_anisotropic`)===!0){let n=t.get(`EXT_texture_filter_anisotropic`);i=e.getParameter(n.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i},getMaxPrecision:a,textureFormatReadable:function(t){return t===1023||r.convert(t)===e.getParameter(e.IMPLEMENTATION_COLOR_READ_FORMAT)},textureTypeReadable:function(n){let i=n===1016&&(t.has(`EXT_color_buffer_half_float`)||t.has(`EXT_color_buffer_float`));return!(n!==1009&&n!==1015&&!i&&r.convert(n)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_TYPE))},precision:o,logarithmicDepthBuffer:l,reversedDepthBuffer:c,maxTextures:u,maxVertexTextures:d,maxTextureSize:f,maxCubemapSize:p,maxAttributes:m,maxVertexUniforms:h,maxVaryings:g,maxFragmentUniforms:_,maxSamples:v,samples:y}}function lv(e){let t=this,n=null,r=0,i=!1,a=!1,o=new Ch,s=new q,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(e,t){let n=e.length!==0||t||r!==0||i;return i=t,r=e.length,n},this.beginShadows=function(){a=!0,l(null)},this.endShadows=function(){a=!1},this.setGlobalState=function(e,t){n=l(e,t,0)},this.setState=function(o,s,u){let d=o.clippingPlanes,f=o.clipIntersection,p=o.clipShadows,m=e.get(o);if(!i||d===null||d.length===0||a&&!p)a?l(null):(c.value!==n&&(c.value=n,c.needsUpdate=r>0),t.numPlanes=r,t.numIntersection=0);else{let e=a?0:r,t=e*4,i=m.clippingState||null;c.value=i,i=l(d,s,t,u);for(let e=0;e!==t;++e)i[e]=n[e];m.clippingState=i,this.numIntersection=f?this.numPlanes:0,this.numPlanes+=e}};function l(e,n,r,i){let a=e===null?0:e.length,l=null;if(a!==0){if(l=c.value,i!==!0||l===null){let t=r+a*4,i=n.matrixWorldInverse;s.getNormalMatrix(i),(l===null||l.length<t)&&(l=new Float32Array(t));for(let t=0,n=r;t!==a;++t,n+=4)o.copy(e[t]).applyMatrix4(i,s),o.normal.toArray(l,n),l[n+3]=o.constant}c.value=l,c.needsUpdate=!0}return t.numPlanes=a,t.numIntersection=0,l}}var uv=class extends ff{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new __(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new S_(5,5,5),i=new a1({name:`CubemapFromEquirect`,uniforms:w_(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:1,blending:0});i.uniforms.tEquirect.value=t;let a=new gg(r,i),o=t.minFilter;return t.minFilter===1008&&(t.minFilter=rc),new p0(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,r=!0){let i=e.getRenderTarget();for(let i=0;i<6;i++)e.setRenderTarget(this,i),e.clear(t,n,r);e.setRenderTarget(i)}},dv=256,fv=3,pv=20,mv=256,hv=16,gv=3,_v=new K,vv=new Cp,yv=class e{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new p0(1,10,null),this._boxMesh=new gg(new S_(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,r=100,i={}){let{size:a=256,position:o=_v}=i,s=this._renderer;this._setSize(a);let c=this._allocateTarget(),l=this._getSourceTarget(!0);t>0&&(l.texture.mipmapsAutoUpdate=!1);let u=s.autoClear,d=s.autoClearColor,f=s.autoClearDepth,p=s.autoClearStencil,m=e.background;s.autoClear=!0,s.autoClearColor=!0,s.autoClearDepth=!0,s.autoClearStencil=!0,m===null&&(e.background=s.getClearColor(vv));let h=new p0(n,r,l);return h.position.copy(o),h.update(s,e),s.autoClear=u,s.autoClearColor=d,s.autoClearDepth=f,s.autoClearStencil=p,e.background=m,t>0&&(l.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Ev(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Tv(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(dv,gd(e))}_fromTexture(e,t){e.mapping===301||e.mapping===302?this._setSize(e.image.length===0?dv:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._textureToCubemap(e),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=bv(e,!1,!1),n=Math.log2(e)-fv;for(let r=0;r<=n;r++)t.texture.mipmaps.push({width:e>>r,height:e>>r});return t.texture.name=`PMREM`,t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=bv(t,!0,e)),this._sourceTarget}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(e,t,n){let r=this._boxMesh,i=this._cubeCamera;r.material=n,i.renderTarget=e,i.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),i.update(this._renderer,r),e.viewport.set(0,0,e.width,e.height)}_textureToCubemap(e){let t;e.mapping===301||e.mapping===302?(this._cubemapMaterial===null&&(this._cubemapMaterial=Ev()),t=this._cubemapMaterial,t.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Tv()),t=this._equirectMaterial),t.uniforms.envMap.value=e,this._renderCube(this._getSourceTarget(),0,t)}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=Sv(),this._integrationMaterial=Cv());let n=this._cubeSize,r=t.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let a=this._integrationMaterial.uniforms;a.envMap.value=this._sourceTarget.texture,a.sourceLod.value=Math.log2(n/hv);for(let o=0;o<=r;o++){let s=e.lodToRoughness(o,r);if(o>r-gv)a.roughness.value=s,this._renderCube(t,o,this._integrationMaterial);else{let e=s>0?Math.log2(n)+.5*Math.log2(6/(mv*s**4))+.5:0;i.roughness.value=s,i.lodBias.value=e,this._renderCube(t,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=wv());let n=this._blurMaterial,r=n.uniforms,i=this._sourceTarget;r.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,r.envMap.value=i.texture,this._renderCube(e,0,n),r.envMap.value=e.texture,this._renderCube(i,0,n)}};function bv(e,t,n){return new uv(e,{minFilter:ac,generateMipmaps:t,type:pc,colorSpace:bu,depthBuffer:n})}function xv(e,t,n){return new a1({name:e,uniforms:t,vertexShader:Y.cube_vert,fragmentShader:n,side:1,blending:0,depthTest:!1,depthWrite:!1})}function Sv(){return xv(`PMREMGGXConvolution`,{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${mv}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Cv(){return xv(`PMREMGGXIntegration`,{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:hv}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function wv(){return xv(`PMREMSphericalGaussianBlur`,{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${pv}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function Tv(){return xv(`PMREMEquirectangularToCubemap`,{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Ev(){return xv(`PMREMCubemapToCubemap`,{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function ey(e){let t=new WeakMap,n=new WeakMap,r=null;function i(n){if(n&&n.isTexture){let r=n.mapping;if(r===303||r===304){if(t.has(n))return o(t.get(n).texture,n.mapping);{let r=n.image;if(r&&r.height>0){let i=new uv(r.height);return i.fromEquirectangularTexture(e,n),t.set(n,i),n.addEventListener(`dispose`,c),o(i.texture,n.mapping)}return null}}}return n}function a(t){if(t&&t.isTexture&&t.isPMREMTexture!==!0){let i=t.mapping,a=i===303||i===304,o=i===301||i===302;if(a||o){let i=n.get(t),c=i===void 0?0:i.texture.pmremVersion;if(t.isRenderTargetTexture&&t.pmremVersion!==c)return r===null&&(r=new yv(e)),i=a?r.fromEquirectangular(t,i):r.fromCubemap(t,i),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),i.texture;if(i!==void 0)return i.texture;{let c=t.image;return a&&c&&c.height>0||o&&c&&s(c)?(r===null&&(r=new yv(e)),i=a?r.fromEquirectangular(t):r.fromCubemap(t),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),t.addEventListener(`dispose`,l),i.texture):null}}}return t}function o(e,t){return t===303?e.mapping=301:t===304&&(e.mapping=302),e}function s(e){let t=0;for(let n=0;n<6;n++)e[n]!==void 0&&t++;return t===6}function c(e){let n=e.target;n.removeEventListener(`dispose`,c);let r=t.get(n);r!==void 0&&(t.delete(n),r.dispose())}function l(e){let t=e.target;t.removeEventListener(`dispose`,l);let r=n.get(t);r!==void 0&&(n.delete(t),r.dispose())}return{get:function(e,t=!1){return e==null?null:t?a(e):i(e)},dispose:function(){t=new WeakMap,n=new WeakMap,r!==null&&(r.dispose(),r=null)}}}function ty(e){let t={};function n(n){if(t[n]!==void 0)return t[n];let r=e.getExtension(n);return t[n]=r,r}return{has:function(e){return n(e)!==null},init:function(){n(`EXT_color_buffer_float`),n(`WEBGL_clip_cull_distance`),n(`OES_texture_float_linear`),n(`EXT_color_buffer_half_float`),n(`WEBGL_multisampled_render_to_texture`),n(`WEBGL_render_shared_exponent`)},get:function(e){let t=n(e);return t===null&&od(`WebGLRenderer: `+e+` extension not supported.`),t}}}function ny(e,t,n,r){let i={},a=new WeakMap,o=new FinalizationRegistry(e=>delete i[e]);function s(e){c(e.target)}function c(e){e.index!==null&&t.remove(e.index);for(let n in e.attributes)t.remove(e.attributes[n]);e.removeEventListener(`dispose`,s),delete i[e.id],o.unregister(e);let c=a.get(e);c&&(t.remove(c),a.delete(e)),r.releaseStatesOfGeometry(e),e.isInstancedBufferGeometry===!0&&delete e._maxInstanceCount,n.memory.geometries--}function l(e){let n=e.index,r=e.attributes.position,i=0;if(r===void 0)return;let o=n===null?r.array.length/3-1:n.array.length,s=new(r.count>=65535?oh:ah)(Math.ceil(o/3)*6,1),c=s.array;if(n!==null){let e=n.array;i=n.version;for(let t=0,n=0;t<o;t+=3){let r=e[t+0],i=e[t+1],a=e[t+2];c[n++]=r,c[n++]=i,c[n++]=i,c[n++]=a,c[n++]=a,c[n++]=r}}else{i=r.version;for(let e=0,t=0;e<o;e+=3){let n=e+0,r=e+1,i=e+2;c[t++]=n,c[t++]=r,c[t++]=r,c[t++]=i,c[t++]=i,c[t++]=n}}s.version=i;let l=a.get(e);l&&t.remove(l),a.set(e,s)}return{get:function(e,t){return i[t.id]===void 0&&(t.addEventListener(`dispose`,s),i[t.id]=new WeakRef(t),o.register(t,t.id,t),n.memory.geometries++),t},update:function(n){let r=n.attributes;for(let n in r)t.update(r[n],e.ARRAY_BUFFER)},getWireframeAttribute:function(e){let t=a.get(e);if(t){let n=e.index;n!==null&&t.version<n.version&&l(e)}else l(e);return a.get(e)},dispose:function(){for(let e in i){let t=i[e].deref();t!==void 0&&c(t)}}}}function ry(e,t,n){let r,i,a;this.setMode=function(e){r=e},this.setIndex=function(e){i=e.type,a=e.bytesPerElement},this.render=function(t,o){e.drawElements(r,o,i,t*a),n.update(o,r,1)},this.renderInstances=function(t,o,s){s!==0&&(e.drawElementsInstanced(r,o,i,t*a,s),n.update(o,r,s))},this.renderMultiDraw=function(e,a,o){if(o===0)return;t.get(`WEBGL_multi_draw`).multiDrawElementsWEBGL(r,a,0,i,e,0,o);let s=0;for(let e=0;e<o;e++)s+=a[e];n.update(s,r,1)}}function iy(e){let t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};return{memory:t,render:n,programs:null,autoReset:!0,reset:function(){n.calls=0,n.triangles=0,n.points=0,n.lines=0},update:function(t,r,i){switch(n.calls++,r){case e.TRIANGLES:n.triangles+=t/3*i;break;case e.LINES:n.lines+=t/2*i;break;case e.LINE_STRIP:n.lines+=i*(t-1);break;case e.LINE_LOOP:n.lines+=i*t;break;case e.POINTS:n.points+=i*t;break;default:U(`WebGLInfo: Unknown draw mode:`,r)}}}}function ay(e,t,n){let r=new WeakMap,i=new uf;return{update:function(a,o,s){let c=a.morphTargetInfluences,l=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=l===void 0?0:l.length,d=r.get(o);if(d===void 0||d.count!==u){d!==void 0&&d.texture.dispose();let e=o.morphAttributes.position!==void 0,n=o.morphAttributes.normal!==void 0,a=o.morphAttributes.color!==void 0,s=o.morphAttributes.position||[],c=o.morphAttributes.normal||[],l=o.morphAttributes.color||[],f=0;e===!0&&(f=1),n===!0&&(f=2),a===!0&&(f=3);let p=o.attributes.position.count*f,m=1;p>t.maxTextureSize&&(m=Math.ceil(p/t.maxTextureSize),p=t.maxTextureSize);let h=new Float32Array(p*m*4*u),g=new pf(h,p,m,u);g.type=fc,g.needsUpdate=!0;let _=f*4;for(let t=0;t<u;t++){let r=s[t],o=c[t],u=l[t],d=p*m*4*t;for(let t=0;t<r.count;t++){let s=t*_;e===!0&&(i.fromBufferAttribute(r,t),h[d+s+0]=i.x,h[d+s+1]=i.y,h[d+s+2]=i.z,h[d+s+3]=0),n===!0&&(i.fromBufferAttribute(o,t),h[d+s+4]=i.x,h[d+s+5]=i.y,h[d+s+6]=i.z,h[d+s+7]=0),a===!0&&(i.fromBufferAttribute(u,t),h[d+s+8]=i.x,h[d+s+9]=i.y,h[d+s+10]=i.z,h[d+s+11]=u.itemSize===4?i.w:1)}}d={count:u,texture:g,size:new G(p,m)},r.set(o,d);function v(){g.dispose(),r.delete(o),o.removeEventListener(`dispose`,v)}o.addEventListener(`dispose`,v)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)s.getUniforms().setValue(e,`morphTexture`,a.morphTexture,n);else{let t=0;for(let e=0;e<c.length;e++)t+=c[e];let n=o.morphTargetsRelative?1:1-t;s.getUniforms().setValue(e,`morphTargetBaseInfluence`,n),s.getUniforms().setValue(e,`morphTargetInfluences`,c)}s.getUniforms().setValue(e,`morphTargetsTexture`,d.texture,n),s.getUniforms().setValue(e,`morphTargetsTextureSize`,d.size)}}}function oy(e,t,n,r,i){let a=new WeakMap;function o(e){let t=e.target;t.removeEventListener(`dispose`,o),r.releaseStatesOfObject(t),n.remove(t.instanceMatrix),t.instanceColor!==null&&n.remove(t.instanceColor)}return{update:function(r){let s=i.render.frame,c=r.geometry,l=t.get(r,c);if(a.get(l)!==s&&(t.update(l),a.set(l,s)),r.isInstancedMesh&&(r.hasEventListener(`dispose`,o)===!1&&r.addEventListener(`dispose`,o),a.get(r)!==s&&(n.update(r.instanceMatrix,e.ARRAY_BUFFER),r.instanceColor!==null&&n.update(r.instanceColor,e.ARRAY_BUFFER),a.set(r,s))),r.isSkinnedMesh){let e=r.skeleton;a.get(e)!==s&&(e.update(),a.set(e,s))}return l},dispose:function(){a=new WeakMap}}}var sy={1:`LINEAR_TONE_MAPPING`,2:`REINHARD_TONE_MAPPING`,3:`CINEON_TONE_MAPPING`,4:`ACES_FILMIC_TONE_MAPPING`,6:`AGX_TONE_MAPPING`,7:`NEUTRAL_TONE_MAPPING`,5:`CUSTOM_TONE_MAPPING`};function cy(e,t,n,r,i,a){let o=new ff(t,n,{type:e,depthBuffer:i,stencilBuffer:a,samples:r?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),s=null,c=null,l=null,u=new yh;u.setAttribute(`position`,new sh([-1,3,0,-1,-1,0,3,-1,0],3)),u.setAttribute(`uv`,new sh([0,2,0,0,2,0],2));let d=new o1({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new gg(u,d),p=new u0(-1,1,1,-1,0,1),m=null,h=null,g=!1,_,v=null,y=[],b=!1;this.setSize=function(e,t){o.setSize(e,t),s!==null&&s.setSize(e,t),c!==null&&c.setSize(e,t);for(let n=0;n<y.length;n++){let r=y[n];r.setSize&&r.setSize(e,t)}},this.setEffects=function(e){y=e,b=y.length>0&&y[0].isRenderPass===!0;let t=o.width,n=o.height;y.length>0&&s===null&&(s=new ff(t,n,{type:pc,depthBuffer:!1,stencilBuffer:!1}),c=new ff(t,n,{type:pc,depthBuffer:!1,stencilBuffer:!1}));let r=i===!0&&y.some(e=>e.needsDepthTexture===!0);r!==(o.depthTexture!==null)&&(r===!0&&l===null&&(l=new y_(t,n),a===!0&&(l.format=Cc,l.type=gc)),o.dispose(),o.depthTexture=r?l:null,o.resolveDepthBuffer=r,o.storeMultisampledDepthBuffer=r);for(let e=0;e<y.length;e++){let i=y[e];i.setSize&&i.setSize(t,n),r&&i.needsDepthTexture===!0&&i.setDepthTexture&&i.setDepthTexture(l)}},this.begin=function(e,t){if(g||e.toneMapping===0&&y.length===0)return!1;if(v=t,t!==null){let e=t.width,n=t.height;(o.width!==e||o.height!==n)&&this.setSize(e,n)}return b===!1&&e.setRenderTarget(o),_=e.toneMapping,e.toneMapping=0,!0},this.hasRenderPass=function(){return b},this.end=function(e,t){e.toneMapping=_,g=!0;let n=o,r=s;for(let i=0;i<y.length;i++){let a=y[i];a.enabled!==!1&&(a.render(e,r,n,t),a.needsSwap!==!1&&(n=r,r=r===s?c:s))}if(m!==e.outputColorSpace||h!==e.toneMapping){m=e.outputColorSpace,h=e.toneMapping,d.defines={},J.getTransfer(m)===`srgb`&&(d.defines.SRGB_TRANSFER=``);let t=sy[h];t&&(d.defines[t]=``),d.needsUpdate=!0}d.uniforms.tDiffuse.value=n.texture,e.setRenderTarget(v),e.render(f,p),v=null,g=!1},this.isCompositing=function(){return g},this.dispose=function(){o.dispose(),s!==null&&s.dispose(),c!==null&&c.dispose(),u.dispose(),d.dispose()}}var ly=new lf,uy=new y_(1,1),dy=new b_(1),fy=new pf,py=new mf,my=new __,hy=[],gy=[],_y=new Float32Array(16),vy=new Float32Array(9),yy=new Float32Array(4);function by(e,t,n){let r=e[0];if(r<=0||r>0)return e;let i=t*n,a=hy[i];if(a===void 0&&(a=new Float32Array(i),hy[i]=a),t!==0){r.toArray(a,0);for(let r=1,i=0;r!==t;++r)i+=n,e[r].toArray(a,i)}return a}function xy(e,t){if(e.length!==t.length)return!1;for(let n=0,r=e.length;n<r;n++)if(e[n]!==t[n])return!1;return!0}function Sy(e,t){for(let n=0,r=t.length;n<r;n++)e[n]=t[n]}function Cy(e,t){let n=gy[t];n===void 0&&(n=new Int32Array(t),gy[t]=n);for(let r=0;r!==t;++r)n[r]=e.allocateTextureUnit();return n}function wy(e,t){let n=this.cache;n[0]!==t&&(e.uniform1f(this.addr,t),n[0]=t)}function Ty(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(xy(n,t))return;e.uniform2fv(this.addr,t),Sy(n,t)}}function Ey(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else if(t.r!==void 0)(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)&&(e.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b);else{if(xy(n,t))return;e.uniform3fv(this.addr,t),Sy(n,t)}}function e2(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(xy(n,t))return;e.uniform4fv(this.addr,t),Sy(n,t)}}function t2(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(xy(n,t))return;e.uniformMatrix2fv(this.addr,!1,t),Sy(n,t)}else{if(xy(n,r))return;yy.set(r),e.uniformMatrix2fv(this.addr,!1,yy),Sy(n,r)}}function n2(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(xy(n,t))return;e.uniformMatrix3fv(this.addr,!1,t),Sy(n,t)}else{if(xy(n,r))return;vy.set(r),e.uniformMatrix3fv(this.addr,!1,vy),Sy(n,r)}}function r2(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(xy(n,t))return;e.uniformMatrix4fv(this.addr,!1,t),Sy(n,t)}else{if(xy(n,r))return;_y.set(r),e.uniformMatrix4fv(this.addr,!1,_y),Sy(n,r)}}function i2(e,t){let n=this.cache;n[0]!==t&&(e.uniform1i(this.addr,t),n[0]=t)}function a2(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(xy(n,t))return;e.uniform2iv(this.addr,t),Sy(n,t)}}function o2(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(xy(n,t))return;e.uniform3iv(this.addr,t),Sy(n,t)}}function s2(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(xy(n,t))return;e.uniform4iv(this.addr,t),Sy(n,t)}}function c2(e,t){let n=this.cache;n[0]!==t&&(e.uniform1ui(this.addr,t),n[0]=t)}function l2(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(xy(n,t))return;e.uniform2uiv(this.addr,t),Sy(n,t)}}function u2(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(xy(n,t))return;e.uniform3uiv(this.addr,t),Sy(n,t)}}function d2(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(xy(n,t))return;e.uniform4uiv(this.addr,t),Sy(n,t)}}function f2(e){return e.version===0&&(e.compareFunction=519,e.needsUpdate=!0),e}function p2(e,t,n){let r=this.cache,i=n.allocateTextureUnit(),a;r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),a=this.type===e.SAMPLER_2D_SHADOW?f2(uy):ly,n.setTexture2D(t||a,i)}function m2(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture3D(t||py,i)}function h2(e,t,n){let r=this.cache,i=n.allocateTextureUnit(),a;r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),a=this.type===e.SAMPLER_CUBE_SHADOW?f2(dy):my,n.setTextureCube(t||a,i)}function g2(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture2DArray(t||fy,i)}function _2(e){switch(e){case 5126:return wy;case 35664:return Ty;case 35665:return Ey;case 35666:return e2;case 35674:return t2;case 35675:return n2;case 35676:return r2;case 5124:case 35670:return i2;case 35667:case 35671:return a2;case 35668:case 35672:return o2;case 35669:case 35673:return s2;case 5125:return c2;case 36294:return l2;case 36295:return u2;case 36296:return d2;case 35678:case 36198:case 36298:case 36306:case 35682:return p2;case 35679:case 36299:case 36307:return m2;case 35680:case 36300:case 36308:case 36293:return h2;case 36289:case 36303:case 36311:case 36292:return g2}}function v2(e,t){e.uniform1fv(this.addr,t)}function y2(e,t){let n=by(t,this.size,2);e.uniform2fv(this.addr,n)}function b2(e,t){let n=by(t,this.size,3);e.uniform3fv(this.addr,n)}function x2(e,t){let n=by(t,this.size,4);e.uniform4fv(this.addr,n)}function S2(e,t){let n=by(t,this.size,4);e.uniformMatrix2fv(this.addr,!1,n)}function C2(e,t){let n=by(t,this.size,9);e.uniformMatrix3fv(this.addr,!1,n)}function w2(e,t){let n=by(t,this.size,16);e.uniformMatrix4fv(this.addr,!1,n)}function T2(e,t){e.uniform1iv(this.addr,t)}function E2(e,t){e.uniform2iv(this.addr,t)}function e4(e,t){e.uniform3iv(this.addr,t)}function t4(e,t){e.uniform4iv(this.addr,t)}function n4(e,t){e.uniform1uiv(this.addr,t)}function r4(e,t){e.uniform2uiv(this.addr,t)}function i4(e,t){e.uniform3uiv(this.addr,t)}function a4(e,t){e.uniform4uiv(this.addr,t)}function o4(e,t,n){let r=this.cache,i=t.length,a=Cy(n,i),o;xy(r,a)||(e.uniform1iv(this.addr,a),Sy(r,a)),o=this.type===e.SAMPLER_2D_SHADOW?f2(uy):ly;for(let e=0;e!==i;++e)n.setTexture2D(t[e]||o,a[e])}function s4(e,t,n){let r=this.cache,i=t.length,a=Cy(n,i);xy(r,a)||(e.uniform1iv(this.addr,a),Sy(r,a));for(let e=0;e!==i;++e)n.setTexture3D(t[e]||py,a[e])}function c4(e,t,n){let r=this.cache,i=t.length,a=Cy(n,i),o;xy(r,a)||(e.uniform1iv(this.addr,a),Sy(r,a)),o=this.type===e.SAMPLER_CUBE_SHADOW?f2(dy):my;for(let e=0;e!==i;++e)n.setTextureCube(t[e]||o,a[e])}function l4(e,t,n){let r=this.cache,i=t.length,a=Cy(n,i);xy(r,a)||(e.uniform1iv(this.addr,a),Sy(r,a));for(let e=0;e!==i;++e)n.setTexture2DArray(t[e]||fy,a[e])}function u4(e){switch(e){case 5126:return v2;case 35664:return y2;case 35665:return b2;case 35666:return x2;case 35674:return S2;case 35675:return C2;case 35676:return w2;case 5124:case 35670:return T2;case 35667:case 35671:return E2;case 35668:case 35672:return e4;case 35669:case 35673:return t4;case 5125:return n4;case 36294:return r4;case 36295:return i4;case 36296:return a4;case 35678:case 36198:case 36298:case 36306:case 35682:return o4;case 35679:case 36299:case 36307:return s4;case 35680:case 36300:case 36308:case 36293:return c4;case 36289:case 36303:case 36311:case 36292:return l4}}var d4=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=_2(t.type)}},f4=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=u4(t.type)}},p4=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let i=0,a=r.length;i!==a;++i){let a=r[i];a.setValue(e,t[a.id],n)}}},m4=/(\w+)(\])?(\[|\.)?/g;function h4(e,t){e.seq.push(t),e.map[t.id]=t}function g4(e,t,n){let r=e.name,i=r.length;for(m4.lastIndex=0;;){let a=m4.exec(r),o=m4.lastIndex,s=a[1],c=a[2]===`]`,l=a[3];if(c&&(s|=0),l===void 0||l===`[`&&o+2===i){h4(n,l===void 0?new d4(s,e,t):new f4(s,e,t));break}{let e=n.map[s];e===void 0&&(e=new p4(s),h4(n,e)),n=e}}}var _4=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let n=e.getActiveUniform(t,r);g4(n,e.getUniformLocation(t,n.name),this)}let r=[],i=[];for(let t of this.seq)t.type===e.SAMPLER_2D_SHADOW||t.type===e.SAMPLER_CUBE_SHADOW||t.type===e.SAMPLER_2D_ARRAY_SHADOW?r.push(t):i.push(t);r.length>0&&(this.seq=r.concat(i))}setValue(e,t,n,r){let i=this.map[t];i!==void 0&&i.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let i=0,a=t.length;i!==a;++i){let a=t[i],o=n[a.id];o.needsUpdate!==!1&&a.setValue(e,o.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,i=e.length;r!==i;++r){let i=e[r];i.id in t&&n.push(i)}return n}};function v4(e,t,n){let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r}var y4=37297,b4=0;function x4(e,t){let n=e.split(`
`),r=[],i=Math.max(t-6,0),a=Math.min(t+6,n.length);for(let e=i;e<a;e++){let i=e+1;r.push(`${i===t?`>`:` `} ${i}: ${n[e]}`)}return r.join(`
`)}var S4=new q;function C4(e){J._getMatrix(S4,J.workingColorSpace,e);let t=`mat3( ${S4.elements.map(e=>e.toFixed(4))} )`;switch(J.getTransfer(e)){case xu:return[t,`LinearTransferOETF`];case Su:return[t,`sRGBTransferOETF`];default:return H(`WebGLProgram: Unsupported color space: `,e),[t,`LinearTransferOETF`]}}function w4(e,t,n){let r=e.getShaderParameter(t,e.COMPILE_STATUS),i=(e.getShaderInfoLog(t)||``).trim();if(r&&i===``)return``;let a=/ERROR: 0:(\d+)/.exec(i);if(a){let r=parseInt(a[1]);return n.toUpperCase()+`

`+i+`

`+x4(e.getShaderSource(t),r)}return i}var T4={1:`Linear`,2:`Reinhard`,3:`Cineon`,4:`ACESFilmic`,6:`AgX`,7:`Neutral`,5:`Custom`},E4=new K;function e3(e){let t=[];for(let n in e){let r=e[n];r!==!1&&t.push(`#define `+n+` `+r)}return t.join(`
`)}function t3(e,t){let n={},r=e.getProgramParameter(t,e.ACTIVE_ATTRIBUTES);for(let i=0;i<r;i++){let r=e.getActiveAttrib(t,i),a=r.name,o=1;r.type===e.FLOAT_MAT2&&(o=2),r.type===e.FLOAT_MAT3&&(o=3),r.type===e.FLOAT_MAT4&&(o=4),n[a]={type:r.type,location:e.getAttribLocation(t,a),locationSize:o}}return n}function n3(e){return e!==``}function r3(e,t){let n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return e.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function i3(e,t){return e.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var a3=/^[ \t]*#include +<([\w\d./]+)>/gm;function o3(e){return e.replace(a3,s3)}function s3(e,t){let n=Y[t];if(n===void 0)throw Error(`THREE.WebGLProgram: Can not resolve #include <`+t+`>`);return o3(n)}var c3=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function l3(e){return e.replace(c3,u3)}function u3(e,t,n,r){let i=``;for(let e=parseInt(t);e<parseInt(n);e++)i+=r.replace(/\[\s*i\s*\]/g,`[ `+e+` ]`).replace(/UNROLLED_LOOP_INDEX/g,e);return i}function d3(e){let t=`precision ${e.precision} float;
	precision ${e.precision} int;
	precision ${e.precision} sampler2D;
	precision ${e.precision} samplerCube;
	precision ${e.precision} sampler3D;
	precision ${e.precision} sampler2DArray;
	precision ${e.precision} sampler2DShadow;
	precision ${e.precision} samplerCubeShadow;
	precision ${e.precision} sampler2DArrayShadow;
	precision ${e.precision} isampler2D;
	precision ${e.precision} isampler3D;
	precision ${e.precision} isamplerCube;
	precision ${e.precision} isampler2DArray;
	precision ${e.precision} usampler2D;
	precision ${e.precision} usampler3D;
	precision ${e.precision} usamplerCube;
	precision ${e.precision} usampler2DArray;
	`;return e.precision===`highp`?t+=`
#define HIGH_PRECISION`:e.precision===`mediump`?t+=`
#define MEDIUM_PRECISION`:e.precision===`lowp`&&(t+=`
#define LOW_PRECISION`),t}var f3={1:`SHADOWMAP_TYPE_PCF`,3:`SHADOWMAP_TYPE_VSM`},p3={302:`ENVMAP_MODE_REFRACTION`},m3={0:`ENVMAP_BLENDING_MULTIPLY`,1:`ENVMAP_BLENDING_MIX`,2:`ENVMAP_BLENDING_ADD`};function h3(e,t,n,r){let i=e.getContext(),a=n.defines,o=n.vertexShader,s=n.fragmentShader,c=function(e){return f3[e.shadowMapType]||`SHADOWMAP_TYPE_BASIC`}(n),l=n.envMapPMREM===!0?`ENVMAP_TYPE_PMREM`:`ENVMAP_TYPE_CUBE`,u=n.envMap===!1?`ENVMAP_MODE_REFLECTION`:p3[n.envMapMode]||`ENVMAP_MODE_REFLECTION`,d=n.envMap===!1?`ENVMAP_BLENDING_NONE`:m3[n.combine]||`ENVMAP_BLENDING_NONE`,f=[n.extensionClipCullDistance?`#extension GL_ANGLE_clip_cull_distance : require`:``,n.extensionMultiDraw?`#extension GL_ANGLE_multi_draw : require`:``].filter(n3).join(`
`),p=e3(a),m=i.createProgram(),h,g,_=n.glslVersion?`#version `+n.glslVersion+`
`:``;n.isRawShaderMaterial?((h=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(n3).join(`
`)).length>0&&(h+=`
`),(g=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(n3).join(`
`)).length>0&&(g+=`
`)):(h=[d3(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.extensionClipCullDistance?`#define USE_CLIP_DISTANCE`:``,n.batching?`#define USE_BATCHING`:``,n.batchingColor?`#define USE_BATCHING_COLOR`:``,n.instancing?`#define USE_INSTANCING`:``,n.instancingColor?`#define USE_INSTANCING_COLOR`:``,n.instancingMorph?`#define USE_INSTANCING_MORPH`:``,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.map?`#define USE_MAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+u:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.displacementMap?`#define USE_DISPLACEMENTMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.mapUv?`#define MAP_UV `+n.mapUv:``,n.alphaMapUv?`#define ALPHAMAP_UV `+n.alphaMapUv:``,n.lightMapUv?`#define LIGHTMAP_UV `+n.lightMapUv:``,n.aoMapUv?`#define AOMAP_UV `+n.aoMapUv:``,n.emissiveMapUv?`#define EMISSIVEMAP_UV `+n.emissiveMapUv:``,n.bumpMapUv?`#define BUMPMAP_UV `+n.bumpMapUv:``,n.normalMapUv?`#define NORMALMAP_UV `+n.normalMapUv:``,n.displacementMapUv?`#define DISPLACEMENTMAP_UV `+n.displacementMapUv:``,n.metalnessMapUv?`#define METALNESSMAP_UV `+n.metalnessMapUv:``,n.roughnessMapUv?`#define ROUGHNESSMAP_UV `+n.roughnessMapUv:``,n.anisotropyMapUv?`#define ANISOTROPYMAP_UV `+n.anisotropyMapUv:``,n.clearcoatMapUv?`#define CLEARCOATMAP_UV `+n.clearcoatMapUv:``,n.clearcoatNormalMapUv?`#define CLEARCOAT_NORMALMAP_UV `+n.clearcoatNormalMapUv:``,n.clearcoatRoughnessMapUv?`#define CLEARCOAT_ROUGHNESSMAP_UV `+n.clearcoatRoughnessMapUv:``,n.diffuseRoughnessMapUv?`#define DIFFUSE_ROUGHNESSMAP_UV `+n.diffuseRoughnessMapUv:``,n.iridescenceMapUv?`#define IRIDESCENCEMAP_UV `+n.iridescenceMapUv:``,n.iridescenceThicknessMapUv?`#define IRIDESCENCE_THICKNESSMAP_UV `+n.iridescenceThicknessMapUv:``,n.sheenColorMapUv?`#define SHEEN_COLORMAP_UV `+n.sheenColorMapUv:``,n.sheenRoughnessMapUv?`#define SHEEN_ROUGHNESSMAP_UV `+n.sheenRoughnessMapUv:``,n.specularMapUv?`#define SPECULARMAP_UV `+n.specularMapUv:``,n.specularColorMapUv?`#define SPECULAR_COLORMAP_UV `+n.specularColorMapUv:``,n.specularIntensityMapUv?`#define SPECULAR_INTENSITYMAP_UV `+n.specularIntensityMapUv:``,n.transmissionMapUv?`#define TRANSMISSIONMAP_UV `+n.transmissionMapUv:``,n.thicknessMapUv?`#define THICKNESSMAP_UV `+n.thicknessMapUv:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexNormals?`#define HAS_NORMAL`:``,n.vertexColors?`#define USE_COLOR`:``,n.vertexAlphas?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.flatShading?`#define FLAT_SHADED`:``,n.skinning?`#define USE_SKINNING`:``,n.morphTargets?`#define USE_MORPHTARGETS`:``,n.morphNormals&&n.flatShading===!1?`#define USE_MORPHNORMALS`:``,n.morphColors?`#define USE_MORPHCOLORS`:``,n.morphTargetsCount>0?`#define MORPHTARGETS_TEXTURE_STRIDE `+n.morphTextureStride:``,n.morphTargetsCount>0?`#define MORPHTARGETS_COUNT `+n.morphTargetsCount:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.sizeAttenuation?`#define USE_SIZEATTENUATION`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 modelMatrix;`,`uniform mat4 modelViewMatrix;`,`uniform mat4 projectionMatrix;`,`uniform mat4 viewMatrix;`,`uniform mat3 normalMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,`#ifdef USE_INSTANCING`,`	attribute mat4 instanceMatrix;`,`#endif`,`#ifdef USE_INSTANCING_COLOR`,`	attribute vec3 instanceColor;`,`#endif`,`#ifdef USE_INSTANCING_MORPH`,`	uniform sampler2D morphTexture;`,`#endif`,`attribute vec3 position;`,`attribute vec3 normal;`,`attribute vec2 uv;`,`#ifdef USE_UV1`,`	attribute vec2 uv1;`,`#endif`,`#ifdef USE_UV2`,`	attribute vec2 uv2;`,`#endif`,`#ifdef USE_UV3`,`	attribute vec2 uv3;`,`#endif`,`#ifdef USE_TANGENT`,`	attribute vec4 tangent;`,`#endif`,`#if defined( USE_COLOR_ALPHA )`,`	attribute vec4 color;`,`#elif defined( USE_COLOR )`,`	attribute vec3 color;`,`#endif`,`#ifdef USE_SKINNING`,`	attribute vec4 skinIndex;`,`	attribute vec4 skinWeight;`,`#endif`,`
`].filter(n3).join(`
`),g=[d3(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.alphaToCoverage?`#define ALPHA_TO_COVERAGE`:``,n.map?`#define USE_MAP`:``,n.matcap?`#define USE_MATCAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+l:``,n.envMap?`#define `+u:``,n.envMap?`#define `+d:``,n.envMapPMREM?`#define ENVMAP_MAX_LOD `+n.envMapMaxLod+`.0`:``,n.envMapPMREM?`#define ENVMAP_SIZE `+n.envMapSize+`.0`:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.packedNormalMap?`#define USE_PACKED_NORMALMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoat?`#define USE_CLEARCOAT`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughness?`#define USE_DIFFUSE_ROUGHNESS`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.dispersion?`#define USE_DISPERSION`:``,n.retroreflection?`#define USE_RETROREFLECTION`:``,n.iridescence?`#define USE_IRIDESCENCE`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaTest?`#define USE_ALPHATEST`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.sheen?`#define USE_SHEEN`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexColors||n.instancingColor?`#define USE_COLOR`:``,n.vertexAlphas||n.batchingColor?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.gradientMap?`#define USE_GRADIENTMAP`:``,n.flatShading?`#define FLAT_SHADED`:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.premultipliedAlpha?`#define PREMULTIPLIED_ALPHA`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.decodeVideoTexture?`#define DECODE_VIDEO_TEXTURE`:``,n.decodeVideoTextureEmissive?`#define DECODE_VIDEO_TEXTURE_EMISSIVE`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 viewMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,n.toneMapping===0?``:`#define TONE_MAPPING`,n.toneMapping===0?``:Y.tonemapping_pars_fragment,n.toneMapping===0?``:function(e,t){let n=T4[t];return n===void 0?(H(`WebGLProgram: Unsupported toneMapping:`,t),`vec3 toneMapping( vec3 color ) { return LinearToneMapping( color ); }`):`vec3 toneMapping( vec3 color ) { return `+n+`ToneMapping( color ); }`}(`toneMapping`,n.toneMapping),n.dithering?`#define DITHERING`:``,n.opaque?`#define OPAQUE`:``,Y.colorspace_pars_fragment,function(e,t){let n=C4(t);return[`vec4 ${e}( vec4 value ) {`,`	return ${n[1]}( vec4( ${n[0]} * value.rgb, value.a ) );`,`}`].join(`
`)}(`linearToOutputTexel`,n.outputColorSpace),(J.getLuminanceCoefficients(E4),[`float luminance( const in vec3 rgb ) {`,`	const vec3 weights = vec3( ${E4.x.toFixed(4)}, ${E4.y.toFixed(4)}, ${E4.z.toFixed(4)} );`,`	return dot( weights, rgb );`,`}`].join(`
`)),n.useDepthPacking?`#define DEPTH_PACKING `+n.depthPacking:``,`
`].filter(n3).join(`
`)),o=o3(o),o=r3(o,n),o=i3(o,n),s=o3(s),s=r3(s,n),s=i3(s,n),o=l3(o),s=l3(s),n.isRawShaderMaterial!==!0&&(_=`#version 300 es
`,h=[f,`#define attribute in`,`#define varying out`,`#define texture2D texture`].join(`
`)+`
`+h,g=[`#define varying in`,n.glslVersion===`300 es`?``:`layout(location = 0) out highp vec4 pc_fragColor;`,n.glslVersion===`300 es`?``:`#define gl_FragColor pc_fragColor`,`#define gl_FragDepthEXT gl_FragDepth`,`#define texture2D texture`,`#define textureCube texture`,`#define texture2DProj textureProj`,`#define texture2DLodEXT textureLod`,`#define texture2DProjLodEXT textureProjLod`,`#define textureCubeLodEXT textureLod`,`#define texture2DGradEXT textureGrad`,`#define texture2DProjGradEXT textureProjGrad`,`#define textureCubeGradEXT textureGrad`].join(`
`)+`
`+g);let v=_+h+o,y=_+g+s,b=v4(i,i.VERTEX_SHADER,v),x=v4(i,i.FRAGMENT_SHADER,y);i.attachShader(m,b),i.attachShader(m,x),n.index0AttributeName===void 0?n.hasPositionAttribute===!0&&i.bindAttribLocation(m,0,`position`):i.bindAttribLocation(m,0,n.index0AttributeName),i.linkProgram(m);function S(t){if(e.debug.checkShaderErrors){let n=i.getProgramInfoLog(m)||``,r=i.getShaderInfoLog(b)||``,a=i.getShaderInfoLog(x)||``,o=n.trim(),s=r.trim(),c=a.trim(),l=!0,u=!0;if(i.getProgramParameter(m,i.LINK_STATUS)===!1){if(l=!1,typeof e.debug.onShaderError==`function`)e.debug.onShaderError(i,m,b,x);else{let e=w4(i,b,`vertex`),n=w4(i,x,`fragment`);U(`WebGLProgram: Shader Error `+i.getError()+` - VALIDATE_STATUS `+i.getProgramParameter(m,i.VALIDATE_STATUS)+`

Material Name: `+t.name+`
Material Type: `+t.type+`

Program Info Log: `+o+`
`+e+`
`+n)}}else o===``?(s===``||c===``)&&(u=!1):H(`WebGLProgram: Program Info Log:`,o);u&&(t.diagnostics={runnable:l,programLog:o,vertexShader:{log:s,prefix:h},fragmentShader:{log:c,prefix:g}})}i.deleteShader(b),i.deleteShader(x),C=new _4(i,m),w=t3(i,m)}let C;this.getUniforms=function(){return C===void 0&&S(this),C};let w;this.getAttributes=function(){return w===void 0&&S(this),w};let T=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return T===!1&&(T=i.getProgramParameter(m,y4)),T},this.destroy=function(){r.releaseStatesOfProgram(this),i.deleteProgram(m),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=b4++,this.cacheKey=t,this.usedTimes=1,this.program=m,this.vertexShader=b,this.fragmentShader=x,this}var g3=0,_3=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let r=this._getShaderCacheForMaterial(e);return r.has(t)===!1&&(r.add(t),t.usedTimes++),r.has(n)===!1&&(r.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let e of t)e.usedTimes--,e.usedTimes===0&&this.shaderCache.delete(e.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new v3(e),t.set(e,n)),n}},v3=class{constructor(e){this.id=g3++,this.code=e,this.usedTimes=0}};function y3(e,t,n,r,i,a){let o=new Ef,s=new _3,c=new Set,l=[],u=new Map,d=r.logarithmicDepthBuffer,f={MeshDepthMaterial:`depth`,MeshDistanceMaterial:`distance`,MeshNormalMaterial:`normal`,MeshBasicMaterial:`basic`,MeshLambertMaterial:`lambert`,MeshPhongMaterial:`phong`,MeshToonMaterial:`toon`,MeshStandardMaterial:`physical`,MeshPhysicalMaterial:`physical`,MeshMatcapMaterial:`matcap`,LineBasicMaterial:`basic`,LineDashedMaterial:`dashed`,PointsMaterial:`points`,ShadowMaterial:`shadow`,SpriteMaterial:`sprite`};function p(e){return c.add(e),e===0?`uv`:`uv${e}`}function m(e,t){e.push(t.precision),e.push(t.outputColorSpace),e.push(t.envMapMode),e.push(t.envMapPMREM),e.push(t.envMapMaxLod),e.push(t.envMapSize),e.push(t.mapUv),e.push(t.alphaMapUv),e.push(t.lightMapUv),e.push(t.aoMapUv),e.push(t.bumpMapUv),e.push(t.normalMapUv),e.push(t.displacementMapUv),e.push(t.emissiveMapUv),e.push(t.metalnessMapUv),e.push(t.roughnessMapUv),e.push(t.anisotropyMapUv),e.push(t.clearcoatMapUv),e.push(t.clearcoatNormalMapUv),e.push(t.clearcoatRoughnessMapUv),e.push(t.diffuseRoughnessMapUv),e.push(t.iridescenceMapUv),e.push(t.iridescenceThicknessMapUv),e.push(t.sheenColorMapUv),e.push(t.sheenRoughnessMapUv),e.push(t.specularMapUv),e.push(t.specularColorMapUv),e.push(t.specularIntensityMapUv),e.push(t.transmissionMapUv),e.push(t.thicknessMapUv),e.push(t.combine),e.push(t.fogExp2),e.push(t.sizeAttenuation),e.push(t.morphTargetsCount),e.push(t.numSunLights),e.push(t.numDirLights),e.push(t.numPointLights),e.push(t.numSpotLights),e.push(t.numSpotLightMaps),e.push(t.numHemiLights),e.push(t.numRectAreaLights),e.push(t.numSunLightShadows),e.push(t.numDirLightShadows),e.push(t.numPointLightShadows),e.push(t.numSpotLightShadows),e.push(t.numSpotLightShadowsWithMaps),e.push(t.numLightProbes),e.push(t.numLightProbeGrids),e.push(t.shadowMapType),e.push(t.toneMapping),e.push(t.numClippingPlanes),e.push(t.numClipIntersection),e.push(t.depthPacking)}function h(e,t){o.disableAll(),t.instancing&&o.enable(0),t.instancingColor&&o.enable(1),t.instancingMorph&&o.enable(2),t.matcap&&o.enable(3),t.envMap&&o.enable(4),t.normalMapObjectSpace&&o.enable(5),t.normalMapTangentSpace&&o.enable(6),t.clearcoat&&o.enable(7),t.iridescence&&o.enable(8),t.alphaTest&&o.enable(9),t.vertexColors&&o.enable(10),t.vertexAlphas&&o.enable(11),t.vertexUv1s&&o.enable(12),t.vertexUv2s&&o.enable(13),t.vertexUv3s&&o.enable(14),t.vertexTangents&&o.enable(15),t.anisotropy&&o.enable(16),t.alphaHash&&o.enable(17),t.batching&&o.enable(18),t.dispersion&&o.enable(19),t.retroreflection&&o.enable(24),t.diffuseRoughness&&o.enable(25),t.batchingColor&&o.enable(20),t.gradientMap&&o.enable(21),t.packedNormalMap&&o.enable(22),t.vertexNormals&&o.enable(23),e.push(o.mask),o.disableAll(),t.fog&&o.enable(0),t.useFog&&o.enable(1),t.flatShading&&o.enable(2),t.logarithmicDepthBuffer&&o.enable(3),t.reversedDepthBuffer&&o.enable(4),t.skinning&&o.enable(5),t.morphTargets&&o.enable(6),t.morphNormals&&o.enable(7),t.morphColors&&o.enable(8),t.premultipliedAlpha&&o.enable(9),t.shadowMapEnabled&&o.enable(10),t.doubleSided&&o.enable(11),t.flipSided&&o.enable(12),t.useDepthPacking&&o.enable(13),t.dithering&&o.enable(14),t.transmission&&o.enable(15),t.sheen&&o.enable(16),t.opaque&&o.enable(17),t.pointsUvs&&o.enable(18),t.decodeVideoTexture&&o.enable(19),t.decodeVideoTextureEmissive&&o.enable(20),t.alphaToCoverage&&o.enable(21),t.numLightProbeGrids>0&&o.enable(22),t.hasPositionAttribute&&o.enable(23),e.push(o.mask)}return{getParameters:function(i,o,l,u,m,h){var g;let _=u.fog,v=m.geometry,y=i.isMeshStandardMaterial||i.isMeshLambertMaterial||i.isMeshPhongMaterial?u.environment:null,b=i.isMeshStandardMaterial||i.isMeshLambertMaterial&&!i.envMap||i.isMeshPhongMaterial&&!i.envMap,x=t.get(i.envMap||y,b),S=f[i.type],C=r.precision;i.precision!==null&&(C=r.getMaxPrecision(i.precision))!==i.precision&&H(`WebGLProgram.getParameters:`,i.precision,`not supported, using`,C,`instead.`);let w=v.morphAttributes.position||v.morphAttributes.normal||v.morphAttributes.color,T=w===void 0?0:w.length,E=0,D,O,k,A;if(v.morphAttributes.position!==void 0&&(E=1),v.morphAttributes.normal!==void 0&&(E=2),v.morphAttributes.color!==void 0&&(E=3),S){let e=tv[S];D=e.vertexShader,O=e.fragmentShader}else{D=i.vertexShader,O=i.fragmentShader;let e=s.getVertexShaderStage(i),t=s.getFragmentShaderStage(i);s.update(i,e,t),k=e.id,A=t.id}let j=e.getRenderTarget(),M=e.state.buffers.depth.getReversed(),N=m.isInstancedMesh===!0,P=m.isBatchedMesh===!0,F=!!i.map,ee=!!i.matcap,I=!!x,L=I&&x.isPMREMTexture===!0,te=!!i.aoMap,ne=!!i.lightMap,re=!!i.bumpMap&&i.wireframe===!1,ie=!!i.normalMap,ae=!!i.displacementMap,oe=!!i.emissiveMap,se=!!i.metalnessMap,ce=!!i.roughnessMap,le=i.anisotropy>0,ue=i.clearcoat>0,de=i.diffuseRoughness>0,fe=i.dispersion>0,pe=i.retroreflectivity>0,me=i.iridescence>0,he=i.sheen>0,ge=i.transmission>0,_e=le&&!!i.anisotropyMap,ve=ue&&!!i.clearcoatMap,ye=ue&&!!i.clearcoatNormalMap,be=ue&&!!i.clearcoatRoughnessMap,R=de&&!!i.diffuseRoughnessMap,xe=me&&!!i.iridescenceMap,Se=me&&!!i.iridescenceThicknessMap,Ce=he&&!!i.sheenColorMap,z=he&&!!i.sheenRoughnessMap,we=!!i.specularMap,B=!!i.specularColorMap,V=!!i.specularIntensityMap,Te=ge&&!!i.transmissionMap,Ee=ge&&!!i.thicknessMap,et=!!i.gradientMap,tt=!!i.alphaMap,nt=i.alphaTest>0,rt=!!i.alphaHash,it=!!i.extensions,at=0;i.toneMapped&&(j===null||j.isXRRenderTarget===!0)&&(at=e.toneMapping);let ot=L?x.isCompressedCubeTexture?x.image[0].mipmaps:x.mipmaps:null,st={shaderID:S,shaderType:i.type,shaderName:i.name,vertexShader:D,fragmentShader:O,defines:i.defines,customVertexShaderID:k,customFragmentShaderID:A,isRawShaderMaterial:i.isRawShaderMaterial===!0,glslVersion:i.glslVersion,precision:C,batching:P,batchingColor:P&&m._colorsTexture!==null,instancing:N,instancingColor:N&&m.instanceColor!==null,instancingMorph:N&&m.morphTexture!==null,outputColorSpace:j===null?e.outputColorSpace:j.isXRRenderTarget===!0?j.texture.colorSpace:J.workingColorSpace,alphaToCoverage:!!i.alphaToCoverage,map:F,matcap:ee,envMap:I,envMapMode:I&&x.mapping,envMapPMREM:L,envMapMaxLod:L?ot.length-1:null,envMapSize:L?ot[0].width:null,aoMap:te,lightMap:ne,bumpMap:re,normalMap:ie,displacementMap:ae,emissiveMap:oe,normalMapObjectSpace:ie&&i.normalMapType===1,normalMapTangentSpace:ie&&i.normalMapType===0,packedNormalMap:ie&&i.normalMapType===0&&((g=i.normalMap.format)===1030||g===37490||g===36285),metalnessMap:se,roughnessMap:ce,anisotropy:le,anisotropyMap:_e,clearcoat:ue,clearcoatMap:ve,clearcoatNormalMap:ye,clearcoatRoughnessMap:be,diffuseRoughness:de,diffuseRoughnessMap:R,dispersion:fe,retroreflection:pe,iridescence:me,iridescenceMap:xe,iridescenceThicknessMap:Se,sheen:he,sheenColorMap:Ce,sheenRoughnessMap:z,specularMap:we,specularColorMap:B,specularIntensityMap:V,transmission:ge,transmissionMap:Te,thicknessMap:Ee,gradientMap:et,opaque:i.transparent===!1&&i.blending===1&&i.alphaToCoverage===!1,alphaMap:tt,alphaTest:nt,alphaHash:rt,combine:i.combine,mapUv:F&&p(i.map.channel),aoMapUv:te&&p(i.aoMap.channel),lightMapUv:ne&&p(i.lightMap.channel),bumpMapUv:re&&p(i.bumpMap.channel),normalMapUv:ie&&p(i.normalMap.channel),displacementMapUv:ae&&p(i.displacementMap.channel),emissiveMapUv:oe&&p(i.emissiveMap.channel),metalnessMapUv:se&&p(i.metalnessMap.channel),roughnessMapUv:ce&&p(i.roughnessMap.channel),anisotropyMapUv:_e&&p(i.anisotropyMap.channel),clearcoatMapUv:ve&&p(i.clearcoatMap.channel),clearcoatNormalMapUv:ye&&p(i.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:be&&p(i.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:R&&p(i.diffuseRoughnessMap.channel),iridescenceMapUv:xe&&p(i.iridescenceMap.channel),iridescenceThicknessMapUv:Se&&p(i.iridescenceThicknessMap.channel),sheenColorMapUv:Ce&&p(i.sheenColorMap.channel),sheenRoughnessMapUv:z&&p(i.sheenRoughnessMap.channel),specularMapUv:we&&p(i.specularMap.channel),specularColorMapUv:B&&p(i.specularColorMap.channel),specularIntensityMapUv:V&&p(i.specularIntensityMap.channel),transmissionMapUv:Te&&p(i.transmissionMap.channel),thicknessMapUv:Ee&&p(i.thicknessMap.channel),alphaMapUv:tt&&p(i.alphaMap.channel),vertexTangents:!!v.attributes.tangent&&(ie||le),vertexNormals:!!v.attributes.normal,vertexColors:i.vertexColors,vertexAlphas:i.vertexColors===!0&&!!v.attributes.color&&v.attributes.color.itemSize===4,pointsUvs:m.isPoints===!0&&!!v.attributes.uv&&(F||tt),fog:!!_,useFog:i.fog===!0,fogExp2:!!_&&_.isFogExp2,flatShading:i.wireframe===!1&&(i.flatShading===!0||v.attributes.normal===void 0&&ie===!1&&(i.isMeshLambertMaterial||i.isMeshPhongMaterial||i.isMeshStandardMaterial||i.isMeshPhysicalMaterial)),sizeAttenuation:i.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:M,skinning:m.isSkinnedMesh===!0,hasPositionAttribute:v.attributes.position!==void 0,morphTargets:v.morphAttributes.position!==void 0,morphNormals:v.morphAttributes.normal!==void 0,morphColors:v.morphAttributes.color!==void 0,morphTargetsCount:T,morphTextureStride:E,numSunLights:o.sun.length,numDirLights:o.directional.length,numPointLights:o.point.length,numSpotLights:o.spot.length,numSpotLightMaps:o.spotLightMap.length,numRectAreaLights:o.rectArea.length,numHemiLights:o.hemi.length,numSunLightShadows:o.sunShadowMap.length,numDirLightShadows:o.directionalShadowMap.length,numPointLightShadows:o.pointShadowMap.length,numSpotLightShadows:o.spotShadowMap.length,numSpotLightShadowsWithMaps:o.numSpotLightShadowsWithMaps,numLightProbes:o.numLightProbes,numLightProbeGrids:h.filter(e=>e.texture!==null).length,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:i.dithering,shadowMapEnabled:e.shadowMap.enabled&&l.length>0,shadowMapType:e.shadowMap.type,toneMapping:at,decodeVideoTexture:F&&i.map.isVideoTexture===!0&&J.getTransfer(i.map.colorSpace)===`srgb`,decodeVideoTextureEmissive:oe&&i.emissiveMap.isVideoTexture===!0&&J.getTransfer(i.emissiveMap.colorSpace)===`srgb`,premultipliedAlpha:i.premultipliedAlpha,doubleSided:i.side===2,flipSided:i.side===1,useDepthPacking:i.depthPacking>=0,depthPacking:i.depthPacking||0,index0AttributeName:i.index0AttributeName,extensionClipCullDistance:it&&i.extensions.clipCullDistance===!0&&n.has(`WEBGL_clip_cull_distance`),extensionMultiDraw:(it&&i.extensions.multiDraw===!0||P)&&n.has(`WEBGL_multi_draw`),rendererExtensionParallelShaderCompile:n.has(`KHR_parallel_shader_compile`),customProgramCacheKey:i.customProgramCacheKey()};return st.vertexUv1s=c.has(1),st.vertexUv2s=c.has(2),st.vertexUv3s=c.has(3),c.clear(),st},getProgramCacheKey:function(t){let n=[];if(t.shaderID?n.push(t.shaderID):(n.push(t.customVertexShaderID),n.push(t.customFragmentShaderID)),t.defines!==void 0)for(let e in t.defines)n.push(e),n.push(t.defines[e]);return t.isRawShaderMaterial===!1&&(m(n,t),h(n,t),n.push(e.outputColorSpace)),n.push(t.customProgramCacheKey),n.join()},getUniforms:function(e){let t=f[e.type],n;if(t){let e=tv[t];n=n1.clone(e.uniforms)}else n=e.uniforms;return n},acquireProgram:function(t,n){let r=u.get(n);return r===void 0?(r=new h3(e,n,t,i),l.push(r),u.set(n,r)):++r.usedTimes,r},releaseProgram:function(e){if(--e.usedTimes===0){let t=l.indexOf(e);l[t]=l[l.length-1],l.pop(),u.delete(e.cacheKey),e.destroy()}},releaseShaderCache:function(e){s.remove(e)},programs:l,dispose:function(){s.dispose()}}}function b3(){let e=new WeakMap;return{has:function(t){return e.has(t)},get:function(t){let n=e.get(t);return n===void 0&&(n={},e.set(t,n)),n},remove:function(t){e.delete(t)},update:function(t,n,r){e.get(t)[n]=r},dispose:function(){e=new WeakMap}}}function x3(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.material.id===t.material.id?e.materialVariant===t.materialVariant?e.z===t.z?e.id-t.id:e.z-t.z:e.materialVariant-t.materialVariant:e.material.id-t.material.id:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function S3(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.z===t.z?e.id-t.id:t.z-e.z:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function C3(){let e=[],t=0,n=[],r=[],i=[];function a(e){let t=0;return e.isInstancedMesh&&(t+=2),e.isSkinnedMesh&&(t+=1),t}function o(n,r,i,o,s,c){let l=e[t];return l===void 0?(l={id:n.id,object:n,geometry:r,material:i,materialVariant:a(n),groupOrder:o,renderOrder:n.renderOrder,z:s,group:c},e[t]=l):(l.id=n.id,l.object=n,l.geometry=r,l.material=i,l.materialVariant=a(n),l.groupOrder=o,l.renderOrder=n.renderOrder,l.z=s,l.group=c),t++,l}return{opaque:n,transmissive:r,transparent:i,init:function(){t=0,n.length=0,r.length=0,i.length=0},push:function(e,t,a,s,c,l,u){u.reversedDepth===!0&&(c=-c);let d=o(e,t,a,s,c,l);a.transmission>0?r.push(d):a.transparent===!0?i.push(d):n.push(d)},unshift:function(e,t,a,s,c,l){let u=o(e,t,a,s,c,l);a.transmission>0?r.unshift(u):a.transparent===!0?i.unshift(u):n.unshift(u)},finish:function(){for(let n=t,r=e.length;n<r;n++){let t=e[n];if(t.id===null)break;t.id=null,t.object=null,t.geometry=null,t.material=null,t.group=null}},sort:function(e,t){n.length>1&&n.sort(e||x3),r.length>1&&r.sort(t||S3),i.length>1&&i.sort(t||S3)}}}function w3(){let e=new WeakMap;return{get:function(t,n){let r=e.get(t),i;return r===void 0?(i=new C3,e.set(t,[i])):n>=r.length?(i=new C3,r.push(i)):i=r[n],i},dispose:function(){e=new WeakMap}}}function T3(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={direction:new K,color:new Cp};break;case`SpotLight`:n={position:new K,direction:new K,color:new Cp,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case`PointLight`:n={position:new K,color:new Cp,distance:0,decay:0};break;case`HemisphereLight`:n={direction:new K,skyColor:new Cp,groundColor:new Cp};break;case`RectAreaLight`:n={color:new Cp,position:new K,halfWidth:new K,halfHeight:new K}}return e[t.id]=n,n}}}function E3(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:case`SpotLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new G};break;case`PointLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new G,shadowCameraNear:1,shadowCameraFar:1e3}}return e[t.id]=n,n}}}var e6=0;function t6(e,t){return(t.castShadow?2:0)-(e.castShadow?2:0)+ +!!t.map-!!e.map}function n6(e){let t=new T3,n=E3(),r={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let e=0;e<9;e++)r.probe.push(new K);let i=new K,a=new hf,o=new hf;return{setup:function(i){let a=0,o=0,s=0;for(let e=0;e<9;e++)r.probe[e].set(0,0,0);let c=0,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=0,x=0;i.sort(t6);for(let e=0,S=i.length;e<S;e++){let S=i[e],C=S.color,w=S.intensity,T=S.distance,E=null;if(S.shadow&&S.shadow.map&&(E=S.shadow.map.texture.format===1030?S.shadow.map.texture:S.shadow.map.depthTexture||S.shadow.map.texture),S.isAmbientLight)a+=C.r*w,o+=C.g*w,s+=C.b*w;else if(S.isLightProbe){for(let e=0;e<9;e++)r.probe[e].addScaledVector(S.sh.coefficients[e],w);x++}else if(S.isSunLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize.copy(e.mapSize).multiply(e.getFrameExtents()),r.sunShadow[l]=t,r.sunShadowMap[l]=E;let i=e.getViewportCount();for(let t=0;t<i;t++)r.sunShadowMatrix[u+t]=e.getMatrix(t),r.sunShadowCascade[u+t]=e._cascadeData[t];u+=i,l++}r.sun[c]=e,c++}else if(S.isDirectionalLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,r.directionalShadow[d]=t,r.directionalShadowMap[d]=E,r.directionalShadowMatrix[d]=S.shadow.matrix,g++}r.directional[d]=e,d++}else if(S.isSpotLight){let e=t.get(S);e.position.setFromMatrixPosition(S.matrixWorld),e.color.copy(C).multiplyScalar(w),e.distance=T,e.coneCos=Math.cos(S.angle),e.penumbraCos=Math.cos(S.angle*(1-S.penumbra)),e.decay=S.decay,r.spot[p]=e;let i=S.shadow;if(S.map&&(r.spotLightMap[y]=S.map,y++,i.updateMatrices(S),S.castShadow&&b++),r.spotLightMatrix[p]=i.matrix,S.castShadow){let e=n.get(S);e.shadowIntensity=i.intensity,e.shadowBias=i.bias,e.shadowNormalBias=i.normalBias,e.shadowRadius=i.radius,e.shadowMapSize=i.mapSize,r.spotShadow[p]=e,r.spotShadowMap[p]=E,v++}p++}else if(S.isRectAreaLight){let e=t.get(S);e.color.copy(C).multiplyScalar(w),e.halfWidth.set(S.width*.5,0,0),e.halfHeight.set(0,S.height*.5,0),r.rectArea[m]=e,m++}else if(S.isPointLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),e.distance=S.distance,e.decay=S.decay,S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,t.shadowCameraNear=e.camera.near,t.shadowCameraFar=e.camera.far,r.pointShadow[f]=t,r.pointShadowMap[f]=E,r.pointShadowMatrix[f]=S.shadow.matrix,_++}r.point[f]=e,f++}else if(S.isHemisphereLight){let e=t.get(S);e.skyColor.copy(S.color).multiplyScalar(w),e.groundColor.copy(S.groundColor).multiplyScalar(w),r.hemi[h]=e,h++}}m>0&&(e.has(`OES_texture_float_linear`)===!0?(r.rectAreaLTC1=X.LTC_FLOAT_1,r.rectAreaLTC2=X.LTC_FLOAT_2):(r.rectAreaLTC1=X.LTC_HALF_1,r.rectAreaLTC2=X.LTC_HALF_2)),r.ambient[0]=a,r.ambient[1]=o,r.ambient[2]=s;let S=r.hash;(S.sunLength!==c||S.directionalLength!==d||S.pointLength!==f||S.spotLength!==p||S.rectAreaLength!==m||S.hemiLength!==h||S.numSunShadows!==l||S.numDirectionalShadows!==g||S.numPointShadows!==_||S.numSpotShadows!==v||S.numSpotMaps!==y||S.numLightProbes!==x)&&(r.sun.length=c,r.directional.length=d,r.spot.length=p,r.rectArea.length=m,r.point.length=f,r.hemi.length=h,r.sunShadow.length=l,r.sunShadowMap.length=l,r.sunShadowMatrix.length=u,r.sunShadowCascade.length=u,r.directionalShadow.length=g,r.directionalShadowMap.length=g,r.directionalShadowMatrix.length=g,r.pointShadow.length=_,r.pointShadowMap.length=_,r.pointShadowMatrix.length=_,r.spotShadow.length=v,r.spotShadowMap.length=v,r.spotLightMatrix.length=v+y-b,r.spotLightMap.length=y,r.numSpotLightShadowsWithMaps=b,r.numLightProbes=x,S.sunLength=c,S.directionalLength=d,S.pointLength=f,S.spotLength=p,S.rectAreaLength=m,S.hemiLength=h,S.numSunShadows=l,S.numDirectionalShadows=g,S.numPointShadows=_,S.numSpotShadows=v,S.numSpotMaps=y,S.numLightProbes=x,r.version=e6++)},setupView:function(e,t){let n=0,s=0,c=0,l=0,u=0,d=0,f=t.matrixWorldInverse;for(let t=0,p=e.length;t<p;t++){let p=e[t];if(p.isSunLight){let e=r.sun[n];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),n++}else if(p.isDirectionalLight){let e=r.directional[s];e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),s++}else if(p.isSpotLight){let e=r.spot[l];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),l++}else if(p.isRectAreaLight){let e=r.rectArea[u];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),o.identity(),a.copy(p.matrixWorld),a.premultiply(f),o.extractRotation(a),e.halfWidth.set(p.width*.5,0,0),e.halfHeight.set(0,p.height*.5,0),e.halfWidth.applyMatrix4(o),e.halfHeight.applyMatrix4(o),u++}else if(p.isPointLight){let e=r.point[c];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),c++}else if(p.isHemisphereLight){let e=r.hemi[d];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),d++}}},state:r}}function r6(e){let t=new n6(e),n=[],r=[],i=[],a={lightsArray:n,shadowsArray:r,lightProbeGridArray:i,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:function(e){a.camera=e,n.length=0,r.length=0,i.length=0},state:a,setupLights:function(){t.setup(n),i.sort((e,t)=>e.priority-t.priority||e.id-t.id)},setupLightsView:function(e){t.setupView(n,e)},pushLight:function(e){e.isLightProbeGrid?i.push(e):n.push(e)},pushShadow:function(e){r.push(e)}}}function i6(e){let t=new WeakMap;return{get:function(n,r=0){let i=t.get(n),a;return i===void 0?(a=new r6(e),t.set(n,[a])):r>=i.length?(a=new r6(e),i.push(a)):a=i[r],a},dispose:function(){t=new WeakMap}}}var a6=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,o6=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,s6=[new K(1,0,0),new K(-1,0,0),new K(0,1,0),new K(0,-1,0),new K(0,0,1),new K(0,0,-1)],c6=[new K(0,-1,0),new K(0,-1,0),new K(0,0,1),new K(0,0,-1),new K(0,-1,0),new K(0,-1,0)],l6=new hf,u6=new K,d6=new K;function f6(e,t,n){let r=new Cg,i=new G,a=new G,o=new uf,s=new s1,c=new c1,l={},u=n.maxTextureSize,d={0:1,1:0,2:2},f=new a1({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new G},radius:{value:4}},vertexShader:a6,fragmentShader:o6}),p=f.clone();p.defines.HORIZONTAL_PASS=1;let m=new yh;m.setAttribute(`position`,new ih(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let h=new gg(m,f),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=1;let _=this.type;this.render=function(t,n,s){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||t.length===0)return;this.type===2&&(H(`WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.`),this.type=1);let c=e.getRenderTarget(),l=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),f=e.state;f.setBlending(0),f.buffers.depth.getReversed()===!0?f.buffers.color.setClear(0,0,0,0):f.buffers.color.setClear(1,1,1,1),f.buffers.depth.setTest(!0),f.setScissorTest(!1);let p=_!==this.type;p&&n.traverse(function(e){e.material&&(Array.isArray(e.material)?e.material.forEach(e=>e.needsUpdate=!0):e.material.needsUpdate=!0)});for(let c=0,l=t.length;c<l;c++){let l=t[c],d=l.shadow;if(d===void 0){H(`WebGLShadowMap:`,l,`has no shadow.`);continue}if(d.autoUpdate===!1&&d.needsUpdate===!1)continue;i.copy(d.mapSize);let m=d.getFrameExtents();i.multiply(m),a.copy(d.mapSize),(i.x>u||i.y>u)&&(i.x>u&&(a.x=Math.floor(u/m.x),i.x=a.x*m.x,d.mapSize.x=a.x),i.y>u&&(a.y=Math.floor(u/m.y),i.y=a.y*m.y,d.mapSize.y=a.y));let h=e.state.buffers.depth.getReversed();if(d.camera._reversedDepth=h,d.map===null||p===!0){if(d.map!==null&&(d.map.depthTexture!==null&&(d.map.depthTexture.dispose(),d.map.depthTexture=null),d.map.dispose()),this.type===3){if(l.isPointLight){H(`WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.`);continue}d.map=new ff(i.x,i.y,{format:Ec,type:pc,minFilter:rc,magFilter:rc,generateMipmaps:!1}),d.map.texture.name=l.name+`.shadowMap`,d.map.depthTexture=new y_(i.x,i.y,fc),d.map.depthTexture.name=l.name+`.shadowMapDepth`,d.map.depthTexture.format=Sc,d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=ec,d.map.depthTexture.magFilter=ec}else l.isPointLight?(d.map=new uv(i.x),d.map.depthTexture=new b_(i.x,dc)):(d.map=new ff(i.x,i.y),d.map.depthTexture=new y_(i.x,i.y,dc)),d.map.depthTexture.name=l.name+`.shadowMap`,d.map.depthTexture.format=Sc,this.type===1?(d.map.depthTexture.compareFunction=h?518:515,d.map.depthTexture.minFilter=rc,d.map.depthTexture.magFilter=rc):(d.map.depthTexture.compareFunction=null,d.map.depthTexture.minFilter=ec,d.map.depthTexture.magFilter=ec);d.camera.updateProjectionMatrix()}d.map.isWebGLCubeRenderTarget!==!0&&(d.map.width!==i.x||d.map.height!==i.y)&&d.map.setSize(i.x,i.y);let g=d.map.isWebGLCubeRenderTarget?6:d.getViewportCount();l.isPointLight!==!0&&d.updateMatrices(l,s);let _=d.camera.layers.mask&0xfffffffe?d.camera.layers:s.layers;for(let t=0;t<g;t++){let i=d.getCamera(t);if(l.isPointLight){let e=d.camera,n=d.matrix,r=l.distance||e.far;r!==e.far&&(e.far=r,e.updateProjectionMatrix()),u6.setFromMatrixPosition(l.matrixWorld),e.position.copy(u6),d6.copy(e.position),d6.add(s6[t]),e.up.copy(c6[t]),e.lookAt(d6),e.updateMatrixWorld(),n.makeTranslation(-u6.x,-u6.y,-u6.z),l6.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),d._frustum.setFromProjectionMatrix(l6,e.coordinateSystem,e.reversedDepth)}if(d.map.isWebGLCubeRenderTarget)e.setRenderTarget(d.map,t),e.clear();else{t===0&&(e.setRenderTarget(d.map),e.clear());let n=d.getViewport(t);o.set(a.x*n.x,a.y*n.y,a.x*n.z,a.y*n.w),f.viewport(o)}r=d.getFrustum(t),b(n,s,i,l,_,this.type)}d.isPointLightShadow!==!0&&this.type===3&&v(d,s),d.needsUpdate=!1}_=this.type,g.needsUpdate=!1,e.setRenderTarget(c,l,d)};function v(n,r){let a=t.update(h);f.defines.VSM_SAMPLES!==n.blurSamples&&(f.defines.VSM_SAMPLES=n.blurSamples,p.defines.VSM_SAMPLES=n.blurSamples,f.needsUpdate=!0,p.needsUpdate=!0),n.mapPass===null?n.mapPass=new ff(i.x,i.y,{format:Ec,type:pc}):(n.mapPass.width!==n.map.width||n.mapPass.height!==n.map.height)&&n.mapPass.setSize(n.map.width,n.map.height),f.uniforms.shadow_pass.value=n.map.depthTexture,f.uniforms.resolution.value.set(n.map.width,n.map.height),f.uniforms.radius.value=n.radius,e.setRenderTarget(n.mapPass),e.clear(),e.renderBufferDirect(r,null,a,f,h,null),p.uniforms.shadow_pass.value=n.mapPass.texture,p.uniforms.resolution.value.set(n.map.width,n.map.height),p.uniforms.radius.value=n.radius,e.setRenderTarget(n.map),e.clear(),e.renderBufferDirect(r,null,a,p,h,null)}function y(t,n,r,i){let a=null,o=r.isPointLight===!0?t.customDistanceMaterial:t.customDepthMaterial;if(o!==void 0)a=o;else if(a=r.isPointLight===!0?c:s,e.localClippingEnabled&&n.clipShadows===!0&&Array.isArray(n.clippingPlanes)&&n.clippingPlanes.length!==0||n.displacementMap&&n.displacementScale!==0||n.alphaMap&&n.alphaTest>0||n.map&&n.alphaTest>0||n.alphaToCoverage===!0){let e=a.uuid,t=n.uuid,r=l[e];r===void 0&&(r={},l[e]=r);let i=r[t];i===void 0&&(i=a.clone(),r[t]=i,n.addEventListener(`dispose`,x)),a=i}if(a.visible=n.visible,a.wireframe=n.wireframe,i===3?a.side=n.shadowSide===null?n.side:n.shadowSide:a.side=n.shadowSide===null?d[n.side]:n.shadowSide,a.alphaMap=n.alphaMap,a.alphaTest=n.alphaToCoverage===!0?.5:n.alphaTest,a.map=n.map,a.clipShadows=n.clipShadows,a.clippingPlanes=n.clippingPlanes,a.clipIntersection=n.clipIntersection,a.displacementMap=n.displacementMap,a.displacementScale=n.displacementScale,a.displacementBias=n.displacementBias,a.wireframeLinewidth=n.wireframeLinewidth,a.linewidth=n.linewidth,r.isPointLight===!0&&a.isMeshDistanceMaterial===!0){let t=e.properties.get(a);t.light=r}return a}function b(n,i,a,o,s,c){if(n.visible===!1)return;if(n.layers.test(s)&&(n.isMesh||n.isLine||n.isPoints)&&(n.castShadow||n.receiveShadow&&c===3)&&(!n.frustumCulled||n.intersectsFrustum(r))){n.modelViewMatrix.multiplyMatrices(a.matrixWorldInverse,n.matrixWorld);let r=t.update(n),s=n.material;if(Array.isArray(s)){let t=r.groups;for(let l=0,u=t.length;l<u;l++){let u=t[l],d=s[u.materialIndex];if(d&&d.visible){let t=y(n,d,o,c);n.onBeforeShadow(e,n,i,a,r,t,u),e.renderBufferDirect(a,null,r,t,n,u),n.onAfterShadow(e,n,i,a,r,t,u)}}}else if(s.visible){let t=y(n,s,o,c);n.onBeforeShadow(e,n,i,a,r,t,null),e.renderBufferDirect(a,null,r,t,n,null),n.onAfterShadow(e,n,i,a,r,t,null)}}let l=n.children;for(let e=0,t=l.length;e<t;e++)b(l[e],i,a,o,s,c)}function x(e){e.target.removeEventListener(`dispose`,x);for(let t in l){let n=l[t],r=e.target.uuid;r in n&&(n[r].dispose(),delete n[r])}}}function p6(e,t){let n=new function(){let t=!1,n=new uf,r=null,i=new uf(0,0,0,0);return{setMask:function(n){r!==n&&!t&&(e.colorMask(n,n,n,n),r=n)},setLocked:function(e){t=e},setClear:function(t,r,a,o,s){s===!0&&(t*=o,r*=o,a*=o),n.set(t,r,a,o),i.equals(n)===!1&&(e.clearColor(t,r,a,o),i.copy(n))},reset:function(){t=!1,r=null,i.set(-1,0,0,0)}}},r=new function(){let n=!1,r=!1,i=null,a=null,o=null;return{setReversed:function(e){if(r!==e){let n=t.get(`EXT_clip_control`);e?n.clipControlEXT(n.LOWER_LEFT_EXT,n.ZERO_TO_ONE_EXT):n.clipControlEXT(n.LOWER_LEFT_EXT,n.NEGATIVE_ONE_TO_ONE_EXT),r=e;let i=o;o=null,this.setClear(i)}},getReversed:function(){return r},setTest:function(t){t?re(e.DEPTH_TEST):ie(e.DEPTH_TEST)},setMask:function(t){i!==t&&!n&&(e.depthMask(t),i=t)},setFunc:function(t){if(r&&(t=cd[t]),a!==t){switch(t){case 0:e.depthFunc(e.NEVER);break;case 1:e.depthFunc(e.ALWAYS);break;case 2:e.depthFunc(e.LESS);break;case 3:e.depthFunc(e.LEQUAL);break;case 4:e.depthFunc(e.EQUAL);break;case 5:e.depthFunc(e.GEQUAL);break;case 6:e.depthFunc(e.GREATER);break;case 7:e.depthFunc(e.NOTEQUAL);break;default:e.depthFunc(e.LEQUAL)}a=t}},setLocked:function(e){n=e},setClear:function(t){o!==t&&(o=t,r&&(t=1-t),e.clearDepth(t))},reset:function(){n=!1,i=null,a=null,o=null,r=!1}}},i=new function(){let t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null;return{setTest:function(n){t||(n?re(e.STENCIL_TEST):ie(e.STENCIL_TEST))},setMask:function(r){n!==r&&!t&&(e.stencilMask(r),n=r)},setFunc:function(t,n,o){(r!==t||i!==n||a!==o)&&(e.stencilFunc(t,n,o),r=t,i=n,a=o)},setOp:function(t,n,r){(o!==t||s!==n||c!==r)&&(e.stencilOp(t,n,r),o=t,s=n,c=r)},setLocked:function(e){t=e},setClear:function(t){l!==t&&(e.clearStencil(t),l=t)},reset:function(){t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null}}},a={},o=new WeakMap,s={},c={},l={},u=new WeakMap,d=[],f=null,p=!1,m=null,h=null,g=null,_=null,v=null,y=null,b=null,x=new Cp(0,0,0),S=0,C=!1,w=null,T=null,E=null,D=null,O=null,k=e.getParameter(e.MAX_COMBINED_TEXTURE_IMAGE_UNITS),A=!1,j=0,M=e.getParameter(e.VERSION);M.indexOf(`WebGL`)===-1?M.indexOf(`OpenGL ES`)!==-1&&(j=parseFloat(/^OpenGL ES (\d)/.exec(M)[1]),A=j>=2):(j=parseFloat(/^WebGL (\d)/.exec(M)[1]),A=j>=1);let N=null,P={},F=e.getParameter(e.SCISSOR_BOX),ee=e.getParameter(e.VIEWPORT),I=new uf().fromArray(F),L=new uf().fromArray(ee);function te(t,n,r,i){let a=new Uint8Array(4),o=e.createTexture();e.bindTexture(t,o),e.texParameteri(t,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(t,e.TEXTURE_MAG_FILTER,e.NEAREST);for(let o=0;o<r;o++)t===e.TEXTURE_3D||t===e.TEXTURE_2D_ARRAY?e.texImage3D(n,0,e.RGBA,1,1,i,0,e.RGBA,e.UNSIGNED_BYTE,a):e.texImage2D(n+o,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,a);return o}let ne={};ne[e.TEXTURE_2D]=te(e.TEXTURE_2D,e.TEXTURE_2D,1),ne[e.TEXTURE_CUBE_MAP]=te(e.TEXTURE_CUBE_MAP,e.TEXTURE_CUBE_MAP_POSITIVE_X,6),ne[e.TEXTURE_2D_ARRAY]=te(e.TEXTURE_2D_ARRAY,e.TEXTURE_2D_ARRAY,1,1),ne[e.TEXTURE_3D]=te(e.TEXTURE_3D,e.TEXTURE_3D,1,1),n.setClear(0,0,0,1),r.setClear(1),i.setClear(0),re(e.DEPTH_TEST),r.setFunc(3),ce(!1),le(1),re(e.CULL_FACE),se(0);function re(t){s[t]!==!0&&(e.enable(t),s[t]=!0)}function ie(t){s[t]!==!1&&(e.disable(t),s[t]=!1)}let ae={100:e.FUNC_ADD,101:e.FUNC_SUBTRACT,102:e.FUNC_REVERSE_SUBTRACT};ae[103]=e.MIN,ae[104]=e.MAX;let oe={200:e.ZERO,201:e.ONE,202:e.SRC_COLOR,204:e.SRC_ALPHA,210:e.SRC_ALPHA_SATURATE,208:e.DST_COLOR,206:e.DST_ALPHA,203:e.ONE_MINUS_SRC_COLOR,205:e.ONE_MINUS_SRC_ALPHA,209:e.ONE_MINUS_DST_COLOR,207:e.ONE_MINUS_DST_ALPHA,211:e.CONSTANT_COLOR,212:e.ONE_MINUS_CONSTANT_COLOR,213:e.CONSTANT_ALPHA,214:e.ONE_MINUS_CONSTANT_ALPHA};function se(t,n,r,i,a,o,s,c,l,u){if(t===0)p===!0&&(ie(e.BLEND),p=!1);else if(p===!1&&(re(e.BLEND),p=!0),t!==5){if(t!==m||u!==C){if((h!==100||v!==100)&&(e.blendEquation(e.FUNC_ADD),h=100,v=100),u)switch(t){case 1:e.blendFuncSeparate(e.ONE,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFunc(e.ONE,e.ONE);break;case 3:e.blendFuncSeparate(e.ZERO,e.ONE_MINUS_SRC_COLOR,e.ZERO,e.ONE);break;case 4:e.blendFuncSeparate(e.DST_COLOR,e.ONE_MINUS_SRC_ALPHA,e.ZERO,e.ONE);break;default:U(`WebGLState: Invalid blending: `,t)}else switch(t){case 1:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE);break;case 3:U(`WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true`);break;case 4:U(`WebGLState: MultiplyBlending requires material.premultipliedAlpha = true`);break;default:U(`WebGLState: Invalid blending: `,t)}g=null,_=null,y=null,b=null,x.set(0,0,0),S=0,m=t,C=u}}else a||=n,o||=r,s||=i,(n!==h||a!==v)&&(e.blendEquationSeparate(ae[n],ae[a]),h=n,v=a),(r!==g||i!==_||o!==y||s!==b)&&(e.blendFuncSeparate(oe[r],oe[i],oe[o],oe[s]),g=r,_=i,y=o,b=s),(c.equals(x)===!1||l!==S)&&(e.blendColor(c.r,c.g,c.b,l),x.copy(c),S=l),m=t,C=!1}function ce(t){w!==t&&(t?e.frontFace(e.CW):e.frontFace(e.CCW),w=t)}function le(t){t===0?ie(e.CULL_FACE):(re(e.CULL_FACE),t!==T&&(t===1?e.cullFace(e.BACK):t===2?e.cullFace(e.FRONT):e.cullFace(e.FRONT_AND_BACK))),T=t}function ue(t,n,i){t?(re(e.POLYGON_OFFSET_FILL),(D!==n||O!==i)&&(D=n,O=i,r.getReversed()&&(n=-n,i=-i),e.polygonOffset(n,i))):ie(e.POLYGON_OFFSET_FILL)}return{buffers:{color:n,depth:r,stencil:i},enable:re,disable:ie,bindFramebuffer:function(t,n){return l[t]!==n&&(e.bindFramebuffer(t,n),l[t]=n,t===e.DRAW_FRAMEBUFFER&&(l[e.FRAMEBUFFER]=n),t===e.FRAMEBUFFER&&(l[e.DRAW_FRAMEBUFFER]=n),!0)},drawBuffers:function(t,n){let r=d,i=!1;if(t){(r=u.get(n))===void 0&&(r=[],u.set(n,r));let a=t.textures;if(r.length!==a.length||r[0]!==e.COLOR_ATTACHMENT0){for(let t=0,n=a.length;t<n;t++)r[t]=e.COLOR_ATTACHMENT0+t;r.length=a.length,i=!0}}else r[0]!==e.BACK&&(r[0]=e.BACK,i=!0);i&&e.drawBuffers(r)},useProgram:function(t){return f!==t&&(e.useProgram(t),f=t,!0)},setBlending:se,setMaterial:function(t,a){t.side===2?ie(e.CULL_FACE):re(e.CULL_FACE);let o=t.side===1;a&&(o=!o),ce(o),t.blending===1&&t.transparent===!1?se(0):se(t.blending,t.blendEquation,t.blendSrc,t.blendDst,t.blendEquationAlpha,t.blendSrcAlpha,t.blendDstAlpha,t.blendColor,t.blendAlpha,t.premultipliedAlpha),r.setFunc(t.depthFunc),r.setTest(t.depthTest),r.setMask(t.depthWrite),n.setMask(t.colorWrite);let s=t.stencilWrite;i.setTest(s),s&&(i.setMask(t.stencilWriteMask),i.setFunc(t.stencilFunc,t.stencilRef,t.stencilFuncMask),i.setOp(t.stencilFail,t.stencilZFail,t.stencilZPass)),ue(t.polygonOffset,t.polygonOffsetFactor,t.polygonOffsetUnits),t.alphaToCoverage===!0?re(e.SAMPLE_ALPHA_TO_COVERAGE):ie(e.SAMPLE_ALPHA_TO_COVERAGE)},setFlipSided:ce,setCullFace:le,setLineWidth:function(t){t!==E&&(A&&e.lineWidth(t),E=t)},setPolygonOffset:ue,setScissorTest:function(t){t?re(e.SCISSOR_TEST):ie(e.SCISSOR_TEST)},activeTexture:function(t){t===void 0&&(t=e.TEXTURE0+k-1),N!==t&&(e.activeTexture(t),N=t)},bindTexture:function(t,n,r){r===void 0&&(r=N===null?e.TEXTURE0+k-1:N);let i=P[r];i===void 0&&(i={type:void 0,texture:void 0},P[r]=i),(i.type!==t||i.texture!==n)&&(N!==r&&(e.activeTexture(r),N=r),e.bindTexture(t,n||ne[t]),i.type=t,i.texture=n)},unbindTexture:function(){let t=P[N];t!==void 0&&t.type!==void 0&&(e.bindTexture(t.type,null),t.type=void 0,t.texture=void 0)},compressedTexImage2D:function(){try{e.compressedTexImage2D(...arguments)}catch(e){U(`WebGLState:`,e)}},compressedTexImage3D:function(){try{e.compressedTexImage3D(...arguments)}catch(e){U(`WebGLState:`,e)}},texImage2D:function(){try{e.texImage2D(...arguments)}catch(e){U(`WebGLState:`,e)}},texImage3D:function(){try{e.texImage3D(...arguments)}catch(e){U(`WebGLState:`,e)}},pixelStorei:function(t,n){c[t]!==n&&(e.pixelStorei(t,n),c[t]=n)},getParameter:function(t){return c[t]===void 0?e.getParameter(t):c[t]},updateUBOMapping:function(t,n){let r=o.get(n);r===void 0&&(r=new WeakMap,o.set(n,r));let i=r.get(t);i===void 0&&(i=e.getUniformBlockIndex(n,t.name),e.uniformBlockBinding(n,i,i),r.set(t,i))},uniformBlockBinding:function(t,n,r){let i=o.get(n).get(t);a[i]!==r&&(e.bindBufferBase(e.UNIFORM_BUFFER,i,r),a[i]=r)},texStorage2D:function(){try{e.texStorage2D(...arguments)}catch(e){U(`WebGLState:`,e)}},texStorage3D:function(){try{e.texStorage3D(...arguments)}catch(e){U(`WebGLState:`,e)}},texSubImage2D:function(){try{e.texSubImage2D(...arguments)}catch(e){U(`WebGLState:`,e)}},texSubImage3D:function(){try{e.texSubImage3D(...arguments)}catch(e){U(`WebGLState:`,e)}},compressedTexSubImage2D:function(){try{e.compressedTexSubImage2D(...arguments)}catch(e){U(`WebGLState:`,e)}},compressedTexSubImage3D:function(){try{e.compressedTexSubImage3D(...arguments)}catch(e){U(`WebGLState:`,e)}},scissor:function(t){I.equals(t)===!1&&(e.scissor(t.x,t.y,t.z,t.w),I.copy(t))},viewport:function(t){L.equals(t)===!1&&(e.viewport(t.x,t.y,t.z,t.w),L.copy(t))},reset:function(){e.disable(e.BLEND),e.disable(e.CULL_FACE),e.disable(e.DEPTH_TEST),e.disable(e.POLYGON_OFFSET_FILL),e.disable(e.SCISSOR_TEST),e.disable(e.STENCIL_TEST),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),e.blendEquation(e.FUNC_ADD),e.blendFunc(e.ONE,e.ZERO),e.blendFuncSeparate(e.ONE,e.ZERO,e.ONE,e.ZERO),e.blendColor(0,0,0,0),e.colorMask(!0,!0,!0,!0),e.clearColor(0,0,0,0),e.depthMask(!0),e.depthFunc(e.LESS),r.setReversed(!1),e.clearDepth(1),e.stencilMask(0xffffffff),e.stencilFunc(e.ALWAYS,0,0xffffffff),e.stencilOp(e.KEEP,e.KEEP,e.KEEP),e.clearStencil(0),e.cullFace(e.BACK),e.frontFace(e.CCW),e.polygonOffset(0,0),e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.bindFramebuffer(e.READ_FRAMEBUFFER,null),e.useProgram(null),e.lineWidth(1),e.scissor(0,0,e.canvas.width,e.canvas.height),e.viewport(0,0,e.canvas.width,e.canvas.height),e.pixelStorei(e.PACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.BROWSER_DEFAULT_WEBGL),e.pixelStorei(e.PACK_ROW_LENGTH,0),e.pixelStorei(e.PACK_SKIP_PIXELS,0),e.pixelStorei(e.PACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_ROW_LENGTH,0),e.pixelStorei(e.UNPACK_IMAGE_HEIGHT,0),e.pixelStorei(e.UNPACK_SKIP_PIXELS,0),e.pixelStorei(e.UNPACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_SKIP_IMAGES,0),s={},c={},N=null,P={},l={},a={},u=new WeakMap,d=[],f=null,p=!1,m=null,h=null,g=null,_=null,v=null,y=null,b=null,x=new Cp(0,0,0),S=0,C=!1,w=null,T=null,E=null,D=null,O=null,I.set(0,0,e.canvas.width,e.canvas.height),L.set(0,0,e.canvas.width,e.canvas.height),n.reset(),r.reset(),i.reset()}}}function m6(e,t,n,r,i,a,o){let s=t.has(`WEBGL_multisampled_render_to_texture`)?t.get(`WEBGL_multisampled_render_to_texture`):null,c=typeof navigator>`u`?!1:/OculusBrowser/g.test(navigator.userAgent),l=new G,u=new WeakMap,d=new Set,f,p=new WeakMap,m=new Set,h=new FinalizationRegistry(e=>m.delete(e)),g=!1;try{g=typeof OffscreenCanvas<`u`&&new OffscreenCanvas(1,1).getContext(`2d`)!==null}catch{}function _(e,t){return g?new OffscreenCanvas(e,t):td(`canvas`)}function v(e,t,n){let r=1,i=_e(e);if((i.width>n||i.height>n)&&(r=n/Math.max(i.width,i.height)),r<1){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap||typeof VideoFrame<`u`&&e instanceof VideoFrame){let n=Math.floor(r*i.width),a=Math.floor(r*i.height);f===void 0&&(f=_(n,a));let o=t?_(n,a):f;return o.width=n,o.height=a,o.getContext(`2d`).drawImage(e,0,0,n,a),H(`WebGLRenderer: Texture has been resized from (`+i.width+`x`+i.height+`) to (`+n+`x`+a+`).`),o}return`data`in e&&H(`WebGLRenderer: Image in DataTexture is too big (`+i.width+`x`+i.height+`).`),e}return e}function y(e){return e.generateMipmaps}function b(t){e.generateMipmap(t)}function x(t){return t.isWebGLCubeRenderTarget?e.TEXTURE_CUBE_MAP:t.isWebGL3DRenderTarget?e.TEXTURE_3D:t.isWebGLArrayRenderTarget||t.isCompressedArrayTexture?e.TEXTURE_2D_ARRAY:e.TEXTURE_2D}function S(n,r,i,a,o,s=!1){if(n!==null){if(e[n]!==void 0)return e[n];H(`WebGLRenderer: Attempt to use non-existing WebGL internal format '`+n+`'`)}let c;a&&((c=t.get(`EXT_texture_norm16`))||H(`WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension`));let l=r;if(r===e.RED&&(i===e.FLOAT&&(l=e.R32F),i===e.HALF_FLOAT&&(l=e.R16F),i===e.UNSIGNED_BYTE&&(l=e.R8),i===e.UNSIGNED_SHORT&&c&&(l=c.R16_EXT),i===e.SHORT&&c&&(l=c.R16_SNORM_EXT)),r===e.RED_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.R8UI),i===e.UNSIGNED_SHORT&&(l=e.R16UI),i===e.UNSIGNED_INT&&(l=e.R32UI),i===e.BYTE&&(l=e.R8I),i===e.SHORT&&(l=e.R16I),i===e.INT&&(l=e.R32I)),r===e.RG&&(i===e.FLOAT&&(l=e.RG32F),i===e.HALF_FLOAT&&(l=e.RG16F),i===e.UNSIGNED_BYTE&&(l=e.RG8),i===e.UNSIGNED_SHORT&&c&&(l=c.RG16_EXT),i===e.SHORT&&c&&(l=c.RG16_SNORM_EXT)),r===e.RG_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RG8UI),i===e.UNSIGNED_SHORT&&(l=e.RG16UI),i===e.UNSIGNED_INT&&(l=e.RG32UI),i===e.BYTE&&(l=e.RG8I),i===e.SHORT&&(l=e.RG16I),i===e.INT&&(l=e.RG32I)),r===e.RGB_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGB8UI),i===e.UNSIGNED_SHORT&&(l=e.RGB16UI),i===e.UNSIGNED_INT&&(l=e.RGB32UI),i===e.BYTE&&(l=e.RGB8I),i===e.SHORT&&(l=e.RGB16I),i===e.INT&&(l=e.RGB32I)),r===e.RGBA_INTEGER&&(i===e.UNSIGNED_BYTE&&(l=e.RGBA8UI),i===e.UNSIGNED_SHORT&&(l=e.RGBA16UI),i===e.UNSIGNED_INT&&(l=e.RGBA32UI),i===e.BYTE&&(l=e.RGBA8I),i===e.SHORT&&(l=e.RGBA16I),i===e.INT&&(l=e.RGBA32I)),r===e.RGB&&(i===e.UNSIGNED_SHORT&&c&&(l=c.RGB16_EXT),i===e.SHORT&&c&&(l=c.RGB16_SNORM_EXT),i===e.UNSIGNED_INT_5_9_9_9_REV&&(l=e.RGB9_E5),i===e.UNSIGNED_INT_10F_11F_11F_REV&&(l=e.R11F_G11F_B10F)),r===e.RGBA){let t=s?xu:J.getTransfer(o);i===e.FLOAT&&(l=e.RGBA32F),i===e.HALF_FLOAT&&(l=e.RGBA16F),i===e.UNSIGNED_BYTE&&(l=t===`srgb`?e.SRGB8_ALPHA8:e.RGBA8),i===e.UNSIGNED_SHORT&&c&&(l=c.RGBA16_EXT),i===e.SHORT&&c&&(l=c.RGBA16_SNORM_EXT),i===e.UNSIGNED_SHORT_4_4_4_4&&(l=e.RGBA4),i===e.UNSIGNED_SHORT_5_5_5_1&&(l=e.RGB5_A1)}return(l===e.R16F||l===e.R32F||l===e.RG16F||l===e.RG32F||l===e.RGBA16F||l===e.RGBA32F)&&t.get(`EXT_color_buffer_float`),l}function C(t,n){let r;return t?n===null||n===1014||n===1020?r=e.DEPTH24_STENCIL8:n===1015?r=e.DEPTH32F_STENCIL8:n===1012&&(r=e.DEPTH24_STENCIL8,H(`DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.`)):n===null||n===1014||n===1020?r=e.DEPTH_COMPONENT24:n===1015?r=e.DEPTH_COMPONENT32F:n===1012&&(r=e.DEPTH_COMPONENT16),r}function w(e,t){return y(e)===!0||e.isFramebufferTexture&&e.minFilter!==1003&&e.minFilter!==1006?Math.log2(Math.max(t.width,t.height))+1:e.mipmaps.length>0?e.mipmaps.length:e.isCompressedTexture&&Array.isArray(e.image)?t.mipmaps.length:1}function T(e){let t=new WeakRef(e);r.get(e).__ref=t,m.add(t),h.register(e,t,t)}function E(e){let t=r.get(e).__ref;t!==void 0&&(m.delete(t),h.unregister(t))}function D(e){k(e.target)}function O(e){A(e.target)}function k(e){e.removeEventListener(`dispose`,D),E(e),j(e),e.isVideoTexture&&u.delete(e),e.isHTMLTexture&&d.delete(e)}function A(e){e.removeEventListener(`dispose`,O),E(e),N(e)}function j(e){let t=r.get(e);if(t.__webglInit===void 0)return;let n=e.source,i=p.get(n);if(i){let r=i[t.__cacheKey];r.usedTimes--,r.usedTimes===0&&M(e),Object.keys(i).length===0&&p.delete(n)}r.remove(e)}function M(t){let n=r.get(t);e.deleteTexture(n.__webglTexture);let i=t.source,a=p.get(i);delete a[n.__cacheKey],o.memory.textures--}function N(t){let n=r.get(t);n.__depthDisposeCallback&&n.__depthDisposeCallback();let i=t.depthTexture;if(i&&i.renderTarget===t&&k(i),t.isWebGLCubeRenderTarget)for(let t=0;t<6;t++){if(Array.isArray(n.__webglFramebuffer[t]))for(let r=0;r<n.__webglFramebuffer[t].length;r++)e.deleteFramebuffer(n.__webglFramebuffer[t][r]);else e.deleteFramebuffer(n.__webglFramebuffer[t]);n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer[t])}else{if(Array.isArray(n.__webglFramebuffer))for(let t=0;t<n.__webglFramebuffer.length;t++)e.deleteFramebuffer(n.__webglFramebuffer[t]);else e.deleteFramebuffer(n.__webglFramebuffer);if(n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer),n.__webglMultisampledFramebuffer&&e.deleteFramebuffer(n.__webglMultisampledFramebuffer),n.__webglColorRenderbuffer)for(let t=0;t<n.__webglColorRenderbuffer.length;t++)n.__webglColorRenderbuffer[t]&&e.deleteRenderbuffer(n.__webglColorRenderbuffer[t]);n.__webglDepthRenderbuffer&&e.deleteRenderbuffer(n.__webglDepthRenderbuffer)}let a=t.textures;for(let t=0,n=a.length;t<n;t++){let n=r.get(a[t]);n.__webglTexture&&(e.deleteTexture(n.__webglTexture),o.memory.textures--),r.remove(a[t])}r.remove(t)}let P=0;function F(e){let t=[];return t.push(e.wrapS),t.push(e.wrapT),t.push(e.wrapR||0),t.push(e.magFilter),t.push(e.minFilter),t.push(e.anisotropy),t.push(e.internalFormat),t.push(e.format),t.push(e.type),t.push(e.generateMipmaps),t.push(e.mipmapsAutoUpdate),t.push(e.premultiplyAlpha),t.push(e.flipY),t.push(e.unpackAlignment),t.push(e.colorSpace),t.join()}function ee(t,i){let a=r.get(t);if(t.isVideoTexture&&function(e){let t=o.render.frame;u.get(e)!==t&&(u.set(e,t),e.update())}(t),t.isRenderTargetTexture===!1&&t.isExternalTexture!==!0&&t.version>0&&a.__version!==t.version){let e=t.image;if(e===null)H(`WebGLRenderer: Texture marked for update but no image data found.`);else if(e.complete===!1)H(`WebGLRenderer: Texture marked for update but image is incomplete`);else{se(a,t,i);return}}else t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null);n.bindTexture(e.TEXTURE_2D,a.__webglTexture,e.TEXTURE0+i)}function I(t,i){let a=r.get(t);t.version>0&&a.__version!==t.version?ce(a,t,i):n.bindTexture(e.TEXTURE_CUBE_MAP,a.__webglTexture,e.TEXTURE0+i)}let L={[ws]:e.REPEAT,[Ts]:e.CLAMP_TO_EDGE,[Es]:e.MIRRORED_REPEAT},te={[ec]:e.NEAREST,[tc]:e.NEAREST_MIPMAP_NEAREST,[nc]:e.NEAREST_MIPMAP_LINEAR,[rc]:e.LINEAR,[ic]:e.LINEAR_MIPMAP_NEAREST,[ac]:e.LINEAR_MIPMAP_LINEAR},ne={512:e.NEVER,519:e.ALWAYS,513:e.LESS,515:e.LEQUAL,514:e.EQUAL,518:e.GEQUAL,516:e.GREATER,517:e.NOTEQUAL};function re(n,a){if(a.type===1015&&t.has(`OES_texture_float_linear`)===!1&&(a.magFilter===1006||a.magFilter===1007||a.magFilter===1005||a.magFilter===1008||a.minFilter===1006||a.minFilter===1007||a.minFilter===1005||a.minFilter===1008)&&H(`WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.`),e.texParameteri(n,e.TEXTURE_WRAP_S,L[a.wrapS]),e.texParameteri(n,e.TEXTURE_WRAP_T,L[a.wrapT]),(n===e.TEXTURE_3D||n===e.TEXTURE_2D_ARRAY)&&e.texParameteri(n,e.TEXTURE_WRAP_R,L[a.wrapR]),e.texParameteri(n,e.TEXTURE_MAG_FILTER,te[a.magFilter]),e.texParameteri(n,e.TEXTURE_MIN_FILTER,te[a.minFilter]),a.compareFunction&&(e.texParameteri(n,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(n,e.TEXTURE_COMPARE_FUNC,ne[a.compareFunction])),t.has(`EXT_texture_filter_anisotropic`)===!0){if(a.magFilter===1003||a.minFilter!==1005&&a.minFilter!==1008||a.type===1015&&t.has(`OES_texture_float_linear`)===!1)return;if(a.anisotropy>1||r.get(a).__currentAnisotropy){let o=t.get(`EXT_texture_filter_anisotropic`);e.texParameterf(n,o.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(a.anisotropy,i.getMaxAnisotropy())),r.get(a).__currentAnisotropy=a.anisotropy}}}function ie(t,n){let r=!1;t.__webglInit===void 0&&(t.__webglInit=!0,n.addEventListener(`dispose`,D),T(n));let i=n.source,a=p.get(i);a===void 0&&(a={},p.set(i,a));let s=F(n);if(s!==t.__cacheKey){a[s]===void 0&&(a[s]={texture:e.createTexture(),usedTimes:0},o.memory.textures++,r=!0),a[s].usedTimes++;let i=a[t.__cacheKey];i!==void 0&&(a[t.__cacheKey].usedTimes--,i.usedTimes===0&&M(n)),t.__cacheKey=s,t.__webglTexture=a[s].texture}return r}function ae(e,t,n){return Math.floor(Math.floor(e/n)/t)}function oe(t,r,i,a){let o=t.updateRanges;if(o.length===0)n.texSubImage2D(e.TEXTURE_2D,0,0,0,r.width,r.height,i,a,r.data);else{o.sort((e,t)=>e.start-t.start);let s=0;for(let e=1;e<o.length;e++){let t=o[s],n=o[e],i=t.start+t.count,a=ae(n.start,r.width,4),c=ae(t.start,r.width,4);n.start<=i+1&&a===c&&ae(n.start+n.count-1,r.width,4)===a?t.count=Math.max(t.count,n.start+n.count-t.start):(++s,o[s]=n)}o.length=s+1;let c=n.getParameter(e.UNPACK_ROW_LENGTH),l=n.getParameter(e.UNPACK_SKIP_PIXELS),u=n.getParameter(e.UNPACK_SKIP_ROWS);n.pixelStorei(e.UNPACK_ROW_LENGTH,r.width);for(let t=0,s=o.length;t<s;t++){let s=o[t],c=Math.floor(s.start/4),l=Math.ceil(s.count/4),u=c%r.width,d=Math.floor(c/r.width),f=l;n.pixelStorei(e.UNPACK_SKIP_PIXELS,u),n.pixelStorei(e.UNPACK_SKIP_ROWS,d),n.texSubImage2D(e.TEXTURE_2D,0,u,d,f,1,i,a,r.data)}t.clearUpdateRanges(),n.pixelStorei(e.UNPACK_ROW_LENGTH,c),n.pixelStorei(e.UNPACK_SKIP_PIXELS,l),n.pixelStorei(e.UNPACK_SKIP_ROWS,u)}}function se(t,o,s){let c=e.TEXTURE_2D;(o.isDataArrayTexture||o.isCompressedArrayTexture)&&(c=e.TEXTURE_2D_ARRAY),o.isData3DTexture&&(c=e.TEXTURE_3D);let l=ie(t,o),u=o.source;n.bindTexture(c,t.__webglTexture,e.TEXTURE0+s);let f=r.get(u);if(u.version!==f.__version||l===!0){if(n.activeTexture(e.TEXTURE0+s),!(typeof ImageBitmap<`u`&&o.image instanceof ImageBitmap)){let t=J.getPrimaries(J.workingColorSpace),r=o.colorSpace===``?null:J.getPrimaries(o.colorSpace),i=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,i)}n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment);let t=v(o.image,!1,i.maxTextureSize);t=ge(o,t);let r=a.convert(o.format,o.colorSpace),p=a.convert(o.type),m=S(o.internalFormat,r,p,o.normalized,o.colorSpace,o.isVideoTexture);re(c,o);let h,g=o.mipmaps,_=o.isVideoTexture!==!0,x=f.__version===void 0||l===!0,T=u.dataReady,E=w(o,t);if(o.isDepthTexture)m=C(o.format===Cc,o.type),x&&(_?n.texStorage2D(e.TEXTURE_2D,1,m,t.width,t.height):n.texImage2D(e.TEXTURE_2D,0,m,t.width,t.height,0,r,p,null));else if(o.isDataTexture){if(g.length>0){_&&x&&n.texStorage2D(e.TEXTURE_2D,E,m,g[0].width,g[0].height);for(let t=0,i=g.length;t<i;t++)h=g[t],_?T&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,r,p,h.data);o.generateMipmaps=!1}else _?(x&&n.texStorage2D(e.TEXTURE_2D,E,m,t.width,t.height),T&&oe(o,t,r,p)):n.texImage2D(e.TEXTURE_2D,0,m,t.width,t.height,0,r,p,t.data)}else if(o.isCompressedTexture){if(o.isCompressedArrayTexture){_&&x&&n.texStorage3D(e.TEXTURE_2D_ARRAY,E,m,g[0].width,g[0].height,t.depth);for(let i=0,a=g.length;i<a;i++)if(h=g[i],o.format!==1023){if(r!==null){if(_){if(T){if(o.layerUpdates.size>0){let t=w0(h.width,h.height,o.format,o.type);for(let a of o.layerUpdates){let o=h.data.subarray(a*t/h.data.BYTES_PER_ELEMENT,(a+1)*t/h.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,a,h.width,h.height,1,r,o)}}else n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,0,h.width,h.height,t.depth,r,h.data)}}else n.compressedTexImage3D(e.TEXTURE_2D_ARRAY,i,m,h.width,h.height,t.depth,0,h.data,0,0)}else H(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`)}else _?T&&n.texSubImage3D(e.TEXTURE_2D_ARRAY,i,0,0,0,h.width,h.height,t.depth,r,p,h.data):n.texImage3D(e.TEXTURE_2D_ARRAY,i,m,h.width,h.height,t.depth,0,r,p,h.data);o.layerUpdates.size>0&&o.clearLayerUpdates()}else{_&&x&&n.texStorage2D(e.TEXTURE_2D,E,m,g[0].width,g[0].height);for(let t=0,i=g.length;t<i;t++)h=g[t],o.format===1023?_?T&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,p,h.data):n.texImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,r,p,h.data):r===null?H(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`):_?T&&n.compressedTexSubImage2D(e.TEXTURE_2D,t,0,0,h.width,h.height,r,h.data):n.compressedTexImage2D(e.TEXTURE_2D,t,m,h.width,h.height,0,h.data)}}else if(o.isDataArrayTexture){if(_){if(x&&n.texStorage3D(e.TEXTURE_2D_ARRAY,E,m,t.width,t.height,t.depth),T){if(o.layerUpdates.size>0){let i=w0(t.width,t.height,o.format,o.type);for(let a of o.layerUpdates){let o=t.data.subarray(a*i/t.data.BYTES_PER_ELEMENT,(a+1)*i/t.data.BYTES_PER_ELEMENT);n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,a,t.width,t.height,1,r,p,o)}o.clearLayerUpdates()}else n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,0,t.width,t.height,t.depth,r,p,t.data)}}else n.texImage3D(e.TEXTURE_2D_ARRAY,0,m,t.width,t.height,t.depth,0,r,p,t.data)}else if(o.isData3DTexture)_?(x&&n.texStorage3D(e.TEXTURE_3D,E,m,t.width,t.height,t.depth),T&&n.texSubImage3D(e.TEXTURE_3D,0,0,0,0,t.width,t.height,t.depth,r,p,t.data)):n.texImage3D(e.TEXTURE_3D,0,m,t.width,t.height,t.depth,0,r,p,t.data);else if(o.isFramebufferTexture){if(x){if(_)n.texStorage2D(e.TEXTURE_2D,E,m,t.width,t.height);else{let i=t.width,a=t.height;for(let t=0;t<E;t++)n.texImage2D(e.TEXTURE_2D,t,m,i,a,0,r,p,null),i>>=1,a>>=1}}}else if(o.isHTMLTexture){if(`texElementImage2D`in e){let n=e.canvas;if(n.hasAttribute(`layoutsubtree`)||n.setAttribute(`layoutsubtree`,`true`),t.parentNode!==n){n.appendChild(t),d.add(o),n.onpaint=e=>{let t=e.changedElements;for(let e of d)t.includes(e.image)&&(e.needsUpdate=!0)},n.requestPaint();return}if(e.texElementImage2D.length===3)e.texElementImage2D(e.TEXTURE_2D,e.RGBA8,t);else{let n=e.RGBA,r=e.RGBA,i=e.UNSIGNED_BYTE;e.texElementImage2D(e.TEXTURE_2D,0,n,r,i,t)}e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}}else if(g.length>0){if(_&&x){let t=_e(g[0]);n.texStorage2D(e.TEXTURE_2D,E,m,t.width,t.height)}for(let t=0,i=g.length;t<i;t++)h=g[t],_?T&&n.texSubImage2D(e.TEXTURE_2D,t,0,0,r,p,h):n.texImage2D(e.TEXTURE_2D,t,m,r,p,h);o.generateMipmaps=!1}else if(_){if(x){let r=_e(t);n.texStorage2D(e.TEXTURE_2D,E,m,r.width,r.height)}T&&n.texSubImage2D(e.TEXTURE_2D,0,0,0,r,p,t)}else n.texImage2D(e.TEXTURE_2D,0,m,r,p,t);y(o)&&o.mipmapsAutoUpdate===!0&&b(c),f.__version=u.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}function ce(t,o,s){if(o.image.length!==6)return;let c=ie(t,o),l=o.source;n.bindTexture(e.TEXTURE_CUBE_MAP,t.__webglTexture,e.TEXTURE0+s);let u=r.get(l);if(l.version!==u.__version||c===!0){n.activeTexture(e.TEXTURE0+s);let t=J.getPrimaries(J.workingColorSpace),r=o.colorSpace===``?null:J.getPrimaries(o.colorSpace),d=o.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,o.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,o.premultiplyAlpha),n.pixelStorei(e.UNPACK_ALIGNMENT,o.unpackAlignment),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,d);let f=o.isCompressedTexture||o.image[0].isCompressedTexture,p=o.image[0]&&o.image[0].isDataTexture,m=[];for(let e=0;e<6;e++)!f&&!p?m[e]=v(o.image[e],!0,i.maxCubemapSize):m[e]=p?o.image[e].image:o.image[e],m[e]=ge(o,m[e]);let h=m[0],g=a.convert(o.format,o.colorSpace),_=a.convert(o.type),x=S(o.internalFormat,g,_,o.normalized,o.colorSpace),T=o.isVideoTexture!==!0,E=u.__version===void 0||c===!0,D=l.dataReady,O=w(o,h),k;if(re(e.TEXTURE_CUBE_MAP,o),o.isDepthTexture){if(x=C(o.format===Cc,o.type),E){if(T)n.texStorage2D(e.TEXTURE_CUBE_MAP,1,x,h.width,h.height);else for(let t=0;t<6;t++)n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,h.width,h.height,0,g,_,null)}}else if(f){T&&E&&n.texStorage2D(e.TEXTURE_CUBE_MAP,O,x,h.width,h.height);for(let t=0;t<6;t++){k=m[t].mipmaps;for(let r=0;r<k.length;r++){let i=k[r];o.format===1023?T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,x,i.width,i.height,0,g,_,i.data):g===null?H(`WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()`):T?D&&n.compressedTexSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,i.data):n.compressedTexImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,x,i.width,i.height,0,i.data)}}}else{if(k=o.mipmaps,T&&E){k.length>0&&O++;let t=_e(m[0]);n.texStorage2D(e.TEXTURE_CUBE_MAP,O,x,t.width,t.height)}for(let t=0;t<6;t++)if(p){T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,m[t].width,m[t].height,g,_,m[t].data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,m[t].width,m[t].height,0,g,_,m[t].data);for(let r=0;r<k.length;r++){let i=k[r].image[t].image;T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,i.width,i.height,g,_,i.data):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,x,i.width,i.height,0,g,_,i.data)}}else{T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,g,_,m[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,x,g,_,m[t]);for(let r=0;r<k.length;r++){let i=k[r];T?D&&n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,0,0,g,_,i.image[t]):n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r+1,x,g,_,i.image[t])}}}y(o)&&o.mipmapsAutoUpdate===!0&&b(e.TEXTURE_CUBE_MAP),u.__version=l.version,o.onUpdate&&o.onUpdate(o)}t.__version=o.version}function le(t,i,o,c,l,u){let d=a.convert(o.format,o.colorSpace),f=a.convert(o.type),p=S(o.internalFormat,d,f,o.normalized,o.colorSpace),m=r.get(i),h=r.get(o);if(h.__renderTarget=i,!m.__hasExternalTextures){let t=Math.max(1,i.width>>u),r=Math.max(1,i.height>>u);l===e.TEXTURE_3D||l===e.TEXTURE_2D_ARRAY?n.texImage3D(l,u,p,t,r,i.depth,0,d,f,null):n.texImage2D(l,u,p,t,r,0,d,f,null)}n.bindFramebuffer(e.FRAMEBUFFER,t),he(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,c,l,h.__webglTexture,0,me(i)):(l===e.TEXTURE_2D||l>=e.TEXTURE_CUBE_MAP_POSITIVE_X&&l<=e.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&e.framebufferTexture2D(e.FRAMEBUFFER,c,l,h.__webglTexture,u),n.bindFramebuffer(e.FRAMEBUFFER,null)}function ue(t,n,r){if(e.bindRenderbuffer(e.RENDERBUFFER,t),n.depthBuffer){let i=n.depthTexture,a=i&&i.isDepthTexture?i.type:null,o=C(n.stencilBuffer,a),c=n.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;he(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,me(n),o,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,me(n),o,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,o,n.width,n.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,c,e.RENDERBUFFER,t)}else{let t=n.textures;for(let i=0;i<t.length;i++){let o=t[i],c=a.convert(o.format,o.colorSpace),l=a.convert(o.type),u=S(o.internalFormat,c,l,o.normalized,o.colorSpace);he(n)?s.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,me(n),u,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,me(n),u,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,u,n.width,n.height)}}e.bindRenderbuffer(e.RENDERBUFFER,null)}function de(t,i,a){let o=i.isWebGLCubeRenderTarget===!0;if(n.bindFramebuffer(e.FRAMEBUFFER,t),!(i.depthTexture&&i.depthTexture.isDepthTexture))throw Error(`THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.`);let c=r.get(i.depthTexture);c.__renderTarget=i;let l=o?i.depthTexture.image[0]:i.depthTexture.image;c.__webglTexture&&l.width===i.width&&l.height===i.height||(l.width=i.width,l.height=i.height,i.depthTexture.needsUpdate=!0),o?I(i.depthTexture,0):ee(i.depthTexture,0);let u=c.__webglTexture,d=me(i),f=o?e.TEXTURE_CUBE_MAP_POSITIVE_X+a:e.TEXTURE_2D,p=i.depthTexture.format===1027?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;if(i.depthTexture.format===1026)he(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else if(i.depthTexture.format===1027)he(i)?s.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,p,f,u,0,d):e.framebufferTexture2D(e.FRAMEBUFFER,p,f,u,0);else throw Error(`THREE.WebGLTextures: Unknown depthTexture format.`)}function fe(t){let i=r.get(t),a=t.isWebGLCubeRenderTarget===!0;if(i.__boundDepthTexture!==t.depthTexture){let e=t.depthTexture;if(i.__depthDisposeCallback&&i.__depthDisposeCallback(),e){let t=()=>{delete i.__boundDepthTexture,delete i.__depthDisposeCallback,e.removeEventListener(`dispose`,t)};e.addEventListener(`dispose`,t),i.__depthDisposeCallback=t}i.__boundDepthTexture=e}if(t.depthTexture&&!i.__autoAllocateDepthBuffer){if(a)for(let e=0;e<6;e++)de(i.__webglFramebuffer[e],t,e);else t.texture.mipmaps.length>0?de(i.__webglFramebuffer[0],t,0):de(i.__webglFramebuffer,t,0)}else if(a){i.__webglDepthbuffer=[];for(let r=0;r<6;r++)if(n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[r]),i.__webglDepthbuffer[r]===void 0)i.__webglDepthbuffer[r]=e.createRenderbuffer(),ue(i.__webglDepthbuffer[r],t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,a=i.__webglDepthbuffer[r];e.bindRenderbuffer(e.RENDERBUFFER,a),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,a)}}else if(t.texture.mipmaps.length>0?n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer[0]):n.bindFramebuffer(e.FRAMEBUFFER,i.__webglFramebuffer),i.__webglDepthbuffer===void 0)i.__webglDepthbuffer=e.createRenderbuffer(),ue(i.__webglDepthbuffer,t,!1);else{let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,r=i.__webglDepthbuffer;e.bindRenderbuffer(e.RENDERBUFFER,r),e.framebufferRenderbuffer(e.FRAMEBUFFER,n,e.RENDERBUFFER,r)}n.bindFramebuffer(e.FRAMEBUFFER,null)}let pe=[];function me(e){return Math.min(i.maxSamples,e.samples)}function he(e){let n=r.get(e);return e.samples>0&&t.has(`WEBGL_multisampled_render_to_texture`)===!0&&n.__useRenderToTexture!==!1}function ge(e,t){let n=e.colorSpace,r=e.format,i=e.type;return e.isCompressedTexture===!0||e.isVideoTexture===!0||n!==`srgb-linear`&&n!==``&&(J.getTransfer(n)===`srgb`?(r!==1023||i!==1009)&&H(`WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.`):U(`WebGLTextures: Unsupported texture color space:`,n)),t}function _e(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement?(l.width=e.naturalWidth||e.width,l.height=e.naturalHeight||e.height):typeof VideoFrame<`u`&&e instanceof VideoFrame?(l.width=e.displayWidth,l.height=e.displayHeight):(l.width=e.width,l.height=e.height),l}this.allocateTextureUnit=function(){let e=P;return e>=i.maxTextures&&H(`WebGLTextures: Trying to use `+(e+1)+` texture units while this GPU supports only `+i.maxTextures),P+=1,e},this.resetTextureUnits=function(){P=0},this.getTextureUnits=function(){return P},this.setTextureUnits=function(e){P=e},this.setTexture2D=ee,this.setTexture2DArray=function(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?se(a,t,i):(t.isExternalTexture&&(a.__webglTexture=t.sourceTexture?t.sourceTexture:null),n.bindTexture(e.TEXTURE_2D_ARRAY,a.__webglTexture,e.TEXTURE0+i))},this.setTexture3D=function(t,i){let a=r.get(t);t.isRenderTargetTexture===!1&&t.version>0&&a.__version!==t.version?se(a,t,i):n.bindTexture(e.TEXTURE_3D,a.__webglTexture,e.TEXTURE0+i)},this.setTextureCube=I,this.rebindTextures=function(t,n,i){let a=r.get(t);n!==void 0&&le(a.__webglFramebuffer,t,t.texture,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,0),i!==void 0&&fe(t)},this.setupRenderTarget=function(t){let i=t.texture,s=r.get(t),c=r.get(i);t.addEventListener(`dispose`,O),T(t);let l=t.textures,u=t.isWebGLCubeRenderTarget===!0,d=l.length>1;if(d||(c.__webglTexture===void 0&&(c.__webglTexture=e.createTexture()),c.__version=i.version,o.memory.textures++),u){s.__webglFramebuffer=[];for(let t=0;t<6;t++)if(i.mipmaps.length>0){s.__webglFramebuffer[t]=[];for(let n=0;n<i.mipmaps.length;n++)s.__webglFramebuffer[t][n]=e.createFramebuffer()}else s.__webglFramebuffer[t]=e.createFramebuffer()}else{if(i.mipmaps.length>0){s.__webglFramebuffer=[];for(let t=0;t<i.mipmaps.length;t++)s.__webglFramebuffer[t]=e.createFramebuffer()}else s.__webglFramebuffer=e.createFramebuffer();if(d)for(let t=0,n=l.length;t<n;t++){let n=r.get(l[t]);n.__webglTexture===void 0&&(n.__webglTexture=e.createTexture(),o.memory.textures++)}if(t.samples>0&&he(t)===!1){s.__webglMultisampledFramebuffer=e.createFramebuffer(),s.__webglColorRenderbuffer=[],n.bindFramebuffer(e.FRAMEBUFFER,s.__webglMultisampledFramebuffer);for(let n=0;n<l.length;n++){let r=l[n];s.__webglColorRenderbuffer[n]=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,s.__webglColorRenderbuffer[n]);let i=a.convert(r.format,r.colorSpace),o=a.convert(r.type),c=S(r.internalFormat,i,o,r.normalized,r.colorSpace,t.isXRRenderTarget===!0),u=me(t);e.renderbufferStorageMultisample(e.RENDERBUFFER,u,c,t.width,t.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+n,e.RENDERBUFFER,s.__webglColorRenderbuffer[n])}e.bindRenderbuffer(e.RENDERBUFFER,null),t.depthBuffer&&(s.__webglDepthRenderbuffer=e.createRenderbuffer(),ue(s.__webglDepthRenderbuffer,t,!0)),n.bindFramebuffer(e.FRAMEBUFFER,null)}}if(u){n.bindTexture(e.TEXTURE_CUBE_MAP,c.__webglTexture),re(e.TEXTURE_CUBE_MAP,i);for(let n=0;n<6;n++)if(i.mipmaps.length>0)for(let r=0;r<i.mipmaps.length;r++)le(s.__webglFramebuffer[n][r],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,r);else le(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+n,0);y(i)?b(e.TEXTURE_CUBE_MAP):i.mipmaps.length>0&&e.texParameteri(e.TEXTURE_CUBE_MAP,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}else if(d){for(let i=0,a=l.length;i<a;i++){let a=l[i],o=r.get(a),c=e.TEXTURE_2D;(t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(c=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(c,o.__webglTexture),re(c,a),le(s.__webglFramebuffer,t,a,e.COLOR_ATTACHMENT0+i,c,0),y(a)&&b(c)}n.unbindTexture()}else{let r=e.TEXTURE_2D;if((t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(r=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),n.bindTexture(r,c.__webglTexture),re(r,i),i.mipmaps.length>0)for(let n=0;n<i.mipmaps.length;n++)le(s.__webglFramebuffer[n],t,i,e.COLOR_ATTACHMENT0,r,n);else le(s.__webglFramebuffer,t,i,e.COLOR_ATTACHMENT0,r,0);y(i)?b(r):i.mipmaps.length>0&&e.texParameteri(r,e.TEXTURE_MAX_LEVEL,i.mipmaps.length-1),n.unbindTexture()}t.depthBuffer&&fe(t)},this.updateRenderTargetMipmap=function(e){let t=e.textures;for(let i=0,a=t.length;i<a;i++){let a=t[i];if(y(a)&&a.mipmapsAutoUpdate===!0){let t=x(e),i=r.get(a).__webglTexture;n.bindTexture(t,i),b(t),n.unbindTexture()}}},this.updateMultisampleRenderTarget=function(t){if(t.samples>0){if(he(t)===!1){let i=t.textures,a=t.width,o=t.height,s=e.COLOR_BUFFER_BIT,l=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,u=r.get(t),d=i.length>1;if(d)for(let t=0;t<i.length;t++)n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,null),n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,null,0);n.bindFramebuffer(e.READ_FRAMEBUFFER,u.__webglMultisampledFramebuffer),t.texture.mipmaps.length>0?n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer[0]):n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglFramebuffer);for(let n=0;n<i.length;n++){if(t.resolveDepthBuffer&&(t.depthBuffer&&(s|=e.DEPTH_BUFFER_BIT),t.stencilBuffer&&t.resolveStencilBuffer&&(s|=e.STENCIL_BUFFER_BIT)),d){e.framebufferRenderbuffer(e.READ_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,u.__webglColorRenderbuffer[n]);let t=r.get(i[n]).__webglTexture;e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0)}e.blitFramebuffer(0,0,a,o,0,0,a,o,s,e.NEAREST),c===!0&&(pe.length=0,pe.push(e.COLOR_ATTACHMENT0+n),t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&pe.push(l),e.invalidateFramebuffer(e.READ_FRAMEBUFFER,pe))}if(n.bindFramebuffer(e.READ_FRAMEBUFFER,null),n.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),d)for(let t=0;t<i.length;t++){n.bindFramebuffer(e.FRAMEBUFFER,u.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,u.__webglColorRenderbuffer[t]);let a=r.get(i[t]).__webglTexture;n.bindFramebuffer(e.FRAMEBUFFER,u.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,a,0)}n.bindFramebuffer(e.DRAW_FRAMEBUFFER,u.__webglMultisampledFramebuffer)}else if(t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&c){let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;e.invalidateFramebuffer(e.DRAW_FRAMEBUFFER,[n])}}},this.setupDepthRenderbuffer=fe,this.setupFrameBufferTexture=le,this.useMultisampledRTT=he,this.dispose=function(){for(let e of m){let t=e.deref();t!==void 0&&(t.isRenderTarget===!0?A(t):k(t))}m.clear(),d.clear()}}function h6(e,t){return{convert:function(n,r=``){let i,a=J.getTransfer(r);if(n===1009)return e.UNSIGNED_BYTE;if(n===1017)return e.UNSIGNED_SHORT_4_4_4_4;if(n===1018)return e.UNSIGNED_SHORT_5_5_5_1;if(n===35902)return e.UNSIGNED_INT_5_9_9_9_REV;if(n===35899)return e.UNSIGNED_INT_10F_11F_11F_REV;if(n===1010)return e.BYTE;if(n===1011)return e.SHORT;if(n===1012)return e.UNSIGNED_SHORT;if(n===1013)return e.INT;if(n===1014)return e.UNSIGNED_INT;if(n===1015)return e.FLOAT;if(n===1016)return e.HALF_FLOAT;if(n===1021)return e.ALPHA;if(n===1022)return e.RGB;if(n===1023)return e.RGBA;if(n===1026)return e.DEPTH_COMPONENT;if(n===1027)return e.DEPTH_STENCIL;if(n===1028)return e.RED;if(n===1029)return e.RED_INTEGER;if(n===1030)return e.RG;if(n===1031)return e.RG_INTEGER;if(n===1033)return e.RGBA_INTEGER;if(n===33776||n===33777||n===33778||n===33779){if(a===`srgb`){if((i=t.get(`WEBGL_compressed_texture_s3tc_srgb`))!==null){if(n===33776)return i.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null}else if((i=t.get(`WEBGL_compressed_texture_s3tc`))!==null){if(n===33776)return i.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null}if(n===35840||n===35841||n===35842||n===35843){if((i=t.get(`WEBGL_compressed_texture_pvrtc`))!==null){if(n===35840)return i.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===35841)return i.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===35842)return i.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===35843)return i.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null}if(n===36196||n===37492||n===37496||n===37488||n===37489||n===37490||n===37491){if((i=t.get(`WEBGL_compressed_texture_etc`))!==null){if(n===36196||n===37492)return a===`srgb`?i.COMPRESSED_SRGB8_ETC2:i.COMPRESSED_RGB8_ETC2;if(n===37496)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:i.COMPRESSED_RGBA8_ETC2_EAC;if(n===37488)return i.COMPRESSED_R11_EAC;if(n===37489)return i.COMPRESSED_SIGNED_R11_EAC;if(n===37490)return i.COMPRESSED_RG11_EAC;if(n===37491)return i.COMPRESSED_SIGNED_RG11_EAC}else return null}if(n===37808||n===37809||n===37810||n===37811||n===37812||n===37813||n===37814||n===37815||n===37816||n===37817||n===37818||n===37819||n===37820||n===37821){if((i=t.get(`WEBGL_compressed_texture_astc`))!==null){if(n===37808)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:i.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===37809)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:i.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===37810)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:i.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===37811)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:i.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===37812)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:i.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===37813)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:i.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===37814)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:i.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===37815)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:i.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===37816)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:i.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===37817)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:i.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===37818)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:i.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===37819)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:i.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===37820)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:i.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===37821)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:i.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null}if(n===36492||n===36494||n===36495){if((i=t.get(`EXT_texture_compression_bptc`))!==null){if(n===36492)return a===`srgb`?i.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:i.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===36494)return i.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===36495)return i.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null}if(n===36283||n===36284||n===36285||n===36286){if((i=t.get(`EXT_texture_compression_rgtc`))!==null){if(n===36283)return i.COMPRESSED_RED_RGTC1_EXT;if(n===36284)return i.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===36285)return i.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===36286)return i.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null}return n===1020?e.UNSIGNED_INT_24_8:e[n]===void 0?null:e[n]}}}var g6=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,_6=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,v6=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new x_(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new a1({vertexShader:g6,fragmentShader:_6,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new gg(new C_(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},y6=class extends ld{constructor(e,t){super();let n=this,r=null,i=1,a=null,o=`local-floor`,s=1,c=null,l=null,u=null,d=null,f=null,p=null,m=typeof XRWebGLBinding<`u`,h=new v6,g={},_=t.getContextAttributes(),v=null,y=null,b=[],x=[],S=new G,C=null,w=null,T=new l0;T.viewport=new uf;let E=new l0;E.viewport=new uf;let D=[T,E],O=new m0,k=null,A=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(e){let t=b[e];return t===void 0&&(t=new vp,b[e]=t),t.getTargetRaySpace()},this.getControllerGrip=function(e){let t=b[e];return t===void 0&&(t=new vp,b[e]=t),t.getGripSpace()},this.getHand=function(e){let t=b[e];return t===void 0&&(t=new vp,b[e]=t),t.getHandSpace()};function j(e){let t=x.indexOf(e.inputSource);if(t===-1)return;let n=b[t];n!==void 0&&(n.update(e.inputSource,e.frame,c||a),n.dispatchEvent({type:e.type,data:e.inputSource}))}function M(){r.removeEventListener(`select`,j),r.removeEventListener(`selectstart`,j),r.removeEventListener(`selectend`,j),r.removeEventListener(`squeeze`,j),r.removeEventListener(`squeezestart`,j),r.removeEventListener(`squeezeend`,j),r.removeEventListener(`end`,M),r.removeEventListener(`inputsourceschange`,N);for(let e=0;e<b.length;e++){let t=x[e];t!==null&&(x[e]=null,b[e].disconnect(t))}k=null,A=null,h.reset();for(let e in g)delete g[e];if(e.setRenderTarget(v),f=null,d=null,u=null,r=null,y=null,I.stop(),n.isPresenting=!1,e.setPixelRatio(C),e.setSize(S.width,S.height,!1),w!==null){let e=w.camera;e.fov=w.fov,e.zoom=w.zoom,e.updateProjectionMatrix(),w=null}n.dispatchEvent({type:`sessionend`})}this.setFramebufferScaleFactor=function(e){i=e,n.isPresenting===!0&&H(`WebXRManager: Cannot change framebuffer scale while presenting.`)},this.setReferenceSpaceType=function(e){o=e,n.isPresenting===!0&&H(`WebXRManager: Cannot change reference space type while presenting.`)},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(e){c=e},this.getBaseLayer=function(){return d===null?f:d},this.getBinding=function(){return u===null&&m&&(u=new XRWebGLBinding(r,t)),u},this.getFrame=function(){return p},this.getSession=function(){return r},this.setSession=async function(l){if((r=l)!==null){if(v=e.getRenderTarget(),r.addEventListener(`select`,j),r.addEventListener(`selectstart`,j),r.addEventListener(`selectend`,j),r.addEventListener(`squeeze`,j),r.addEventListener(`squeezestart`,j),r.addEventListener(`squeezeend`,j),r.addEventListener(`end`,M),r.addEventListener(`inputsourceschange`,N),_.xrCompatible!==!0&&await t.makeXRCompatible(),C=e.getPixelRatio(),e.getSize(S),m&&`createProjectionLayer`in XRWebGLBinding.prototype){let n=null,a=null,o=null;_.depth&&(o=_.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,n=_.stencil?Cc:Sc,a=_.stencil?gc:dc);let s={colorFormat:t.RGBA8,depthFormat:o,scaleFactor:i};u=this.getBinding(),d=u.createProjectionLayer(s),r.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),y=new ff(d.textureWidth,d.textureHeight,{format:xc,type:oc,depthTexture:new y_(d.textureWidth,d.textureHeight,a,void 0,void 0,void 0,void 0,void 0,void 0,n),stencilBuffer:_.stencil,colorSpace:e.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let n={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:i};f=new XRWebGLLayer(r,t,n),r.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),y=new ff(f.framebufferWidth,f.framebufferHeight,{format:xc,type:oc,colorSpace:e.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(s),c=null,a=await r.requestReferenceSpace(o),I.setContext(r),I.start(),n.isPresenting=!0,n.dispatchEvent({type:`sessionstart`})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return h.getDepthTexture()};function N(e){for(let t=0;t<e.removed.length;t++){let n=e.removed[t],r=x.indexOf(n);r>=0&&(x[r]=null,b[r].disconnect(n))}for(let t=0;t<e.added.length;t++){let n=e.added[t],r=x.indexOf(n);if(r===-1){for(let e=0;e<b.length;e++)if(e>=x.length){x.push(n),r=e;break}else if(x[e]===null){x[e]=n,r=e;break}if(r===-1)break}let i=b[r];i&&i.connect(n)}}function P(e,t){t===null?e.matrixWorld.copy(e.matrix):e.matrixWorld.multiplyMatrices(t.matrixWorld,e.matrix),e.matrixWorldInverse.copy(e.matrixWorld).invert()}this.updateCamera=function(e){if(r===null)return;let t=e.near,n=e.far;h.texture!==null&&(h.depthNear>0&&(t=h.depthNear),h.depthFar>0&&(n=h.depthFar)),O.near=E.near=T.near=t,O.far=E.far=T.far=n,(k!==O.near||A!==O.far)&&(r.updateRenderState({depthNear:O.near,depthFar:O.far}),k=O.near,A=O.far),O.layers.mask=e.layers.mask|6,T.layers.mask=O.layers.mask&-5,E.layers.mask=O.layers.mask&-3;let i=e.parent,a=O.cameras;P(O,i);for(let e=0;e<a.length;e++)P(a[e],i);O.projectionMatrix.copy(T.projectionMatrix),O.projectionMatrixInverse.copy(T.projectionMatrixInverse),w===null&&e.isPerspectiveCamera&&(w={camera:e,fov:e.fov,zoom:e.zoom}),F(e,O,i)};function F(e,t,n){n===null?e.matrix.copy(t.matrixWorld):(e.matrix.copy(n.matrixWorld),e.matrix.invert(),e.matrix.multiply(t.matrixWorld)),e.matrix.decompose(e.position,e.quaternion,e.scale),e.updateMatrixWorld(!0),e.projectionMatrix.copy(t.projectionMatrix),e.projectionMatrixInverse.copy(t.projectionMatrixInverse),e.isPerspectiveCamera&&(e.fov=fd*2*Math.atan(1/e.projectionMatrix.elements[5]),e.zoom=1)}this.getCamera=function(){return O},this.getFoveation=function(){if(d!==null||f!==null)return s},this.setFoveation=function(e){s=e,d!==null&&(d.fixedFoveation=e),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=e)},this.hasDepthSensing=function(){return h.texture!==null},this.getDepthSensingMesh=function(){return h.getMesh(O)},this.getCameraTexture=function(e){return g[e]};let ee=null,I=new E0;I.setAnimationLoop(function(t,i){if(l=i.getViewerPose(c||a),p=i,l!==null){let t=l.views;f!==null&&(e.setRenderTargetFramebuffer(y,f.framebuffer),e.setRenderTarget(y));let i=!1;t.length!==O.cameras.length&&(O.cameras.length=0,i=!0);for(let n=0;n<t.length;n++){let r=t[n],a=null;if(f!==null)a=f.getViewport(r);else{let t=u.getViewSubImage(d,r);a=t.viewport,n===0&&(e.setRenderTargetTextures(y,t.colorTexture,t.depthStencilTexture),e.setRenderTarget(y))}let o=D[n];o===void 0&&(o=new l0,o.layers.enable(n),o.viewport=new uf,D[n]=o),o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.projectionMatrix.fromArray(r.projectionMatrix),o.projectionMatrixInverse.copy(o.projectionMatrix).invert(),o.viewport.set(a.x,a.y,a.width,a.height),n===0&&(O.matrix.copy(o.matrix),O.matrix.decompose(O.position,O.quaternion,O.scale)),i===!0&&O.cameras.push(o)}let a=r.enabledFeatures;if(a&&a.includes(`depth-sensing`)&&r.depthUsage==`gpu-optimized`&&m){u=n.getBinding();let e=u.getDepthInformation(t[0]);e&&e.isValid&&e.texture&&h.init(e,r.renderState)}if(a&&a.includes(`camera-access`)&&m){e.state.unbindTexture(),u=n.getBinding();for(let e=0;e<t.length;e++){let n=t[e].camera;if(n){let e=g[n];e||(e=new x_,g[n]=e);let t=u.getCameraImage(n);e.sourceTexture=t}}}}for(let e=0;e<b.length;e++){let t=x[e],n=b[e];t!==null&&n!==void 0&&n.update(t,i,c||a)}ee&&ee(t,i),i.detectedPlanes&&n.dispatchEvent({type:`planesdetected`,data:i}),p=null}),this.setAnimationLoop=function(e){ee=e},this.dispose=function(){}}},b6=new hf,x6=new q;x6.set(-1,0,0,0,1,0,0,0,1);function S6(e,t){function n(e,t){e.matrixAutoUpdate===!0&&e.updateMatrix(),t.value.copy(e.matrix)}function r(e,r){e.opacity.value=r.opacity,r.color&&e.diffuse.value.copy(r.color),r.emissive&&e.emissive.value.copy(r.emissive).multiplyScalar(r.emissiveIntensity),r.map&&(e.map.value=r.map,n(r.map,e.mapTransform)),r.alphaMap&&(e.alphaMap.value=r.alphaMap,n(r.alphaMap,e.alphaMapTransform)),r.bumpMap&&(e.bumpMap.value=r.bumpMap,n(r.bumpMap,e.bumpMapTransform),e.bumpScale.value=r.bumpScale,r.side===1&&(e.bumpScale.value*=-1)),r.normalMap&&(e.normalMap.value=r.normalMap,n(r.normalMap,e.normalMapTransform),e.normalScale.value.copy(r.normalScale),r.side===1&&e.normalScale.value.negate()),r.displacementMap&&(e.displacementMap.value=r.displacementMap,n(r.displacementMap,e.displacementMapTransform),e.displacementScale.value=r.displacementScale,e.displacementBias.value=r.displacementBias),r.emissiveMap&&(e.emissiveMap.value=r.emissiveMap,n(r.emissiveMap,e.emissiveMapTransform)),r.specularMap&&(e.specularMap.value=r.specularMap,n(r.specularMap,e.specularMapTransform)),r.alphaTest>0&&(e.alphaTest.value=r.alphaTest);let i=t.get(r),a=i.envMap,o=i.envMapRotation;a&&(e.envMap.value=a,e.envMapRotation.value.setFromMatrix4(b6.makeRotationFromEuler(o)).transpose(),a.isCubeTexture&&a.isRenderTargetTexture===!1&&e.envMapRotation.value.premultiply(x6),e.reflectivity.value=r.reflectivity,e.ior.value=r.ior,e.refractionRatio.value=r.refractionRatio),r.lightMap&&(e.lightMap.value=r.lightMap,e.lightMapIntensity.value=r.lightMapIntensity,n(r.lightMap,e.lightMapTransform)),r.aoMap&&(e.aoMap.value=r.aoMap,e.aoMapIntensity.value=r.aoMapIntensity,n(r.aoMap,e.aoMapTransform))}function i(e,t,r,i){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.size.value=t.size*r,e.scale.value=i*.5,t.map&&(e.map.value=t.map,n(t.map,e.uvTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function a(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.rotation.value=t.rotation,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function o(e,t){e.metalness.value=t.metalness,t.metalnessMap&&(e.metalnessMap.value=t.metalnessMap,n(t.metalnessMap,e.metalnessMapTransform)),e.roughness.value=t.roughness,t.roughnessMap&&(e.roughnessMap.value=t.roughnessMap,n(t.roughnessMap,e.roughnessMapTransform)),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)}function s(e,t,r){e.ior.value=t.ior,t.diffuseRoughness>0&&(e.diffuseRoughness.value=t.diffuseRoughness,t.diffuseRoughnessMap&&(e.diffuseRoughnessMap.value=t.diffuseRoughnessMap,n(t.diffuseRoughnessMap,e.diffuseRoughnessMapTransform))),t.sheen>0&&(e.sheenColor.value.copy(t.sheenColor).multiplyScalar(t.sheen),e.sheenRoughness.value=t.sheenRoughness,t.sheenColorMap&&(e.sheenColorMap.value=t.sheenColorMap,n(t.sheenColorMap,e.sheenColorMapTransform)),t.sheenRoughnessMap&&(e.sheenRoughnessMap.value=t.sheenRoughnessMap,n(t.sheenRoughnessMap,e.sheenRoughnessMapTransform))),t.clearcoat>0&&(e.clearcoat.value=t.clearcoat,e.clearcoatRoughness.value=t.clearcoatRoughness,t.clearcoatMap&&(e.clearcoatMap.value=t.clearcoatMap,n(t.clearcoatMap,e.clearcoatMapTransform)),t.clearcoatRoughnessMap&&(e.clearcoatRoughnessMap.value=t.clearcoatRoughnessMap,n(t.clearcoatRoughnessMap,e.clearcoatRoughnessMapTransform)),t.clearcoatNormalMap&&(e.clearcoatNormalMap.value=t.clearcoatNormalMap,n(t.clearcoatNormalMap,e.clearcoatNormalMapTransform),e.clearcoatNormalScale.value.copy(t.clearcoatNormalScale),t.side===1&&e.clearcoatNormalScale.value.negate())),t.dispersion>0&&(e.dispersion.value=t.dispersion),t.retroreflectivity>0&&(e.retroreflectivity.value=t.retroreflectivity),t.iridescence>0&&(e.iridescence.value=t.iridescence,e.iridescenceIOR.value=t.iridescenceIOR,e.iridescenceThicknessMinimum.value=t.iridescenceThicknessMinimum,e.iridescenceThicknessMaximum.value=t.iridescenceThicknessMaximum,t.iridescenceMap&&(e.iridescenceMap.value=t.iridescenceMap,n(t.iridescenceMap,e.iridescenceMapTransform)),t.iridescenceThicknessMap&&(e.iridescenceThicknessMap.value=t.iridescenceThicknessMap,n(t.iridescenceThicknessMap,e.iridescenceThicknessMapTransform))),t.transmission>0&&(e.transmission.value=t.transmission,e.transmissionSamplerMap.value=r.texture,e.transmissionSamplerSize.value.set(r.width,r.height),t.transmissionMap&&(e.transmissionMap.value=t.transmissionMap,n(t.transmissionMap,e.transmissionMapTransform)),e.thickness.value=t.thickness,t.thicknessMap&&(e.thicknessMap.value=t.thicknessMap,n(t.thicknessMap,e.thicknessMapTransform)),e.attenuationDistance.value=t.attenuationDistance,e.attenuationColor.value.copy(t.attenuationColor)),t.anisotropy>0&&(e.anisotropyVector.value.set(t.anisotropy*Math.cos(t.anisotropyRotation),t.anisotropy*Math.sin(t.anisotropyRotation)),t.anisotropyMap&&(e.anisotropyMap.value=t.anisotropyMap,n(t.anisotropyMap,e.anisotropyMapTransform))),e.specularIntensity.value=t.specularIntensity,e.specularColor.value.copy(t.specularColor),t.specularColorMap&&(e.specularColorMap.value=t.specularColorMap,n(t.specularColorMap,e.specularColorMapTransform)),t.specularIntensityMap&&(e.specularIntensityMap.value=t.specularIntensityMap,n(t.specularIntensityMap,e.specularIntensityMapTransform))}return{refreshFogUniforms:function(t,n){n.color.getRGB(t.fogColor.value,t1(e)),n.isFog?(t.fogNear.value=n.near,t.fogFar.value=n.far):n.isFogExp2&&(t.fogDensity.value=n.density)},refreshMaterialUniforms:function(e,c,l,u,d){c.isNodeMaterial?c.uniformsNeedUpdate=!1:c.isMeshBasicMaterial?r(e,c):c.isMeshLambertMaterial?(r(e,c),c.envMap&&(e.envMapIntensity.value=c.envMapIntensity)):c.isMeshToonMaterial?(r(e,c),function(e,t){t.gradientMap&&(e.gradientMap.value=t.gradientMap)}(e,c)):c.isMeshPhongMaterial?(r(e,c),function(e,t){e.specular.value.copy(t.specular),e.shininess.value=Math.max(t.shininess,1e-4)}(e,c),c.envMap&&(e.envMapIntensity.value=c.envMapIntensity)):c.isMeshStandardMaterial?(r(e,c),o(e,c),c.isMeshPhysicalMaterial&&s(e,c,d)):c.isMeshMatcapMaterial?(r(e,c),function(e,t){t.matcap&&(e.matcap.value=t.matcap)}(e,c)):c.isMeshDepthMaterial?r(e,c):c.isMeshDistanceMaterial?(r(e,c),function(e,n){let r=t.get(n).light;e.referencePosition.value.setFromMatrixPosition(r.matrixWorld),e.nearDistance.value=r.shadow.camera.near,e.farDistance.value=r.shadow.camera.far}(e,c)):c.isMeshNormalMaterial?r(e,c):c.isLineBasicMaterial?(function(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform))}(e,c),c.isLineDashedMaterial&&function(e,t){e.dashSize.value=t.dashSize,e.totalSize.value=t.dashSize+t.gapSize,e.scale.value=t.scale}(e,c)):c.isPointsMaterial?i(e,c,l,u):c.isSpriteMaterial?a(e,c):c.isShadowMaterial?(e.color.value.copy(c.color),e.opacity.value=c.opacity):c.isShaderMaterial&&(c.uniformsNeedUpdate=!1)}}}function C6(e,t,n,r){let i={},a={};function o(t){let n=i[t.id],r=t.uniforms,a=t.__cache;e.bindBuffer(e.UNIFORM_BUFFER,n);for(let e=0,t=r.length;e<t;e++){let t=r[e];if(Array.isArray(t))for(let n=0,r=t.length;n<r;n++)s(t[n],e,n,a);else s(t,e,0,a)}e.bindBuffer(e.UNIFORM_BUFFER,null)}function s(t,n,r,i){if(l(t,n,r,i)===!0){let n=t.__offset,r=t.value;if(Array.isArray(r)){let e=0;for(let n=0;n<r.length;n++){let i=r[n],a=f(i,!0);c(i,t.__data,e),e+=a.storage/Float32Array.BYTES_PER_ELEMENT}}else c(r,t.__data,0);e.bufferSubData(e.UNIFORM_BUFFER,n,t.__data)}}function c(e,t,n){typeof e==`number`||typeof e==`boolean`?t[n]=e:e.isMatrix3?(t[n]=e.elements[0],t[n+1]=e.elements[1],t[n+2]=e.elements[2],t[n+3]=0,t[n+4]=e.elements[3],t[n+5]=e.elements[4],t[n+6]=e.elements[5],t[n+7]=0,t[n+8]=e.elements[6],t[n+9]=e.elements[7],t[n+10]=e.elements[8],t[n+11]=0):ArrayBuffer.isView(e)?t.set(e.subarray(0,t.length-n),n):e.toArray(t,n)}function l(e,t,n,r){let i=e.value,a=t+`_`+n;if(Array.isArray(i)){r[a]===void 0&&(r[a]=[]);let e=r[a],t=!1;for(let n=0;n<i.length;n++)u(i[n],e,n)===!0&&(t=!0);return t}return u(i,r,a)}function u(e,t,n){if(t[n]===void 0)return t[n]=typeof e==`number`||typeof e==`boolean`?e:ArrayBuffer.isView(e)?e.slice():e.clone(),!0;{let r=t[n];if(typeof e==`number`||typeof e==`boolean`){if(r!==e)return t[n]=e,!0}else if(ArrayBuffer.isView(e))return!0;else if(r.equals(e)===!1)return r.copy(e),!0}return!1}function d(e){let t=e.uniforms,n=0;for(let e=0,r=t.length;e<r;e++){let r=Array.isArray(t[e])?t[e]:[t[e]];for(let i=0,a=r.length;i<a;i++){let a=r[i],o=Array.isArray(a.value)?a.value:[a.value],s=Array.isArray(t[e])||Array.isArray(a.value),c=n;for(let e=0,t=o.length;e<t;e++){let t=f(o[e],s),r=n%16,i=r%t.boundary,a=r+i;n+=i,a!==0&&16-a<t.storage&&(n+=16-a),e===0&&(c=n),n+=t.storage}a.__data=new(a.type===`int`?Int32Array:a.type===`uint`?Uint32Array:Float32Array)((n-c)/Float32Array.BYTES_PER_ELEMENT),a.__offset=c}}let r=n%16;return r>0&&(n+=16-r),e.__size=n,e.__cache={},this}function f(e,t){let n={boundary:0,storage:0};return typeof e==`number`||typeof e==`boolean`?(n.boundary=4,n.storage=4):e.isVector2?(n.boundary=8,n.storage=8):e.isVector3||e.isColor?(n.boundary=16,n.storage=12):e.isVector4?(n.boundary=16,n.storage=16):e.isMatrix3?(n.boundary=16,n.storage=48):e.isMatrix4?(n.boundary=16,n.storage=64):e.isTexture?H(`WebGLRenderer: Texture samplers can not be part of an uniforms group.`):ArrayBuffer.isView(e)?(n.boundary=16,n.storage=e.byteLength):H(`WebGLRenderer: Unsupported uniform value type.`,e),t===!0&&(n.boundary=16,n.storage=Math.ceil(n.storage/16)*16),n}function p(t){let n=t.target;n.removeEventListener(`dispose`,p),e.deleteBuffer(i[n.id]),delete i[n.id],delete a[n.id]}return{bind:function(e,t){let n=t.program;r.uniformBlockBinding(e,n,i[e.id])},update:function(n,s){let c=i[n.id];c===void 0&&(d(n),c=function(t){let n=e.createBuffer(),r=t.__size,i=t.usage;return e.bindBuffer(e.UNIFORM_BUFFER,n),e.bufferData(e.UNIFORM_BUFFER,r,i),e.bindBuffer(e.UNIFORM_BUFFER,null),n}(n),i[n.id]=c,n.addEventListener(`dispose`,p));let l=s.program;r.updateUBOMapping(n,l);let u=t.render.frame;a[n.id]!==u&&(o(n),a[n.id]=u)},dispose:function(){for(let t in i)e.deleteBuffer(i[t]);i={},a={}}}}var w6=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),T6=null;function E6(){return T6===null&&(T6=new yg(w6,16,16,Ec,pc),T6.name=`DFG_LUT`,T6.minFilter=rc,T6.magFilter=rc,T6.wrapS=Ts,T6.wrapT=Ts,T6.generateMipmaps=!1,T6.needsUpdate=!0),T6}var eb=class{constructor(e={}){let{canvas:t=nd(),context:n=null,depth:r=!0,stencil:i=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:s=!0,preserveDrawingBuffer:c=!1,powerPreference:l=`default`,failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=oc}=e;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<`u`&&n instanceof WebGLRenderingContext)throw Error(`THREE.WebGLRenderer: WebGL 1 is not supported since r163.`);p=n.getContextAttributes().alpha}else p=a;let m=f,h=new Set([tl,el,Tc]),g=new Set([oc,dc,lc,gc,mc,hc]),_=new Uint32Array(4),v=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[]},b=null,x=null,S=[],C=[],w=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=0,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let T=this,E=!1,D=null,O=null,k=null,A=null;this._outputColorSpace=yu;let j=0,M=0,N=null,P=-1,F=null,ee=new uf,I=new uf,L=null,te=new Cp(0),ne=0,re=t.width,ie=t.height,ae=1,oe=null,se=null,ce=new uf(0,0,re,ie),le=new uf(0,0,re,ie),ue=!1,de=new Cg,fe=new Tg,pe=!1,me=!1,he=new hf,ge=new K,_e=new uf,ve={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},ye=!1;function be(){return N===null?ae:1}let R=n;function xe(e,n){return t.getContext(e,n)}let Se,Ce,z,we,B,V,Te,Ee,et,tt,nt,rt,it,at,ot,st,ct,lt,ut,dt,ft,pt,mt;try{let e={alpha:!0,depth:r,stencil:i,antialias:o,premultipliedAlpha:s,preserveDrawingBuffer:c,powerPreference:l,failIfMajorPerformanceCaveat:u};if(`setAttribute`in t&&t.setAttribute(`data-engine`,`three.js r187`),t.addEventListener(`webglcontextlost`,_t,!1),t.addEventListener(`webglcontextrestored`,vt,!1),t.addEventListener(`webglcontextcreationerror`,yt,!1),R===null){let t=`webgl2`;if((R=xe(t,e))===null)throw xe(t)?Error(`THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.`):Error(`THREE.WebGLRenderer: Error creating WebGL context.`)}ht()}catch(e){throw t.removeEventListener(`webglcontextlost`,_t,!1),t.removeEventListener(`webglcontextrestored`,vt,!1),t.removeEventListener(`webglcontextcreationerror`,yt,!1),U(`WebGLRenderer: `+e.message),e}function ht(){Se=new ty(R),Se.init(),ft=new h6(R,Se),Ce=new cv(R,Se,e,ft),z=new p6(R,Se),Ce.reversedDepthBuffer&&d&&z.buffers.depth.setReversed(!0),O=R.createFramebuffer(),k=R.createFramebuffer(),A=R.createFramebuffer(),we=new iy(R),B=new b3,V=new m6(R,Se,z,B,Ce,ft,we),Te=new ey(T),Ee=new ev(R),pt=new ov(R,Ee),et=new ny(R,Ee,we,pt),tt=new oy(R,et,Ee,pt,we),lt=new ay(R,Ce,V),ot=new lv(B),nt=new y3(T,Te,Se,Ce,pt,ot),rt=new S6(T,B),it=new w3,at=new i6(Se),ct=new av(T,Te,z,tt,p,s),st=new f6(T,tt,Ce),mt=new C6(R,we,Ce,z),ut=new sv(R,Se,we),dt=new ry(R,Se,we),we.programs=nt.programs,T.capabilities=Ce,T.extensions=Se,T.properties=B,T.renderLists=it,T.shadowMap=st,T.state=z,T.info=we}m!==1009&&(w=new cy(m,t.width,t.height,o,r,i));let gt=new y6(T,R);this.xr=gt,this.getContext=function(){return R},this.getContextAttributes=function(){return R.getContextAttributes()},this.forceContextLoss=function(){let e=Se.get(`WEBGL_lose_context`);e&&e.loseContext()},this.forceContextRestore=function(){let e=Se.get(`WEBGL_lose_context`);e&&e.restoreContext()},this.getPixelRatio=function(){return ae},this.setPixelRatio=function(e){e!==void 0&&(ae=e,this.setSize(re,ie,!1))},this.getSize=function(e){return e.set(re,ie)},this.setSize=function(e,n,r=!0){gt.isPresenting?H(`WebGLRenderer: Can't change size while VR device is presenting.`):(re=e,ie=n,t.width=Math.floor(e*ae),t.height=Math.floor(n*ae),r===!0&&(t.style.width=e+`px`,t.style.height=n+`px`),w!==null&&w.setSize(t.width,t.height),this.setViewport(0,0,e,n))},this.getDrawingBufferSize=function(e){return e.set(re*ae,ie*ae).floor()},this.setDrawingBufferSize=function(e,n,r){re=e,ie=n,ae=r,t.width=Math.floor(e*r),t.height=Math.floor(n*r),this.setViewport(0,0,e,n)},this.setEffects=function(e){if(m===1009)U(`WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.`);else{if(e){for(let t=0;t<e.length;t++)if(e[t].isOutputPass===!0){H(`WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.`);break}}w.setEffects(e||[])}},this.getCurrentViewport=function(e){return e.copy(ee)},this.getViewport=function(e){return e.copy(ce)},this.setViewport=function(e,t,n,r){e.isVector4?ce.set(e.x,e.y,e.z,e.w):ce.set(e,t,n,r),z.viewport(ee.copy(ce).multiplyScalar(be()).round())},this.getScissor=function(e){return e.copy(le)},this.setScissor=function(e,t,n,r){e.isVector4?le.set(e.x,e.y,e.z,e.w):le.set(e,t,n,r),z.scissor(I.copy(le).multiplyScalar(be()).round())},this.getScissorTest=function(){return ue},this.setScissorTest=function(e){z.setScissorTest(ue=e)},this.setOpaqueSort=function(e){oe=e},this.setTransparentSort=function(e){se=e},this.getClearColor=function(e){return e.copy(ct.getClearColor())},this.setClearColor=function(){ct.setClearColor(...arguments)},this.getClearAlpha=function(){return ct.getClearAlpha()},this.setClearAlpha=function(){ct.setClearAlpha(...arguments)},this.clear=function(e=!0,t=!0,n=!0){let r=0;if(e){let e=!1;if(N!==null){let t=N.texture.format;e=h.has(t)}if(e){let e=N.texture.type,t=g.has(e),n=ct.getClearColor(),r=ct.getClearAlpha(),i=n.r,a=n.g,o=n.b;t?(_[0]=i,_[1]=a,_[2]=o,_[3]=r,R.clearBufferuiv(R.COLOR,0,_)):(v[0]=i,v[1]=a,v[2]=o,v[3]=r,R.clearBufferiv(R.COLOR,0,v))}else r|=R.COLOR_BUFFER_BIT}t&&(r|=R.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),n&&(r|=R.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(0xffffffff)),r!==0&&R.clear(r)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(e){e.setRenderer(this),D=e},this.dispose=function(){t.removeEventListener(`webglcontextlost`,_t,!1),t.removeEventListener(`webglcontextrestored`,vt,!1),t.removeEventListener(`webglcontextcreationerror`,yt,!1),ct.dispose(),it.dispose(),at.dispose(),V.dispose(),B.dispose(),Te.dispose(),tt.dispose(),et.dispose(),pt.dispose(),mt.dispose(),nt.dispose(),gt.dispose(),gt.removeEventListener(`sessionstart`,Ct),gt.removeEventListener(`sessionend`,wt),Tt.stop()};function _t(e){e.preventDefault(),id(`WebGLRenderer: Context Lost.`),E=!0}function vt(){id(`WebGLRenderer: Context Restored.`),E=!1;let e=we.autoReset,t=st.enabled,n=st.autoUpdate,r=st.needsUpdate,i=st.type;ht(),we.autoReset=e,st.enabled=t,st.autoUpdate=n,st.needsUpdate=r,st.type=i}function yt(e){U(`WebGLRenderer: A WebGL context could not be created. Reason: `,e.statusMessage)}function bt(e){let t=e.target;t.removeEventListener(`dispose`,bt),function(e){(function(e){let t=B.get(e).programs;t!==void 0&&(t.forEach(function(e){nt.releaseProgram(e)}),e.isShaderMaterial&&nt.releaseShaderCache(e))})(e),B.remove(e)}(t)}this.renderBufferDirect=function(e,t,n,r,i,a){t===null&&(t=ve);let o=i.isMesh&&i.matrixWorld.determinantAffine()<0,s=un(e,t,n,r,i);z.setMaterial(r,o);let c=n.index,l=1;if(r.wireframe===!0){if((c=et.getWireframeAttribute(n))===void 0)return;l=2}let u=n.drawRange,d=n.attributes.position,f=u.start*l,p=(u.start+u.count)*l;a!==null&&(f=Math.max(f,a.start*l),p=Math.min(p,(a.start+a.count)*l)),c===null?d!=null&&(f=Math.max(f,0),p=Math.min(p,d.count)):(f=Math.max(f,0),p=Math.min(p,c.count));let m=p-f;if(m<0||m===1/0)return;pt.setup(i,r,s,n,c);let h,g=ut;if(c!==null&&(h=Ee.get(c),(g=dt).setIndex(h)),i.isMesh)r.wireframe===!0?(z.setLineWidth(r.wireframeLinewidth*be()),g.setMode(R.LINES)):g.setMode(R.TRIANGLES);else if(i.isLine){let e=r.linewidth;e===void 0&&(e=1),z.setLineWidth(e*be()),i.isLineSegments?g.setMode(R.LINES):i.isLineLoop?g.setMode(R.LINE_LOOP):g.setMode(R.LINE_STRIP)}else i.isPoints?g.setMode(R.POINTS):i.isSprite&&g.setMode(R.TRIANGLES);if(i.isBatchedMesh){if(Se.get(`WEBGL_multi_draw`))g.renderMultiDraw(i._multiDrawStarts,i._multiDrawCounts,i._multiDrawCount);else{let e=i._multiDrawStarts,t=i._multiDrawCounts,n=i._multiDrawCount,a=c?Ee.get(c).bytesPerElement:1,o=B.get(r).currentProgram.getUniforms();for(let r=0;r<n;r++)o.setValue(R,`_gl_DrawID`,r),g.render(e[r]/a,t[r])}}else if(i.isInstancedMesh)g.renderInstances(f,m,i.count);else if(n.isInstancedBufferGeometry){let e=n._maxInstanceCount===void 0?1/0:n._maxInstanceCount,t=Math.min(n.instanceCount,e);g.renderInstances(f,m,t)}else g.render(f,m)};function xt(e,t,n,r){D!==null&&e.isNodeMaterial&&D.setObject(r,e),pe===!0&&ot.setState(e,n,!1),e.transparent===!0&&e.side===2&&e.forceSinglePass===!1?(e.side=1,e.needsUpdate=!0,on(e,t,r),e.side=0,e.needsUpdate=!0,on(e,t,r),e.side=2):on(e,t,r)}this.compile=function(e,t,n=null){n===null&&(n=e),D!==null&&D.renderStart(e,t,n),x=at.get(n),x.init(t),C.push(x),n.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(x.pushLight(e),e.castShadow&&x.pushShadow(e))}),e!==n&&e.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(x.pushLight(e),e.castShadow&&x.pushShadow(e))}),x.setupLights(),D!==null&&D.updateLights(x.state.lightsArray),me=this.localClippingEnabled,(pe=ot.init(this.clippingPlanes,me))===!0&&ot.setGlobalState(this.clippingPlanes,t),D!==null&&st.render(x.state.shadowsArray,n,t);let r=new Set;return e.traverse(function(e){if(!(e.isMesh||e.isPoints||e.isLine||e.isSprite))return;let i=e.material;if(i){if(Array.isArray(i))for(let a=0;a<i.length;a++){let o=i[a];xt(o,n,t,e),r.add(o)}else xt(i,n,t,e),r.add(i)}}),x=C.pop(),D!==null&&D.renderEnd(),r},this.compileAsync=function(e,t,n=null){let r=this.compile(e,t,n);return new Promise(t=>{function n(){r.forEach(function(e){let t=B.get(e).currentProgram;(t===void 0||t.isReady())&&r.delete(e)}),r.size===0?t(e):setTimeout(n,10)}Se.get(`KHR_parallel_shader_compile`)===null?setTimeout(n,10):n()})};let St=null;function Ct(){Tt.stop()}function wt(){Tt.start()}let Tt=new E0;Tt.setAnimationLoop(function(e){St&&St(e)}),typeof self<`u`&&Tt.setContext(self),this.setAnimationLoop=function(e){St=e,gt.setAnimationLoop(e),e===null?Tt.stop():Tt.start()},gt.addEventListener(`sessionstart`,Ct),gt.addEventListener(`sessionend`,wt),this.render=function(e,t){if(t!==void 0&&t.isCamera!==!0){U(`WebGLRenderer.render: camera is not an instance of THREE.Camera.`);return}if(E===!0)return;D!==null&&D.renderStart(e,t);let n=gt.enabled===!0&&gt.isPresenting===!0,r=w!==null&&(N===null||n)&&w.begin(T,N);if(e.matrixWorldAutoUpdate===!0&&e.updateMatrixWorld(),t.parent===null&&t.matrixWorldAutoUpdate===!0&&t.updateMatrixWorld(),gt.enabled===!0&&gt.isPresenting===!0&&(w===null||w.isCompositing()===!1)&&(gt.cameraAutoUpdate===!0&&gt.updateCamera(t),t=gt.getCamera()),e.isScene===!0&&e.onBeforeRender(T,e,t,N),x=at.get(e,C.length),x.init(t),x.state.textureUnits=V.getTextureUnits(),C.push(x),he.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),t.isArrayCamera?fe.setFromArrayCamera(t):de.setFromProjectionMatrix(he,Tu,t.reversedDepth),me=this.localClippingEnabled,pe=ot.init(this.clippingPlanes,me),b=it.get(e,S.length),b.init(),S.push(b),this.info.render.frame++,gt.enabled===!0&&gt.isPresenting===!0){let e=T.xr.getDepthSensingMesh();e!==null&&Et(e,t,-1/0,T.sortObjects)}Et(e,t,0,T.sortObjects),b.finish(),D!==null&&D.updateLights(x.state.lightsArray),T.sortObjects===!0&&b.sort(oe,se),(ye=gt.enabled===!1||gt.isPresenting===!1||gt.hasDepthSensing()===!1)&&ct.addToRenderList(b,e),this.info.autoReset===!0&&this.info.reset(),pe===!0&&ot.beginShadows();let i=x.state.shadowsArray;if(st.render(i,e,t),pe===!0&&ot.endShadows(),(r&&w.hasRenderPass())===!1){let n=b.opaque,r=b.transmissive;if(x.setupLights(),t.isArrayCamera){let i=t.cameras;if(r.length>0)for(let t=0,a=i.length;t<a;t++)tn(n,r,e,i[t]);ye&&ct.render(e);for(let t=0,n=i.length;t<n;t++){let n=i[t];en(b,e,n,n.viewport)}}else r.length>0&&tn(n,r,e,t),ye&&ct.render(e),en(b,e,t)}N!==null&&M===0&&(V.updateMultisampleRenderTarget(N),V.updateRenderTargetMipmap(N)),r&&w.end(T),e.isScene===!0&&e.onAfterRender(T,e,t),pt.resetDefaultState(),P=-1,F=null,C.pop(),C.length>0?(x=C[C.length-1],V.setTextureUnits(x.state.textureUnits),pe===!0&&ot.setGlobalState(T.clippingPlanes,x.state.camera)):x=null,S.pop(),b=S.length>0?S[S.length-1]:null,D!==null&&D.renderEnd()};function Et(e,t,n,r){if(e.visible===!1)return;if(e.layers.test(t.layers)){if(e.isGroup)n=e.renderOrder;else if(e.isLOD)e.autoUpdate===!0&&e.update(t);else if(e.isLight)x.pushLight(e),e.castShadow&&x.pushShadow(e);else if(e.isSprite){let i=t.isArrayCamera?fe:de;if(!e.frustumCulled||e.intersectsFrustum(i)){r&&_e.setFromMatrixPosition(e.matrixWorld).applyMatrix4(he);let i=tt.update(e),a=e.material;a.visible&&b.push(e,i,a,n,_e.z,null,t)}}else if(e.isMesh||e.isLine||e.isPoints){let i=t.isArrayCamera?fe:de;if(!e.frustumCulled||e.intersectsFrustum(i)){let i=tt.update(e),a=e.material;if(r&&(e.boundingSphere===void 0?(i.boundingSphere===null&&i.computeBoundingSphere(),_e.copy(i.boundingSphere.center)):(e.boundingSphere===null&&e.computeBoundingSphere(),_e.copy(e.boundingSphere.center)),_e.applyMatrix4(e.matrixWorld).applyMatrix4(he)),Array.isArray(a)){let r=i.groups;for(let o=0,s=r.length;o<s;o++){let s=r[o],c=a[s.materialIndex];c&&c.visible&&b.push(e,i,c,n,_e.z,s,t)}}else a.visible&&b.push(e,i,a,n,_e.z,null,t)}}}let i=e.children;for(let e=0,a=i.length;e<a;e++)Et(i[e],t,n,r)}function en(e,t,n,r){let{opaque:i,transmissive:a,transparent:o}=e;x.setupLightsView(n),pe===!0&&ot.setGlobalState(T.clippingPlanes,n),r&&z.viewport(ee.copy(r)),i.length>0&&nn(i,t,n),a.length>0&&nn(a,t,n),o.length>0&&nn(o,t,n),z.buffers.depth.setTest(!0),z.buffers.depth.setMask(!0),z.buffers.color.setMask(!0),z.setPolygonOffset(!1)}function tn(e,t,n,r){if((n.isScene===!0?n.overrideMaterial:null)!==null)return;if(x.state.transmissionRenderTarget[r.id]===void 0){let e=Se.has(`EXT_color_buffer_half_float`)||Se.has(`EXT_color_buffer_float`);x.state.transmissionRenderTarget[r.id]=new ff(1,1,{generateMipmaps:!0,type:e?pc:oc,minFilter:ac,samples:Math.max(4,Ce.samples),stencilBuffer:i,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:J.workingColorSpace})}let a=x.state.transmissionRenderTarget[r.id],o=r.viewport||ee;a.setSize(o.z*T.transmissionResolutionScale,o.w*T.transmissionResolutionScale);let s=T.getRenderTarget(),c=T.getActiveCubeFace(),l=T.getActiveMipmapLevel();T.setRenderTarget(a),T.getClearColor(te),(ne=T.getClearAlpha())<1&&T.setClearColor(0xffffff,.5),T.clear(),ye&&ct.render(n);let u=T.toneMapping;T.toneMapping=0;let d=r.viewport;if(r.viewport!==void 0&&(r.viewport=void 0),x.setupLightsView(r),pe===!0&&ot.setGlobalState(T.clippingPlanes,r),nn(e,n,r),V.updateMultisampleRenderTarget(a),V.updateRenderTargetMipmap(a),Se.has(`WEBGL_multisampled_render_to_texture`)===!1){let e=!1;for(let i=0,a=t.length;i<a;i++){let{object:a,geometry:o,material:s,group:c}=t[i];if(s.side===2&&a.layers.test(r.layers)){let t=s.side;s.side=1,s.needsUpdate=!0,rn(a,n,r,o,s,c),s.side=t,s.needsUpdate=!0,e=!0}}e===!0&&(V.updateMultisampleRenderTarget(a),V.updateRenderTargetMipmap(a))}T.setRenderTarget(s,c,l),T.setClearColor(te,ne),d!==void 0&&(r.viewport=d),T.toneMapping=u}function nn(e,t,n){let r=t.isScene===!0?t.overrideMaterial:null;for(let i=0,a=e.length;i<a;i++){let a=e[i],{object:o,geometry:s,group:c}=a,l=a.material;l.allowOverride===!0&&r!==null&&(l=r),o.layers.test(n.layers)&&rn(o,t,n,s,l,c)}}function rn(e,t,n,r,i,a){D!==null&&i.isNodeMaterial&&D.setObject(e,i),e.onBeforeRender(T,t,n,r,i,a),e.modelViewMatrix.multiplyMatrices(n.matrixWorldInverse,e.matrixWorld),e.normalMatrix.getNormalMatrix(e.modelViewMatrix),i.onBeforeRender(T,t,n,r,e,a),i.transparent===!0&&i.side===2&&i.forceSinglePass===!1?(i.side=1,i.needsUpdate=!0,T.renderBufferDirect(n,t,r,i,e,a),i.side=0,i.needsUpdate=!0,T.renderBufferDirect(n,t,r,i,e,a),i.side=2):T.renderBufferDirect(n,t,r,i,e,a),e.onAfterRender(T,t,n,r,i,a)}function an(e){let t=0;for(let n of e)n.texture!==null&&t++;return t}function on(e,t,n){t.isScene!==!0&&(t=ve);let r=B.get(e),i=x.state.lights,a=x.state.shadowsArray,o=i.state.version,s=nt.getParameters(e,i.state,a,t,n,x.state.lightProbeGridArray),c=nt.getProgramCacheKey(s),l=r.programs;r.environment=e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial?t.environment:null,r.fog=t.fog;let u=e.isMeshStandardMaterial||e.isMeshLambertMaterial&&!e.envMap||e.isMeshPhongMaterial&&!e.envMap;r.envMap=Te.get(e.envMap||r.environment,u),r.envMapRotation=r.environment!==null&&e.envMap===null?t.environmentRotation:e.envMapRotation,l===void 0&&(e.addEventListener(`dispose`,bt),l=new Map,r.programs=l,r.programVariants=new Map);let d=l.get(c);if(d!==void 0){if(r.currentProgram===d&&r.lightsStateVersion===o)return ln(e,s),d}else s.uniforms=nt.getUniforms(e),D!==null&&e.isNodeMaterial&&D.build(e,n,s),e.onBeforeCompile(s,T),d=nt.acquireProgram(s,c),l.set(c,d),r.uniforms=s.uniforms;let f=r.uniforms;return(!e.isShaderMaterial&&!e.isRawShaderMaterial||e.clipping===!0)&&(f.clippingPlanes=ot.uniform),ln(e,s),r.needsLights=e.isMeshLambertMaterial||e.isMeshToonMaterial||e.isMeshPhongMaterial||e.isMeshStandardMaterial||e.isShadowMaterial||e.isShaderMaterial&&e.lights===!0,r.lightsStateVersion=o,r.needsLights&&(f.ambientLightColor.value=i.state.ambient,f.lightProbe.value=i.state.probe,f.sunLights.value=i.state.sun,f.sunLightShadows.value=i.state.sunShadow,f.directionalLights.value=i.state.directional,f.directionalLightShadows.value=i.state.directionalShadow,f.spotLights.value=i.state.spot,f.spotLightShadows.value=i.state.spotShadow,f.rectAreaLights.value=i.state.rectArea,f.ltc_1.value=i.state.rectAreaLTC1,f.ltc_2.value=i.state.rectAreaLTC2,f.pointLights.value=i.state.point,f.pointLightShadows.value=i.state.pointShadow,f.hemisphereLights.value=i.state.hemi,f.sunShadowMatrix.value=i.state.sunShadowMatrix,f.sunShadowCascade.value=i.state.sunShadowCascade,f.directionalShadowMatrix.value=i.state.directionalShadowMatrix,f.spotLightMatrix.value=i.state.spotLightMatrix,f.spotLightMap.value=i.state.spotLightMap,f.pointShadowMatrix.value=i.state.pointShadowMatrix),r.numLightProbeGrids=an(x.state.lightProbeGridArray),r.currentProgram=d,r.uniformsList=null,d}function sn(e,t,n,r,i){let a=B.get(e),o=a.currentProgram.id+`,`+r+`,`+i,s=a.programVariants.get(o);return s===void 0?(s=on(e,t,n),a.programVariants.set(o,s)):(a.currentProgram=s,a.uniformsList=null,a.outputColorSpace=r,a.toneMapping=i),s}function cn(e){if(e.uniformsList===null){let t=e.currentProgram.getUniforms();e.uniformsList=_4.seqWithValue(t.seq,e.uniforms)}return e.uniformsList}function ln(e,t){let n=B.get(e);n.outputColorSpace=t.outputColorSpace,n.batching=t.batching,n.batchingColor=t.batchingColor,n.instancing=t.instancing,n.instancingColor=t.instancingColor,n.instancingMorph=t.instancingMorph,n.skinning=t.skinning,n.morphTargets=t.morphTargets,n.morphNormals=t.morphNormals,n.morphColors=t.morphColors,n.morphTargetsCount=t.morphTargetsCount,n.numClippingPlanes=t.numClippingPlanes,n.numIntersection=t.numClipIntersection,n.vertexAlphas=t.vertexAlphas,n.vertexTangents=t.vertexTangents,n.toneMapping=t.toneMapping}function un(e,t,n,r,i){t.isScene!==!0&&(t=ve),V.resetTextureUnits();let a=t.fog,o=r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial?t.environment:null,s=N===null?T.outputColorSpace:N.isXRRenderTarget===!0?N.texture.colorSpace:J.workingColorSpace,c=r.isMeshStandardMaterial||r.isMeshLambertMaterial&&!r.envMap||r.isMeshPhongMaterial&&!r.envMap,l=Te.get(r.envMap||o,c),u=r.vertexColors===!0&&!!n.attributes.color&&n.attributes.color.itemSize===4,d=!!n.attributes.tangent&&(!!r.normalMap||r.anisotropy>0),f=!!n.morphAttributes.position,p=!!n.morphAttributes.normal,m=!!n.morphAttributes.color,h=0;r.toneMapped&&(N===null||N.isXRRenderTarget===!0)&&(h=T.toneMapping);let g=n.morphAttributes.position||n.morphAttributes.normal||n.morphAttributes.color,_=g===void 0?0:g.length,v=B.get(r),b=x.state.lights;if(pe===!0&&(me===!0||e!==F)){let t=e===F&&r.id===P;ot.setState(r,e,t)}let S=!1,C=!1;r.version===v.__version?v.needsLights&&v.lightsStateVersion!==b.state.version||i.isBatchedMesh&&v.batching===!1||!i.isBatchedMesh&&v.batching===!0||i.isBatchedMesh&&v.batchingColor===!0&&i._colorsTexture===null||i.isBatchedMesh&&v.batchingColor===!1&&i._colorsTexture!==null||i.isInstancedMesh&&v.instancing===!1||!i.isInstancedMesh&&v.instancing===!0||i.isSkinnedMesh&&v.skinning===!1||!i.isSkinnedMesh&&v.skinning===!0||i.isInstancedMesh&&v.instancingColor===!0&&i.instanceColor===null||i.isInstancedMesh&&v.instancingColor===!1&&i.instanceColor!==null||i.isInstancedMesh&&v.instancingMorph===!0&&i.morphTexture===null||i.isInstancedMesh&&v.instancingMorph===!1&&i.morphTexture!==null?S=!0:v.envMap===l?r.fog===!0&&v.fog!==a||v.numClippingPlanes!==void 0&&(v.numClippingPlanes!==ot.numPlanes||v.numIntersection!==ot.numIntersection)?S=!0:v.vertexAlphas===u&&v.vertexTangents===d&&v.morphTargets===f&&v.morphNormals===p&&v.morphColors===m&&v.morphTargetsCount===_&&v.numLightProbeGrids===an(x.state.lightProbeGridArray)?(v.outputColorSpace!==s||v.toneMapping!==h)&&(C=!0):S=!0:S=!0:(S=!0,v.__version=r.version);let w=v.currentProgram;(S===!0||C===!0)&&(w=C===!0?sn(r,t,i,s,h):on(r,t,i),D&&r.isNodeMaterial&&D.onUpdateProgram(r,w,v));let E=!1,O=!1,k=!1,A=w.getUniforms(),j=v.uniforms;if(z.useProgram(w.program)&&(k=O=E=!0),r.id!==P&&(P=r.id,O=!0),E||F!==e){z.buffers.depth.getReversed()&&e.reversedDepth!==!0&&(e._reversedDepth=!0,e.updateProjectionMatrix()),A.setValue(R,`projectionMatrix`,e.projectionMatrix),A.setValue(R,`viewMatrix`,e.matrixWorldInverse);let t=A.map.cameraPosition;t!==void 0&&t.setValue(R,ge.setFromMatrixPosition(e.matrixWorld)),Ce.logarithmicDepthBuffer&&A.setValue(R,`logDepthBufFC`,2/(Math.log(e.far+1)/Math.LN2)),(r.isMeshPhongMaterial||r.isMeshToonMaterial||r.isMeshLambertMaterial||r.isMeshBasicMaterial||r.isMeshStandardMaterial||r.isShaderMaterial)&&A.setValue(R,`isOrthographic`,e.isOrthographicCamera===!0),F!==e&&(F=e,k=O=!0)}if(v.needsLights&&(b.state.sunShadowMap.length>0&&A.setValue(R,`sunShadowMap`,b.state.sunShadowMap,V),b.state.directionalShadowMap.length>0&&A.setValue(R,`directionalShadowMap`,b.state.directionalShadowMap,V),b.state.spotShadowMap.length>0&&A.setValue(R,`spotShadowMap`,b.state.spotShadowMap,V),b.state.pointShadowMap.length>0&&A.setValue(R,`pointShadowMap`,b.state.pointShadowMap,V)),i.isSkinnedMesh){A.setOptional(R,i,`bindMatrix`),A.setOptional(R,i,`bindMatrixInverse`);let e=i.skeleton;e&&(e.boneTexture===null&&e.computeBoneTexture(),A.setValue(R,`boneTexture`,e.boneTexture,V))}i.isBatchedMesh&&(A.setOptional(R,i,`batchingTexture`),A.setValue(R,`batchingTexture`,i._matricesTexture,V),A.setOptional(R,i,`batchingIdTexture`),A.setValue(R,`batchingIdTexture`,i._indirectTexture,V),A.setOptional(R,i,`batchingColorTexture`),i._colorsTexture!==null&&A.setValue(R,`batchingColorTexture`,i._colorsTexture,V));let M=n.morphAttributes;if((M.position!==void 0||M.normal!==void 0||M.color!==void 0)&&lt.update(i,n,w),(O||v.receiveShadow!==i.receiveShadow)&&(v.receiveShadow=i.receiveShadow,A.setValue(R,`receiveShadow`,i.receiveShadow)),(r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial)&&r.envMap===null&&t.environment!==null&&(j.envMapIntensity.value=t.environmentIntensity),j.dfgLUT!==void 0&&(j.dfgLUT.value=E6()),O){if(A.setValue(R,`toneMappingExposure`,T.toneMappingExposure),v.needsLights&&dn(j,k),a&&r.fog===!0&&rt.refreshFogUniforms(j,a),rt.refreshMaterialUniforms(j,r,ae,ie,x.state.transmissionRenderTarget[e.id]),v.needsLights&&v.numLightProbeGrids>0){let e=y,t=0;for(let n of x.state.lightProbeGridArray)n.texture!==null&&(e.textures[t]=n.texture,e.min[t]=n.boundingBox.min,e.max[t]=n.boundingBox.max,e.resolution[t]=n.resolution,t++);for(let n in e)e[n].length=t;j.probesSH.value=e.textures,j.probesMin.value=e.min,j.probesMax.value=e.max,j.probesResolution.value=e.resolution}_4.upload(R,cn(v),j,V)}if(r.isShaderMaterial&&r.uniformsNeedUpdate===!0&&(_4.upload(R,cn(v),j,V),r.uniformsNeedUpdate=!1),r.isSpriteMaterial&&A.setValue(R,`center`,i.center),A.setValue(R,`modelViewMatrix`,i.modelViewMatrix),A.setValue(R,`normalMatrix`,i.normalMatrix),A.setValue(R,`modelMatrix`,i.matrixWorld),r.uniformsGroups!==void 0){let e=r.uniformsGroups;for(let t=0,n=e.length;t<n;t++){let n=e[t];mt.update(n,w),mt.bind(n,w)}}return w}function dn(e,t){e.ambientLightColor.needsUpdate=t,e.lightProbe.needsUpdate=t,e.sunLights.needsUpdate=t,e.sunLightShadows.needsUpdate=t,e.directionalLights.needsUpdate=t,e.directionalLightShadows.needsUpdate=t,e.pointLights.needsUpdate=t,e.pointLightShadows.needsUpdate=t,e.spotLights.needsUpdate=t,e.spotLightShadows.needsUpdate=t,e.rectAreaLights.needsUpdate=t,e.hemisphereLights.needsUpdate=t}this.getActiveCubeFace=function(){return j},this.getActiveMipmapLevel=function(){return M},this.getRenderTarget=function(){return N},this.setRenderTargetTextures=function(e,t,n){let r=B.get(e);r.__autoAllocateDepthBuffer=e.resolveDepthBuffer===!1,r.__autoAllocateDepthBuffer===!1&&(r.__useRenderToTexture=!1),B.get(e.texture).__webglTexture=t,B.get(e.depthTexture).__webglTexture=r.__autoAllocateDepthBuffer?void 0:n,r.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(e,t){let n=B.get(e);n.__webglFramebuffer=t,n.__useDefaultFramebuffer=t===void 0},this.setRenderTarget=function(e,t=0,n=0){N=e,j=t,M=n;let r=null,i=!1,a=!1;if(e){let o=B.get(e);if(o.__useDefaultFramebuffer!==void 0){z.bindFramebuffer(R.FRAMEBUFFER,o.__webglFramebuffer),ee.copy(e.viewport),I.copy(e.scissor),L=e.scissorTest,z.viewport(ee),z.scissor(I),z.setScissorTest(L),P=-1;return}if(o.__webglFramebuffer===void 0)V.setupRenderTarget(e);else if(o.__hasExternalTextures)V.rebindTextures(e,B.get(e.texture).__webglTexture,B.get(e.depthTexture).__webglTexture);else if(e.depthBuffer){let t=e.depthTexture;if(o.__boundDepthTexture!==t){if(t!==null&&B.has(t)&&(e.width!==t.image.width||e.height!==t.image.height))throw Error(`THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.`);V.setupDepthRenderbuffer(e)}}let s=e.texture;(s.isData3DTexture||s.isDataArrayTexture||s.isCompressedArrayTexture)&&(a=!0);let c=B.get(e).__webglFramebuffer;e.isWebGLCubeRenderTarget?(r=Array.isArray(c[t])?c[t][n]:c[t],i=!0):r=e.samples>0&&V.useMultisampledRTT(e)===!1?B.get(e).__webglMultisampledFramebuffer:Array.isArray(c)?c[n]:c,ee.copy(e.viewport),I.copy(e.scissor),L=e.scissorTest}else ee.copy(ce).multiplyScalar(ae).floor(),I.copy(le).multiplyScalar(ae).floor(),L=ue;if(n!==0&&(r=O),z.bindFramebuffer(R.FRAMEBUFFER,r)&&z.drawBuffers(e,r),z.viewport(ee),z.scissor(I),z.setScissorTest(L),i){let r=B.get(e.texture);R.framebufferTexture2D(R.FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_CUBE_MAP_POSITIVE_X+t,r.__webglTexture,n)}else if(a){let r=t;for(let t=0;t<e.textures.length;t++){let i=B.get(e.textures[t]);R.framebufferTextureLayer(R.FRAMEBUFFER,R.COLOR_ATTACHMENT0+t,i.__webglTexture,n,r)}}else if(e!==null&&n!==0){let t=B.get(e.texture);R.framebufferTexture2D(R.FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_2D,t.__webglTexture,n)}P=-1};function fn(e){let t=B.get(e);return(t.__readFormat!==e.format||t.__readType!==e.type)&&(t.__readFormat=e.format,t.__readType=e.type,t.__formatReadable=Ce.textureFormatReadable(e.format),t.__typeReadable=Ce.textureTypeReadable(e.type)),t}this.readRenderTargetPixels=function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget)){U(`WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);return}let c=B.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){z.bindFramebuffer(R.FRAMEBUFFER,c);try{let o=e.textures[s],c=o.format,l=o.type;e.textures.length>1&&R.readBuffer(R.COLOR_ATTACHMENT0+s);let u=fn(o);if(u.__formatReadable===!1){U(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.`);return}if(u.__typeReadable===!1){U(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.`);return}t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i&&R.readPixels(t,n,r,i,ft.convert(c),ft.convert(l),a)}finally{let e=N===null?null:B.get(N).__webglFramebuffer;z.bindFramebuffer(R.FRAMEBUFFER,e)}}},this.readRenderTargetPixelsAsync=async function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget))throw Error(`THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);let c=B.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){if(t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i){z.bindFramebuffer(R.FRAMEBUFFER,c);let o=e.textures[s],l=o.format,u=o.type;e.textures.length>1&&R.readBuffer(R.COLOR_ATTACHMENT0+s);let d=fn(o);if(d.__formatReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.`);if(d.__typeReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.`);let f=R.createBuffer();R.bindBuffer(R.PIXEL_PACK_BUFFER,f),R.bufferData(R.PIXEL_PACK_BUFFER,a.byteLength,R.STREAM_READ),R.readPixels(t,n,r,i,ft.convert(l),ft.convert(u),0),R.bindBuffer(R.PIXEL_PACK_BUFFER,null);let p=N===null?null:B.get(N).__webglFramebuffer;z.bindFramebuffer(R.FRAMEBUFFER,p);let m=R.fenceSync(R.SYNC_GPU_COMMANDS_COMPLETE,0);return R.flush(),await sd(R,m,4),R.bindBuffer(R.PIXEL_PACK_BUFFER,f),R.getBufferSubData(R.PIXEL_PACK_BUFFER,0,a),R.bindBuffer(R.PIXEL_PACK_BUFFER,null),R.deleteBuffer(f),R.deleteSync(m),a}throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.`)}},this.copyFramebufferToTexture=function(e,t=null,n=0){let r=2**-n,i=Math.floor(e.image.width*r),a=Math.floor(e.image.height*r),o=t===null?0:t.x,s=t===null?0:t.y;V.setTexture2D(e,0),R.copyTexSubImage2D(R.TEXTURE_2D,n,0,0,o,s,i,a),z.unbindTexture()},this.copyTextureToTexture=function(e,t,n=null,r=null,i=0,a=0){let o,s,c,l,u,d,f,p,m,h=e.isCompressedTexture?e.mipmaps[a]:e.image;if(n!==null)o=n.max.x-n.min.x,s=n.max.y-n.min.y,c=n.isBox3?n.max.z-n.min.z:1,l=n.min.x,u=n.min.y,d=n.isBox3?n.min.z:0;else{let t=2**-i;o=Math.floor(h.width*t),s=Math.floor(h.height*t),c=e.isDataArrayTexture?h.depth:e.isData3DTexture?Math.floor(h.depth*t):1,d=u=l=0}r===null?m=p=f=0:(f=r.x,p=r.y,m=r.z);let g=ft.convert(t.format),_=ft.convert(t.type),v;t.isData3DTexture?(V.setTexture3D(t,0),v=R.TEXTURE_3D):t.isDataArrayTexture||t.isCompressedArrayTexture?(V.setTexture2DArray(t,0),v=R.TEXTURE_2D_ARRAY):(V.setTexture2D(t,0),v=R.TEXTURE_2D),z.activeTexture(R.TEXTURE0),z.pixelStorei(R.UNPACK_FLIP_Y_WEBGL,t.flipY),z.pixelStorei(R.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),z.pixelStorei(R.UNPACK_ALIGNMENT,t.unpackAlignment);let y=z.getParameter(R.UNPACK_ROW_LENGTH),b=z.getParameter(R.UNPACK_IMAGE_HEIGHT),x=z.getParameter(R.UNPACK_SKIP_PIXELS),S=z.getParameter(R.UNPACK_SKIP_ROWS),C=z.getParameter(R.UNPACK_SKIP_IMAGES);z.pixelStorei(R.UNPACK_ROW_LENGTH,h.width),z.pixelStorei(R.UNPACK_IMAGE_HEIGHT,h.height),z.pixelStorei(R.UNPACK_SKIP_PIXELS,l),z.pixelStorei(R.UNPACK_SKIP_ROWS,u),z.pixelStorei(R.UNPACK_SKIP_IMAGES,d);let w=e.isDataArrayTexture||e.isData3DTexture,T=t.isDataArrayTexture||t.isData3DTexture;if(e.isDepthTexture){let n=B.get(e),r=B.get(t),h=B.get(n.__renderTarget),g=B.get(r.__renderTarget);z.bindFramebuffer(R.READ_FRAMEBUFFER,h.__webglFramebuffer),z.bindFramebuffer(R.DRAW_FRAMEBUFFER,g.__webglFramebuffer);for(let n=0;n<c;n++)w&&(R.framebufferTextureLayer(R.READ_FRAMEBUFFER,R.COLOR_ATTACHMENT0,B.get(e).__webglTexture,i,d+n),R.framebufferTextureLayer(R.DRAW_FRAMEBUFFER,R.COLOR_ATTACHMENT0,B.get(t).__webglTexture,a,m+n)),R.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,R.DEPTH_BUFFER_BIT,R.NEAREST);z.bindFramebuffer(R.READ_FRAMEBUFFER,null),z.bindFramebuffer(R.DRAW_FRAMEBUFFER,null)}else if(i!==0||e.isRenderTargetTexture||B.has(e)){let n=B.get(e),r=B.get(t);z.bindFramebuffer(R.READ_FRAMEBUFFER,k),z.bindFramebuffer(R.DRAW_FRAMEBUFFER,A);for(let e=0;e<c;e++)w?R.framebufferTextureLayer(R.READ_FRAMEBUFFER,R.COLOR_ATTACHMENT0,n.__webglTexture,i,d+e):R.framebufferTexture2D(R.READ_FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_2D,n.__webglTexture,i),T?R.framebufferTextureLayer(R.DRAW_FRAMEBUFFER,R.COLOR_ATTACHMENT0,r.__webglTexture,a,m+e):R.framebufferTexture2D(R.DRAW_FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_2D,r.__webglTexture,a),i===0?T?R.copyTexSubImage3D(v,a,f,p,m+e,l,u,o,s):R.copyTexSubImage2D(v,a,f,p,l,u,o,s):R.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,R.COLOR_BUFFER_BIT,R.NEAREST);z.bindFramebuffer(R.READ_FRAMEBUFFER,null),z.bindFramebuffer(R.DRAW_FRAMEBUFFER,null)}else T?e.isDataTexture||e.isData3DTexture?R.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h.data):t.isCompressedArrayTexture?R.compressedTexSubImage3D(v,a,f,p,m,o,s,c,g,h.data):R.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h):e.isDataTexture?R.texSubImage2D(R.TEXTURE_2D,a,f,p,o,s,g,_,h.data):e.isCompressedTexture?R.compressedTexSubImage2D(R.TEXTURE_2D,a,f,p,h.width,h.height,g,h.data):R.texSubImage2D(R.TEXTURE_2D,a,f,p,o,s,g,_,h);z.pixelStorei(R.UNPACK_ROW_LENGTH,y),z.pixelStorei(R.UNPACK_IMAGE_HEIGHT,b),z.pixelStorei(R.UNPACK_SKIP_PIXELS,x),z.pixelStorei(R.UNPACK_SKIP_ROWS,S),z.pixelStorei(R.UNPACK_SKIP_IMAGES,C),a===0&&t.generateMipmaps===!0&&t.mipmapsAutoUpdate===!0&&R.generateMipmap(v),z.unbindTexture()},this.initRenderTarget=function(e){B.get(e).__webglFramebuffer===void 0&&V.setupRenderTarget(e)},this.initTexture=function(e){e.isCubeTexture?V.setTextureCube(e,0):e.isData3DTexture?V.setTexture3D(e,0):e.isDataArrayTexture||e.isCompressedArrayTexture?V.setTexture2DArray(e,0):V.setTexture2D(e,0),z.unbindTexture()},this.resetState=function(){j=0,M=0,N=null,z.reset(),pt.reset()},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}get coordinateSystem(){return Tu}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=J._getDrawingBufferColorSpace(e),t.unpackColorSpace=J._getUnpackColorSpace()}},tb=`
	vec4 rampAt(sampler2D ramp, float t) {
		return texture2D(ramp, vec2(clamp(t, 0.0, 1.0), 0.5));
	}
`,nb=`
	vec4 viewAt(sampler2D tex, float width, float x, float row) {
		float pos = clamp(x, 0.0, 1.0) * max(width - 1.0, 0.0);
		float i0 = floor(pos);
		float i1 = min(max(width - 1.0, 0.0), i0 + 1.0);
		float f = pos - i0;
		vec2 uv0 = vec2((i0 + 0.5) / max(width, 1.0), (row + 0.5) / 2.0);
		vec2 uv1 = vec2((i1 + 0.5) / max(width, 1.0), (row + 0.5) / 2.0);
		return mix(texture2D(tex, uv0), texture2D(tex, uv1), f);
	}

	// Exact texel lookup for one band/point index (clamped to the texture range).
	vec4 viewPoint(sampler2D tex, float width, float index, float row) {
		float w = max(width, 1.0);
		float i = clamp(index, 0.0, w - 1.0);
		return texture2D(tex, vec2((i + 0.5) / w, (row + 0.5) / 2.0));
	}

	// Manual linear sampling of a 1D waveform texture: width = point count, height = 1.
	vec4 waveAt(sampler2D tex, float width, float x) {
		float pos = clamp(x, 0.0, 1.0) * max(width - 1.0, 0.0);
		float i0 = floor(pos);
		float i1 = min(max(width - 1.0, 0.0), i0 + 1.0);
		float f = pos - i0;
		vec2 uv0 = vec2((i0 + 0.5) / max(width, 1.0), 0.5);
		vec2 uv1 = vec2((i1 + 0.5) / max(width, 1.0), 0.5);
		return mix(texture2D(tex, uv0), texture2D(tex, uv1), f);
	}

	// Exact texel lookup for one waveform point index (clamped to the texture range).
	vec4 wavePoint(sampler2D tex, float width, float index) {
		float w = max(width, 1.0);
		float i = clamp(index, 0.0, w - 1.0);
		return texture2D(tex, vec2((i + 0.5) / w, 0.5));
	}
`;function rb(e=128){let t=0,n=new Float32Array,r=null,i=e=>{t=Math.max(1,e),n=new Float32Array(t*2*4),r&&r.dispose(),r=new yg(n,t,2,xc,fc),r.minFilter=ec,r.magFilter=ec,r.wrapS=Ts,r.wrapT=Ts,r.generateMipmaps=!1,r.flipY=!1,r.needsUpdate=!0};return i(e),{get texture(){return r},get width(){return t},update(e){let a=Math.max(1,e.bandCount);a===t&&r||i(a);for(let t=0;t<a;t+=1){let r=t*4;n[r]=e.bands[t]??0,n[r+1]=e.left[t]??0,n[r+2]=e.right[t]??0,n[r+3]=e.side[t]??0;let i=(a+t)*4;n[i]=e.peaks[t]??0,n[i+1]=t===0?e.energy:0,n[i+2]=0,n[i+3]=0}r.needsUpdate=!0},dispose(){r?.dispose(),r=null}}}function ib(e=1024){let t=Math.max(1,e),n=new Float32Array(t*4),r=i(n,t);function i(e,t){let n=new yg(e,t,1,xc,fc);return n.minFilter=ec,n.magFilter=ec,n.wrapS=Ts,n.wrapT=Ts,n.generateMipmaps=!1,n.flipY=!1,n.needsUpdate=!0,n}return{get texture(){return r},get width(){return t},write(e){e.length===t*4?(n.set(e),r.needsUpdate=!0):(t=Math.max(1,Math.floor(e.length/4)),n=e,r.dispose(),r=i(n,t))},dispose(){r.dispose()}}}function ab(e,t=64,n=`kymo-ramp`){let r=Math.max(1,Math.floor(t)),i=new Uint8Array(I(e,r)),a=ne(e),o=new yg(i,r,1,xc,oc);return o.name=n,o.minFilter=rc,o.magFilter=rc,o.wrapS=Ts,o.wrapT=Ts,o.generateMipmaps=!1,o.flipY=!1,o.needsUpdate=!0,{texture:o,size:r,update(e){let t=ne(e);return t!==a&&(a=t,i.set(I(e,r)),o.needsUpdate=!0),o},dispose(){o.dispose()}}}function ob(e,t={},n={}){return new a1({vertexShader:n.vertexShader??`
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`,fragmentShader:e,uniforms:t,transparent:n.transparent??!0,depthTest:n.depthTest??!1,depthWrite:n.depthWrite??!1,side:n.side??2,blending:n.blending??1,toneMapped:n.toneMapped??!1})}function sb(){return{uTime:{value:0},uOpacity:{value:1},uSize:{value:new G(1,1)}}}function cb(e,t){let n=e.uniforms;n.uTime&&(n.uTime.value=t.time),n.uOpacity&&(n.uOpacity.value=Math.min(1,Math.max(0,Number.isFinite(t.opacity)?t.opacity:1))),n.uSize&&n.uSize.value.set(Math.max(1,t.width),Math.max(1,t.height))}function lb(e,t){switch(t){case`add`:e.blending=2;break;case`multiply`:e.blending=5,e.blendSrc=208,e.blendDst=205,e.blendSrcAlpha=200,e.blendDstAlpha=201,e.blendEquation=100,e.blendEquationAlpha=100;break;case`screen`:e.blending=5,e.blendSrc=209,e.blendDst=201,e.blendSrcAlpha=201,e.blendDstAlpha=205,e.blendEquation=100,e.blendEquationAlpha=100;break;default:e.blending=1}}function ub(e,t,n){e.traverse(e=>{let r=e.material,i=Array.isArray(r)?r:r?[r]:[];for(let e of i)e.opacity=t,e.transparent=!0,lb(e,n)})}function db(e){let t=e();return()=>Math.max(0,(e()-t)*1e3)}function fb(e,t){return e===0?t:e*.8+t*.2}var pb=1e3;function mb(e,t){n(e);function n(e){var r;e.renderOrder=e.isGroup?0:t+(r=e.userData?.localOrder,Math.min(999,Math.max(0,typeof r==`number`&&Number.isFinite(r)?Math.trunc(r):0)));for(let t of e.children??[])n(t)}}function hb(e){return typeof e==`number`&&Number.isFinite(e)?Math.max(0,e):0}function gb(e){if(!e||typeof e!=`object`)return``;let t=e;if(typeof t.getExtension!=`function`||typeof t.getParameter!=`function`)return``;try{let e=t.getExtension(`WEBGL_debug_renderer_info`),n,r;if(e&&typeof e.UNMASKED_RENDERER_WEBGL==`number`&&Number.isFinite(e.UNMASKED_RENDERER_WEBGL)&&(n=t.getParameter(e.UNMASKED_RENDERER_WEBGL)),e&&typeof e.UNMASKED_VENDOR_WEBGL==`number`&&Number.isFinite(e.UNMASKED_VENDOR_WEBGL)&&(r=t.getParameter(e.UNMASKED_VENDOR_WEBGL)),(typeof n!=`string`||n.trim().length===0)&&(n=t.getParameter(7937)),(typeof r!=`string`||r.trim().length===0)&&(r=t.getParameter(7936)),typeof n==`string`&&n.trim().length>0)return n.trim();if(typeof r==`string`&&r.trim().length>0)return r.trim()}catch{}return``}function _b(e){return{frames:hb(e.frame.frames),drawMs:Number.isFinite(e.frame.drawMs)?Math.max(0,e.frame.drawMs):0,overBudget:!!e.frame.overBudget,fps:Number.isFinite(e.frame.fps)?Math.max(0,e.frame.fps):0,layerCount:hb(e.layerCount),width:hb(e.width),height:hb(e.height),pixelRatio:Number.isFinite(e.pixelRatio)?Math.max(0,e.pixelRatio):0,drawingBufferWidth:hb(e.drawingBufferWidth),drawingBufferHeight:hb(e.drawingBufferHeight),drawCalls:hb(e.drawCalls),triangles:hb(e.triangles),geometries:hb(e.geometries),textures:hb(e.textures),renderer:typeof e.renderer==`string`?e.renderer:``}}function vb(e){let t={...e};return Array.isArray(e.input)&&(t.input=[e.input[0],e.input[1]]),Array.isArray(e.output)&&(t.output=[e.output[0],e.output[1]]),t.curve=ie(e.curve),t}var yb=`
	uniform sampler2D uDiffuse;
	uniform vec2 uTexel;
	uniform float uBlur;
	uniform float uHue;
	uniform float uBrightness;
	uniform float uSaturation;
	uniform float uOpacity;
	varying vec2 vUv;

	vec3 hueRotate(vec3 color, float angle) {
		const vec3 k = vec3(0.57735);
		float c = cos(angle);
		float s = sin(angle);
		return color * c + cross(k, color) * s + k * dot(k, color) * (1.0 - c);
	}

	vec4 blurSample(vec2 uv) {
		if (uBlur <= 0.01) return texture2D(uDiffuse, uv);
		vec2 stepUv = uTexel * uBlur;
		vec4 sum = texture2D(uDiffuse, uv) * 0.25;
		sum += texture2D(uDiffuse, uv + vec2(stepUv.x, 0.0)) * 0.125;
		sum += texture2D(uDiffuse, uv - vec2(stepUv.x, 0.0)) * 0.125;
		sum += texture2D(uDiffuse, uv + vec2(0.0, stepUv.y)) * 0.125;
		sum += texture2D(uDiffuse, uv - vec2(0.0, stepUv.y)) * 0.125;
		sum += texture2D(uDiffuse, uv + stepUv * 0.7071) * 0.0625;
		sum += texture2D(uDiffuse, uv - stepUv * 0.7071) * 0.0625;
		sum += texture2D(uDiffuse, uv + vec2(stepUv.x, -stepUv.y) * 0.7071) * 0.0625;
		sum += texture2D(uDiffuse, uv + vec2(-stepUv.x, stepUv.y) * 0.7071) * 0.0625;
		return sum;
	}

	void main() {
		vec4 source = blurSample(vUv);
		float alpha = source.a;
		vec3 rgb = alpha > 0.0001 ? source.rgb / alpha : source.rgb;
		rgb = hueRotate(rgb, uHue);
		float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
		rgb = mix(vec3(luma), rgb, uSaturation);
		rgb += vec3(uBrightness);
		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
	}
`;function bb(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function xb(e){return typeof e==`number`&&Number.isFinite(e)}function Sb(e,t){let n=typeof e==`string`?JSON.stringify(e):typeof e==`number`?String(e):typeof e;return Error(`Invalid orderId for layer "${t}": expected a finite number, received ${n}`)}function Cb(e){return{blur:Math.min(100,Math.max(0,bb(e?.blur,0))),hue:bb(e?.hue,0),brightness:Math.min(1,Math.max(-1,bb(e?.brightness,0))),saturation:Math.min(2,Math.max(0,bb(e?.saturation,1)))}}function wb(e){return e.blur>.001||Math.abs(e.hue)>.001||Math.abs(e.brightness)>.001||Math.abs(e.saturation-1)>.001}function Tb(e,t=!1){return di(e,t)}function Eb(e,t,n,r){let i=ri(e)??ri(r)??{value:0,unit:`px`},a=nr(i.value,t,n);return ii(Number.isFinite(a)?a:0,i.unit)}function e8(e){return Math.min(1,Math.max(0,Number.isFinite(e)?e:0))}var t8=class{#e;#t;#n;#r;#i=new Tp;#a=new u0(0,1,1,0,.1,5e3);#o=new u0(0,1,1,0,.1,5e3);#s=new Tp;#c=new C_(1,1);#l=new Map;#u=new Map;#d=0;#f=0;#p=0;#m=null;#h=1;#g=1;#_=1;#v=!1;#y=!1;#b=!1;#x=!1;#S=!1;#C=ys(null);#w=null;#T=null;#E=NaN;#D=0;#O=0;#k;#A;#j;#M=0;#N=``;#P=new Set;#F=``;#I=0;#L=new Set;#R=new Set;#z=new Set;#B=null;#V=null;#H={shiftKey:!1,ctrlKey:!1,altKey:!1,metaKey:!1};#U=!1;#W=null;#G=null;#K=new K;constructor(e){if(this.#e=e.canvas,this.#t=e.analyzer,!e.registry)throw Error(`Scene requires an explicit layer registry (use createDefaultRegistry())`);this.#n=e.registry,this.#k=e.budgetMs??1e3/60,this.#A=e.onError,this.#j=e.pixelRatio??null,this.#C=ys(e.view3D??null),this.#r=new eb({canvas:e.canvas,antialias:!0,alpha:!0,powerPreference:`high-performance`}),this.#r.setClearColor(0,0),this.#r.autoClear=!1,this.#r.toneMapping=0,this.#r.outputColorSpace=yu,this.#_=e.pixelRatio??Math.min(2,Math.max(1,typeof window<`u`&&window.devicePixelRatio||1)),this.#r.setPixelRatio(this.#_),this.#N=gb(typeof this.#r.getContext==`function`?this.#r.getContext():null),this.#a.position.set(0,0,1e3),this.#o.position.set(0,0,1e3),this.#T=new ResizeObserver(()=>this.resize()),this.#T.observe(this.#e),this.#e.addEventListener(`webglcontextlost`,this.#Le),this.#e.addEventListener(`webglcontextrestored`,this.#Re),this.#e.addEventListener(`pointerdown`,this.#Ee),this.#e.addEventListener(`pointermove`,this.#De),this.#e.addEventListener(`pointerup`,this.#ke),this.#e.addEventListener(`pointercancel`,this.#Ae),this.#e.addEventListener(`pointerleave`,this.#Pe),this.#e.addEventListener(`lostpointercapture`,this.#je),this.#e.addEventListener(`wheel`,this.#Fe,{passive:!1}),typeof window<`u`&&typeof window.addEventListener==`function`&&(window.addEventListener(`keydown`,this.#Me),window.addEventListener(`keyup`,this.#Ne)),this.#xe(),this.resize(),this.#M=i8(),this.#E=this.#M,e.autoStart!==!1&&this.start()}get canvas(){return this.#e}get analyzer(){return this.#t}get registry(){return this.#n}get view3D(){return{enabled:this.#C.enabled,angle:{yaw:this.#C.angle.yaw,pitch:this.#C.angle.pitch},zoom:this.#C.zoom,rotate:this.#C.rotate,zoomControl:this.#C.zoomControl,rotateButton:[...this.#C.rotateButton]}}get frameStats(){return{frames:this.#D,drawMs:this.#O,overBudget:this.#O>this.#k,fps:this.#O>0?1e3/this.#O:0}}getStats(){let e=this.frameStats,t=this.#r.info,n=this.#r.getDrawingBufferSize(new G);return _b({frame:e,layerCount:this.#l.size,width:this.#h,height:this.#g,pixelRatio:this.#_,drawingBufferWidth:n.x,drawingBufferHeight:n.y,drawCalls:t?.render?.calls??0,triangles:t?.render?.triangles??0,geometries:t?.memory?.geometries??0,textures:t?.memory?.textures??0,renderer:this.#N})}getOutlines(){let e=this.#X(),t=0;for(let n of e)n.visible&&(t+=1);this.#ce(t);let n=[],r=[],i=0;for(let a of e){if(!a.visible)continue;let e=i;if(i+=1,!a.outline)continue;let o=a.resolvedTransform;n.push({scope:`layer`,layerId:a.id,type:a.type,centerX:o.centerX,centerY:o.centerY,width:o.width,height:o.height,rotation:o.rotation,corners:this.#q(a,e,t),style:a.outline.style,thickness:a.outline.thickness,color:a.outline.stroke,resizeCursor:a.outline.resizeCursor}),this.#C.enabled&&r.push({live:a,outline:a.outline})}if(r.length>0){let e=ya(this.#h,this.#g);for(let t of r)n.push({scope:`scene`,layerId:t.live.id,type:t.live.type,centerX:e[2].x/2,centerY:e[2].y/2,width:e[2].x,height:e[2].y,rotation:0,corners:[{...e[0]},{...e[1]},{...e[2]},{...e[3]}],style:t.outline.style,thickness:t.outline.thickness,color:ba(t.outline.stroke),resizeCursor:!1})}return n}hitTestAll(e,t){if(this.#x||!Number.isFinite(e)||!Number.isFinite(t))return[];let n=this.#X(),r=[];for(let e of n)e.visible&&r.push({live:e,index:r.length});let i=r.length;if(i===0)return[];this.#ce(i);let a=[],o={x:e,y:t};for(let e=i-1;e>=0;--e){let t=r[e],n=t.live,s=this.#q(n,t.index,i);if(!xs(o,s))continue;let c=Ss(o,s);if(!c)continue;let l=Cs(c.u),u=Cs(c.v),d=n.resolvedTransform.width,f=n.resolvedTransform.height;a.push({id:n.id,type:n.type,orderId:n.orderId,corners:s,localX:l*d,localY:u*f,u:l,v:u,width:d,height:f})}return a}hitTest(e,t){return this.hitTestAll(e,t)[0]??null}subscribeLayerPointer(e){return this.#L.add(e),()=>{this.#L.delete(e)}}subscribeLayerMove(e){return this.#R.add(e),()=>{this.#R.delete(e),this.#V?.kind===`move`&&this.#R.size===0&&this.#be()}}subscribeLayerResize(e){return this.#z.add(e),()=>{this.#z.delete(e),this.#V?.kind===`resize`&&this.#z.size===0&&this.#be()}}#q(e,t,n){let r=e.resolvedTransform,i=r.rotation*Math.PI/180,a=Math.cos(i),o=Math.sin(i),s=r.width/2,c=r.height/2,l=[[-s,-c],[s,-c],[s,c],[-s,c]];if(!this.#C.enabled)return l.map(([e,t])=>({x:r.centerX+e*a-t*o,y:r.centerY+e*o+t*a}));let u=this.#ae(t,n),d=this.#a;return l.map(([e,t])=>{let n=r.centerX+e*a-t*o,i=r.centerY+e*o+t*a,s=this.#K.set(n,this.#g-i,u);return s.applyMatrix4(d.matrixWorldInverse),s.applyMatrix4(d.projectionMatrix),{x:(s.x*.5+.5)*this.#h,y:(.5-s.y*.5)*this.#g}})}subscribeOutlines(e){this.#P.add(e);let t=this.getOutlines();return this.#P.size===1&&(this.#F=n8(t)),e(t),()=>{this.#P.delete(e),this.#P.size===0&&(this.#F=``)}}#J(){let e=0;for(let t of this.#X())t.visible&&t.outline&&(e+=1);this.#I=e}#Y(e=!1){if(this.#P.size===0)return;let t=this.getOutlines(),n=n8(t);if(e||n!==this.#F){this.#F=n;for(let e of[...this.#P])e(t)}}get layerIds(){return this.#X().map(e=>e.id)}#X(){return this.#m||=[...this.#l.values()].sort((e,t)=>e.orderId-t.orderId||e.registrationSequence-t.registrationSequence),this.#m}#Z(){this.#m=null}get isRunning(){return this.#b}resize(){if(this.#x)return;let e=Math.max(1,this.#e.clientWidth||this.#e.width||300),t=Math.max(1,this.#e.clientHeight||this.#e.height||150),n=this.#j??Math.min(2,Math.max(1,typeof window<`u`&&window.devicePixelRatio||1)),r=!this.#v||e!==this.#h||t!==this.#g,i=n!==this.#_;(r||i)&&(this.#v=!0,this.#_=n,this.#h=e,this.#g=t,i&&this.#r.setPixelRatio(n),r&&(this.#r.setSize(e,t,!1),this.#o.left=0,this.#o.right=e,this.#o.top=t,this.#o.bottom=0,this.#o.updateProjectionMatrix(),this.#ce(this.#re()),this.#se(),this.#Y(),this.#xe()),this.#Q())}#Q(){if(!(!this.#y||this.#x||this.#S))try{this.frame(this.#E)}catch(e){this.#Ie(e)}}setView3D(e){if(this.#x)return;let t=ys(e);if(r8(this.#C,t))return;let n=this.#C.rotateButton;this.#C=t,this.#G&&(!t.enabled||!t.rotate||!ds(t.rotateButton,n))&&this.#$(),this.#ce(this.#re()),this.#se(),this.#xe(),this.#Y(),this.#Q()}rotateView(e,t){if(this.#x||!Number.isFinite(e)||!Number.isFinite(t))return;let n=gs(this.#C.angle.yaw+e),r=_s(this.#C.angle.pitch+t);(n!==this.#C.angle.yaw||r!==this.#C.angle.pitch)&&(this.#C={...this.#C,angle:{yaw:n,pitch:r}},this.#ce(this.#re()),this.#Y(),this.#Q())}zoomView(e){if(this.#x||!Number.isFinite(e)||e<=0)return;let t=vs(this.#C.zoom*e);t!==this.#C.zoom&&(this.#C={...this.#C,zoom:t},this.#ce(this.#re()),this.#Y(),this.#Q())}#$(){let e=this.#G;if(e){this.#G=null;try{let t=this.#e;typeof t.releasePointerCapture==`function`&&t.releasePointerCapture(e.pointerId)}catch{}this.#xe()}}start(){this.#b||this.#x||(this.#b=!0,this.#M=i8(),this.#E=this.#M,this.#w=requestAnimationFrame(this.#ne))}stop(){this.#b=!1,this.#w!==null&&(cancelAnimationFrame(this.#w),this.#w=null)}addLayer(e){if(this.#x)throw Error(`Scene is disposed`);let t=this.#n.get(e.type);if(!t)throw Error(`Unknown layer type "${e.type}"`);let n=e.id??`${e.type}-${this.#f+1}`;for(;this.#l.has(n);)this.#f+=1,n=`${e.type}-${this.#f+1}`;this.#f+=1;let r=this.#p;this.#p+=1;let i=e.orderId,a=r,o=!1;i!==void 0&&(xb(i)?a=i:(o=!0,this.#Ie(Sb(i,n),n)));let s=t.lockedDimensions===!0,c={...e,id:n,type:e.type,orderId:a};delete c.role;let l={canvas:this.#e,renderer:this.#r,scene:this.#i,width:this.#h,height:this.#g,onError:e=>this.#Ie(e,n)},u=t.create(l),d=u.object;if(!d||typeof d.traverse!=`function`){try{u.dispose()}catch{}throw Error(`Layer "${e.type}" create() must return a three.js Object3D as object`)}let f=new gp;f.add(d),this.#i.add(f);let p=vo(t,c.params),m=yo(t.paint,c.paint),h=bo(t.view,c.view),g=So();wo(g,this.#t,t.data,h);let _={id:n,type:e.type,definition:t,instance:u,object:d,rig:f,config:c,lockedDimensions:s,orderId:a,registrationSequence:r,orderErrorLogged:o,rawParams:p,rawPaint:m,rawView:h,spectrum:g,transform:Tb(c.transform,s),effects:Cb(c.effects),outline:va(c.outline),visible:c.visible??!0,errorLogged:!1,resolvedTransform:pi(c.transform,{width:this.#h,height:this.#g},{lockedDimensions:s}),resolvedEffects:Cb(c.effects),effectRuntime:null,effectActive:!1};if(this.#l.set(n,_),this.#Z(),this.#se(),this.#J(),_.outline&&this.#Y(),this.#xe(),c.reactions){let e=this.#ee(_);for(let t of c.reactions)e.addReaction({...t,layer:n})}return this.#ee(_)}removeLayer(e){let t=this.#l.get(e);if(t){this.#V?.layerId===e&&this.#be();for(let[t,n]of[...this.#u.entries()])n.layerId===e&&this.#u.delete(t);try{t.instance.dispose()}catch(t){this.#Ie(t,e)}this.#de(t),this.#t.releaseView(t.spectrum.view),t.spectrum.view=null,t.spectrum.key=``,this.#i.remove(t.rig),this.#s.remove(t.rig),t.rig.remove(t.object),this.#l.delete(e),this.#Z(),this.#se(),this.#J(),t.outline&&this.#Y(),this.#xe()}}addReaction(e,t){if(!this.#l.get(e))throw Error(`Unknown layer "${e}"`);let n=t.id??`reaction-${this.#d+1}`;this.#d+=1;let r=t.signals.map(e=>vb(e)),i={...t,id:n,layer:e,signals:r},a={id:n,layerId:e,reaction:i,target:En(i.target),states:r.map(()=>Sn()),rawValues:new Float64Array(r.length)};return this.#u.set(n,a),()=>{this.#u.get(n)===a&&this.#u.delete(n)}}removeReaction(e){this.#u.delete(e)}#ee(e){return{id:e.id,type:e.type,setConfig:t=>{this.#te(e,t)},addReaction:t=>this.addReaction(e.id,{...t,layer:e.id}),removeReaction:e=>{this.removeReaction(e)},remove:()=>{this.removeLayer(e.id)}}}#te(e,t){if(t.orderId!==void 0){let n=t.orderId;xb(n)?n!==e.orderId&&(e.orderId=n,e.config.orderId=n,this.#Z(),this.#se(),this.#Y(),this.#Q()):e.orderErrorLogged||(e.orderErrorLogged=!0,this.#Ie(Sb(n,e.id),e.id))}t.params!==void 0&&(e.config.params=t.params,e.rawParams=vo(e.definition,t.params)),t.paint!==void 0&&(e.config.paint=t.paint,e.rawPaint=yo(e.definition.paint,t.paint)),t.transform!==void 0&&(e.transform=Tb(t.transform,e.lockedDimensions),e.config.transform=t.transform),t.effects!==void 0&&(e.effects=Cb(t.effects),e.config.effects=t.effects);let n=!1;if(t.outline!==void 0&&(e.config.outline=t.outline,e.outline=va(t.outline),n=!0),t.preAnalysis!==void 0&&(e.config.preAnalysis=t.preAnalysis),t.visible!==void 0&&(e.visible=t.visible,n=!0,this.#se()),n&&(this.#J(),this.#Y(),this.#xe()),t.view!==void 0&&(e.config.view=t.view,e.rawView=bo(e.definition.view,t.view),wo(e.spectrum,this.#t,e.definition.data,e.rawView)),t.reactions!==void 0){for(let[t,n]of[...this.#u.entries()])n.layerId===e.id&&this.#u.delete(t);for(let n of t.reactions)this.addReaction(e.id,n)}}#ne=()=>{if(!(!this.#b||this.#x)){if(!this.#S){let e=i8();try{this.frame(e)}catch(e){this.#Ie(e)}}this.#b&&(this.#w=requestAnimationFrame(this.#ne))}};frame(e=i8()){if(this.#x)return;let t=db(i8),n=Number.isFinite(this.#E)?Math.min(.25,Math.max(0,e-this.#E)):0;this.#E=e;let r=e-this.#M;this.#t.pull(e);let i=[];for(let e of this.#X()){if(!e.visible)continue;let t=null;try{t=this.#le(e,r,n)}catch(t){this.#Ie(t,e.id)}t&&i.push(t)}let a=i.length;this.#ce(a);for(let e=0;e<a;e+=1){let t=i[e].live,n=t.resolvedTransform,r=t.rig,o=this.#ae(e,a);r.position.set(n.centerX,this.#g-n.centerY,o),r.scale.set(n.width*(n.mirrorX?-1:1),n.height*(n.mirrorY?-1:1),1),r.rotation.z=-n.rotation*Math.PI/180;let s=this.#oe(t,e),c=wb(t.resolvedEffects);if(t.effectActive=c,ub(r,c?1:n.opacity,c?`normal`:n.blend),c){let e=this.#ue(t);if(e){let i=this.#r.getDrawingBufferSize(new G),a=Math.max(2,Math.round(i.x)),c=Math.max(2,Math.round(i.y));(e.width!==a||e.height!==c)&&(e.width=a,e.height=c,e.target.setSize(a,c)),r.visible=!0,r.position.set(n.centerX,this.#g-n.centerY,0),r.updateMatrixWorld(!0),r.parent!==this.#s&&this.#s.add(r),this.#r.setRenderTarget(e.target),this.#r.setClearColor(0,0),this.#r.clear(!0,!0,!0),this.#r.render(this.#s,this.#o),this.#r.setRenderTarget(null),this.#i.add(r),r.position.z=o,r.visible=!1;let l=e.material;l.uniforms.uDiffuse.value=e.target.texture,l.uniforms.uTexel.value.set(1/a,1/c),l.uniforms.uBlur.value=Math.min(t.resolvedEffects.blur,60)*this.#_,l.uniforms.uHue.value=t.resolvedEffects.hue*Math.PI/180,l.uniforms.uBrightness.value=t.resolvedEffects.brightness,l.uniforms.uSaturation.value=t.resolvedEffects.saturation,l.uniforms.uOpacity.value=n.opacity,lb(l,n.blend),l.transparent=!0,e.mesh.position.set(this.#h/2,this.#g/2,o),e.mesh.scale.set(this.#h,this.#g,1),e.mesh.renderOrder=s,e.mesh.parent!==this.#i&&this.#i.add(e.mesh)}}else t.effectRuntime?.mesh.parent===this.#i&&this.#i.remove(t.effectRuntime.mesh);!c&&r.parent!==this.#i&&this.#i.add(r)}for(let e of this.#X())e.visible?e.effectActive?e.rig.visible=!1:(e.rig.visible=!0,e.effectRuntime?.mesh.parent===this.#i&&this.#i.remove(e.effectRuntime.mesh)):(e.rig.visible=!1,e.effectRuntime?.mesh.parent===this.#i&&this.#i.remove(e.effectRuntime.mesh));this.#r.setRenderTarget(null),this.#r.setClearColor(0,0),this.#r.clear(!0,!0,!0),this.#r.render(this.#i,this.#a),this.#y=!0,(this.#I>0||this.#F.length>0)&&this.#Y(),this.#D+=1;let o=t();this.#O=fb(this.#O,o)}#re(){let e=0;for(let t of this.#X())t.visible&&(e+=1);return e}#ie(e){let t=Math.max(1,Math.min(this.#h,this.#g)),n=t*.24,r=t*1.1;return Math.min(n,r/Math.max(1,e-1))}#ae(e,t){if(!this.#C.enabled||t<=1)return 0;let n=this.#ie(t);return(e-(t-1)/2)*n}#oe(e,t){let n=(t+1)*pb;return mb(e.rig,n),e.effectRuntime&&(e.effectRuntime.mesh.renderOrder=n),n}#se(){let e=this.#re(),t=0;for(let n of this.#X()){if(!n.visible){this.#oe(n,0),n.rig.position.z=0;continue}let r=t;t+=1;let i=this.#oe(n,r),a=this.#ae(r,e);n.rig.position.z=a,n.effectRuntime&&(n.effectRuntime.mesh.renderOrder=i,n.effectRuntime.mesh.position.set(this.#h/2,this.#g/2,a))}}#ce(e){let t=this.#h,n=this.#g,r=this.#C;if(!r.enabled){this.#a.position.set(0,0,1e3),this.#a.up.set(0,1,0),this.#a.quaternion.identity(),this.#a.left=0,this.#a.right=t,this.#a.top=n,this.#a.bottom=0,this.#a.near=.1,this.#a.far=5e3,this.#a.updateProjectionMatrix(),this.#a.updateMatrixWorld(!0);return}let i=this.#ie(Math.max(1,e))*Math.max(0,e-1),a=new K(t/2,n/2,0),o=bs(r.angle.yaw,r.angle.pitch),s=new K(o.x,o.y,o.z).normalize(),c=Math.max(t,n,1)*2.4+i*1.5;this.#a.position.copy(a).addScaledVector(s,c),this.#a.up.set(0,1,0),this.#a.lookAt(a),this.#a.updateMatrixWorld(!0);let l=new hf().copy(this.#a.matrixWorld).invert(),u=new K,d=i/2,f=1/0,p=-1/0,m=1/0,h=-1/0,g=1/0,_=-1/0;for(let e of[0,t])for(let t of[0,n])for(let n of[-d,d])u.set(e,t,n).applyMatrix4(l),f=Math.min(f,u.x),p=Math.max(p,u.x),m=Math.min(m,u.y),h=Math.max(h,u.y),g=Math.min(g,u.z),_=Math.max(_,u.z);let v=(p-f)*.06+8,y=(h-m)*.06+8,b=Math.max(10,c*.05),x=f-v,S=p+v,C=m-y,w=h+y,T=(x+S)/2,E=(C+w)/2,D=(S-x)/2,O=(w-C)/2;this.#a.left=T-D/r.zoom,this.#a.right=T+D/r.zoom,this.#a.top=E+O/r.zoom,this.#a.bottom=E-O/r.zoom,this.#a.near=Math.max(.1,-_-b),this.#a.far=Math.max(this.#a.near+1,-g+b),this.#a.updateProjectionMatrix(),this.#a.updateMatrixWorld(!0)}#le(e,t,n){let r=e.lockedDimensions,i=di(e.transform,r),a=typeof i.mirror==`boolean`?{x:i.mirror,y:i.mirror}:{x:!!i.mirror?.x,y:!!i.mirror?.y},o={anchor:i.anchor??`center`,x:i.x??0,y:i.y??0,width:i.width??`100%`,height:i.height??`100%`,size:i.size??`100%`,scaleX:1,scaleY:1,rotation:bb(i.rotation,0),opacity:Math.min(1,Math.max(0,bb(i.opacity,1))),mirrorX:a.x,mirrorY:a.y,blend:i.blend??`normal`},s={...e.effects},c=xo(e.rawParams),l=xo(e.rawPaint),u=!1;for(let t of this.#u.values()){if(t.layerId!==e.id)continue;let i=t.reaction,a=i.signals;if(a.length===0)continue;let d=t.rawValues;for(let e=0;e<a.length;e+=1)d[e]=this.#t.getSignal(a[e].signal);let f=ir(i,d,n,t.states),p=t.target,m=i.mode;if(p.kind===`transform`)switch(p.property){case`scale`:{let e=nr(o.scaleX,f,m);o.scaleX=e,o.scaleY=r?e:nr(o.scaleY,f,m);break}case`scale.x`:r||(o.scaleX=nr(o.scaleX,f,m));break;case`scale.y`:r||(o.scaleY=nr(o.scaleY,f,m));break;case`x`:o.x=Eb(o.x,f,m,0);break;case`y`:o.y=Eb(o.y,f,m,0);break;case`width`:r||(o.width=Eb(o.width,f,m,`100%`));break;case`height`:r||(o.height=Eb(o.height,f,m,`100%`));break;case`size`:r&&(o.size=Eb(o.size,f,m,`100%`));break;case`rotation`:o.rotation=nr(o.rotation,f,m);break;case`opacity`:o.opacity=e8(nr(o.opacity,f,m))}else if(p.kind===`effects`)p.property===`blur`?s.blur=Math.min(100,Math.max(0,nr(s.blur,f,m))):p.property===`hue`?s.hue=nr(s.hue,f,m):p.property===`brightness`?s.brightness=nr(s.brightness,f,m):p.property===`saturation`&&(s.saturation=nr(s.saturation,f,m));else if(p.kind===`paint`){let e=nr(wn(l,p.property)??0,f,m);Tn(l,p.property,e)&&(u=!0)}else if(p.kind===`param`){let e=nr(wn(c,p.property)??0,f,m);Tn(c,p.property,e)}}u&&N(l);let d=pi(r?{anchor:o.anchor,x:o.x,y:o.y,size:o.size,rotation:o.rotation,mirror:{x:o.mirrorX,y:o.mirrorY},opacity:o.opacity,blend:o.blend}:{anchor:o.anchor,x:o.x,y:o.y,width:o.width,height:o.height,rotation:o.rotation,mirror:{x:o.mirrorX,y:o.mirrorY},opacity:o.opacity,blend:o.blend},{width:this.#h,height:this.#g},{lockedDimensions:r,scaleX:o.scaleX,scaleY:o.scaleY}),f=Cb(s),p=wb(f);e.resolvedTransform=d,e.resolvedEffects=f;let m=e.config.preAnalysis===void 0?this.#t.preAnalysis:e.config.preAnalysis,h=bb(m?.beat?.bpm,0),g=this.#t.playhead,_=p?{...d,opacity:1}:d,v={spectrum:e.spectrum.view?.readings??null,view:e.rawView,params:c,paint:l,transform:_,effects:f,width:d.width,height:d.height,aspect:d.width/Math.max(1,d.height),time:t,dt:n,frame:this.#D,layerId:e.id,preAnalysis:m,playhead:g,playing:this.#t.playing,bpm:h,signal:e=>this.#t.getSignal(e),waveformSnapshot:e=>this.#t.waveformSnapshot(e),waveformRaw:e=>this.#t.waveformRaw(e),waveformWindow:e=>this.#t.waveformWindow({...e,preAnalysis:e?.preAnalysis===void 0?m:e.preAnalysis})};return e.instance.update(v),{live:e,frame:v}}#ue(e){if(e.effectRuntime)return e.effectRuntime;let t=new a1({vertexShader:`
				varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,fragmentShader:yb,uniforms:{uDiffuse:{value:null},uTexel:{value:new G(.5,.5)},uBlur:{value:0},uHue:{value:0},uBrightness:{value:0},uSaturation:{value:1},uOpacity:{value:1}},transparent:!0,depthTest:!1,depthWrite:!1,toneMapped:!1}),n=new ff(2,2,{minFilter:rc,magFilter:rc,format:xc,type:oc,depthBuffer:!1,stencilBuffer:!1}),r=new gg(this.#c,t);r.frustumCulled=!1;let i=this.#r.getDrawingBufferSize(new G);return e.effectRuntime={target:n,width:Math.max(2,Math.round(i.x)),height:Math.max(2,Math.round(i.y)),material:t,mesh:r},e.effectRuntime.target.setSize(e.effectRuntime.width,e.effectRuntime.height),e.effectRuntime}#de(e){let t=e.effectRuntime;t&&(t.mesh.parent&&t.mesh.parent.remove(t.mesh),t.target.dispose(),t.material.dispose(),e.effectRuntime=null)}#fe(e){this.#H={shiftKey:!!e.shiftKey,ctrlKey:!!e.ctrlKey,altKey:!!e.altKey,metaKey:!!e.metaKey}}#pe(e,t,n){return e.outline?.resizeCursor===!0?Ti(t.corners,n):`body`}#me(e){if(!e||!this.#U)return null;let t=this.hitTestAll(e.x,e.y)[0];if(!t)return null;let n=this.#l.get(t.id);if(!n||n.outline?.resizeCursor!==!0)return null;let r=Ti(t.corners,e);return r===`body`?null:ta(r,t.corners)}#he(e){try{let t=this.#e;typeof t.setPointerCapture==`function`&&t.setPointerCapture(e)}catch{}}#ge(e){try{let t=this.#e;typeof t.releasePointerCapture==`function`&&t.releasePointerCapture(e)}catch{}}#_e(e,t,n,r,i){return{kind:e.kind,phase:t,layerId:e.layerId,region:e.region,pointerId:e.pointerId,pointerType:e.pointerType,x:n,y:r,hit:e.hit,start:{...e.startBox},box:{...i},guides:e.guides.map(e=>({...e})),locked:e.locked}}#ve(e,t){let n=e===`move`?this.#R:this.#z;for(let e of[...n])e(t)}#ye(e,t,n){let r={...e.geometry,scene:{width:this.#h,height:this.#g},locked:e.locked},i=e.pointerStart,a={x:t,y:n};return e.kind===`move`?da({box:e.startBox,geometry:r,from:i,to:a,locked:e.locked}):fa({box:e.startBox,geometry:r,region:e.region,from:i,to:a,locked:e.locked})}#be(){let e=this.#V;e&&(this.#V=null,e.started&&(this.#ve(e.kind,this.#_e(e,`cancel`,e.lastX,e.lastY,e.box)),this.#ge(e.pointerId)),this.#xe())}#xe(){let e=this.#e.style;if(!e)return;let t=this.#C,n;n=this.#G?`grabbing`:t.enabled&&t.rotate&&(t.rotateButton.includes(`left`)||this.#U&&ms(t.rotateButton,this.#H))?`grab`:this.#me(this.#W)||(t.enabled&&t.zoomControl?`zoom-in`:`default`),e.cursor!==n&&(e.cursor=n);let r=t.enabled&&(t.rotate||t.zoomControl)?`none`:``;e.touchAction!==r&&(e.touchAction=r)}#Se(e){let t=typeof e.clientX==`number`&&Number.isFinite(e.clientX)?e.clientX:0,n=typeof e.clientY==`number`&&Number.isFinite(e.clientY)?e.clientY:0,r=null;try{typeof this.#e.getBoundingClientRect==`function`&&(r=this.#e.getBoundingClientRect())}catch{r=null}if(r&&r.width>0&&r.height>0)return{x:(t-r.left)*(this.#h/r.width),y:(n-r.top)*(this.#g/r.height)};let i=e;return{x:typeof i.offsetX==`number`&&Number.isFinite(i.offsetX)?i.offsetX:t,y:typeof i.offsetY==`number`&&Number.isFinite(i.offsetY)?i.offsetY:n}}#Ce(e,t,n,r,i){let a=typeof t.clientX==`number`&&Number.isFinite(t.clientX)?t.clientX:0,o=typeof t.clientY==`number`&&Number.isFinite(t.clientY)?t.clientY:0;return{type:e,layer:n[0]??null,hits:n,x:r,y:i,clientX:a,clientY:o,pointerId:typeof t.pointerId==`number`&&Number.isFinite(t.pointerId)?t.pointerId:0,pointerType:typeof t.pointerType==`string`?t.pointerType:``,button:typeof t.button==`number`&&Number.isFinite(t.button)?t.button:0,buttons:typeof t.buttons==`number`&&Number.isFinite(t.buttons)?t.buttons:0,shiftKey:!!t.shiftKey,ctrlKey:!!t.ctrlKey,altKey:!!t.altKey,metaKey:!!t.metaKey,originalEvent:t}}#we(e){for(let t of[...this.#L])t(e)}#Te(e,t,n,r){let i=t[0]?.id??null;if(i===this.#B)return;let a=this.#B;this.#B=i,a!==null&&this.#we(this.#Ce(`pointerleave`,e,t,n,r)),i!==null&&this.#we(this.#Ce(`pointerenter`,e,t,n,r))}#Ee=e=>{if(this.#x)return;this.#fe(e);let{x:t,y:n}=this.#Se(e);this.#U=!0,this.#W={x:t,y:n};let r=this.hitTestAll(t,n);this.#we(this.#Ce(`pointerdown`,e,r,t,n));let i=typeof e.pointerId==`number`&&Number.isFinite(e.pointerId)?e.pointerId:0;if(this.#V&&this.#V.pointerId!==i||this.#G&&this.#G.pointerId!==i){this.#xe();return}let a=this.#C,o=typeof e.pointerType==`string`?e.pointerType:``,s=typeof e.button==`number`&&Number.isFinite(e.button)?e.button:0;if(a.enabled&&a.rotate&&!this.#G&&!this.#V&&o===`mouse`&&ps(a.rotateButton,{button:s,shiftKey:!!e.shiftKey,ctrlKey:!!e.ctrlKey,altKey:!!e.altKey}))this.#G={pointerId:i,lastClientX:e.clientX,lastClientY:e.clientY},this.#he(i),typeof e.preventDefault==`function`&&e.preventDefault(),this.#xe();else{if(!this.#V&&!this.#G&&s===0){let e=r[0];if(e){let r=this.#l.get(e.id);if(r&&r.visible){let a=r.lockedDimensions,s=this.#pe(r,e,{x:t,y:n}),c=s!==`body`&&this.#z.size>0?`resize`:this.#R.size>0?`move`:null;if(c){let l=vi(r.transform,a);this.#V={kind:c,pointerId:i,pointerType:o,layerId:r.id,region:s,startBox:l,box:l,guides:[],hit:e,pointerStart:{x:t,y:n},geometry:{corners:e.corners,width:e.width,height:e.height,rotation:r.resolvedTransform.rotation,scene:{width:this.#h,height:this.#g},locked:a},locked:a,started:!1,lastX:t,lastY:n}}}}}this.#xe()}};#De=e=>{if(this.#x)return;this.#fe(e);let{x:t,y:n}=this.#Se(e);this.#U=!0,this.#W={x:t,y:n};let r=this.hitTestAll(t,n);this.#Te(e,r,t,n),this.#we(this.#Ce(`pointermove`,e,r,t,n));let i=this.#G;if(i&&e.pointerId===i.pointerId){let t=e.clientX-i.lastClientX,n=e.clientY-i.lastClientY;i.lastClientX=e.clientX,i.lastClientY=e.clientY,typeof e.preventDefault==`function`&&e.preventDefault(),Number.isFinite(t)&&Number.isFinite(n)&&this.rotateView(t*.3,n*.3)}let a=this.#V;if(a&&e.pointerId===a.pointerId){if(a.lastX=t,a.lastY=n,a.started){let e=this.#ye(a,t,n);a.box=e.box,a.guides=e.guides,this.#ve(a.kind,this.#_e(a,`change`,t,n,e.box))}else if(Math.hypot(t-a.pointerStart.x,n-a.pointerStart.y)>5){a.started=!0;let e=this.#ye(a,t,n);a.box=e.box,a.guides=e.guides,this.#he(a.pointerId),this.#ve(a.kind,this.#_e(a,`start`,t,n,e.box))}}this.#xe()};#Oe(e,t,n){if(this.#x)return;this.#fe(e);let{x:r,y:i}=this.#Se(e);this.#W={x:r,y:i};let a=this.hitTestAll(r,i);this.#we(this.#Ce(t,e,a,r,i)),this.#G&&e.pointerId===this.#G.pointerId&&this.#$();let o=this.#V;if(o&&e.pointerId===o.pointerId){if(o.lastX=r,o.lastY=i,o.started){let e=this.#ye(o,r,i);o.box=e.box,o.guides=e.guides}let e=o.box,t=o.started;this.#V=null,t&&(this.#ve(o.kind,this.#_e(o,n,r,i,e)),this.#ge(o.pointerId)),this.#xe()}}#ke=e=>{this.#Oe(e,`pointerup`,`end`)};#Ae=e=>{this.#Oe(e,`pointerup`,`cancel`)};#je=e=>{if(this.#x)return;let t=typeof e.pointerId==`number`&&Number.isFinite(e.pointerId)?e.pointerId:0,n=this.#V;n&&n.started&&n.pointerId===t&&(this.#V=null,this.#ve(n.kind,this.#_e(n,`cancel`,n.lastX,n.lastY,n.box)),this.#ge(n.pointerId),this.#xe())};#Me=e=>{this.#x||(this.#fe(e),e.key===`Escape`&&this.#V?this.#be():this.#xe())};#Ne=e=>{this.#x||(this.#fe(e),this.#xe())};#Pe=e=>{if(this.#x)return;let{x:t,y:n}=this.#Se(e);this.#U=!1,this.#W=null;let r=this.#B;this.#B=null,r!==null&&this.#we(this.#Ce(`pointerleave`,e,[],t,n)),this.#xe()};#Fe=e=>{if(this.#x)return;let t=this.#C;if(!t.enabled||!t.zoomControl)return;typeof e.preventDefault==`function`&&e.preventDefault();let n=e.deltaMode===1?16:e.deltaMode===2?this.#g:1,r=typeof e.deltaY==`number`&&Number.isFinite(e.deltaY)?e.deltaY:0,i=Math.exp(-r*n*.0015);Number.isFinite(i)&&i>0&&this.zoomView(i)};#Ie(e,t){if(this.#A){this.#A(e,t);return}let n=t?this.#l.get(t):void 0;if(n){if(n.errorLogged)return;n.errorLogged=!0}console.error(`[kymo] scene frame error`,t??``,e)}#Le=e=>{e.preventDefault(),this.#S=!0};#Re=()=>{this.#S=!1};dispose(){if(this.#x)return;this.#x=!0,this.stop(),this.#T?.disconnect(),this.#T=null,this.#e.removeEventListener(`webglcontextlost`,this.#Le),this.#e.removeEventListener(`webglcontextrestored`,this.#Re),this.#e.removeEventListener(`pointerdown`,this.#Ee),this.#e.removeEventListener(`pointermove`,this.#De),this.#e.removeEventListener(`pointerup`,this.#ke),this.#e.removeEventListener(`pointercancel`,this.#Ae),this.#e.removeEventListener(`pointerleave`,this.#Pe),this.#e.removeEventListener(`lostpointercapture`,this.#je),this.#e.removeEventListener(`wheel`,this.#Fe),typeof window<`u`&&typeof window.removeEventListener==`function`&&(window.removeEventListener(`keydown`,this.#Me),window.removeEventListener(`keyup`,this.#Ne)),this.#be(),this.#$(),this.#B=null,this.#U=!1,this.#W=null,this.#L.clear(),this.#R.clear(),this.#z.clear();let e=this.#e.style;e&&(e.touchAction=``,e.cursor=`default`);for(let e of[...this.#l.keys()])this.removeLayer(e);if(this.#Z(),this.#P.size>0)for(let e of[...this.#P])e([]);this.#P.clear(),this.#F=``,this.#I=0,this.#u.clear(),this.#c.dispose(),this.#r.dispose(),this.#r.forceContextLoss()}};function n8(e){return e.map(e=>`${e.scope===`scene`?`scene`:`layer`}:${e.layerId}:${e.type}:${e.centerX.toFixed(3)}:${e.centerY.toFixed(3)}:${e.width.toFixed(3)}:${e.height.toFixed(3)}:${e.rotation.toFixed(3)}:${e.corners.map(e=>`${e.x.toFixed(3)},${e.y.toFixed(3)}`).join(`;`)}:${e.style}:${e.thickness}:${e.color}:${e.resizeCursor?`1`:`0`}`).join(`|`)}function r8(e,t){return e.enabled===t.enabled&&e.angle.yaw===t.angle.yaw&&e.angle.pitch===t.angle.pitch&&e.zoom===t.zoom&&e.rotate===t.rotate&&e.zoomControl===t.zoomControl&&ds(e.rotateButton,t.rotateButton)}function i8(){return typeof performance<`u`&&typeof performance.now==`function`?performance.now()/1e3:Date.now()/1e3}function a8(e){let t=new gg(new C_(1,1),e);return t.frustumCulled=!1,t}function o8(e=.8){let t=document.createElement(`canvas`),n=t.getContext(`2d`),r=new v_(t);r.minFilter=rc,r.magFilter=rc,r.generateMipmaps=!1,r.colorSpace=yu;let i=new ig({map:r,transparent:!0,opacity:e,depthTest:!1,depthWrite:!1,toneMapped:!1}),a=new gg(new C_(1,1),i);return a.frustumCulled=!1,a.userData.localOrder=1,{mesh:a,texture:r,redraw(e,i,a){let o=Math.min(2,Math.max(1,window.devicePixelRatio||1)),s=Math.max(2,Math.round(e*o)),c=Math.max(2,Math.round(i*o));(t.width!==s||t.height!==c)&&(t.width=s,t.height=c),n&&(n.setTransform(1,0,0,1,0,0),n.clearRect(0,0,t.width,t.height),n.setTransform(o,0,0,o,0,0),a(n,e,i),r.needsUpdate=!0)},dispose(){r.dispose(),i.dispose(),a.geometry.dispose()}}}function s8(e,t,n=``){return`${Math.round(e)}x${Math.round(t)}|${String(n)}`}function Z(e){return typeof e==`object`&&e&&!Array.isArray(e)?e:{}}function Q(e,t,n,r){return Math.min(r,Math.max(n,typeof e==`number`&&Number.isFinite(e)?e:t))}function c8(e,t){return typeof e==`boolean`?e:t}function l8(e,t,n){return typeof e==`string`&&t.includes(e)?e:n}function u8(e){return te(e.palette)}function $(e,t,n,r){return ee(e,t,n,r)}var d8=`
	${tb}
	uniform sampler2D uVideo;
	uniform sampler2D uGradient;
	uniform sampler2D uTint;
	uniform float uHasVideo;
	uniform float uRipple;
	uniform float uSpeed;
	uniform float uStrength;
	uniform float uTime;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	float hash(vec2 p) {
		return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
	}

	float noise(vec2 p) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		f = f * f * (3.0 - 2.0 * f);
		return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
	}

	vec4 procedural(vec2 uv) {
		float t = uTime * 0.12 * max(uSpeed, 0.05);
		float n = noise(uv * 3.0 + vec2(t, t * 0.7)) * 0.6 + noise(uv * 6.0 - vec2(t * 0.6, t)) * 0.4;
		float band = smoothstep(0.15, 0.85, n);
		vec4 a = rampAt(uGradient, 0.15);
		vec4 b = rampAt(uGradient, 0.85);
		vec4 c = rampAt(uGradient, fract(uv.x * 0.7 + n * 0.4 + t * 0.15));
		vec3 rgb = mix(mix(a.rgb, b.rgb, band), c.rgb, 0.35) * 0.75;
		float alpha = mix(mix(a.a, b.a, band), c.a, 0.35);
		return vec4(rgb, alpha);
	}

	void main() {
		float aspect = max(uSize.x, 1.0) / max(uSize.y, 1.0);
		vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
		float dist = length(p);
		float phase = dist * 34.0 - uTime * 2.4 * max(uSpeed, 0.01);
		float wave = sin(phase) * 0.018 * uRipple * uStrength;
		float swirl = sin(vUv.y * 11.0 + uTime * 0.8 * uSpeed) * 0.004 * uRipple;
		vec2 dir = dist > 0.0001 ? p / dist : vec2(0.0);
		vec2 uv = vUv + dir * wave * (0.5 + dist) + vec2(swirl, -swirl * 0.5);
		uv = clamp(uv, vec2(0.001), vec2(0.999));

		vec3 col;
		float alpha;
		if (uHasVideo > 0.5) {
			vec3 base = texture2D(uVideo, uv).rgb;
			float vignette = smoothstep(1.15, 0.25, dist);
			col = base * (0.72 + 0.28 * vignette);
			alpha = 1.0;
		} else {
			vec4 fallback = procedural(uv);
			col = fallback.rgb;
			alpha = fallback.a;
		}
		vec4 tint = rampAt(uTint, 0.0);
		// Subtle ripple shading independent of source content.
		col += tint.rgb * tint.a * (0.5 + 0.5 * sin(phase + 1.2)) * uRipple * uStrength * 0.45;
		gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(uOpacity * alpha, 0.0, 1.0));
	}
`;function f8(e){return typeof e==`string`?e.trim():``}var p8={gradient:M([`#8f9df9`,`#5b70f0`]),tint:L(`#0d121f`)},m8=po({type:`video`,name:`Video`,description:`Video layer with an optional video src, shader ripple and procedural gradient fallback.`,defaults:{ripple:.5,speed:1,strength:1,src:``},validate(e){let t=Z(e);return{ripple:Q(t.ripple,.5,0,2),speed:Q(t.speed,1,0,4),strength:Q(t.strength,1,0,2),src:f8(t.src)}},paint:{defaults:p8,validate:function(e){let t=Z(e),n=u8(t);return{gradient:$(t.gradient,n,[`gradient`,`background`,`foreground`],p8.gradient),tint:$(t.tint,n,[`tint`],p8.tint)}},resolve:function(e){return{gradient:P(e.gradient,p8.gradient),tint:P(e.tint,p8.tint)}}},anchors:[`center`],cost:`medium`,params:{ripple:{label:`Ripple`,min:0,max:2,step:.01,default:.5},speed:{label:`Speed`,min:0,max:4,step:.01,default:1},strength:{label:`Strength`,min:0,max:2,step:.01,default:1},src:{label:`Video URL`,default:``}},create(e){let t=t=>{typeof e.onError==`function`?e.onError(t):typeof console<`u`&&console.error(`[kymo] video layer error`,t)},n=ab(P(p8.gradient),64,`video-gradient`),r=ab(P(p8.tint),64,`video-tint`),i=new yg(new Uint8Array([0,0,0,255]),1,1);i.needsUpdate=!0;let a=ob(d8,{...sb(),uVideo:{value:i},uGradient:{value:n.texture},uTint:{value:r.texture},uHasVideo:{value:0},uRipple:{value:.5},uSpeed:{value:1},uStrength:{value:1}}),o=a8(a),s=null,c=null,l=``,u=null,d=!1,f=null,p=()=>{if(f===null)return;let e=f;if(f=null,s&&typeof s.cancelVideoFrameCallback==`function`)try{s.cancelVideoFrameCallback(e)}catch{}},m=()=>{if(p(),s&&u&&(s.removeEventListener(`error`,u),u=null),c&&=(c.dispose(),null),s){try{s.pause()}catch{}s.removeAttribute(`src`),s.load(),s.remove(),s=null}},h=e=>{if(typeof e.requestVideoFrameCallback!=`function`)return;let t=()=>{s===e&&(c&&(c.needsUpdate=!0),typeof e.requestVideoFrameCallback==`function`&&(f=e.requestVideoFrameCallback(t)))};f=e.requestVideoFrameCallback(t)},g=e=>{let n=f8(e);if(m(),l=n,d=!1,!n){a.uniforms.uHasVideo.value=0,a.uniforms.uVideo.value=i;return}let r=document.createElement(`video`);r.muted=!0,r.loop=!0,r.autoplay=!0,r.playsInline=!0,r.preload=`auto`,r.crossOrigin=`anonymous`,r.setAttribute(`aria-hidden`,`true`),r.style.position=`fixed`,r.style.width=`1px`,r.style.height=`1px`,r.style.opacity=`0`,r.style.pointerEvents=`none`,r.style.left=`-9999px`,s=r;let o=()=>{s===r&&(a.uniforms.uHasVideo.value=0,a.uniforms.uVideo.value=i,d||(d=!0,p(),t(Error(`Video failed to load: "${n}"`))))};u=o,r.addEventListener(`error`,o),r.src=n,document.body.appendChild(r),c=new g_(r),c.minFilter=rc,c.magFilter=rc,c.generateMipmaps=!1,c.colorSpace=yu,d?(a.uniforms.uVideo.value=i,a.uniforms.uHasVideo.value=0):(a.uniforms.uVideo.value=c,a.uniforms.uHasVideo.value=1,h(r)),r.play().catch(()=>void 0)};return{object:o,update(e){let t=e.params,i=e.paint,o=f8(t.src);o!==l&&g(o),n.update(i.gradient),r.update(i.tint),cb(a,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height}),a.uniforms.uGradient.value=n.texture,a.uniforms.uTint.value=r.texture,a.uniforms.uRipple.value=Math.max(0,t.ripple),a.uniforms.uSpeed.value=Math.max(0,t.speed),a.uniforms.uStrength.value=Math.max(0,t.strength),s&&c&&typeof s.requestVideoFrameCallback!=`function`&&s.readyState>=2&&(c.needsUpdate=!0)},dispose(){m(),i.dispose(),n.dispose(),r.dispose(),a.dispose(),o.geometry.dispose()}}}}),h8=[`cover`,`contain`,`fill`,`none`];function g8(e){return Number.isFinite(e)&&e>0?e:1}function _8(e,t,n,r,i){let a=g8(t),o=g8(n),s=g8(r),c=g8(i),l,u;if(e===`fill`)return{x:0,y:0,width:1,height:1};if(e===`contain`){let e=Math.min(a/s,o/c);l=s*e,u=c*e}else if(e===`none`)l=s,u=c;else{let e=Math.max(a/s,o/c);l=s*e,u=c*e}let d=l/a,f=u/o;return{x:(1-d)/2,y:(1-f)/2,width:d,height:f}}var v8=`
	${tb}
	uniform sampler2D uImage;
	uniform sampler2D uBorderColor;
	uniform sampler2D uShadowColor;
	uniform float uHasImage;
	uniform vec4 uImageRect;
	uniform vec2 uAreaSize;
	uniform float uRadius;
	uniform float uBorderWidth;
	uniform float uShadowBlur;
	uniform vec2 uShadowOffset;
	uniform float uShadowActive;
	uniform float uOpacity;
	uniform float uTime;
	uniform vec2 uSize;
	varying vec2 vUv;

	float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
		vec2 q = abs(p) - (halfSize - vec2(radius));
		return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
	}

	vec4 overStraight(vec4 fg, vec4 bg) {
		float alpha = fg.a + bg.a * (1.0 - fg.a);
		vec3 rgb = alpha > 0.0001
			? (fg.rgb * fg.a + bg.rgb * bg.a * (1.0 - fg.a)) / alpha
			: vec3(0.0);
		return vec4(rgb, alpha);
	}

	void main() {
		vec2 boxSize = max(uSize, vec2(1.0));
		vec2 p = (vUv - 0.5) * uAreaSize;
		vec2 halfSize = boxSize * 0.5;
		float radius = clamp(uRadius, 0.0, min(boxSize.x, boxSize.y) * 0.5);
		float d = sdRoundBox(p, halfSize, radius);
		float aa = max(fwidth(d) * 0.75, 0.0001);
		float shapeMask = 1.0 - smoothstep(-aa, aa, d);
		vec4 layer = vec4(0.0);

		if (uShadowActive > 0.5) {
			vec4 shadowRamp = rampAt(uShadowColor, 0.0);
			if (shadowRamp.a > 0.0001) {
				// Shadow offsets use CSS coordinates (positive y down); p.y is positive up.
				vec2 shadowPoint = p - vec2(uShadowOffset.x, -uShadowOffset.y);
				float shadowDistance = sdRoundBox(shadowPoint, halfSize, radius);
				float shadowCoverage = uShadowBlur > 0.001
					? 1.0 - smoothstep(-uShadowBlur, uShadowBlur, shadowDistance)
					: 1.0 - smoothstep(-aa, aa, shadowDistance);
				// Outer box shadows are clipped inside the border box; only the outside halo shows.
				float shadowMask = shadowCoverage * (1.0 - shapeMask);
				layer = vec4(shadowRamp.rgb, shadowRamp.a * shadowMask);
			}
		}

		if (uHasImage > 0.5) {
			vec2 boxUv = p / boxSize + 0.5;
			vec2 local = (boxUv - uImageRect.xy) / max(uImageRect.zw, vec2(0.0001));
			vec2 edge = min(local, vec2(1.0) - local);
			vec2 edgeAa = max(fwidth(local) * 0.75, vec2(0.0001));
			float imageMask = smoothstep(0.0, edgeAa.x, edge.x) * smoothstep(0.0, edgeAa.y, edge.y);
			imageMask *= shapeMask;
			if (imageMask > 0.0001) {
				vec4 texel = texture2D(uImage, clamp(local, 0.0, 1.0));
				layer = overStraight(vec4(texel.rgb, texel.a * imageMask), layer);
			}
		}

		if (uBorderWidth > 0.001) {
			vec4 borderRamp = rampAt(uBorderColor, 0.0);
			if (borderRamp.a > 0.0001) {
				float borderWidth = min(uBorderWidth, min(boxSize.x, boxSize.y) * 0.5);
				float inner = 1.0 - smoothstep(-aa, aa, d + borderWidth);
				float borderMask = max(0.0, shapeMask - inner);
				layer = overStraight(vec4(borderRamp.rgb, borderRamp.a * borderMask), layer);
			}
		}

		float alpha = clamp(layer.a * uOpacity, 0.0, 1.0);
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(clamp(layer.rgb, 0.0, 1.0), alpha);
	}
`,y8={borderColor:`#ffffff`,shadowColor:L(`#000000`,{opacity:.6})},b8=512,x8=100,S8=100,C8=100;function w8(e){return typeof e==`string`?e.trim():``}function T8(e){let t=e?.capabilities,n=typeof t?.getMaxAnisotropy==`function`?t.getMaxAnisotropy():1;return Number.isFinite(n)?Math.max(1,Math.min(4,n)):1}var E8=po({type:`image`,name:`Image`,description:`Image or album-art cover with fit modes, rounded corners, border and drop shadow.`,defaults:{src:``,fit:`cover`,radius:0,opacity:1,borderWidth:0,shadowBlur:0,shadowOffsetX:0,shadowOffsetY:0},validate(e){let t=Z(e);return{src:w8(t.src),fit:l8(t.fit,h8,`cover`),radius:Q(t.radius,0,0,b8),opacity:Q(t.opacity,1,0,1),borderWidth:Q(t.borderWidth,0,0,x8),shadowBlur:Q(t.shadowBlur,0,0,S8),shadowOffsetX:Q(t.shadowOffsetX,0,-100,C8),shadowOffsetY:Q(t.shadowOffsetY,0,-100,C8)}},paint:{defaults:y8,validate:function(e){let t=Z(e),n=u8(t);return{borderColor:$(t.borderColor,n,[`border`,`foreground`],y8.borderColor),shadowColor:$(t.shadowColor,n,[`shadow`],y8.shadowColor)}},resolve:function(e){return{borderColor:P(e.borderColor,y8.borderColor),shadowColor:P(e.shadowColor,y8.shadowColor)}}},anchors:[`center`,`topLeft`,`topRight`,`bottomLeft`,`bottomRight`],cost:`low`,params:{src:{label:`Image URL`,default:``},fit:{label:`Fit`,default:`cover`,options:h8},radius:{label:`Corner radius (px)`,min:0,max:b8,step:1,default:0},opacity:{label:`Opacity`,min:0,max:1,step:.01,default:1},borderWidth:{label:`Border width (px)`,min:0,max:x8,step:1,default:0},shadowBlur:{label:`Shadow blur (px)`,min:0,max:S8,step:1,default:0},shadowOffsetX:{label:`Shadow offset X (px)`,min:-100,max:C8,step:1,default:0},shadowOffsetY:{label:`Shadow offset Y (px)`,min:-100,max:C8,step:1,default:0}},create(e){let t=t=>{typeof e.onError==`function`?e.onError(t):typeof console<`u`&&console.error(`[kymo] image layer error`,t)},n=new yg(new Uint8Array([0,0,0,0]),1,1,xc,oc);n.needsUpdate=!0;let r=ab(P(y8.borderColor),64,`image-border`),i=ab(P(y8.shadowColor),64,`image-shadow`),a=ob(v8,{...sb(),uImage:{value:n},uBorderColor:{value:r.texture},uShadowColor:{value:i.texture},uHasImage:{value:0},uImageRect:{value:new uf(0,0,1,1)},uAreaSize:{value:new G(1,1)},uRadius:{value:0},uBorderWidth:{value:0},uShadowBlur:{value:0},uShadowOffset:{value:new G(0,0)},uShadowActive:{value:0}}),o=a8(a),s=``,c=0,l=null,u=null,d=null,f=0,p=0,m=!1,h=e=>{if(e){e.onload=null,e.onerror=null;try{e.removeAttribute(`src`)}catch{}}},g=()=>{let e=l;l=null,h(e)},_=()=>{let e=d;d=null,f=0,p=0,e&&e.dispose();let t=u;u=null,h(t),a.uniforms.uImage.value=n,a.uniforms.uHasImage.value=0},v=(e,t,n,r)=>{_(),d=t,u=e,f=n,p=r,a.uniforms.uImage.value=t,a.uniforms.uHasImage.value=1},y=n=>{c+=1;let r=c;if(g(),_(),s=n,!n)return;if(typeof document>`u`){t(Error(`Image layers require a browser document to load images`));return}let i=document.createElement(`img`);/^(data|blob):/i.test(n)||(i.crossOrigin=`anonymous`),i.decoding=`async`,i.onload=()=>{if(m||r!==c)return;l=null,i.onload=null,i.onerror=null;let n=i.naturalWidth||i.width||1,a=i.naturalHeight||i.height||1;try{let t=new lf(i);t.name=`image-layer-texture`,t.flipY=!0,t.wrapS=Ts,t.wrapT=Ts,t.minFilter=ac,t.magFilter=rc,t.generateMipmaps=!0,t.colorSpace=``,t.anisotropy=T8(e.renderer),t.needsUpdate=!0,v(i,t,n,a)}catch(e){h(i),t(e),_()}},i.onerror=()=>{m||r!==c||(l=null,h(i),t(Error(`Failed to load image "${n}"`)),_())},l=i;try{i.src=n}catch(e){g(),t(e),_()}};return{object:o,update(e){let t=e.params,c=e.paint,l=w8(t.src);l!==s&&y(l),r.update(c.borderColor),i.update(c.shadowColor);let u=Math.max(1,e.width),m=Math.max(1,e.height),h=t.shadowBlur>0||t.shadowOffsetX!==0||t.shadowOffsetY!==0,g=h?t.shadowBlur+Math.max(Math.abs(t.shadowOffsetX),Math.abs(t.shadowOffsetY))+1:0,_=u+g*2,v=m+g*2;o.scale.set(_/u,v/m,1);let b=_8(t.fit,u,m,d?f:1,d?p:1);cb(a,{time:e.time,opacity:e.transform.opacity*Math.max(0,Math.min(1,t.opacity)),width:u,height:m}),a.uniforms.uImage.value=d??n,a.uniforms.uHasImage.value=+!!d,a.uniforms.uImageRect.value.set(b.x,b.y,b.width,b.height),a.uniforms.uAreaSize.value.set(_,v),a.uniforms.uRadius.value=Math.max(0,t.radius),a.uniforms.uBorderWidth.value=Math.max(0,t.borderWidth),a.uniforms.uShadowBlur.value=Math.max(0,t.shadowBlur),a.uniforms.uShadowOffset.value.set(t.shadowOffsetX,t.shadowOffsetY),a.uniforms.uShadowActive.value=+!!h,a.uniforms.uBorderColor.value=r.texture,a.uniforms.uShadowColor.value=i.texture},dispose(){m=!0,c+=1,g(),_(),n.dispose(),r.dispose(),i.dispose(),a.dispose(),o.geometry.dispose()}}}});function ex(e,t=1){return Math.min(1,Math.max(0,(Number.isFinite(e)?e:0)*(Number.isFinite(t)?Math.max(0,t):1)))}function tx(e,t,n,r){let i=Number.isFinite(t)?t:0;if(!(Number.isFinite(r)&&r>0))return i;let a=Number.isFinite(e)?e:0,o=Number.isFinite(n)&&n>0?Math.min(n,.25):0;if(o<=0)return a;let s=1-Math.exp(-o/r);return a+(i-a)*s}var nx=`
	${tb}
	uniform sampler2D uTrack;
	uniform sampler2D uFill;
	uniform float uShowTrack;
	uniform float uOrientation;
	uniform float uLevel;
	uniform float uOpacity;
	varying vec2 vUv;

	void over(inout vec3 col, inout float alpha, vec3 c, float a) {
		if (a <= 0.0001) return;
		float outAlpha = a + alpha * (1.0 - a);
		if (outAlpha <= 0.0001) return;
		col = (c * a + col * alpha * (1.0 - a)) / outAlpha;
		alpha = outAlpha;
	}

	void main() {
		float coord = uOrientation > 0.5 ? vUv.y : vUv.x;
		float aa = max(fwidth(coord) * 0.75, 0.0001);
		float level = clamp(uLevel, 0.0, 1.0);
		float fillMask = 0.0;
		if (level >= 1.0) {
			fillMask = 1.0;
		} else if (level > 0.0001) {
			fillMask = 1.0 - smoothstep(level - aa, level + aa, coord);
		}

		vec3 col = vec3(0.0);
		float alpha = 0.0;
		if (uShowTrack > 0.5) {
			vec4 track = rampAt(uTrack, 0.0);
			over(col, alpha, track.rgb, track.a);
		}
		vec4 fill = rampAt(uFill, coord);
		over(col, alpha, fill.rgb, fillMask * fill.a);

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`,rx=[`horizontal`,`vertical`],ix={gain:1,minHz:20,maxHz:2e4,smoothing:.08},ax={orientation:`horizontal`,fill:`#7c8cf8`,track:{show:!0,color:L(`#e6ebff`,{opacity:.16})}},ox=po({type:`level`,name:`Level`,description:`Audio level meter driven by the analyzer energy signal with optional band bounds.`,defaults:ix,validate(e){let t=Z(e);return{gain:Q(t.gain,ix.gain,0,4),minHz:Q(t.minHz,ix.minHz,0,2e4),maxHz:Q(t.maxHz,ix.maxHz,0,2e4),smoothing:Q(t.smoothing,ix.smoothing,0,2)}},paint:{defaults:ax,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.track);return{orientation:l8(t.orientation,rx,ax.orientation),fill:$(t.fill,n,[`fill`,`level`,`accent`,`foreground`],ax.fill),track:{show:c8(r.show,ax.track.show),color:$(r.color,n,[`track`,`background`,`foreground`],ax.track.color)}}},resolve:function(e){return{orientation:e.orientation,fill:P(e.fill,ax.fill),track:{show:e.track.show,color:P(e.track.color,ax.track.color)}}}},anchors:[`center`,`bottomCenter`,`topCenter`,`leftCenter`,`rightCenter`],cost:`low`,params:{gain:{label:`Gain`,min:0,max:4,step:.01,default:1},minHz:{label:`Min frequency (Hz)`,min:0,max:2e4,step:1,default:20},maxHz:{label:`Max frequency (Hz)`,min:0,max:2e4,step:1,default:2e4},smoothing:{label:`Smoothing (seconds)`,min:0,max:2,step:.01,default:.08}},create(e){let t=ab(P(ax.track.color),64,`level-track`),n=ab(P(ax.fill),64,`level-fill`),r=ob(nx,{...sb(),uTrack:{value:t.texture},uFill:{value:n.texture},uShowTrack:{value:1},uOrientation:{value:0},uLevel:{value:0}}),i=a8(r),a=0,o=!1;return{object:i,update(e){let i=e.params,s=e.paint;t.update(s.track.color),n.update(s.fill),cb(r,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height});let c=ex(e.signal(i.minHz===ix.minHz&&i.maxHz===ix.maxHz?`energy`:{name:`energy`,params:{minHz:i.minHz,maxHz:i.maxHz}}),i.gain),l;o?l=tx(a,c,e.dt,i.smoothing):(l=c,o=!0),a=l,r.uniforms.uTrack.value=t.texture,r.uniforms.uFill.value=n.texture,r.uniforms.uShowTrack.value=+!!s.track.show,r.uniforms.uOrientation.value=+(s.orientation===`vertical`),r.uniforms.uLevel.value=l},dispose(){t.dispose(),n.dispose(),r.dispose(),i.geometry.dispose()}}}});function sx(e,t,n){return Math.min(Number.isFinite(e)?Math.max(0,e):0,Math.min(Number.isFinite(t)?Math.max(1,t):1,Number.isFinite(n)?Math.max(1,n):1)*.5)}var cx=`
	${tb}
	uniform sampler2D uFill;
	uniform float uShape;
	uniform float uCornerRadius;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		vec2 size = max(uSize, vec2(1.0));
		vec2 halfSize = size * 0.5;
		vec2 p = (vUv - 0.5) * size;
		float mask;
		if (uShape > 0.5) {
			vec2 q = p / halfSize;
			float d = length(q) - 1.0;
			float aa = max(fwidth(d), 0.0001);
			mask = clamp(0.5 - d / aa, 0.0, 1.0);
		} else {
			float r = clamp(uCornerRadius, 0.0, min(halfSize.x, halfSize.y));
			vec2 q = abs(p) - (halfSize - vec2(r));
			float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
			float aa = max(fwidth(d), 0.0001);
			mask = clamp(0.5 - d / aa, 0.0, 1.0);
		}
		vec4 fill = rampAt(uFill, clamp(vUv.x, 0.0, 1.0));
		float alpha = mask * fill.a * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(fill.rgb, clamp(alpha, 0.0, 1.0));
	}
`,lx=[`rect`,`ellipse`],ux={cornerRadius:0},dx={shape:`rect`,fill:`#7c8cf8`},fx=po({type:`shape`,name:`Shape`,description:`Anti-aliased filled rectangle or ellipse primitive with optional rounded corners.`,defaults:ux,validate(e){return{cornerRadius:Q(Z(e).cornerRadius,ux.cornerRadius,0,512)}},paint:{defaults:dx,validate:function(e){let t=Z(e),n=u8(t);return{shape:l8(t.shape,lx,dx.shape),fill:$(t.fill,n,[`fill`,`accent`,`foreground`],dx.fill)}},resolve:function(e){return{shape:e.shape,fill:P(e.fill,dx.fill)}}},anchors:[`center`,`topCenter`,`bottomCenter`,`leftCenter`,`rightCenter`,`topLeft`,`topRight`,`bottomLeft`,`bottomRight`],cost:`low`,params:{cornerRadius:{label:`Corner radius (px)`,min:0,max:512,step:1,default:0}},create(e){let t=ab(P(dx.fill),64,`shape-fill`),n=ob(cx,{...sb(),uFill:{value:t.texture},uShape:{value:0},uCornerRadius:{value:0}}),r=a8(n);return{object:r,update(e){let r=e.paint;t.update(r.fill),cb(n,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height}),n.uniforms.uFill.value=t.texture,n.uniforms.uShape.value=+(r.shape===`ellipse`),n.uniforms.uCornerRadius.value=sx(e.params.cornerRadius,e.width,e.height)},dispose(){t.dispose(),n.dispose(),r.geometry.dispose()}}}}),px=[`left`,`center`,`right`],mx=[`top`,`middle`,`bottom`];function hx(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function gx(e,t){let n=typeof e==`string`?e:``;if(n.trim().length>0)return n;let r=typeof t==`string`?t:``;return r.trim().length>0?r:``}function _x(e,t,n=0){if(e.length===0)return 0;let r=t(e),i=Number.isFinite(r)?Math.max(0,r):0,a=Array.from(e).length,o=hx(n,0);return Math.max(0,i+o*Math.max(0,a-1))}function vx(e,t,n){let r=[],i=``;for(let a of Array.from(e)){let e=i+a;i.length>0&&n(e)>t?(r.push(i),i=a):i=e}return i.length>0&&r.push(i),r}function yx(e,t,n){if(e.trim().length===0)return[``];let r=e.trim().split(/\s+/),i=[],a=``,o=e=>{if(a.length===0){if(n(e)<=t){a=e;return}let r=vx(e,t,n);for(let e=0;e<r.length-1;e+=1)i.push(r[e]??``);a=r[r.length-1]??``;return}let r=`${a} ${e}`;if(n(r)<=t){a=r;return}if(i.push(a),a=``,n(e)<=t){a=e;return}let o=vx(e,t,n);for(let e=0;e<o.length-1;e+=1)i.push(o[e]??``);a=o[o.length-1]??``};for(let e of r)o(e);return a.length>0&&i.push(a),i.length>0?i:[``]}function bx(e,t,n,r=0){if(e.length===0)return[];let i=Math.max(1,hx(t,1)),a=e=>_x(e,n,r),o=e.replace(/\r\n?/g,`
`).split(`
`),s=[];for(let e of o)s.push(...yx(e,i,a));return s}function xx(e){let t=Math.max(1,hx(e.width,1)),n=Math.max(1,hx(e.height,1)),r=Math.max(1,hx(e.fontSize,16)),i=Math.max(.1,hx(e.lineHeight,1.2)),a=hx(e.letterSpacing,0),o=function(e,t,n){return Math.min(n,Math.max(t,e))}(hx(e.maxWidth,.9),.05,1),s=px.includes(e.align)?e.align:`center`,c=mx.includes(e.verticalAlign)?e.verticalAlign:`middle`,l=Math.max(1,t*o),u=Math.max(1,r*i),d=bx(e.text,l,e.measure,a),f=d.length*u,p=c===`top`?0:c===`middle`?(n-f)/2:n-f,m=(t-l)/2,h=m+l;return{lines:d.map((t,n)=>{let r=_x(t,e.measure,a);return{text:t,width:r,left:s===`left`?m:s===`center`?m+(l-r)/2:h-r,x:s===`left`?m:s===`center`?m+l/2:h,y:p+u*(n+.5)}}),lineHeight:u,blockHeight:f,top:p,maxWidth:l,align:s,verticalAlign:c}}var Sx=`
	${tb}
	uniform sampler2D uText;
	uniform sampler2D uForeground;
	uniform float uOpacity;
	varying vec2 vUv;

	void main() {
		float mask = texture2D(uText, vUv).a;
		vec4 foreground = rampAt(uForeground, vUv.x);
		float alpha = mask * foreground.a * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(foreground.rgb, clamp(alpha, 0.0, 1.0));
	}
`,Cx={text:``,placeholder:`Text`,fontFamily:`ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`,fontSize:48,fontWeight:600,lineHeight:1.2,letterSpacing:0,maxWidth:.9,align:`center`,verticalAlign:`middle`},wx={foreground:L(`#f4f6ff`),opacity:1};function Tx(e){let t=typeof window<`u`?window.devicePixelRatio:1;if(e&&typeof e.getPixelRatio==`function`)try{t=e.getPixelRatio()}catch{}return Math.min(2,Math.max(1,typeof t==`number`&&Number.isFinite(t)?t:1))}var Ex=po({type:`text`,name:`Text`,description:`User-supplied text with wrapping, alignment and color or gradient styling.`,defaults:Cx,validate(e){let t=Z(e),n=typeof t.fontFamily==`string`?t.fontFamily.trim():``;return{text:typeof t.text==`string`?t.text:Cx.text,placeholder:typeof t.placeholder==`string`?t.placeholder:Cx.placeholder,fontFamily:n.length>0?n:Cx.fontFamily,fontSize:Q(t.fontSize,Cx.fontSize,4,512),fontWeight:Q(t.fontWeight,Cx.fontWeight,100,900),lineHeight:Q(t.lineHeight,Cx.lineHeight,.5,4),letterSpacing:Q(t.letterSpacing,Cx.letterSpacing,-20,100),maxWidth:Q(t.maxWidth,Cx.maxWidth,.05,1),align:l8(t.align,px,Cx.align),verticalAlign:l8(t.verticalAlign,mx,Cx.verticalAlign)}},paint:{defaults:wx,validate:function(e){let t=Z(e),n=u8(t);return{foreground:$(t.foreground,n,[`foreground`,`text`,`accent`],wx.foreground),opacity:Q(t.opacity,wx.opacity,0,1)}},resolve:function(e){return{foreground:P(e.foreground,wx.foreground),opacity:e.opacity}}},anchors:[`center`,`topCenter`,`bottomCenter`,`topLeft`,`topRight`,`bottomLeft`,`bottomRight`],cost:`low`,params:{text:{label:`Text`,default:Cx.text},placeholder:{label:`Placeholder`,default:Cx.placeholder},fontFamily:{label:`Font family`,default:Cx.fontFamily},fontSize:{label:`Font size`,min:4,max:512,step:1,default:Cx.fontSize},fontWeight:{label:`Font weight`,min:100,max:900,step:100,default:Cx.fontWeight},lineHeight:{label:`Line height`,min:.5,max:4,step:.05,default:Cx.lineHeight},letterSpacing:{label:`Letter spacing`,min:-20,max:100,step:.1,default:Cx.letterSpacing},maxWidth:{label:`Max width`,min:.05,max:1,step:.01,default:Cx.maxWidth},align:{label:`Horizontal align`,options:px,default:Cx.align},verticalAlign:{label:`Vertical align`,options:mx,default:Cx.verticalAlign}},create(e){let t=e.renderer??null,n=document.createElement(`canvas`),r=n.getContext(`2d`),i=new v_(n);i.minFilter=rc,i.magFilter=rc,i.generateMipmaps=!1,i.colorSpace=yu;let a=ab(P(wx.foreground),64,`text-foreground`),o=ob(Sx,{...sb(),uText:{value:i},uForeground:{value:a.texture}}),s=a8(o);s.visible=!1;let c=``,l=(e,t,a,o,s)=>{if(!r)return;let c=Math.max(2,Math.round(e*s)),l=Math.max(2,Math.round(t*s));(n.width!==c||n.height!==l)&&(n.width=c,n.height=l),r.setTransform(1,0,0,1,0,0),r.clearRect(0,0,n.width,n.height),r.setTransform(s,0,0,s,0,0),r.font=`${a.fontWeight} ${a.fontSize}px ${a.fontFamily}`;let u=r,d=!1;if(`letterSpacing`in u)try{u.letterSpacing=`0px`,d=!0}catch{d=!1}let f=e=>r.measureText(e).width,p=xx({text:o,width:e,height:t,fontSize:a.fontSize,lineHeight:a.lineHeight,letterSpacing:a.letterSpacing,maxWidth:a.maxWidth,align:a.align,verticalAlign:a.verticalAlign,measure:f});if(r.fillStyle=`#ffffff`,r.textBaseline=`middle`,d&&u)try{u.letterSpacing=`${a.letterSpacing}px`}catch{d=!1}if(d){r.textAlign=a.align;for(let e of p.lines)r.fillText(e.text,e.x,e.y)}else if(a.letterSpacing!==0){r.textAlign=`left`;for(let e of p.lines){let t=e.left;for(let n of Array.from(e.text))r.fillText(n,t,e.y),t+=f(n)+a.letterSpacing}}else{r.textAlign=a.align;for(let e of p.lines)r.fillText(e.text,e.x,e.y)}i.needsUpdate=!0};return{object:s,update(e){let n=e.params,u=e.paint,d=gx(n.text,n.placeholder);if(d.length===0||!r){s.visible=!1;return}s.visible=!0,a.update(u.foreground),cb(o,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height});let f=Number.isFinite(u.opacity)?Math.min(1,Math.max(0,u.opacity)):1,p=o.uniforms.uOpacity;p&&(p.value*=f),o.uniforms.uForeground.value=a.texture,o.uniforms.uText.value=i;let m=Tx(t),h=s8(e.width,e.height,JSON.stringify([`text`,m,d,n.fontFamily,n.fontSize,n.fontWeight,n.lineHeight,n.letterSpacing,n.maxWidth,n.align,n.verticalAlign]));h!==c&&(c=h,l(e.width,e.height,n,d,m))},dispose(){a.dispose(),i.dispose(),o.dispose(),s.geometry.dispose()}}}}),e5=new Set([1,2,3,4,6]),t5=6,n5=1e-9;function r5(e){return typeof e==`number`&&Number.isFinite(e)}function i5(e){let t=Math.round(e*1e6)/1e6;return Object.is(t,-0)?0:t}function a5(e){return!r5(e)||e<0?``:e<1e3?`${Math.round(e)}`:`${(e/1e3).toFixed(1)}k`}function o5(e){return Math.min(1,Math.max(0,e))}function s5(e,t){if(!r5(e)||!r5(t)||e<=0||!(t>e))return[];let n=e,r=t,i=Math.log(n),a=Math.log(r)-i;if(!(a>0)||!Number.isFinite(a))return[];let o=Math.floor(Math.log10(n)),s=Math.ceil(Math.log10(r)),c=[];for(let e=o;e<=s;e+=1){let t=10**e;for(let e=1;e<=9;e+=1){let o=i5(t*e);if(o<n-n5||o>r+n5)continue;let s=o5((Math.log(o)-i)/a),l=e5.has(e);c.push({hz:o,label:a5(o),position:s,major:l})}}return c}function c5(e,t,n=t5){if(!r5(e)||!r5(t)||!r5(n)||n<=0)return[];let r=Math.min(e,t),i=Math.max(e,t),a=i-r;if(!(a>0)||!Number.isFinite(a))return[];let o=Math.ceil(r/n-n5)*n,s=[],c=Math.min(2048,Math.floor(a/n)+4);for(let e=0;e<=c;e+=1){let t=i5(o+e*n);if(t>i+n5)break;t<r-n5||s.push({db:t,label:`${t}`,position:o5((t-r)/a)})}return s}var l5=`ui-monospace, SFMono-Regular, Menlo, monospace`;function u5(e,t){return Math.min(12,Math.max(9,Math.round(Math.min(Number.isFinite(e)&&e>0?e:1,Number.isFinite(t)&&t>0?t:1)/32)))}function d5(e,t){return e.length*t*.6}function f5(e){let t=Number.isFinite(e.width)&&e.width>0?e.width:1,n=Number.isFinite(e.height)&&e.height>0?e.height:1,r=typeof e.fontSize==`number`&&Number.isFinite(e.fontSize)&&e.fontSize>0?e.fontSize:u5(t,n),i=Math.min(8,Math.max(2,Math.round(Math.min(t,n)*.018))),a=e.labels&&t>=120&&n>=56,o=Math.max(4,Math.round(r*.6)),s=a&&(e.dbLabels===`both`||e.dbLabels===`left`),c=a&&(e.dbLabels===`both`||e.dbLabels===`right`),l=typeof e.dbLabelWidth==`number`&&Number.isFinite(e.dbLabelWidth)&&e.dbLabelWidth>0?e.dbLabelWidth:0,u=Math.ceil(l+o+i),d=s?u:i,f=c?u:i,p=Math.max(96,t*.45);s&&c&&t-d-f<p&&(c=!1,f=i);let m=a&&(s||c)?Math.max(i,Math.ceil(r/2+3)):i,h=a?r+o+i:i,g=t-d-f,_=n-m-h;return g>=1&&_>=1||(c=s=a=!1,d=Math.min(i,Math.floor(t/4)),f=Math.min(i,Math.floor(t/4)),m=Math.min(i,Math.floor(n/4)),h=Math.min(i,Math.floor(n/4)),g=Math.max(1,t-d-f),_=Math.max(1,n-m-h)),{width:t,height:n,fontSize:r,pad:i,labelGap:o,showLabels:a,sides:{left:s,right:c},plot:{x:d,y:m,width:g,height:_}}}function p5(e,t,n,r=2){let i=Math.max(0,t)/2,a=r+i,o=n-r-i;return o<a?n/2:Math.min(o,Math.max(a,e))}function m5(e,t,n,r,i=d5){let a=Math.max(4,Math.round(r*.5)),o=[],s=-1/0;for(let c of e){if(!c.major||c.label.length===0)continue;let e=t.x+c.position*t.width,l=Math.max(1,i(c.label,r)),u=p5(e,l,n,2),d=u-l/2,f=u+l/2;d<s+a||(o.push(c),s=f)}return o}function h5(e,t,n){if(e.length<=2)return e.slice();let r=t*Math.abs(e[1].position-e[0].position);if(!(r>0)||!Number.isFinite(r))return e.slice();let i=n+Math.max(3,Math.round(n*.35)),a=Math.max(1,Math.ceil(i/r));if(a<=1)return e.slice();let o=Math.abs(e[1].db-e[0].db)*a;if(!(o>0))return e.filter((e,t)=>t%a===0);let s=e.filter(e=>{let t=e.db/o;return Math.abs(t-Math.round(t))<1e-6});return s.length>0?s:e.filter((e,t)=>t%a===0)}var g5=`
	float monotoneTangent(float dPrev, float dNext) {
		if (dPrev * dNext <= 0.0) return 0.0;
		return 2.0 * dPrev * dNext / (dPrev + dNext);
	}

	float monotoneCubic(float yPrev, float y0, float y1, float yNext, float s) {
		float d0 = y1 - y0;
		float m0 = monotoneTangent(y0 - yPrev, d0);
		float m1 = monotoneTangent(d0, yNext - y1);
		if (abs(d0) > 1e-6) {
			float alpha = m0 / d0;
			float beta = m1 / d0;
			float norm = alpha * alpha + beta * beta;
			if (norm > 9.0) {
				float scale = 3.0 / sqrt(norm);
				m0 = scale * alpha * d0;
				m1 = scale * beta * d0;
			}
		}
		float s2 = s * s;
		float s3 = s2 * s;
		return (2.0 * s3 - 3.0 * s2 + 1.0) * y0 + (s3 - 2.0 * s2 + s) * m0
			+ (-2.0 * s3 + 3.0 * s2) * y1 + (s3 - s2) * m1;
	}
`,_5=`
	${tb}
	${nb}
	${g5}
	uniform sampler2D uForeground;
	uniform sampler2D uPeak;
	uniform sampler2D uData;
	uniform float uDataWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uShowPeaks;
	uniform float uStyle;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	vec4 styleColor(float t) {
		return rampAt(uForeground, t);
	}

	float spectrumCurve(float x) {
		float last = max(uDataWidth - 1.0, 0.0);
		float pos = clamp(x, 0.0, 1.0) * last;
		float i0 = floor(pos);
		float s = pos - i0;
		float i1 = min(i0 + 1.0, last);
		float yPrev = viewPoint(uData, uDataWidth, max(i0 - 1.0, 0.0), 0.0).r;
		float y0 = viewPoint(uData, uDataWidth, i0, 0.0).r;
		float y1 = viewPoint(uData, uDataWidth, i1, 0.0).r;
		float yNext = viewPoint(uData, uDataWidth, min(i1 + 1.0, last), 0.0).r;
		return monotoneCubic(yPrev, y0, y1, yNext, s);
	}

	void main() {
		int style = int(uStyle + 0.5);
		float level = clamp(spectrumCurve(vUv.x) * uGain, 0.0, 1.0);
		vec4 base = styleColor(vUv.y);
		vec3 col = base.rgb;
		float alpha = 0.0;

		if (style == 3) {
			float bars = max(1.0, floor(uDataWidth));
			float bx = vUv.x * bars;
			float idx = floor(bx);
			float local = fract(bx);
			float barMask = step(abs(local - 0.5), 0.5 - 0.18 * 0.5);
			float barLevel = clamp(viewAt(uData, uDataWidth, (idx + 0.5) / bars, 0.0).r * uGain, 0.0, 1.0);
			vec4 barColor = styleColor(clamp(vUv.y / max(barLevel, 0.001), 0.0, 1.0));
			col = barColor.rgb;
			alpha = barMask * step(vUv.y, barLevel) * step(0.001, barLevel) * barColor.a;
		} else {
			float aa = max(0.0025, fwidth(level) * 0.75);
			float fillMask = 1.0 - smoothstep(level - aa, level + aa, vUv.y);
			float lineHalf = max(uThickness * 0.5, 0.7) / max(uSize.y, 1.0);
			float lineMask = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - level));
			if (style == 1) alpha = lineMask;
			else if (style == 2) alpha = fillMask * 0.35 + lineMask * 0.9;
			else alpha = max(fillMask, lineMask);
			alpha *= step(0.002, level + lineMask * 0.02) * base.a;
		}

		if (uShowPeaks > 0.5) {
			vec4 peakColor = rampAt(uPeak, 0.0);
			float peak = clamp(viewAt(uData, uDataWidth, vUv.x, 1.0).r * uGain, 0.0, 1.0);
			float peakHalf = 1.0 / max(uSize.y, 1.0);
			float peakMask = 1.0 - smoothstep(peakHalf, peakHalf * 2.0, abs(vUv.y - peak));
			float visible = peakMask * step(0.001, peak);
			col = mix(col, peakColor.rgb, visible * peakColor.a);
			alpha = max(alpha, visible * 0.65 * peakColor.a);
		}

		float a = clamp(alpha, 0.0, 1.0) * uOpacity;
		if (a <= 0.001) discard;
		gl_FragColor = vec4(col, a);
	}
`,v5=[`fill`,`line`,`ghost`,`bars`],y5={fill:0,line:1,ghost:2,bars:3},b5=[`both`,`left`,`right`,`none`],x5={style:`fill`,thickness:2,foreground:`#7c8cf8`,peaks:{show:!1,color:`#ffffff`},grid:{show:!1,labels:!0,minor:!0,color:L(`#c9d6f2`,{opacity:.42}),labelColor:L(`#e4ecff`,{opacity:.86}),opacity:1,width:1,minorOpacity:.42,dbStep:6,dbLabels:`both`}},S5=po({type:`spectrum`,name:`Spectrum`,description:`Band values across the frame with an optional frequency and level scale grid.`,defaults:{gain:1},validate(e){return{gain:Q(Z(e).gain,1,0,3)}},view:ge({...de,bands:128}),data:_e,paint:{defaults:x5,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.peaks),i=Z(t.grid);return{style:l8(t.style===`smooth`?`fill`:t.style,v5,x5.style),thickness:Q(t.thickness,x5.thickness,.5,64),foreground:$(t.foreground,n,[`foreground`],x5.foreground),peaks:{show:c8(r.show,x5.peaks.show),color:$(r.color,n,[`accent`,`foreground`],x5.peaks.color)},grid:{show:c8(i.show,x5.grid.show),labels:c8(i.labels,x5.grid.labels),minor:c8(i.minor,x5.grid.minor),color:$(i.color,n,[`grid`,`foreground`],x5.grid.color),labelColor:$(i.labelColor,n,[`label`,`foreground`],x5.grid.labelColor),opacity:Q(i.opacity,x5.grid.opacity,0,1),width:Q(i.width,x5.grid.width,.5,4),minorOpacity:Q(i.minorOpacity,x5.grid.minorOpacity,0,1),dbStep:Q(i.dbStep,x5.grid.dbStep,1,60),dbLabels:l8(i.dbLabels,b5,x5.grid.dbLabels)}}},resolve:function(e){return{style:e.style,thickness:e.thickness,foreground:P(e.foreground,x5.foreground),peaks:{show:e.peaks.show,color:P(e.peaks.color,x5.peaks.color)},grid:{show:e.grid.show,labels:e.grid.labels,minor:e.grid.minor,color:P(e.grid.color,x5.grid.color),labelColor:P(e.grid.labelColor,x5.grid.labelColor),opacity:e.grid.opacity,width:e.grid.width,minorOpacity:e.grid.minorOpacity,dbStep:e.grid.dbStep,dbLabels:e.grid.dbLabels}}}},anchors:[`center`,`bottomCenter`],cost:`low`,params:{gain:{label:`Gain`,min:0,max:3,step:.01,default:1}},create(e){let t=ab(P(x5.foreground),64,`spectrum-foreground`),n=ab(P(x5.peaks.color),64,`spectrum-peak`),r=rb(128),i=ob(_5,{...sb(),uForeground:{value:t.texture},uPeak:{value:n.texture},uData:{value:r.texture},uDataWidth:{value:128},uGain:{value:1},uThickness:{value:2},uShowPeaks:{value:0},uStyle:{value:0}}),a=a8(i),o=o8(1),s=new gp;s.add(a),s.add(o.mesh);let c=``,l=(e,t,n,r)=>{let i=u5(e,t),a=0;if(n.labels)for(let e of r)a=Math.max(a,d5(e.label,i));return f5({width:e,height:t,labels:n.labels,dbLabels:n.dbLabels,dbLabelWidth:a,fontSize:i})},u=(e,t,n,r,i,a,o,s)=>{let c=r.plot,l=Math.min(1,Math.max(0,i.opacity));if(l<=0)return;let u=F(i.color,0,l),d=F(i.color,0,l*i.minorOpacity),f=F(i.labelColor,0,l),p=Math.max(.5,i.width),m=Math.max(.5,p*.75),h=Math.max(1,p),g=(e,t)=>{let n=t*s,r=Math.abs(n-Math.round(n))<.05&&Math.round(n)%2==1;return Math.round(e*s)/s+(r?.5/s:0)},_=e=>c.x+e*c.width,v=e=>c.y+c.height*(1-e);if(e.lineCap=`butt`,e.lineJoin=`miter`,i.minor&&i.minorOpacity>0){e.strokeStyle=d,e.lineWidth=m,e.beginPath();for(let t of a){if(t.major)continue;let n=g(_(t.position),m);e.moveTo(n,c.y),e.lineTo(n,c.y+c.height)}e.stroke()}e.strokeStyle=u,e.lineWidth=p,e.beginPath();for(let t of a){if(!t.major)continue;let n=g(_(t.position),p);e.moveTo(n,c.y),e.lineTo(n,c.y+c.height)}for(let t of o){let n=g(v(t.position),p);e.moveTo(c.x,n),e.lineTo(c.x+c.width,n)}e.stroke();let y=g(c.x,h),b=g(c.y,h),x=g(c.x+c.width,h),S=g(c.y+c.height,h);if(e.strokeStyle=u,e.lineWidth=h,e.strokeRect(y,b,x-y,S-b),r.showLabels){if(e.font=`500 ${r.fontSize}px ${l5}`,e.fillStyle=f,a.length>0){let n=m5(a,c,t,r.fontSize,t=>e.measureText(t).width);e.textAlign=`center`,e.textBaseline=`top`;let i=c.y+c.height+r.labelGap;for(let r of n){let n=e.measureText(r.label).width,a=p5(_(r.position),n,t,2);e.fillText(r.label,a,i)}}if((r.sides.left||r.sides.right)&&o.length>0){let t=h5(o,c.height,r.fontSize);e.textBaseline=`middle`;for(let n of t){let t=v(n.position);r.sides.left&&(e.textAlign=`right`,e.fillText(n.label,c.x-r.labelGap,t)),r.sides.right&&(e.textAlign=`left`,e.fillText(n.label,c.x+c.width+r.labelGap,t))}}}};return{object:s,update(e){let s=e.params,d=e.paint,f=d.grid,p=Math.max(1,e.width),m=Math.max(1,e.height);e.spectrum&&r.update(e.spectrum),t.update(d.foreground),n.update(d.peaks.color);let h=!!f.show;o.mesh.visible=h;let g=0,_=0,v=p,y=m;if(h){let t=he(e.view),n=s5(t.minHz,t.maxHz),r=c5(t.floorDb,t.ceilingDb,f.dbStep),i=l(p,m,f,r);g=i.plot.x,_=i.plot.y,v=i.plot.width,y=i.plot.height;let a=Math.min(2,Math.max(1,window.devicePixelRatio||1)),s=s8(p,m,[`spectrum-grid`,a,t.minHz,t.maxHz,t.floorDb,t.ceilingDb,+!!f.labels,+!!f.minor,f.width,f.minorOpacity,f.dbStep,f.dbLabels,f.opacity.toFixed(4),ne(f.color),ne(f.labelColor)].join(`|`));s!==c&&(c=s,o.redraw(p,m,(e,t,o)=>{u(e,t,o,i,f,n,r,a)}))}a.scale.set(v/p,y/m,1),a.position.set((g+v/2)/p-.5,.5-(_+y/2)/m,0),cb(i,{time:e.time,opacity:e.transform.opacity,width:p,height:m}),h&&i.uniforms.uSize.value.set(v,y),i.uniforms.uForeground.value=t.texture,i.uniforms.uPeak.value=n.texture,i.uniforms.uData.value=r.texture,i.uniforms.uDataWidth.value=r.width,i.uniforms.uGain.value=Math.max(0,s.gain),i.uniforms.uThickness.value=Math.max(.5,d.thickness),i.uniforms.uShowPeaks.value=+!!d.peaks.show,i.uniforms.uStyle.value=y5[d.style]??0},dispose(){r.dispose(),t.dispose(),n.dispose(),i.dispose(),a.geometry.dispose(),o.dispose()}}}});function C5(e){return Number.isFinite(e)&&e>0?e:1}var w5=.08,T5=.46,E5=`
	${tb}
	${nb}
	${g5}
	uniform sampler2D uLeft;
	uniform sampler2D uRight;
	uniform sampler2D uResting;
	uniform sampler2D uData;
	uniform float uDataWidth;
	uniform float uRadius;
	uniform float uGain;
	uniform float uThickness;
	uniform float uMirror;
	uniform float uStyle;
	uniform float uShowRing;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	const float RADIAL_PI = 3.14159265359;
	const float RADIAL_HALF_PI = 1.57079632679;
	const float RADIAL_TAU = 6.28318530718;
	const float RADIAL_T_INSET = ${.025.toFixed(4)};
	const float RADIAL_SEAM_WIDTH = ${.05.toFixed(4)};
	const float RADIAL_BAR_GAP = ${.18.toFixed(4)};

	float radialHalfCoordinate(float ang, float halfSide) {
		float u;
		if (halfSide > 0.5) {
			u = (ang + RADIAL_HALF_PI) / RADIAL_PI;
		} else {
			float a = ang > 0.0 ? ang - RADIAL_TAU : ang;
			u = (-RADIAL_HALF_PI - a) / RADIAL_PI;
		}
		return clamp(u, 0.0, 1.0);
	}

	float radialSeamWeight(float u) {
		float d = min(u, 1.0 - u);
		return smoothstep(0.0, RADIAL_SEAM_WIDTH, d);
	}

	float radialSideMix(float u, float halfSide) {
		return 0.5 + (halfSide > 0.5 ? 0.5 : -0.5) * radialSeamWeight(u);
	}

	float radialChannelPoint(float index, float sideMix) {
		vec4 v = viewPoint(uData, uDataWidth, index, 0.0);
		return mix(v.g, v.b, sideMix);
	}

	float radialCurveLevel(float t, float sideMix) {
		float last = max(uDataWidth - 1.0, 0.0);
		float pos = clamp(t, 0.0, 1.0) * last;
		float i0 = floor(pos);
		float s = pos - i0;
		float i1 = min(i0 + 1.0, last);
		float yPrev = radialChannelPoint(max(i0 - 1.0, 0.0), sideMix);
		float y0 = radialChannelPoint(i0, sideMix);
		float y1 = radialChannelPoint(i1, sideMix);
		float yNext = radialChannelPoint(min(i1 + 1.0, last), sideMix);
		return monotoneCubic(yPrev, y0, y1, yNext, s);
	}

	void main() {
		float minDim = max(min(uSize.x, uSize.y), 1.0);
		vec2 q = ((vUv - 0.5) * uSize) / minDim;
		float r = length(q);
		if (r > 0.5) discard;

		float halfSide = q.x >= 0.0 ? 1.0 : 0.0;
		float ang = r > 0.0 ? atan(q.y, q.x) : 0.0;
		float u = radialHalfCoordinate(ang, halfSide);
		float sideMix = radialSideMix(u, halfSide);
		float t = RADIAL_T_INSET + u * (1.0 - RADIAL_T_INSET);
		if (uMirror > 0.5) t = 1.0 - t;

		float base = clamp(uRadius, 0.08, 0.46);
		float maxReach = max(0.5 - base, 0.02);
		float gain = clamp(uGain, 0.0, 3.0);
		float radialT = clamp(r / 0.5, 0.0, 1.0);
		vec4 leftColor = rampAt(uLeft, radialT);
		vec4 rightColor = rampAt(uRight, radialT);
		vec4 sideColor = mix(leftColor, rightColor, sideMix);
		vec4 ringColor = rampAt(uResting, 0.0);
		vec3 col = sideColor.rgb;
		float alpha = 0.0;
		float aa = max(1.5 / minDim, 0.002);
		int style = int(uStyle + 0.5);
		bool bars = style == 3;

		if (bars) {
			float bands = max(1.0, floor(uDataWidth));
			float bx = t * bands;
			float rawIdx = floor(bx);
			float local = bx - rawIdx;
			float idx = min(rawIdx, bands - 1.0);
			vec4 bandSample = viewPoint(uData, uDataWidth, idx, 0.0);
			float level = clamp(mix(bandSample.g, bandSample.b, sideMix) * gain, 0.0, 1.0);
			float outer = base + level * maxReach;
			float bandSpan = max(bands * (1.0 - RADIAL_T_INSET), 0.0001);
			float delta = abs(local - 0.5) / bandSpan * RADIAL_PI;
			float perp = r * sin(min(delta, RADIAL_HALF_PI));
			float halfWidth = max(uThickness * 0.5, 0.75) / minDim;
			float slotHalf = (0.5 * (1.0 - RADIAL_BAR_GAP) / bandSpan) * RADIAL_PI;
			float maxHalf = r * sin(min(slotHalf, RADIAL_HALF_PI));
			float barHalf = min(halfWidth, maxHalf);
			float angularMask = 1.0 - smoothstep(barHalf - aa, barHalf + aa, perp);
			float radialMask = smoothstep(base - aa, base + aa, r) * (1.0 - smoothstep(outer - aa, outer + aa, r));
			alpha = angularMask * radialMask * step(0.001, level) * sideColor.a;
		} else {
			float level = clamp(radialCurveLevel(t, sideMix) * gain, 0.0, 1.0);
			float curveR = base + level * maxReach;
			float halfWidth = max(uThickness * 0.5, 0.75) / minDim;
			float lineMask = 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, abs(r - curveR));
			float fillMask = smoothstep(base - aa, base + aa, r) * (1.0 - smoothstep(curveR - aa, curveR + aa, r));
			fillMask *= step(0.001, level);
			if (style == 1) alpha = lineMask;
			else if (style == 2) alpha = fillMask * 0.35 + lineMask * 0.9;
			else alpha = max(fillMask, lineMask);
			alpha *= sideColor.a;

			// Faint resting ring so silence still reads as a circle.
			if (uShowRing > 0.5) {
				float ringMask = 1.0 - smoothstep(aa, aa * 2.2, abs(r - base));
				float ringAlpha = ringMask * ringColor.a * 0.4;
				col = mix(sideColor.rgb, ringColor.rgb, clamp(ringAlpha * 2.0, 0.0, 1.0));
				alpha = max(alpha, ringAlpha);
			}
		}

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`,e7=`
	uniform sampler2D uCover;
	uniform vec2 uCoverScale;
	uniform float uRadius;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		float minDim = max(min(uSize.x, uSize.y), 1.0);
		vec2 q = ((vUv - 0.5) * uSize) / minDim;
		float base = clamp(uRadius, 0.08, 0.46);
		float aa = max(1.5 / minDim, 0.002);
		float mask = 1.0 - smoothstep(base - aa, base + aa, length(q));
		if (mask <= 0.001) discard;

		vec2 squareUv = q / max(2.0 * base, 0.0001) + 0.5;
		vec2 uv = 0.5 + (squareUv - 0.5) * uCoverScale;
		vec4 cover = texture2D(uCover, uv);
		float alpha = cover.a * mask * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(cover.rgb, clamp(alpha, 0.0, 1.0));
	}
`,t7=[`fill`,`line`,`ghost`,`bars`],n7={fill:0,line:1,ghost:2,bars:3},r7=L(`#7c8cf8`,{opacity:.4}),i7={style:`fill`,thickness:4,foreground:`#7c8cf8`,restingRing:{show:!0,color:r7}},a7=po({type:`radial-spectrum`,name:`Radial spectrum`,description:`Stereo split spectrum around a circle: left channel on the left half, right on the right.`,defaults:{radius:.32,gain:1,mirror:!0},validate(e){let t=Z(e),n={radius:Q(t.radius,.32,.08,.46),gain:Q(t.gain,1,0,3),mirror:c8(t.mirror,!0)};return Object.prototype.hasOwnProperty.call(t,`cover`)&&(n.cover=typeof t.cover==`string`?t.cover.trim():``),n},view:ge({...de,minHz:20,maxHz:1500,bands:96}),data:_e,paint:{defaults:i7,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.restingRing),i={style:l8(t.style===`smooth`?`fill`:t.style,t7,i7.style),thickness:Q(t.thickness,i7.thickness,.5,64),foreground:$(t.foreground,n,[`foreground`],i7.foreground),restingRing:{show:c8(r.show,i7.restingRing.show),color:$(r.color,n,[`ring`,`background`,`foreground`],i7.restingRing.color)}},a=$(t.left,n,[`left`],i7.foreground),o=$(t.right,n,[`right`],i7.foreground);return(t.left!==void 0||n?.left!==void 0)&&(i.left=a),(t.right!==void 0||n?.right!==void 0)&&(i.right=o),i},resolve:function(e){return{style:e.style,thickness:e.thickness,foreground:P(e.foreground,i7.foreground),left:e.left===void 0?null:P(e.left,i7.foreground),right:e.right===void 0?null:P(e.right,i7.foreground),restingRing:{show:e.restingRing.show,color:P(e.restingRing.color,i7.restingRing.color)}}}},anchors:[`center`],lockedDimensions:!0,cost:`low`,params:{radius:{label:`Radius`,min:.08,max:.46,step:.01,default:.32},gain:{label:`Gain`,min:0,max:3,step:.01,default:1},mirror:{label:`Flip`,default:!0},cover:{label:`Cover image URL`,default:``}},create(e){let t=e.renderer,n=t=>{typeof e.onError==`function`?e.onError(t):typeof console<`u`&&console.error(`[kymo] radial cover image error`,t)},r=ab(P(i7.foreground),64,`radial-left`),i=ab(P(i7.foreground),64,`radial-right`),a=ab(P(r7),64,`radial-ring`),o=rb(96),s=ob(E5,{...sb(),uLeft:{value:r.texture},uRight:{value:i.texture},uResting:{value:a.texture},uData:{value:o.texture},uDataWidth:{value:96},uRadius:{value:.32},uGain:{value:1},uThickness:{value:4},uMirror:{value:1},uStyle:{value:0},uShowRing:{value:1}}),c=a8(s);c.userData.localOrder=1;let l=new yg(new Uint8Array([0,0,0,0]),1,1,xc,oc);l.needsUpdate=!0;let u=ob(e7,{...sb(),uCover:{value:l},uCoverScale:{value:new G(1,1)},uRadius:{value:.32}}),d=a8(u);d.userData.localOrder=0,d.visible=!1;let f=new gp;f.add(d,c);let p=``,m=0,h=null,g=null,_=!1,v=()=>{let e=h;h=null,e&&(e.onload=null,e.onerror=null,e.removeAttribute(`src`))},y=()=>{let e=g;g=null,e&&e.dispose(),u.uniforms.uCover.value=l,u.uniforms.uCoverScale.value.set(1,1),d.visible=!1},b=(e,t,n)=>{y(),g=e,u.uniforms.uCover.value=e;let r=function(e,t){let n=C5(e),r=C5(t);return n>=r?{scaleX:r/n,scaleY:1}:{scaleX:1,scaleY:n/r}}(t,n);u.uniforms.uCoverScale.value.set(r.scaleX,r.scaleY),d.visible=!0},x=e=>{m+=1;let r=m;if(v(),y(),p=e,!e)return;if(typeof document>`u`){n(Error(`Radial cover images require a browser document`));return}let i=document.createElement(`img`);e.startsWith(`data:`)||(i.crossOrigin=`anonymous`),i.decoding=`async`,i.onload=()=>{if(_||r!==m)return;h=null,i.onload=null,i.onerror=null;let e=i.naturalWidth||i.width||1,a=i.naturalHeight||i.height||1;try{let n=new lf(i);n.name=`radial-cover`,n.flipY=!0,n.wrapS=Ts,n.wrapT=Ts,n.minFilter=ac,n.magFilter=rc,n.generateMipmaps=!0,n.colorSpace=``,n.anisotropy=Math.max(1,Math.min(4,t.capabilities.getMaxAnisotropy())),n.needsUpdate=!0,b(n,e,a)}catch(e){n(e),y()}},i.onerror=()=>{_||r!==m||(h=null,i.onload=null,i.onerror=null,n(Error(`Failed to load radial cover image "${e}"`)),y())},h=i;try{i.src=e}catch(e){h=null,i.onload=null,i.onerror=null,n(e),y()}};return{object:f,update(e){var t;let n=e.params,c=e.paint,l=typeof n.cover==`string`?n.cover.trim():``;l!==p&&x(l);let d=(t=n.radius,Math.max(w5,Math.min(T5,Number.isFinite(t)?t:.32)));e.spectrum&&o.update(e.spectrum),r.update(c.left??c.foreground),i.update(c.right??c.foreground),a.update(c.restingRing.color),cb(s,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height}),s.uniforms.uLeft.value=r.texture,s.uniforms.uRight.value=i.texture,s.uniforms.uResting.value=a.texture,s.uniforms.uData.value=o.texture,s.uniforms.uDataWidth.value=o.width,s.uniforms.uRadius.value=d,s.uniforms.uGain.value=Math.max(0,n.gain),s.uniforms.uThickness.value=Math.max(.5,c.thickness),s.uniforms.uMirror.value=+!!n.mirror,s.uniforms.uStyle.value=n7[c.style]??0,s.uniforms.uShowRing.value=+!!c.restingRing.show,cb(u,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height}),u.uniforms.uRadius.value=d},dispose(){_=!0,m+=1,v(),y(),l.dispose(),o.dispose(),r.dispose(),i.dispose(),a.dispose(),u.dispose(),s.dispose(),d.geometry.dispose(),c.geometry.dispose()}}}}),o7=`
	${tb}
	${nb}
	${g5}
	uniform sampler2D uColor;
	uniform sampler2D uZero;
	uniform sampler2D uWave;
	uniform float uWaveWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uStyle;
	uniform float uShowZero;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	float segmentCoverage(float ya, float yb, float y, float halfWidth, float aa) {
		float lo = min(ya, yb) - halfWidth;
		float hi = max(ya, yb) + halfWidth;
		return smoothstep(lo - aa, lo + aa, y) * (1.0 - smoothstep(hi - aa, hi + aa, y));
	}

	float waveCurve(float x) {
		float last = max(uWaveWidth - 1.0, 0.0);
		float pos = clamp(x, 0.0, 1.0) * last;
		float i0 = floor(pos);
		float s = pos - i0;
		float i1 = min(i0 + 1.0, last);
		float yPrev = wavePoint(uWave, uWaveWidth, max(i0 - 1.0, 0.0)).r;
		float y0 = wavePoint(uWave, uWaveWidth, i0).r;
		float y1 = wavePoint(uWave, uWaveWidth, i1).r;
		float yNext = wavePoint(uWave, uWaveWidth, min(i1 + 1.0, last)).r;
		return monotoneCubic(yPrev, y0, y1, yNext, s);
	}

	void main() {
		int style = int(uStyle + 0.5);
		float px = 0.5 / max(uSize.x, 1.0);
		float sampleValue = waveCurve(vUv.x);
		float y = 0.5 + clamp(sampleValue * uGain, -1.5, 1.5) * 0.45;
		float yA = 0.5 + clamp(waveCurve(clamp(vUv.x - px, 0.0, 1.0)) * uGain, -1.5, 1.5) * 0.45;
		float yB = 0.5 + clamp(waveCurve(clamp(vUv.x + px, 0.0, 1.0)) * uGain, -1.5, 1.5) * 0.45;
		float halfWidth = max(uThickness * 0.5, 0.75) / max(uSize.y, 1.0);
		float aa = 0.75 / max(uSize.y, 1.0);
		float lineMask = segmentCoverage(yA, yB, vUv.y, halfWidth, aa);
		float zeroHalf = 0.75 / max(uSize.y, 1.0);
		float zeroMask = 1.0 - smoothstep(zeroHalf, zeroHalf * 2.0, abs(vUv.y - 0.5));
		float fillLow = min(0.5, y);
		float fillHigh = max(0.5, y);
		float fillMask = smoothstep(fillLow - aa, fillLow + aa, vUv.y)
			* (1.0 - smoothstep(fillHigh - aa, fillHigh + aa, vUv.y));
		vec4 trace = rampAt(uColor, vUv.y);
		vec4 zero = rampAt(uZero, 0.0);
		float alpha;
		if (style == 2) alpha = lineMask * 0.95 + fillMask * 0.25;
		else if (style == 1) alpha = lineMask;
		else alpha = max(fillMask, lineMask);
		float traceAlpha = clamp(alpha, 0.0, 1.0) * trace.a;
		float zeroAlpha = uShowZero > 0.5 ? zeroMask * zero.a * 0.5 : 0.0;
		vec3 col = mix(trace.rgb, zero.rgb, clamp(zeroAlpha / max(traceAlpha + zeroAlpha, 0.001), 0.0, 1.0));
		float a = max(traceAlpha, zeroAlpha) * uOpacity;
		if (a <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
	}
`,s7=[`mix`,`left`,`right`,`mid`,`side`],c7=[`fill`,`line`,`ghost`],l7=[`rising`,`falling`,`off`],u7={fill:0,line:1,ghost:2},d7=L(`#ffffff`,{opacity:.3}),f7=.5,p7={style:`fill`,thickness:2,color:`#7c8cf8`,zeroLine:{show:!0,color:d7}},m7={channel:`mix`,points:1024},h7={direction:`rising`,position:0,level:0,hysteresis:.02,noiseGate:.01},g7={gain:1,windowSeconds:.1,trigger:h7};function _7(e){let t=Z(e);return{direction:l8(t.direction,l7,h7.direction),position:Q(t.position,h7.position,0,1),level:Q(t.level,h7.level,-1,1),hysteresis:Q(t.hysteresis,h7.hysteresis,0,.5),noiseGate:Q(t.noiseGate,h7.noiseGate,0,1)}}var v7=po({type:`oscilloscope`,name:`Oscilloscope`,description:`The live time-domain waveform around a zero line.`,defaults:g7,validate(e){let t=Z(e);return{gain:Q(t.gain,g7.gain,0,3),windowSeconds:Q(t.windowSeconds,g7.windowSeconds,.01,1),trigger:_7(t.trigger)}},view:{defaults:m7,validate(e){let t=Z(e);return{channel:l8(t.channel,s7,m7.channel),points:Math.round(Q(t.points,m7.points,32,4096))}}},paint:{defaults:p7,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.zeroLine);return{style:l8(t.style===`smooth`?`line`:t.style,c7,p7.style),thickness:Q(t.thickness,p7.thickness,.5,64),color:$(t.color,n,[`foreground`],p7.color),zeroLine:{show:c8(r.show,p7.zeroLine.show),color:$(r.color,n,[`zero`,`foreground`],p7.zeroLine.color)}}},resolve:function(e){return{style:e.style,thickness:e.thickness,color:P(e.color,p7.color),zeroLine:{show:e.zeroLine.show,color:P(e.zeroLine.color,p7.zeroLine.color)}}}},anchors:[`center`,`bottomCenter`],cost:`low`,params:{gain:{label:`Gain`,min:0,max:3,step:.01,default:1},windowSeconds:{label:`Window (seconds)`,min:.01,max:1,step:.01,default:.1}},create(e){let t=new Float32Array(m7.points*4),n=ab(P(p7.color),64,`oscilloscope-color`),r=ab(P(p7.zeroLine.color),64,`oscilloscope-zero`),i=ib(m7.points),a=ob(o7,{...sb(),uColor:{value:n.texture},uZero:{value:r.texture},uWave:{value:i.texture},uWaveWidth:{value:m7.points},uGain:{value:1},uThickness:{value:2},uStyle:{value:0},uShowZero:{value:1}}),o=a8(a);return{object:o,update(e){let o=e.view,s=e.paint;n.update(s.color),r.update(s.zeroLine.color),cb(a,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height});let c=e.params,l=c.trigger??h7,u=o.points,d;if(t.length!==u*4&&(t=new Float32Array(u*4)),l.direction===`off`)d=e.waveformSnapshot({channel:o.channel,points:u}).samples;else{let t=Math.min(1,Math.max(.01,Number.isFinite(c.windowSeconds)?c.windowSeconds:.1)),n=e.waveformRaw({channel:o.channel,seconds:t+f7}),r=Math.max(2,Math.round(t*Math.max(1,n.sampleRate)));d=fo(n.samples,{direction:l.direction,level:l.level,hysteresis:l.hysteresis,noiseGate:l.noiseGate,windowLength:r,points:u,position:l.position,select:`last`}).samples}for(let e=0;e<u;e+=1){let n=d[e]??0;t[e*4]=Number.isFinite(n)?Math.min(1,Math.max(-1,n)):0,t[e*4+1]=0,t[e*4+2]=0,t[e*4+3]=1}i.write(t),a.uniforms.uColor.value=n.texture,a.uniforms.uZero.value=r.texture,a.uniforms.uWave.value=i.texture,a.uniforms.uWaveWidth.value=u,a.uniforms.uGain.value=Math.max(0,e.params.gain),a.uniforms.uThickness.value=Math.max(.5,s.thickness),a.uniforms.uStyle.value=u7[s.style]??0,a.uniforms.uShowZero.value=+!!s.zeroLine.show},dispose(){i.dispose(),n.dispose(),r.dispose(),a.dispose(),o.geometry.dispose()}}}}),y7=1024;function b7(e){return Number.isFinite(e)?e>1?1:e<-1?-1:e===0?0:e:0}function x7(e,t){for(let n=0;n<t;n+=1){let t=n*4;e[t]=0,e[t+1]=0,e[t+2]=0,e[t+3]=1}}function S7(e,t,n,r,i=Math.floor(r.length/4)){let a=Math.max(0,Math.min(Math.floor(i),Math.floor(r.length/4)));if(a===0||(x7(r,a),!e||!(e.peaksPerSecond>0)||!Number.isFinite(e.peaksPerSecond)))return;let o=Math.min(e.min.length,e.max.length);if(o<=0)return;let s=Number.isFinite(t)?t:0,c=Number.isFinite(n)?n:s+1e-6,l=Math.max(1e-6,c-s),u=e.peaksPerSecond,d=1/u,f=d*.5,p=o*d,m=e.min,h=e.max;for(let e=0;e<a;e+=1){let t=s+(e+.5)/a*l,n,i;if(!(t>0)||t>=p)continue;if(t<f){let e=t/f;n=m[0]*e,i=h[0]*e}else if(t>=p-f){let e=(p-t)/f;n=m[o-1]*e,i=h[o-1]*e}else{let e=t*u-.5,r=Math.floor(e),a=e-r,s=r+1<o?r+1:r,c=b7(m[r]),l=b7(m[s]),d=b7(h[r]),f=b7(h[s]);n=c+(l-c)*a,i=d+(f-d)*a}let c=e*4;r[c]=b7(n),r[c+1]=b7(i),r[c+2]=0,r[c+3]=1}}var C7=64,w7=`
	${tb}
	${nb}
	uniform sampler2D uColor;
	uniform sampler2D uGrid;
	uniform sampler2D uOnset;
	uniform sampler2D uPlayhead;
	uniform sampler2D uBaseline;
	uniform sampler2D uPeaks;
	uniform float uPeakWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uStyle;
	uniform float uShowGrid;
	uniform float uShowOnsets;
	uniform float uShowPlayhead;
	uniform float uShowBaseline;
	uniform float uGridWidth;
	uniform float uOnsetWidth;
	uniform float uPlayheadWidth;
	uniform float uPlayheadX;
	uniform float uBeatSpacing;
	uniform float uBeatPhase;
	uniform float uOnsetCount;
	uniform float uOnsets[${C7}];
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		int style = int(uStyle + 0.5);
		vec2 peak = waveAt(uPeaks, uPeakWidth, vUv.x).rg;
		float top = 0.5 + clamp(peak.g * uGain, -1.0, 1.0) * 0.44;
		float bottom = 0.5 + clamp(peak.r * uGain, -1.0, 1.0) * 0.44;
		float aa = max(fwidth(vUv.y) * 0.75, 0.0004);
		float fillMask = smoothstep(bottom - aa, bottom + aa, vUv.y) * (1.0 - smoothstep(top - aa, top + aa, vUv.y));
		float lineHalf = max(uThickness * 0.5, 0.75) / max(uSize.y, 1.0);
		float topLine = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - top));
		float bottomLine = 1.0 - smoothstep(lineHalf - aa, lineHalf + aa, abs(vUv.y - bottom));
		float lineMask = max(topLine, bottomLine);
		float alpha = 0.0;
		vec4 waveColor = rampAt(uColor, vUv.y);
		vec3 col = waveColor.rgb;
		if (style == 4) {
			float bars = 256.0;
			float bx = vUv.x * bars;
			float idx = floor(bx);
			float local = fract(bx);
			float barHalf = 0.5 - 0.16 * 0.5;
			float inside = (barHalf - abs(local - 0.5)) / bars;
			float aaX = max(fwidth(vUv.x), 0.0001);
			float barMask = smoothstep(-aaX, aaX, inside);
			// Aggregate the envelope across the bar slot so narrow peaks do not blink between bar centers.
			vec2 s0 = waveAt(uPeaks, uPeakWidth, (idx + 0.125) / bars).rg;
			vec2 s1 = waveAt(uPeaks, uPeakWidth, (idx + 0.375) / bars).rg;
			vec2 s2 = waveAt(uPeaks, uPeakWidth, (idx + 0.625) / bars).rg;
			vec2 s3 = waveAt(uPeaks, uPeakWidth, (idx + 0.875) / bars).rg;
			float barLow = min(min(s0.r, s1.r), min(s2.r, s3.r));
			float barHigh = max(max(s0.g, s1.g), max(s2.g, s3.g));
			float barTop = 0.5 + clamp(barHigh * uGain, -1.0, 1.0) * 0.44;
			float barBottom = 0.5 + clamp(barLow * uGain, -1.0, 1.0) * 0.44;
			float barBottomMask = smoothstep(barBottom - aa, barBottom + aa, vUv.y);
			float barTopMask = 1.0 - smoothstep(barTop - aa, barTop + aa, vUv.y);
			alpha = barMask * barBottomMask * barTopMask;
		} else if (style == 2) {
			alpha = lineMask;
		} else if (style == 3) {
			alpha = fillMask * 0.32 + lineMask * 0.9;
		} else {
			alpha = max(fillMask, lineMask * 0.5);
		}
		alpha *= waveColor.a;

		// Baseline so a silent/absent pre-analysis still reads as a waveform lane.
		if (uShowBaseline > 0.5) {
			float centre = 1.0 - smoothstep(0.75 / max(uSize.y, 1.0), 1.5 / max(uSize.y, 1.0), abs(vUv.y - 0.5));
			vec4 baselineColor = rampAt(uBaseline, 0.0);
			float baselineAlpha = centre * baselineColor.a * 0.5;
			col = mix(col, baselineColor.rgb, clamp(baselineAlpha * 2.0, 0.0, 1.0));
			alpha = max(alpha, baselineAlpha);
		}

		if (uShowGrid > 0.5 && uBeatSpacing > 0.0001) {
			float g = vUv.x / uBeatSpacing + uBeatPhase;
			float distPx = abs(fract(g + 0.5) - 0.5) * uBeatSpacing * uSize.x;
			float grid = 1.0 - smoothstep(uGridWidth * 0.5, uGridWidth * 1.5, distPx);
			vec4 gridColor = rampAt(uGrid, 0.0);
			col = mix(col, gridColor.rgb, grid * gridColor.a);
			alpha = max(alpha, grid * 0.5 * gridColor.a);
		}

		if (uShowOnsets > 0.5) {
			float onsetDist = 100000.0;
			for (int i = 0; i < ${C7}; i++) {
				if (float(i) < uOnsetCount) {
					float x = uOnsets[i];
					onsetDist = min(onsetDist, abs(vUv.x - x) * uSize.x);
				}
			}
			float onsetMask = 1.0 - smoothstep(uOnsetWidth * 0.5, uOnsetWidth * 1.4, onsetDist);
			if (onsetMask > 0.001) {
				vec4 onsetColor = rampAt(uOnset, 0.0);
				alpha = max(alpha, onsetMask * onsetColor.a * 0.8);
				col = mix(col, onsetColor.rgb, onsetMask * onsetColor.a);
			}
		}

		if (uShowPlayhead > 0.5) {
			float playDist = abs(vUv.x - uPlayheadX) * uSize.x;
			float playMask = 1.0 - smoothstep(uPlayheadWidth * 0.5, uPlayheadWidth * 1.25, playDist);
			vec4 playColor = rampAt(uPlayhead, 0.0);
			alpha = max(alpha, playMask * playColor.a * 0.8);
			col = mix(col, playColor.rgb, playMask * playColor.a * 0.75);
		}

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`,T7=[`fill`,`line`,`ghost`,`bars`],E7={fill:0,line:2,ghost:3,bars:4},e9={style:`fill`,thickness:1.5,color:`#7c8cf8`,grid:{show:!0,color:L(`#d9e6ff`,{opacity:.65}),width:1.5},onsets:{show:!0,color:L(`#fff2bf`,{opacity:.95}),width:1.5},playhead:{show:!0,color:`#ffffff`,width:1.5},baseline:{show:!0,color:L(`#ffffff`,{opacity:.3})}},t9={peaks:`high`,windowBeats:16};function n9(e,t){if(e.length===0)return null;let n=[...e].sort((e,t)=>e.peaksPerSecond-t.peaksPerSecond);if(typeof t==`number`&&Number.isFinite(t)){let e=n[0],r=Math.abs(e.peaksPerSecond-t);for(let i of n){let n=Math.abs(i.peaksPerSecond-t);n<r&&(e=i,r=n)}return e}return t===`low`?n[0]:n[n.length-1]}var r9=po({type:`lookahead-waveform`,name:`Lookahead waveform`,description:`Scrolling peak waveform with a BPM grid, onset markers and playhead from pre-analysis.`,defaults:{gain:1,playheadFraction:.25},validate(e){let t=Z(e);return{gain:Q(t.gain,1,0,3),playheadFraction:Q(t.playheadFraction,.25,0,1)}},view:{defaults:t9,validate(e){let t=Z(e),n=t9.peaks;return(typeof t.peaks==`number`&&Number.isFinite(t.peaks)&&t.peaks>0||t.peaks===`low`||t.peaks===`high`||t.peaks===`auto`)&&(n=t.peaks),{peaks:n,windowBeats:Q(t.windowBeats,t9.windowBeats,1,64)}}},paint:{defaults:e9,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.grid),i=Z(t.onsets),a=Z(t.playhead),o=Z(t.baseline);return{style:l8(t.style,T7,e9.style),thickness:Q(t.thickness,e9.thickness,.5,64),color:$(t.color,n,[`foreground`],e9.color),grid:{show:c8(r.show,e9.grid.show),color:$(r.color,n,[`grid`,`foreground`],e9.grid.color),width:Q(r.width,e9.grid.width,.5,16)},onsets:{show:c8(i.show,e9.onsets.show),color:$(i.color,n,[`accent`,`foreground`],e9.onsets.color),width:Q(i.width,e9.onsets.width,.5,16)},playhead:{show:c8(a.show,e9.playhead.show),color:$(a.color,n,[`playhead`,`foreground`],e9.playhead.color),width:Q(a.width,e9.playhead.width,.5,16)},baseline:{show:c8(o.show,e9.baseline.show),color:$(o.color,n,[`baseline`,`foreground`],e9.baseline.color)}}},resolve:function(e){return{style:e.style,thickness:e.thickness,color:P(e.color,e9.color),grid:{show:e.grid.show,color:P(e.grid.color,e9.grid.color),width:e.grid.width},onsets:{show:e.onsets.show,color:P(e.onsets.color,e9.onsets.color),width:e.onsets.width},playhead:{show:e.playhead.show,color:P(e.playhead.color,e9.playhead.color),width:e.playhead.width},baseline:{show:e.baseline.show,color:P(e.baseline.color,e9.baseline.color)}}}},anchors:[`bottomCenter`,`center`],cost:`low`,params:{gain:{label:`Gain`,min:0,max:3,step:.01,default:1},playheadFraction:{label:`Playhead position`,min:0,max:1,step:.01,default:.25}},create(e){let t=ab(P(e9.color),64,`lookahead-color`),n=ab(P(e9.grid.color),64,`lookahead-grid`),r=ab(P(e9.onsets.color),64,`lookahead-onsets`),i=ab(P(e9.playhead.color),64,`lookahead-playhead`),a=ab(P(e9.baseline.color),64,`lookahead-baseline`),o=ib(y7),s=new Float32Array(y7*4),c=new Float32Array(C7),l=ob(w7,{...sb(),uColor:{value:t.texture},uGrid:{value:n.texture},uOnset:{value:r.texture},uPlayhead:{value:i.texture},uBaseline:{value:a.texture},uPeaks:{value:o.texture},uPeakWidth:{value:y7},uGain:{value:1},uThickness:{value:1.5},uStyle:{value:0},uShowGrid:{value:1},uShowOnsets:{value:1},uShowPlayhead:{value:1},uShowBaseline:{value:1},uGridWidth:{value:1.5},uOnsetWidth:{value:1.5},uPlayheadWidth:{value:1.5},uPlayheadX:{value:.25},uBeatSpacing:{value:.0625},uBeatPhase:{value:0},uOnsetCount:{value:0},uOnsets:{value:c}}),u=a8(l);return{object:u,update(e){let u=e.params,d=e.view,f=e.paint;t.update(f.color),n.update(f.grid.color),r.update(f.onsets.color),i.update(f.playhead.color),a.update(f.baseline.color),cb(l,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height});let p=e.preAnalysis,m=60/(p?.beat&&p.beat.bpm>0?p.beat.bpm:120),h=Math.max(1,d.windowBeats)*m,g=e.playhead,_=Math.max(0,Math.min(.95,u.playheadFraction)),v=g-_*h,y=v+h;S7(n9(p?.peaks?.tiers??[],d.peaks),v,y,s),o.write(s);let b=p?.beat?.offset??0,x=m/h,S=(v-b)/m;c.fill(0);let C=0;if(f.onsets.show&&p?.onsets){for(let e of p.onsets)if(!(e.time<v||e.time>y)&&(c[C]=(e.time-v)/h,(C+=1)>=C7))break}l.uniforms.uColor.value=t.texture,l.uniforms.uGrid.value=n.texture,l.uniforms.uOnset.value=r.texture,l.uniforms.uPlayhead.value=i.texture,l.uniforms.uBaseline.value=a.texture,l.uniforms.uPeaks.value=o.texture,l.uniforms.uPeakWidth.value=y7,l.uniforms.uGain.value=Math.max(0,u.gain),l.uniforms.uThickness.value=Math.max(.5,f.thickness),l.uniforms.uStyle.value=E7[f.style]??0,l.uniforms.uShowGrid.value=+!!f.grid.show,l.uniforms.uShowOnsets.value=+!!f.onsets.show,l.uniforms.uShowPlayhead.value=+!!f.playhead.show,l.uniforms.uShowBaseline.value=+!!f.baseline.show,l.uniforms.uGridWidth.value=Math.max(.5,f.grid.width),l.uniforms.uOnsetWidth.value=Math.max(.5,f.onsets.width),l.uniforms.uPlayheadWidth.value=Math.max(.5,f.playhead.width),l.uniforms.uPlayheadX.value=_,l.uniforms.uBeatSpacing.value=x,l.uniforms.uBeatPhase.value=S,l.uniforms.uOnsetCount.value=C,l.uniforms.uOnsets.value=c},dispose(){o.dispose(),t.dispose(),n.dispose(),r.dispose(),i.dispose(),a.dispose(),l.dispose(),u.geometry.dispose()}}}}),i9=2048,a9=`
	${tb}
	${nb}
	uniform sampler2D uLeft;
	uniform sampler2D uRight;
	uniform sampler2D uMix;
	uniform sampler2D uGrid;
	uniform sampler2D uSubdiv;
	uniform sampler2D uCenter;
	uniform sampler2D uWave;
	uniform float uWaveWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uStyle;
	uniform float uShowLeft;
	uniform float uShowRight;
	uniform float uShowMix;
	uniform float uShowGrid;
	uniform float uShowCenter;
	uniform float uGridWidth;
	uniform float uSubdivWidth;
	uniform float uBeatAligned;
	uniform float uBeats;
	uniform float uSubdivPerBeat;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	float segmentCoverage(float ya, float yb, float y, float halfWidth, float aa) {
		float lo = min(ya, yb) - halfWidth;
		float hi = max(ya, yb) + halfWidth;
		return smoothstep(lo - aa, lo + aa, y) * (1.0 - smoothstep(hi - aa, hi + aa, y));
	}

	float traceMask(float value, float ya, float yb, float halfWidth, float aa, int style) {
		float y = 0.5 + clamp(value * uGain, -1.4, 1.4) * 0.44;
		float line = segmentCoverage(ya, yb, vUv.y, halfWidth, aa);
		float fill = step(min(0.5, y), vUv.y) * step(vUv.y, max(0.5, y));
		// Styles 0 (fill) and 1 (smooth) are aliases with a genuine solid fill under the trace.
		if (style == 0 || style == 1) return clamp(max(line, fill), 0.0, 1.0);
		if (style == 3) return clamp(line + fill * 0.22, 0.0, 1.0);
		return clamp(line, 0.0, 1.0);
	}

	void main() {
		int style = int(uStyle + 0.5);
		vec4 w = waveAt(uWave, uWaveWidth, vUv.x);
		float px = 0.5 / max(uSize.x, 1.0);
		vec4 wa = waveAt(uWave, uWaveWidth, clamp(vUv.x - px, 0.0, 1.0));
		vec4 wb = waveAt(uWave, uWaveWidth, clamp(vUv.x + px, 0.0, 1.0));
		float halfWidth = max(uThickness * 0.5, 0.75) / max(uSize.y, 1.0);
		float aa = 0.75 / max(uSize.y, 1.0);
		vec3 accum = vec3(0.0);
		float colorWeight = 0.0;
		float alpha = 0.0;

		if (uShowLeft > 0.5) {
			float ya = 0.5 + clamp(wa.r * uGain, -1.4, 1.4) * 0.44;
			float yb = 0.5 + clamp(wb.r * uGain, -1.4, 1.4) * 0.44;
			float m = traceMask(w.r, ya, yb, halfWidth, aa, style);
			vec4 c = rampAt(uLeft, vUv.y);
			float weighted = m * c.a;
			accum += c.rgb * weighted;
			colorWeight += weighted;
			alpha = max(alpha, weighted);
		}
		if (uShowRight > 0.5) {
			float ya = 0.5 + clamp(wa.g * uGain, -1.4, 1.4) * 0.44;
			float yb = 0.5 + clamp(wb.g * uGain, -1.4, 1.4) * 0.44;
			float m = traceMask(w.g, ya, yb, halfWidth, aa, style);
			vec4 c = rampAt(uRight, vUv.y);
			float weighted = m * c.a;
			accum += c.rgb * weighted;
			colorWeight += weighted;
			alpha = max(alpha, weighted);
		}
		if (uShowMix > 0.5) {
			float ya = 0.5 + clamp(wa.b * uGain, -1.4, 1.4) * 0.44;
			float yb = 0.5 + clamp(wb.b * uGain, -1.4, 1.4) * 0.44;
			float m = traceMask(w.b, ya, yb, halfWidth, aa, style);
			vec4 c = rampAt(uMix, vUv.y);
			float weighted = m * c.a;
			accum += c.rgb * weighted;
			colorWeight += weighted;
			alpha = max(alpha, weighted);
		}

		vec4 fallback = rampAt(uMix, vUv.y);
		vec3 col = colorWeight > 0.001 ? accum / colorWeight : fallback.rgb;

		if (uShowCenter > 0.5) {
			float center = 1.0 - smoothstep(0.75 / max(uSize.y, 1.0), 1.5 / max(uSize.y, 1.0), abs(vUv.y - 0.5));
			vec4 centerColor = rampAt(uCenter, 0.0);
			float centerAlpha = center * centerColor.a * 0.5;
			col = mix(col, centerColor.rgb, clamp(centerAlpha / max(max(alpha, centerAlpha), 0.001), 0.0, 1.0));
			alpha = max(alpha, centerAlpha);
		}

		if (uShowGrid > 0.5 && uBeatAligned > 0.5 && uBeats > 0.0001) {
			float beatCoord = vUv.x * uBeats;
			float beatDistPx = abs(fract(beatCoord + 0.5) - 0.5) / uBeats * uSize.x;
			float beatLine = 1.0 - smoothstep(uGridWidth * 0.5, uGridWidth * 1.5, beatDistPx);
			if (uSubdivPerBeat > 0.5) {
				float subdivCoord = vUv.x * uBeats * uSubdivPerBeat;
				float subdivDistPx =
					abs(fract(subdivCoord + 0.5) - 0.5) / (uBeats * uSubdivPerBeat) * uSize.x;
				float subdivLine =
					1.0 - smoothstep(uSubdivWidth * 0.5, uSubdivWidth * 1.5, subdivDistPx);
				vec4 subdivColor = rampAt(uSubdiv, 0.0);
				col = mix(col, subdivColor.rgb, clamp(subdivLine * subdivColor.a, 0.0, 1.0));
				alpha = max(alpha, subdivLine * 0.45 * subdivColor.a);
			}
			vec4 gridColor = rampAt(uGrid, 0.0);
			col = mix(col, gridColor.rgb, clamp(beatLine * gridColor.a, 0.0, 1.0));
			alpha = max(alpha, beatLine * 0.5 * gridColor.a);
		}

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`,o9=[`left`,`right`,`mix`],s9=[`fill`,`smooth`,`line`,`ghost`],c9={fill:0,smooth:1,line:2,ghost:3},l9={style:`fill`,thickness:2,left:`#5bcffa`,right:`#f5a9b8`,mix:`#7c8cf8`,grid:{show:!0,color:L(`#c7dbff`,{opacity:.8}),width:1.5},subdivisions:{color:L(`#c7dbff`,{opacity:.4}),width:1},centerLine:{show:!0,color:L(`#ffffff`,{opacity:.35})}},u9={beats:1,seconds:.5,channels:[`left`,`right`,`mix`],subdivision:`off`,persist:!0},d9=po({type:`psyscope`,name:`Psyscope`,description:`Beat-locked psyscope overwriting the waveform in place across a beat-aligned cycle with an optional subdivision grid.`,defaults:{gain:1},validate(e){return{gain:Q(Z(e).gain,1,0,3)}},view:{defaults:u9,validate(e){let t=Z(e),n=[...u9.channels];if(Array.isArray(t.channels)){let e=new Set;n=[];for(let r of t.channels)typeof r==`string`&&o9.includes(r)&&!e.has(r)&&(e.add(r),n.push(r))}return{beats:Q(t.beats,u9.beats,.25,8),seconds:Q(t.seconds,u9.seconds,.05,4),channels:n,subdivision:l8(t.subdivision,xr,u9.subdivision),persist:c8(t.persist,u9.persist)}}},paint:{defaults:l9,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.grid),i=Z(t.subdivisions),a=Z(t.centerLine);return{style:l8(t.style,s9,l9.style),thickness:Q(t.thickness,l9.thickness,.5,64),left:$(t.left,n,[`left`,`foreground`],l9.left),right:$(t.right,n,[`right`,`accent`,`foreground`],l9.right),mix:$(t.mix,n,[`mix`,`foreground`],l9.mix),grid:{show:c8(r.show,l9.grid.show),color:$(r.color,n,[`grid`,`foreground`],l9.grid.color),width:Q(r.width,l9.grid.width,.5,16)},subdivisions:{color:$(i.color,n,[`subdivision`,`grid`,`foreground`],l9.subdivisions.color),width:Q(i.width,l9.subdivisions.width,.5,16)},centerLine:{show:c8(a.show,l9.centerLine.show),color:$(a.color,n,[`baseline`,`foreground`],l9.centerLine.color)}}},resolve:function(e){return{style:e.style,thickness:e.thickness,left:P(e.left,l9.left),right:P(e.right,l9.right),mix:P(e.mix,l9.mix),grid:{show:e.grid.show,color:P(e.grid.color,l9.grid.color),width:e.grid.width},subdivisions:{color:P(e.subdivisions.color,l9.subdivisions.color),width:e.subdivisions.width},centerLine:{show:e.centerLine.show,color:P(e.centerLine.color,l9.centerLine.color)}}}},anchors:[`center`,`bottomCenter`],cost:`low`,params:{gain:{label:`Gain`,min:0,max:3,step:.01,default:1}},create(e){let t=ab(P(l9.left),64,`psyscope-left`),n=ab(P(l9.right),64,`psyscope-right`),r=ab(P(l9.mix),64,`psyscope-mix`),i=ab(P(l9.grid.color),64,`psyscope-grid`),a=ab(P(l9.subdivisions.color),64,`psyscope-subdivisions`),o=ab(P(l9.centerLine.color),64,`psyscope-center`),s=ib(i9),c=new Float32Array(i9*4),l=()=>{for(let e=0;e<i9;e+=1)c[e*4]=0,c[e*4+1]=0,c[e*4+2]=0,c[e*4+3]=1};l();let u=null,d=ob(a9,{...sb(),uLeft:{value:t.texture},uRight:{value:n.texture},uMix:{value:r.texture},uGrid:{value:i.texture},uSubdiv:{value:a.texture},uCenter:{value:o.texture},uWave:{value:s.texture},uWaveWidth:{value:i9},uGain:{value:1},uThickness:{value:2},uStyle:{value:0},uShowLeft:{value:1},uShowRight:{value:1},uShowMix:{value:1},uShowGrid:{value:1},uShowCenter:{value:1},uGridWidth:{value:1.5},uSubdivWidth:{value:1},uBeatAligned:{value:0},uBeats:{value:0},uSubdivPerBeat:{value:0}}),f=a8(d);return{object:f,update(e){var f;let p=e.params,m=e.view,h=e.paint;t.update(h.left),n.update(h.right),r.update(h.mix),i.update(h.grid.color),a.update(h.subdivisions.color),o.update(h.centerLine.color),cb(d,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height});let g=m.channels.includes(`left`),_=m.channels.includes(`right`),v=m.channels.includes(`mix`),y=e.preAnalysis,b=y?.beat?.bpm??0,x=y?.beat?.offset??0,S={playhead:e.playhead,playing:e.playing,bpm:b,offset:x,beats:m.beats,durationSeconds:y?.duration??0,points:i9,previous:u,persist:m.persist},C=Sr(S),w=null,T=null,E=null;if(C.mode===`beat`&&C.lock){let t=C.lock;w=e.waveformWindow({startTime:t.cycleStart,endTime:t.cycleEnd,points:i9,channel:`mix`}),t.cycleSeconds>w.historySeconds+1e-6&&(C=Sr({...S,historySeconds:w.historySeconds}),w=null)}if(!C.frozen){if(C.mode===`beat`&&C.lock){let t=C.lock,n={startTime:t.cycleStart,endTime:t.cycleEnd,points:i9};w||=e.waveformWindow({...n,channel:`mix`}),g&&(T=e.waveformWindow({...n,channel:`left`})),_&&(E=e.waveformWindow({...n,channel:`right`}))}else{let t={seconds:m.seconds,points:i9};w=e.waveformWindow({...t,channel:`mix`}),g&&(T=e.waveformWindow({...t,channel:`left`})),_&&(E=e.waveformWindow({...t,channel:`right`}))}}if(C.reset&&l(),C.frozen)C.reset&&s.write(c);else if(C.mode===`beat`&&C.lock&&w){let e=Math.min(i9,C.writeCount);for(let t=0;t<e;t+=1)c[t*4]=T?.samples[t]??0,c[t*4+1]=E?.samples[t]??0,c[t*4+2]=w.samples[t]??0,c[t*4+3]=1;if(C.clearFrom<i9)for(let t=Math.max(e,C.clearFrom);t<i9;t+=1)c[t*4]=0,c[t*4+1]=0,c[t*4+2]=0,c[t*4+3]=1;s.write(c)}else{for(let e=0;e<i9;e+=1)c[e*4]=T?.samples[e]??0,c[e*4+1]=E?.samples[e]??0,c[e*4+2]=w?.samples[e]??0,c[e*4+3]=1;s.write(c)}u=C.cursor;let D=C.mode===`beat`&&C.lock!==null;d.uniforms.uLeft.value=t.texture,d.uniforms.uRight.value=n.texture,d.uniforms.uMix.value=r.texture,d.uniforms.uGrid.value=i.texture,d.uniforms.uSubdiv.value=a.texture,d.uniforms.uCenter.value=o.texture,d.uniforms.uWave.value=s.texture,d.uniforms.uWaveWidth.value=i9,d.uniforms.uGain.value=Math.max(0,p.gain),d.uniforms.uThickness.value=Math.max(.5,h.thickness),d.uniforms.uStyle.value=c9[h.style]??0,d.uniforms.uShowLeft.value=+!!g,d.uniforms.uShowRight.value=+!!_,d.uniforms.uShowMix.value=+!!v,d.uniforms.uShowGrid.value=+!!h.grid.show,d.uniforms.uShowCenter.value=+!!h.centerLine.show,d.uniforms.uGridWidth.value=Math.max(.5,h.grid.width),d.uniforms.uSubdivWidth.value=Math.max(.5,h.subdivisions.width),d.uniforms.uBeatAligned.value=+!!D,d.uniforms.uBeats.value=D&&C.lock?C.lock.beats:0,d.uniforms.uSubdivPerBeat.value=D?(f=m.subdivision)===`16ths`?4:f===`triplets`?3:0:0},dispose(){s.dispose(),t.dispose(),n.dispose(),r.dispose(),i.dispose(),a.dispose(),o.dispose(),d.dispose(),f.geometry.dispose()}}}});function f9(e,t){return typeof e==`number`&&Number.isFinite(e)?e:t}function p9(e,t,n){return Math.min(n,Math.max(t,e))}function m9(e,t,n=1){let r=f9(e,0),i=f9(t,0),a=Math.max(0,f9(n,1)),o=(i-r)*.5*a,s=(r+i)*.5*a;return{x:o,y:s,level:p9(Math.hypot(o,s),0,1)}}function h9(e,t){let n=f9(t,0);return e===`width`?p9(n,0,1):p9(n,-1,1)}function g9(e,t){let n=h9(e,t);if(e===`width`)return{start:0,end:n};let r=.5,i=n*.5;return{start:Math.min(r,r+i),end:Math.max(r,r+i)}}function _9(e,t,n=`decimal`){let r=h9(e,t);if(n===`percent`){let t=Math.round(r*100);return e===`width`?`${t}%`:t>0?`+${t}%`:`${t}%`}if(e===`width`)return r.toFixed(2);let i=Math.abs(r).toFixed(2);return r>0?`+${i}`:r<0?`-${i}`:i}var v9=512,y9=`
	${tb}
	uniform sampler2D uRing;
	uniform sampler2D uAxes;
	uniform sampler2D uDiagonals;
	uniform float uRadius;
	uniform float uRingWidth;
	uniform float uAxesWidth;
	uniform float uDiagonalWidth;
	uniform float uShowRing;
	uniform float uShowAxes;
	uniform float uShowDiagonals;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void over(inout vec3 col, inout float alpha, vec3 c, float a) {
		if (a <= 0.0001) return;
		float outAlpha = a + alpha * (1.0 - a);
		if (outAlpha <= 0.0001) return;
		col = (c * a + col * alpha * (1.0 - a)) / outAlpha;
		alpha = outAlpha;
	}

	float lineMask(float distance, float halfWidth, float aa) {
		return 1.0 - smoothstep(halfWidth, halfWidth + aa, distance);
	}

	void main() {
		float minDim = max(min(uSize.x, uSize.y), 1.0);
		vec2 local = (vUv - 0.5) * uSize / minDim;
		float radius = max(uRadius, 0.05) * 0.5;
		float r = length(local);
		float aa = 1.5 / minDim;
		float inside = 1.0 - smoothstep(radius - aa, radius + aa, r);

		float ringHalf = max(uRingWidth * 0.5, 0.5) / minDim;
		float ring = lineMask(abs(r - radius), ringHalf, aa);
		float axesHalf = max(uAxesWidth * 0.5, 0.5) / minDim;
		float axes = max(
			lineMask(abs(local.x), axesHalf, aa),
			lineMask(abs(local.y), axesHalf, aa)
		) * inside;
		float diagonalHalf = max(uDiagonalWidth * 0.5, 0.5) / minDim;
		float diagonals = max(
			lineMask(abs(local.x - local.y) * 0.70710678, diagonalHalf, aa),
			lineMask(abs(local.x + local.y) * 0.70710678, diagonalHalf, aa)
		) * inside;

		vec3 col = vec3(0.0);
		float alpha = 0.0;
		if (uShowRing > 0.5) {
			vec4 ringColor = rampAt(uRing, 0.0);
			over(col, alpha, ringColor.rgb, ring * ringColor.a);
		}
		if (uShowAxes > 0.5) {
			vec4 axesColor = rampAt(uAxes, 0.0);
			over(col, alpha, axesColor.rgb, axes * axesColor.a);
		}
		if (uShowDiagonals > 0.5) {
			vec4 diagonalColor = rampAt(uDiagonals, 0.0);
			over(col, alpha, diagonalColor.rgb, diagonals * diagonalColor.a);
		}
		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`,b9=`
	attribute float aT;
	uniform float uPointSize;
	varying float vT;
	void main() {
		vT = aT;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		gl_PointSize = max(uPointSize, 1.0);
	}
`,x9=`
	${tb}
	uniform sampler2D uPoints;
	uniform float uOpacity;
	varying float vT;
	void main() {
		vec2 c = gl_PointCoord - 0.5;
		float d = length(c);
		vec4 pointColor = rampAt(uPoints, vT);
		float alpha = (1.0 - smoothstep(0.28, 0.5, d)) * uOpacity * pointColor.a;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(pointColor.rgb, alpha);
	}
`,S9=`
	attribute float aT;
	varying float vT;
	void main() {
		vT = aT;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`,C9=`
	${tb}
	uniform sampler2D uCurve;
	uniform float uOpacity;
	varying float vT;
	void main() {
		vec4 curveColor = rampAt(uCurve, vT);
		float alpha = uOpacity * curveColor.a;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(curveColor.rgb, alpha);
	}
`,w9=[`points`,`curve`,`both`],T9={style:`points`,points:{color:`#7c8cf8`,size:3.2,gain:1,opacity:.85},curve:{color:`#7c8cf8`,opacity:.7},ring:{show:!0,color:L(`#e6ebff`,{opacity:.65}),thickness:1.5},axes:{show:!0,color:L(`#e6ebff`,{opacity:.28}),thickness:1},diagonals:{show:!0,color:L(`#e6ebff`,{opacity:.18}),thickness:1}},E9={radius:.82},eS={windowSeconds:.035,points:v9},tS=po({type:`goniometer`,name:`Goniometer`,description:`Stereo left/right vectorscope point cloud and curve with a ring, axes and diagonals.`,defaults:E9,validate(e){return{radius:Q(Z(e).radius,E9.radius,.05,1.5)}},view:{defaults:eS,validate(e){let t=Z(e);return{windowSeconds:Q(t.windowSeconds,eS.windowSeconds,.005,2),points:Math.round(Q(t.points,eS.points,32,2048))}}},paint:{defaults:T9,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.points),i=Z(t.curve),a=Z(t.ring),o=Z(t.axes),s=Z(t.diagonals);return{style:l8(t.style,w9,T9.style),points:{color:$(r.color,n,[`points`,`accent`,`foreground`],T9.points.color),size:Q(r.size,T9.points.size,1,16),gain:Q(r.gain,T9.points.gain,0,4),opacity:Q(r.opacity,T9.points.opacity,0,1)},curve:{color:$(i.color,n,[`curve`,`points`,`accent`,`foreground`],T9.curve.color),opacity:Q(i.opacity,T9.curve.opacity,0,1)},ring:{show:c8(a.show,T9.ring.show),color:$(a.color,n,[`ring`,`grid`,`foreground`],T9.ring.color),thickness:Q(a.thickness,T9.ring.thickness,.5,16)},axes:{show:c8(o.show,T9.axes.show),color:$(o.color,n,[`axes`,`grid`,`foreground`],T9.axes.color),thickness:Q(o.thickness,T9.axes.thickness,.5,16)},diagonals:{show:c8(s.show,T9.diagonals.show),color:$(s.color,n,[`diagonals`,`grid`,`foreground`],T9.diagonals.color),thickness:Q(s.thickness,T9.diagonals.thickness,.5,16)}}},resolve:function(e){return{style:e.style,points:{color:P(e.points.color,T9.points.color),size:e.points.size,gain:e.points.gain,opacity:e.points.opacity},curve:{color:P(e.curve.color,T9.curve.color),opacity:e.curve.opacity},ring:{show:e.ring.show,color:P(e.ring.color,T9.ring.color),thickness:e.ring.thickness},axes:{show:e.axes.show,color:P(e.axes.color,T9.axes.color),thickness:e.axes.thickness},diagonals:{show:e.diagonals.show,color:P(e.diagonals.color,T9.diagonals.color),thickness:e.diagonals.thickness}}}},anchors:[`center`],lockedDimensions:!0,cost:`medium`,params:{radius:{label:`Radius`,min:.05,max:1.5,step:.01,default:.82}},create(e){let t=ab(P(T9.ring.color),64,`goniometer-ring`),n=ab(P(T9.axes.color),64,`goniometer-axes`),r=ab(P(T9.diagonals.color),64,`goniometer-diagonals`),i=ab(P(T9.points.color),64,`goniometer-points`),a=ab(P(T9.curve.color),64,`goniometer-curve`),o=ob(y9,{...sb(),uRing:{value:t.texture},uAxes:{value:n.texture},uDiagonals:{value:r.texture},uRadius:{value:E9.radius},uRingWidth:{value:T9.ring.thickness},uAxesWidth:{value:T9.axes.thickness},uDiagonalWidth:{value:T9.diagonals.thickness},uShowRing:{value:1},uShowAxes:{value:1},uShowDiagonals:{value:1}}),s=a8(o);s.userData.localOrder=0;let c=new Float32Array(v9*3),l=new Float32Array(v9),u=new yh;u.setAttribute(`position`,new ih(c,3)),u.setAttribute(`aT`,new ih(l,1));let d=ob(x9,{uPoints:{value:i.texture},uPointSize:{value:T9.points.size},uOpacity:{value:T9.points.opacity}},{vertexShader:b9,blending:2,depthTest:!1,depthWrite:!1}),f=new m_(u,d);f.frustumCulled=!1,f.userData.localOrder=2;let p=ob(C9,{uCurve:{value:a.texture},uOpacity:{value:T9.curve.opacity}},{vertexShader:S9,depthTest:!1,depthWrite:!1}),m=new s_(u,p);m.frustumCulled=!1,m.userData.localOrder=1;let h=new gp;return h.add(s),h.add(m),h.add(f),{object:h,update(e){let s=e.paint,h=e.params;t.update(s.ring.color),n.update(s.axes.color),r.update(s.diagonals.color),i.update(s.points.color),a.update(s.curve.color),cb(o,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height}),o.uniforms.uRing.value=t.texture,o.uniforms.uAxes.value=n.texture,o.uniforms.uDiagonals.value=r.texture,o.uniforms.uRadius.value=Math.max(.05,h.radius),o.uniforms.uRingWidth.value=Math.max(.5,s.ring.thickness),o.uniforms.uAxesWidth.value=Math.max(.5,s.axes.thickness),o.uniforms.uDiagonalWidth.value=Math.max(.5,s.diagonals.thickness),o.uniforms.uShowRing.value=+!!s.ring.show,o.uniforms.uShowAxes.value=+!!s.axes.show,o.uniforms.uShowDiagonals.value=+!!s.diagonals.show,f.visible=s.style!==`curve`,m.visible=s.style!==`points`,d.uniforms.uPoints.value=i.texture,d.uniforms.uPointSize.value=s.points.size,d.uniforms.uOpacity.value=e.transform.opacity*s.points.opacity,p.uniforms.uCurve.value=a.texture,p.uniforms.uOpacity.value=e.transform.opacity*s.curve.opacity;let g=Math.max(2,Math.round(e.view.points)),_=e.waveformWindow({seconds:e.view.windowSeconds,points:g,channel:`left`}).samples,v=e.waveformWindow({seconds:e.view.windowSeconds,points:g,channel:`right`}).samples;c.length!==g*3&&(c=new Float32Array(g*3),l=new Float32Array(g),u.setAttribute(`position`,new ih(c,3)),u.setAttribute(`aT`,new ih(l,1)));let y=Math.max(1,e.width),b=Math.max(1,e.height),x=Math.min(y,b),S=Math.max(.05,h.radius)*.5,C=S*x/y,w=S*x/b;for(let e=0;e<g;e+=1){let t=m9(_[e]??0,v[e]??0,s.points.gain),n=Math.max(-1.5,Math.min(1.5,t.x)),r=Math.max(-1.5,Math.min(1.5,t.y));c[e*3]=n*C,c[e*3+1]=r*w,c[e*3+2]=0,l[e]=t.level}u.attributes.position.needsUpdate=!0,u.attributes.aT.needsUpdate=!0},dispose(){u.dispose(),d.dispose(),p.dispose(),o.dispose(),s.geometry.dispose(),t.dispose(),n.dispose(),r.dispose(),i.dispose(),a.dispose()}}}}),nS=`
	${tb}
	uniform sampler2D uTrack;
	uniform sampler2D uFill;
	uniform sampler2D uBackground;
	uniform float uShowBackground;
	uniform float uInset;
	uniform float uThickness;
	uniform float uShowCorrelation;
	uniform float uShowWidth;
	uniform float uShowBalance;
	uniform vec3 uRows;
	uniform vec2 uCorrelationRange;
	uniform vec2 uWidthRange;
	uniform vec2 uBalanceRange;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void over(inout vec3 col, inout float alpha, vec3 c, float a) {
		if (a <= 0.0001) return;
		float outAlpha = a + alpha * (1.0 - a);
		if (outAlpha <= 0.0001) return;
		col = (c * a + col * alpha * (1.0 - a)) / outAlpha;
		alpha = outAlpha;
	}

	float rectMask(
		float x,
		float y,
		float x0,
		float x1,
		float cy,
		float halfHeight,
		float aax,
		float aay
	) {
		if (x1 - x0 <= 0.0001) return 0.0;
		float mx = smoothstep(x0 - aax, x0 + aax, x) * (1.0 - smoothstep(x1 - aax, x1 + aax, x));
		float my = 1.0 - smoothstep(halfHeight, halfHeight + aay, abs(y - cy));
		return mx * my;
	}

	float fillMask(
		float x,
		float y,
		float x0,
		float span,
		float cy,
		float halfHeight,
		vec2 range,
		float aax,
		float aay
	) {
		if (range.y - range.x <= 0.0001) return 0.0;
		return rectMask(
			x,
			y,
			x0 + range.x * span,
			x0 + range.y * span,
			cy,
			halfHeight,
			aax,
			aay
		);
	}

	void main() {
		float aax = 1.0 / max(uSize.x, 1.0);
		float aay = 1.0 / max(uSize.y, 1.0);
		float x0 = clamp(uInset, 0.0, 0.45);
		float span = max(0.05, 1.0 - 2.0 * x0);
		float barHalf = max(uThickness * 0.5, 0.5) / max(uSize.y, 1.0);
		float fillHalf = max(barHalf * 0.62, 0.75 / max(uSize.y, 1.0));

		float trackMask = 0.0;
		float metersMask = 0.0;
		if (uShowCorrelation > 0.5) {
			trackMask = max(trackMask, rectMask(vUv.x, vUv.y, x0, x0 + span, uRows.x, barHalf, aax, aay));
			metersMask = max(
				metersMask,
				fillMask(vUv.x, vUv.y, x0, span, uRows.x, fillHalf, uCorrelationRange, aax, aay)
			);
		}
		if (uShowWidth > 0.5) {
			trackMask = max(trackMask, rectMask(vUv.x, vUv.y, x0, x0 + span, uRows.y, barHalf, aax, aay));
			metersMask = max(
				metersMask,
				fillMask(vUv.x, vUv.y, x0, span, uRows.y, fillHalf, uWidthRange, aax, aay)
			);
		}
		if (uShowBalance > 0.5) {
			trackMask = max(trackMask, rectMask(vUv.x, vUv.y, x0, x0 + span, uRows.z, barHalf, aax, aay));
			metersMask = max(
				metersMask,
				fillMask(vUv.x, vUv.y, x0, span, uRows.z, fillHalf, uBalanceRange, aax, aay)
			);
		}

		vec3 col = vec3(0.0);
		float alpha = 0.0;
		if (uShowBackground > 0.5) {
			vec4 background = rampAt(uBackground, 0.0);
			over(col, alpha, background.rgb, background.a);
		}
		vec4 track = rampAt(uTrack, 0.0);
		over(col, alpha, track.rgb, trackMask * track.a);
		float rampT = clamp((vUv.x - x0) / span, 0.0, 1.0);
		vec4 fill = rampAt(uFill, rampT);
		over(col, alpha, fill.rgb, metersMask * fill.a);

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`,rS=[`correlation`,`width`,`balance`],iS={correlation:`showCorrelation`,width:`showWidth`,balance:`showBalance`},aS={correlation:`CORRELATION`,width:`WIDTH`,balance:`BALANCE`},oS=[`inside`,`above`,`below`],sS=[`decimal`,`percent`],cS={showCorrelation:!0,showWidth:!0,showBalance:!0},lS={thickness:6,inset:.12,background:{show:!1,color:L(`#0b0e1c`,{opacity:.65})},track:{color:L(`#e6ebff`,{opacity:.16})},fill:{color:`#7c8cf8`},labels:{show:!0,names:!0,scale:!0,color:L(`#e6ebff`,{opacity:.65}),placement:`above`,format:`decimal`}},uS=po({type:`spatial-meters`,name:`Spatial meters`,description:`Stereo correlation, width and balance meters driven by analyzer signals.`,defaults:cS,validate(e){let t=Z(e);return{showCorrelation:c8(t.showCorrelation,cS.showCorrelation),showWidth:c8(t.showWidth,cS.showWidth),showBalance:c8(t.showBalance,cS.showBalance)}},paint:{defaults:lS,validate:function(e){let t=Z(e),n=u8(t),r=Z(t.background),i=Z(t.track),a=Z(t.fill),o=Z(t.labels);return{thickness:Q(t.thickness,lS.thickness,1,64),inset:Q(t.inset,lS.inset,0,.45),background:{show:c8(r.show,lS.background.show),color:$(r.color,n,[`background`,`panel`,`track`],lS.background.color)},track:{color:$(i.color,n,[`track`,`background`,`foreground`],lS.track.color)},fill:{color:$(a.color,n,[`fill`,`meters`,`accent`,`foreground`],lS.fill.color)},labels:{show:c8(o.show,lS.labels.show),names:c8(o.names,lS.labels.names),scale:c8(o.scale,lS.labels.scale),color:$(o.color,n,[`labels`,`text`,`foreground`],lS.labels.color),placement:l8(o.placement,oS,lS.labels.placement),format:l8(o.format,sS,lS.labels.format)}}},resolve:function(e){return{thickness:e.thickness,inset:e.inset,background:{show:e.background.show,color:P(e.background.color,lS.background.color)},track:{color:P(e.track.color,lS.track.color)},fill:{color:P(e.fill.color,lS.fill.color)},labels:{show:e.labels.show,names:e.labels.names,scale:e.labels.scale,color:P(e.labels.color,lS.labels.color),placement:e.labels.placement,format:e.labels.format}}}},anchors:[`center`],cost:`low`,params:{showCorrelation:{label:`Show correlation`,default:!0},showWidth:{label:`Show width`,default:!0},showBalance:{label:`Show balance`,default:!0}},create(e){let t=ab(P(lS.track.color),64,`spatial-meters-track`),n=ab(P(lS.fill.color),64,`spatial-meters-fill`),r=ab(P(lS.background.color),64,`spatial-meters-background`),i=ob(nS,{...sb(),uTrack:{value:t.texture},uFill:{value:n.texture},uBackground:{value:r.texture},uShowBackground:{value:0},uInset:{value:lS.inset},uThickness:{value:lS.thickness},uShowCorrelation:{value:1},uShowWidth:{value:1},uShowBalance:{value:1},uRows:{value:new K(5/6,.5,1/6)},uCorrelationRange:{value:new G(.5,.5)},uWidthRange:{value:new G(0,0)},uBalanceRange:{value:new G(.5,.5)}}),a=a8(i);a.userData.localOrder=0;let o=o8(1);o.mesh.userData.localOrder=1;let s=``,c=(e,t,n,r)=>{let i=s8(e,t,[`spatial-meters`,ne(n.labels.color),+!!n.labels.names,+!!n.labels.scale,n.labels.placement,n.labels.format,n.thickness.toFixed(2),n.inset.toFixed(4),r.join(`,`)].join(`|`));i!==s&&(s=i,o.redraw(e,t,(e,t,i)=>{let a=Math.max(0,Math.min(.45,n.inset))*t,o=t-a,s=o-a,c=i/Math.max(1,r.length),l=Math.max(n.thickness*.5,.5);e.fillStyle=F(n.labels.color,0),e.font=`600 10px ui-monospace, SFMono-Regular, Menlo, monospace`,e.textBaseline=`alphabetic`,r.forEach((t,r)=>{let i=(r+.5)*c,u=(r+1)*c;if(n.labels.names){e.textAlign=`left`;let r=aS[t];n.labels.placement===`inside`?e.fillText(r,a+6,i+3.5):n.labels.placement===`below`?e.fillText(r,a,Math.min(i+l+12,u-4)):e.fillText(r,a,Math.max(11,i-l-4))}if(n.labels.scale){let r=t===`width`?[0,.5,1]:[-1,0,1],i=u-4;e.textAlign=`left`,e.fillText(_9(t,r[0],n.labels.format),a,i),e.textAlign=`center`,e.fillText(_9(t,r[1],n.labels.format),a+s*.5,i),e.textAlign=`right`,e.fillText(_9(t,r[2],n.labels.format),o,i)}})}))},l=new gp;return l.add(a),l.add(o.mesh),{object:l,update(e){let a=e.params,s=e.paint;t.update(s.track.color),n.update(s.fill.color),r.update(s.background.color),cb(i,{time:e.time,opacity:e.transform.opacity,width:e.width,height:e.height});let l=rS.filter(e=>a[iS[e]]),u={correlation:0,width:0,balance:0};l.forEach((e,t)=>{u[e]=1-(t+.5)/l.length});let d=g9(`correlation`,e.signal(`stereoCorrelation`)),f=g9(`width`,e.signal(`width`)),p=g9(`balance`,e.signal(`balance`));i.uniforms.uTrack.value=t.texture,i.uniforms.uFill.value=n.texture,i.uniforms.uBackground.value=r.texture,i.uniforms.uShowBackground.value=+!!s.background.show,i.uniforms.uInset.value=Math.max(0,Math.min(.45,s.inset)),i.uniforms.uThickness.value=Math.max(1,s.thickness),i.uniforms.uShowCorrelation.value=+!!a.showCorrelation,i.uniforms.uShowWidth.value=+!!a.showWidth,i.uniforms.uShowBalance.value=+!!a.showBalance,i.uniforms.uRows.value.set(u.correlation,u.width,u.balance),i.uniforms.uCorrelationRange.value.set(d.start,d.end),i.uniforms.uWidthRange.value.set(f.start,f.end),i.uniforms.uBalanceRange.value.set(p.start,p.end);let m=s.labels.show&&l.length>0;o.mesh.visible=m,m&&c(e.width,e.height,s,l)},dispose(){o.dispose(),t.dispose(),n.dispose(),r.dispose(),i.dispose(),a.geometry.dispose()}}}});function dS(){return new To().register(m8).register(E8).register(ox).register(fx).register(Ex).register(S5).register(a7).register(v7).register(r9).register(d9).register(tS).register(uS)}function fS(e){return typeof e==`function`?e():e}function pS(t,n={}){let r=A(null),i=A(null);return e(()=>{let e=fS(t)??null,a=n.context===void 0?void 0:fS(n.context),s=n.clock===void 0?void 0:fS(n.clock);if(!e){S(r,null),S(i,null);return}let c=_(()=>({fftSize:n.fftSize===void 0?void 0:fS(n.fftSize),waveformHistorySeconds:n.waveformHistorySeconds===void 0?void 0:fS(n.waveformHistorySeconds),preAnalysis:(n.preAnalysis===void 0?void 0:fS(n.preAnalysis))??null})),l;try{l=is(e,{fftSize:c.fftSize,waveformHistorySeconds:c.waveformHistorySeconds,preAnalysis:c.preAnalysis,context:a,clock:s})}catch(e){S(r,null),S(i,e instanceof Error?e:Error(String(e)));return}return S(r,l),S(i,null),()=>{o(r)===l&&S(r,null),l.dispose()}}),e(()=>{let e=o(r);if(!e)return;let t=n.fftSize===void 0?void 0:fS(n.fftSize),i=n.waveformHistorySeconds===void 0?void 0:fS(n.waveformHistorySeconds);e.setAnalysis({fftSize:t??16384,waveformHistorySeconds:i??2.5})}),e(()=>{let e=o(r);if(!e)return;let t=n.preAnalysis===void 0?void 0:fS(n.preAnalysis);e.setPreAnalysis(t??null)}),{get analyzer(){return o(r)},get error(){return o(i)}}}var mS=O(),hS=O(),gS=O(),_S=mS[0],vS=mS[1];mS[2];var yS=hS[0],bS=hS[1],xS=hS[2];function SS(){return _S()}var CS=gS[0],wS=gS[1],TS=gS[2];function ES(){if(!TS())throw Error(`<Signal> must be used inside <Reaction>.`);return CS()}function eC(){return xS()?yS():null}var tC=[`topLeft`,`topRight`,`bottomLeft`,`bottomRight`],nC=[`fps`,`frameMs`,`renderer`,`layerCount`,`drawCalls`,`triangles`,`textures`,`geometries`,`resolution`,`dpr`,`frames`],rC={fps:`FPS`,frameMs:`Frame`,renderer:`Renderer`,layerCount:`Layers`,drawCalls:`Draws`,triangles:`Triangles`,textures:`Textures`,geometries:`Geometries`,resolution:`Resolution`,dpr:`DPR`,frames:`Frames`},iC=`topRight`,aC={topLeft:`Top left`,topRight:`Top right`,bottomLeft:`Bottom left`,bottomRight:`Bottom right`},oC=`kymo.debug.layers3d`,sC=!1;function cC(){try{let e=globalThis.localStorage;if(e){let t=e.getItem(oC),n=t===`true`||t===`1`;return t===`true`||t===`1`||t===`false`||t===`0`?(sC=n,n):(sC=!1,!1)}}catch{}return sC}function lC(e){let t=!!e;sC=t;try{let e=globalThis.localStorage;e&&e.setItem(oC,t?`true`:`false`)}catch{}}var uC={fps:!0,frameMs:!0,renderer:!0,layerCount:!0,drawCalls:!0,triangles:!0,textures:!0,geometries:!0,resolution:!0,dpr:!0,frames:!0};function dC(e){if(e===!1||e==null)return null;let t=e===!0||typeof e!=`object`?{}:e,n=tC.includes(t.corner)?t.corner:iC,r={...uC};if(t.rows&&typeof t.rows==`object`)for(let e of nC){let n=t.rows[e];typeof n==`boolean`&&(r[e]=n)}return{corner:n,collapsed:t.collapsed===!0,layers3D:t.layers3D!==!1,rows:r,style:typeof t.style==`string`?t.style:``,class:typeof t.class==`string`?t.class:``}}function fC(e){return typeof e==`number`&&Number.isFinite(e)}function pC(e,t){if(!t)return`—`;switch(e){case`fps`:return fC(t.fps)?t.fps.toFixed(1):`—`;case`frameMs`:return fC(t.drawMs)?`${t.drawMs.toFixed(2)} ms`:`—`;case`renderer`:return typeof t.renderer==`string`&&t.renderer.trim().length>0?t.renderer.trim():`—`;case`layerCount`:return fC(t.layerCount)?String(Math.round(t.layerCount)):`—`;case`drawCalls`:return fC(t.drawCalls)?String(Math.round(t.drawCalls)):`—`;case`triangles`:return fC(t.triangles)?String(Math.round(t.triangles)):`—`;case`textures`:return fC(t.textures)?String(Math.round(t.textures)):`—`;case`geometries`:return fC(t.geometries)?String(Math.round(t.geometries)):`—`;case`resolution`:return fC(t.width)&&fC(t.height)?`${Math.round(t.width)}×${Math.round(t.height)}`:`—`;case`dpr`:return fC(t.pixelRatio)?`${Number(t.pixelRatio.toFixed(2))}×`:`—`;case`frames`:return fC(t.frames)?String(Math.round(t.frames)):`—`;default:return`—`}}var mC=c(`<button type="button" class="kymo-debug-layers svelte-l3r4f2" aria-label="3D layers view" title="3D layers view"><svg viewBox="0 0 12 12" aria-hidden="true" class="svelte-l3r4f2"><path d="M6 1.5 10.5 3.7 6 5.9 1.5 3.7Z"></path><path d="M2 6 6 8l4-2"></path><path d="M2 8.3 6 10.3l4-2"></path></svg></button>`),hC=l(`<svg viewBox="0 0 12 12" aria-hidden="true" class="svelte-l3r4f2"><path d="M2.5 10V2.5H10"></path></svg>`),gC=l(`<svg viewBox="0 0 12 12" aria-hidden="true" class="svelte-l3r4f2"><path d="M9.5 10V2.5H2"></path></svg>`),_C=l(`<svg viewBox="0 0 12 12" aria-hidden="true" class="svelte-l3r4f2"><path d="M2.5 2V9.5H10"></path></svg>`),vC=l(`<svg viewBox="0 0 12 12" aria-hidden="true" class="svelte-l3r4f2"><path d="M9.5 2V9.5H2"></path></svg>`),yC=c(`<button type="button" class="kymo-debug-corner svelte-l3r4f2"><!></button>`),bC=c(`<div class="kymo-debug-controls svelte-l3r4f2"><!> <div class="kymo-debug-corners svelte-l3r4f2" role="group" aria-label="Debug panel corner"></div></div>`),xC=c(`<div><span class="kymo-debug-label svelte-l3r4f2"> </span> <span class="kymo-debug-value svelte-l3r4f2"> </span></div>`),SC=c(`<div class="kymo-debug-body svelte-l3r4f2"><div class="kymo-debug-rows svelte-l3r4f2"></div></div>`),CC=c(`<aside data-testid="kymo-debug-panel" aria-label="Debug panel"><div class="kymo-debug-header svelte-l3r4f2"><button type="button" class="kymo-debug-toggle svelte-l3r4f2"><span class="kymo-debug-title svelte-l3r4f2">Debug</span> <svg class="kymo-debug-caret svelte-l3r4f2" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"></path></svg></button> <!></div> <!></aside>`);function wC(n,i){D(i,!0);let a=k(i,`layers3D`,3,!1),c=k(i,`onlayers3dtoggle`,3,void 0),l=k(i,`onopenchange`,3,void 0),p=A(r(_(()=>i.options.corner))),b=A(r(_(()=>i.options.collapsed))),T=A(null);e(()=>{l()?.(!o(b))}),e(()=>()=>l()?.(!1)),e(()=>{let e=i.scene;if(S(T,null),!e)return;let t=()=>{S(T,e.getStats(),!0)};t();let n=setInterval(t,250);return()=>clearInterval(n)});let O=E(()=>nC.filter(e=>i.options.rows[e]));var M=CC(),N=h(M),P=h(N),F=g(P,2),ee=e=>{var n=bC(),r=h(n),l=e=>{var n=mC();d(()=>j(n,`aria-pressed`,a())),s(`click`,n,()=>c()?.()),t(e,n)};f(r,e=>{i.options.layers3D&&e(l)});var u=g(r,2);y(u,20,()=>tC,e=>e,(e,n)=>{var r=yC(),i=h(r),a=e=>{var n=hC();t(e,n)},c=e=>{var n=gC();t(e,n)},l=e=>{var n=_C();t(e,n)},u=e=>{var n=vC();t(e,n)};f(i,e=>{n===`topLeft`?e(a):n===`topRight`?e(c,1):n===`bottomLeft`?e(l,2):e(u,-1)}),x(r),d(()=>{j(r,`aria-label`,`${aC[n]} corner`),j(r,`title`,`${aC[n]} corner`),j(r,`aria-pressed`,o(p)===n)}),s(`click`,r,()=>S(p,n,!0)),t(e,r)}),x(u),x(n),t(e,n)};f(F,e=>{o(b)||e(ee)}),x(N);var I=g(N,2),L=e=>{var n=SC(),r=h(n);y(r,20,()=>o(O),e=>e,(e,n)=>{var r=xC(),i=h(r),a=m(i,!0),s=g(i,2),c=m(s,!0);x(r),d(e=>{C(r,1,`kymo-debug-row ${n===`renderer`?`kymo-debug-row-wide`:``}`,`svelte-l3r4f2`),j(r,`data-row`,n),u(a,rC[n]),j(s,`data-row-value`,n),u(c,e)},[()=>pC(n,o(T))]),t(e,r)}),x(r),x(n),t(e,n)};f(I,e=>{o(b)||e(L)}),x(M),d(()=>{C(M,1,`kymo-debug-panel ${i.options.class??``}`,`svelte-l3r4f2`),j(M,`data-corner`,o(p)),j(M,`data-collapsed`,o(b)?`true`:`false`),w(M,i.options.style),j(P,`aria-expanded`,!o(b)),j(P,`aria-label`,o(b)?`Expand debug panel`:`Collapse debug panel`),j(P,`title`,o(b)?`Expand debug panel`:`Collapse debug panel`)}),s(`click`,P,()=>S(b,!o(b))),t(n,M),v()}a([`click`]);var TC=class{token;anchor;#e=A(void 0);#t=void 0;constructor(e,t){this.token=e,this.anchor=t}get order(){return o(this.#e)}setOrder(e){this.#t!==e&&(this.#t=e,S(this.#e,e,!0))}assignedOrder(){return this.#t}},EC=2,ew=4,tw=class{#e=new Map;#t=null;#n=null;#r=!1;#i=!1;attachRoot(e){return this.#i?()=>{}:(this.#t=e,this.#o(),typeof MutationObserver<`u`&&(this.#n=new MutationObserver(()=>{this.#a()}),this.#n.observe(e,{childList:!0,subtree:!0})),()=>{this.#n?.disconnect(),this.#n=null,this.#t===e&&(this.#t=null)})}register(e,t){let n=this.#e.get(e);if(n&&n.anchor===t)return this.#o(),this.#a(),n;let r=new TC(e,t);return n&&r.setOrder(n.assignedOrder()),this.#e.set(e,r),this.#o(),this.#a(),r}unregister(e){this.#e.delete(e)&&(this.#o(),this.#a())}dispose(){this.#i=!0,this.#n?.disconnect(),this.#n=null,this.#e.clear(),this.#t=null}#a(){this.#r||this.#i||(this.#r=!0,queueMicrotask(()=>{this.#r=!1,this.#i||this.#o()}))}#o(){let e=this.#t,t=[];for(let n of this.#e.values()){let r=n.anchor;r.isConnected&&(!e||e.contains(r))&&t.push(n)}t.sort((e,t)=>{if(e.anchor===t.anchor)return 0;let n=e.anchor.compareDocumentPosition(t.anchor);return n&ew?-1:n&EC?1:0});for(let e=0;e<t.length;e+=1)t[e]?.setOrder(e)}},nw=O(),rw=l(`<path fill="none" stroke-linejoin="miter"></path>`),iw=l(`<svg class="kymo-outline-overlay svelte-1qj2ofj" aria-hidden="true" focusable="false"></svg>`),aw=c(`<div><canvas class="kymo-canvas svelte-1qj2ofj" aria-label="Kymo visualizer"></canvas> <!> <!> <!></div>`);function ow(i,a){D(a,!0);let s=k(a,`preAnalysis`,3,void 0),c=k(a,`debug`,3,void 0),l=k(a,`view3d`,3,void 0),u=k(a,`onlayerpointerdown`,3,void 0),m=k(a,`onlayerpointermove`,3,void 0),O=k(a,`onlayerpointerup`,3,void 0),M=k(a,`onlayerpointerenter`,3,void 0),N=k(a,`onlayerpointerleave`,3,void 0),P=k(a,`onlayermove`,3,void 0),F=k(a,`onlayerresize`,3,void 0),ee=k(a,`class`,3,``),I=k(a,`style`,3,``),L=dS(),te=E(()=>a.registry??L),ne=E(()=>dC(c())),re=E(()=>ys(l()??null)),ie=E(()=>o(ne)!==null&&o(ne).layers3D);function ae(e){if(e===!0)return!0;if(e===!1)return!1;if(e&&typeof e==`object`&&typeof e.enabled==`boolean`)return e.enabled}let oe=_(()=>ae(l())),se=A(r(_(()=>{let e=ae(l());return e===void 0?cC():e}))),ce=A(r(_(()=>o(ne)?!o(ne).collapsed:!1))),le=E(()=>o(ie)?o(se)&&o(ce):o(re).enabled),ue=A(null),de=A(null),fe=A(null),pe=A(r([])),me=new tw;{let e=me;nw[1](e)}function he(e){return{yaw:e.angle.yaw,pitch:e.angle.pitch,zoom:e.zoom,rotate:e.rotate,zoomControl:e.zoomControl,rotateButton:[...e.rotateButton]}}let ge=_(()=>he(o(re)));function _e(){S(se,!o(se)),lC(o(se))}function ve(e){S(ce,e,!0)}vS({get scene(){return o(fe)},get analyzer(){return a.analyzer}}),e(()=>{let e=o(ue),t=a.analyzer,n=o(te);if(!e||!t){S(fe,null);return}let r=new t8({canvas:e,analyzer:t,registry:n,view3D:_(()=>{let e=o(re);return ge=he(e),{enabled:o(le),angle:{yaw:e.angle.yaw,pitch:e.angle.pitch},zoom:e.zoom,rotate:e.rotate,zoomControl:e.zoomControl,rotateButton:[...e.rotateButton]}})});return S(fe,r,!0),a.onready?.(r),()=>{o(fe)===r&&S(fe,null),r.dispose()}}),e(()=>{let e=o(fe),t=o(re);if(!e)return;let n=ge,r=he(t);if(r.yaw===n.yaw&&r.pitch===n.pitch&&r.zoom===n.zoom&&r.rotate===n.rotate&&r.zoomControl===n.zoomControl&&ds(r.rotateButton,n.rotateButton))return;let i=e.view3D,a={enabled:i.enabled,angle:{yaw:r.yaw===n.yaw?i.angle.yaw:r.yaw,pitch:r.pitch===n.pitch?i.angle.pitch:r.pitch},zoom:r.zoom===n.zoom?i.zoom:r.zoom,rotate:r.rotate,zoomControl:r.zoomControl,rotateButton:[...r.rotateButton]};ge=r,e.setView3D(a)}),e(()=>{let e=o(fe),t=o(le);if(!e)return;let n=e.view3D;n.enabled!==t&&e.setView3D({enabled:t,angle:{yaw:n.angle.yaw,pitch:n.angle.pitch},zoom:n.zoom,rotate:n.rotate,zoomControl:n.zoomControl,rotateButton:[...n.rotateButton]})}),e(()=>{let e=ae(l());e!==oe&&(oe=e,S(se,e===void 0?cC():e,!0))}),e(()=>{o(ne)||S(ce,!1)}),e(()=>{let e=o(fe);if(e)return e.subscribeLayerPointer(e=>{switch(e.type){case`pointerdown`:u()?.(e);break;case`pointermove`:m()?.(e);break;case`pointerup`:O()?.(e);break;case`pointerenter`:M()?.(e);break;case`pointerleave`:N()?.(e)}})}),e(()=>{let e=o(fe),t=P();if(e&&t)return e.subscribeLayerMove(t)}),e(()=>{let e=o(fe),t=F();if(e&&t)return e.subscribeLayerResize(t)}),e(()=>{let e=o(de);if(e)return me.attachRoot(e)}),e(()=>{s()!==void 0&&a.analyzer.setPreAnalysis(s()??null)}),e(()=>{let e=o(fe);if(!e){S(pe,[],!0);return}let t=e.subscribeOutlines(e=>{S(pe,e.map(to),!0)});return()=>{t(),S(pe,[],!0)}}),n(()=>{S(fe,null),me.dispose()});var ye=aw(),be=h(ye);T(be,e=>S(ue,e),()=>o(ue));var R=g(be,2),xe=e=>{var n=iw();y(n,21,()=>o(pe),e=>`${e.scope}:${e.layerId}`,(e,n)=>{var r=rw();d(()=>{j(r,`data-layer-id`,o(n).layerId),j(r,`data-outline-scope`,o(n).scope),j(r,`data-outline-style`,o(n).style),j(r,`d`,o(n).d),j(r,`stroke`,o(n).color),j(r,`stroke-width`,o(n).thickness),j(r,`stroke-dasharray`,o(n).dashArray??void 0),j(r,`stroke-linecap`,o(n).lineCap)}),t(e,r)}),x(n),t(e,n)};f(R,e=>{o(pe).length>0&&e(xe)});var Se=g(R,2);p(Se,()=>a.children??b);var Ce=g(Se,2),z=e=>{wC(e,{get scene(){return o(fe)},get options(){return o(ne)},get layers3D(){return o(se)},onlayers3dtoggle:_e,onopenchange:ve})};f(Ce,e=>{o(ne)&&e(z)}),x(ye),T(ye,e=>S(de,e),()=>o(de)),d(()=>{C(ye,1,`kymo-scene ${ee()??``}`,`svelte-1qj2ofj`),j(ye,`data-debug-3d`,o(le)?`true`:`false`),w(ye,I())}),t(i,ye),v()}function sw(e){let t={};return e.view!==void 0&&(t.view=e.view),e.params!==void 0&&(t.params=e.params),e.paint!==void 0&&(t.paint=e.paint),e.transform!==void 0&&(t.transform=e.transform),e.effects!==void 0&&(t.effects=e.effects),e.outline!==void 0&&(t.outline=e.outline),e.preAnalysis!==void 0&&(t.preAnalysis=e.preAnalysis),e.visible!==void 0&&(t.visible=e.visible),t}var cw=c(`<span class="kymo-layer-anchor" hidden="" aria-hidden="true"></span> <!>`,1);function lw(r,a){D(a,!0);let s=k(a,`id`,3,void 0),c=k(a,`view`,3,void 0),l=k(a,`params`,3,void 0),u=k(a,`paint`,3,void 0),d=k(a,`transform`,3,void 0),f=k(a,`effects`,3,void 0),m=k(a,`outline`,3,void 0),h=k(a,`preAnalysis`,3,void 0),y=k(a,`visible`,3,void 0),x=k(a,`orderId`,3,void 0),C=SS(),w=nw[2]()?nw[0]():null,O=Symbol(`kymo-layer`),j=A(null),M=A(null),N=A(null),P=null,F=null,ee,I=E(()=>o(M)?.order),L=E(()=>x()===void 0?o(I):x());function te(){let e=P;P=null,e&&(o(N)===e.handle&&S(N,null),F===e.handle&&(F=null,ee=void 0),e.handle.remove())}e(()=>{let e=o(j),t=w;if(!e||!t)return;let n=t.register(O,e);return S(M,n),()=>{o(M)===n&&S(M,null),t.unregister(O)}}),e(()=>{let e=C.scene,t=a.type,n=s(),r=P;if(r&&r.scene===e&&r.type===t&&r.id===n||(te(),!e||!t))return;let i=_(()=>o(L)),p=e.addLayer({type:t,id:n,...i===void 0?{}:{orderId:i},view:_(()=>c()),params:_(()=>l()),paint:_(()=>u()),transform:_(()=>d()),effects:_(()=>f()),outline:_(()=>m()),preAnalysis:_(()=>h()),visible:_(()=>y())});P={scene:e,type:t,id:n,handle:p},F=p,ee=i,S(N,p,!0)}),e(()=>{let e=o(N),t=o(L);e&&(F===e?ee!==t&&(ee=t,t!==void 0&&e.setConfig({orderId:t})):(F=e,ee=t))}),e(()=>{let e=o(N),t=sw({view:c(),params:l(),paint:u(),transform:d(),effects:f(),outline:m(),preAnalysis:h(),visible:y()});e&&e.setConfig(t)}),n(te),bS({get handle(){return o(N)}});var ne=cw(),re=i(ne);T(re,e=>S(j,e),()=>o(j));var ie=g(re,2);p(ie,()=>a.children??b),t(r,ne),v()}var uw=new WeakMap,dw=null;function fw(){let e=new AudioContext({latencyHint:`interactive`}),t=e.createMediaElementSource.bind(e);return e.createMediaElementSource=n=>{let r=uw.get(n);if(!r){r=t(n);let i=r.disconnect.bind(r);r.connect(e.destination),r.disconnect=(...t)=>{t[0]!==e.destination&&Reflect.apply(i,r,t)},uw.set(n,r)}return r},e}function pw(){return dw??=fw()}export{eC as a,pS as c,pn as d,wS as i,bi as l,lw as n,ES as o,ow as r,SS as s,pw as t,fi as u};