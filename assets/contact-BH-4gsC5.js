import{b as f,m,g as s,e as a,a as d}from"./main-D_YFhCE8.js";import{b as k,E as u,w as p,h as b}from"./common-BzxtrBcs.js";function C(){const t=d.links;return{title:"CONTACT",html:`${p("CALLING")}${k}${b("CONTACT")}
      <div class="card-stage"><div class="pg-rays-win" aria-hidden="true"><div class="pg-rays"></div></div><div class="ccard" id="ccard">
        <div class="ccard-face ccard-front" aria-hidden="true"><div class="ccard-emblem"></div></div>
        <div class="ccard-face ccard-back">
          <span class="ccard-name">${a(d.name)}</span>
          <span class="ccard-role">${a(d.role)}</span>
        </div>
      </div></div>
      <div class="contact-btns" data-in>
        <a class="btn btn-primary" data-nav data-magnetic href="${a(t.linkedin)}" target="_blank" rel="noopener noreferrer" data-track="linkedin_click"><svg class="btn-ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M2 2h20v20H2z M5.5 9.5h3v9h-3zM7 4.6a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5zM10.5 9.5h2.9v1.3c.5-.9 1.6-1.6 3.1-1.6 2.6 0 3.5 1.6 3.5 4.2v5.1h-3v-4.6c0-1.2-.3-2.1-1.4-2.1-1.2 0-1.6.9-1.6 2.1v4.6h-3z" fill="currentColor" fill-rule="evenodd"/></svg> Connect on LinkedIn ${u}</a>
        <a class="btn" data-nav href="mailto:${a(t.email)}" data-track="email_click"><svg class="btn-ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><mask id="ccMailCut"><rect width="24" height="24" fill="#fff"/><path d="M3.5 6.5 12 13l8.5-6.5" fill="none" stroke="#000" stroke-width="2.2" stroke-linejoin="miter"/></mask><path d="M2 5h20v14H2z" fill="currentColor" mask="url(#ccMailCut)"/></svg> ${a(t.email)}</a>
        <a class="btn" data-nav href="${a(t.github)}" target="_blank" rel="noopener noreferrer" data-track="github_click">GitHub ${u}</a>
        <a class="btn btn-accent" data-nav href="${a(t.pdf)}" download data-track="pdf_click">↓ PDF resume</a>
      </div>`,after(r){const i=r.querySelector("#ccard");if(f())return;const o=r.querySelector(".pg-rays-win"),l=m(o,{src:"assets/rive/rays.riv",artboard:"Rays",stateMachine:"Rays SM",fit:"Cover"});new MutationObserver((n,e)=>{o.isConnected||(l.stop(),e.disconnect())}).observe(r,{childList:!0}),s.fromTo(i,{rotationY:180,scale:.8},{rotationY:0,scale:1,duration:.6,ease:"back.out(1.4)",delay:.1,onComplete:()=>l.fire("land")});const c=r.querySelector(".card-stage"),v=s.quickTo(i,"rotationY",{duration:.5,ease:"power3.out"}),h=s.quickTo(i,"rotationX",{duration:.5,ease:"power3.out"});c.addEventListener("pointermove",n=>{const e=c.getBoundingClientRect();v(((n.clientX-e.left)/e.width-.5)*22),h(-((n.clientY-e.top)/e.height-.5)*16)}),c.addEventListener("pointerleave",()=>{v(0),h(0)})}}}export{C as default};
