import{r as X,a as S,b as $,g as o,m as T,s as g,e as d}from"./main-D_YFhCE8.js";import{b as R,s as I,w as N,h as P}from"./common-BzxtrBcs.js";let k=null,q=!1,w=0;function j(L){const x=X(S.skills,L.company?.order?.skills),M=e=>e==="MAX"?10:Number(e)||0,y=S.missions.length;return{title:"SKILLS",html:`${N("LEVELS")}${R}${P("SKILLS",`Level out of 10. ${window.matchMedia?.("(pointer: coarse)").matches?"Tap":"Point at"} a skill to see where I proved it.`)}
      <div class="crew">
        <div class="crew-star" aria-hidden="true"></div>
                <div class="crew-board">
        <span class="crew-cursor" aria-hidden="true"><i></i></span>
        <ol class="crew-list">
          ${x.map((e,c)=>{const s=M(e.rank),n=c===0?'<span class="crew-tag" aria-hidden="true"><b>CORE</b></span>':c===3?'<span class="crew-tag" aria-hidden="true"><b>KIT</b></span>':"";return`<li class="crew-row" data-nav tabindex="0" data-proof="${d(e.proof)} · used in ${e.uses.length} of ${y} live apps" data-name="${d(e.name)}"
                aria-label="${d(e.name)}: level ${d(e.rank)}, used in ${e.uses.length} of ${y} projects. ${d(e.proof)}">
                ${n}
                <span class="crew-name" aria-hidden="true">${d(e.name)}</span>
                <span class="crew-dot" aria-hidden="true">${s>=8?'<i class="crew-spark"></i>':"•"}</span>
                <span class="crew-lv" aria-hidden="true"><small>LV</small>${s>=10?"MAX":s}</span>
                <span class="crew-m${s>=10?" crew-max":""}" aria-hidden="true">${Array.from({length:10},(l,i)=>`<b style="--k:${i}"${i<s?` class="f${i===s-1?" t":""}"`:""}></b>`).join("")}</span>
              </li>`}).join("")}
        </ol>
        <div class="crew-detail" aria-hidden="true">
          <b class="cd-name"></b>
          <span class="cd-rank"><small>LV</small><b class="cd-lv"></b></span>
          <span class="cd-stars">${"<i></i>".repeat(5)}</span>
          <p class="cd-proof"></p>
        </div>
        </div>
        <div class="crew-side" aria-hidden="true">
          <div class="ransom crew-word" data-ransom="RECEIPTS"></div>
          <p class="crew-ask">Which skill do you want proof of?</p>
        </div>
      </div>`,after(e){const c=[...e.querySelectorAll(".crew-row")],s=e.querySelector(".crew-cursor"),n=e.querySelector(".crew-detail");let l=null;const i=()=>{const t=Math.min(...c.map(r=>r.offsetLeft+r.querySelector(".crew-name").offsetLeft));Number.isFinite(t)&&s.style.setProperty("--cl",`${Math.max(0,t-26)}px`)},h=()=>{i(),l&&o.set(s,{y:l.offsetTop,height:l.offsetHeight})};window.ResizeObserver&&new ResizeObserver(h).observe(e.querySelector(".crew-list")),document.fonts?.ready.then(h);const p=document.createElement("span");p.className="rive-meter",p.setAttribute("aria-hidden","true");const f=T(p,{src:"assets/rive/meter.riv",artboard:"Meter",stateMachine:"Meter SM"}),A=e.querySelector(".crew");new MutationObserver((t,r)=>{A.isConnected||(f.stop(),r.disconnect())}).observe(e,{childList:!0});const v=(t,r)=>{if(!t||t===l)return;l=t,c.forEach(a=>a.classList.toggle("on",a===t));const u=t.querySelector(".crew-lv").lastChild.textContent,m=u==="MAX"?10:Number(u);if(n.querySelector(".cd-name").textContent=t.dataset.name,n.querySelector(".cd-lv").textContent=u,n.querySelectorAll(".cd-stars i").forEach((a,C)=>a.classList.toggle("on",C<Math.round(m/2))),n.querySelector(".cd-proof").textContent=t.dataset.proof,t.querySelector(".crew-m").append(p),f.set("level",m),f.set("max",u==="MAX"),r||f.fire("pop"),!r){const a=performance.now();g(a-w>140?"skillUp":"hvRow",m),w=a}const b={y:t.offsetTop,height:t.offsetHeight};if(r||$()){o.set(s,b);return}o.to(s,{...b,duration:.2,ease:"back.out(2.2)",overwrite:!0}),o.fromTo(s.firstElementChild,{scaleX:.6},{scaleX:1,duration:.22,ease:"back.out(2.6)"}),o.fromTo(n.children,{x:24,opacity:0},{x:0,opacity:1,duration:.2,ease:"back.out(2.4)",stagger:.03,clearProps:"transform,opacity"}),o.fromTo(t.querySelectorAll(".crew-m b.f"),{scaleY:.2,y:6},{scaleY:1,y:0,duration:.22,ease:"back.out(3)",stagger:.03,clearProps:"transform"});const E=n.querySelector(".cd-lv");if(u!=="MAX"){const a={v:0};o.to(a,{v:m,duration:.3,ease:"power2.out",onUpdate:()=>{E.textContent=String(Math.round(a.v))}})}};c.forEach(t=>{t.addEventListener("pointerenter",()=>v(t)),t.addEventListener("focus",()=>v(t)),t.addEventListener("click",()=>{if(t!==l||performance.now()-w<300)return;const r=t.querySelector(".crew-lv").lastChild.textContent;g("skillUp",r==="MAX"?10:Number(r)),w=performance.now()})}),requestAnimationFrame(()=>{i(),v(c[0],!0)}),k=()=>s.isConnected&&h(),q||(q=!0,window.addEventListener("resize",()=>k?.(),{passive:!0}))},intro(e){$()||(I(e.querySelectorAll(".crew-row"),{x:160,skewX:-22,autoAlpha:0},{stagger:.04,duration:.26}),o.from(e.querySelector(".crew-star"),{scale:0,rotation:-180,duration:.5,ease:"back.out(1.8)",clearProps:"transform"}),o.from(e.querySelector(".crew-cursor i"),{scaleX:0,duration:.3,ease:"back.out(2.4)",delay:.25}))}}}export{j as default};
