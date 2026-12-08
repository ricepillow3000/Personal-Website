import{a as p,b as h,g as n,s as f,e}from"./main-CNS3n_A8.js";import{b as $,w as m,h as b}from"./common-Xb2ysAFn.js";function y(){const i=p.sideQuests.length;let c="M50 0";for(let s=0;s<i;s++)c+=` C ${s%2?90:10} ${s*100+35}, ${s%2?10:90} ${s*100+65}, 50 ${s*100+100}`;return{title:"SIDE QUESTS",html:`${m("ROUTE")}${$}${b("SIDE QUESTS","Every job taught me something, in code and on the floor.")}
      <div class="route" style="--n:${i}">
        <svg class="route-line" viewBox="0 0 100 ${i*100}" preserveAspectRatio="none" aria-hidden="true">
          <path class="route-under" d="${c}" pathLength="1"/><path class="route-dash" d="${c}"/>
        </svg>
        ${p.sideQuests.map((s,o)=>`<article class="stop ${o%2?"right":"left"}" data-nav tabindex="0">
            <span class="stop-pin" aria-hidden="true">${o+1}</span>
            <div class="stop-card">
              <div class="stop-head"><span class="stop-title">${e(s.title)}</span><span class="stop-meta">${e(s.place)} · ${e(s.dates)}</span></div>
              <p class="stop-stat"><b>${e(s.stat[0])}</b><span>${e(s.stat[1])}</span></p>
              <p class="stop-how"><b>HOW</b> ${e(s.how)}</p>
              <span class="lesson"><b class="ql-tag">REWARD ★</b><span class="ql-text">${e(s.lesson)}</span></span>
              <span class="stop-clear${/present/i.test(s.dates)?" active":""}" aria-hidden="true">${/present/i.test(s.dates)?"ACTIVE":"CLEAR"}</span>
            </div></article>`).join("")}
      </div>`,intro(s){if(h())return;const o=s.querySelector(".route-under");n.fromTo(o,{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:.8,ease:"power3.out",clearProps:"strokeDasharray,strokeDashoffset"});const d=performance.now(),l="IntersectionObserver"in window&&new IntersectionObserver(t=>t.forEach(a=>{if(!a.isIntersecting)return;l.unobserve(a.target);const r=Number(a.target.dataset.i),u=Math.max(0,(.1+r*.22+.12)*1e3-(performance.now()-d));setTimeout(()=>s.isConnected&&f("questPin",r),u)}),{threshold:.15});s.querySelectorAll(".stop").forEach((t,a)=>{const r=.1+a*.22;n.from(t.querySelector(".stop-pin"),{scale:0,rotation:-120,duration:.3,ease:"back.out(3)",delay:r,clearProps:"transform"}),t.dataset.i=String(a),l&&l.observe(t),n.from(t.querySelector(".stop-card"),{x:t.classList.contains("right")?160:-160,skewX:t.classList.contains("right")?-14:14,autoAlpha:0,duration:.32,ease:"back.out(2)",delay:r+.05,clearProps:"transform,opacity,visibility"}),n.from(t.querySelector(".stop-clear"),{scale:3,rotation:-40,autoAlpha:0,duration:.2,ease:"power4.in",delay:r+.35,clearProps:"transform,opacity,visibility"})})}}}export{y as default};
