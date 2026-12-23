// Shared rules for every compiled site. Lengths use --u, the size of one design
// pixel: the sketch scales with the screen and keeps its exact proportions.
export const SITE_STYLES = `*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:96px}
body{margin:0;background:var(--color-background);color:var(--color-text);font-family:var(--font-body);line-height:1.25;-webkit-font-smoothing:antialiased}
[hidden]{display:none!important}
.page{container-type:inline-size;overflow-x:clip;min-height:100vh}
.page>*{--u:calc(min(100cqw,1440px)/1440);--gap:calc((100cqw - min(100cqw,1440px))/2)}
.stage{position:relative;isolation:isolate;width:calc(1440*var(--u));margin-inline:auto}
.el{position:absolute;margin:0;padding:0;border:0 solid transparent;background:none;color:inherit;font:inherit;text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center;transition:transform .18s ease,box-shadow .18s ease,filter .18s ease}
.s-text{display:block;height:auto!important;text-align:start}
.s-rect>.t{flex:1;padding:calc(12*var(--u))}
.t{margin:0;font:inherit;color:inherit;white-space:pre-line;overflow-wrap:break-word;max-width:100%}
.is-heading{font-family:var(--font-heading)}
a.el,button.el,[role=button]{cursor:pointer}
.s-image{overflow:hidden}
.s-image>img{width:100%;height:100%;object-fit:cover;display:block;opacity:var(--picture,1)}
.art{position:absolute;inset:0;border-radius:inherit;background:radial-gradient(circle at 25% 20%,color-mix(in srgb,var(--color-accent) 70%,transparent),transparent 55%),radial-gradient(circle at 80% 85%,color-mix(in srgb,var(--color-primary) 60%,transparent),transparent 60%),var(--color-surface)}
:focus-visible{outline:2px solid var(--color-accent);outline-offset:3px}
ul.t{list-style:none;display:grid;gap:.6em;width:100%}
.c-input{display:block}
.c-input input,.c-input textarea{width:100%;height:100%;padding:0 calc(14*var(--u));border:1px solid var(--line,var(--color-muted));border-radius:inherit;background:inherit;color:var(--color-text);font:inherit;resize:none}
.c-input textarea{padding-block:calc(12*var(--u))}
.c-input ::placeholder{color:var(--color-muted);opacity:1}
.c-input [aria-invalid=true]{border-color:#e5484d}
.field-note{position:absolute;inset-inline-start:0;top:100%;font-size:12px;color:#e5484d;padding-top:2px;text-align:start}
.c-navbar{display:flex;align-items:center;justify-content:space-between;gap:1.5em;padding-inline:calc(var(--gap)*var(--bleed,0) + 32*var(--u))}
.is-sticky{position:sticky!important;top:0;z-index:60!important;backdrop-filter:blur(14px)}
.brand{font-family:var(--font-heading);font-weight:700;font-size:1.15em;color:inherit;text-decoration:none;white-space:nowrap}
.links{display:flex;gap:1.8em}
.links a,.links span{color:inherit;text-decoration:none;opacity:.82}
.links a:hover,.links a:focus-visible{opacity:1;text-decoration:underline;text-underline-offset:.35em}
.menu-button{display:none;width:44px;height:44px;border:0;background:none;color:inherit;cursor:pointer;font-size:22px;line-height:1}
dialog{border:0;padding:0;margin:auto;background:none;color:inherit;max-width:94vw;max-height:92vh;overflow:auto}
dialog::backdrop{background:rgb(0 0 0/.6);backdrop-filter:blur(4px)}
dialog[open]{animation:enter-scale .22s ease-out}
.dialog-body{position:relative!important;inset:auto!important;z-index:0!important;max-width:94vw}
.dialog-text{padding:40px 32px 32px;min-width:min(420px,90vw);background:var(--color-surface);color:var(--color-text);border-radius:var(--radius);font-size:17px;line-height:1.5}
.dialog-close{position:absolute;z-index:2;top:6px;inset-inline-end:6px;width:44px;height:44px;border:0;background:none;color:inherit;font-size:24px;line-height:1;cursor:pointer}
.is-hidden{display:none!important}
.has-js .is-waiting{opacity:0}
.is-entering{animation:var(--motion) var(--time) var(--curve) both}
@keyframes enter-fade{from{opacity:0}}
@keyframes enter-up{from{opacity:0;transform:translateY(32px)}}
@keyframes enter-down{from{opacity:0;transform:translateY(-32px)}}
@keyframes enter-left{from{opacity:0;transform:translateX(-32px)}}
@keyframes enter-right{from{opacity:0;transform:translateX(32px)}}
@keyframes enter-scale{from{opacity:0;transform:scale(.94)}}
@keyframes enter-bounce{0%{opacity:0;transform:translateY(40px)}60%{opacity:1;transform:translateY(-10px)}80%{transform:translateY(4px)}}
.h-lift:is(:hover,:focus-visible){transform:translateY(-4px);box-shadow:0 14px 30px -12px rgb(0 0 0/.45)}
.h-glow:is(:hover,:focus-visible){box-shadow:0 0 0 1px color-mix(in srgb,var(--color-accent) 60%,transparent),0 0 32px color-mix(in srgb,var(--color-accent) 45%,transparent)}
.h-darken:is(:hover,:focus-visible){filter:brightness(.88)}
.h-lighten:is(:hover,:focus-visible){filter:brightness(1.14)}
.h-underline:is(:hover,:focus-visible)>.t{text-decoration:underline;text-underline-offset:.25em}
.h-scale:is(:hover,:focus-visible){transform:scale(1.03)}
.tip{position:absolute;bottom:calc(100% + 8px);left:50%;translate:-50% 0;padding:6px 10px;border-radius:6px;background:var(--color-text);color:var(--color-background);font-size:13px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .15s}
.h-showTooltip:is(:hover,:focus-visible)>.tip{opacity:1}
.ripple-clip{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none}
.ripple{position:absolute;border-radius:50%;background:currentColor;opacity:.3;animation:ripple .55s ease-out forwards}
@keyframes ripple{from{transform:scale(0)}to{transform:scale(1);opacity:0}}
.fx-press{animation:press .18s ease}
@keyframes press{50%{transform:scale(.96)}}
.fx-pulse{animation:pulse .3s ease}
@keyframes pulse{50%{transform:scale(1.05)}}
[aria-busy=true]{pointer-events:none}
[aria-busy=true]>.t{visibility:hidden}
[aria-busy=true]::after{content:"";position:absolute;width:20px;height:20px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:spin .7s linear infinite}
@keyframes spin{to{transform:rotate(1turn)}}
#site-toast{position:fixed;z-index:90;bottom:24px;left:50%;translate:-50% 0;transform:translateY(24px);opacity:0;pointer-events:none;max-width:90vw;padding:12px 20px;border-radius:999px;background:var(--color-text);color:var(--color-background);font-size:15px;transition:opacity .2s,transform .2s}
#site-toast.is-shown{opacity:1;transform:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (max-width:899px){
.page>*{--u:calc(min(100cqw,490px)/390);--gap:calc((100cqw - min(100cqw,490px))/2)}
.stage{width:calc(390*var(--u))}
.c-navbar{padding-inline:calc(var(--gap)*var(--bleed,0) + 16*var(--u))}
.menu-button{display:block}
:is(a,button,[role=button]).el::before{content:"";position:absolute;inset:min(0px,(100% - 44px)/2)}
.links{display:none}
.menu-open .links{display:flex;flex-direction:column;gap:0;position:absolute;top:100%;inset-inline:0;padding:8px 16px 16px;background:var(--color-surface);box-shadow:0 24px 40px -20px rgb(0 0 0/.6)}
.menu-open .links>*{padding:14px 4px;text-align:start;font-size:17px;color:var(--color-text)}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
`;
